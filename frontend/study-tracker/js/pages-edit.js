function setFontSize(size) {
  const s = Settings.get();
  s.fontSize = size;
  Settings.save(s);
  // 根据字体大小调整根元素
  const sizes = { small: '14px', medium: '16px', large: '18px' };
  document.documentElement.style.fontSize = sizes[size] || '16px';
  Router.navigate();
}

// 删除标签（从所有笔记中移除该标签）
async function removeTag(tag) {
  if (!confirm(`确定删除标签「${tag}」？该标签将从所有笔记中移除。`)) return;
  const affected = Notes.getAll().filter(note => note.tags.includes(tag));
  try {
    // 逐条更新，避免删除重建导致笔记的创建时间丢失
    for (const note of affected) {
      await Notes.update(note.id, { tags: note.tags.filter(t => t !== tag) });
    }
    await Router.navigate();
  } catch (err) {
    alert('删除标签失败：' + err.message);
  }
}

function removeCategory(category) {
  Settings.removeCategory(category);
  Router.navigate();
}

async function reloadData() {
  try {
    await Cache.refreshAll();
    await Router.navigate();
  } catch (err) {
    alert('刷新失败：' + err.message);
  }
}

async function clearAllData() {
  if (!confirm('确定清除所有数据？学习记录、笔记和任务都会被删除，此操作不可恢复。')) return;
  try {
    await Backup.clearAll();
    await Router.navigate();
  } catch (err) {
    alert('清除失败：' + err.message);
  }
}

// ==================== 删除确认（await 完成后再刷新页面）====================

async function toggleRecordKaoyan(id) {
  const record = Cache.getRecords().find(item => String(item.id) === String(id));
  if (!record) return;
  try {
    await Records.update(id, { kaoyan: !record.kaoyan });
    await Router.navigate();
  } catch (err) {
    alert('更新考研标记失败：' + err.message);
  }
}

async function deleteRecord(id) {
  if (!confirm('确定删除这条学习记录？')) return;
  await Records.delete(id);
  Router.navigate();
}

async function deleteNote(id) {
  if (!confirm('确定删除这条笔记？')) return;
  await Notes.delete(id);
  Router.navigate();
}

async function deleteTask(id) {
  if (!confirm('确定删除这个任务？')) return;
  await Tasks.delete(id);
  Router.navigate();
}

// ==================== 编辑弹窗 ====================

function _escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showEditModal(title, formHtml) {
  const old = document.getElementById('edit-modal-overlay');
  if (old) old.remove();
  const overlay = document.createElement('div');
  overlay.id = 'edit-modal-overlay';
  overlay.className = 'fixed inset-0 z-[100] flex items-center justify-center bg-coffee-800/40 backdrop-blur-sm p-4';
  overlay.innerHTML = `
    <div class="card p-6 w-full max-w-md mx-4 shadow-soft-lg max-h-[90vh] overflow-y-auto">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-base font-medium text-coffee-700">${title}</h3>
        <button onclick="closeEditModal()" class="text-coffee-300 hover:text-coffee-500 transition-colors">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
      ${formHtml}
    </div>
  `;
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeEditModal(); });
  document.body.appendChild(overlay);
}

function closeEditModal() {
  const el = document.getElementById('edit-modal-overlay');
  if (el) el.remove();
}

function editRecord(id) {
  const r = Cache.getRecords().find(x => String(x.id) === String(id));
  if (!r) return;
  const categories = Settings.getCategories();
  showEditModal('编辑学习记录', `
    <form id="edit-record-form" class="space-y-3">
      <div>
        <label class="block text-xs text-coffee-300 mb-1.5">学习内容</label>
        <input type="text" name="subject" value="${_escapeHtml(r.subject)}" class="input-field" required>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs text-coffee-300 mb-1.5">分类</label>
          <select name="category" class="input-field">
            ${categories.map(c => `<option value="${c}" ${c === r.category ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs text-coffee-300 mb-1.5">时长（分钟）</label>
          <input type="number" name="duration" value="${r.duration || ''}" class="input-field" min="1" required>
        </div>
      </div>
      <label class="kaoyan-check">
        <input type="hidden" name="kaoyan" value="0">
        <input type="checkbox" name="kaoyan" value="1" ${r.kaoyan ? 'checked' : ''}>
        <span class="kaoyan-check-box" aria-hidden="true"></span>
        <span class="kaoyan-check-copy">
          <strong>计入考研</strong>
          <small>开启后，这条记录会进入考研模式</small>
        </span>
      </label>
      <div>
        <label class="block text-xs text-coffee-300 mb-1.5">详细内容</label>
        <textarea name="content" rows="3" class="input-field resize-none">${_escapeHtml(r.content)}</textarea>
      </div>
      <div class="flex gap-3 pt-2">
        <button type="button" onclick="closeEditModal()" class="btn btn-secondary flex-1">取消</button>
        <button type="submit" class="btn btn-primary flex-1">保存修改</button>
      </div>
    </form>
  `);
  document.getElementById('edit-record-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    const btn = e.target.querySelector('button[type="submit"]');
    btn.textContent = '保存中...'; btn.disabled = true;
    try {
      await Records.update(id, {
        subject: data.subject,
        category: data.category,
        duration: parseInt(data.duration),
        content: data.content || '',
        kaoyan: data.kaoyan,
      });
      closeEditModal();
      Router.navigate();
    } catch (err) {
      alert('保存失败：' + err.message);
      btn.textContent = '保存修改'; btn.disabled = false;
    }
  });
}

function editNote(id) {
  const n = Cache.getNotes().find(x => String(x.id) === String(id));
  if (!n) return;
  const tagsStr = Array.isArray(n.tags) ? n.tags.join(', ') : (n.tags || '');
  showEditModal('编辑笔记', `
    <form id="edit-note-form" class="space-y-3">
      <div>
        <label class="block text-xs text-coffee-300 mb-1.5">标题</label>
        <input type="text" name="title" value="${_escapeHtml(n.title)}" class="input-field" required>
      </div>
      <div>
        <label class="block text-xs text-coffee-300 mb-1.5">内容</label>
        <textarea name="content" rows="5" class="input-field resize-none">${_escapeHtml(n.content)}</textarea>
      </div>
      <div>
        <label class="block text-xs text-coffee-300 mb-1.5">标签（逗号分隔）</label>
        <input type="text" name="tags" value="${_escapeHtml(tagsStr)}" class="input-field" placeholder="标签1, 标签2">
      </div>
      <div class="flex gap-3 pt-2">
        <button type="button" onclick="closeEditModal()" class="btn btn-secondary flex-1">取消</button>
        <button type="submit" class="btn btn-primary flex-1">保存修改</button>
      </div>
    </form>
  `);
  document.getElementById('edit-note-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    const tags = data.tags ? data.tags.split(/[,，]/).map(t => t.trim()).filter(Boolean) : [];
    const btn = e.target.querySelector('button[type="submit"]');
    btn.textContent = '保存中...'; btn.disabled = true;
    try {
      await Notes.update(id, {
        title: data.title,
        content: data.content || '',
        tags: tags,
      });
      closeEditModal();
      Router.navigate();
    } catch (err) {
      alert('保存失败：' + err.message);
      btn.textContent = '保存修改'; btn.disabled = false;
    }
  });
}

function editTask(id) {
  const t = Cache.getTasks().find(x => String(x.id) === String(id));
  if (!t) return;
  const dueDate = t.dueDate || t.due_date || '';
  showEditModal('编辑任务', `
    <form id="edit-task-form" class="space-y-3">
      <div>
        <label class="block text-xs text-coffee-300 mb-1.5">任务标题</label>
        <input type="text" name="title" value="${_escapeHtml(t.title)}" class="input-field" required>
      </div>
      <div>
        <label class="block text-xs text-coffee-300 mb-1.5">描述</label>
        <textarea name="description" rows="3" class="input-field resize-none">${_escapeHtml(t.description)}</textarea>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs text-coffee-300 mb-1.5">优先级</label>
          <select name="priority" class="input-field">
            <option value="high" ${t.priority === 'high' ? 'selected' : ''}>高</option>
            <option value="medium" ${t.priority === 'medium' ? 'selected' : ''}>中</option>
            <option value="low" ${t.priority === 'low' ? 'selected' : ''}>低</option>
          </select>
        </div>
        <div>
          <label class="block text-xs text-coffee-300 mb-1.5">截止日期</label>
          <input type="date" name="dueDate" value="${dueDate}" class="input-field">
        </div>
      </div>
      <div class="flex gap-3 pt-2">
        <button type="button" onclick="closeEditModal()" class="btn btn-secondary flex-1">取消</button>
        <button type="submit" class="btn btn-primary flex-1">保存修改</button>
      </div>
    </form>
  `);
  document.getElementById('edit-task-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    const btn = e.target.querySelector('button[type="submit"]');
    btn.textContent = '保存中...'; btn.disabled = true;
    try {
      await Tasks.update(id, {
        title: data.title,
        description: data.description || '',
        priority: data.priority,
        dueDate: data.dueDate,
      });
      closeEditModal();
      Router.navigate();
    } catch (err) {
      alert('保存失败：' + err.message);
      btn.textContent = '保存修改'; btn.disabled = false;
    }
  });
}