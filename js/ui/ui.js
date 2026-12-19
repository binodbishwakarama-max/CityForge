// DOM controller for the HUD: top bar, tool palette, pulse panel, dock, toasts, modals.
import { LINE_COLORS, TILE } from '../core/constants.js';
import { formatTime, weekday, formatMoney, formatSigned, clamp } from '../core/util.js';
import { getStation } from '../core/grid.js';
import { lineCost } from '../core/transit.js';
import { listSlots, loadAutosave } from '../core/save.js';
import { skyAt } from '../render/sky.js';
import {
  toolbarHTML, panelSkeleton, inspectorHTML, lineItemHTML, hintFor, lineDraftInfo,
} from './panels.js';
import { welcomeHTML, newCityHTML, saveHTML, loadHTML, helpHTML, esc } from './modals.js';

function setText(el, text) {
  const t = String(text);
  if (el._txt === t) return;
  el._txt = t;
  el.textContent = t;
}
function setWidth(el, pct) {
  const v = `${clamp(pct, 0, 100).toFixed(1)}%`;
  if (el._w === v) return;
  el._w = v;
  el.style.width = v;
}
function setLeft(el, pct) {
  const v = `${clamp(pct, 0, 100).toFixed(1)}%`;
  if (el._l === v) return;
  el._l = v;
  el.style.left = v;
}
function setClass(el, name, on) {
  if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on);
}
function setHTML(el, html) {
  if (el._html === html) return;
  el._html = html;
  el.innerHTML = html;
}
function rgb(c) {
  return `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
}

const PANEL_IDS = [
  'pulseMeta', 'popBig', 'popCap', 'popBar', 'jobsBig', 'jobsCap', 'jobsBar', 'vMood', 'happyBig', 'happyBar',
  'moodPin', 'demRes', 'demResV', 'demCom', 'demComV', 'demInd', 'demIndV', 'covParks', 'covTransit', 'covSmog',
  'tripsLine', 'budgetMeta', 'moneyBig', 'netPill', 'flowIncomeBar', 'flowExpenseBar', 'flowIncome', 'flowExpense',
  'flowNote', 'taxSlider', 'taxVal', 'unlimitedRow', 'unlimitedSwitch', 'transitMeta', 'lineList', 'newLineLink',
  'inspMeta', 'inspBody',
];

export class UI {
  constructor(app) {
    this.app = app;
    this.modalOpen = false;
    this.modalKind = null;
    this._hudAt = 0;
    this._stateRef = null;
    this._activeTool = null;
    this._lineSig = '';
    this._inspSig = '';
    this._hintSig = '';
    this._lineBarSig = '';
    this._rewindSig = '';
    this._speedSig = '';
    this._nameTouched = false;

    const $ = (id) => document.getElementById(id);
    this.el = {
      toolbar: $('toolbar'), cityName: $('cityName'), modeChip: $('modeChip'), topbar: $('topbar'),
      rewindBtn: $('rewindBtn'), clockTime: $('clockTime'), clockDay: $('clockDay'), phaseName: $('phaseName'),
      phaseOrb: $('phaseOrb'), speedBtns: Array.from(document.querySelectorAll('.speed-btn')),
      statMoney: $('statMoney'), moneyVal: $('moneyVal'), statPop: $('statPop'), popVal: $('popVal'),
      statHappy: $('statHappy'), happyVal: $('happyVal'),
      btnNew: $('btnNew'), btnSave: $('btnSave'), btnLoad: $('btnLoad'), btnHelp: $('btnHelp'), btnPanel: $('btnPanel'),
      zoomIn: $('zoomIn'), zoomOut: $('zoomOut'), zoomReset: $('zoomReset'),
      sidePanel: $('sidePanel'), panelScroll: $('panelScroll'),
      rewindBanner: $('rewindBanner'), rewindTitle: $('rewindTitle'), rewindSub: $('rewindSub'),
      rewindResume: $('rewindResume'), rewindPresent: $('rewindPresent'),
      lineBar: $('lineBar'), lineDot: $('lineDot'), lineStops: $('lineStops'), lineCost: $('lineCost'),
      lineFinish: $('lineFinish'), lineCancel: $('lineCancel'),
      hintPill: $('hintPill'), hintKey: $('hintKey'), hintText: $('hintText'),
      toasts: $('toasts'),
      modalBackdrop: $('modalBackdrop'), modalBody: $('modalBody'), modalClose: $('modalClose'),
      importFile: $('importFile'), loadingVeil: $('loadingVeil'),
    };

    // Build dynamic regions.
    this.el.toolbar.innerHTML = toolbarHTML();
    this.el.panelScroll.innerHTML = panelSkeleton();
    this.p = {};
    for (const id of PANEL_IDS) this.p[id] = $(id);
    this.toolBtns = new Map();
    for (const btn of this.el.toolbar.querySelectorAll('.tool-btn')) {
      this.toolBtns.set(btn.dataset.tool, btn);
      btn.addEventListener('click', () => this.app.selectTool(btn.dataset.tool));
    }

    this.bind();
    this.el.importFile.addEventListener('change', () => this.onImportFile());
  }

  bind() {
    const el = this.el;
    const app = this.app;

    // Top bar
    for (const btn of el.speedBtns) {
      btn.addEventListener('click', () => {
        const sp = Number(btn.dataset.speed);
        if (sp === 0) app.togglePause();
        else app.setSpeed(sp);
      });
    }
    el.rewindBtn.addEventListener('click', () => app.rewind());
    el.rewindResume.addEventListener('click', () => app.resumeRewind());
    el.rewindPresent.addEventListener('click', () => app.returnToPresent());
    el.btnNew.addEventListener('click', () => this.showModal('new'));
    el.btnSave.addEventListener('click', () => this.showModal('save'));
    el.btnLoad.addEventListener('click', () => this.showModal('load'));
    el.btnHelp.addEventListener('click', () => this.showModal('help'));
    el.btnPanel.addEventListener('click', () => {
      const open = document.body.classList.toggle('panel-open');
      el.btnPanel.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    const name = el.cityName;
    name.addEventListener('input', () => {
      this._nameTouched = true;
      app.setCityName(name.value);
    });
    name.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); name.blur(); }
      else if (e.key === 'Escape') {
        const state = app.getState();
        name.value = state?.name || '';
        this._nameTouched = false;
        name.blur();
      }
      e.stopPropagation();
    });
    name.addEventListener('blur', () => {
      this._nameTouched = false;
      const state = app.getState();
      if (state && !name.value.trim()) name.value = state.name;
    });
    name.addEventListener('focus', () => name.select());

    // Zoom
    el.zoomIn.addEventListener('click', () => app.zoomBy(1.22));
    el.zoomOut.addEventListener('click', () => app.zoomBy(1 / 1.22));
    el.zoomReset.addEventListener('click', () => app.resetView());

    // Budget controls
    const tax = this.p.taxSlider;
    tax.addEventListener('input', () => {
      const v = Number(tax.value);
      setText(this.p.taxVal, `${v}%`);
      tax.style.setProperty('--fill', `${((v - 5) / 10) * 100}%`);
      app.setTax(v);
    });
    tax.addEventListener('pointerdown', () => { this._taxDown = true; });
    window.addEventListener('pointerup', () => { this._taxDown = false; });

    const row = this.p.unlimitedRow;
    const toggleUnlimited = () => {
      const state = app.getState();
      if (state) app.setUnlimited(!state.unlimited);
    };
    row.addEventListener('click', toggleUnlimited);
    row.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); toggleUnlimited(); }
    });

    // Transit list
    const lineList = this.p.lineList;
    lineList.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-remove-line]');
      if (rm) { e.stopPropagation(); app.removeLineById(rm.dataset.removeLine); return; }
      const item = e.target.closest('.line-item');
      if (item) app.select({ type: 'line', id: item.dataset.lineId });
    });
    lineList.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const item = e.target.closest('.line-item');
      if (!item || e.target.closest('[data-remove-line]')) return;
      e.preventDefault();
      app.select({ type: 'line', id: item.dataset.lineId });
    });
    this.p.newLineLink.addEventListener('click', () => app.startLineTool());

    // Inspector
    this.p.inspBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-insp-action="remove-line"]');
      if (btn) app.removeLineById(btn.dataset.lineId);
    });

    // Line draft bar
    el.lineFinish.addEventListener('click', () => app.finishLine());
    el.lineCancel.addEventListener('click', () => app.cancelLine());
    el.lineStops.addEventListener('click', (e) => {
      const x = e.target.closest('[data-remove-stop]');
      if (x) app.removeDraftStop(Number(x.dataset.removeStop));
    });

    // Modal
    el.modalClose.addEventListener('click', () => this.closeModal());
    el.modalBackdrop.addEventListener('pointerdown', (e) => {
      if (e.target === el.modalBackdrop) this.closeModal();
    });
    el.modalBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      this.onModalAction(btn.dataset.action, btn);
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modalOpen) {
        e.preventDefault();
        e.stopPropagation();
        this.closeModal();
      }
    }, true);
  }

  // ------------------------------ Modals ------------------------------

  modalContext() {
    const state = this.app.getState();
    let autosave = null;
    try {
      const auto = loadAutosave();
      autosave = auto?.meta || null;
    } catch {
      autosave = null;
    }
    return { autosave, slots: listSlots(), cityName: state?.name || 'your city', hasAuto: !!autosave };
  }

  showModal(kind) {
    this.modalKind = kind;
    this.modalOpen = true;
    this.renderModal();
    this.el.modalBackdrop.hidden = false;
    const card = this.el.modalBody.closest('.modal-card');
    if (card) card.scrollTop = 0;
    requestAnimationFrame(() => {
      const t = this.el.modalBody.querySelector('.btn.primary, .m-card');
      if (t) t.focus({ preventScroll: true });
    });
  }

  renderModal() {
    if (!this.modalKind) return;
    const ctx = this.modalContext();
    let html = '';
    if (this.modalKind === 'welcome') html = welcomeHTML(ctx);
    else if (this.modalKind === 'new') html = newCityHTML(ctx);
    else if (this.modalKind === 'save') html = saveHTML(ctx);
    else if (this.modalKind === 'load') html = loadHTML(ctx);
    else if (this.modalKind === 'help') html = helpHTML();
    const card = this.el.modalBody.closest('.modal-card');
    if (card && this._renderedKind !== this.modalKind) card.scrollTop = 0;
    this._renderedKind = this.modalKind;
    this.el.modalBody.innerHTML = html;
  }

  closeModal() {
    if (!this.modalOpen) return;
    this.modalOpen = false;
    this.modalKind = null;
    this.el.modalBackdrop.hidden = true;
    this.el.modalBody.innerHTML = '';
    this.app.onModalClosed?.();
  }

  onModalAction(action, btn) {
    const app = this.app;
    if (action === 'close') { this.closeModal(); return; }
    if (action === 'open-help') { this.modalKind = 'help'; this.renderModal(); return; }
    if (action === 'new-city') { this.showModal('new'); return; }
    if (action === 'continue-autosave') {
      this.closeModal();
      this.toast('Your autosaved city is right where you left it.', 'success');
      return;
    }
    if (action === 'start') {
      const mode = btn.dataset.mode === 'free' ? 'free' : 'starter';
      const res = app.startCity(mode);
      if (res?.ok !== false) this.closeModal();
      return;
    }
    if (action === 'save-slot') {
      const i = Number(btn.dataset.slot);
      const res = app.saveToSlot(i);
      if (res?.ok) this.toast(`Saved to slot ${i + 1}.`, 'success');
      else this.toast(res?.reason || 'Could not save to that slot.', 'warn');
      this.renderModal();
      return;
    }
    if (action === 'load-slot') {
      const i = Number(btn.dataset.slot);
      const res = app.loadFromSlot(i);
      if (res?.ok) {
        this.closeModal();
        this.toast(`Loaded ${res.name || 'your city'} from slot ${i + 1}.`, 'success');
      } else {
        this.toast(res?.reason || 'Could not load that slot.', 'warn');
      }
      return;
    }
    if (action === 'delete-slot') {
      const i = Number(btn.dataset.slot);
      app.deleteSlot(i);
      this.toast(`Cleared slot ${i + 1}.`, 'info');
      this.renderModal();
      return;
    }
    if (action === 'load-autosave') {
      const res = app.loadAutosaveCity();
      if (res?.ok) {
        this.closeModal();
        this.toast(`Restored the autosave — ${res.name || 'your city'}.`, 'success');
      } else {
        this.toast(res?.reason || 'No autosave available.', 'warn');
      }
      return;
    }
    if (action === 'export') {
      app.exportCity();
      this.toast('City file downloaded as JSON.', 'success');
      return;
    }
    if (action === 'import') {
      this.el.importFile.value = '';
      this.el.importFile.click();
    }
  }

  async onImportFile() {
    const file = this.el.importFile.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = this.app.importCityText(text);
      if (res?.ok) {
        this.closeModal();
        this.toast(`Imported ${res.name || 'city'}.`, 'success');
      } else {
        this.toast(res?.reason || 'That file is not a CityForge save.', 'warn');
      }
    } catch {
      this.toast('Could not read that file.', 'warn');
    }
  }

  // ------------------------------ Toasts ------------------------------

  toast(text, tone = 'info') {
    const wrap = this.el.toasts;
    const msg = String(text || '').trim();
    if (!msg) return;
    for (const c of wrap.children) if (c.dataset.text === msg) return;
    const t = document.createElement('div');
    t.className = `toast ${tone}`;
    t.dataset.text = msg;
    const mark = tone === 'success' ? '✓' : tone === 'warn' ? '!' : 'i';
    t.innerHTML = `<span class="t-ico">${mark}</span><span>${esc(msg)}</span>`;
    wrap.appendChild(t);
    while (wrap.children.length > 4) wrap.removeChild(wrap.firstElementChild);
    const life = tone === 'warn' ? 6200 : 4600;
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 330);
    }, life);
  }

  hideLoading() {
    const veil = this.el.loadingVeil;
    if (!veil || veil.classList.contains('done')) return;
    veil.classList.add('done');
    setTimeout(() => veil.remove(), 650);
  }

  // ------------------------------- Update -------------------------------

  updateClock(state, sky) {
    const el = this.el;
    setText(el.clockTime, formatTime(state.clock.minutes));
    setText(el.clockDay, `Day ${state.clock.day} · ${weekday(state.clock.day)}`);
    setText(el.phaseName, sky.phase);

    const m = ((state.clock.minutes % 1440) + 1440) % 1440;
    let p;
    let night = false;
    let x, y;
    if (m >= 330 && m <= 1170) {
      p = (m - 330) / 840;
      x = 14 + 72 * p;
      y = 68 - 50 * Math.sin(Math.PI * p);
    } else {
      night = true;
      p = m > 1170 ? (m - 1170) / 600 : (m + 270) / 600;
      x = 16 + 68 * p;
      y = 62 - 42 * Math.sin(Math.PI * clamp(p, 0, 1));
    }
    const st = el.phaseOrb.style;
    st.setProperty('--orb-a', rgb(sky.top));
    st.setProperty('--orb-b', rgb(sky.bot));
    st.setProperty('--orb-x', `${x.toFixed(1)}%`);
    st.setProperty('--orb-y', `${y.toFixed(1)}%`);
    st.setProperty('--orb-size', night ? '8px' : '10px');
    if (night) {
      st.setProperty('--orb-sun', '#f3ecdb');
      st.setProperty('--orb-halo', 'rgba(198,218,255,0.5)');
      st.setProperty('--orb-low', 'rgba(120,140,200,0.35)');
    } else {
      const low = clamp(1 - Math.sin(Math.PI * p), 0, 1);
      st.setProperty('--orb-sun', low > 0.55 ? '#ffd58a' : '#fff6d8');
      st.setProperty('--orb-halo', low > 0.55 ? 'rgba(255,170,90,0.7)' : 'rgba(255,224,150,0.65)');
      st.setProperty('--orb-low', 'rgba(255,190,120,0.65)');
    }
  }

  update(state, view, force = false) {
    const el = this.el;
    const P = this.p;
    const flags = this.app.flags;

    if (state !== this._stateRef) {
      this._stateRef = state;
      this._hudAt = 0;
      this._lineSig = '';
      this._inspSig = '';
      this._lineBarSig = '';
      this._hintSig = '';
      this._rewindSig = '';
      if (state) {
        const nameEl = el.cityName;
        if (document.activeElement !== nameEl) nameEl.value = state.name;
        const free = state.mode === 'free';
        setText(el.modeChip, free ? 'Free build' : 'Starter');
        setClass(el.modeChip, 'free', free);
      }
      this._lastSig = null;
      force = true;
    }
    if (!state) return;

    // Toolbar active state
    const tool = view.tool;
    if (tool !== this._activeTool) {
      this._activeTool = tool;
      for (const [id, btn] of this.toolBtns) {
        const on = id === tool;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    const draftInfo = lineDraftInfo(state, view.lineDraft);
    const lineBtn = this.toolBtns.get('line');
    if (lineBtn && !lineBtn._isLine) { lineBtn._isLine = true; lineBtn.classList.add('line-tool'); }
    if (lineBtn && lineBtn._col !== draftInfo.color) {
      lineBtn._col = draftInfo.color;
      lineBtn.style.setProperty('--line-col', draftInfo.color);
    }

    // Speed / pause UI
    const speedSig = `${flags.paused ? 1 : 0}:${flags.speed}`;
    if (speedSig !== this._speedSig) {
      this._speedSig = speedSig;
      document.body.classList.toggle('is-paused', !!flags.paused);
      for (const btn of el.speedBtns) {
        const sp = Number(btn.dataset.speed);
        const on = sp === 0 ? !!flags.paused : (!flags.paused && flags.speed === sp);
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    const canRewind = flags.snapCount > 0;
    if (el.rewindBtn.disabled === canRewind) el.rewindBtn.disabled = !canRewind;

    // Hint pill
    const hint = hintFor(state, view);
    const hintSig = `${hint.key}|${hint.text}|${hint.tone}`;
    if (hintSig !== this._hintSig) {
      this._hintSig = hintSig;
      setText(el.hintKey, hint.key);
      setText(el.hintText, hint.text);
      el.hintPill.classList.toggle('warn', hint.tone === 'warn');
      el.hintPill.classList.toggle('ok', hint.tone === 'ok');
    }

    // Line draft bar
    if (tool === 'line') {
      if (el.lineBar.hidden) el.lineBar.hidden = false;
      const stops = draftInfo.ids.map((id) => getStation(state, id)).filter(Boolean);
      const sig = `${draftInfo.color}|${draftInfo.colorName}|${stops.map((s) => s.num).join(',')}|${stops.length}`;
      if (sig !== this._lineBarSig) {
        this._lineBarSig = sig;
        el.lineDot.style.background = draftInfo.color;
        el.lineStops.innerHTML = stops.length
          ? stops.map((s, i) => `<span class="stop-chip" title="Stop ${i + 1}"><b>S${s.num}</b><i data-remove-stop="${i}" title="Remove this stop" role="button" aria-label="Remove stop ${i + 1}">×</i></span>`).join('')
          : '<span class="empty-note">Click stations to add stops</span>';
        setText(el.lineCost, stops.length >= 2 ? `${draftInfo.colorName} Line · ${formatMoney(lineCost(stops.length))}` : 'Pick 2+ stations');
        el.lineFinish.disabled = stops.length < 2;
        el.lineCancel.textContent = 'Cancel';
      }
    } else if (!el.lineBar.hidden) {
      el.lineBar.hidden = true;
      this._lineBarSig = '';
    }

    // Rewind banner
    const rwSig = `${flags.rewound ? 1 : 0}:${flags.paused ? 1 : 0}:${flags.canReturn ? 1 : 0}:${state.clock.day}:${Math.floor(state.clock.minutes)}`;
    if (rwSig !== this._rewindSig) {
      this._rewindSig = rwSig;
      if (flags.rewound) {
        el.rewindBanner.hidden = false;
        setText(el.rewindTitle, `Rewound to Day ${state.clock.day} · ${formatTime(state.clock.minutes)}`);
        setText(el.rewindSub, flags.paused
          ? 'Paused in the past. Resume the clock, or return to the present.'
          : 'Running on the new timeline. Return to the present any time before you edit.');
        el.rewindResume.hidden = !flags.paused;
        el.rewindPresent.disabled = !flags.canReturn;
        el.rewindPresent.title = flags.canReturn ? 'Jump back to the newest state' : 'Editing the past retired the old timeline';
      } else {
        el.rewindBanner.hidden = true;
      }
    }

    // Throttle the heavier readouts.
    const now = performance.now();
    if (!force && now - this._hudAt < 90) return;
    this._hudAt = now;

    const stats = state.stats || {};
    const sky = skyAt(state.clock.minutes);
    this.updateClock(state, sky);

    // Top-bar vitals
    const money = Math.round(state.money || 0);
    setText(el.moneyVal, formatMoney(money, Math.abs(money) >= 100000));
    setClass(el.statMoney, 'neg', money < 0);
    const pop = Math.round(stats.population || 0);
    setText(el.popVal, pop.toLocaleString('en-US'));
    const happy = Math.round(stats.happiness || 0);
    setText(el.happyVal, `${happy}%`);
    setClass(el.statHappy, 'good', happy >= 76);
    setClass(el.statHappy, 'warn', happy < 50);

    // Pulse section
    const cap = Math.round(stats.capacity || 0);
    setText(P.popBig, pop.toLocaleString('en-US'));
    setText(P.popCap, `/ ${cap.toLocaleString('en-US')}`);
    setWidth(P.popBar, cap > 0 ? (pop / cap) * 100 : 0);
    const jobs = Math.round(stats.jobs || 0);
    const filled = Math.round(stats.jobsFilled || 0);
    setText(P.jobsBig, filled.toLocaleString('en-US'));
    setText(P.jobsCap, `/ ${jobs.toLocaleString('en-US')}`);
    setWidth(P.jobsBar, jobs > 0 ? (filled / jobs) * 100 : 0);
    setText(P.happyBig, String(happy));
    setWidth(P.happyBar, happy);
    setLeft(P.moodPin, happy);
    setClass(P.vMood, 'good', happy >= 76);
    setClass(P.vMood, 'bad', happy < 50);
    setText(P.pulseMeta, `${sky.phase} · Day ${state.clock.day}`);

    const d = stats.demand || {};
    const dr = Math.round(clamp(d.res || 0, 0, 1) * 100);
    const dc = Math.round(clamp(d.com || 0, 0, 1) * 100);
    const di = Math.round(clamp(d.ind || 0, 0, 1) * 100);
    setWidth(P.demRes, dr); setText(P.demResV, `${dr}%`);
    setWidth(P.demCom, dc); setText(P.demComV, `${dc}%`);
    setWidth(P.demInd, di); setText(P.demIndV, `${di}%`);

    const cov = stats.coverage || {};
    setText(P.covParks, `${Math.round(clamp(cov.parks || 0, 0, 1) * 100)}%`);
    setText(P.covTransit, `${Math.round(clamp(cov.transit || 0, 0, 1) * 100)}%`);
    setText(P.covSmog, `${Math.round(clamp(cov.pollution || 0, 0, 1) * 100)}%`);

    const tr = stats.tripsToday || {};
    const tripsTotal = (tr.car || 0) + (tr.transit || 0) + (tr.failed || 0);
    setHTML(P.tripsLine, tripsTotal > 0
      ? `Today so far · <b>${tr.car || 0}</b> car trips · <b>${tr.transit || 0}</b> transit rides · <b>${tr.failed || 0}</b> missed`
      : 'A quiet day so far — trips pick up with the morning rush.');

    // Budget section
    setText(P.moneyBig, formatMoney(money));
    const last = state.budget?.last || null;
    let netText = 'First close at midnight';
    let netCls = 'flat';
    if (state.unlimited) {
      netText = 'Sandbox · ledger ignored';
      netCls = 'flat';
    } else if (last) {
      netText = `${formatSigned(last.net)} / day`;
      netCls = last.net < 0 ? 'neg' : last.net === 0 ? 'flat' : '';
    }
    setText(P.netPill, netText);
    setClass(P.netPill, 'neg', netCls === 'neg');
    setClass(P.netPill, 'flat', netCls === 'flat');
    const inc = last ? Math.round(last.income) : 0;
    const exp = last ? Math.round(last.expenses) : 0;
    const mx = Math.max(inc, exp, 1);
    setWidth(P.flowIncomeBar, (inc / mx) * 100);
    setWidth(P.flowExpenseBar, (exp / mx) * 100);
    setText(P.flowIncome, formatMoney(inc));
    setText(P.flowExpense, formatMoney(exp));
    setHTML(P.flowNote, last
      ? `Day ${last.day} ledger · taxes ${formatMoney(Math.round(last.taxes))} + business ${formatMoney(Math.round(last.business))} · upkeep ${formatMoney(exp)}.`
      : 'No full day yet — the first ledger closes at midnight.');
    setText(P.budgetMeta, `${state.unlimited ? 'Sandbox' : `Tax ${state.taxRate}%`}`);
    const tax = P.taxSlider;
    if (!this._taxDown && Number(tax.value) !== state.taxRate) tax.value = String(state.taxRate);
    const fill = `${((clamp(state.taxRate, 5, 15) - 5) / 10) * 100}%`;
    if (tax._fill !== fill) { tax._fill = fill; tax.style.setProperty('--fill', fill); }
    if (!this._taxDown) setText(P.taxVal, `${state.taxRate}%`);
    const unlim = !!state.unlimited;
    if (P.unlimitedRow._unlim !== unlim) {
      P.unlimitedRow._unlim = unlim;
      P.unlimitedRow.setAttribute('aria-checked', unlim ? 'true' : 'false');
      P.unlimitedSwitch.classList.toggle('on', unlim);
    }

    // Transit list
    const selectedLine = view.selected?.type === 'line' ? view.selected.id : null;
    const lines = state.lines || [];
    const lsig = `${lines.map((l) => `${l.id}:${l.stations.length}:${Math.round(l.ridershipToday || 0)}:${l.train?.passengers?.length || 0}:${l.train?.state || ''}`).join('|')}#${selectedLine || ''}`;
    if (lsig !== this._lineSig) {
      this._lineSig = lsig;
      setHTML(P.lineList, lines.length
        ? lines.map((l) => lineItemHTML(l, selectedLine)).join('')
        : '<div class="empty-note">No monorail lines yet. Place two stations beside a road, pick the Line tool <kbd>9</kbd>, click the stations in order and press <kbd>Enter</kbd>.</div>');
      setText(P.transitMeta, `${lines.length} line${lines.length === 1 ? '' : 's'}`);
    }

    // Inspector
    const insp = inspectorHTML(state, view);
    const isig = `${insp.meta}|${insp.html}`;
    if (isig !== this._inspSig) {
      this._inspSig = isig;
      setText(P.inspMeta, insp.meta);
      P.inspBody.innerHTML = insp.html;
    }
  }
}

export { TILE, LINE_COLORS };
