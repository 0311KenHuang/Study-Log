// ==================== 8. 数据备份 ====================
function renderBackup() {
  const backups = Backup.getBackups();
  const recordCount = Records.getAll().length;
  const noteCount = Notes.getAll().length;
  const taskCount = Tasks.getAll().length;

  // 导入历史
  const importHistory = JSON.parse(localStorage.getItem('st_import_history') || '[]');

  // localStorage 已用空间估算
  let totalSize = 0;
  for (let key in localStorage) {
    if (localStorage.hasOwnProperty(key) && key.startsWith('st_')) {
      totalSize += localStorage.getItem(key).length * 2; // UTF-16 每字符 2 字节
    }
  }
  const sizeKB = (totalSize / 1024).toFixed(1);
  const sizeMB = (totalSize / (1024 * 1024)).toFixed(3);
  const usagePercent = Math.min(Math.round((totalSize / (5 * 1024 * 1024)) * 100), 100); // 假设 5MB 上限

  return `
    <div class="page-container page-fade-in">
      <div class="mb-8">
        <h1 class="text-2xl font-light text-coffee-700 tracking-tight">数据备份</h1>
        <p class="text-sm text-coffee-300 mt-1">导出导入数据 · 本地备份管理</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- 导出 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">导出数据</h2>
          <!-- 选择性导出 -->
          <div class="mb-4">
            <div class="text-xs text-coffee-300 mb-2">选择导出内容</div>
            <div class="space-y-2">
              <label class="flex items-center gap-2 text-sm text-coffee-500 cursor-pointer">
                <input type="checkbox" id="export-records" checked class="rounded">
                <span>学习记录</span>
                <span class="text-xs text-coffee-300 ml-auto">${recordCount} 条</span>
              </label>
              <label class="flex items-center gap-2 text-sm text-coffee-500 cursor-pointer">
                <input type="checkbox" id="export-notes" checked class="rounded">
                <span>笔记</span>
                <span class="text-xs text-coffee-300 ml-auto">${noteCount} 条</span>
              </label>
              <label class="flex items-center gap-2 text-sm text-coffee-500 cursor-pointer">
                <input type="checkbox" id="export-tasks" checked class="rounded">
                <span>任务</span>
                <span class="text-xs text-coffee-300 ml-auto">${taskCount} 条</span>
              </label>
              <label class="flex items-center gap-2 text-sm text-coffee-500 cursor-pointer">
                <input type="checkbox" id="export-settings" checked class="rounded">
                <span>设置</span>
                <span class="text-xs text-coffee-300 ml-auto">含分类与目标</span>
              </label>
            </div>
          </div>
          <div class="divider"></div>
          <!-- 导出格式说明 -->
          <div class="my-4 p-3 bg-cream-50 rounded-lg">
            <div class="text-xs font-medium text-coffee-700 mb-2">导出格式说明</div>
            <div class="space-y-1.5 text-[11px] text-coffee-300">
              <div class="flex items-start gap-2">
                <span class="text-cream-300 mt-0.5">·</span>
                <span>文件格式：JSON（UTF-8 编码），可直接用文本编辑器查看</span>
              </div>
              <div class="flex items-start gap-2">
                <span class="text-cream-300 mt-0.5">·</span>
                <span>预估大小：约 ${sizeKB} KB（含全部数据时）</span>
              </div>
              <div class="flex items-start gap-2">
                <span class="text-cream-300 mt-0.5">·</span>
                <span>兼容性：可在任意浏览器中导入，不受设备限制</span>
              </div>
            </div>
          </div>
          <button onclick="exportDataSelective()" class="btn btn-primary w-full">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"/></svg>
            选择性导出
          </button>
        </div>

        <!-- 导入 -->
        <div class="card p-5">
          <h2 class="text-sm font-medium text-coffee-700 mb-4">导入数据</h2>
          <p class="text-xs text-coffee-300 mb-4">从 JSON 文件导入数据。导入将覆盖当前所有数据，建议先备份。</p>
          <div class="space-y-3">
            <div class="border-2 border-dashed border-cream-400 rounded-lg p-6 text-center">
              <input type="file" id="import-file" accept=".json" class="hidden" onchange="importData(this)">
              <label for="import-file" class="cursor-pointer">
                <svg class="w-8 h-8 mx-auto mb-2 text-cream-300" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"/></svg>
                <p class="text-sm text-coffee-300">点击选择 JSON 文件</p>
                <p class="text-xs text-coffee-300 mt-1">或将文件拖放到此处</p>
              </label>
            </div>
            <!-- 导入预检区域（文件选择后动态显示） -->
            <div id="import-preview" style="display:none" class="p-4 bg-cream-50 rounded-lg border border-cream-400">
              <div class="text-xs font-medium text-coffee-700 mb-3">导入预检</div>
              <div class="grid grid-cols-3 gap-3 mb-3">
                <div class="text-center p-2 bg-white rounded">
                  <div class="text-sm font-medium text-coffee-700" id="preview-records">-</div>
                  <div class="text-[11px] text-coffee-300">学习记录</div>
                </div>
                <div class="text-center p-2 bg-white rounded">
                  <div class="text-sm font-medium text-coffee-700" id="preview-notes">-</div>
                  <div class="text-[11px] text-coffee-300">笔记</div>
                </div>
                <div class="text-center p-2 bg-white rounded">
                  <div class="text-sm font-medium text-coffee-700" id="preview-tasks">-</div>
                  <div class="text-[11px] text-coffee-300">任务</div>
                </div>
              </div>
              <div class="flex gap-2">
                <button onclick="confirmImport()" class="btn btn-primary text-xs py-1.5 flex-1">确认导入</button>
                <button onclick="cancelImport()" class="btn btn-outline text-xs py-1.5 flex-1">取消</button>
              </div>
            </div>
          </div>
          <!-- 导入历史 -->
          ${importHistory.length > 0 ? `
            <div class="mt-4 pt-4 border-t border-cream-200">
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-medium text-coffee-700">导入历史</span>
                <button onclick="clearImportHistory()" class="text-[11px] text-coffee-300 hover:text-red-400 transition-colors">清除</button>
              </div>
              <div class="space-y-1.5 max-h-32 overflow-y-auto scroll-area">
                ${importHistory.slice().reverse().map(h => `
                  <div class="flex items-center justify-between text-[11px] py-1">
                    <span class="text-coffee-300">${h.time}</span>
                    <span class="${h.success ? 'text-mist-500' : 'text-red-400'}">${h.message}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- 本地备份列表 -->
      <div class="card mt-6">
        <div class="flex items-center justify-between p-5 border-b border-cream-400">
          <h2 class="text-sm font-medium text-coffee-700">本地备份</h2>
          <button onclick="createBackup()" class="btn btn-secondary text-xs py-1.5 px-3">创建备份</button>
        </div>
        ${backups.length === 0 ? `
          <div class="empty-state">
            <p class="text-sm">暂无本地备份</p>
            <p class="text-xs mt-1">点击上方按钮创建备份</p>
          </div>
        ` : `
          <table class="data-table">
            <thead>
              <tr>
                <th>备份名称</th>
                <th>时间</th>
                <th>数据统计</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${backups.map(b => {
                // 后端列表接口只返回 summary，不再传输完整备份内容
                const bSummary = b.summary || {};
                const bRecords = bSummary.records || 0;
                const bNotes = bSummary.notes || 0;
                const bTasks = bSummary.tasks || 0;
                return `
                  <tr>
                    <td class="text-sm text-coffee-700">${b.name}</td>
                    <td class="text-xs text-coffee-300">${b.created_at ? new Date(b.created_at).toLocaleString('zh-CN') : '—'}</td>
                    <td class="text-xs text-coffee-300">
                      <span>记录 ${bRecords}</span>
                      <span class="mx-1 text-cream-300">/</span>
                      <span>笔记 ${bNotes}</span>
                      <span class="mx-1 text-cream-300">/</span>
                      <span>任务 ${bTasks}</span>
                    </td>
                    <td>
                      <div class="flex gap-2">
                        <button onclick="restoreBackup('${b.id}')" class="text-xs text-mist-500 hover:text-mist-400">恢复</button>
                        <button onclick="deleteBackup('${b.id}')" class="text-xs text-coffee-300 hover:text-red-400">删除</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        `}
      </div>

      <!-- 数据与本地配置概览 -->
      <div class="card mt-6 p-5">
        <h2 class="text-sm font-medium text-coffee-700 mb-3">数据与本地配置</h2>
        <div class="flex items-center gap-4">
          <div class="flex-1">
            <div class="flex justify-between text-xs mb-1.5">
              <span class="text-coffee-500">浏览器本地配置占用</span>
              <span class="text-coffee-300">${sizeMB} MB / 5 MB (约 ${usagePercent}%)</span>
            </div>
            <div class="progress-bar">
              <div class="progress-bar-fill ${usagePercent > 80 ? 'bg-red-400' : usagePercent > 50 ? 'bg-coffee-300' : 'bg-mist-400'}" style="width:${usagePercent}%"></div>
            </div>
          </div>
          <div class="text-center px-4 shrink-0">
            <div class="text-lg font-light text-coffee-700">${sizeKB}</div>
            <div class="text-[11px] text-coffee-300">KB</div>
          </div>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
          <div class="text-center p-2.5 bg-cream-50 rounded-lg">
            <div class="text-sm font-medium text-coffee-700">${recordCount}</div>
            <div class="text-[11px] text-coffee-300">学习记录</div>
          </div>
          <div class="text-center p-2.5 bg-cream-50 rounded-lg">
            <div class="text-sm font-medium text-coffee-700">${noteCount}</div>
            <div class="text-[11px] text-coffee-300">笔记</div>
          </div>
          <div class="text-center p-2.5 bg-cream-50 rounded-lg">
            <div class="text-sm font-medium text-coffee-700">${taskCount}</div>
            <div class="text-[11px] text-coffee-300">任务</div>
          </div>
          <div class="text-center p-2.5 bg-cream-50 rounded-lg">
            <div class="text-sm font-medium text-coffee-700">${backups.length}</div>
            <div class="text-[11px] text-coffee-300">服务端备份</div>
          </div>
        </div>
      </div>

      <!-- 注意事项 -->
      <div class="card mt-6 p-5">
        <h2 class="text-sm font-medium text-coffee-700 mb-3">注意事项</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-2.5">
            <div class="flex items-start gap-2">
              <svg class="w-4 h-4 text-coffee-300 mt-0.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"/></svg>
              <div>
                <div class="text-xs text-coffee-700 font-medium">数据安全提示</div>
                <div class="text-[11px] text-coffee-300 mt-0.5">学习记录、笔记和任务存储在服务端 SQLite 数据库，浏览器只保存个性化设置。清除浏览器数据不会丢失学习记录，但会重置本地设置；建议定期创建备份。</div>
              </div>
            </div>
            <div class="flex items-start gap-2">
              <svg class="w-4 h-4 text-mist-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              <div>
                <div class="text-xs text-coffee-700 font-medium">备份建议频率</div>
                <div class="text-[11px] text-coffee-300 mt-0.5">建议每周至少创建一次服务端快照，重要学习节点（如完成课程、考试前）再额外导出 JSON 文件。</div>
              </div>
            </div>
          </div>
          <div class="space-y-2.5">
            <div class="flex items-start gap-2">
              <svg class="w-4 h-4 text-coffee-300 mt-0.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"/></svg>
              <div>
                <div class="text-xs text-coffee-700 font-medium">导入覆盖说明</div>
                <div class="text-[11px] text-coffee-300 mt-0.5">导入操作会覆盖当前所有对应数据，请确认已备份当前数据后再执行导入。</div>
              </div>
            </div>
            <div class="flex items-start gap-2">
              <svg class="w-4 h-4 text-mist-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"/></svg>
              <div>
                <div class="text-xs text-coffee-700 font-medium">跨设备同步</div>
                <div class="text-[11px] text-coffee-300 mt-0.5">访问同一部署地址即可跨设备使用；也可以导出 JSON 文件，在其他部署环境中导入迁移。</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// 选择性导出
async function exportDataSelective() {
  const includeRecords = document.getElementById('export-records').checked;
  const includeNotes = document.getElementById('export-notes').checked;
  const includeTasks = document.getElementById('export-tasks').checked;
  const includeSettings = document.getElementById('export-settings').checked;

  if (!includeRecords && !includeNotes && !includeTasks && !includeSettings) {
    alert('请至少选择一项导出内容');
    return;
  }

  // 必须等待异步接口返回，否则导出的文件里只有空对象
  let allData;
  try {
    allData = await Backup.exportAll();
  } catch (err) {
    alert('导出失败：' + err.message);
    return;
  }
  const data = {};
  if (includeRecords) data.records = allData.records || allData.studyRecords;
  if (includeNotes) data.notes = allData.notes;
  if (includeTasks) data.tasks = allData.tasks;
  if (includeSettings) {
    data.settings = allData.settings;
    data.categories = allData.categories || [];
    data.goals = allData.goals || [];
  }

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const parts = [];
  if (includeRecords) parts.push('records');
  if (includeNotes) parts.push('notes');
  if (includeTasks) parts.push('tasks');
  if (includeSettings) parts.push('settings');
  a.download = `study-backup-${parts.join('-')}-${getTodayString()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// 兼容旧调用的导出函数
async function exportData() {
  await exportDataSelective();
}

// 导入数据（预检模式）
let pendingImportData = null;

function importData(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      // 显示预检信息
      pendingImportData = data;
      const preview = document.getElementById('import-preview');
      if (preview) {
        preview.style.display = '';
        document.getElementById('preview-records').textContent = (data.records || data.studyRecords || []).length;
        document.getElementById('preview-notes').textContent = (data.notes || []).length;
        document.getElementById('preview-tasks').textContent = (data.tasks || []).length;
      }
    } catch (err) {
      alert('文件格式错误：无法解析 JSON 数据');
    }
  };
  reader.readAsText(file);
}

// 确认导入
async function confirmImport() {
  if (!pendingImportData) {
    alert('没有待导入的数据');
    return;
  }
  if (confirm('确认导入？当前对应数据将被覆盖。')) {
    try {
      await Backup.importAll(pendingImportData);
      // 记录导入历史
      const history = JSON.parse(localStorage.getItem('st_import_history') || '[]');
      history.push({
        time: new Date().toLocaleString('zh-CN'),
        success: true,
        message: `导入成功 (${(pendingImportData.records || pendingImportData.studyRecords || []).length} 条记录, ${(pendingImportData.notes || []).length} 条笔记, ${(pendingImportData.tasks || []).length} 条任务)`
      });
      // 最多保留 20 条历史
      if (history.length > 20) history.splice(0, history.length - 20);
      localStorage.setItem('st_import_history', JSON.stringify(history));

      pendingImportData = null;
      alert('数据导入成功');
      Router.navigate();
    } catch (err) {
      const history = JSON.parse(localStorage.getItem('st_import_history') || '[]');
      history.push({
        time: new Date().toLocaleString('zh-CN'),
        success: false,
        message: '导入失败：' + err.message
      });
      localStorage.setItem('st_import_history', JSON.stringify(history));
      alert('导入失败：' + err.message);
    }
  }
}

// 取消导入
function cancelImport() {
  pendingImportData = null;
  const preview = document.getElementById('import-preview');
  if (preview) preview.style.display = 'none';
  const fileInput = document.getElementById('import-file');
  if (fileInput) fileInput.value = '';
}

// 清除导入历史
function clearImportHistory() {
  localStorage.removeItem('st_import_history');
  Router.navigate();
}

async function createBackup() {
  try {
    await Backup.createSnapshot();
    await Router.navigate();
  } catch (err) {
    alert('创建备份失败：' + err.message);
  }
}

async function restoreBackup(id) {
  if (!confirm('恢复备份将覆盖当前所有数据，确定继续？')) return;
  try {
    await Backup.restoreBackup(id);
    await Router.navigate();
  } catch (err) {
    alert('恢复失败：' + err.message);
  }
}

async function deleteBackup(id) {
  if (!confirm('确定删除此备份？')) return;
  try {
    await Backup.deleteBackup(id);
    await Router.navigate();
  } catch (err) {
    alert('删除失败：' + err.message);
  }
}

// ==================== 9. 设置 ====================
