// ==================== 7. 计划任务 ====================
function renderTasks() {
  const allTasks = Tasks.getAll();
  const pendingTasks = Tasks.getPending();
  const completedTasks = Tasks.getCompleted();
  const stats = Tasks.getStats();
  const params = new URLSearchParams(window.location.search);
  const filter = params.get('filter') || 'all';
  const priority = params.get('priority') || '';

  // 按状态筛选
  let displayTasks = allTasks;
  if (filter === 'pending') displayTasks = pendingTasks;
  if (filter === 'completed') displayTasks = completedTasks;

  // 按优先级筛选
  if (priority) {
    displayTasks = displayTasks.filter(t => t.priority === priority);
  }

  // 各优先级数量统计（基于全部任务）
  const highCount = allTasks.filter(t => t.priority === 'high').length;
  const mediumCount = allTasks.filter(t => t.priority === 'medium').length;
  const lowCount = allTasks.filter(t => t.priority === 'low').length;

  // 完成率
  const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
  const pendingRate = stats.total > 0 ? Math.round((stats.pending / stats.total) * 100) : 0;

  // 本周任务概览
  const today = new Date();
  const todayDow = today.getDay() || 7; // 1=周一...7=周日
  const monday = new Date(today);
  monday.setDate(today.getDate() - todayDow + 1);
  const mondayStr = formatLocalDate(monday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const sundayStr = formatLocalDate(sunday);
  const weekTasks = allTasks.filter(t => t.dueDate >= mondayStr && t.dueDate <= sundayStr);
  const weekCompleted = weekTasks.filter(t => t.completed).length;
  const weekRate = weekTasks.length > 0 ? Math.round((weekCompleted / weekTasks.length) * 100) : 0;

  // 逾期任务（截止日期 < 今天 且未完成）
  const todayStr = getTodayString();
  const overdueTasks = allTasks.filter(t => !t.completed && t.dueDate < todayStr);

  // 按截止日期排序，优先显示未完成
  displayTasks.sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return (a.dueDate || '').localeCompare(b.dueDate || '');
  });

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">计划任务</h1>
        <p class="text-sm text-coffee-300 mt-1">管理学习任务 · ${stats.completed}/${stats.total} 已完成</p>
      </div>

      <!-- 任务统计卡片行 -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div class="card p-4">
          <div class="flex items-center justify-between mb-2">
            <div class="stat-label">总任务数</div>
            <div class="stat-number text-lg">${stats.total}</div>
          </div>
          <div class="progress-bar">
            <div class="progress-bar-fill bg-coffee-300" style="width:100%"></div>
          </div>
          <div class="text-[11px] text-coffee-300 mt-1.5">高 ${highCount} / 中 ${mediumCount} / 低 ${lowCount}</div>
        </div>
        <div class="card p-4">
          <div class="flex items-center justify-between mb-2">
            <div class="stat-label">已完成</div>
            <div class="stat-number text-lg text-mist-500">${stats.completed}</div>
          </div>
          <div class="progress-bar">
            <div class="progress-bar-fill bg-mist-400" style="width:${completionRate}%"></div>
          </div>
          <div class="text-[11px] text-coffee-300 mt-1.5">完成率 ${completionRate}%</div>
        </div>
        <div class="card p-4">
          <div class="flex items-center justify-between mb-2">
            <div class="stat-label">待完成</div>
            <div class="stat-number text-lg text-coffee-400">${stats.pending}</div>
          </div>
          <div class="progress-bar">
            <div class="progress-bar-fill bg-coffee-100" style="width:${pendingRate}%"></div>
          </div>
          <div class="text-[11px] text-coffee-300 mt-1.5">占比 ${pendingRate}%</div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- 左侧：录入 + 筛选 + 概览 -->
        <div class="space-y-6">
          <!-- 任务录入 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-4">添加任务</h2>
            <form id="task-form" class="space-y-3">
              <div>
                <label class="block text-xs text-coffee-300 mb-1.5">任务标题</label>
                <input type="text" name="title" placeholder="任务名称" class="input-field" required>
              </div>
              <div>
                <label class="block text-xs text-coffee-300 mb-1.5">描述</label>
                <input type="text" name="description" placeholder="任务描述（可选）" class="input-field">
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs text-coffee-300 mb-1.5">优先级</label>
                  <select name="priority" class="input-field">
                    <option value="high">高</option>
                    <option value="medium" selected>中</option>
                    <option value="low">低</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs text-coffee-300 mb-1.5">截止日期</label>
                  <input type="date" name="dueDate" value="${todayStr}" class="input-field">
                </div>
              </div>
              <button type="submit" class="btn btn-primary w-full">添加任务</button>
            </form>
          </div>

          <!-- 筛选 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-3">状态筛选</h2>
            <div class="space-y-1">
              <button onclick="filterTasks('all')" class="w-full text-left px-3 py-2 rounded-md text-sm ${filter === 'all' && !priority ? 'bg-cream-200 text-coffee-700' : 'text-coffee-300 hover:bg-cream-50'} transition-colors">
                全部任务 <span class="float-right text-xs">${stats.total}</span>
              </button>
              <button onclick="filterTasks('pending')" class="w-full text-left px-3 py-2 rounded-md text-sm ${filter === 'pending' && !priority ? 'bg-cream-200 text-coffee-700' : 'text-coffee-300 hover:bg-cream-50'} transition-colors">
                待完成 <span class="float-right text-xs">${stats.pending}</span>
              </button>
              <button onclick="filterTasks('completed')" class="w-full text-left px-3 py-2 rounded-md text-sm ${filter === 'completed' && !priority ? 'bg-cream-200 text-coffee-700' : 'text-coffee-300 hover:bg-cream-50'} transition-colors">
                已完成 <span class="float-right text-xs">${stats.completed}</span>
              </button>
            </div>
            <div class="divider" style="margin:10px 0"></div>
            <h3 class="text-xs font-medium text-coffee-700 mb-2">优先级筛选</h3>
            <div class="space-y-1">
              <button onclick="filterByPriority('high')" class="w-full text-left px-3 py-2 rounded-md text-sm ${priority === 'high' ? 'bg-cream-200 text-coffee-700' : 'text-coffee-300 hover:bg-cream-50'} transition-colors">
                <span class="inline-block w-2 h-2 rounded-full bg-red-400 mr-1.5"></span>
                高优先级 <span class="float-right text-xs">${highCount}</span>
              </button>
              <button onclick="filterByPriority('medium')" class="w-full text-left px-3 py-2 rounded-md text-sm ${priority === 'medium' ? 'bg-cream-200 text-coffee-700' : 'text-coffee-300 hover:bg-cream-50'} transition-colors">
                <span class="inline-block w-2 h-2 rounded-full bg-amber-400 mr-1.5"></span>
                中优先级 <span class="float-right text-xs">${mediumCount}</span>
              </button>
              <button onclick="filterByPriority('low')" class="w-full text-left px-3 py-2 rounded-md text-sm ${priority === 'low' ? 'bg-cream-200 text-coffee-700' : 'text-coffee-300 hover:bg-cream-50'} transition-colors">
                <span class="inline-block w-2 h-2 rounded-full bg-blue-400 mr-1.5"></span>
                低优先级 <span class="float-right text-xs">${lowCount}</span>
              </button>
            </div>
          </div>

          <!-- 本周任务概览 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-3">本周任务概览</h2>
            <div class="grid grid-cols-2 gap-3 mb-3">
              <div class="text-center p-3 bg-cream-50 rounded-lg">
                <div class="text-lg font-light text-coffee-700">${weekTasks.length}</div>
                <div class="text-[11px] text-coffee-300">本周任务</div>
              </div>
              <div class="text-center p-3 bg-cream-50 rounded-lg">
                <div class="text-lg font-light text-mist-500">${weekCompleted}</div>
                <div class="text-[11px] text-coffee-300">已完成</div>
              </div>
            </div>
            <div>
              <div class="flex justify-between text-[11px] text-coffee-300 mb-1">
                <span>完成进度</span>
                <span>${weekRate}%</span>
              </div>
              <div class="progress-bar">
                <div class="progress-bar-fill bg-mist-400" style="width:${weekRate}%"></div>
              </div>
            </div>
            <div class="text-[11px] text-coffee-300 mt-2">${mondayStr.slice(5)} ~ ${sundayStr.slice(5)}</div>
          </div>

          <!-- 逾期任务提醒 -->
          ${overdueTasks.length > 0 ? `
            <div class="card p-5 border-l-2 border-l-red-400">
              <div class="flex items-center gap-2 mb-3">
                <svg class="w-4 h-4 text-red-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/></svg>
                <h2 class="text-sm font-medium text-red-500">逾期任务 (${overdueTasks.length})</h2>
              </div>
              <div class="space-y-2">
                ${overdueTasks.slice(0, 5).map(t => `
                  <div class="flex items-center justify-between py-1.5 px-2 bg-red-50 rounded text-sm">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="priority-${t.priority} text-[11px] shrink-0">${{high:'高',medium:'中',low:'低'}[t.priority]}</span>
                      <span class="text-coffee-700 truncate">${t.title}</span>
                    </div>
                    <span class="text-[11px] text-red-400 shrink-0 ml-2">截止 ${t.dueDate.slice(5)}</span>
                  </div>
                `).join('')}
                ${overdueTasks.length > 5 ? `<div class="text-[11px] text-coffee-300 text-center">还有 ${overdueTasks.length - 5} 条逾期任务</div>` : ''}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- 右侧：任务列表 -->
        <div class="lg:col-span-2">
          <div class="card">
            <div class="flex items-center justify-between p-5 border-b border-cream-400">
              <h2 class="text-sm font-medium text-coffee-700">任务列表</h2>
              <span class="text-xs text-coffee-300">${displayTasks.length} 条${priority ? ' · ' + {high:'高',medium:'中',low:'低'}[priority] + '优先级' : ''}</span>
            </div>
            ${displayTasks.length === 0 ? `
              <div class="empty-state">
                <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                <p class="text-sm">暂无任务</p>
              </div>
            ` : `
              <div class="divide-y divide-cream-200">
                ${displayTasks.map(t => `
                  <div class="list-item group">
                    <div class="flex items-start gap-3">
                      <div class="custom-checkbox ${t.completed ? 'checked' : ''} mt-0.5 shrink-0" onclick="toggleTask('${t.id}')"></div>
                      <div class="flex-1 min-w-0">
                        <div class="text-sm ${t.completed ? 'line-through text-coffee-300' : 'text-coffee-700'} font-medium">${t.title}</div>
                        ${t.description ? `<div class="text-xs text-coffee-300 mt-0.5">${t.description}</div>` : ''}
                        <div class="flex items-center gap-2 mt-1.5 flex-wrap">
                          <span class="priority-${t.priority} text-[11px]">${{high:'高',medium:'中',low:'低'}[t.priority]}</span>
                          <span class="text-[11px] text-coffee-300">截止 ${t.dueDate}</span>
                          <span class="text-[11px] text-coffee-300">创建于 ${t.createdAt ? t.createdAt.slice(0, 10) : '未知'}</span>
                        </div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button onclick="editTask('${t.id}')" class="opacity-0 group-hover:opacity-100 text-coffee-300 hover:text-clay-500 transition-opacity" title="编辑">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                        </button>
                        <button onclick="deleteTask('${t.id}')" class="opacity-0 group-hover:opacity-100 text-coffee-300 hover:text-red-400 transition-opacity" title="删除">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                        </button>
                      </div>
                    </div>
                  </div>
                `).join('')}
              </div>
              <!-- 批量操作栏 -->
              <div class="p-4 border-t border-cream-400 bg-cream-50/50 flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <button onclick="toggleSelectAllTasks()" class="text-xs text-coffee-500 hover:text-coffee-700 transition-colors">
                    <svg class="w-4 h-4 inline-block mr-1 -mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                    全选/取消全选
                  </button>
                  <span class="text-cream-300">|</span>
                  <button onclick="deleteCompletedTasks()" class="text-xs text-red-400 hover:text-red-500 transition-colors">
                    <svg class="w-3.5 h-3.5 inline-block mr-1 -mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                    删除已完成
                  </button>
                </div>
                <span class="text-[11px] text-coffee-300" id="selected-task-count">已选 0 项</span>
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}

// 状态筛选
function filterTasks(filter) {
  const url = new URL(window.location.href);
  if (filter !== 'all') url.searchParams.set('filter', filter);
  else url.searchParams.delete('filter');
  url.searchParams.delete('priority');
  window.history.replaceState({}, '', url.toString());
  Router.navigate();
}

// 优先级筛选
function filterByPriority(priority) {
  const url = new URL(window.location.href);
  url.searchParams.set('priority', priority);
  url.searchParams.delete('filter');
  window.history.replaceState({}, '', url.toString());
  Router.navigate();
}

// 全选/取消全选任务
function toggleSelectAllTasks() {
  const checkboxes = document.querySelectorAll('.task-list-checkbox');
  const allChecked = [...checkboxes].every(cb => cb.checked);
  checkboxes.forEach(cb => { cb.checked = !allChecked; });
  updateSelectedTaskCount();
}

// 更新已选任务数
function updateSelectedTaskCount() {
  const count = document.querySelectorAll('.task-list-checkbox:checked').length;
  const el = document.getElementById('selected-task-count');
  if (el) el.textContent = `已选 ${count} 项`;
}

// 删除已完成的任务
async function deleteCompletedTasks() {
  const completed = Tasks.getCompleted();
  if (completed.length === 0) {
    alert('没有已完成的任务可删除');
    return;
  }
  if (confirm(`确定删除 ${completed.length} 条已完成的任务？`)) {
    try {
      await Tasks.clearCompleted();
      await Router.navigate();
    } catch (err) {
      alert('删除失败：' + err.message);
    }
  }
}

// 切换任务完成状态（等待接口完成后再刷新页面，避免状态回跳）
async function toggleTask(id) {
  try {
    await Tasks.toggleComplete(id);
    await Router.navigate();
  } catch (err) {
    alert('操作失败：' + err.message);
  }
}

