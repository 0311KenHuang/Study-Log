"""
main/tests.py - 用功日志 API 测试
覆盖：CRUD、筛选、统计聚合、输入校验、备份导入导出与恢复、页面路由
"""
from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from .models import (
    StudyRecord, StudyNote, StudyTask, StudyCategory,
    StudyGoal, StudyBackup, SearchHistory
)


class StudyLogApiTests(APITestCase):
    """核心 API 行为测试"""

    def setUp(self):
        self.today = timezone.localdate()
        self.yesterday = self.today - timedelta(days=1)

    # ---------- 健康检查与页面 ----------

    def test_health_endpoint(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['status'], 'ok')
        self.assertTrue(response.data['database'])

    def test_index_and_portal_pages(self):
        index = self.client.get('/')
        self.assertEqual(index.status_code, 200)
        self.assertIn('用功日志', index.content.decode('utf-8'))

        portal = self.client.get('/portal/')
        self.assertEqual(portal.status_code, 200)

    def test_api_root(self):
        response = self.client.get('/api/')
        self.assertEqual(response.status_code, 200)

    # ---------- 学习记录 ----------

    def test_record_crud_and_start_time(self):
        payload = {
            'date': self.today.isoformat(),
            'start_time': '09:30',
            'subject': 'Django REST Framework',
            'duration': 60,
            'content': '学习 ViewSet 与序列化器',
            'category': '编程',
        }
        created = self.client.post('/api/records/', payload, format='json')
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data['start_time'], '09:30:00')
        record_id = created.data['id']

        listed = self.client.get('/api/records/')
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.data), 1)

        updated = self.client.patch(
            f'/api/records/{record_id}/', {'duration': 90}, format='json'
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data['duration'], 90)

        deleted = self.client.delete(f'/api/records/{record_id}/')
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(StudyRecord.objects.count(), 0)

    def test_record_duration_and_subject_validation(self):
        too_long = self.client.post('/api/records/', {
            'date': self.today.isoformat(),
            'subject': '超长记录',
            'duration': 1441,
        }, format='json')
        self.assertEqual(too_long.status_code, 400)
        self.assertIn('duration', too_long.data)

        blank_subject = self.client.post('/api/records/', {
            'date': self.today.isoformat(),
            'subject': '   ',
            'duration': 30,
        }, format='json')
        self.assertEqual(blank_subject.status_code, 400)

    def test_kaoyan_flag_filter_and_stats(self):
        self.client.post('/api/records/', {
            'date': self.today.isoformat(),
            'subject': '考研数学',
            'duration': 45,
            'category': '数学',
            'kaoyan': True,
        }, format='json')
        self.client.post('/api/records/', {
            'date': self.today.isoformat(),
            'subject': '普通阅读',
            'duration': 30,
            'category': '阅读',
            'kaoyan': False,
        }, format='json')

        kaoyan = self.client.get('/api/records/?kaoyan=1')
        self.assertEqual(kaoyan.status_code, 200)
        self.assertEqual(len(kaoyan.data), 1)
        self.assertTrue(kaoyan.data[0]['kaoyan'])

        stats = self.client.get('/api/records/stats/?kaoyan=1')
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(stats.data['record_count'], 1)
        self.assertEqual(stats.data['today_total'], 45)

    def test_record_invalid_query_params_return_400(self):
        cases = [
            '/api/records/?date=not-a-date',
            '/api/records/?start_date=2026-01-02&end_date=2026-01-01',
            '/api/records/stats/?days=0',
            '/api/records/stats/?days=10000',
            '/api/records/daily_stats/?days=abc',
        ]
        for url in cases:
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, 400)

    def test_record_filters(self):
        StudyRecord.objects.create(
            date=self.today, subject='Python 异步编程', duration=60, category='编程'
        )
        StudyRecord.objects.create(
            date=self.yesterday, subject='英语听力', duration=30, category='英语'
        )

        by_date = self.client.get(f'/api/records/?date={self.today.isoformat()}')
        self.assertEqual(len(by_date.data), 1)

        by_category = self.client.get('/api/records/?category=英语')
        self.assertEqual(len(by_category.data), 1)

        by_range = self.client.get(
            f'/api/records/?start_date={self.yesterday.isoformat()}'
            f'&end_date={self.today.isoformat()}'
        )
        self.assertEqual(len(by_range.data), 2)

        by_keyword = self.client.get('/api/records/?q=Python')
        self.assertEqual(len(by_keyword.data), 1)

    def test_record_stats_and_streak(self):
        StudyRecord.objects.create(date=self.today, subject='今日', duration=60, category='编程')
        StudyRecord.objects.create(date=self.yesterday, subject='昨日', duration=30, category='英语')
        StudyRecord.objects.create(
            date=self.today - timedelta(days=10), subject='旧记录', duration=15, category='阅读'
        )

        response = self.client.get('/api/records/stats/?days=7')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['today_total'], 60)
        self.assertEqual(response.data['streak'], 2)
        self.assertEqual(response.data['record_count'], 3)
        self.assertEqual(len(response.data['daily_trend']), 7)
        self.assertEqual(response.data['daily_trend'][-1]['date'], self.today.isoformat())
        self.assertEqual(response.data['daily_trend'][-1]['duration'], 60)
        self.assertEqual(len(response.data['category_stats']), 3)

    def test_daily_stats(self):
        StudyRecord.objects.create(date=self.today, subject='今日', duration=45)
        response = self.client.get('/api/records/daily_stats/?days=30')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 30)
        self.assertEqual(response.data[-1]['duration'], 45)

    # ---------- 笔记 ----------

    def test_note_crud_tags_and_search(self):
        created = self.client.post('/api/notes/', {
            'title': 'Django 查询优化',
            'content': '使用 select_related 与 prefetch_related 减少查询次数',
            'tags': 'Django,性能',
        }, format='json')
        self.assertEqual(created.status_code, 201)
        note_id = created.data['id']
        self.assertEqual(created.data['tags_list'], ['Django', '性能'])

        tags = self.client.get('/api/notes/all_tags/')
        self.assertEqual(tags.status_code, 200)
        self.assertIn('Django', tags.data)
        self.assertIn('性能', tags.data)

        search = self.client.get('/api/notes/search/?q=select_related')
        self.assertEqual(len(search.data), 1)

        # 显式要求记录搜索历史时才写入
        self.client.get('/api/notes/search/?q=Django&record=1')
        self.assertEqual(SearchHistory.objects.count(), 1)
        self.assertEqual(SearchHistory.objects.first().result_count, 1)

        blank_title = self.client.patch(
            f'/api/notes/{note_id}/', {'title': '   '}, format='json'
        )
        self.assertEqual(blank_title.status_code, 400)

        deleted = self.client.delete(f'/api/notes/{note_id}/')
        self.assertEqual(deleted.status_code, 204)

    def test_note_search_without_keyword_returns_empty(self):
        response = self.client.get('/api/notes/search/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    # ---------- 任务 ----------

    def test_task_crud_toggle_filters_and_clear_completed(self):
        first = self.client.post('/api/tasks/', {
            'title': '完成 API 测试',
            'description': '覆盖主要接口',
            'priority': 'high',
            'due_date': self.today.isoformat(),
        }, format='json')
        self.assertEqual(first.status_code, 201)

        second = self.client.post('/api/tasks/', {
            'title': '整理笔记',
            'priority': 'low',
            'due_date': self.yesterday.isoformat(),
        }, format='json')
        self.assertEqual(second.status_code, 201)

        toggled = self.client.post(f"/api/tasks/{first.data['id']}/toggle/", {}, format='json')
        self.assertEqual(toggled.status_code, 200)
        self.assertTrue(toggled.data['completed'])

        completed = self.client.get('/api/tasks/?completed=true')
        self.assertEqual(len(completed.data), 1)

        pending = self.client.get('/api/tasks/?completed=false')
        self.assertEqual(len(pending.data), 1)

        stats = self.client.get('/api/tasks/stats/')
        self.assertEqual(stats.data, {'total': 2, 'completed': 1, 'pending': 1})

        cleared = self.client.delete('/api/tasks/completed/')
        self.assertEqual(cleared.status_code, 200)
        self.assertEqual(cleared.data['deleted'], 1)
        self.assertEqual(StudyTask.objects.filter(completed=True).count(), 0)

    def test_task_invalid_priority_returns_400(self):
        response = self.client.get('/api/tasks/?priority=urgent')
        self.assertEqual(response.status_code, 400)

    def test_task_blank_title_validation(self):
        response = self.client.post('/api/tasks/', {
            'title': '   ',
            'due_date': self.today.isoformat(),
        }, format='json')
        self.assertEqual(response.status_code, 400)

    # ---------- 分类与目标 ----------

    def test_category_crud_and_unique_name(self):
        created = self.client.post('/api/categories/', {
            'name': '算法', 'color': '#8fa3b8',
        }, format='json')
        self.assertEqual(created.status_code, 201)

        duplicate = self.client.post('/api/categories/', {'name': '算法'}, format='json')
        self.assertEqual(duplicate.status_code, 400)

        updated = self.client.patch(
            f"/api/categories/{created.data['id']}/",
            {'color': '#c38d6b'},
            format='json',
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data['color'], '#c38d6b')

        deleted = self.client.delete(f"/api/categories/{created.data['id']}/")
        self.assertEqual(deleted.status_code, 204)

    def test_goal_crud_and_unique_period(self):
        created = self.client.post('/api/goals/', {
            'period': 'daily', 'target_minutes': 120,
        }, format='json')
        self.assertEqual(created.status_code, 201)

        duplicate = self.client.post('/api/goals/', {
            'period': 'daily', 'target_minutes': 180,
        }, format='json')
        self.assertEqual(duplicate.status_code, 400)

        updated = self.client.patch(
            f"/api/goals/{created.data['id']}/",
            {'target_minutes': 150},
            format='json',
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data['target_minutes'], 150)

        invalid = self.client.post('/api/goals/', {
            'period': 'weekly', 'target_minutes': 0,
        }, format='json')
        self.assertEqual(invalid.status_code, 400)

    # ---------- 备份与恢复 ----------

    def _seed_all(self):
        record = StudyRecord.objects.create(
            date=self.today, subject='备份测试', duration=60,
            category='编程', start_time='09:30',
        )
        note = StudyNote.objects.create(
            title='备份笔记', content='内容', tags='Django,测试'
        )
        task = StudyTask.objects.create(
            title='备份任务', due_date=self.today, priority='high'
        )
        category = StudyCategory.objects.create(name='编程', color='#8fa3b8')
        goal = StudyGoal.objects.create(period='daily', target_minutes=120)
        return record, note, task, category, goal

    def test_backup_export_snapshot_and_restore(self):
        self._seed_all()

        exported = self.client.get('/api/backups/export/')
        self.assertEqual(exported.status_code, 200)
        self.assertEqual(len(exported.data['records']), 1)
        self.assertEqual(len(exported.data['notes']), 1)
        self.assertEqual(len(exported.data['tasks']), 1)
        self.assertEqual(len(exported.data['categories']), 1)
        self.assertEqual(len(exported.data['goals']), 1)

        snapshot = self.client.post('/api/backups/create/', {'name': '测试备份'}, format='json')
        self.assertEqual(snapshot.status_code, 201)
        self.assertEqual(snapshot.data['name'], '测试备份')
        self.assertEqual(snapshot.data['summary']['records'], 1)
        self.assertNotIn('data', snapshot.data)

        backup_id = snapshot.data['id']
        self.assertEqual(StudyBackup.objects.count(), 1)

        # 清空数据后恢复
        StudyRecord.objects.all().delete()
        StudyNote.objects.all().delete()
        StudyTask.objects.all().delete()
        StudyCategory.objects.all().delete()
        StudyGoal.objects.all().delete()

        restored = self.client.post(
            f'/api/backups/{backup_id}/restore/', {'confirm': True}, format='json'
        )
        self.assertEqual(restored.status_code, 200)
        self.assertTrue(restored.data['restored'])
        self.assertEqual(StudyRecord.objects.count(), 1)
        self.assertEqual(StudyNote.objects.count(), 1)
        self.assertEqual(StudyTask.objects.count(), 1)
        self.assertEqual(StudyCategory.objects.count(), 1)
        self.assertEqual(StudyGoal.objects.count(), 1)

    def test_backup_restore_requires_confirm(self):
        self._seed_all()
        snapshot = self.client.post('/api/backups/create/', {}, format='json')
        response = self.client.post(
            f"/api/backups/{snapshot.data['id']}/restore/", {}, format='json'
        )
        self.assertEqual(response.status_code, 400)

    def test_backup_restore_corrupted_data(self):
        backup = StudyBackup.objects.create(name='坏备份', data='not-json')
        response = self.client.post(
            f'/api/backups/{backup.id}/restore/', {'confirm': True}, format='json'
        )
        self.assertEqual(response.status_code, 400)

    def test_backup_import_replaces_data_and_validates(self):
        StudyRecord.objects.create(date=self.today, subject='旧记录', duration=30)

        payload = {
            'records': [{
                'date': self.today.isoformat(),
                'startTime': '08:00',
                'subject': '导入记录',
                'duration': 45,
                'content': '来自 JSON',
                'category': '编程',
            }],
            'notes': [{
                'title': '导入笔记',
                'content': '内容',
                'tags': ['Django', '导入'],
            }],
            'tasks': [{
                'title': '导入任务',
                'priority': 'medium',
                'dueDate': self.today.isoformat(),
                'completed': False,
            }],
            'goals': [{'period': 'daily', 'target_minutes': 90}],
            'categories': [{'name': '编程', 'color': '#8fa3b8'}],
        }

        no_confirm = self.client.post(
            '/api/backups/import/', {'data': payload}, format='json'
        )
        self.assertEqual(no_confirm.status_code, 400)

        imported = self.client.post(
            '/api/backups/import/', {'data': payload, 'confirm': True}, format='json'
        )
        self.assertEqual(imported.status_code, 200)
        self.assertEqual(imported.data['counts']['records'], 1)
        self.assertEqual(StudyRecord.objects.count(), 1)
        self.assertEqual(StudyRecord.objects.first().subject, '导入记录')
        self.assertEqual(StudyNote.objects.first().tags, 'Django,导入')
        self.assertEqual(StudyTask.objects.first().due_date, self.today)

        # 非法数据应在删除旧数据前被拦截
        invalid = self.client.post('/api/backups/import/', {
            'confirm': True,
            'data': {
                'records': [{
                    'date': self.today.isoformat(),
                    'subject': '非法时长',
                    'duration': 9999,
                }],
            },
        }, format='json')
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(StudyRecord.objects.count(), 1)
        self.assertEqual(StudyRecord.objects.first().subject, '导入记录')

    def test_backup_list_returns_summary_without_full_data(self):
        self._seed_all()
        self.client.post('/api/backups/create/', {'name': '列表备份'}, format='json')
        response = self.client.get('/api/backups/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['summary']['records'], 1)
        self.assertNotIn('data', response.data[0])
