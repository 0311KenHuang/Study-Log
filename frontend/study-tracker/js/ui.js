/**
 * ui.js - 视觉层交互
 * 负责：页面标题装饰、侧栏同步、路由入场、数字计数、移动端抽屉、快捷指令面板
 * 不参与业务数据请求，所有业务仍由 data.js / pages-*.js 完成
 */

const UI = {
  // 路由元信息：用于页面左上角的小标签与序号
  routeMeta: {
    home: { label: 'OVERVIEW', index: '01', title: '概览' },
    today: { label: 'RECORD', index: '02', title: '记录' },
    stats: { label: 'LEARNING MAP', index: '03', title: '学习轨迹' },
    notes: { label: 'NOTEBOOK', index: '04', title: '笔记' },
    calendar: { label: 'ARCHIVE', index: '05', title: '日历' },
    tasks: { label: 'PLAN', index: '06', title: '任务' },
    search: { label: 'FIND', index: '07', title: '搜索' },
    backup: { label: 'BACKUP', index: '08', title: '备份' },
    settings: { label: 'PREFERENCES', index: '09', title: '设置' }
  },

  // 快捷指令条目
  commands: [
    { group: '核心页面', label: '概览', hint: '今日状态与本周节奏', route: 'home', key: '01', keywords: 'home overview 概览 首页' },
    { group: '核心页面', label: '记录', hint: '记下今天的学习时间', route: 'today', key: '02', keywords: 'today record 记录 学习' },
    { group: '核心页面', label: '学习轨迹', hint: '用图表看见时间去了哪里', route: 'stats', key: '03', keywords: 'stats 统计 图表 轨迹 可视化' },
    { group: '核心页面', label: '笔记', hint: '整理学习所得与下一步', route: 'notes', key: '04', keywords: 'notes 笔记 复盘' },
    { group: '工具', label: '日历', hint: '按月份回看学习记录', route: 'calendar', key: '05', keywords: 'calendar 日历 档案' },
    { group: '工具', label: '任务', hint: '查看待办与完成进度', route: 'tasks', key: '06', keywords: 'tasks 任务 待办' },
    { group: '工具', label: '搜索', hint: '跨记录、笔记和任务搜索', route: 'search', key: '07', keywords: 'search 搜索 检索' },
    { group: '工具', label: '备份', hint: '导出 JSON 或恢复服务端快照', route: 'backup', key: '08', keywords: 'backup 备份 导出 恢复' },
    { group: '工具', label: '设置', hint: '目标、分类、标签与显示偏好', route: 'settings', key: '09', keywords: 'settings 设置 偏好' },
    { group: '快捷动作', label: '记录一段时间', hint: '打开记录页并录入', route: 'today', key: '+', keywords: 'new record 新建 记录' },
    { group: '快捷动作', label: '写一条复盘笔记', hint: '把下一步写进笔记', route: 'notes', key: '+', keywords: 'new note 新建 笔记 复盘' },
    { group: '快捷动作', label: '查看学习轨迹', hint: '打开可视化学习页', route: 'stats', key: '+', keywords: 'visual 可视化 轨迹 图表' }
  ],

  _commandResults: [],
  _commandIndex: 0,
  _lastFocused: null,

  init() {
    this.applyStudyMode();
    this.bindStudyMode();
    this.updateDate();
    this.bindNavigation();
    this.buildCommandPalette();
    this.bindCommand();
    this.bindGlobalKeys();
    this.bindViewport();
  },

  // 考研模式：切换的是时间视角，不修改原始记录
  bindStudyMode() {
    const toggle = document.getElementById('mode-toggle');
    if (!toggle || toggle.dataset.bound === 'true') return;
    toggle.dataset.bound = 'true';
    toggle.addEventListener('click', () => {
      if (typeof Settings === 'undefined') return;
      const nextMode = Settings.isKaoyanMode() ? 'all' : 'kaoyan';
      Settings.setStudyMode(nextMode);
      this.applyStudyMode();
      if (typeof Router !== 'undefined') Router.navigate();
    });
  },

  applyStudyMode() {
    if (typeof Settings === 'undefined') return;
    const isKaoyan = Settings.isKaoyanMode();
    document.body.dataset.studyMode = isKaoyan ? 'kaoyan' : 'all';

    const toggle = document.getElementById('mode-toggle');
    if (toggle) {
      toggle.classList.toggle('is-on', isKaoyan);
      toggle.setAttribute('aria-pressed', String(isKaoyan));
      toggle.setAttribute('title', isKaoyan ? '正在只看计入考研的时间，点击回到全部' : '只看计入考研的学习时间');
      const sub = toggle.querySelector('.mode-toggle-copy small');
      if (sub) sub.textContent = isKaoyan ? '只看考研投入' : '切换时间视角';
    }

    const sidebarLabel = document.getElementById('sidebar-focus-label');
    if (sidebarLabel) sidebarLabel.textContent = isKaoyan ? '今日考研' : '今日专注';
  },

  // 考研模式没有命中记录时，在各时间页面给出一致的最小提示
  modeNotice() {
    if (typeof Settings === 'undefined' || !Settings.isKaoyanMode()) return '';
    if (typeof Records === 'undefined' || Records.getScoped().length > 0) return '';
    return `
      <section class="mode-notice" role="status">
        <span class="mode-notice-mark" aria-hidden="true">研</span>
        <div class="mode-notice-copy">
          <strong>考研模式还空着</strong>
          <p>记录时勾选“计入考研”，或编辑已有记录补上标记。这里只统计考研相关的投入。</p>
        </div>
        <a href="#today" class="mode-notice-action">去记录</a>
      </section>
    `;
  },

  // 全局轻提示：保存成功、计时状态、撤销入口
  toast(message, options = {}) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const item = document.createElement('div');
    item.className = 'toast';
    item.setAttribute('role', 'status');

    const copy = document.createElement('span');
    copy.className = 'toast-message';
    copy.textContent = message;
    item.appendChild(copy);

    let timer = null;
    const close = () => {
      if (timer) clearTimeout(timer);
      item.classList.remove('is-visible');
      item.classList.add('is-leaving');
      window.setTimeout(() => item.remove(), 220);
    };

    if (options.action && typeof options.onAction === 'function') {
      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'toast-action';
      action.textContent = options.action;
      action.addEventListener('click', async () => {
        close();
        try {
          await options.onAction();
        } catch (error) {
          console.error('提示操作失败:', error);
        }
      });
      item.appendChild(action);
    }

    container.appendChild(item);
    // 同一时间只保留最新一条，避免旧的“计时已开始”遮住保存反馈
    container.querySelectorAll('.toast').forEach(node => {
      if (node !== item) node.remove();
    });
    requestAnimationFrame(() => item.classList.add('is-visible'));
    timer = window.setTimeout(close, options.duration || 5000);
  },
  // 路由渲染完成后的统一收尾
  afterRender(route, title) {
    document.body.dataset.route = route;
    this.applyStudyMode();
    if (window.QuickCapture) QuickCapture.bindAll();
    const meta = this.routeMeta[route] || { label: 'STUDY LOG', index: '00', title };

    const titleEl = document.getElementById('topbar-title');
    if (titleEl) titleEl.textContent = meta.title;

    document.querySelectorAll('#nav-links a[data-route]').forEach(link => {
      if (link.dataset.route === route) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    // 当前页面藏在“更多工具”里时自动展开，避免用户找不到当前位置
    const more = document.getElementById('nav-more');
    if (more) {
      more.open = Boolean(more.querySelector('a.active'));
    }

    this.decoratePage(route);
    this.enterPage();
    this.updateSidebar();
    this.animateCounters();
    this.setSyncing(false);
    this.closeNavigation();
  },

  // 顶栏同步状态：导航拉取数据时显示“同步中”，完成后恢复“数据已同步”
  setSyncing(active) {
    const status = document.getElementById('sync-status');
    const label = document.getElementById('sync-label');
    if (!status || !label) return;
    status.classList.toggle('is-syncing', Boolean(active));
    label.textContent = active ? '同步中' : '数据已同步';
  },

  // 给各页面标题加上编辑部式小标签
  decoratePage(route) {
    const page = document.querySelector('#app-content .page-container');
    if (!page) return;

    const head = page.querySelector(':scope > div:first-child');
    if (!head) return;

    const h1 = head.querySelector('h1');
    if (!h1 || head.querySelector('.page-kicker')) return;

    const meta = this.routeMeta[route] || { label: 'STUDY LOG', index: '00' };
    const kicker = document.createElement('div');
    kicker.className = 'page-kicker';
    kicker.innerHTML = `
      <span class="kicker-line" aria-hidden="true"></span>
      <span class="kicker-label">${meta.label}</span>
      <span class="kicker-index">${meta.index} / 09</span>
    `;

    const flex = head.querySelector(':scope > .flex');
    if (flex) {
      head.insertBefore(kicker, flex);
    } else {
      h1.parentNode.insertBefore(kicker, h1);
    }
    head.classList.add('page-head');
  },

  // 路由切换时播放一次入场动画
  enterPage() {
    const page = document.querySelector('#app-content .page-container');
    if (!page) return;
    page.classList.remove('page-enter');
    // 强制浏览器重排，保证再次进入时动画会重新播放
    void page.offsetWidth;
    page.classList.add('page-enter');
    window.setTimeout(() => page.classList.remove('page-enter'), 900);
  },

  // 数字从 0 滚动到目标值
  animateCounters() {
    const counters = document.querySelectorAll('[data-count]');
    if (!counters.length) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    counters.forEach(el => {
      const target = Number(el.dataset.count);
      if (!Number.isFinite(target)) return;
      const suffix = el.dataset.suffix || '';
      const start = performance.now();
      const duration = 900;

      const tick = now => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = `${Math.round(target * eased)}${suffix}`;
        if (progress < 1) requestAnimationFrame(tick);
        else el.textContent = `${target}${suffix}`;
      };
      requestAnimationFrame(tick);
    });
  },

  // 同步侧栏的今日进度
  updateSidebar() {
    const todayEl = document.getElementById('sidebar-today');
    const goalEl = document.getElementById('sidebar-goal');
    const progressEl = document.getElementById('sidebar-progress');
    if (!todayEl || !goalEl || !progressEl) return;

    try {
      if (typeof Records === 'undefined' || typeof Settings === 'undefined') return;
      const today = Records.getTodayTotal();
      const goal = Settings.getDailyGoal() || 120;
      const ratio = Math.min(today / goal, 1);
      todayEl.textContent = typeof formatDuration === 'function' ? formatDuration(today) : `${today} 分钟`;
      goalEl.textContent = `目标 ${goal} 分钟`;
      progressEl.style.transform = `scaleX(${ratio})`;
    } catch (err) {
      // 数据尚未加载时保持默认值，不打断页面
      console.warn('侧栏进度更新失败：', err);
    }
  },

  // 顶栏与侧栏日期
  updateDate() {
    const now = new Date();
    const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const pad = n => String(n).padStart(2, '0');
    const dateText = `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())} ${week[now.getDay()]}`;

    const topbarDate = document.getElementById('topbar-date');
    if (topbarDate) topbarDate.textContent = dateText;

    const sidebarDate = document.getElementById('sidebar-date');
    if (sidebarDate) sidebarDate.textContent = dateText.slice(0, 10);
  },

  // 移动端导航抽屉
  bindNavigation() {
    const toggle = document.getElementById('nav-toggle');
    const scrim = document.getElementById('nav-scrim');
    if (!toggle || !scrim) return;

    const close = () => this.closeNavigation();

    toggle.addEventListener('click', () => {
      const open = !document.body.classList.contains('nav-open');
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
      scrim.hidden = !open;
    });

    scrim.addEventListener('click', close);

    document.querySelectorAll('#nav-links a[data-route]').forEach(link => {
      link.addEventListener('click', close);
    });

    window.addEventListener('hashchange', close);
  },

  closeNavigation() {
    const toggle = document.getElementById('nav-toggle');
    const scrim = document.getElementById('nav-scrim');
    if (!document.body.classList.contains('nav-open')) return;
    document.body.classList.remove('nav-open');
    if (toggle) {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', '打开导航');
    }
    if (scrim) scrim.hidden = true;
  },

  bindViewport() {
    const desktop = window.matchMedia('(min-width: 900px)');
    const onChange = event => {
      if (event.matches) this.closeNavigation();
    };
    if (desktop.addEventListener) desktop.addEventListener('change', onChange);
    else desktop.addListener(onChange);
  },

  // 快捷指令面板
  buildCommandPalette() {
    if (document.getElementById('command-overlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'command-overlay';
    overlay.className = 'command-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '快捷指令');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = `
      <div class="command-panel">
        <div class="command-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.75" cy="10.75" r="6.25"/><path d="m15.5 15.5 4.25 4.25"/></svg>
          <input id="command-input" type="text" placeholder="搜索页面或输入指令…" autocomplete="off" spellcheck="false" aria-controls="command-list" aria-autocomplete="list" />
          <span class="command-hint">ESC</span>
        </div>
        <div id="command-list" class="command-list" role="listbox" aria-label="快捷指令结果"></div>
        <div class="command-foot">
          <span><kbd>↑</kbd> <kbd>↓</kbd> 选择</span>
          <span><kbd>Enter</kbd> 打开</span>
          <span><kbd>Esc</kbd> 关闭</span>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', event => {
      if (event.target === overlay) this.closeCommand();
    });

    const list = document.getElementById('command-list');
    list.addEventListener('click', event => {
      const button = event.target.closest('.command-item');
      if (!button) return;
      this.selectCommand(Number(button.dataset.index));
    });

    list.addEventListener('mouseover', event => {
      const button = event.target.closest('.command-item');
      if (!button) return;
      this._commandIndex = Number(button.dataset.index);
      this.syncCommandActive();
    });
  },

  bindCommand() {
    const trigger = document.getElementById('command-trigger');
    const input = document.getElementById('command-input');
    if (!trigger || !input) return;

    trigger.addEventListener('click', () => this.openCommand());
    input.addEventListener('input', () => this.renderCommands(input.value));
    input.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.moveCommand(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.moveCommand(-1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        this.selectCommand(this._commandIndex);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.closeCommand();
      }
    });
  },

  openCommand() {
    const overlay = document.getElementById('command-overlay');
    const input = document.getElementById('command-input');
    if (!overlay || !input) return;

    this._lastFocused = document.activeElement;
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('command-open');
    input.value = '';
    this.renderCommands('');
    window.setTimeout(() => input.focus(), 40);
  },

  closeCommand() {
    const overlay = document.getElementById('command-overlay');
    if (!overlay || !overlay.classList.contains('is-open')) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('command-open');
    if (this._lastFocused && typeof this._lastFocused.focus === 'function') {
      this._lastFocused.focus();
    }
  },

  renderCommands(query) {
    const list = document.getElementById('command-list');
    if (!list) return;

    const keyword = query.trim().toLowerCase();
    const matched = this.commands.filter(item => {
      if (!keyword) return true;
      return `${item.label} ${item.hint} ${item.keywords}`.toLowerCase().includes(keyword);
    });

    this._commandResults = matched;
    this._commandIndex = 0;

    if (!matched.length) {
      list.innerHTML = '<div class="command-empty">没有匹配的页面或指令</div>';
      return;
    }

    const groups = keyword
      ? [{ label: '匹配结果', items: matched }]
      : [
          { label: '核心页面', items: matched.filter(item => item.group === '核心页面') },
          { label: '工具', items: matched.filter(item => item.group === '工具') },
          { label: '快捷动作', items: matched.filter(item => item.group === '快捷动作') }
        ];

    let globalIndex = 0;
    list.innerHTML = groups.map(group => {
      if (!group.items.length) return '';
      return `
        <div class="command-group-label">${group.label}</div>
        ${group.items.map(item => {
          const index = globalIndex++;
          return `
            <button type="button" class="command-item ${index === 0 ? 'is-active' : ''}" data-index="${index}" role="option" aria-selected="${index === 0}">
              <span class="command-item-index">${item.key}</span>
              <span class="command-item-copy">
                <strong>${item.label}</strong>
                <small>${item.hint}</small>
              </span>
              <span class="command-item-enter">OPEN</span>
            </button>
          `;
        }).join('')}
      `;
    }).join('');
  },

  moveCommand(step) {
    const total = this._commandResults.length;
    if (!total) return;
    this._commandIndex = (this._commandIndex + step + total) % total;
    this.syncCommandActive();
  },

  syncCommandActive() {
    const buttons = document.querySelectorAll('#command-list .command-item');
    buttons.forEach(button => {
      const active = Number(button.dataset.index) === this._commandIndex;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
      if (active) button.scrollIntoView({ block: 'nearest' });
    });
  },

  selectCommand(index) {
    const item = this._commandResults[index];
    if (!item) return;
    this.closeCommand();

    const current = window.location.hash.replace('#', '') || 'home';
    if (current === item.route) {
      if (typeof Router !== 'undefined') Router.navigate();
    } else {
      window.location.hash = item.route;
    }
  },

  bindGlobalKeys() {
    document.addEventListener('keydown', event => {
      const key = event.key.toLowerCase();
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault();
        const overlay = document.getElementById('command-overlay');
        if (overlay?.classList.contains('is-open')) this.closeCommand();
        else this.openCommand();
        return;
      }

      if (event.key === 'Escape') {
        this.closeCommand();
        this.closeNavigation();
      }

      // 在非输入状态下按 / 直接打开快捷指令，方便键盘操作
      if (event.key === '/' && !isTyping) {
        event.preventDefault();
        this.openCommand();
      }
    });
  }
};

window.UI = UI;
document.addEventListener('DOMContentLoaded', () => UI.init());
