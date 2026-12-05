function renderSearch() {
  const params = new URLSearchParams(window.location.search);
  const keyword = params.get('q') || '';
  const type = params.get('type') || 'all';
  // 高级筛选参数
  const advDateStart = params.get('dateStart') || '';
  const advDateEnd = params.get('dateEnd') || '';
  const advCategory = params.get('category') || '';
  const advDurationMin = params.get('durationMin') || '';
  const advDurationMax = params.get('durationMax') || '';
  const showAdvanced = params.get('advanced') === '1';

  // 搜索历史
  const searchHistory = JSON.parse(localStorage.getItem('st_search_history') || '[]');

  // 热门搜索标签：从所有分类和笔记标签中提取
  const allCategories = Settings.getCategories();
  const allTags = Notes.getAllTags();
  const hotKeywords = [...new Set([...allCategories, ...allTags])].slice(0, 8);

  // 执行搜索（含高级筛选）
  let results = [];
  let recordCount = 0, noteCount = 0, taskCount = 0;
  if (keyword) {
    // 保存搜索历史
    const newHistory = [keyword, ...searchHistory.filter(k => k !== keyword)].slice(0, 5);
    localStorage.setItem('st_search_history', JSON.stringify(newHistory));

    if (type === 'all' || type === 'records') {
      let recs = Records.getScoped().filter(r =>
        r.subject.includes(keyword) || (r.content && r.content.includes(keyword)) || r.category.includes(keyword)
      );
      // 高级筛选：日期范围
      if (advDateStart) recs = recs.filter(r => r.date >= advDateStart);
      if (advDateEnd) recs = recs.filter(r => r.date <= advDateEnd);
      // 高级筛选：分类
      if (advCategory) recs = recs.filter(r => r.category === advCategory);
      // 高级筛选：时长范围
      if (advDurationMin) recs = recs.filter(r => r.duration >= parseInt(advDurationMin));
      if (advDurationMax) recs = recs.filter(r => r.duration <= parseInt(advDurationMax));
      recordCount = recs.length;
      recs.forEach(r => results.push({ type: 'record', data: r }));
    }
    if (type === 'all' || type === 'notes') {
      let noteResults = Notes.search(keyword);
      // 高级筛选：日期范围（笔记用 updatedAt 或 createdAt）
      if (advDateStart) noteResults = noteResults.filter(n => (n.updatedAt || n.createdAt || '').slice(0, 10) >= advDateStart);
      if (advDateEnd) noteResults = noteResults.filter(n => (n.updatedAt || n.createdAt || '').slice(0, 10) <= advDateEnd);
      noteCount = noteResults.length;
      noteResults.forEach(n => results.push({ type: 'note', data: n }));
    }
    if (type === 'all' || type === 'tasks') {
      let taskResults = Tasks.getAll().filter(t =>
        t.title.includes(keyword) || (t.description && t.description.includes(keyword))
      );
      // 高级筛选：日期范围（任务用 dueDate）
      if (advDateStart) taskResults = taskResults.filter(t => t.dueDate >= advDateStart);
      if (advDateEnd) taskResults = taskResults.filter(t => t.dueDate <= advDateEnd);
      taskCount = taskResults.length;
      taskResults.forEach(t => results.push({ type: 'task', data: t }));
    }
  }

  // 搜索建议关键词
  const suggestionKeywords = hotKeywords.slice(0, 5);

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">搜索</h1>
        <p class="text-sm text-coffee-300 mt-1">${Settings.isKaoyanMode() ? '考研模式：记录结果只包含计入考研的时间' : '全局搜索学习记录、笔记和任务'}</p>
      </div>

      ${UI.modeNotice()}

      <!-- 搜索区 -->
      <div class="card p-5 mb-6">
        <form id="search-form" class="flex gap-3">
          <div class="relative flex-1">
            <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-coffee-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
            <input type="text" name="q" value="${keyword}" placeholder="输入关键词搜索..." class="input-field pl-9" autofocus>
          </div>
          <select name="type" class="input-field w-32">
            <option value="all" ${type === 'all' ? 'selected' : ''}>全部</option>
            <option value="records" ${type === 'records' ? 'selected' : ''}>学习记录</option>
            <option value="notes" ${type === 'notes' ? 'selected' : ''}>笔记</option>
            <option value="tasks" ${type === 'tasks' ? 'selected' : ''}>任务</option>
          </select>
          <button type="submit" class="btn btn-primary">搜索</button>
          <button type="button" onclick="toggleAdvancedSearch()" class="btn btn-outline" id="advanced-toggle-btn">${showAdvanced ? '收起筛选' : '高级筛选'}</button>
        </form>

        <!-- 热门搜索标签 -->
        ${hotKeywords.length > 0 ? `
          <div class="mt-4 pt-3 border-t border-cream-200">
            <span class="text-[11px] text-coffee-300 mr-2">热门搜索</span>
            <div class="inline-flex flex-wrap gap-1.5">
              ${hotKeywords.map(k => `
                <button type="button" onclick="quickSearch('${k}')" class="px-2.5 py-1 bg-cream-50 hover:bg-cream-200 rounded-full text-xs text-coffee-500 transition-colors">${k}</button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- 高级筛选面板 -->
        <div id="advanced-filter-panel" class="mt-4 ${showAdvanced ? '' : 'hidden'}" style="${showAdvanced ? '' : 'display:none'}">
          <div class="p-4 bg-cream-50 rounded-lg border border-cream-400">
            <div class="text-xs font-medium text-coffee-700 mb-3">高级筛选条件</div>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label class="block text-[11px] text-coffee-300 mb-1">开始日期</label>
                <input type="date" name="dateStart" value="${advDateStart}" class="input-field text-sm">
              </div>
              <div>
                <label class="block text-[11px] text-coffee-300 mb-1">结束日期</label>
                <input type="date" name="dateEnd" value="${advDateEnd}" class="input-field text-sm">
              </div>
              <div>
                <label class="block text-[11px] text-coffee-300 mb-1">分类筛选</label>
                <select name="category" class="input-field text-sm">
                  <option value="">全部分类</option>
                  ${Settings.getCategories().map(c => `<option value="${c}" ${advCategory === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[11px] text-coffee-300 mb-1">最短时长</label>
                  <input type="number" name="durationMin" value="${advDurationMin}" placeholder="分钟" min="0" class="input-field text-sm">
                </div>
                <div>
                  <label class="block text-[11px] text-coffee-300 mb-1">最长时长</label>
                  <input type="number" name="durationMax" value="${advDurationMax}" placeholder="分钟" min="0" class="input-field text-sm">
                </div>
              </div>
            </div>
            <div class="mt-3 flex gap-2">
              <button type="submit" class="btn btn-primary text-xs py-1.5">应用筛选并搜索</button>
              <button type="button" onclick="clearAdvancedFilters()" class="btn btn-outline text-xs py-1.5">清除筛选</button>
            </div>
          </div>
        </div>
      </div>

      <!-- 搜索结果 -->
      ${keyword ? `
        <div class="card">
          <div class="flex items-center justify-between p-5 border-b border-cream-400">
            <h2 class="text-sm font-medium text-coffee-700">搜索结果</h2>
            <!-- 分类型统计汇总条 -->
            <div class="flex items-center gap-3 text-xs text-coffee-300">
              <span>学习记录 <strong class="text-coffee-500">${recordCount}</strong> 条</span>
              <span class="text-cream-300">/</span>
              <span>笔记 <strong class="text-coffee-500">${noteCount}</strong> 条</span>
              <span class="text-cream-300">/</span>
              <span>任务 <strong class="text-coffee-500">${taskCount}</strong> 条</span>
              <span class="text-cream-300">/</span>
              <span>共 <strong class="text-coffee-700">${results.length}</strong> 条</span>
            </div>
          </div>
          ${results.length === 0 ? `
            <div class="empty-state">
              <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
              <p class="text-sm">未找到匹配结果</p>
              <p class="text-xs mt-1">尝试更换关键词或调整筛选条件</p>
              <!-- 搜索建议 -->
              <div class="mt-4 pt-4 border-t border-cream-200">
                <p class="text-xs text-coffee-300 mb-2">试试搜索以下关键词：</p>
                <div class="flex flex-wrap justify-center gap-2">
                  ${suggestionKeywords.map(k => `
                    <button onclick="quickSearch('${k}')" class="px-3 py-1 bg-cream-50 hover:bg-cream-200 rounded-full text-xs text-mist-500 transition-colors">${k}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          ` : `
            <div class="divide-y divide-cream-200">
              ${results.map(item => {
                if (item.type === 'record') {
                  const r = item.data;
                  return `
                    <div class="list-item">
                      <div class="flex items-center gap-2 mb-1">
                        <span class="tag tag-cafe">学习记录</span>
                        <span class="tag tag-mist">${r.category}</span>
                        <span class="text-[11px] text-coffee-300">${r.date}</span>
                      </div>
                      <div class="text-sm text-coffee-700">${r.subject}</div>
                      <div class="text-xs text-coffee-300 mt-1">${formatDuration(r.duration)} · ${r.content || '无详细内容'}</div>
                    </div>
                  `;
                } else if (item.type === 'note') {
                  const n = item.data;
                  return `
                    <div class="list-item">
                      <div class="flex items-center gap-2 mb-1">
                        <span class="tag tag-mist">笔记</span>
                        ${n.tags.map(t => `<span class="tag tag-warm">${t}</span>`).join('')}
                      </div>
                      <div class="text-sm text-coffee-700">${n.title}</div>
                      <div class="text-xs text-coffee-300 mt-1 line-clamp-2">${n.content}</div>
                    </div>
                  `;
                } else {
                  const t = item.data;
                  return `
                    <div class="list-item">
                      <div class="flex items-center gap-2 mb-1">
                        <span class="tag tag-warm">任务</span>
                        <span class="priority-${t.priority} text-[11px]">${{high:'高',medium:'中',low:'低'}[t.priority]}优先级</span>
                        <span class="text-[11px] text-coffee-300">${t.dueDate}</span>
                      </div>
                      <div class="text-sm text-coffee-700 ${t.completed ? 'line-through text-coffee-300' : ''}">${t.title}</div>
                      <div class="text-xs text-coffee-300 mt-1">${t.description || '无描述'}</div>
                    </div>
                  `;
                }
              }).join('')}
            </div>
          `}
        </div>
      ` : `
        <!-- 无搜索词时显示最近搜索记录 -->
        <div class="card p-8 text-center mb-6">
          <svg class="w-12 h-12 mx-auto mb-4 text-cream-300" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
          <p class="text-sm text-coffee-300">输入关键词开始搜索</p>
          <p class="text-xs text-coffee-300 mt-1">支持搜索学习记录、笔记和任务</p>
        </div>
        ${searchHistory.length > 0 ? `
          <div class="card p-5">
            <div class="flex items-center justify-between mb-3">
              <h2 class="text-sm font-medium text-coffee-700">最近搜索</h2>
              <button onclick="clearSearchHistory()" class="text-[11px] text-coffee-300 hover:text-red-400 transition-colors">清除历史</button>
            </div>
            <div class="flex flex-wrap gap-2">
              ${searchHistory.map(h => `
                <button onclick="quickSearch('${h}')" class="flex items-center gap-1.5 px-3 py-1.5 bg-cream-50 hover:bg-cream-200 rounded-md text-sm text-coffee-500 transition-colors">
                  <svg class="w-3 h-3 text-coffee-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  ${h}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}
      `}
    </div>
  `;
}

// 搜索辅助函数：快速搜索
function quickSearch(keyword) {
  const url = new URL(window.location.href);
  url.searchParams.set('q', keyword);
  url.searchParams.delete('page');
  window.history.replaceState({}, '', url.toString());
  Router.navigate();
}

// 切换高级筛选面板
function toggleAdvancedSearch() {
  const url = new URL(window.location.href);
  const panel = document.getElementById('advanced-filter-panel');
  const btn = document.getElementById('advanced-toggle-btn');
  if (panel && panel.style.display === 'none') {
    panel.style.display = '';
    panel.classList.remove('hidden');
    btn.textContent = '收起筛选';
    url.searchParams.set('advanced', '1');
  } else if (panel) {
    panel.style.display = 'none';
    btn.textContent = '高级筛选';
    url.searchParams.delete('advanced');
  }
  window.history.replaceState({}, '', url.toString());
}

// 清除高级筛选
function clearAdvancedFilters() {
  const url = new URL(window.location.href);
  url.searchParams.delete('dateStart');
  url.searchParams.delete('dateEnd');
  url.searchParams.delete('category');
  url.searchParams.delete('durationMin');
  url.searchParams.delete('durationMax');
  window.history.replaceState({}, '', url.toString());
  Router.navigate();
}

// 清除搜索历史
function clearSearchHistory() {
  localStorage.removeItem('st_search_history');
  Router.navigate();
}

