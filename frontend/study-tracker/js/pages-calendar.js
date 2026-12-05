function renderCalendar() {
  // 读取当前日历月份变量，支持月份切换
  if (window.currentCalendarYear === undefined || window.currentCalendarMonth === undefined) {
    const now = new Date();
    window.currentCalendarYear = now.getFullYear();
    window.currentCalendarMonth = now.getMonth(); // 0-based
  }
  const year = window.currentCalendarYear;
  const month = window.currentCalendarMonth;
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startWeekday = firstDay.getDay() || 7; // 周一为1

  const allRecords = Records.getScoped();
  const recordsByDate = {};
  allRecords.forEach(r => {
    recordsByDate[r.date] = (recordsByDate[r.date] || 0) + r.duration;
  });

  // 当月每条记录（用于分类统计）
  const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthRecords = allRecords.filter(r => r.date.startsWith(monthStr));

  const today = getTodayString();

  // 本月概览数据
  const monthDaysWithRecords = Object.keys(recordsByDate).filter(d => d.startsWith(monthStr));
  const monthTotalDuration = monthDaysWithRecords.reduce((s, d) => s + recordsByDate[d], 0);
  const monthDailyAvg = monthDaysWithRecords.length > 0 ? Math.round(monthTotalDuration / monthDaysWithRecords.length) : 0;
  const monthMaxDay = monthDaysWithRecords.length > 0 ? Math.max(...monthDaysWithRecords.map(d => recordsByDate[d])) : 0;

  // 学习率：有记录天数 / 当月已过天数
  const daysPassed = Math.min(new Date().getDate(), daysInMonth);
  const isCurrentMonth = (year === new Date().getFullYear() && month === new Date().getMonth());
  const effectiveDaysPassed = isCurrentMonth ? daysPassed : daysInMonth;
  const studyRate = effectiveDaysPassed > 0 ? Math.round((monthDaysWithRecords.length / effectiveDaysPassed) * 100) : 0;

  // 最活跃科目
  const monthCatMap = {};
  monthRecords.forEach(r => {
    monthCatMap[r.category] = (monthCatMap[r.category] || 0) + r.duration;
  });
  const monthCatEntries = Object.entries(monthCatMap).sort((a, b) => b[1] - a[1]);
  const topCategory = monthCatEntries.length > 0 ? monthCatEntries[0][0] : '-';

  // 本月分类时长排行 (Top 5)
  const topCats = monthCatEntries.slice(0, 5);
  const topCatMax = topCats.length > 0 ? topCats[0][1] : 1;

  // 生成日历格子
  let calendarHTML = '';
  const weekdays = ['一', '二', '三', '四', '五', '六', '日'];

  // 星期标题
  weekdays.forEach(wd => {
    calendarHTML += `<div class="bg-cream-50 p-2 text-center text-xs text-coffee-300 font-medium">${wd}</div>`;
  });

  // 上月填充
  for (let i = 1; i < startWeekday; i++) {
    calendarHTML += `<div class="calendar-cell other-month"><div class="day-number">${new Date(year, month, 1 - (startWeekday - i)).getDate()}</div></div>`;
  }

  // 当月
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${monthStr}-${String(day).padStart(2, '0')}`;
    const duration = recordsByDate[dateStr] || 0;
    const isToday = dateStr === today;
    const hasRecord = duration > 0;

    calendarHTML += `
      <div class="calendar-cell ${isToday ? 'today' : ''}" onclick="showDayDetail('${dateStr}')">
        <div class="day-number">${day}</div>
        ${hasRecord ? `
          <div class="mt-1">
            <span class="text-[10px] text-mist-500">${formatDuration(duration)}</span>
            <div class="flex gap-0.5 mt-1">
              <span class="dot bg-mist-400"></span>
              ${duration >= 60 ? '<span class="dot bg-coffee-300"></span>' : ''}
              ${duration >= 120 ? '<span class="dot bg-coffee-300"></span>' : ''}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  // 下月填充
  const totalCells = startWeekday - 1 + daysInMonth;
  const remaining = 42 - totalCells;
  for (let i = 1; i <= remaining; i++) {
    calendarHTML += `<div class="calendar-cell other-month"><div class="day-number">${i}</div></div>`;
  }

  // 本月学习热力摘要（一行小色块）
  let heatmapHTML = '';
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${monthStr}-${String(day).padStart(2, '0')}`;
    const dur = recordsByDate[dateStr] || 0;
    let bgColor = '#eee5d8'; // 无记录
    if (dur > 0 && dur < 60) bgColor = '#f4e2d9';
    if (dur >= 60 && dur < 120) bgColor = '#dfa27e';
    if (dur >= 120) bgColor = '#c8552f';
    heatmapHTML += `<div class="heatmap-block" style="background:${bgColor}" title="${dateStr}: ${formatDuration(dur)}"></div>`;
  }

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">日历</h1>
        <p class="text-sm text-coffee-300 mt-1">${year}年${month + 1}月 · 点击日期查看详情</p>
      </div>

      ${UI.modeNotice()}

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- 日历 -->
        <div class="lg:col-span-2">
          <div class="card p-5">
            <!-- 月份切换按钮 -->
            <div class="flex items-center justify-between mb-5">
              <button onclick="calendarPrevMonth()" class="btn btn-outline text-xs py-1.5 px-3">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5"/></svg>
                上一月
              </button>
              <span class="text-sm font-medium text-coffee-700">${year}年${month + 1}月</span>
              <button onclick="calendarNextMonth()" class="btn btn-outline text-xs py-1.5 px-3">
                下一月
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5"/></svg>
              </button>
            </div>

            <div class="calendar-grid">
              ${calendarHTML}
            </div>
            <div class="flex items-center gap-4 mt-4 text-xs text-coffee-300">
              <div class="flex items-center gap-1.5"><span class="dot bg-mist-400"></span> 有记录</div>
              <div class="flex items-center gap-1.5"><span class="dot bg-coffee-300"></span> 1小时+</div>
              <div class="flex items-center gap-1.5"><span class="dot bg-coffee-300"></span> 2小时+</div>
              <div class="flex-1"></div>
              <div class="px-2 py-0.5 bg-mist-300/20 text-mist-500 rounded text-[11px]">深色背景 = 今天</div>
            </div>
          </div>
        </div>

        <!-- 右侧：本月概览 -->
        <div class="space-y-6">
          <div class="card p-5">
            <h2 class="text-sm font-medium text-coffee-700 mb-4">本月概览</h2>
            <div class="space-y-3">
              <div class="flex justify-between items-center py-2 border-b border-cream-200">
                <span class="text-xs text-coffee-300">学习天数</span>
                <span class="text-sm font-medium text-coffee-700">${monthDaysWithRecords.length} 天</span>
              </div>
              <div class="flex justify-between items-center py-2 border-b border-cream-200">
                <span class="text-xs text-coffee-300">总时长</span>
                <span class="text-sm font-medium text-coffee-700">${formatDuration(monthTotalDuration)}</span>
              </div>
              <div class="flex justify-between items-center py-2 border-b border-cream-200">
                <span class="text-xs text-coffee-300">日均时长</span>
                <span class="text-sm font-medium text-coffee-700">${formatDuration(monthDailyAvg)}</span>
              </div>
              <div class="flex justify-between items-center py-2 border-b border-cream-200">
                <span class="text-xs text-coffee-300">最长单次</span>
                <span class="text-sm font-medium text-coffee-700">${formatDuration(monthMaxDay)}</span>
              </div>
              <div class="flex justify-between items-center py-2 border-b border-cream-200">
                <span class="text-xs text-coffee-300">学习率</span>
                <div class="flex items-center gap-2">
                  <span class="text-sm font-medium text-coffee-700">${studyRate}%</span>
                  <div class="w-16">
                    <div class="progress-bar">
                      <div class="progress-bar-fill bg-mist-400" style="width:${studyRate}%"></div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="flex justify-between items-center py-2">
                <span class="text-xs text-coffee-300">最活跃科目</span>
                <span class="text-sm font-medium text-coffee-700">${topCategory}</span>
              </div>
            </div>
          </div>

          <!-- 本月分类时长排行 Top 5 -->
          ${topCats.length > 0 ? `
            <div class="card p-5">
              <h2 class="text-sm font-medium text-coffee-700 mb-4">分类时长排行</h2>
              <div class="space-y-3">
                ${topCats.map(([cat, dur], idx) => {
                  const barWidth = Math.round((dur / topCatMax) * 100);
                  return `
                    <div>
                      <div class="flex justify-between text-xs mb-1.5">
                        <span class="text-coffee-500">${idx + 1}. ${cat}</span>
                        <span class="text-coffee-300">${formatDuration(dur)}</span>
                      </div>
                      <div class="progress-bar">
                        <div class="progress-bar-fill ${idx === 0 ? 'bg-mist-400' : 'bg-coffee-300'}" style="width:${barWidth}%"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <!-- 日期详情面板（动态更新） -->
          <div class="card p-5" id="day-detail-panel">
            <h2 class="text-sm font-medium text-coffee-700 mb-3">日期详情</h2>
            <p class="text-xs text-coffee-300">点击日历上的日期查看当日学习记录</p>
          </div>
        </div>
      </div>

      <!-- 本月学习热力摘要 -->
      <div class="card p-5 mt-6">
        <h2 class="text-sm font-medium text-coffee-700 mb-3">本月学习热力</h2>
        <div class="flex gap-1 flex-wrap" style="max-width:100%" id="heatmap-row">
          ${heatmapHTML}
        </div>
        <div class="flex items-center gap-4 mt-3 text-[11px] text-coffee-300">
          <div class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm" style="background:#f0eeea"></span> 无记录</div>
          <div class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm" style="background:#d4e0ec"></span> &lt;1小时</div>
          <div class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm" style="background:#a8b5c4"></span> 1-2小时</div>
          <div class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm" style="background:#8fa3b8"></span> 2小时+</div>
        </div>
      </div>
    </div>
  `;
}

// 日历月份切换：上一月
function calendarPrevMonth() {
  if (window.currentCalendarMonth === undefined) {
    window.currentCalendarMonth = new Date().getMonth();
    window.currentCalendarYear = new Date().getFullYear();
  }
  window.currentCalendarMonth--;
  if (window.currentCalendarMonth < 0) {
    window.currentCalendarMonth = 11;
    window.currentCalendarYear--;
  }
  Router.navigate();
}

// 日历月份切换：下一月
function calendarNextMonth() {
  if (window.currentCalendarMonth === undefined) {
    window.currentCalendarMonth = new Date().getMonth();
    window.currentCalendarYear = new Date().getFullYear();
  }
  window.currentCalendarMonth++;
  if (window.currentCalendarMonth > 11) {
    window.currentCalendarMonth = 0;
    window.currentCalendarYear++;
  }
  Router.navigate();
}

// 日历点击显示日期详情
function showDayDetail(dateStr) {
  const records = Records.getByDate(dateStr);
  const panel = document.getElementById('day-detail-panel');
  if (!panel) return;

  const total = records.reduce((s, r) => s + r.duration, 0);

  // 当日分类统计
  const dayCatMap = {};
  records.forEach(r => {
    dayCatMap[r.category] = (dayCatMap[r.category] || 0) + r.duration;
  });
  const dayCatEntries = Object.entries(dayCatMap).sort((a, b) => b[1] - a[1]);

  panel.innerHTML = `
    <h2 class="text-sm font-medium text-coffee-700 mb-3">${dateStr} · ${formatDate(dateStr)}</h2>
    ${records.length === 0 ? `
      <p class="text-xs text-coffee-300">当日无学习记录</p>
    ` : `
      <div class="text-xs text-coffee-300 mb-3">共 ${formatDuration(total)} · ${records.length} 条记录</div>
      <!-- 当日分类摘要 -->
      ${dayCatEntries.length > 1 ? `
        <div class="flex flex-wrap gap-2 mb-3">
          ${dayCatEntries.map(([cat, dur]) => `
            <span class="text-[11px] text-coffee-400">${cat}: ${formatDuration(dur)}</span>
          `).join('<span class="text-cream-300">|</span>')}
        </div>
      ` : ''}
      <div class="space-y-2">
        ${records.map(r => `
          <div class="p-2.5 bg-cream-50 rounded-md">
            <div class="flex items-center gap-2">
              <span class="tag tag-cafe">${r.category}</span>
              <span class="text-xs text-coffee-500">${r.subject}</span>
            </div>
            ${r.content ? `<p class="text-[11px] text-coffee-300 mt-1 line-clamp-2">${r.content}</p>` : ''}
            <div class="text-[11px] text-coffee-300 mt-1">${formatDuration(r.duration)}</div>
          </div>
        `).join('')}
      </div>
    `}
  `;
}

