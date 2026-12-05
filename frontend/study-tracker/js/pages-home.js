/**
 * pages-home.js - 首页 / 学习概览
 * 首页只保留：主视觉、学习闭环、本周节奏、快速记录与今天的时间线
 * 其余明细统一收进“记录”“学习轨迹”“笔记”三个核心页面
 */

function escapeHomeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

// ==================== 1. 首页 ====================
function renderHome() {
  const isKaoyan = Settings.isKaoyanMode();
  const todayTotal = Records.getTodayTotal();
  const weekTotal = Records.getWeekTotal();
  const streak = Records.getStreak();
  const goal = Settings.getDailyGoal();
  const progress = Math.min((todayTotal / goal) * 100, 100);
  const todayRecords = Records.getByDate(getTodayString());
  const todayPreview = todayRecords.slice(0, 5);

  const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const now = new Date();
  const todayDow = now.getDay() || 7; // 1=周一...7=周日

  // 本周一到周日的学习时长
  const monday = new Date(now);
  monday.setDate(now.getDate() - todayDow + 1);
  const weekBarData = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateStr = formatLocalDate(d);
    const dayTotal = Records.getByDate(dateStr).reduce((sum, record) => sum + record.duration, 0);
    weekBarData.push({ date: dateStr, duration: dayTotal, dayName: weekDays[i] });
  }
  const maxWeekBar = Math.max(...weekBarData.map(d => d.duration), 1);
  const todayStr = getTodayString();
  const mondayStr = formatLocalDate(monday);

  // 本周分类构成：只统计本周一到今天，沿用考研模式的时间视角
  const weekRecords = Records.getByDateRange(mondayStr, todayStr);
  const weekCategoryMap = new Map();
  weekRecords.forEach(record => {
    const name = record.category || '其他';
    const current = weekCategoryMap.get(name) || { name, duration: 0, count: 0 };
    current.duration += Number(record.duration || 0);
    current.count += 1;
    weekCategoryMap.set(name, current);
  });
  const weekCategories = [...weekCategoryMap.values()]
    .filter(item => item.duration > 0)
    .sort((a, b) => b.duration - a.duration);
  const weekCategoryTotal = weekCategories.reduce((sum, item) => sum + item.duration, 0);
  const weekCategoryTop = weekCategories.slice(0, 4).map((item, index) => ({
    ...item,
    percent: weekCategoryTotal > 0 ? (item.duration / weekCategoryTotal) * 100 : 0,
    tone: index + 1,
  }));
  const weekCategoryRest = weekCategories.slice(4);
  const weekCategoryRestTotal = weekCategoryRest.reduce((sum, item) => sum + item.duration, 0);
  const weekMixRows = weekCategoryRestTotal > 0
    ? [...weekCategoryTop, {
        name: `其余 ${weekCategoryRest.length} 类`,
        duration: weekCategoryRestTotal,
        count: weekCategoryRest.reduce((sum, item) => sum + item.count, 0),
        percent: (weekCategoryRestTotal / weekCategoryTotal) * 100,
        tone: 5,
      }]
    : weekCategoryTop;

  const weekGoal = Settings.getWeeklyGoal();
  const weekGoalProgress = weekGoal > 0 ? Math.min(Math.round((weekTotal / weekGoal) * 100), 100) : 0;
  const weekAvg = Math.round(weekTotal / Math.max(todayDow, 1));
  const goalDays = weekBarData.filter(day => day.duration >= goal).length;
  const bestDay = weekBarData.reduce((best, day) => day.duration > best.duration ? day : best, weekBarData[0]);
  const weekLead = weekCategoryTop[0] || null;
  const weekSecond = weekCategoryTop[1] || null;

  // 今天还没开始时，用最近几段记录把空态变成可回看的上下文
  const recentRecords = Records.getScoped()
    .filter(record => record.date && record.date < todayStr)
    .sort((a, b) => `${b.date} ${b.start_time || ''}`.localeCompare(`${a.date} ${a.start_time || ''}`))
    .slice(0, 4);

  return `
    <div class="page-container page-fade-in">
      <!-- 首页主视觉：先回答“今天学了什么” -->
      <section class="home-hero" aria-labelledby="home-hero-title">
        <div class="home-hero-copy">
          <div class="hero-kicker">
            <span class="hero-pulse" aria-hidden="true"></span>
            <span>${getTodayString()} · ${['周日','周一','周二','周三','周四','周五','周六'][now.getDay()]}</span>
            <span class="hero-kicker-line" aria-hidden="true"></span>
            <span>STUDY LOG</span>
          </div>

          <h1 id="home-hero-title" class="hero-title">
            今天，
            <span>学了什么？</span>
          </h1>

          <p class="hero-lead">
            ${todayTotal > 0
              ? `已经投入 <strong>${formatDuration(todayTotal)}</strong>。先把今天记下来，再去轨迹里看见它。`
              : '不用先定一个很大的目标。记下第一段专注，学习轨迹就会开始生长。'}
          </p>

          <div class="hero-actions">
            <a href="#today" class="curly-crab-button" data-focus-capture aria-label="直接在当前页记录今天的学习">
              <span class="curly-crab-text">记录今天</span>
              <span class="curly-crab-svg" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" width="50" height="20" viewBox="0 0 38 15" fill="none">
                  <path fill="white" d="M10 7.519l-.939-.344h0l.939.344zm14.386-1.205l-.981-.192.981.192zm1.276 5.509l.537.843.148-.094.107-.139-.792-.611zm4.819-4.304l-.385-.923h0l.385.923zm7.227.707a1 1 0 0 0 0-1.414L31.343.448a1 1 0 0 0-1.414 0 1 1 0 0 0 0 1.414l5.657 5.657-5.657 5.657a1 1 0 0 0 1.414 1.414l6.364-6.364zM1 7.519l.554.833.029-.019.094-.061.361-.23 1.277-.77c1.054-.609 2.397-1.32 3.629-1.787.617-.234 1.17-.392 1.623-.455.477-.066.707-.008.788.034.025.013.031.021.039.034a.56.56 0 0 1 .058.235c.029.327-.047.906-.39 1.842l1.878.689c.383-1.044.571-1.949.505-2.705-.072-.815-.45-1.493-1.16-1.865-.627-.329-1.358-.332-1.993-.244-.659.092-1.367.305-2.056.566-1.381.523-2.833 1.297-3.921 1.925l-1.341.808-.385.245-.104.068-.028.018c-.011.007-.011.007.543.84zm8.061-.344c-.198.54-.328 1.038-.36 1.484-.032.441.024.94.325 1.364.319.45.786.64 1.21.697.403.054.824-.001 1.21-.09.775-.179 1.694-.566 2.633-1.014l3.023-1.554c2.115-1.122 4.107-2.168 5.476-2.524.329-.086.573-.117.742-.115s.195.038.161.014c-.15-.105.085-.139-.076.685l1.963.384c.192-.98.152-2.083-.74-2.707-.405-.283-.868-.37-1.28-.376s-.849.069-1.274.179c-1.65.43-3.888 1.621-5.909 2.693l-2.948 1.517c-.92.439-1.673.743-2.221.87-.276.064-.429.065-.492.057-.043-.006.066.003.155.127.07.099.024.131.038-.063.014-.187.078-.49.243-.94l-1.878-.689zm14.343-1.053c-.361 1.844-.474 3.185-.413 4.161.059.95.294 1.72.811 2.215.567.544 1.242.546 1.664.459a2.34 2.34 0 0 0 .502-.167l.15-.076.049-.028.018-.011c.013-.008.013-.008-.524-.852l-.536-.844.019-.012c-.038.018-.064.027-.084.032-.037.008.053-.013.125.056.021.02-.151-.135-.198-.895-.046-.734.034-1.887.38-3.652l-1.963-.384zm2.257 5.701l.791.611.024-.031.08-.101.311-.377 1.093-1.213c.922-.954 2.005-1.894 2.904-2.27l-.771-1.846c-1.31.547-2.637 1.758-3.572 2.725l-1.184 1.314-.341.414-.093.117-.025.032c-.01.013-.01.013.781.624zm5.204-3.381c.989-.413 1.791-.42 2.697-.307.871.108 2.083.385 3.437.385v-2c-1.197 0-2.041-.226-3.19-.369-1.114-.139-2.297-.146-3.715.447l.771 1.846z"></path>
                </svg>
              </span>
            </a>
            <a href="#stats" class="hero-link">打开学习轨迹 <span aria-hidden="true">↗</span></a>
          </div>

          <div class="hero-facts" aria-label="学习概况">
            <div class="hero-fact">
              <span class="hero-fact-value">${formatDuration(weekTotal)}</span>
              <span class="hero-fact-label">${isKaoyan ? '考研本周累计' : '本周累计'}</span>
            </div>
            <div class="hero-fact">
              <span class="hero-fact-value">${streak}<small>天</small></span>
              <span class="hero-fact-label">连续打卡</span>
            </div>
            <div class="hero-fact">
              <span class="hero-fact-value">${todayRecords.length}<small>段</small></span>
              <span class="hero-fact-label">${isKaoyan ? '今日考研记录' : '今日记录'}</span>
            </div>
          </div>
        </div>

        <div class="hero-visual">
          <div class="goal-ring" style="--p:${Math.round(progress)}" role="img" aria-label="今日目标完成 ${Math.round(progress)}%">
            <span class="goal-ring-start" aria-hidden="true"></span>
            <div class="goal-ring-inner">
              <span class="goal-ring-label">${isKaoyan ? '今日考研目标' : '今日目标'}</span>
              <span class="goal-ring-value" data-count="${Math.round(progress)}" data-suffix="%">${Math.round(progress)}%</span>
              <span class="goal-ring-meta">${formatDuration(todayTotal)} / ${goal} 分钟</span>
            </div>
          </div>
          <span class="hero-orbit hero-orbit-a"><span class="orbit-dot" aria-hidden="true"></span>${isKaoyan ? '考研本周' : '本周'} ${formatDuration(weekTotal)}</span>
          <span class="hero-orbit hero-orbit-b"><span class="orbit-dot orbit-dot-sage" aria-hidden="true"></span>${streak > 0 ? `${streak} 天连续` : '从今天开始'}</span>
        </div>
      </section>



      ${UI.modeNotice()}

      ${QuickCapture.render({ heading: '现在，记一段', note: '约 10 秒', variant: 'home' })}

      <!-- 学习闭环：把产品逻辑讲清楚，减少功能猜测 -->
      <section class="learning-loop" aria-labelledby="learning-loop-title">
        <div class="loop-head">
          <span class="section-kicker">THE LOOP</span>
          <h2 id="learning-loop-title">记录 → 看见 → 复盘</h2>
          <p>整个应用只围绕这三件事。先记下来，再去学习轨迹里看见时间，最后把下一步写进笔记。</p>
        </div>
        <div class="loop-steps">
          <a href="#today" class="loop-step">
            <span class="loop-step-index">01</span>
            <span class="loop-step-body">
              <strong>记录</strong>
              <small>今天学了什么</small>
            </span>
            <span class="loop-step-arrow" aria-hidden="true">↗</span>
          </a>
          <span class="loop-arrow" aria-hidden="true">→</span>
          <a href="#stats" class="loop-step">
            <span class="loop-step-index">02</span>
            <span class="loop-step-body">
              <strong>看见</strong>
              <small>时间花在哪里</small>
            </span>
            <span class="loop-step-arrow" aria-hidden="true">↗</span>
          </a>
          <span class="loop-arrow" aria-hidden="true">→</span>
          <a href="#notes" class="loop-step">
            <span class="loop-step-index">03</span>
            <span class="loop-step-body">
              <strong>复盘</strong>
              <small>把下一步写下来</small>
            </span>
            <span class="loop-step-arrow" aria-hidden="true">↗</span>
          </a>
        </div>
      </section>

      <!-- 本周节奏：保留唯一一张常驻图表 -->
      <section class="rhythm-card card" aria-labelledby="rhythm-title">
        <div class="rhythm-head">
          <div>
            <span class="section-kicker">WEEKLY RHYTHM</span>
            <h2 id="rhythm-title">本周节奏</h2>
          </div>
          <span class="rhythm-total">${formatDuration(weekTotal)} <small>累计</small></span>
        </div>
        <div class="rhythm-layout">
          <div class="rhythm-main">
            <div class="rhythm-chart">
              ${weekBarData.map(d => {
                const barHeight = Math.max(Math.round((d.duration / maxWeekBar) * 100), 4);
                const isToday = d.date === todayStr;
                return `
                  <div class="rhythm-day ${isToday ? 'is-today' : ''}">
                    <span class="rhythm-value">${d.duration > 0 ? formatDuration(d.duration) : '—'}</span>
                    <div class="rhythm-track">
                      <div class="rhythm-bar" style="--h:${barHeight}%"></div>
                    </div>
                    <span class="rhythm-label">${d.dayName}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <aside class="rhythm-side" aria-label="本周节奏摘要">
            <div class="rhythm-stat">
              <span>本周日均</span>
              <strong>${formatDuration(weekAvg)}</strong>
            </div>
            <div class="rhythm-stat">
              <span>达标天数</span>
              <strong>${goalDays}<small> / 7 天</small></strong>
            </div>
            <div class="rhythm-stat">
              <span>最投入</span>
              <strong>${bestDay.duration > 0 ? bestDay.dayName : '—'}</strong>
              ${bestDay.duration > 0 ? `<small>${formatDuration(bestDay.duration)}</small>` : ''}
            </div>
            <div class="rhythm-goal">
              <div class="rhythm-goal-head">
                <span>周目标</span>
                <strong>${weekGoalProgress}%</strong>
              </div>
              <div class="rhythm-goal-track" role="progressbar" aria-label="本周目标完成度"
                aria-valuemin="0" aria-valuemax="100" aria-valuenow="${weekGoalProgress}">
                <span style="width:${weekGoalProgress}%"></span>
              </div>
              <small>目标 ${formatDuration(weekGoal)}</small>
            </div>
          </aside>
        </div>
      </section>

      <!-- 今天的时间线 + 本周构成：让右侧不再留空 -->
      <div class="home-focus-grid">
        <section class="card home-today-card" aria-labelledby="today-preview-title">
          <div class="home-card-head">
            <div>
              <span class="section-kicker">TODAY</span>
              <h2 id="today-preview-title">今天的时间线</h2>
            </div>
            <span class="home-card-note">${todayRecords.length > 0 ? formatDuration(todayTotal) : '今天还没开始'}</span>
          </div>

          ${todayPreview.length === 0 ? `
            <div class="home-empty home-empty-rich">
              <div class="home-empty-intro">
                <p>今天还没有学习记录。</p>
                <a href="#today">去记录第一段 →</a>
              </div>
              ${recentRecords.length > 0 ? `
                <div class="home-recent">
                  <span class="home-recent-label">最近记录</span>
                  ${recentRecords.map(record => `
                    <div class="home-recent-row">
                      <span class="home-recent-date">${record.date.slice(5).replace('-', '.')}</span>
                      <span class="home-recent-subject" title="${escapeHomeHtml(record.subject)}">${escapeHomeHtml(record.subject)}</span>
                      <span class="home-recent-duration">${formatDuration(record.duration)}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          ` : `
            <div class="home-timeline">
              ${todayPreview.map(record => `
                <div class="home-timeline-item">
                  <span class="home-timeline-time">${record.start_time || '—'}</span>
                  <span class="home-timeline-dot" aria-hidden="true"></span>
                  <div class="home-timeline-copy">
                    <strong>${record.subject}</strong>
                    <small>${record.category}${record.kaoyan ? ' · 考研' : ''}</small>
                  </div>
                  <span class="home-timeline-duration">${formatDuration(record.duration)}</span>
                </div>
              `).join('')}
            </div>
            <a href="#today" class="home-card-link">查看全部 ${todayRecords.length} 段记录 →</a>
          `}
        </section>

        <section class="card home-week-card" aria-labelledby="week-mix-title">
          <div class="home-card-head">
            <div>
              <span class="section-kicker">WEEK MIX</span>
              <h2 id="week-mix-title">时间花在哪里</h2>
            </div>
            <span class="home-card-note">${weekCategories.length > 0 ? `${weekCategories.length} 个分类` : '暂无'}</span>
          </div>

          ${weekMixRows.length === 0 ? `
            <div class="home-empty home-week-empty">
              <p>本周还没有分类数据。</p>
              <a href="#today">先记录一段 →</a>
            </div>
          ` : `
            <div class="week-mix-bar" role="img"
              aria-label="本周时间分类占比：${weekMixRows.map(row => `${escapeHomeHtml(row.name)} ${Math.round(row.percent)}%`).join('，')}">
              ${weekMixRows.map(row => `
                <span class="week-mix-seg" style="width:${row.percent}%; background:var(--mix-${row.tone})"></span>
              `).join('')}
            </div>

            <div class="week-mix-list">
              ${weekMixRows.map(row => `
                <div class="week-mix-row">
                  <span class="week-mix-dot" style="background:var(--mix-${row.tone})" aria-hidden="true"></span>
                  <span class="week-mix-name" title="${escapeHomeHtml(row.name)}">${escapeHomeHtml(row.name)}</span>
                  <span class="week-mix-duration">${formatDuration(row.duration)}</span>
                  <span class="week-mix-pct">${Math.round(row.percent)}%</span>
                </div>
              `).join('')}
            </div>

            <p class="week-mix-note">
              ${weekLead
                ? `本周投入最多的是 ${escapeHomeHtml(weekLead.name)}${weekSecond ? `，其次是 ${escapeHomeHtml(weekSecond.name)}` : ''}。`
                : '本周还没有分类数据。'}
            </p>
          `}
        </section>
      </div>

      <!-- 下一步：只给一个明确动作 -->
      <section class="home-next-step">
        <div>
          <span class="section-kicker">NEXT STEP</span>
          <h2>${todayTotal === 0 ? '先开始，再优化' : '看看这周的时间去向'}</h2>
          <p>${todayTotal === 0 ? '先记 25 分钟，剩下的交给轨迹。' : '看看柱子和颜色，找到自己的节奏。'}</p>
        </div>
        <a href="${todayTotal === 0 ? '#today' : '#stats'}" class="btn btn-primary">
          ${todayTotal === 0 ? '开始记录' : '打开学习轨迹'}
        </a>
      </section>
    </div>
  `;
}