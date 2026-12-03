// ==================== 5. 笔记资料库 ====================
function renderNotes() {
  const notes = Notes.getAll();
  const tags = Notes.getAllTags();
  const activeTag = new URLSearchParams(window.location.search).get('tag') || '';
  const filteredNotes = activeTag ? Notes.getByTag(activeTag) : notes;

  // === 笔记统计卡片 ===
  const totalNotes = notes.length;
  const totalTags = tags.length;
  // 本周新增
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  weekAgo.setHours(0, 0, 0, 0);
  const weekNewCount = notes.filter(n => {
    if (!n.createdAt) return false;
    const created = new Date(n.createdAt);
    return !Number.isNaN(created.getTime()) && created >= weekAgo;
  }).length;
  // 平均内容长度
  const avgLen = totalNotes > 0 ? Math.round(notes.reduce((s, n) => s + n.content.length, 0) / totalNotes) : 0;

  // === 标签统计（每个标签的笔记数量） ===
  const tagCountMap = {};
  notes.forEach(n => {
    n.tags.forEach(t => {
      tagCountMap[t] = (tagCountMap[t] || 0) + 1;
    });
  });
  const tagCountEntries = Object.entries(tagCountMap).sort((a, b) => b[1] - a[1]);

  // === 笔记类型分布（按标签统计，Top 10） ===
  const top10Tags = tagCountEntries.slice(0, 10);
  const maxTagCount = top10Tags.length > 0 ? top10Tags[0][1] : 1;

  // 应用本地搜索过滤
  const searchKeyword = new URLSearchParams(window.location.search).get('q') || '';
  let displayNotes = filteredNotes;
  if (searchKeyword) {
    const kw = searchKeyword.toLowerCase();
    displayNotes = filteredNotes.filter(n =>
      n.title.toLowerCase().includes(kw) ||
      n.content.toLowerCase().includes(kw)
    );
  }

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-2xl font-light text-coffee-700 tracking-tight">笔记资料库</h1>
            <p class="text-sm text-coffee-300 mt-1">共 ${notes.length} 条笔记 · 沉淀学习所得</p>
          </div>
        </div>
      </div>

      <!-- 笔记统计卡片 -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div class="card p-4 text-center">
          <div class="stat-number text-xl">${totalNotes}</div>
          <div class="stat-label text-[11px]">总笔记数</div>
        </div>
        <div class="card p-4 text-center">
          <div class="stat-number text-xl">${totalTags}</div>
          <div class="stat-label text-[11px]">总标签数</div>
        </div>
        <div class="card p-4 text-center">
          <div class="stat-number text-xl">${weekNewCount}</div>
          <div class="stat-label text-[11px]">本周新增</div>
        </div>
        <div class="card p-4 text-center">
          <div class="stat-number text-xl">${avgLen}</div>
          <div class="stat-label text-[11px]">平均内容长度</div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- 左侧：录入 + 标签 -->
        <div class="space-y-6">
          <!-- 笔记录入 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-4">新建笔记</h2>
            <form id="note-form" class="space-y-3">
              <div>
                <label class="block text-xs text-coffee-300 mb-1.5">标题</label>
                <input type="text" name="title" placeholder="笔记标题" class="input-field" required>
              </div>
              <div>
                <label class="block text-xs text-coffee-300 mb-1.5">标签（逗号分隔）</label>
                <input type="text" name="tags" placeholder="编程, JavaScript" class="input-field">
              </div>
              <div>
                <label class="block text-xs text-coffee-300 mb-1.5">内容</label>
                <textarea name="content" rows="5" placeholder="记录你的学习笔记..." class="input-field resize-none" required></textarea>
              </div>
              <button type="submit" class="btn btn-primary w-full">保存笔记</button>
            </form>
          </div>

          <!-- 标签筛选（带标签统计） -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-3">标签筛选</h2>
            <div class="flex flex-wrap gap-2">
              <button onclick="filterNotesByTag('')" class="tag ${activeTag === '' ? 'tag-mist' : 'tag-warm'} cursor-pointer">全部 (${totalNotes})</button>
              ${tags.map(t => `
                <button onclick="filterNotesByTag('${t}')" class="tag ${activeTag === t ? 'tag-mist' : 'tag-warm'} cursor-pointer">${t} (${tagCountMap[t] || 0})</button>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- 右侧：搜索 + 笔记列表 -->
        <div class="lg:col-span-2 space-y-6">
          <!-- 笔记搜索框 -->
          <div class="card p-4">
            <form id="notes-search-form" class="flex gap-3">
              <div class="relative flex-1">
                <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-coffee-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
                <input type="text" name="q" value="${searchKeyword}" placeholder="搜索笔记标题或内容..." class="input-field pl-9">
              </div>
              <button type="submit" class="btn btn-secondary">搜索</button>
              ${searchKeyword ? `<button type="button" onclick="clearNotesSearch()" class="btn btn-outline text-xs">清除</button>` : ''}
            </form>
          </div>

          <!-- 笔记列表 -->
          <div class="card">
            <div class="flex items-center justify-between p-5 border-b border-cream-400">
              <h2 class="text-sm font-medium text-coffee-700">笔记列表</h2>
              <span class="text-xs text-coffee-300">${displayNotes.length} 条${searchKeyword ? ` · 搜索"${searchKeyword}"` : (activeTag ? ` · 标签: ${activeTag}` : '')}</span>
            </div>
            ${displayNotes.length === 0 ? `
              <div class="empty-state">
                <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"/></svg>
                <p class="text-sm">${searchKeyword ? '未找到匹配的笔记' : '暂无笔记'}</p>
              </div>
            ` : `
              <div class="divide-y divide-cream-200">
                ${displayNotes.map(n => `
                  <div class="list-item group">
                    <div class="flex items-start justify-between">
                      <div class="flex-1 min-w-0">
                        <details class="w-full">
                          <summary class="cursor-pointer list-none flex items-center justify-between">
                            <h3 class="text-sm font-medium text-coffee-700 mb-1">${n.title}</h3>
                            <span class="text-[10px] text-coffee-300 shrink-0 ml-2 group-hover:text-coffee-500 transition-colors">展开</span>
                          </summary>
                          <div class="mt-2 text-xs text-coffee-500 leading-relaxed whitespace-pre-wrap">${n.content}</div>
                        </details>
                        <div class="flex items-center gap-2 mt-2">
                          ${n.tags.map(t => `<span class="tag tag-warm">${t}</span>`).join('')}
                          <span class="text-[11px] text-coffee-300">${n.createdAt ? new Date(n.createdAt).toLocaleDateString('zh-CN') : '—'}</span>
                        </div>
                      </div>
                      <div class="flex items-center gap-1 ml-3 shrink-0">
                        <button onclick="editNote('${n.id}')" class="opacity-0 group-hover:opacity-100 text-coffee-300 hover:text-clay-500 transition-opacity" title="编辑">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                        </button>
                        <button onclick="deleteNote('${n.id}')" class="opacity-0 group-hover:opacity-100 text-coffee-300 hover:text-red-400 transition-opacity" title="删除">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                        </button>
                      </div>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <!-- 笔记类型分布统计 -->
          ${top10Tags.length > 0 ? `
            <div class="card p-5">
              <h2 class="text-sm font-medium text-coffee-700 mb-4">笔记类型分布</h2>
              <div class="space-y-2.5">
                ${top10Tags.map(([tag, count]) => {
                  const barWidth = Math.round((count / maxTagCount) * 100);
                  return `
                    <div>
                      <div class="flex justify-between text-xs mb-1.5">
                        <span class="text-coffee-500">${tag}</span>
                        <span class="text-coffee-300">${count} 条</span>
                      </div>
                      <div class="progress-bar">
                        <div class="progress-bar-fill bg-coffee-300" style="width:${barWidth}%"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function filterNotesByTag(tag) {
  const url = new URL(window.location.href);
  if (tag) url.searchParams.set('tag', tag);
  else url.searchParams.delete('tag');
  url.searchParams.delete('q'); // 切换标签时清除搜索
  window.history.replaceState({}, '', url.toString());
  Router.navigate();
}

// 清除笔记搜索
function clearNotesSearch() {
  const url = new URL(window.location.href);
  url.searchParams.delete('q');
  window.history.replaceState({}, '', url.toString());
  Router.navigate();
}

// ==================== 6. 检索查询 ====================
