/**
 * data.js - 数据管理层
 * 负责调用 Django REST API、维护内存缓存，并向页面脚本提供同步读取方法
 * API 基础地址：自动适配当前域名（生产同域 /api，开发走 Vite 代理）
 */

const API_BASE = '/api';

// 默认分类（仅作为前端兜底，实际分类可在设置中自定义）
const DEFAULT_CATEGORIES = ['编程', '英语', '阅读', '写作', '数学', '设计', '其他'];

// 默认设置（个性化配置仍保存在 localStorage）
const DEFAULT_SETTINGS = {
  dailyGoal: 120,
  weeklyGoal: 600,
  monthlyGoal: 2400,
  categories: [...DEFAULT_CATEGORIES],
  weekStartsOn: 1,
  fontSize: 'medium',
  studyMode: 'all',
  lastDuration: 45,
  lastCategory: '',
};

// ==================== 日期与格式化工具 ====================

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * 按本地时区格式化为 YYYY-MM-DD
 * 不能使用 toISOString()：它按 UTC 输出，在东八区凌晨会变成前一天
 */
function formatLocalDate(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function getTodayString() {
  return formatLocalDate(new Date());
}

function getTomorrowString() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return formatLocalDate(date);
}

function parseDateString(dateStr) {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(dateStr) {
  const date = parseDateString(dateStr);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatDuration(minutes) {
  const total = Math.max(0, Number(minutes) || 0);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours > 0 && mins > 0) return `${hours}小时${mins}分`;
  if (hours > 0) return `${hours}小时`;
  return `${mins}分钟`;
}

// localStorage 辅助
function load(key, defaultValue = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function save(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

// ==================== fetch 封装 ====================

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',
    ...options,
  });

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    let message = `请求失败（HTTP ${response.status}）`;
    if (payload && typeof payload === 'object') {
      const parts = Object.entries(payload).map(([key, value]) => {
        const text = Array.isArray(value) ? value.join('；') : value;
        return `${key}: ${text}`;
      });
      if (parts.length > 0) message = parts.join('\n');
    }
    throw new Error(message);
  }
  return payload;
}

function apiGet(path) {
  return apiRequest(path);
}

function apiPost(path, body) {
  return apiRequest(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

function apiPatch(path, body) {
  return apiRequest(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

function apiDelete(path) {
  return apiRequest(path, { method: 'DELETE' });
}

// ==================== 数据规范化 ====================

function splitTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map(tag => String(tag).trim()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags.split(/[,，]/).map(tag => tag.trim()).filter(Boolean);
  }
  return [];
}

function normalizeRecord(item) {
  return {
    ...item,
    kaoyan: item.kaoyan === true || item.kaoyan === 1 || item.kaoyan === '1' || item.kaoyan === 'true',
    createdAt: item.created_at || item.createdAt || '',
    startTime: item.start_time || item.startTime || '',
  };
}

function parseKaoyanFlag(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return value === true || value === 1 || value === '1' || value === 'true' || value === 'on';
}

function normalizeNote(item) {
  return {
    ...item,
    tagsStr: typeof item.tags === 'string' ? item.tags : splitTags(item.tags).join(','),
    tags: splitTags(item.tags),
    createdAt: item.created_at || item.createdAt || '',
    updatedAt: item.updated_at || item.updatedAt || '',
  };
}

function normalizeTask(item) {
  return {
    ...item,
    dueDate: item.due_date || item.dueDate || '',
    createdAt: item.created_at || item.createdAt || '',
  };
}

function emptyStats() {
  return {
    today_total: 0,
    week_total: 0,
    month_total: 0,
    streak: 0,
    category_stats: [],
    daily_trend: [],
    record_count: 0,
  };
}

// ==================== 内存缓存 ====================

const Cache = {
  records: [],
  notes: [],
  tasks: [],
  stats: emptyStats(),
  backups: [],
  loaded: false,
  lastRefreshAt: 0,

  async loadAll() {
    const [records, notes, tasks, stats, backups] = await Promise.all([
      apiGet('/records/'),
      apiGet('/notes/'),
      apiGet('/tasks/'),
      apiGet('/records/stats/?days=365'),
      apiGet('/backups/'),
    ]);

    this.records = (records || []).map(normalizeRecord);
    this.notes = (notes || []).map(normalizeNote);
    this.tasks = (tasks || []).map(normalizeTask);
    this.stats = stats || emptyStats();
    this.backups = backups || [];
    this.loaded = true;
    this.lastRefreshAt = Date.now();
  },

  getRecords() { return this.records; },
  getNotes() { return this.notes; },
  getTasks() { return this.tasks; },
  getStats() { return this.stats || emptyStats(); },
  getBackups() { return this.backups; },

  /** 缓存是否还足够新，避免刚加载完又立刻请求一遍 */
  isFresh(maxAge = 15000) {
    return this.loaded && Date.now() - this.lastRefreshAt < maxAge;
  },

  /** 当前页面真正需要的数据域，避免每次切页都拉全量 */
  routeDomains(route) {
    const domains = {
      home: ['records', 'tasks'],
      today: ['records', 'tasks'],
      stats: ['records'],
      calendar: ['records'],
      notes: ['notes'],
      tasks: ['tasks'],
      search: ['records', 'notes', 'tasks'],
      backup: ['backups'],
      settings: [],
    };
    return domains[route] || ['records', 'notes', 'tasks', 'backups'];
  },

  /** 只比较当前页面关心的缓存，避免无关域变化触发重渲染 */
  snapshotForRoute(route) {
    const domains = this.routeDomains(route);
    const snapshot = {};
    if (domains.includes('records')) {
      snapshot.records = this.records;
      snapshot.stats = this.stats;
    }
    if (domains.includes('notes')) snapshot.notes = this.notes;
    if (domains.includes('tasks')) snapshot.tasks = this.tasks;
    if (domains.includes('backups')) snapshot.backups = this.backups;
    return JSON.stringify(snapshot);
  },

  /** 按当前页面刷新，返回数据是否发生变化 */
  async refreshForRoute(route) {
    const domains = this.routeDomains(route);
    if (!domains.length) return false;

    const before = this.snapshotForRoute(route);
    const jobs = [];
    if (domains.includes('records')) jobs.push(this.refreshRecords());
    if (domains.includes('notes')) jobs.push(this.refreshNotes());
    if (domains.includes('tasks')) jobs.push(this.refreshTasks());
    if (domains.includes('backups')) jobs.push(this.refreshBackups());

    await Promise.all(jobs);
    this.lastRefreshAt = Date.now();
    return before !== this.snapshotForRoute(route);
  },

  async refreshRecords() {
    const [records, stats] = await Promise.all([
      apiGet('/records/'),
      apiGet('/records/stats/?days=365'),
    ]);
    this.records = (records || []).map(normalizeRecord);
    this.stats = stats || emptyStats();
    this.lastRefreshAt = Date.now();
  },

  async refreshNotes() {
    const notes = await apiGet('/notes/');
    this.notes = (notes || []).map(normalizeNote);
    this.lastRefreshAt = Date.now();
  },

  async refreshTasks() {
    const tasks = await apiGet('/tasks/');
    this.tasks = (tasks || []).map(normalizeTask);
    this.lastRefreshAt = Date.now();
  },

  async refreshBackups() {
    const backups = await apiGet('/backups/');
    this.backups = backups || [];
    this.lastRefreshAt = Date.now();
  },

  async refreshAll() {
    await this.loadAll();
  },
};

// ==================== 学习记录 ====================

const Records = {
  // 以下读取方法直接读缓存，供 pages.js 同步渲染使用
  getAll() {
    return Cache.getRecords();
  },

  // 考研模式只改变“时间视角”，不删除任何记录；笔记、任务、备份仍看全量
  isKaoyanMode() {
    return typeof Settings !== 'undefined' && Settings.isKaoyanMode();
  },

  getScoped() {
    const records = Cache.getRecords();
    return this.isKaoyanMode()
      ? records.filter(record => record.kaoyan === true)
      : records;
  },

  getByDate(date) {
    return this.getScoped().filter(record => record.date === date);
  },

  getByDateRange(start, end) {
    return this.getScoped().filter(record => record.date >= start && record.date <= end);
  },

  getByCategory(category) {
    return this.getScoped().filter(record => record.category === category);
  },

  getTodayTotal() {
    const today = getTodayString();
    return this.getByDate(today)
      .reduce((sum, record) => sum + Number(record.duration || 0), 0);
  },

  getWeekTotal() {
    const now = new Date();
    const todayDow = now.getDay() || 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - todayDow + 1);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return this.getByDateRange(formatLocalDate(monday), formatLocalDate(sunday))
      .reduce((sum, record) => sum + Number(record.duration || 0), 0);
  },

  getMonthTotal() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return this.getByDateRange(formatLocalDate(start), formatLocalDate(end))
      .reduce((sum, record) => sum + Number(record.duration || 0), 0);
  },

  getStreak() {
    const dates = new Set(this.getScoped().map(record => record.date));
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    while (dates.has(formatLocalDate(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  },

  getCategoryStats() {
    const map = new Map();
    this.getScoped().forEach(record => {
      const name = record.category || '其他';
      const current = map.get(name) || { name, duration: 0, count: 0 };
      current.duration += Number(record.duration || 0);
      current.count += 1;
      map.set(name, current);
    });
    return [...map.values()].sort((a, b) => b.duration - a.duration);
  },

  getDailyStats(days = 30) {
    const count = Math.max(1, parseInt(days, 10) || 30);
    const durationByDate = new Map();
    this.getScoped().forEach(record => {
      durationByDate.set(
        record.date,
        (durationByDate.get(record.date) || 0) + Number(record.duration || 0)
      );
    });

    const result = [];
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    for (let offset = count - 1; offset >= 0; offset -= 1) {
      const day = new Date(today);
      day.setDate(today.getDate() - offset);
      const date = formatLocalDate(day);
      result.push({ date, duration: durationByDate.get(date) || 0 });
    }
    return result;
  },

  async create(record) {
    const kaoyan = parseKaoyanFlag(record.kaoyan, this.isKaoyanMode());
    const payload = {
      date: record.date || getTodayString(),
      subject: record.subject || '',
      duration: parseInt(record.duration, 10) || 0,
      content: record.content || '',
      category: record.category || '其他',
      kaoyan,
    };
    const startTime = record.start_time || record.startTime;
    if (startTime) payload.start_time = startTime;

    const result = await apiPost('/records/', payload);
    await Cache.refreshRecords();
    return result;
  },

  async update(id, updates) {
    const payload = { ...updates };
    if ('startTime' in payload) {
      payload.start_time = payload.startTime;
      delete payload.startTime;
    }
    if ('kaoyan' in payload) {
      payload.kaoyan = parseKaoyanFlag(payload.kaoyan, false);
    }
    if (payload.duration !== undefined) {
      payload.duration = parseInt(payload.duration, 10) || 0;
    }
    const result = await apiPatch(`/records/${id}/`, payload);
    await Cache.refreshRecords();
    return result;
  },

  async delete(id) {
    await apiDelete(`/records/${id}/`);
    await Cache.refreshRecords();
  },
};

// ==================== 学习笔记 ====================

const Notes = {
  getAll() {
    return Cache.getNotes();
  },

  getByTag(tag) {
    return Cache.getNotes().filter(note => note.tags.includes(tag));
  },

  search(keyword) {
    const kw = String(keyword || '').toLowerCase();
    if (!kw) return [];
    return Cache.getNotes().filter(note =>
      String(note.title || '').toLowerCase().includes(kw) ||
      String(note.content || '').toLowerCase().includes(kw) ||
      String(note.tagsStr || '').toLowerCase().includes(kw)
    );
  },

  getAllTags() {
    const tags = new Set();
    Cache.getNotes().forEach(note => note.tags.forEach(tag => tags.add(tag)));
    return Array.from(tags);
  },

  async create(note) {
    const result = await apiPost('/notes/', {
      title: note.title || '',
      content: note.content || '',
      tags: Array.isArray(note.tags) ? note.tags.join(',') : (note.tags || ''),
    });
    await Cache.refreshNotes();
    return result;
  },

  async update(id, updates) {
    const payload = { ...updates };
    if (Array.isArray(payload.tags)) {
      payload.tags = payload.tags.join(',');
    }
    const result = await apiPatch(`/notes/${id}/`, payload);
    await Cache.refreshNotes();
    return result;
  },

  async delete(id) {
    await apiDelete(`/notes/${id}/`);
    await Cache.refreshNotes();
  },
};

// ==================== 学习任务 ====================

const Tasks = {
  getAll() {
    return Cache.getTasks();
  },

  getPending() {
    return Cache.getTasks().filter(task => !task.completed);
  },

  getCompleted() {
    return Cache.getTasks().filter(task => task.completed);
  },

  getByPriority(priority) {
    return Cache.getTasks().filter(task => task.priority === priority);
  },

  getTodayTasks() {
    const today = getTodayString();
    return Cache.getTasks().filter(task => task.dueDate === today);
  },

  getStats() {
    const all = Cache.getTasks();
    const completed = all.filter(task => task.completed).length;
    return { total: all.length, completed, pending: all.length - completed };
  },

  async create(task) {
    const result = await apiPost('/tasks/', {
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'medium',
      due_date: task.dueDate || task.due_date || getTodayString(),
      completed: false,
    });
    await Cache.refreshTasks();
    return result;
  },

  async update(id, updates) {
    const payload = { ...updates };
    if ('dueDate' in payload) {
      payload.due_date = payload.dueDate;
      delete payload.dueDate;
    }
    const result = await apiPatch(`/tasks/${id}/`, payload);
    await Cache.refreshTasks();
    return result;
  },

  async delete(id) {
    await apiDelete(`/tasks/${id}/`);
    await Cache.refreshTasks();
  },

  async toggleComplete(id) {
    const result = await apiPost(`/tasks/${id}/toggle/`, {});
    await Cache.refreshTasks();
    return result;
  },

  async clearCompleted() {
    const result = await apiDelete('/tasks/completed/');
    await Cache.refreshTasks();
    return result;
  },
};

// ==================== 分类与目标 ====================

const Categories = {
  async getAll() {
    return apiGet('/categories/');
  },

  async create(name, color = '') {
    return apiPost('/categories/', { name, color, is_default: false });
  },

  async delete(id) {
    return apiDelete(`/categories/${id}/`);
  },
};

const Goals = {
  async getAll() {
    return apiGet('/goals/');
  },

  async get(period) {
    const all = await this.getAll();
    return all.find(goal => goal.period === period);
  },

  async set(period, targetMinutes) {
    const existing = await this.get(period);
    const result = existing
      ? await apiPatch(`/goals/${existing.id}/`, { target_minutes: targetMinutes })
      : await apiPost('/goals/', { period, target_minutes: targetMinutes });

    // 同步本地设置，保证页面立即读取最新值
    const key = period === 'daily' ? 'dailyGoal' : period === 'weekly' ? 'weeklyGoal' : 'monthlyGoal';
    Settings.save({ [key]: targetMinutes });
    return result;
  },

  async loadFromBackend() {
    try {
      const allGoals = await this.getAll();
      const updates = {};
      allGoals.forEach(goal => {
        if (goal.period === 'daily') updates.dailyGoal = goal.target_minutes;
        else if (goal.period === 'weekly') updates.weeklyGoal = goal.target_minutes;
        else if (goal.period === 'monthly') updates.monthlyGoal = goal.target_minutes;
      });
      if (Object.keys(updates).length > 0) Settings.save(updates);
    } catch (error) {
      console.warn('加载后端目标失败，继续使用本地设置:', error);
    }
  },
};

// ==================== 前端个性化设置 ====================

const Settings = {
  get() {
    return { ...DEFAULT_SETTINGS, ...load('st_settings', {}) };
  },

  save(settings) {
    save('st_settings', { ...this.get(), ...settings });
  },

  getCategories() {
    return this.get().categories || DEFAULT_CATEGORIES;
  },

  /** 最近一次快速记录使用的时长；非法值回退到 45 分钟 */
  getLastDuration() {
    const value = parseInt(this.get().lastDuration, 10);
    if (!value || value < 1 || value > 24 * 60) return 45;
    return value;
  },

  /** 最近一次快速记录使用的分类；分类被删除时回退到第一个可用分类 */
  getLastCategory() {
    const categories = this.getCategories();
    const saved = this.get().lastCategory;
    if (saved && categories.includes(saved)) return saved;
    return categories[0] || '其他';
  },

  /** 快速记录成功后记住时长与分类，方便下一次一键复用 */
  rememberCapture({ duration, category } = {}) {
    const updates = {};
    const mins = parseInt(duration, 10);
    if (mins >= 1 && mins <= 24 * 60) updates.lastDuration = mins;
    if (category && this.getCategories().includes(category)) updates.lastCategory = category;
    if (Object.keys(updates).length) this.save(updates);
  },

  getStudyMode() {
    return this.get().studyMode === 'kaoyan' ? 'kaoyan' : 'all';
  },

  isKaoyanMode() {
    return this.getStudyMode() === 'kaoyan';
  },

  setStudyMode(mode) {
    this.save({ studyMode: mode === 'kaoyan' ? 'kaoyan' : 'all' });
  },

  addCategory(category) {
    const name = String(category || '').trim();
    if (!name) return;
    const categories = this.getCategories();
    if (!categories.includes(name)) {
      categories.push(name);
      this.save({ categories });
    }
  },

  removeCategory(category) {
    const categories = this.getCategories().filter(item => item !== category);
    this.save({ categories });
  },

  getDailyGoal() { return this.get().dailyGoal || 120; },
  getWeeklyGoal() { return this.get().weeklyGoal || 600; },
  getMonthlyGoal() { return this.get().monthlyGoal || 2400; },
};

// ==================== 数据备份 ====================

const Backup = {
  /** 从后端导出全量数据，返回可直接写入 JSON 文件的对象 */
  async exportAll() {
    const [records, notes, tasks, categories, goals] = await Promise.all([
      apiGet('/records/'),
      apiGet('/notes/'),
      apiGet('/tasks/'),
      apiGet('/categories/'),
      apiGet('/goals/'),
    ]);
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      records: records || [],
      notes: notes || [],
      tasks: tasks || [],
      categories: categories || [],
      goals: goals || [],
      settings: Settings.get(),
    };
  },

  /** 导入 JSON 数据（后端会整体替换对应数据集） */
  async importAll(data) {
    const payload = {};
    if ('records' in data || 'studyRecords' in data) {
      payload.records = data.records || data.studyRecords || [];
    }
    if ('notes' in data) payload.notes = data.notes || [];
    if ('tasks' in data) payload.tasks = data.tasks || [];
    if ('categories' in data) payload.categories = data.categories || [];
    if ('goals' in data) payload.goals = data.goals || [];

    const result = await apiPost('/backups/import/', { data: payload, confirm: true });
    if (data.settings) Settings.save(data.settings);
    await Cache.refreshAll();
    return result;
  },

  /** 创建后端快照 */
  async createSnapshot(name) {
    const result = await apiPost('/backups/create/', { name: name || '' });
    await Cache.refreshBackups();
    return result;
  },

  getBackups() {
    return Cache.getBackups();
  },

  async restoreBackup(id) {
    const result = await apiPost(`/backups/${id}/restore/`, { confirm: true });
    await Cache.refreshAll();
    return result;
  },

  async deleteBackup(id) {
    await apiDelete(`/backups/${id}/`);
    await Cache.refreshBackups();
  },

  /** 清空后端学习记录、笔记、任务，并清除本地设置 */
  async clearAll() {
    const [records, notes, tasks] = await Promise.all([
      apiGet('/records/'),
      apiGet('/notes/'),
      apiGet('/tasks/'),
    ]);

    await Promise.all([
      ...(records || []).map(item => apiDelete(`/records/${item.id}/`)),
      ...(notes || []).map(item => apiDelete(`/notes/${item.id}/`)),
      ...(tasks || []).map(item => apiDelete(`/tasks/${item.id}/`)),
    ]);

    ['st_settings', 'st_backups', 'st_search_history', 'st_import_history'].forEach(key => {
      localStorage.removeItem(key);
    });

    await Cache.refreshAll();
  },
};
