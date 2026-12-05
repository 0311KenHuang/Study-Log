function renderSettings() {
  const settings = Settings.get();
  const categories = settings.categories || [];

  // 各分类使用统计
  const categoryStats = {};
  Records.getAll().forEach(r => {
    categoryStats[r.category] = (categoryStats[r.category] || 0) + 1;
  });

  // 标签管理数据
  const allNotes = Notes.getAll();
  const tagCountMap = {};
  allNotes.forEach(n => {
    (n.tags || []).forEach(tag => {
      tagCountMap[tag] = (tagCountMap[tag] || 0) + 1;
    });
  });
  const tagEntries = Object.entries(tagCountMap).sort((a, b) => b[1] - a[1]);

  // 数据概况
  const totalRecords = Records.getAll().length;
  const totalNotes = Notes.getAll().length;
  const totalTasks = Tasks.getAll().length;
  const totalTags = tagEntries.length;

  // 当前字体大小设置
  const fontSize = settings.fontSize || 'medium';

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">设置</h1>
        <p class="text-sm text-coffee-300 mt-1">个性化配置与数据管理</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- 学习目标 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">学习目标</h2>
          <form id="goal-form" class="space-y-4">
            <div>
              <label class="block text-xs text-coffee-300 mb-1.5">每日学习时长目标（分钟）</label>
              <input type="number" name="dailyGoal" value="${settings.dailyGoal}" min="15" max="720" class="input-field">
              <div class="text-[11px] text-coffee-300 mt-1">建议设置 60-180 分钟的合理目标</div>
            </div>
            <div>
              <label class="block text-xs text-coffee-300 mb-1.5">每周学习时长目标（分钟）</label>
              <input type="number" name="weeklyGoal" value="${settings.weeklyGoal || settings.dailyGoal * 7}" min="60" max="5040" class="input-field">
              <div class="text-[11px] text-coffee-300 mt-1">默认为每日目标 x 7</div>
            </div>
            <div>
              <label class="block text-xs text-coffee-300 mb-1.5">每月学习时长目标（分钟）</label>
              <input type="number" name="monthlyGoal" value="${settings.monthlyGoal || settings.dailyGoal * 30}" min="120" max="21600" class="input-field">
              <div class="text-[11px] text-coffee-300 mt-1">默认为每日目标 x 30</div>
            </div>
            <button type="submit" class="btn btn-primary">保存设置</button>
          </form>
        </div>

        <!-- 显示设置 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">显示设置</h2>
          <div class="space-y-4">
            <div>
              <label class="block text-xs text-coffee-300 mb-2">主题模式</label>
              <div class="grid grid-cols-2 gap-3">
                <div class="p-3 border border-mist-300 rounded-lg cursor-pointer bg-mist-50/50">
                  <div class="flex items-center gap-2 mb-1">
                    <svg class="w-4 h-4 text-coffee-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"/></svg>
                    <span class="text-sm text-coffee-700">浅色模式</span>
                  </div>
                  <div class="text-[11px] text-coffee-300">当前使用 · 淡雅简洁风格</div>
                </div>
                <div class="p-3 border border-cream-400 rounded-lg opacity-60">
                  <div class="flex items-center gap-2 mb-1">
                    <svg class="w-4 h-4 text-coffee-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"/></svg>
                    <span class="text-sm text-coffee-500">深色模式</span>
                  </div>
                  <div class="text-[11px] text-coffee-300">即将推出</div>
                </div>
              </div>
            </div>
            <div>
              <label class="block text-xs text-coffee-300 mb-2">字体大小</label>
              <div class="grid grid-cols-3 gap-3">
                <button onclick="setFontSize('small')" class="p-2.5 border rounded-lg text-center transition-colors ${fontSize === 'small' ? 'border-mist-300 bg-mist-50/50' : 'border-cream-400 hover:border-cream-300'}">
                  <span class="text-xs text-coffee-700">小</span>
                  <div class="text-[10px] text-coffee-300 mt-0.5">紧凑</div>
                </button>
                <button onclick="setFontSize('medium')" class="p-2.5 border rounded-lg text-center transition-colors ${fontSize === 'medium' ? 'border-mist-300 bg-mist-50/50' : 'border-cream-400 hover:border-cream-300'}">
                  <span class="text-sm text-coffee-700">中</span>
                  <div class="text-[10px] text-coffee-300 mt-0.5">默认</div>
                </button>
                <button onclick="setFontSize('large')" class="p-2.5 border rounded-lg text-center transition-colors ${fontSize === 'large' ? 'border-mist-300 bg-mist-50/50' : 'border-cream-400 hover:border-cream-300'}">
                  <span class="text-base text-coffee-700">大</span>
                  <div class="text-[10px] text-coffee-300 mt-0.5">舒适</div>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 分类管理 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">分类管理</h2>
          <form id="category-form" class="flex gap-2 mb-4">
            <input type="text" name="category" placeholder="新增分类名称" class="input-field flex-1">
            <button type="submit" class="btn btn-secondary">添加</button>
          </form>
          <div class="flex flex-wrap gap-2">
            ${categories.map(c => `
              <div class="flex items-center gap-1.5 px-2.5 py-1.5 bg-cream-50 rounded-md text-xs text-coffee-500">
                ${c}
                <span class="text-[10px] text-coffee-300">(${categoryStats[c] || 0})</span>
                ${!DEFAULT_CATEGORIES.includes(c) ? `<button onclick="removeCategory('${c}')" class="text-coffee-300 hover:text-red-400 ml-0.5" title="删除分类">×</button>` : ''}
              </div>
            `).join('')}
          </div>
          <div class="mt-3 flex items-center gap-2">
            <div class="text-[11px] text-coffee-300">分类使用统计：数字表示该分类下的学习记录数</div>
          </div>
          <p class="text-[11px] text-coffee-300 mt-1">默认分类不可删除</p>
        </div>

        <!-- 标签管理 -->
        <div class="card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-sm font-medium text-coffee-700">标签管理</h2>
            <span class="text-xs text-coffee-300">${tagEntries.length} 个标签</span>
          </div>
          ${tagEntries.length === 0 ? `
            <div class="text-center py-6">
              <p class="text-sm text-coffee-300">暂无标签</p>
              <p class="text-xs text-coffee-300 mt-1">在笔记中添加标签后会显示在这里</p>
            </div>
          ` : `
            <div class="space-y-1.5 max-h-60 overflow-y-auto scroll-area">
              ${tagEntries.map(([tag, count]) => `
                <div class="flex items-center justify-between py-1.5 px-2 hover:bg-cream-50 rounded transition-colors">
                  <div class="flex items-center gap-2">
                    <span class="tag tag-mist">${tag}</span>
                    <span class="text-[11px] text-coffee-300">${count} 条笔记</span>
                  </div>
                  <button onclick="removeTag('${tag}')" class="text-[11px] text-coffee-300 hover:text-red-400 transition-colors" title="删除标签">删除</button>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <!-- 数据概况 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">数据概况</h2>
          <div class="grid grid-cols-2 gap-3">
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${totalRecords}</div>
              <div class="text-[11px] text-coffee-300">学习记录</div>
            </div>
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${totalNotes}</div>
              <div class="text-[11px] text-coffee-300">笔记</div>
            </div>
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${totalTasks}</div>
              <div class="text-[11px] text-coffee-300">任务</div>
            </div>
            <div class="text-center p-3 bg-cream-50 rounded-lg">
              <div class="text-lg font-light text-coffee-700">${totalTags}</div>
              <div class="text-[11px] text-coffee-300">标签</div>
            </div>
          </div>
          <div class="mt-4 pt-3 border-t border-cream-200">
            <div class="flex justify-between text-xs text-coffee-300">
              <span>存储条目总数</span>
              <span class="text-coffee-500 font-medium">${totalRecords + totalNotes + totalTasks} 条</span>
            </div>
          </div>
        </div>

        <!-- 数据管理 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">数据管理</h2>
          <div class="space-y-3">
            <div class="flex items-center justify-between py-2">
              <div>
                <div class="text-sm text-coffee-700">刷新数据</div>
                <div class="text-[11px] text-coffee-300">从后端重新加载最新数据</div>
              </div>
              <button onclick="reloadData()" class="btn btn-secondary text-xs">刷新</button>
            </div>
            <div class="divider" style="margin:12px 0"></div>
            <div class="flex items-center justify-between py-2">
              <div>
                <div class="text-sm text-coffee-700">清除所有数据</div>
                <div class="text-[11px] text-coffee-300">删除所有学习记录、笔记和任务</div>
              </div>
              <button onclick="clearAllData()" class="btn btn-danger text-xs">清除</button>
            </div>
          </div>
        </div>

        <!-- 快捷键说明 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">快捷键说明</h2>
          <div class="space-y-2">
            <div class="flex items-center justify-between py-1.5">
              <span class="text-xs text-coffee-500">全局搜索</span>
              <div class="flex gap-1">
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">Ctrl</kbd>
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">K</kbd>
              </div>
            </div>
            <div class="flex items-center justify-between py-1.5">
              <span class="text-xs text-coffee-500">新建学习记录</span>
              <div class="flex gap-1">
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">Ctrl</kbd>
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">N</kbd>
              </div>
            </div>
            <div class="flex items-center justify-between py-1.5">
              <span class="text-xs text-coffee-500">新建笔记</span>
              <div class="flex gap-1">
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">Ctrl</kbd>
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">Shift</kbd>
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">N</kbd>
              </div>
            </div>
            <div class="flex items-center justify-between py-1.5">
              <span class="text-xs text-coffee-500">返回上一页</span>
              <div class="flex gap-1">
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">Alt</kbd>
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">←</kbd>
              </div>
            </div>
            <div class="flex items-center justify-between py-1.5">
              <span class="text-xs text-coffee-500">快捷导出数据</span>
              <div class="flex gap-1">
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">Ctrl</kbd>
                <kbd class="px-1.5 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500 font-mono">E</kbd>
              </div>
            </div>
          </div>
          <div class="text-[11px] text-coffee-300 mt-3">快捷键为示意性说明，具体绑定需浏览器支持</div>
        </div>

        <!-- 关于 -->
        <div class="card p-5 lg:col-span-2">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">关于</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="space-y-3">
              <div>
                <div class="text-xs font-medium text-coffee-700 mb-1">功能说明</div>
                <div class="text-[11px] text-coffee-300 leading-relaxed">
                  用功日志是一款全栈个人学习管理工具。支持学习时长记录、学习笔记管理、计划任务追踪、日历视图查看、数据统计分析与服务端备份。帮助学习者建立持续的学习习惯，追踪学习进度。
                </div>
              </div>
              <div>
                <div class="text-xs font-medium text-coffee-700 mb-1">数据存储</div>
                <div class="text-[11px] text-coffee-300 leading-relaxed">
                  学习记录、笔记和任务存储在服务端 SQLite 数据库，浏览器只保存分类、目标等个性化设置。数据可通过服务端快照或 JSON 文件备份，换设备访问同一部署地址即可继续使用。
                </div>
              </div>
            </div>
            <div class="space-y-3">
              <div>
                <div class="text-xs font-medium text-coffee-700 mb-1">技术栈</div>
                <div class="flex flex-wrap gap-1.5 mt-1.5">
                  <span class="px-2 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500">Django</span>
                  <span class="px-2 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500">Django REST Framework</span>
                  <span class="px-2 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500">SQLite</span>
                  <span class="px-2 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500">Vue 3</span>
                  <span class="px-2 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500">Tailwind CSS</span>
                  <span class="px-2 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500">Vanilla JavaScript</span>
                  <span class="px-2 py-0.5 bg-cream-200 rounded text-[11px] text-coffee-500">SPA 路由</span>
                </div>
              </div>
              <div>
                <div class="text-xs font-medium text-coffee-700 mb-1">版本历史</div>
                <div class="space-y-1 text-[11px] text-coffee-300">
                  <div class="flex items-center gap-2">
                    <span class="text-coffee-500 w-12">v1.0.0</span>
                    <span>初始版本 - 核心功能完成</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-coffee-500 w-12">v1.1.0</span>
                    <span>新增高级搜索、任务优先级、标签管理</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-mist-500 w-12">v1.2.0</span>
                    <span>修复日期、统计与备份问题，补充自动化测试与 CI</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="mt-4 pt-3 border-t border-cream-200 text-center">
            <p class="text-cream-300 text-xs">版本 1.2.0 · 用功日志 · 全栈个人学习管理工具</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

// 设置字体大小
