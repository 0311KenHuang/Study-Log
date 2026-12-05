/**
 * quick-capture.js - 快速记录条与顶栏专注计时器
 *
 * 设计目标：
 * 1. 默认以“现在结束”为锚点，选时长后自动倒推开始时间；
 * 2. 开始时间、结束时间、时长三者联动，减少手填；
 * 3. 分类沿用上次选择，标题可留空；
 * 4. 顶栏计时器跨页面保留，停止后把实际开始时间和时长带回记录页。
 */

const QuickCapture = {
  TIMER_KEY: 'st_focus_timer',
  PREFILL_KEY: 'st_timer_prefill',
  timerTick: null,

  // ==================== 基础工具 ====================

  pad(value) {
    return String(value).padStart(2, '0');
  },

  /** 把“从零点开始的分钟数”格式化成 HH:MM */
  minutesToTime(minutes) {
    const total = Math.min(24 * 60 - 1, Math.max(0, parseInt(minutes, 10) || 0));
    return `${this.pad(Math.floor(total / 60))}:${this.pad(total % 60)}`;
  },

  /** 把 HH:MM 转成分钟数；非法输入返回 null */
  timeToMinutes(value) {
    const match = String(value || '').match(/^(\d{1,2}):(\d{2})/);
    if (!match) return null;
    const hours = Number(match[1]);
    const mins = Number(match[2]);
    if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
    return hours * 60 + mins;
  },

  nowMinutes() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  },

  /** 默认把“现在”向下取整到 5 分钟，避免出现 14:43 这类零碎时间 */
  floor5(minutes) {
    return Math.max(0, Math.floor((parseInt(minutes, 10) || 0) / 5) * 5);
  },

  clampDuration(value, fallback = 45) {
    const mins = parseInt(value, 10);
    if (!mins || mins < 1) return fallback;
    return Math.min(24 * 60, mins);
  },

  addMinutes(time, minutes) {
    const start = this.timeToMinutes(time);
    if (start == null) return '';
    return this.minutesToTime((start + (parseInt(minutes, 10) || 0)) % (24 * 60));
  },

  formatElapsed(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return `${this.pad(hours)}:${this.pad(mins)}:${this.pad(secs)}`;
  },

  formatDateLabel(dateStr) {
    const parts = String(dateStr || '').split('-');
    if (parts.length !== 3) return dateStr || '';
    return `${Number(parts[1])}月${Number(parts[2])}日`;
  },

  escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  },

  // ==================== 渲染 ====================

  /**
   * 渲染快速记录条
   * @param {Object} options heading/note/hint/variant
   */
  render(options = {}) {
    const heading = options.heading || '现在，记一段';
    const note = options.note || '约 10 秒';
    const variant = options.variant || '';
    const isKaoyan = Settings.isKaoyanMode();
    const categories = Settings.getCategories();
    const currentCategory = Settings.getLastCategory();
    const currentDuration = Settings.getLastDuration();
    const today = getTodayString();

    const hint = options.hint || (
      isKaoyan
        ? '当前为考研模式：默认计入考研，可在“更多选项”里取消。'
        : '标题可留空，会按分类和时长自动命名。'
    );

    const durationChips = [25, 45, 60, 90].map(mins => `
      <button type="button" class="quick-chip${mins === currentDuration ? ' is-active' : ''}"
        data-quick-duration="${mins}" aria-pressed="${mins === currentDuration ? 'true' : 'false'}">
        ${mins}<small>分</small>
      </button>
    `).join('');

    const categoryOptions = categories.map(category => `
      <option value="${this.escapeHtml(category)}"${category === currentCategory ? ' selected' : ''}>${this.escapeHtml(category)}</option>
    `).join('');

    return `
      <section class="quick-capture-card${variant ? ` is-${variant}` : ''}" aria-labelledby="quick-capture-title">
        <div class="quick-capture-head">
          <div>
            <span class="section-kicker">QUICK CAPTURE</span>
            <h2 id="quick-capture-title">${this.escapeHtml(heading)}</h2>
          </div>
          <span class="quick-capture-note">${this.escapeHtml(note)}</span>
        </div>

        <form id="quick-capture-form" class="quick-capture-form" data-quick-capture novalidate>
          <input type="hidden" name="date" value="${today}">

          <div class="quick-time-row">
            <span class="quick-time-caption">时间</span>
            <label class="quick-time-field">
              <span>开始</span>
              <input type="time" name="start_time" class="quick-time-input" step="60" aria-label="开始时间">
            </label>
            <span class="quick-time-arrow" aria-hidden="true">→</span>
            <label class="quick-time-field">
              <span>结束</span>
              <input type="time" class="quick-time-input" data-quick-end step="60" aria-label="结束时间">
            </label>
            <button type="button" class="quick-now-button" data-quick-now>现在结束</button>
            <span class="quick-time-note">改任一端，另一端和时长自动联动</span>
          </div>

          <div class="quick-main-row">
            <div class="quick-duration-group">
              <span class="quick-field-label">专注时长</span>
              <div class="quick-duration-chips" role="group" aria-label="快捷时长">
                ${durationChips}
                <label class="quick-duration-custom">
                  <input type="number" name="duration" class="quick-duration-input" min="1" max="1440" step="1"
                    value="${currentDuration}" aria-label="自定义分钟数">
                  <span>分钟</span>
                </label>
              </div>
            </div>

            <label class="quick-subject-field">
              <span class="quick-field-label">学了什么 <em>可选</em></span>
              <input type="text" name="subject" class="input-field quick-subject-input"
                placeholder="例如：概率论第三章" autocomplete="off">
            </label>

            <button type="submit" class="btn btn-primary quick-submit">记下 ${formatDuration(currentDuration)}</button>
          </div>

          <div class="quick-meta-row">
            <label class="quick-category-field">
              <span class="quick-field-label">分类</span>
              <select name="category" class="input-field">${categoryOptions}</select>
            </label>
            <p class="quick-capture-hint">${this.escapeHtml(hint)}</p>
          </div>

          <details class="quick-more">
            <summary>更多选项 <span>备注 / 考研标记</span></summary>
            <div class="quick-more-body">
              <label class="quick-content-field">
                <span class="quick-field-label">详细内容</span>
                <textarea name="content" class="input-field" rows="2" placeholder="细节、资料页码、下一步……"></textarea>
              </label>
              <label class="quick-kaoyan-field">
                <input type="hidden" name="kaoyan" value="0">
                <input type="checkbox" name="kaoyan" value="1"${isKaoyan ? ' checked' : ''}>
                <span>计入考研</span>
                <small>${isKaoyan ? '当前为考研模式，默认已勾选' : '只在需要时勾选'}</small>
              </label>
            </div>
          </details>

          <p class="quick-prefill-note" hidden></p>
          <p class="quick-capture-error" role="alert" hidden></p>
        </form>
      </section>
    `;
  },

  // ==================== 快速记录条交互 ====================

  /** 给当前页面里的快速记录条绑定时间联动 */
  bindAll() {
    document.querySelectorAll('[data-quick-capture]').forEach(form => this.bind(form));
  },

  bind(form) {
    if (!form || form.dataset.qcBound === '1') return;

    const startInput = form.querySelector('[name="start_time"]');
    const endInput = form.querySelector('[data-quick-end]');
    const durationInput = form.querySelector('[name="duration"]');
    const dateInput = form.querySelector('[name="date"]');
    const chips = Array.from(form.querySelectorAll('[data-quick-duration]'));
    const nowButton = form.querySelector('[data-quick-now]');
    const submitButton = form.querySelector('.quick-submit');
    const prefillNote = form.querySelector('.quick-prefill-note');
    const errorEl = form.querySelector('.quick-capture-error');

    if (!startInput || !endInput || !durationInput) return;
    form.dataset.qcBound = '1';

    let anchor = 'end'; // 最近编辑的是开始还是结束；决定改时长时哪一端不动

    const readDuration = () => this.clampDuration(durationInput.value, 0);
    const startMinutes = () => this.timeToMinutes(startInput.value);
    const endMinutes = () => this.timeToMinutes(endInput.value);

    const showError = message => {
      if (!errorEl) return;
      errorEl.textContent = message;
      errorEl.hidden = false;
    };

    const clearError = () => {
      if (errorEl) {
        errorEl.hidden = true;
        errorEl.textContent = '';
      }
    };

    const updateChips = () => {
      const current = readDuration();
      chips.forEach(chip => {
        const active = Number(chip.dataset.quickDuration) === current;
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    };

    const updateSubmit = () => {
      if (!submitButton) return;
      const mins = readDuration();
      submitButton.textContent = mins ? `记下 ${formatDuration(mins)}` : '记下';
    };

    const wrapMinutes = value => {
      const numeric = parseInt(value, 10) || 0;
      return ((numeric % (24 * 60)) + 24 * 60) % (24 * 60);
    };

    const writeTimes = (start, end, mins) => {
      startInput.value = this.minutesToTime(wrapMinutes(start));
      endInput.value = this.minutesToTime(wrapMinutes(end));
      durationInput.value = mins;
      updateChips();
      updateSubmit();
      clearError();
    };

    /**
     * 按当前锚点设置时长：
     * - anchor=end：结束时间不动，开始时间往前推
     * - anchor=start：开始时间不动，结束时间往后推
     * 跨午夜时只把时钟回绕，时长仍按实际分钟数保留。
     */
    const applyDuration = (mins, anchorMode = anchor) => {
      const safe = this.clampDuration(mins, 0);
      if (!safe) return;
      let start = startMinutes();
      let end = endMinutes();
      if (start == null) start = 0;
      if (end == null) end = this.floor5(this.nowMinutes());

      if (anchorMode === 'start') {
        end = start + safe;
      } else {
        start = end - safe;
      }
      writeTimes(wrapMinutes(start), wrapMinutes(end), safe);
    };

    // 快捷时长按钮
    chips.forEach(chip => {
      chip.addEventListener('click', () => {
        anchor = 'end';
        applyDuration(Number(chip.dataset.quickDuration), 'end');
      });
    });

    // 开始时间变化：开始端固定，结束时间跟着走
    startInput.addEventListener('change', () => {
      anchor = 'start';
      const start = startMinutes();
      if (start == null) return;
      const mins = readDuration() || Settings.getLastDuration();
      writeTimes(start, wrapMinutes(start + mins), mins);
    });

    // 结束时间变化：结束端固定，用时长的钟面差值反推开始时间
    endInput.addEventListener('change', () => {
      anchor = 'end';
      const end = endMinutes();
      if (end == null) return;
      let start = startMinutes();
      if (start == null) start = wrapMinutes(end - (readDuration() || Settings.getLastDuration()));

      let mins = wrapMinutes(end - start);
      if (mins < 1) {
        mins = 1;
        start = wrapMinutes(end - 1);
      }
      writeTimes(start, end, mins);
    });

    // 自定义分钟数变化
    durationInput.addEventListener('input', () => {
      const mins = readDuration();
      updateChips();
      updateSubmit();
      if (!mins) return;

      let start = startMinutes();
      let end = endMinutes();
      if (start == null) start = 0;
      if (end == null) end = this.floor5(this.nowMinutes());

      if (anchor === 'start') {
        end = start + mins;
      } else {
        start = end - mins;
      }
      startInput.value = this.minutesToTime(wrapMinutes(start));
      endInput.value = this.minutesToTime(wrapMinutes(end));
      clearError();
    });

    // “现在结束”：以当前时间为结束，按当前时长倒推
    if (nowButton) {
      nowButton.addEventListener('click', () => {
        anchor = 'end';
        const end = this.floor5(this.nowMinutes());
        const mins = readDuration() || Settings.getLastDuration();
        writeTimes(wrapMinutes(end - mins), end, mins);
      });
    }

    form.addEventListener('input', () => {
      clearError();
      if (prefillNote && !prefillNote.hidden) prefillNote.hidden = true;
    });
    form.addEventListener('change', () => {
      if (prefillNote && !prefillNote.hidden) prefillNote.hidden = true;
    });

    // 初始化：优先使用计时器回填，否则使用“现在结束 + 上次时长”
    const pending = this.consumePrefill();
    if (pending && pending.source === 'timer') {
      if (dateInput && pending.date) dateInput.value = pending.date;
      const start = this.timeToMinutes(pending.start_time);
      const mins = this.clampDuration(pending.duration, Settings.getLastDuration());
      if (start != null) {
        anchor = 'start';
        const end = wrapMinutes(start + mins);
        writeTimes(start, end, mins);
        if (prefillNote) {
          const dayLabel = pending.date && pending.date !== getTodayString()
            ? `（${this.formatDateLabel(pending.date)}开始）`
            : '';
          const crossesMidnight = end < start ? '，跨午夜' : '';
          prefillNote.textContent = `已从计时器回填 ${startInput.value}–${endInput.value}${crossesMidnight}${dayLabel}，核对后保存。`;
          prefillNote.hidden = false;
        }
      } else {
        const end = this.floor5(this.nowMinutes());
        writeTimes(wrapMinutes(end - mins), end, mins);
      }
    } else {
      const end = this.floor5(this.nowMinutes());
      const mins = this.clampDuration(Settings.getLastDuration());
      writeTimes(wrapMinutes(end - mins), end, mins);
    }
  },

  /** 收集表单数据；标题为空时自动生成可读标题 */
  collect(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    const duration = this.clampDuration(data.duration, 0);
    const start = this.timeToMinutes(data.start_time);
    const endInput = form.querySelector('[data-quick-end]');
    const end = this.timeToMinutes(endInput ? endInput.value : '');

    if (!duration) {
      this.showFormError(form, '先选一个专注时长，或直接点“现在结束”。');
      return null;
    }

    let startTime = data.start_time || '';
    if (!startTime && end != null) {
      startTime = this.minutesToTime(Math.max(0, end - duration));
    }
    if (!startTime) {
      startTime = this.minutesToTime(Math.max(0, this.floor5(this.nowMinutes()) - duration));
    }

    const category = data.category || Settings.getLastCategory() || '其他';
    const subject = String(data.subject || '').trim() || `${category} · ${formatDuration(duration)}`;
    const checkbox = form.querySelector('input[type="checkbox"][name="kaoyan"]');

    return {
      date: data.date || getTodayString(),
      start_time: String(startTime).slice(0, 5),
      duration,
      category,
      subject,
      content: String(data.content || '').trim(),
      kaoyan: checkbox && checkbox.checked ? 1 : 0
    };
  },

  showFormError(form, message) {
    const errorEl = form.querySelector('.quick-capture-error');
    if (!errorEl) {
      if (window.UI && typeof UI.toast === 'function') UI.toast(message);
      return;
    }
    errorEl.textContent = message;
    errorEl.hidden = false;
  },

  /** 保存快速记录，并给出可撤销的反馈 */
  async save(form) {
    if (form.dataset.saving === '1') return;

    const payload = this.collect(form);
    if (!payload) return;

    const submitButton = form.querySelector('.quick-submit');
    const oldText = submitButton ? submitButton.textContent : '';
    form.dataset.saving = '1';
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = '保存中…';
    }

    try {
      const created = await Records.create(payload);
      Settings.rememberCapture({ duration: payload.duration, category: payload.category });
      await Router.navigate();

      const endLabel = this.addMinutes(payload.start_time, payload.duration);
      const datePrefix = payload.date && payload.date !== getTodayString()
        ? `${this.formatDateLabel(payload.date)} · `
        : '';
      const message = `已记 ${formatDuration(payload.duration)} · ${datePrefix}${payload.start_time}–${endLabel}`;

      if (window.UI && typeof UI.toast === 'function') {
        UI.toast(message, {
          action: '撤销',
          onAction: async () => {
            if (created && created.id) await Records.delete(created.id);
            await Router.navigate();
            UI.toast('已撤销这条记录');
          }
        });
      }
    } catch (error) {
      console.error('快速记录保存失败:', error);
      this.showFormError(form, error.message || '保存失败，请稍后再试。');
    } finally {
      form.dataset.saving = '0';
      if (submitButton && submitButton.isConnected) {
        submitButton.disabled = false;
        submitButton.textContent = oldText;
      }
    }
  },

  consumePrefill() {
    try {
      const raw = localStorage.getItem(this.PREFILL_KEY);
      if (!raw) return null;
      localStorage.removeItem(this.PREFILL_KEY);
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (error) {
      return null;
    }
  },

  // ==================== 顶栏专注计时器 ====================

  initTimer() {
    const button = document.getElementById('focus-timer');
    if (!button || button.dataset.bound === '1') return;
    button.dataset.bound = '1';
    button.addEventListener('click', () => {
      if (this.getTimerState()) this.stopTimer();
      else this.startTimer();
    });
    this.updateTimerUI();
  },

  getTimerState() {
    try {
      const raw = localStorage.getItem(this.TIMER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const startedAt = Number(parsed && parsed.startedAt);
      if (!startedAt || !Number.isFinite(startedAt)) {
        localStorage.removeItem(this.TIMER_KEY);
        return null;
      }
      return { startedAt };
    } catch (error) {
      return null;
    }
  },

  startTimer() {
    const startedAt = Date.now();
    try {
      localStorage.setItem(this.TIMER_KEY, JSON.stringify({ startedAt }));
    } catch (error) {
      console.warn('计时器状态无法写入本地存储:', error);
    }
    this.updateTimerUI();
    this.notify('专注计时已开始，结束后会自动带到记录页。');
  },

  stopTimer() {
    const state = this.getTimerState();
    if (!state) return;

    const startedAt = state.startedAt;
    const endAt = Date.now();
    const elapsedSeconds = Math.max(0, Math.floor((endAt - startedAt) / 1000));
    const duration = Math.min(24 * 60, Math.max(1, Math.floor(elapsedSeconds / 60)));
    const startDate = new Date(startedAt);
    const startTime = `${this.pad(startDate.getHours())}:${this.pad(startDate.getMinutes())}`;
    // 跨午夜时以“停止当天”归档，保证停止后能在今天的记录页看到这段专注
    const date = formatLocalDate(new Date(endAt));

    const prefill = {
      source: 'timer',
      date,
      start_time: startTime,
      duration,
      end_time: this.addMinutes(startTime, duration),
      started_at: startedAt
    };

    try {
      localStorage.setItem(this.PREFILL_KEY, JSON.stringify(prefill));
      localStorage.removeItem(this.TIMER_KEY);
    } catch (error) {
      console.warn('计时结果无法写入本地存储:', error);
    }

    this.updateTimerUI();
    this.notify('计时已停止，核对回填内容后保存。');

    // 已在记录页时 hash 不会变化，需要主动重渲染一次
    if (typeof Router !== 'undefined') {
      if (window.location.hash === '#today') Router.navigate();
      else Router.go('today');
    }
  },

  updateTimerUI() {
    const button = document.getElementById('focus-timer');
    if (!button) return;

    const state = this.getTimerState();
    const elapsedEl = document.getElementById('focus-timer-elapsed');
    const strong = button.querySelector('.focus-timer-copy strong');
    const small = button.querySelector('.focus-timer-copy small');

    if (!state) {
      button.dataset.state = 'idle';
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', '开始专注计时');
      button.title = '开始专注计时';
      if (strong) strong.textContent = '开始专注';
      if (small) small.textContent = '计时';
      if (elapsedEl) {
        elapsedEl.hidden = true;
        elapsedEl.textContent = '00:00';
      }
      this.stopTicker();
      return;
    }

    const elapsed = this.formatElapsed(Date.now() - state.startedAt);
    button.dataset.state = 'running';
    button.setAttribute('aria-pressed', 'true');
    button.setAttribute('aria-label', `停止专注计时，已专注 ${elapsed}`);
    button.title = `点击停止 · 已专注 ${elapsed}`;
    if (strong) strong.textContent = '停止专注';
    if (small) small.textContent = '计时中';
    if (elapsedEl) {
      elapsedEl.hidden = false;
      elapsedEl.textContent = elapsed;
    }
    this.startTicker();
  },

  startTicker() {
    if (this.timerTick) return;
    this.timerTick = setInterval(() => this.updateTimerUI(), 1000);
  },

  stopTicker() {
    if (!this.timerTick) return;
    clearInterval(this.timerTick);
    this.timerTick = null;
  },

  notify(message, options) {
    if (window.UI && typeof UI.toast === 'function') {
      UI.toast(message, options);
    }
  }
};

// 暴露给 app.js / ui.js 的初始化钩子
window.QuickCapture = QuickCapture;
