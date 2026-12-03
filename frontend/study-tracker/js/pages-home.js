/**
 * pages-home.js - 首页 / 今日学习 / 日历渲染层
 * 原 pages.js 按功能拆分，脚本按 index.html 中的顺序加载，共享全局函数
 */

// ==================== 1. 首页 ====================
function renderHome() {
  const todayTotal = Records.getTodayTotal();
  const weekTotal = Records.getWeekTotal();
  const monthTotal = Records.getMonthTotal();
  const streak = Records.getStreak();
  const goal = Settings.getDailyGoal();
  const progress = Math.min((todayTotal / goal) * 100, 100);
  const todayRecords = Records.getByDate(getTodayString());
  const pendingTasks = Tasks.getPending();
  const recentRecords = Records.getAll().slice(0, 5);
  const recentNotes = Notes.getAll().slice(0, 3);
  const weekDays = ['周一','周二','周三','周四','周五','周六','周日'];
  const now = new Date();
  const todayDow = now.getDay() || 7; // 1=周一...7=周日

  // === 本周每日学习时长迷你柱状图 ===
  const weeklyDailyStats = Records.getDailyStats(7);
  // getDailyStats 返回的是最近7天（含今天），需要重新计算本周一到周日的数据
  const monday = new Date(now);
  monday.setDate(now.getDate() - todayDow + 1);
  const weekBarData = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateStr = formatLocalDate(d);
    const dayTotal = Records.getByDate(dateStr).reduce((s, r) => s + r.duration, 0);
    weekBarData.push({ date: dateStr, duration: dayTotal, dayName: weekDays[i] });
  }
  const maxWeekBar = Math.max(...weekBarData.map(d => d.duration), 1);

  // === 今日分类分布 ===
  const todayCategoryMap = {};
  todayRecords.forEach(r => {
    todayCategoryMap[r.category] = (todayCategoryMap[r.category] || 0) + r.duration;
  });
  const todayCategoryEntries = Object.entries(todayCategoryMap).sort((a, b) => b[1] - a[1]);
  const todayCategoryMax = todayCategoryEntries.length > 0 ? todayCategoryEntries[0][1] : 1;

  // === 学习洞察 ===
  const insights = [];
  const weekCatStats = {};
  weekBarData.forEach(d => {
    if (d.duration > 0) {
      Records.getByDate(d.date).forEach(r => {
        weekCatStats[r.category] = (weekCatStats[r.category] || 0) + r.duration;
      });
    }
  });
  const weekCatEntries = Object.entries(weekCatStats).sort((a, b) => b[1] - a[1]);
  if (weekCatEntries.length > 0) {
    const topCat = weekCatEntries[0];
    const pct = Math.round((topCat[1] / weekTotal) * 100);
    insights.push(`本周「${topCat[0]}」学习最多，占比 ${pct}%`);
  }
  if (streak > 0) {
    insights.push(`连续打卡 ${streak} 天，继续保持`);
  }
  const weekActiveDays = weekBarData.filter(d => d.duration > 0).length;
  if (weekActiveDays > 0) {
    insights.push(`本周已学习 ${weekActiveDays} 天，活跃度 ${Math.round((weekActiveDays / 7) * 100)}%`);
  }
  if (todayTotal === 0) {
    insights.push('今日暂无学习记录，开始新的一天吧');
  }
  if (todayTotal >= goal) {
    insights.push('恭喜，今日目标已达成！');
  } else if (todayTotal > 0) {
    insights.push(`今日已完成 ${Math.round(progress)}%，加油冲刺`);
  }
  // 取前3条
  const displayInsights = insights.slice(0, 3);

  return `
    <div class="page-container page-fade-in">
      <!-- 欢迎区 -->
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">今日概览</h1>
        <p class="text-sm text-coffee-300 mt-1">${getTodayString()} · ${['周日','周一','周二','周三','周四','周五','周六'][new Date().getDay()]}</p>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div class="card p-5">
          <div class="stat-label">今日学习</div>
          <div class="stat-number">${formatDuration(todayTotal)}</div>
          <div class="mt-3">
            <div class="progress-bar">
              <div class="progress-bar-fill bg-mist-400" style="width:${progress}%"></div>
            </div>
            <div class="text-[11px] text-coffee-300 mt-1.5">目标 ${goal} 分钟 · ${Math.round(progress)}%</div>
          </div>
        </div>
        <div class="card p-5">
          <div class="stat-label">本周累计</div>
          <div class="stat-number">${formatDuration(weekTotal)}</div>
          <div class="text-[11px] text-coffee-300 mt-1.5">${Math.round(weekTotal / 7)} 分钟/天 平均</div>
        </div>
        <div class="card p-5">
          <div class="stat-label">本月累计</div>
          <div class="stat-number">${formatDuration(monthTotal)}</div>
          <div class="text-[11px] text-coffee-300 mt-1.5">${new Date().getMonth() + 1}月</div>
        </div>
        <div class="card p-5">
          <div class="stat-label">连续打卡</div>
          <div class="stat-number">${streak}<span class="text-base ml-1">天</span></div>
          <div class="text-[11px] text-coffee-300 mt-1.5">保持学习节奏</div>
        </div>
      </div>

      <!-- 本周每日学习时长迷你柱状图 -->
      <div class="card p-5 mb-8">
        <h2 class="text-sm font-medium text-coffee-700 mb-4">本周每日学习时长</h2>
        <div class="flex items-end gap-3 h-32">
          ${weekBarData.map((d, i) => {
            const height = maxWeekBar > 0 ? (d.duration / maxWeekBar) * 100 : 0;
            const isToday = d.date === getTodayString();
            return `
              <div class="flex-1 flex flex-col items-center gap-1.5 group">
                <div class="text-[10px] text-coffee-300 opacity-0 group-hover:opacity-100 transition-opacity">${d.duration > 0 ? formatDuration(d.duration) : '-'}</div>
                <div class="w-full rounded-t-sm ${isToday ? 'bg-mist-400' : (d.duration > 0 ? 'bg-mist-300/60' : 'bg-cream-200')} transition-all" style="height:${Math.max(height, 4)}%"></div>
                <div class="text-[10px] ${isToday ? 'text-mist-500 font-medium' : 'text-coffee-300'}">${d.dayName}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- 左侧：今日记录 + 待办 -->
        <div class="lg:col-span-2 space-y-6">
          <!-- 快捷录入 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-4">快速记录</h2>
            <form id="quick-record-form" class="grid grid-cols-1 md:grid-cols-5 gap-3">
              <input type="text" name="subject" placeholder="学习内容" class="input-field md:col-span-2" required>
              <select name="category" class="input-field">
                ${Settings.getCategories().map(c => `<option value="${c}">${c}</option>`).join('')}
              </select>
              <input type="number" name="duration" placeholder="分钟" class="input-field" min="1" required>
              <button type="submit" class="btn btn-primary">记录</button>
            </form>
          </div>

          <!-- 今日记录列表 -->
          <div class="card">
            <div class="flex items-center justify-between p-5 border-b border-cream-400">
              <h2 class="text-sm font-medium text-coffee-700">今日学习记录</h2>
              <a href="#today" class="text-xs text-mist-500 hover:text-mist-400">查看全部 →</a>
            </div>
            ${todayRecords.length === 0 ? `
              <div class="empty-state">
                <svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"/></svg>
                <p class="text-sm">今日暂无学习记录</p>
              </div>
            ` : `
              <div class="divide-y divide-cream-200">
                ${todayRecords.map(r => `
                  <div class="list-item flex items-center justify-between">
                    <div class="flex items-center gap-3">
                      <span class="tag tag-cafe">${r.category}</span>
                      <span class="text-sm text-coffee-700">${r.subject}</span>
                    </div>
                    <span class="text-xs text-coffee-300">${formatDuration(r.duration)}</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <!-- 最近学习 -->
          <div class="card">
            <div class="flex items-center justify-between p-5 border-b border-cream-400">
              <h2 class="text-sm font-medium text-coffee-700">最近记录</h2>
            </div>
            <div class="divide-y divide-cream-200">
              ${recentRecords.map(r => `
                <div class="list-item flex items-center justify-between">
                  <div class="flex items-center gap-3">
                    <span class="tag tag-warm">${r.date.slice(5)}</span>
                    <span class="tag tag-mist">${r.category}</span>
                    <span class="text-sm text-coffee-700">${r.subject}</span>
                  </div>
                  <span class="text-xs text-coffee-300">${formatDuration(r.duration)}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- 最近笔记预览区 -->
          <div class="card">
            <div class="flex items-center justify-between p-5 border-b border-cream-400">
              <h2 class="text-sm font-medium text-coffee-700">最近笔记</h2>
              <a href="#notes" class="text-xs text-mist-500 hover:text-mist-400">查看全部 →</a>
            </div>
            ${recentNotes.length === 0 ? `
              <div class="p-5 text-center text-sm text-coffee-300">暂无笔记</div>
            ` : `
              <div class="divide-y divide-cream-200">
                ${recentNotes.map(n => `
                  <div class="list-item">
                    <div class="flex items-start justify-between">
                      <div class="flex-1 min-w-0">
                        <h3 class="text-sm font-medium text-coffee-700 mb-1">${n.title}</h3>
                        <p class="text-xs text-coffee-300 line-clamp-2">${n.content}</p>
                        <div class="flex items-center gap-2 mt-2">
                          ${n.tags.map(t => `<span class="tag tag-warm">${t}</span>`).join('')}
                          <span class="text-[11px] text-coffee-300">${n.createdAt ? new Date(n.createdAt).toLocaleDateString('zh-CN') : '—'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- 右侧：分类分布 + 待办 + 快捷入口 + 学习洞察 -->
        <div class="space-y-6">
          <!-- 今日分类分布 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-4">今日分类分布</h2>
            ${todayCategoryEntries.length === 0 ? `
              <div class="text-center text-sm text-coffee-300 py-3">今日暂无数据</div>
            ` : `
              <div class="space-y-3">
                ${todayCategoryEntries.map(([cat, dur]) => {
                  const pct = Math.round((dur / todayTotal) * 100);
                  const barWidth = Math.round((dur / todayCategoryMax) * 100);
                  return `
                    <div>
                      <div class="flex justify-between text-xs mb-1.5">
                        <span class="text-coffee-500">${cat}</span>
                        <span class="text-coffee-300">${formatDuration(dur)} (${pct}%)</span>
                      </div>
                      <div class="progress-bar">
                        <div class="progress-bar-fill bg-mist-400" style="width:${barWidth}%"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>

          <!-- 待办任务 -->
          <div class="card">
            <div class="flex items-center justify-between p-5 border-b border-cream-400">
              <h2 class="text-sm font-medium text-coffee-700">待办任务</h2>
              <a href="#tasks" class="text-xs text-mist-500 hover:text-mist-400">管理 →</a>
            </div>
            ${pendingTasks.length === 0 ? `
              <div class="p-5 text-center text-sm text-coffee-300">暂无待办任务</div>
            ` : `
              <div class="divide-y divide-cream-200">
                ${pendingTasks.slice(0, 5).map(t => `
                  <div class="list-item flex items-center gap-3">
                    <div class="custom-checkbox ${t.completed ? 'checked' : ''}" onclick="toggleTask('${t.id}')"></div>
                    <div class="flex-1 min-w-0">
                      <div class="text-sm text-coffee-700 truncate">${t.title}</div>
                      <div class="text-[11px] text-coffee-300 mt-0.5">${t.dueDate === getTodayString() ? '今天' : t.dueDate}</div>
                    </div>
                    <span class="priority-${t.priority} text-[11px]">${{high:'高',medium:'中',low:'低'}[t.priority]}</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <!-- 学习洞察 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-4">学习洞察</h2>
            <div class="space-y-3">
              ${displayInsights.map(ins => `
                <div class="flex items-start gap-2.5">
                  <span class="w-1.5 h-1.5 rounded-full bg-mist-400 mt-1.5 shrink-0"></span>
                  <span class="text-xs text-coffee-500 leading-relaxed">${ins}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- 快捷入口 -->
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-4">快捷入口</h2>
            <div class="grid grid-cols-2 gap-2">
              <a href="#today" class="flex items-center gap-2 p-3 rounded-lg bg-cream-50 hover:bg-cream-200 transition-colors text-sm text-coffee-500">
                <svg class="w-4 h-4 text-mist-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                记录学习
              </a>
              <a href="#notes" class="flex items-center gap-2 p-3 rounded-lg bg-cream-50 hover:bg-cream-200 transition-colors text-sm text-coffee-500">
                <svg class="w-4 h-4 text-coffee-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"/></svg>
                写笔记
              </a>
              <a href="#tasks" class="flex items-center gap-2 p-3 rounded-lg bg-cream-50 hover:bg-cream-200 transition-colors text-sm text-coffee-500">
                <svg class="w-4 h-4 text-mist-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                添加任务
              </a>
              <a href="#calendar" class="flex items-center gap-2 p-3 rounded-lg bg-cream-50 hover:bg-cream-200 transition-colors text-sm text-coffee-500">
                <svg class="w-4 h-4 text-coffee-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"/></svg>
                查看日历
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ==================== 2. 今日学习 ====================
