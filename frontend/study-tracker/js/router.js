/**
 * router.js - 原生 JavaScript 路由系统
 * 基于 hash 路由实现 SPA 页面切换
 *
 * 体验原则：缓存优先渲染，后台再按当前页面校验数据。
 * - 冷启动才阻塞等待数据
 * - 后续切页立即出页面，不再每次显示“正在整理你的学习数据…”
 * - 后台刷新只在数据真的变化且用户没有在输入时，才原地更新当前页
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

  // 导航序号：快速连续切页时，旧请求不允许覆盖新页面
  _navSeq: 0,
  _hasRendered: false,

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

  // 执行导航：冷启动阻塞加载，之后缓存优先
  async navigate() {
    const hash = window.location.hash.replace('#', '') || 'home';
    const route = this.routes[hash];

    if (!route) {
      window.location.hash = 'home';
      return;
    }

    const seq = ++this._navSeq;
    this.currentRoute = hash;
    document.title = `${route.title} - 每日学习记录`;
    document.body.dataset.route = hash;

    const contentEl = document.getElementById('app-content');
    if (!contentEl) return;

    // 极少数没有经过 app.js 预加载的入口，才显示一次阻塞加载
    if (!Cache.loaded) {
      contentEl.innerHTML = `
        <div class="page-container">
          <div class="route-loading" role="status" aria-live="polite">
            <span class="route-loading-mark" aria-hidden="true"></span>
            <span>正在整理你的学习数据…</span>
          </div>
        </div>
      `;
      if (window.UI && typeof UI.setSyncing === 'function') UI.setSyncing(true);

      try {
        await Cache.loadAll();
      } catch (e) {
        if (seq !== this._navSeq) return;
        console.error('导航失败:', e);
        contentEl.innerHTML = this.renderError(e);
        return;
      } finally {
        if (seq === this._navSeq && window.UI && typeof UI.setSyncing === 'function') {
          UI.setSyncing(false);
        }
      }
      if (seq !== this._navSeq) return;
    }

    // 立即用缓存渲染，切页不再等待网络
    this.renderRoute(route, hash, { scrollTop: true });
    this._hasRendered = true;

    // 数据不够新时，后台静默校验；页面已经可交互
    if (Cache.routeDomains(hash).length && !Cache.isFresh()) {
      this.revalidate(hash, seq);
    }
  },

  renderRoute(route, hash, { scrollTop = false } = {}) {
    const contentEl = document.getElementById('app-content');
    if (!contentEl) return;

    const previousScroll = window.scrollY;
    contentEl.innerHTML = route.render();

    if (route.postRender) route.postRender();

    this.updateNavActive();

    if (window.UI && typeof UI.afterRender === 'function') {
      UI.afterRender(hash, route.title);
    }

    window.scrollTo(0, scrollTop ? 0 : previousScroll);
  },

  // 后台按当前页面校验数据，不阻塞交互
  async revalidate(hash, seq) {
    const route = this.routes[hash];
    if (!route) return;

    if (window.UI && typeof UI.setSyncing === 'function') UI.setSyncing(true);

    try {
      const changed = await Cache.refreshForRoute(hash);

      // 用户在请求期间切走了，结果只留在缓存，不碰当前页面
      if (seq !== this._navSeq || this.currentRoute !== hash) return;

      if (changed && this.canSoftRefresh()) {
        // 数据真的变了才原地更新，并保留滚动位置
        this.renderRoute(route, hash, { scrollTop: false });
      }
    } catch (e) {
      console.warn('后台同步失败，继续使用缓存页面:', e);
      if (seq === this._navSeq && window.UI && typeof UI.toast === 'function') {
        UI.toast('同步失败，当前显示的是缓存数据', { type: 'warning' });
      }
    } finally {
      if (seq === this._navSeq && window.UI && typeof UI.setSyncing === 'function') {
        UI.setSyncing(false);
      }
    }
  },

  // 用户正在输入、展开详细表单或打开命令面板时，不做原地重渲染，避免打断操作
  canSoftRefresh() {
    if (document.querySelector('.command-palette.is-open, #command-palette.is-open')) return false;
    if (document.querySelector('#app-content details[open]')) return false;
    if (document.querySelector('#app-content form[data-dirty="1"]')) return false;

    const active = document.activeElement;
    if (active && active.closest('#app-content')) {
      const tag = active.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(tag)) return false;
      if (active.isContentEditable) return false;
    }

    return true;
  },

  renderError(error) {
    return `
      <div class="page-container">
        <div class="card p-8 text-center max-w-md mx-auto mt-20">
          <svg class="w-12 h-12 mx-auto mb-4 text-clay-500" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"/>
          </svg>
          <h2 class="text-lg font-medium text-coffee-700 mb-2">数据加载失败</h2>
          <p class="text-sm text-coffee-400 mb-4">请确认后端服务已启动</p>
          <p class="text-xs text-coffee-300 mb-4">${error.message}</p>
          <button onclick="location.reload()" class="btn btn-primary">重试</button>
        </div>
      </div>
    `;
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
