// ==================== 4. 学习轨迹 ====================
// 只保留“看懂节奏”所需的核心图表，把明细表格收起来，突出可视化学习
function renderStats() {
  const isKaoyan = Settings.isKaoyanMode();
  const goal = Settings.getDailyGoal();
  const todayStr = getTodayString();
  const dailyStats = Records.getDailyStats(14);
  const allRecords = Records.getScoped();

  // 近 14 天摘要：和趋势图使用同一时间口径
  const total14 = dailyStats.reduce((sum, day) => sum + Number(day.duration || 0), 0);
  const avg14 = Math.round(total14 / Math.max(dailyStats.length, 1));
  const goalDays14 = dailyStats.filter(day => day.duration >= goal).length;

  // 动态刻度：至少比最高柱和目标线多留一档，避免柱子顶到图表边缘
  const maxDaily = Math.max(...dailyStats.map(day => Number(day.duration || 0)), goal, 1);
  const axisStep = maxDaily > 360 ? 120 : 60;
  const axisMax = Math.max(
    axisStep * Math.ceil((maxDaily + 1) / axisStep),
    goal + axisStep
  );
  const axisTicks = [];
  for (let value = 0; value <= axisMax; value += axisStep) {
    axisTicks.push({ value, bottom: (value / axisMax) * 100 });
  }
  const goalBottom = (goal / axisMax) * 100;

  const totalDuration = allRecords.reduce((sum, record) => sum + record.duration, 0);
  const uniqueDays = [...new Set(allRecords.map(record => record.date))].length;
  const avgDaily = Math.round(totalDuration / Math.max(uniqueDays, 1));
  const streak = Records.getStreak();

  // === 本周 vs 上周 ===
  const now = new Date();
  const todayDow = now.getDay() || 7;
  const thisMonday = new Date(now);
  thisMonday.setDate(now.getDate() - todayDow + 1);
  const thisSunday = new Date(thisMonday);
  thisSunday.setDate(thisMonday.getDate() + 6);
  const lastMonday = new Date(thisMonday);
  lastMonday.setDate(thisMonday.getDate() - 7);
  const lastSunday = new Date(thisMonday);
  lastSunday.setDate(thisMonday.getDate() - 1);

  const thisWeekStart = formatLocalDate(thisMonday);
  const thisWeekEnd = formatLocalDate(thisSunday);
  const lastWeekStart = formatLocalDate(lastMonday);
  const lastWeekEnd = formatLocalDate(lastSunday);

  const thisWeekRecords = Records.getByDateRange(thisWeekStart, thisWeekEnd);
  const lastWeekRecords = Records.getByDateRange(lastWeekStart, lastWeekEnd);
  const thisWeekTotal = thisWeekRecords.reduce((sum, record) => sum + record.duration, 0);
  const lastWeekTotal = lastWeekRecords.reduce((sum, record) => sum + record.duration, 0);
  const thisWeekDays = [...new Set(thisWeekRecords.map(record => record.date))].length;
  const lastWeekDays = [...new Set(lastWeekRecords.map(record => record.date))].length;
  const thisWeekAvg = thisWeekDays > 0 ? Math.round(thisWeekTotal / thisWeekDays) : 0;
  const lastWeekAvg = lastWeekDays > 0 ? Math.round(lastWeekTotal / lastWeekDays) : 0;
  const weekTotalChange = lastWeekTotal > 0
    ? Math.round(((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100)
    : (thisWeekTotal > 0 ? 100 : 0);

  // === 目标达成率 ===
  function goalReachRate(days) {
    const stats = Records.getDailyStats(days);
    const reached = stats.filter(d => d.duration >= goal).length;
    return { reached, total: days, rate: Math.round((reached / days) * 100) };
  }
  const goal7 = goalReachRate(7);
  const goal14 = goalReachRate(14);
  const goal30 = goalReachRate(30);

  // === 近 14 天分类去向 ===
  // 分类图和趋势图保持同一口径，避免一个看最近 14 天、一个看全部记录
  const rangeStart = dailyStats.length > 0 ? dailyStats[0].date : todayStr;
  const recentRecords = allRecords.filter(record => record.date >= rangeStart && record.date <= todayStr);
  const categoryMap = new Map();
  recentRecords.forEach(record => {
    const name = record.category || '其他';
    categoryMap.set(name, (categoryMap.get(name) || 0) + Number(record.duration || 0));
  });
  const recentCategoryStats = [...categoryMap.entries()]
    .map(([name, duration]) => ({ name, duration }))
    .filter(item => item.duration > 0)
    .sort((a, b) => b.duration - a.duration);

  const totalCat = recentCategoryStats.reduce((sum, cat) => sum + cat.duration, 0);
  const categoryColors = ['#b9472a', '#d98a5f', '#b48a4a', '#70806b', '#9aa98f', '#3b342c', '#c9b79f'];
  const categorySlices = totalCat > 0
    ? recentCategoryStats.map((cat, index) => ({
      ...cat,
      percent: (cat.duration / totalCat) * 100,
      color: categoryColors[index % categoryColors.length]
    }))
    : [];
  const topCategories = categorySlices.slice(0, 2);
  const topShare = totalCat > 0
    ? Math.round((topCategories.reduce((sum, cat) => sum + cat.duration, 0) / totalCat) * 100)
    : 0;
  const topLabel = topCategories.map(cat => cat.name).join(' + ');

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  const weekdayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  function weekdayLabel(dateString) {
    const date = new Date(`${dateString}T00:00:00`);
    return weekdayNames[date.getDay()] || '';
  }

  // 趋势柱：柱高只表示投入，颜色只表示是否达标；今天用描边标记，不再覆盖状态色
  const barColumns = dailyStats.map((day, index) => {
    const duration = Number(day.duration || 0);
    const isGoal = duration >= goal;
    const isToday = day.date === todayStr;
    const isEmpty = duration === 0;
    const height = duration > 0 ? Math.max((duration / axisMax) * 100, 1.2) : 0;
    const month = day.date.slice(5, 7);
    const date = day.date.slice(8, 10);
    const previousMonth = index > 0 ? dailyStats[index - 1].date.slice(5, 7) : '';
    const showMonth = index === 0 || month !== previousMonth;
    const status = isEmpty ? '无记录' : (isGoal ? '达标' : '未达标');
    const aria = `${Number(month)} 月 ${Number(date)} 日 ${weekdayLabel(day.date)}，${isEmpty ? '无记录' : formatDuration(duration)}，${status}`;
    return `
      <div class="visual-bar-col ${isToday ? 'is-today' : ''} ${isEmpty ? 'is-empty' : ''}"
        style="--bar-height:${height}%"
        tabindex="0"
        role="img"
        title="${aria}"
        aria-label="${aria}">
        ${isEmpty ? `
          <span class="visual-bar-empty" aria-hidden="true"></span>
        ` : `
          <span class="visual-bar-value">${formatDuration(duration)}</span>
          <div class="visual-bar ${isGoal ? 'is-goal' : 'is-miss'}" aria-hidden="true"></div>
        `}
      </div>
    `;
  }).join('');

  const xLabels = dailyStats.map((day, index) => {
    const month = day.date.slice(5, 7);
    const date = day.date.slice(8, 10);
    const previousMonth = index > 0 ? dailyStats[index - 1].date.slice(5, 7) : '';
    const showMonth = index === 0 || month !== previousMonth;
    const isToday = day.date === todayStr;
    return `<span class="${showMonth ? 'is-month-start' : ''} ${isToday ? 'is-today' : ''}">${showMonth ? `${month}/${date}` : date}</span>`;
  }).join('');

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">学习轨迹</h1>
        <p class="text-sm text-coffee-300 mt-1">${isKaoyan ? '只看计入考研的时间投入' : '不追数字，先看见时间去了哪里'}</p>
      </div>

      ${UI.modeNotice()}

      <!-- 可视化阅读引导：告诉用户这张图该怎么看 -->
      <section class="visual-intro" aria-labelledby="visual-intro-title">
        <div class="visual-intro-copy">
          <span class="section-kicker">VISUAL LEARNING</span>
          <h2 id="visual-intro-title">先看见，再调整。</h2>
          <p>${isKaoyan ? '每根柱子是一天，每块颜色是一类考研投入。这里只统计计入考研的记录。' : '每根柱子是一天，每块颜色是一类投入。你不需要读完所有数字，只要找到自己的节奏。'}</p>
        </div>
        <div class="visual-legend" aria-label="读图指南">
          <div class="visual-legend-item">
            <span class="visual-legend-index">01</span>
            <div><strong>柱高</strong><small>当天投入</small></div>
          </div>
          <div class="visual-legend-item">
            <span class="visual-legend-index">02</span>
            <div><strong>结构</strong><small>时间去向</small></div>
          </div>
          <div class="visual-legend-item">
            <span class="visual-legend-index">03</span>
            <div><strong>目标</strong><small>是否达标</small></div>
          </div>
        </div>
      </section>

      <!-- 只保留三个核心指标 -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div class="card p-5">
          <div class="stat-number">${formatDuration(totalDuration)}</div>
          <div class="stat-label">${isKaoyan ? '考研累计时长' : '累计学习时长'}</div>
        </div>
        <div class="card p-5">
          <div class="stat-number">${formatDuration(avgDaily)}</div>
          <div class="stat-label">${isKaoyan ? '考研日均' : '有记录日的日均'}</div>
        </div>
        <div class="card p-5">
          <div class="stat-number">${streak}<span class="text-base ml-1">天</span></div>
          <div class="stat-label">${isKaoyan ? '考研连续打卡' : '连续打卡'}</div>
        </div>
      </div>

      <!-- 主图：时间趋势 + 时间去向 -->
      <div class="visual-chart-grid">
        <div class="card visual-trend-card">
          <div class="chart-head">
            <div>
              <span class="section-kicker">LAST 14 DAYS</span>
              <h2>${isKaoyan ? '近 14 天考研投入' : '近 14 天投入'}</h2>
            </div>
            <span class="chart-goal-pill">目标 ${goal} 分钟 / 天</span>
          </div>

          <div class="chart-summary" aria-label="${isKaoyan ? '近 14 天考研投入摘要' : '近 14 天投入摘要'}">
            <span><strong>${formatDuration(total14)}</strong> 14 天累计</span>
            <span><strong>${formatDuration(avg14)}</strong> 14 天日均</span>
            <span><strong>${goalDays14} 天</strong> 达标</span>
          </div>

          <div class="visual-chart" role="group" aria-label="${isKaoyan ? '近 14 天每日考研投入柱状图' : '近 14 天每日投入柱状图'}，目标 ${goal} 分钟每天">
            <div class="visual-y-axis" aria-hidden="true">
              ${axisTicks.map(tick => `<span style="bottom:${tick.bottom}%">${tick.value}</span>`).join('')}
            </div>
            <div class="visual-plot">
              <div class="visual-gridlines" aria-hidden="true">
                ${axisTicks.map(tick => `<span style="bottom:${tick.bottom}%"></span>`).join('')}
              </div>
              <div class="visual-goal-line" style="bottom:${goalBottom}%" aria-hidden="true">
                <span>目标 ${goal}</span>
              </div>
              <div class="visual-bars">${barColumns}</div>
            </div>
          </div>

          <div class="visual-x-axis" aria-hidden="true">${xLabels}</div>

          <div class="chart-legend">
            <span><i class="legend-dot legend-dot-goal"></i>达到目标</span>
            <span><i class="legend-dot legend-dot-miss"></i>低于目标</span>
            <span><i class="legend-dot legend-dot-today"></i>今天</span>
            <span><i class="legend-dot legend-dot-empty"></i>无记录</span>
          </div>
        </div>

        <div class="card visual-category-card">
          <div class="chart-head">
            <div>
              <span class="section-kicker">WHERE TIME GOES</span>
              <h2>${isKaoyan ? '考研时间投向' : '时间投向'}</h2>
            </div>
            <div class="category-total">
              <strong>${formatDuration(totalCat)}</strong>
              <small>近 14 天</small>
            </div>
          </div>
          ${categorySlices.length === 0 ? `
            <div class="home-empty"><p>${isKaoyan ? '近 14 天还没有考研分类数据。' : '近 14 天还没有分类数据。'}</p><a href="#today">先记录一段 →</a></div>
          ` : `
            <div class="category-composition" aria-label="${isKaoyan ? '近 14 天考研时间分类占比' : '近 14 天时间分类占比'}">
              ${categorySlices.map(cat => `
                <span style="width:${cat.percent}%; background:${cat.color}"
                  title="${escapeHtml(cat.name)} ${formatDuration(cat.duration)}，占 ${Math.round(cat.percent)}%"></span>
              `).join('')}
            </div>

            <p class="category-insight">
              <strong>${escapeHtml(topLabel)} = ${topShare}%</strong>，是当前最主要的两类投入。
            </p>

            <div class="category-ranks">
              ${categorySlices.map(cat => `
                <div class="category-row" title="${escapeHtml(cat.name)} ${formatDuration(cat.duration)}，占 ${Math.round(cat.percent)}%">
                  <span class="category-dot" style="background:${cat.color}"></span>
                  <span class="category-name">${escapeHtml(cat.name)}</span>
                  <span class="category-duration">${formatDuration(cat.duration)}</span>
                  <span class="category-pct">${Math.round(cat.percent)}%</span>
                  <div class="category-track">
                    <span style="width:${cat.percent}%; background:${cat.color}"></span>
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="category-foot">
              <span>按投入时长排序 · 条形长度 = 占总时长比例</span>
              <span>${categorySlices.length} 类</span>
            </div>
          `}
        </div>
      </div>

      <!-- 用两张小卡完成“比较”和“调整” -->
      <div class="visual-summary-grid">
        <div class="card p-5">
          <div class="chart-head">
            <div>
              <span class="section-kicker">THIS WEEK</span>
              <h2>${isKaoyan ? '考研本周 vs 上周' : '本周 vs 上周'}</h2>
            </div>
            <span class="change-chip ${weekTotalChange >= 0 ? 'is-up' : 'is-down'}">${weekTotalChange >= 0 ? '+' : ''}${weekTotalChange}%</span>
          </div>
          <div class="week-compare">
            <div class="week-compare-item">
              <span>本周</span>
              <strong>${formatDuration(thisWeekTotal)}</strong>
              <small>${thisWeekDays} 天 · ${formatDuration(thisWeekAvg)} / 天</small>
            </div>
            <div class="week-compare-item">
              <span>上周</span>
              <strong>${formatDuration(lastWeekTotal)}</strong>
              <small>${lastWeekDays} 天 · ${formatDuration(lastWeekAvg)} / 天</small>
            </div>
          </div>
        </div>

        <div class="card p-5">
          <div class="chart-head">
            <div>
              <span class="section-kicker">GOAL RATE</span>
              <h2>${isKaoyan ? '考研目标达成率' : '目标达成率'}</h2>
            </div>
          </div>
          <div class="goal-rate-list">
            ${[
              { label: '近 7 天', data: goal7 },
              { label: '近 14 天', data: goal14 },
              { label: '近 30 天', data: goal30 }
            ].map(item => `
              <div class="goal-rate-item">
                <div class="goal-rate-meta">
                  <span>${item.label}</span>
                  <span>${item.data.reached}/${item.data.total} 天 · ${item.data.rate}%</span>
                </div>
                <div class="progress-bar">
                  <div class="progress-bar-fill" style="width:${item.data.rate}%"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- 闭环最后一步：把看见的变成下一步 -->
      <section class="home-next-step visual-next-step">
        <div>
          <span class="section-kicker">REFLECT</span>
          <h2>把看见的，写成下一步</h2>
          <p>选一个最想调整的地方，写一条复盘笔记。下一次记录时，你会更清楚要观察什么。</p>
        </div>
        <a href="#notes" class="btn btn-primary">写复盘笔记</a>
      </section>
    </div>
  `;
}
