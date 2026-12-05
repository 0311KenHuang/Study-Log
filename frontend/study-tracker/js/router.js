/**
 * router.js - 原生 JavaScript 路由系统
 * 基于 hash 路由实现 SPA 页面切换
 * 已改为异步导航：每次切换页面前先从后端拉取最新数据，保证前后端同步
 */

const Router = {
  // 当前路由
  currentRoute: 'home',

  // 路由映射表
  routes: {
    home: { title: '概览', render: renderHome },
    today: { title: '记录', render: renderToday },
    calendar: { title: '日历', render: renderCalendar },
    stats: { title: '学习轨迹', render: renderStats },
    notes: { title: '笔记', render: renderNotes },
    search: { title: '搜索', render: renderSearch },
    tasks: { title: '任务', render: renderTasks },
    backup: { title: '备份', render: renderBackup },
    settings: { title: '设置', render: renderSettings }
  },

  // 是否正在导航中（防止重复触发）
  _navigating: false,

  // 初始化路由
  init() {
    // 监听 hash 变化
    window.addEventListener('hashchange', () => this.navigate());

    // 监听导航链接点击
    document.querySelectorAll('#nav-links a[data-route]').forEach(link => {
      link.addEventListener('click', (e) => {
        const route = link.getAttribute('data-route');
        if (route === this.currentRoute) {
          e.preventDefault();
          return;
        }
        this.currentRoute = route;
        this.updateNavActive();
      });
    });

    // 初始导航
    this.navigate();
  },

  // 执行导航（异步：先拉取后端最新数据，再渲染页面）
  async navigate() {
    const hash = window.location.hash.replace('#', '') || 'home';
    const route = this.routes[hash];

    if (!route) {
      window.location.hash = 'home';
      return;
    }

    // 防止重复导航
    if (this._navigating) return;
    this._navigating = true;

    this.currentRoute = hash;
    document.title = `${route.title} - 每日学习记录`;
    document.body.dataset.route = hash;

    const contentEl = document.getElementById('app-content');

    // 显示加载状态（仅对非首页显示轻量加载指示）
    if (Cache.loaded) {
      contentEl.innerHTML = `
        <div class="page-container">
          <div class="route-loading" role="status" aria-live="polite">
            <span class="route-loading-mark" aria-hidden="true"></span>
            <span>正在整理你的学习数据…</span>
          </div>
        </div>
      `;
    }

    // 顶栏先进入“同步中”，数据拉取完成后再恢复
    if (window.UI && typeof UI.setSyncing === 'function') {
      UI.setSyncing(true);
    }

    try {
      // 从后端拉取最新数据（保证前后端同步）
      if (Cache.loaded) {
        await Cache.refreshAll();
      }
      // 渲染页面内容
      contentEl.innerHTML = route.render();

      // 绑定页面内事件
      if (route.postRender) {
        route.postRender();
      }

      // 更新导航激活状态
      this.updateNavActive();

      // 视觉层收尾：标题装饰、入场、侧栏进度、数字动画
      if (window.UI && typeof UI.afterRender === 'function') {
        UI.afterRender(hash, route.title);
      }

      // 滚动到顶部
      window.scrollTo(0, 0);
    } catch (e) {
      console.error('导航失败:', e);
      contentEl.innerHTML = `
        <div class="page-container">
          <div class="card p-8 text-center max-w-md mx-auto mt-20">
            <svg class="w-12 h-12 mx-auto mb-4 text-clay-500" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"/>
            </svg>
            <h2 class="text-lg font-medium text-coffee-700 mb-2">数据加载失败</h2>
            <p class="text-sm text-coffee-400 mb-4">请确认后端服务已启动</p>
            <p class="text-xs text-coffee-300 mb-4">${e.message}</p>
            <button onclick="location.reload()" class="btn btn-primary">重试</button>
          </div>
        </div>
      `;
    } finally {
      this._navigating = false;
      if (window.UI && typeof UI.setSyncing === 'function') {
        UI.setSyncing(false);
      }
    }
  },

  // 更新导航栏激活状态
  updateNavActive() {
    document.querySelectorAll('#nav-links a[data-route]').forEach(link => {
      const route = link.getAttribute('data-route');
      if (route === this.currentRoute) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      } else {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
      }
    });
  },

  // 程序化跳转
  go(route) {
    window.location.hash = route;
  }
};
