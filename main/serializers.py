"""
serializers.py - DRF 序列化器
将 Django 模型转换为 JSON，供前端 API 调用
"""
import json

from rest_framework import serializers
from .models import (
    StudyRecord, StudyNote, StudyTask, StudyCategory,
    StudyGoal, StudyBackup, SearchHistory
)


class StudyRecordSerializer(serializers.ModelSerializer):
    """学习记录序列化器"""

    class Meta:
        model = StudyRecord
        fields = '__all__'
        read_only_fields = ('id', 'created_at')

    def validate_subject(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('学习主题不能为空')
        return value

    def validate_duration(self, value):
        # 单条记录不可能超过一天，避免误输入导致统计失真
        if value > 24 * 60:
            raise serializers.ValidationError('单条学习时长不能超过 1440 分钟')
        return value


class StudyNoteSerializer(serializers.ModelSerializer):
    """学习笔记序列化器"""
    # 虚拟字段：标签列表（方便前端使用）
    tags_list = serializers.SerializerMethodField()

    class Meta:
        model = StudyNote
        fields = '__all__'
        read_only_fields = ('id', 'created_at', 'updated_at')

    def get_tags_list(self, obj):
        return obj.get_tags_list()

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('笔记标题不能为空')
        return value


class StudyTaskSerializer(serializers.ModelSerializer):
    """学习任务序列化器"""

    class Meta:
        model = StudyTask
        fields = '__all__'
        read_only_fields = ('id', 'created_at')

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('任务标题不能为空')
        return value


class StudyCategorySerializer(serializers.ModelSerializer):
    """学习分类序列化器"""

    class Meta:
        model = StudyCategory
        fields = '__all__'
        read_only_fields = ('id', 'created_at')

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('分类名称不能为空')
        return value


class StudyGoalSerializer(serializers.ModelSerializer):
    """学习目标序列化器"""

    class Meta:
        model = StudyGoal
        fields = '__all__'
        read_only_fields = ('id', 'updated_at')

    def validate_target_minutes(self, value):
        if value <= 0:
            raise serializers.ValidationError('目标时长必须大于 0 分钟')
        if value > 100000:
            raise serializers.ValidationError('目标时长数值过大')
        return value


class StudyBackupSerializer(serializers.ModelSerializer):
    """数据备份序列化器"""
    # 列表接口不返回完整备份内容，只返回各类数据的条数，避免响应体过大
    summary = serializers.SerializerMethodField()

    class Meta:
        model = StudyBackup
        fields = ('id', 'name', 'data', 'file_size', 'created_at', 'summary')
        read_only_fields = ('id', 'file_size', 'created_at')
        extra_kwargs = {
            'data': {'write_only': True},
        }

    def get_summary(self, obj):
        try:
            payload = json.loads(obj.data)
        except (TypeError, ValueError):
            return {'records': 0, 'notes': 0, 'tasks': 0, 'valid': False}
        return {
            'records': len(payload.get('records') or []),
            'notes': len(payload.get('notes') or []),
            'tasks': len(payload.get('tasks') or []),
            'valid': True,
        }


class SearchHistorySerializer(serializers.ModelSerializer):
    """搜索历史序列化器"""

    class Meta:
        model = SearchHistory
        fields = '__all__'
        read_only_fields = ('id', 'searched_at')
