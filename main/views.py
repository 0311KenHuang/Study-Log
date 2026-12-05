"""
views.py - DRF 视图集
提供 CRUD API 接口 + 统计聚合接口 + 数据备份与恢复
"""
import json
from datetime import datetime, timedelta

from django.db import connection, transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import (
    StudyRecord, StudyNote, StudyTask, StudyCategory,
    StudyGoal, StudyBackup, SearchHistory
)
from .serializers import (
    StudyRecordSerializer, StudyNoteSerializer, StudyTaskSerializer,
    StudyCategorySerializer, StudyGoalSerializer, StudyBackupSerializer,
    SearchHistorySerializer
)

# 趋势查询的最大天数，防止 days=999999 之类的请求拖垮服务
MAX_TREND_DAYS = 365


def _today():
    """返回项目时区下的今天，避免服务器 UTC 时区导致日期偏移"""
    return timezone.localdate()


def _parse_int(raw, name, default, min_value, max_value):
    """解析并校验整数查询参数，非法时返回 400 而不是 500"""
    if raw is None or raw == '':
        return default
    try:
        value = int(raw)
    except (TypeError, ValueError):
        raise ValidationError({name: '必须为整数'})
    if value < min_value or value > max_value:
        raise ValidationError({name: f'取值范围为 {min_value}-{max_value}'})
    return value


def _parse_date(raw, name):
    """解析 YYYY-MM-DD 日期，格式错误时返回 400"""
    if not raw:
        return None
    try:
        return datetime.strptime(raw, '%Y-%m-%d').date()
    except (TypeError, ValueError):
        raise ValidationError({name: '日期格式应为 YYYY-MM-DD'})


def _daily_trend(days, end_date=None, kaoyan=None):
    """按天聚合学习时长：一次查询后补零，避免按天循环查库"""
    end_date = end_date or _today()
    start_date = end_date - timedelta(days=days - 1)
    qs = StudyRecord.objects.filter(date__gte=start_date, date__lte=end_date)
    if kaoyan is not None:
        qs = qs.filter(kaoyan=kaoyan)
    rows = (
        qs
        .values('date')
        .annotate(duration=Sum('duration'))
    )
    duration_map = {row['date']: row['duration'] or 0 for row in rows}
    return [
        {
            'date': (start_date + timedelta(days=offset)).isoformat(),
            'duration': duration_map.get(start_date + timedelta(days=offset), 0),
        }
        for offset in range(days)
    ]


def _current_streak(today=None, kaoyan=None):
    """从今天向前计算连续打卡天数，只查一次日期集合"""
    today = today or _today()
    qs = StudyRecord.objects.all()
    if kaoyan is not None:
        qs = qs.filter(kaoyan=kaoyan)
    studied_dates = set(qs.values_list('date', flat=True).distinct())
    streak = 0
    cursor = today
    while cursor in studied_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def _pick(item, *keys, default=None):
    """从导入数据中兼容读取 snake_case / camelCase 字段"""
    for key in keys:
        if key in item and item[key] not in (None, ''):
            return item[key]
    return default


def _as_bool(value):
    """兼容 JSON true / 1 / "1" / "true" / "on" 等布尔表达"""
    if isinstance(value, str):
        return value.strip().lower() in ('1', 'true', 'yes', 'on')
    return bool(value)


def _parse_bool_param(raw):
    """查询参数里的布尔值：未传时返回 None，便于区分“全部”和“只看是”"""
    if raw is None or raw == '':
        return None
    return str(raw).strip().lower() in ('1', 'true', 'yes', 'on')


def _export_payload():
    """导出全部业务数据，供 JSON 备份与恢复使用"""
    return {
        'version': 1,
        'exported_at': timezone.now().isoformat(),
        'records': StudyRecordSerializer(StudyRecord.objects.all(), many=True).data,
        'notes': StudyNoteSerializer(StudyNote.objects.all(), many=True).data,
        'tasks': StudyTaskSerializer(StudyTask.objects.all(), many=True).data,
        'categories': StudyCategorySerializer(StudyCategory.objects.all(), many=True).data,
        'goals': StudyGoalSerializer(StudyGoal.objects.all(), many=True).data,
    }


def _normalize_import_items(payload):
    """把前端导出的数据整理成序列化器可接受的结构"""
    records = []
    for item in payload.get('records') or []:
        if not isinstance(item, dict):
            continue
        records.append({
            'date': _pick(item, 'date'),
            'start_time': _pick(item, 'start_time', 'startTime'),
            'subject': _pick(item, 'subject', default=''),
            'duration': _pick(item, 'duration', default=0),
            'content': _pick(item, 'content', default=''),
            'category': _pick(item, 'category', default='其他'),
            'kaoyan': _as_bool(_pick(item, 'kaoyan', default=False)),
        })

    notes = []
    for item in payload.get('notes') or []:
        if not isinstance(item, dict):
            continue
        tags = _pick(item, 'tags', default='')
        if isinstance(tags, list):
            tags = ','.join(str(tag).strip() for tag in tags if str(tag).strip())
        notes.append({
            'title': _pick(item, 'title', default=''),
            'content': _pick(item, 'content', default=''),
            'tags': tags or '',
        })

    tasks = []
    for item in payload.get('tasks') or []:
        if not isinstance(item, dict):
            continue
        tasks.append({
            'title': _pick(item, 'title', default=''),
            'description': _pick(item, 'description', default=''),
            'priority': _pick(item, 'priority', default='medium'),
            'due_date': _pick(item, 'due_date', 'dueDate'),
            'completed': bool(_pick(item, 'completed', default=False)),
        })

    return records, notes, tasks


def _restore_payload(payload):
    """用备份数据整体替换业务数据，任一步失败则全部回滚"""
    if not isinstance(payload, dict):
        raise ValidationError({'detail': '备份数据格式不正确'})

    records, notes, tasks = _normalize_import_items(payload)

    # 先在事务外完成字段校验，避免删完数据才发现格式错误
    record_serializer = StudyRecordSerializer(data=records, many=True)
    record_serializer.is_valid(raise_exception=True)
    note_serializer = StudyNoteSerializer(data=notes, many=True)
    note_serializer.is_valid(raise_exception=True)
    task_serializer = StudyTaskSerializer(data=tasks, many=True)
    task_serializer.is_valid(raise_exception=True)

    counts = {}

    with transaction.atomic():
        if 'records' in payload:
            StudyRecord.objects.all().delete()
            record_serializer.save()
            counts['records'] = len(records)
        if 'notes' in payload:
            StudyNote.objects.all().delete()
            note_serializer.save()
            counts['notes'] = len(notes)
        if 'tasks' in payload:
            StudyTask.objects.all().delete()
            task_serializer.save()
            counts['tasks'] = len(tasks)

        if 'categories' in payload:
            StudyCategory.objects.all().delete()
            created_categories = 0
            for item in payload.get('categories') or []:
                if not isinstance(item, dict):
                    continue
                name = str(item.get('name') or '').strip()
                if not name:
                    continue
                StudyCategory.objects.update_or_create(
                    name=name,
                    defaults={
                        'color': str(item.get('color') or '')[:20],
                        'is_default': bool(item.get('is_default', False)),
                    },
                )
                created_categories += 1
            counts['categories'] = created_categories

        if 'goals' in payload:
            StudyGoal.objects.all().delete()
            created_goals = 0
            valid_periods = dict(StudyGoal.PERIOD_CHOICES)
            for item in payload.get('goals') or []:
                if not isinstance(item, dict):
                    continue
                period = item.get('period')
                if period not in valid_periods:
                    continue
                try:
                    target_minutes = int(item.get('target_minutes') or 0)
                except (TypeError, ValueError):
                    continue
                if target_minutes <= 0:
                    continue
                StudyGoal.objects.update_or_create(
                    period=period,
                    defaults={'target_minutes': target_minutes},
                )
                created_goals += 1
            counts['goals'] = created_goals

    return counts


class StudyRecordViewSet(viewsets.ModelViewSet):
    """学习记录 ViewSet - 标准 CRUD + 统计扩展"""
    serializer_class = StudyRecordSerializer

    def get_queryset(self):
        qs = StudyRecord.objects.all()
        params = self.request.query_params

        date = _parse_date(params.get('date'), 'date')
        if date:
            qs = qs.filter(date=date)

        category = params.get('category')
        if category:
            qs = qs.filter(category=category)

        kaoyan = _parse_bool_param(params.get('kaoyan'))
        if kaoyan is not None:
            qs = qs.filter(kaoyan=kaoyan)

        start_date = _parse_date(params.get('start_date'), 'start_date')
        end_date = _parse_date(params.get('end_date'), 'end_date')
        if start_date and end_date and start_date > end_date:
            raise ValidationError({'end_date': '结束日期不能早于开始日期'})
        if start_date:
            qs = qs.filter(date__gte=start_date)
        if end_date:
            qs = qs.filter(date__lte=end_date)

        keyword = (params.get('q') or '').strip()
        if keyword:
            qs = qs.filter(
                Q(subject__icontains=keyword)
                | Q(content__icontains=keyword)
                | Q(category__icontains=keyword)
            )
        return qs

    @action(detail=False, methods=['get'])
    def today(self, request):
        """获取今日记录 + 总时长"""
        today = _today()
        records = StudyRecord.objects.filter(date=today)
        total = records.aggregate(s=Sum('duration'))['s'] or 0
        return Response({
            'records': StudyRecordSerializer(records, many=True).data,
            'total': total
        })

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """学习统计概览：今日/本周/本月/连续打卡/分类分布/趋势"""
        today = _today()
        weekday = today.weekday()
        monday = today - timedelta(days=weekday)
        month_start = today.replace(day=1)
        kaoyan = _parse_bool_param(request.query_params.get('kaoyan'))

        base = Q(kaoyan=kaoyan) if kaoyan is not None else Q()
        # 一次聚合拿到三个时间维度的总时长
        totals = StudyRecord.objects.filter(base).aggregate(
            today_total=Sum('duration', filter=Q(date=today)),
            week_total=Sum('duration', filter=Q(date__gte=monday, date__lte=today)),
            month_total=Sum('duration', filter=Q(date__gte=month_start, date__lte=today)),
            record_count=Count('id'),
        )

        category_qs = StudyRecord.objects.filter(base)
        category_stats = list(
            category_qs
            .values('category')
            .annotate(duration=Sum('duration'), count=Count('id'))
            .order_by('-duration')
        )

        days = _parse_int(request.query_params.get('days'), 'days', 14, 1, MAX_TREND_DAYS)

        return Response({
            'today_total': totals['today_total'] or 0,
            'week_total': totals['week_total'] or 0,
            'month_total': totals['month_total'] or 0,
            'streak': _current_streak(today, kaoyan=kaoyan),
            'category_stats': category_stats,
            'daily_trend': _daily_trend(days, today, kaoyan=kaoyan),
            'record_count': totals['record_count'] or 0,
        })

    @action(detail=False, methods=['get'])
    def daily_stats(self, request):
        """近 N 天每日时长"""
        days = _parse_int(request.query_params.get('days'), 'days', 30, 1, MAX_TREND_DAYS)
        kaoyan = _parse_bool_param(request.query_params.get('kaoyan'))
        return Response(_daily_trend(days, kaoyan=kaoyan))


class StudyNoteViewSet(viewsets.ModelViewSet):
    """学习笔记 ViewSet"""
    serializer_class = StudyNoteSerializer

    def get_queryset(self):
        qs = StudyNote.objects.all()
        tag = self.request.query_params.get('tag')
        if tag:
            qs = qs.filter(tags__icontains=tag)
        return qs

    @action(detail=False, methods=['get'])
    def search(self, request):
        """全文搜索笔记"""
        keyword = (request.query_params.get('q') or '').strip()
        if not keyword:
            return Response([])
        qs = StudyNote.objects.filter(
            Q(title__icontains=keyword)
            | Q(content__icontains=keyword)
            | Q(tags__icontains=keyword)
        )
        results = StudyNoteSerializer(qs, many=True).data
        # 只有显式要求时才记录搜索历史，避免每次渲染都写入
        if request.query_params.get('record') in ('1', 'true', 'yes'):
            SearchHistory.objects.create(
                keyword=keyword[:200],
                search_type='notes',
                result_count=len(results),
            )
        return Response(results)

    @action(detail=False, methods=['get'])
    def all_tags(self, request):
        """获取所有标签"""
        all_tags = set()
        for tags in StudyNote.objects.exclude(tags='').values_list('tags', flat=True):
            all_tags.update(tag.strip() for tag in tags.split(',') if tag.strip())
        return Response(sorted(all_tags))


class StudyTaskViewSet(viewsets.ModelViewSet):
    """学习任务 ViewSet"""
    serializer_class = StudyTaskSerializer

    def get_queryset(self):
        qs = StudyTask.objects.all()
        params = self.request.query_params

        completed = params.get('completed')
        if completed is not None:
            qs = qs.filter(completed=str(completed).lower() in ('1', 'true', 'yes'))

        priority = params.get('priority')
        if priority:
            if priority not in dict(StudyTask.PRIORITY_CHOICES):
                raise ValidationError({'priority': '优先级只能是 high/medium/low'})
            qs = qs.filter(priority=priority)

        due_date = _parse_date(params.get('due_date'), 'due_date')
        if due_date:
            qs = qs.filter(due_date=due_date)
        return qs

    @action(detail=True, methods=['post'])
    def toggle(self, request, pk=None):
        """切换任务完成状态"""
        task = self.get_object()
        task.completed = not task.completed
        task.save(update_fields=['completed'])
        return Response(StudyTaskSerializer(task).data)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """任务统计"""
        agg = StudyTask.objects.aggregate(
            total=Count('id'),
            completed=Count('id', filter=Q(completed=True)),
        )
        return Response({
            'total': agg['total'] or 0,
            'completed': agg['completed'] or 0,
            'pending': (agg['total'] or 0) - (agg['completed'] or 0),
        })

    @action(detail=False, methods=['delete'], url_path='completed')
    def clear_completed(self, request):
        """批量删除已完成任务，减少前端逐条请求"""
        deleted, _ = StudyTask.objects.filter(completed=True).delete()
        return Response({'deleted': deleted})


class StudyCategoryViewSet(viewsets.ModelViewSet):
    """学习分类 ViewSet"""
    serializer_class = StudyCategorySerializer
    queryset = StudyCategory.objects.all()


class StudyGoalViewSet(viewsets.ModelViewSet):
    """学习目标 ViewSet"""
    serializer_class = StudyGoalSerializer
    queryset = StudyGoal.objects.all()


class StudyBackupViewSet(viewsets.ModelViewSet):
    """数据备份 ViewSet：支持导出、导入、创建快照与恢复"""
    serializer_class = StudyBackupSerializer
    queryset = StudyBackup.objects.all()

    @action(detail=False, methods=['get'])
    def export(self, request):
        """导出全量数据（JSON）"""
        return Response(_export_payload())

    @action(detail=False, methods=['post'], url_path='import')
    def import_data(self, request):
        """从 JSON 导入全量数据，confirm=true 时才会执行覆盖"""
        if request.data.get('confirm') is not True:
            raise ValidationError({'confirm': '导入会覆盖现有数据，请传 confirm=true'})
        payload = request.data.get('data') or request.data
        counts = _restore_payload(payload)
        return Response({'imported': True, 'counts': counts})

    @action(detail=False, methods=['post'], url_path='create')
    def create_snapshot(self, request):
        """把当前全量数据保存为一条备份记录"""
        payload = _export_payload()
        raw = json.dumps(payload, ensure_ascii=False)
        name = (request.data.get('name') or '').strip()
        if not name:
            name = f"备份 {timezone.localtime().strftime('%Y-%m-%d %H:%M')}"
        backup = StudyBackup.objects.create(
            name=name[:200],
            data=raw,
            file_size=len(raw.encode('utf-8')),
        )
        return Response(self.get_serializer(backup).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def restore(self, request, pk=None):
        """用指定备份覆盖当前数据，confirm=true 时才会执行"""
        if request.data.get('confirm') is not True:
            raise ValidationError({'confirm': '恢复会覆盖现有数据，请传 confirm=true'})
        backup = self.get_object()
        try:
            payload = json.loads(backup.data)
        except (TypeError, ValueError):
            raise ValidationError({'detail': '备份数据已损坏，无法恢复'})
        counts = _restore_payload(payload)
        return Response({'restored': True, 'counts': counts})


class SearchHistoryViewSet(viewsets.ModelViewSet):
    """搜索历史 ViewSet"""
    serializer_class = SearchHistorySerializer
    queryset = SearchHistory.objects.all()


@api_view(['GET'])
def health(request):
    """健康检查：Render 等平台用于判断服务与数据库是否可用"""
    database_ok = True
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
    except Exception:
        database_ok = False
    return Response(
        {
            'status': 'ok' if database_ok else 'error',
            'database': database_ok,
            'time': timezone.now().isoformat(),
        },
        status=status.HTTP_200_OK if database_ok else status.HTTP_503_SERVICE_UNAVAILABLE,
    )
