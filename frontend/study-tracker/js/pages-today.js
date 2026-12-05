function renderToday() {
  const isKaoyan = Settings.isKaoyanMode();
  const today = getTodayString();
  const records = Records.getByDate(today);
  const total = Records.getTodayTotal();
  const goal = Settings.getDailyGoal();
  const progress = Math.min((total / goal) * 100, 100);
  const categories = Settings.getCategories();

  // === 今日分类时长分布 ===
  const todayCatMap = {};
  records.forEach(r => {
    todayCatMap[r.category] = (todayCatMap[r.category] || 0) + r.duration;
  });
  const todayCatEntries = Object.entries(todayCatMap).sort((a, b) => b[1] - a[1]);
  const todayCatMax = todayCatEntries.length > 0 ? todayCatEntries[0][1] : 1;

  // === 今日时间线（按时段分组） ===
  const timeSlots = [
    { label: '清晨 (00:00 - 06:00)', filter: r => { const h = parseInt((r.startTime || '').split(':')[0], 10); return !!r.startTime && h >= 0 && h < 6; } },
    { label: '上午 (06:00 - 12:00)', filter: r => { const h = parseInt((r.startTime || '').split(':')[0], 10); return !!r.startTime && h >= 6 && h < 12; } },
    { label: '下午 (12:00 - 18:00)', filter: r => { const h = parseInt((r.startTime || '').split(':')[0], 10); return !!r.startTime && h >= 12 && h < 18; } },
    { label: '晚间 (18:00 - 24:00)', filter: r => { const h = parseInt((r.startTime || '').split(':')[0], 10); return !!r.startTime && h >= 18 && h < 24; } }
  ];
  const timelineGroups = timeSlots.map(slot => {
    const slotRecords = records.filter(slot.filter);
    return { ...slot, records: slotRecords, total: slotRecords.reduce((s, r) => s + Number(r.duration || 0), 0) };
  }).filter(g => g.records.length > 0);

  // 没有填写开始时间的记录单独归为一组，避免全部被算进“下午”
  const unscheduledRecords = records.filter(r => !r.startTime);
  if (unscheduledRecords.length > 0) {
    timelineGroups.push({
      label: '未标注时段',
      records: unscheduledRecords,
      total: unscheduledRecords.reduce((s, r) => s + Number(r.duration || 0), 0),
    });
  }

  // === 今日任务 ===
  const todayTasks = Tasks.getTodayTasks();

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">记录</h1>
        <p class="text-sm text-coffee-300 mt-1">${today} · ${isKaoyan ? '只看计入考研的投入' : '记录每一刻进步'}</p>
      </div>

      ${UI.modeNotice()}

      ${QuickCapture.render({ heading: '记下这一段', note: '选时长 → 记下' })}

      <details class="legacy-record-entry">
        <summary><span>详细表单</span><small>需要逐项填写时使用</small></summary>
        <div class="card legacy-record-card">
          <form id="today-record-form" class="legacy-record-form space-y-3">
            <div>
              <label class="block text-xs text-coffee-300 mb-1.5">学习内容</label>
              <input type="text" name="subject" placeholder="例如：JavaScript 闭包学习" class="input-field" required>
            </div>
            <div class="grid grid-cols-3 gap-3 legacy-record-grid">
              <div>
                <label class="block text-xs text-coffee-300 mb-1.5">分类</label>
                <select name="category" class="input-field">
                  ${categories.map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs text-coffee-300 mb-1.5">开始时间</label>
                <input type="time" name="start_time" class="input-field">
              </div>
              <div>
                <label class="block text-xs text-coffee-300 mb-1.5">时长（分钟）</label>
                <input type="number" name="duration" placeholder="60" class="input-field" min="1" required>
              </div>
            </div>
            <label class="kaoyan-check">
              <input type="hidden" name="kaoyan" value="0">
              <input type="checkbox" name="kaoyan" value="1" ${isKaoyan ? 'checked' : ''}>
              <span class="kaoyan-check-box" aria-hidden="true"></span>
              <span class="kaoyan-check-copy">
                <strong>计入考研</strong>
                <small>勾选后，这条记录会出现在考研模式里</small>
              </span>
            </label>
            <div>
              <label class="block text-xs text-coffee-300 mb-1.5">详细内容</label>
              <textarea name="content" rows="3" placeholder="记录学习要点、心得..." class="input-field resize-none"></textarea>
            </div>
            <button type="submit" class="btn btn-primary">添加记录</button>
          </form>
        </div>
      </details>


      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- 左侧：今日统计 -->
        <div class="space-y-6">
          <!-- 今日统计 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-4">今日统计</h2>
            <div class="space-y-4">
              <div>
                <div class="flex justify-between text-xs text-coffee-300 mb-1.5">
                  <span>目标进度</span>
                  <span>${total}/${goal} 分钟</span>
                </div>
                <div class="progress-bar">
                  <div class="progress-bar-fill bg-mist-400" style="width:${progress}%"></div>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3 pt-2">
                <div class="text-center p-3 bg-cream-50 rounded-lg">
                  <div class="stat-number text-lg">${records.length}</div>
                  <div class="stat-label">记录条数</div>
                </div>
                <div class="text-center p-3 bg-cream-50 rounded-lg">
                  <div class="stat-number text-lg">${formatDuration(total)}</div>
                  <div class="stat-label">总时长</div>
                </div>
              </div>
              <!-- 今日分类时长分布 -->
              ${todayCatEntries.length > 0 ? `
                <div class="divider" style="margin:12px 0"></div>
                <div class="text-xs text-coffee-300 mb-2">分类时长分布</div>
                <div class="space-y-2.5">
                  ${todayCatEntries.map(([cat, dur]) => {
                    const pct = Math.round((dur / total) * 100);
                    const barWidth = Math.round((dur / todayCatMax) * 100);
                    return `
                      <div>
                        <div class="flex justify-between text-[11px] mb-1">
                          <span class="text-coffee-500">${cat}</span>
                          <span class="text-coffee-300">${formatDuration(dur)} (${pct}%)</span>
                        </div>
                        <div class="progress-bar">
                          <div class="progress-bar-fill bg-coffee-300" style="width:${barWidth}%"></div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- 右侧：时间线 + 记录列表 -->
        <div class="lg:col-span-2 space-y-6">
          <!-- 今日时间线视图 -->
          ${timelineGroups.length > 0 ? `
            <div class="card">
              <div class="flex items-center justify-between p-5 border-b border-cream-400">
                <h2 class="text-sm font-medium text-coffee-700">今日时间线</h2>
                <span class="text-xs text-coffee-300">${records.length} 条记录</span>
              </div>
              <div class="p-5 space-y-4">
                ${timelineGroups.map(group => `
                  <div>
                    <div class="flex items-center gap-2 mb-2">
                      <span class="w-2 h-2 rounded-full bg-mist-400"></span>
                      <span class="text-xs font-medium text-coffee-500">${group.label}</span>
                      <span class="text-[11px] text-coffee-300">${formatDuration(group.total)}</span>
                    </div>
                    <div class="ml-4 pl-3 border-l-2 border-cream-400 space-y-2">
                      ${group.records.map(r => `
                        <div class="flex items-center gap-2 text-xs">
                          <span class="tag tag-cafe">${r.category}</span>${r.kaoyan ? '<span class="tag tag-kaoyan">考研</span>' : ''}
                          <span class="text-coffee-700">${r.subject}</span>
                          <span class="text-coffee-300 ml-auto">${formatDuration(r.duration)}</span>
                        </div>
                        ${r.content ? `<p class="text-[11px] text-coffee-300 ml-1 line-clamp-1 mt-0.5">${r.content}</p>` : ''}
                      `).join('')}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <!-- 今日记录明细 -->
          <div class="card">
            <div class="flex items-center justify-between p-5 border-b border-cream-400">
              <h2 class="text-sm font-medium text-coffee-700">今日记录明细</h2>
              <span class="text-xs text-coffee-300">共 ${records.length} 条</span>
            </div>
            ${records.length === 0 ? `
              <div class="empty-state">
                <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                <p class="text-sm">今日还没有学习记录</p>
                <p class="text-xs mt-1">在上方快速记录条里记下第一段</p>
              </div>
            ` : `
              <div class="divide-y divide-cream-200">
                ${records.map(r => `
                  <div class="list-item group">
                    <div class="flex items-start justify-between">
                      <div class="flex-1 min-w-0">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="tag tag-cafe">${r.category}</span>${r.kaoyan ? '<span class="tag tag-kaoyan">考研</span>' : ''}
                          <span class="text-sm font-medium text-coffee-700">${r.subject}</span>
                        </div>
                        ${r.content ? `<p class="text-xs text-coffee-300 mt-1 line-clamp-2">${r.content}</p>` : ''}
                      </div>
                      <div class="flex items-center gap-3 ml-4 shrink-0">
                        <span class="text-xs text-coffee-300">${formatDuration(r.duration)}</span>
                        <div class="flex items-center gap-1">
                          <button onclick="toggleRecordKaoyan('${r.id}')" class="kaoyan-pin ${r.kaoyan ? 'is-on' : ''}" title="${r.kaoyan ? '取消考研标记' : '标记为考研'}" aria-label="${r.kaoyan ? '取消考研标记' : '标记为考研'}" aria-pressed="${r.kaoyan ? 'true' : 'false'}">研</button>
                          <button onclick="editRecord('${r.id}')" class="opacity-0 group-hover:opacity-100 text-coffee-300 hover:text-clay-500 transition-opacity" title="编辑">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
                          </button>
                          <button onclick="deleteRecord('${r.id}')" class="opacity-0 group-hover:opacity-100 text-coffee-300 hover:text-red-400 transition-opacity" title="删除">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <!-- 今日随笔快捷入口 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-3">今日随笔</h2>
            <p class="text-xs text-coffee-300 mb-3">快速记录此刻的想法，保存为随笔笔记</p>
            <textarea id="quick-thought" rows="3" placeholder="此刻的想法..." class="input-field resize-none mb-3"></textarea>
            <button onclick="saveQuickThought()" class="btn btn-secondary">保存随笔</button>
          </div>

          <!-- 今日任务内嵌列表 -->
          <div class="card">
            <div class="flex items-center justify-between p-5 border-b border-cream-400">
              <h2 class="text-sm font-medium text-coffee-700">今日任务</h2>
              <a href="#tasks" class="text-xs text-mist-500 hover:text-mist-400">管理 →</a>
            </div>
            ${todayTasks.length === 0 ? `
              <div class="p-5 text-center text-sm text-coffee-300">今日暂无任务</div>
            ` : `
              <div class="divide-y divide-cream-200">
                ${todayTasks.map(t => `
                  <div class="list-item flex items-center gap-3">
                    <div class="custom-checkbox ${t.completed ? 'checked' : ''}" onclick="toggleTask('${t.id}')"></div>
                    <div class="flex-1 min-w-0">
                      <div class="text-sm ${t.completed ? 'line-through text-coffee-300' : 'text-coffee-700'} truncate">${t.title}</div>
                      ${t.description ? `<div class="text-[11px] text-coffee-300 mt-0.5">${t.description}</div>` : ''}
                    </div>
                    <span class="priority-${t.priority} text-[11px]">${{high:'高',medium:'中',low:'低'}[t.priority]}</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}

// 保存快速随笔为笔记
async function saveQuickThought() {
  const textarea = document.getElementById('quick-thought');
  if (!textarea) return;
  const content = textarea.value.trim();
  if (!content) return;
  try {
    await Notes.create({
      title: `随笔 · ${getTodayString()}`,
      content: content,
      tags: ['随笔']
    });
    await Router.navigate();
  } catch (err) {
    alert('保存失败：' + err.message);
  }
}

// ==================== 3. 日历档案 ====================
