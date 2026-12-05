"""
seed_demo - 生成演示数据

用法：
    python manage.py seed_demo            # 数据库为空时生成近 30 天示例数据
    python manage.py seed_demo --days 60  # 指定天数
    python manage.py seed_demo --force    # 已有学习记录时仍继续追加

说明：
    演示数据只用于本地预览或首次部署体验，正式使用前建议清空。
"""
import random
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from main.models import (
    StudyRecord, StudyNote, StudyTask, StudyCategory, StudyGoal
)

DEFAULT_CATEGORIES = ['编程', '英语', '阅读', '写作', '数学', '设计', '其他']

SUBJECTS = {
    '编程': ['Python 异步编程', 'Django REST Framework', 'Vue3 组合式 API', '算法与数据结构', 'TypeScript 基础'],
    '英语': ['英语精读', '听力训练', '雅思核心词汇', '英文技术文档阅读'],
    '阅读': ['《人类简史》', '《代码整洁之道》', '技术博客精读'],
    '写作': ['学习复盘写作', '技术笔记整理'],
    '数学': ['线性代数', '概率论与数理统计', '离散数学'],
    '设计': ['界面配色练习', 'Figma 组件设计'],
    '其他': ['课程笔记整理', '错题复盘'],
}

NOTE_SAMPLES = [
    ('Django 查询优化', '使用 select_related 与 prefetch_related 减少数据库查询次数，配合 values/annotate 做聚合统计。', 'Django,性能'),
    ('Vue3 组合式 API', 'setup 语法糖让逻辑组织更灵活，组合式函数适合抽离可复用状态逻辑。', 'Vue,前端'),
    ('英语阅读技巧', '先读题干再定位原文，注意转折词和同义替换，避免逐词翻译。', '英语,阅读'),
    ('快速排序实现', '选择基准值，将数组划分为小于和大于基准的两部分，递归处理。平均复杂度 O(n log n)。', '算法,编程'),
    ('CSS Grid 布局', 'grid-template-columns 与 gap 可以快速搭建响应式卡片布局，比 Flex 更适合二维排版。', 'CSS,前端'),
]

TASK_SAMPLES = [
    ('完成 Django 单元测试', '覆盖记录、笔记、任务的 CRUD 与统计接口', 'high', 0),
    ('整理本周学习笔记', '把分散的笔记统一归档到资料库', 'medium', 0),
    ('算法练习 5 题', 'LeetCode 简单难度，重点练数组与哈希表', 'high', 1),
    ('复习英语单词 50 个', '使用 Anki 完成今日复习', 'low', 2),
    ('搭建个人博客', '使用 Vue3 + Vite 搭建并部署', 'medium', 5),
]


class Command(BaseCommand):
    help = '生成用于预览的示例学习数据（默认不会覆盖已有记录）'

    def add_arguments(self, parser):
        parser.add_argument('--days', type=int, default=30, help='生成最近多少天的学习记录，默认 30')
        parser.add_argument('--force', action='store_true', help='已有学习记录时仍继续追加')
        parser.add_argument('--seed', type=int, default=20260722, help='随机种子，保证生成结果可复现')

    def handle(self, *args, **options):
        days = max(1, min(int(options['days']), 365))
        rng = random.Random(options['seed'])
        today = timezone.localdate()

        if StudyRecord.objects.exists() and not options['force']:
            self.stdout.write(self.style.WARNING(
                '数据库中已有学习记录，已跳过演示数据生成。确需追加请加 --force。'
            ))
            return

        # 默认分类与目标
        for name in DEFAULT_CATEGORIES:
            StudyCategory.objects.get_or_create(name=name, defaults={'is_default': True})
        for period, minutes in (('daily', 120), ('weekly', 720), ('monthly', 2880)):
            StudyGoal.objects.update_or_create(
                period=period, defaults={'target_minutes': minutes}
            )

        # 近 N 天学习记录，约 15% 的日期留空作为休息日
        records = []
        for offset in range(days):
            record_date = today - timedelta(days=offset)
            if rng.random() < 0.15:
                continue
            for _ in range(rng.randint(1, 3)):
                category = rng.choice(DEFAULT_CATEGORIES)
                hour = rng.choice([8, 9, 10, 14, 15, 19, 20, 21])
                minute = rng.choice([0, 10, 20, 30, 40, 50])
                records.append(StudyRecord(
                    date=record_date,
                    start_time=f'{hour:02d}:{minute:02d}',
                    subject=rng.choice(SUBJECTS[category]),
                    duration=rng.choice([25, 30, 45, 60, 90, 120]),
                    content='示例学习记录，可通过后台或接口删除。',
                    category=category,
                    kaoyan=category in ('英语', '数学'),
                ))
        StudyRecord.objects.bulk_create(records)

        # 示例笔记
        notes = [
            StudyNote(title=title, content=content, tags=tags)
            for title, content, tags in NOTE_SAMPLES
        ]
        StudyNote.objects.bulk_create(notes)

        # 示例任务
        tasks = [
            StudyTask(
                title=title,
                description=description,
                priority=priority,
                due_date=today + timedelta(days=due_offset),
                completed=False,
            )
            for title, description, priority, due_offset in TASK_SAMPLES
        ]
        StudyTask.objects.bulk_create(tasks)

        self.stdout.write(self.style.SUCCESS(
            f'演示数据生成完成：{len(records)} 条学习记录、{len(notes)} 条笔记、{len(tasks)} 条任务。'
        ))
