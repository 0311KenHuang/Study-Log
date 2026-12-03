// ==================== 4. 数据统计 ====================
function renderStats() {
  const dailyStats = Records.getDailyStats(14);
  const dailyStats30 = Records.getDailyStats(30);
  const categoryStats = Records.getCategoryStats();
  const allRecords = Records.getAll();
  const totalDuration = allRecords.reduce((s, r) => s + r.duration, 0);
  const totalRecords = allRecords.length;
  const uniqueDays = [...new Set(allRecords.map(r => r.date))].length;
  const avgDaily = Math.round(totalDuration / Math.max(uniqueDays, 1));
  const goal = Settings.getDailyGoal();

  const maxDaily = Math.max(...dailyStats.map(d => d.duration), 1);
  const maxDaily30 = Math.max(...dailyStats30.map(d => d.duration), 1);

  // === 本周 vs 上周对比 ===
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
  const thisWeekTotal = thisWeekRecords.reduce((s, r) => s + r.duration, 0);
  const lastWeekTotal = lastWeekRecords.reduce((s, r) => s + r.duration, 0);
  const thisWeekDays = [...new Set(thisWeekRecords.map(r => r.date))].length;
  const lastWeekDays = [...new Set(lastWeekRecords.map(r => r.date))].length;
  const thisWeekAvg = thisWeekDays > 0 ? Math.round(thisWeekTotal / thisWeekDays) : 0;
  const lastWeekAvg = lastWeekDays > 0 ? Math.round(lastWeekTotal / lastWeekDays) : 0;

  // 环比变化
  const weekTotalChange = lastWeekTotal > 0 ? Math.round(((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100) : (thisWeekTotal > 0 ? 100 : 0);
  const weekDaysChange = lastWeekDays > 0 ? Math.round(((thisWeekDays - lastWeekDays) / lastWeekDays) * 100) : (thisWeekDays > 0 ? 100 : 0);

  // === 目标达成率统计 ===
  function goalReachRate(days) {
    const stats = Records.getDailyStats(days);
    const reached = stats.filter(d => d.duration >= goal).length;
    return { reached, total: days, rate: Math.round((reached / days) * 100) };
  }
  const goal7 = goalReachRate(7);
  const goal14 = goalReachRate(14);
  const goal30 = goalReachRate(30);

  // === 学习记录最多的5天 ===
  const dailyDurationMap = {};
  allRecords.forEach(r => {
    dailyDurationMap[r.date] = (dailyDurationMap[r.date] || 0) + r.duration;
  });
  const top5Days = Object.entries(dailyDurationMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const top5Max = top5Days.length > 0 ? top5Days[0][1] : 1;

  // === 各分类月度对比 ===
  const thisMonthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEndDate = new Date(now.getFullYear(), now.getMonth(), 0); // 上月最后一天
  const lastMonthStart = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}-01`;
  const lastMonthEnd = formatLocalDate(lastMonthEndDate);

  const thisMonthRecords = Records.getByDateRange(thisMonthStart, getTodayString());
  const lastMonthRecords = Records.getByDateRange(lastMonthStart, lastMonthEnd);

  const thisMonthCatMap = {};
  const lastMonthCatMap = {};
  thisMonthRecords.forEach(r => { thisMonthCatMap[r.category] = (thisMonthCatMap[r.category] || 0) + r.duration; });
  lastMonthRecords.forEach(r => { lastMonthCatMap[r.category] = (lastMonthCatMap[r.category] || 0) + r.duration; });
  const allCats = [...new Set([...Object.keys(thisMonthCatMap), ...Object.keys(lastMonthCatMap)])];

  // 计算饼图角度（使用 conic-gradient）；没有记录时给一个占位背景
  const totalCat = categoryStats.reduce((s, c) => s + Number(c.duration || 0), 0);
  let currentAngle = 0;
  const pieSlices = totalCat > 0 ? categoryStats.map((cat, i) => {
    const angle = (cat.duration / totalCat) * 360;
    const colors = ['#8fa3b8', '#c4b5a0', '#a8b5c4', '#b8a88f', '#b0bec8', '#d4c9b8', '#a0a8b0'];
    const start = currentAngle;
    currentAngle += angle;
    return { ...cat, start, end: currentAngle, color: colors[i % colors.length] };
  }) : [];

  const pieGradient = pieSlices.length > 0
    ? pieSlices.map(s => `${s.color} ${s.start}deg ${s.end}deg`).join(', ')
    : '#f0e4d3 0deg 360deg';

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">数据统计</h1>
        <p class="text-sm text-coffee-300 mt-1">学习数据可视化分析</p>
      </div>

      <!-- 核心指标 -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div class="card p-5 text-center">
          <div class="stat-number">${formatDuration(totalDuration)}</div>
          <div class="stat-label">累计学习时长</div>
        </div>
        <div class="card p-5 text-center">
          <div class="stat-number">${totalRecords}</div>
          <div class="stat-label">学习记录总数</div>
        </div>
        <div class="card p-5 text-center">
          <div class="stat-number">${formatDuration(avgDaily)}</div>
          <div class="stat-label">日均学习时长</div>
        </div>
        <div class="card p-5 text-center">
          <div class="stat-number">${Records.getStreak()}</div>
          <div class="stat-label">连续打卡天数</div>
        </div>
      </div>

      <!-- 本周 vs 上周对比 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div class="card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-sm font-medium text-coffee-700">本周</h2>
            <span class="text-[11px] text-coffee-300">${thisWeekStart.slice(5)} ~ ${thisWeekEnd.slice(5)}</span>
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${formatDuration(thisWeekTotal)}</div>
              <div class="text-[11px] text-coffee-300 mt-1">总时长</div>
            </div>
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${thisWeekDays}</div>
              <div class="text-[11px] text-coffee-300 mt-1">天数</div>
            </div>
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${formatDuration(thisWeekAvg)}</div>
              <div class="text-[11px] text-coffee-300 mt-1">日均</div>
            </div>
          </div>
        </div>
        <div class="card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-sm font-medium text-coffee-700">上周</h2>
            <span class="text-[11px] text-coffee-300">${lastWeekStart.slice(5)} ~ ${lastWeekEnd.slice(5)}</span>
          </div>
          <div class="grid grid-cols-3 gap-3">
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${formatDuration(lastWeekTotal)}</div>
              <div class="text-[11px] text-coffee-300 mt-1">总时长</div>
            </div>
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${lastWeekDays}</div>
              <div class="text-[11px] text-coffee-300 mt-1">天数</div>
            </div>
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${formatDuration(lastWeekAvg)}</div>
              <div class="text-[11px] text-coffee-300 mt-1">日均</div>
            </div>
          </div>
        </div>
      </div>
      <!-- 环比变化指示 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div class="flex items-center gap-2 text-xs text-coffee-300">
          <span>总时长环比：</span>
          <span class="${weekTotalChange >= 0 ? 'text-mist-500' : 'text-coffee-400'}">${weekTotalChange >= 0 ? '+' : ''}${weekTotalChange}%</span>
          ${weekTotalChange >= 0
            ? '<svg class="w-3.5 h-3.5 text-mist-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25"/></svg>'
            : '<svg class="w-3.5 h-3.5 text-coffee-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 4.5l15 15m0 0V8.25m0 11.25H8.25"/></svg>'
          }
        </div>
        <div class="flex items-center gap-2 text-xs text-coffee-300">
          <span>学习天数环比：</span>
          <span class="${weekDaysChange >= 0 ? 'text-mist-500' : 'text-coffee-400'}">${weekDaysChange >= 0 ? '+' : ''}${weekDaysChange}%</span>
          ${weekDaysChange >= 0
            ? '<svg class="w-3.5 h-3.5 text-mist-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25"/></svg>'
            : '<svg class="w-3.5 h-3.5 text-coffee-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 4.5l15 15m0 0V8.25m0 11.25H8.25"/></svg>'
          }
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <!-- 近14天趋势 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-5">近14天学习趋势</h2>
          <div class="flex items-end gap-1.5 h-48">
            ${dailyStats.map(d => {
              const height = maxDaily > 0 ? (d.duration / maxDaily) * 100 : 0;
              const isGoal = d.duration >= goal;
              return `
                <div class="flex-1 flex flex-col items-center gap-1.5 group">
                  <div class="text-[10px] text-coffee-300 opacity-0 group-hover:opacity-100 transition-opacity">${d.duration > 0 ? formatDuration(d.duration) : ''}</div>
                  <div class="w-full rounded-t-sm ${isGoal ? 'bg-mist-400' : 'bg-mist-300/50'} relative" style="height:${Math.max(height, 4)}%">
                    ${isGoal ? '<div class="absolute -top-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-mist-400"></div>' : ''}
                  </div>
                  <div class="text-[10px] text-coffee-300">${d.date.slice(8)}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="flex items-center gap-4 mt-4 text-xs text-coffee-300">
            <div class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-sm bg-mist-400"></span> 达标</div>
            <div class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-sm bg-mist-300/50"></span> 未达标</div>
          </div>
        </div>

        <!-- 分类占比 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-5">分类占比</h2>
          <div class="flex items-center gap-8">
            <!-- 饼图 -->
            <div class="shrink-0">
              <div style="width:140px;height:140px;border-radius:50%;background:conic-gradient(${pieGradient});"></div>
            </div>
            <!-- 图例 -->
            <div class="flex-1 space-y-2.5">
              ${pieSlices.map(s => `
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <span class="w-2.5 h-2.5 rounded-sm" style="background:${s.color}"></span>
                    <span class="text-xs text-coffee-500">${s.name}</span>
                  </div>
                  <div class="text-xs text-coffee-300">${formatDuration(s.duration)} · ${Math.round((s.duration / totalCat) * 100)}%</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- 30天学习趋势 -->
      <div class="card p-5 mb-6">
        <h2 class="text-sm font-medium text-coffee-700 mb-5">30天学习趋势</h2>
        <div class="flex items-end gap-1 h-40">
          ${dailyStats30.map(d => {
            const height = maxDaily30 > 0 ? (d.duration / maxDaily30) * 100 : 0;
            const isGoal = d.duration >= goal;
            return `
              <div class="flex-1 flex flex-col items-center gap-1 group">
                <div class="text-[9px] text-coffee-300 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">${d.duration > 0 ? formatDuration(d.duration) : ''}</div>
                <div class="w-full rounded-t-sm ${isGoal ? 'bg-mist-400' : 'bg-mist-300/40'}" style="height:${Math.max(height, 2)}%"></div>
                <div class="text-[8px] text-coffee-300">${d.date.slice(8)}</div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="flex items-center gap-4 mt-3 text-[11px] text-coffee-300">
          <div class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-sm bg-mist-400"></span> 达标 (>=${goal}分钟)</div>
          <div class="flex items-center gap-1.5"><span class="w-2 h-2 rounded-sm bg-mist-300/40"></span> 未达标</div>
        </div>
      </div>

      <!-- 目标达成率 + 学习记录最多的5天 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <!-- 目标达成率 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">目标达成率</h2>
          <div class="space-y-4">
            <div>
              <div class="flex items-center justify-between text-xs mb-2">
                <span class="text-coffee-500">近7天</span>
                <span class="text-coffee-300">${goal7.reached}/${goal7.total} 天达标 (${goal7.rate}%)</span>
              </div>
              <div class="progress-bar">
                <div class="progress-bar-fill bg-mist-400" style="width:${goal7.rate}%"></div>
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between text-xs mb-2">
                <span class="text-coffee-500">近14天</span>
                <span class="text-coffee-300">${goal14.reached}/${goal14.total} 天达标 (${goal14.rate}%)</span>
              </div>
              <div class="progress-bar">
                <div class="progress-bar-fill bg-coffee-300" style="width:${goal14.rate}%"></div>
              </div>
            </div>
            <div>
              <div class="flex items-center justify-between text-xs mb-2">
                <span class="text-coffee-500">近30天</span>
                <span class="text-coffee-300">${goal30.reached}/${goal30.total} 天达标 (${goal30.rate}%)</span>
              </div>
              <div class="progress-bar">
                <div class="progress-bar-fill bg-mist-300" style="width:${goal30.rate}%"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 学习记录最多的5天 -->
        <div class="card">
          <div class="p-5 border-b border-cream-400">
            <h2 class="text-sm font-medium text-coffee-700">学习记录最多的5天</h2>
          </div>
          ${top5Days.length === 0 ? `
            <div class="empty-state">
              <p class="text-sm">暂无数据</p>
            </div>
          ` : `
            <div class="divide-y divide-cream-200">
              ${top5Days.map(([date, dur], idx) => `
                <div class="list-item flex items-center gap-3">
                  <span class="text-xs font-medium text-coffee-300 w-4">${idx + 1}</span>
                  <div class="flex-1">
                    <div class="text-sm text-coffee-700">${date} · ${formatDate(date)}</div>
                  </div>
                  <div class="flex items-center gap-3">
                    <div class="w-20">
                      <div class="progress-bar">
                        <div class="progress-bar-fill bg-mist-400" style="width:${Math.round((dur / top5Max) * 100)}%"></div>
                      </div>
                    </div>
                    <span class="text-xs text-coffee-300 w-16 text-right">${formatDuration(dur)}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>

      <!-- 各分类月度对比 -->
      <div class="card overflow-hidden mb-6">
        <div class="p-5 border-b border-cream-400">
          <h2 class="text-sm font-medium text-coffee-700">各分类月度对比</h2>
          <span class="text-[11px] text-coffee-300 ml-2">本月 vs 上月</span>
        </div>
        ${allCats.length === 0 ? `
          <div class="empty-state">
            <p class="text-sm">暂无数据</p>
          </div>
        ` : `
          <table class="data-table">
            <thead>
              <tr>
                <th>分类</th>
                <th>本月时长</th>
                <th>上月时长</th>
                <th>变化</th>
              </tr>
            </thead>
            <tbody>
              ${allCats.map(cat => {
                const thisDur = thisMonthCatMap[cat] || 0;
                const lastDur = lastMonthCatMap[cat] || 0;
                const change = lastDur > 0 ? Math.round(((thisDur - lastDur) / lastDur) * 100) : (thisDur > 0 ? 100 : 0);
                return `
                  <tr>
                    <td><span class="tag tag-cafe">${cat}</span></td>
                    <td>${formatDuration(thisDur)}</td>
                    <td>${formatDuration(lastDur)}</td>
                    <td class="${change >= 0 ? 'text-mist-500' : 'text-coffee-400'}">${change >= 0 ? '+' : ''}${change}%</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        `}
      </div>

      <!-- 分类详细统计表 -->
      <div class="card overflow-hidden">
        <div class="p-5 border-b border-cream-400">
          <h2 class="text-sm font-medium text-coffee-700">分类详细统计</h2>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>分类</th>
              <th>总时长</th>
              <th>占比</th>
              <th>记录数</th>
              <th>平均时长</th>
            </tr>
          </thead>
          <tbody>
            ${categoryStats.map(cat => {
              const count = Records.getByCategory(cat.name).length;
              const avg = Math.round(cat.duration / Math.max(count, 1));
              return `
                <tr>
                  <td><span class="tag tag-cafe">${cat.name}</span></td>
                  <td>${formatDuration(cat.duration)}</td>
                  <td>${Math.round((cat.duration / totalCat) * 100)}%</td>
                  <td>${count} 条</td>
                  <td>${formatDuration(avg)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

