// CityForge entry point: camera, input, simulation loop, rewind timeline, persistence.
import { TILE, TOOL_DEFS, SNAPSHOT_MINUTES, MAX_SNAPSHOTS } from './core/constants.js';
import {
  inBounds, tileRaw, tileType, stationAt, buildingAt, getStation, getLine, validatePlacement,
} from './core/grid.js';
import {
  placeTile, bulldozeTile, connectLine, removeLine, setUnlimited as setUnlimitedAction, setTaxRate,
} from './core/actions.js';
import { updateSim } from './core/sim.js';
import { createCity } from './core/citygen.js';
import {
  saveToSlot as writeSlot, loadSlot as readSlot, deleteSlot as clearSlot, saveAutosave,
  loadAutosave, exportState, importState,
} from './core/save.js';
import { clamp, formatMoney } from './core/util.js';
import { Renderer, ZOOM_MIN, ZOOM_MAX } from './render/renderer.js';
import { UI } from './ui/ui.js';

const canvas = document.getElementById('scene');
const topbarEl = document.getElementById('topbar');
const renderer = new Renderer(canvas);

// ------------------------------ Mutable app state ------------------------------
let state = null;
let snaps = [];            // anchors on the current timeline: { state, total }
let cursor = 0;            // index of the anchor we stand on; snaps.length = live beyond newest
let presentState = null;   // live state saved when first rewinding
let pausedBeforeRewind = false;
let lastBucket = 0;
let last = performance.now();
let animTime = 0;
let saveTimer = 0;
let firstFrame = false;
let drag = null;           // active paint drag { tool, tiles, keys, last }
let hoverPointer = null;   // last screen position over the canvas

const flags = { paused: false, speed: 1, rewound: false, canReturn: false, snapCount: 0 };
const seenEvents = new WeakSet();
const moveKeys = new Set();

const view = {
  cam: { x: 0, y: 505, zoom: 0.74 },
  inset: { top: 76, left: 70, right: 330, bottom: 0 },
  tool: 'inspect',
  selected: null,
  hover: null,
  hoverValid: true,
  hoverReason: '',
  dragTiles: [],
  dragLabel: '',
  lineDraft: [],
};

const ptr = { mode: null, id: null, downX: 0, downY: 0, lastX: 0, lastY: 0, dragged: false };

const totalMinute = (s) => ((s.clock.day - 1) * 1440) + s.clock.minutes;
const bucketOf = (s) => Math.floor(totalMinute(s) / SNAPSHOT_MINUTES);

function cloneState(s) {
  const c = structuredClone(s);
  c.events = [];
  return c;
}

function refreshTimelineFlags() {
  flags.snapCount = flags.rewound ? cursor : snaps.length;
}

function pushSnapshot(s) {
  snaps.push({ state: cloneState(s), total: totalMinute(s) });
  if (snaps.length > MAX_SNAPSHOTS) snaps.shift();
  cursor = snaps.length;
  refreshTimelineFlags();
}

function resetTimeline(s) {
  snaps = [];
  cursor = 0;
  presentState = null;
  pausedBeforeRewind = false;
  flags.rewound = false;
  flags.canReturn = false;
  lastBucket = bucketOf(s);
  saveTimer = 0;
  pushSnapshot(s);
}

// Called when the player moves or edits the past timeline: the old future is retired.
function retireFuture() {
  if (!flags.canReturn) return;
  snaps = snaps.slice(0, cursor + 1);
  cursor = snaps.length;
  presentState = null;
  flags.canReturn = false;
  if (flags.rewound && !flags.paused) flags.rewound = false;
  refreshTimelineFlags();
}

function onBucketChange() {
  if (flags.canReturn) retireFuture();
  lastBucket = bucketOf(state);
  pushSnapshot(state);
}

function resumeTimeline() {
  if (flags.rewound && !flags.canReturn) {
    flags.rewound = false;
    cursor = snaps.length;
  }
  last = performance.now();
  refreshTimelineFlags();
}

// ------------------------------ Toasts / events ------------------------------
function drainEvents() {
  if (!state?.events?.length) return;
  for (const ev of state.events) {
    if (seenEvents.has(ev)) continue;
    seenEvents.add(ev);
    const tone = ev.tone === 'success' ? 'success' : ev.tone === 'warn' ? 'warn' : 'info';
    ui.toast(ev.text, tone);
  }
}

// ------------------------------ Layout / camera ------------------------------
function measureLayout() {
  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.resize(W, H, dpr);
  const topRect = topbarEl.getBoundingClientRect();
  const toolbarEl = document.getElementById('toolbar');
  const panelEl = document.getElementById('sidePanel');
  const tb = toolbarEl ? toolbarEl.getBoundingClientRect() : null;
  const sp = panelEl ? panelEl.getBoundingClientRect() : null;
  const topOffset = Math.round(Math.max(58, topRect.bottom + 10));
  document.documentElement.style.setProperty('--top-offset', `${topOffset}px`);
  let left = 0, right = 0, bottom = 0;
  if (tb && tb.width > 0) {
    const horizontal = tb.width > tb.height * 1.5 && tb.top > H * 0.5;
    if (horizontal) bottom = Math.max(0, Math.round(H - tb.top + 6));
    else left = Math.round(Math.max(0, tb.right + 6));
  }
  if (sp && sp.width > 0 && sp.left < W - 30) right = Math.round(Math.max(0, W - sp.left + 6));
  view.inset = { left, right, top: topOffset, bottom };
}

function clampCam() {
  view.cam.zoom = clamp(view.cam.zoom, ZOOM_MIN, ZOOM_MAX);
  view.cam.x = clamp(view.cam.x, -900, 900);
  view.cam.y = clamp(view.cam.y, 60, 1060);
}

function fitZoom() {
  const inset = view.inset;
  const availW = Math.max(260, renderer.W - inset.left - inset.right - 36);
  const availH = Math.max(240, renderer.H - inset.top - inset.bottom - 80);
  return clamp(Math.min(availW / 2160, availH / 1180), ZOOM_MIN, ZOOM_MAX);
}

function resetView(initial = false) {
  const z = fitZoom();
  view.cam.zoom = clamp(initial ? Math.max(z * 1.36, 0.66) : z * 1.04, ZOOM_MIN, ZOOM_MAX);
  view.cam.x = 0;
  view.cam.y = 505;
  clampCam();
  refreshHover();
}

function zoomBy(factor) {
  view.cam.zoom = clamp(view.cam.zoom * factor, ZOOM_MIN, ZOOM_MAX);
  refreshHover();
}

function zoomAt(sx, sy, factor) {
  const before = renderer.screenToWorld(sx, sy, view);
  const nz = clamp(view.cam.zoom * factor, ZOOM_MIN, ZOOM_MAX);
  if (Math.abs(nz - view.cam.zoom) < 1e-4) return;
  view.cam.zoom = nz;
  const L = renderer.computeLayout(view);
  view.cam.x = before.x - (sx - L.offX) / nz;
  view.cam.y = before.y - (sy - L.offY) / nz;
  clampCam();
}

function applyKeyPan(dt) {
  if (!moveKeys.size) return;
  let dx = 0, dy = 0;
  if (moveKeys.has('a') || moveKeys.has('arrowleft')) dx -= 1;
  if (moveKeys.has('d') || moveKeys.has('arrowright')) dx += 1;
  if (moveKeys.has('w') || moveKeys.has('arrowup')) dy -= 1;
  if (moveKeys.has('s') || moveKeys.has('arrowdown')) dy += 1;
  if (dx === 0 && dy === 0) return;
  const v = 640 / view.cam.zoom;
  view.cam.x += dx * v * dt;
  view.cam.y += dy * v * dt;
  clampCam();
  if (hoverPointer) updateHover(hoverPointer.x, hoverPointer.y);
}

// ------------------------------ Hover ------------------------------
function setHoverOnTile(t) {
  if (!state || !t || !inBounds(t.x, t.y)) {
    view.hover = null; view.hoverValid = false; view.hoverReason = '';
    return;
  }
  view.hover = { x: t.x, y: t.y };
  const tool = view.tool;
  if (tool === 'inspect' || tool === 'line') {
    view.hoverValid = true; view.hoverReason = '';
    return;
  }
  if (tool === 'bulldoze') {
    const ok = tileRaw(state, t.x, t.y) !== TILE.GRASS;
    view.hoverValid = ok;
    view.hoverReason = ok ? '' : 'Nothing to clear here';
    return;
  }
  const chk = validatePlacement(state, tool, t.x, t.y);
  view.hoverValid = !!chk.ok;
  view.hoverReason = chk.ok ? '' : (chk.reason || 'Cannot build here');
}

function updateHover(sx, sy) {
  if (!state) return;
  const w = renderer.screenToWorld(sx, sy, view);
  setHoverOnTile(renderer.pickTile(w.x, w.y));
}

function refreshHover() {
  if (!state) return;
  if (hoverPointer) updateHover(hoverPointer.x, hoverPointer.y);
  else if (view.hover) setHoverOnTile(view.hover);
}

function setBodyTool() {
  const inspect = view.tool === 'inspect';
  document.body.classList.toggle('tool-inspect', inspect);
  document.body.classList.toggle('tool-build', !inspect);
}

function selectTool(id) {
  if (!TOOL_DEFS.some((d) => d.id === id)) return;
  if (view.tool === id) {
    if (id === 'line' && view.lineDraft.length) view.lineDraft = [];
    return;
  }
  if (view.tool === 'line') view.lineDraft = [];
  view.tool = id;
  view.dragTiles = [];
  view.dragLabel = '';
  drag = null;
  if (id !== 'inspect') view.selected = null;
  setBodyTool();
  refreshHover();
}

function cancelLine() {
  view.lineDraft = [];
  view.selected = null;
  if (view.tool === 'line') {
    view.tool = 'inspect';
    setBodyTool();
  }
  refreshHover();
}

// ------------------------------ Inspect / line picking ------------------------------
function tileAtScreen(sx, sy) {
  const w = renderer.screenToWorld(sx, sy, view);
  return renderer.pickTile(w.x, w.y);
}

function selectAt(sx, sy) {
  if (!state) return;
  // Pixel-accurate first so a tall roof wins when it visually covers the tile.
  const hit = renderer.hitTest(sx, sy, view);
  if (hit && hit.ref) {
    view.selected = hit.kind === 'building'
      ? { type: 'building', id: hit.ref.id }
      : { type: 'station', id: hit.ref.id };
    return;
  }
  // Otherwise the ground tile under the cursor decides.
  const t = tileAtScreen(sx, sy);
  if (!inBounds(t.x, t.y)) { view.selected = null; return; }
  const tt = tileType(state, t.x, t.y);
  if (tt === TILE.STATION) {
    const st = stationAt(state, t.x, t.y);
    if (st) { view.selected = { type: 'station', id: st.id }; return; }
  }
  if (tt === TILE.BUILDING) {
    const b = buildingAt(state, t.x, t.y);
    if (b) { view.selected = { type: 'building', id: b.id }; return; }
  }
  view.selected = { type: 'tile', x: t.x, y: t.y };
}

function clickLineAt(sx, sy) {
  if (!state) return;
  const t = tileAtScreen(sx, sy);
  let st = inBounds(t.x, t.y) ? stationAt(state, t.x, t.y) : null;
  if (!st) {
    const hit = renderer.hitTest(sx, sy, view);
    if (hit && hit.kind === 'station') st = hit.ref;
  }
  if (!st) return;
  const i = view.lineDraft.indexOf(st.id);
  if (i >= 0) { view.lineDraft.splice(i, 1); return; }
  if (!st.active) {
    ui.toast('That station has no road beside it, so trains cannot call there yet.', 'warn');
    return;
  }
  view.lineDraft.push(st.id);
}

// ------------------------------ Structural edits ------------------------------
function afterStructuralEdit() {
  if (!state) return;
  if (flags.rewound) retireFuture();
  renderer.markGroundDirty();
  refreshTimelineFlags();
}

function finishLine() {
  if (!state) return;
  const ids = view.lineDraft.slice();
  if (ids.length < 2) {
    ui.toast('Pick at least two stations to open a line.', 'warn');
    return;
  }
  const res = connectLine(state, ids);
  if (!res.ok) {
    ui.toast(res.reason || 'Could not open that line.', 'warn');
    return;
  }
  view.lineDraft = [];
  view.tool = 'inspect';
  view.selected = { type: 'line', id: res.line.id };
  view.dragTiles = [];
  view.dragLabel = '';
  drag = null;
  setBodyTool();
  afterStructuralEdit();
  refreshHover();
  drainEvents();
}

function removeDraftStop(i) {
  if (i >= 0 && i < view.lineDraft.length) view.lineDraft.splice(i, 1);
}

function removeLineById(id) {
  if (!state) return;
  const line = getLine(state, id);
  if (!line) return;
  const res = removeLine(state, id);
  if (!res.ok) return;
  if (view.selected?.type === 'line' && view.selected.id === id) view.selected = null;
  afterStructuralEdit();
  ui.toast(`${line.colorName} Line removed.`, 'info');
}

function placeSingle(tool, t) {
  if (!state || !inBounds(t.x, t.y)) return;
  const res = placeTile(state, tool, t.x, t.y);
  if (res.ok) {
    afterStructuralEdit();
    if (tool === 'station') {
      ui.toast(`Station S${res.station.num} placed — open the Line tool (9) to connect it.`, 'info');
    }
  } else {
    ui.toast(res.reason || 'Cannot build there.', 'warn');
  }
  drainEvents();
}

// ------------------------------ Paint drag ------------------------------
const PAINT_NAMES = {
  road: 'road tile', res: 'home', com: 'shop', ind: 'industry', park: 'park', tree: 'tree', bulldoze: 'clear',
};

function tileRun(a, b) {
  const out = [];
  const dx = b.x - a.x, dy = b.y - a.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0) return [{ x: b.x, y: b.y }];
  for (let i = 1; i <= steps; i++) {
    const x = Math.round(a.x + (dx * i) / steps);
    const y = Math.round(a.y + (dy * i) / steps);
    const prev = out[out.length - 1];
    if (!prev || prev.x !== x || prev.y !== y) out.push({ x, y });
  }
  return out;
}

function addPaintTile(t) {
  if (!drag || !state || !inBounds(t.x, t.y)) return;
  const key = `${t.x},${t.y}`;
  if (drag.keys.has(key)) return;
  drag.keys.add(key);
  let ok = false, cost = 0, reason = '';
  if (drag.tool === 'bulldoze') {
    ok = tileRaw(state, t.x, t.y) !== TILE.GRASS;
    if (!ok) reason = 'Nothing to clear here';
  } else {
    const chk = validatePlacement(state, drag.tool, t.x, t.y);
    ok = !!chk.ok;
    cost = chk.cost || 0;
    reason = ok ? '' : (chk.reason || 'Cannot build there.');
  }
  drag.tiles.push({ x: t.x, y: t.y, ok, cost, reason });
}

function updateDragLabel() {
  if (!drag) { view.dragLabel = ''; return; }
  const okTiles = drag.tiles.filter((t) => t.ok);
  const def = TOOL_DEFS.find((d) => d.id === drag.tool);
  const name = PAINT_NAMES[drag.tool] || 'tile';
  if (okTiles.length === 0) {
    view.dragLabel = drag.tiles.length ? 'Nothing placeable along this drag — release to cancel' : '';
    return;
  }
  const n = okTiles.length;
  const plural = n === 1 ? name : name === 'industry' ? 'industry' : `${name}s`;
  if (drag.tool === 'bulldoze') {
    view.dragLabel = `Release to clear ${n} ${n === 1 ? 'tile' : 'tiles'}`;
    return;
  }
  const cost = okTiles.reduce((s, t) => s + (t.cost || 0), 0);
  const price = state.unlimited ? 'sandbox' : cost > 0 ? formatMoney(cost) : 'free';
  // Show refund info for road segments that overlap existing roads
  const refundInfo = drag.tool === 'road' && !state.unlimited
    ? okTiles.some(t => t.reason && t.reason.includes('road')) ? ' (existing road refunded)' : ''
    : '';
  view.dragLabel = `Release to place ${n} ${plural} · ${price}${refundInfo}`;
  void def;
}

function addPaintSegment(from, to) {
  for (const t of tileRun(from, to)) addPaintTile(t);
  updateDragLabel();
  // Subtle visual nudge: briefly flash the hint pill tone
  const pill = document.getElementById('hintPill');
  if (pill) { const orig = pill.tone; pill.tone = pill.tone === 'ok' ? 'caution' : 'ok'; setTimeout(() => { pill.tone = orig; }, 180); }
}

function startPaint(tool, sx, sy) {
  drag = { tool, tiles: [], keys: new Set(), last: null };
  view.dragTiles = drag.tiles;
  view.dragLabel = '';
  ptr.mode = 'paint';
  const t = tileAtScreen(sx, sy);
  if (inBounds(t.x, t.y)) {
    addPaintTile(t);
    updateDragLabel();
    setHoverOnTile(t);
  }
  drag.last = t;
}

function commitPaint() {
  const ds = drag;
  drag = null;
  view.dragTiles = [];
  view.dragLabel = '';
  if (!state || !ds || ds.tiles.length === 0) { refreshHover(); return; }
  let changed = false;
  let firstError = '';
  let singleReason = '';
  let spent = 0;
  for (const t of ds.tiles) {
    if (!t.ok) { if (t.reason && !firstError) firstError = t.reason; continue; }
    if (ds.tool === 'bulldoze') {
      const res = bulldozeTile(state, t.x, t.y);
      if (res.ok) changed = true;
    } else {
      const res = placeTile(state, ds.tool, t.x, t.y);
      if (res.ok) { changed = true; spent += res.cost || 0; }
      else if (res.reason && !firstError) firstError = res.reason;
    }
  }
  if (ds.tiles.length === 1 && !changed && firstError) singleReason = firstError;
  if (changed) {
    afterStructuralEdit();
    if (ds.tool === 'station' && spent > 0) ui.toast(`Station placed for ${formatMoney(spent)}.`, 'info');
    else if (ds.tool === 'road') ui.toast(`${ds.tiles.length} road segment${ds.tiles.length > 1 ? 's' : ''} placed.`, 'success');
    else if (ds.tool === 'station') ui.toast(`Station S${res?.num || ''} placed — open the Line tool (9) to connect it.`, 'info');
    else ui.toast('Changes saved.', 'success');
  } else if (singleReason) {
    ui.toast(singleReason, 'warn');
  }
  refreshHover();
  drainEvents();
}

// ------------------------------ Pointer input ------------------------------
function onPointerDown(e) {
  if (!state || ui.modalOpen) return;
  if (e.button === 1 || e.button === 2) {
    e.preventDefault();
    ptr.mode = 'pan'; ptr.id = e.pointerId; ptr.dragged = true;
    ptr.lastX = e.clientX; ptr.lastY = e.clientY;
    document.body.classList.add('is-panning');
    return;
  }
  if (e.button !== 0 || ptr.mode) return;
  ptr.id = e.pointerId;
  ptr.downX = ptr.lastX = e.clientX;
  ptr.downY = ptr.lastY = e.clientY;
  ptr.dragged = false;
  hoverPointer = { x: e.clientX, y: e.clientY };
  const tool = view.tool;
  if (tool === 'inspect') {
    ptr.mode = 'inspect';
    updateHover(e.clientX, e.clientY);
    e.preventDefault();
    return;
  }
  if (tool === 'line') {
    ptr.mode = 'line';
    updateHover(e.clientX, e.clientY);
    e.preventDefault();
    return;
  }
  if (tool === 'station') {
    ptr.mode = 'station';
    updateHover(e.clientX, e.clientY);
    e.preventDefault();
    return;
  }
  startPaint(tool, e.clientX, e.clientY);
  e.preventDefault();
}

function onPointerMove(e) {
  if (!state) return;
  if (ptr.mode === 'pan' && e.pointerId === ptr.id) {
    const zoom = view.cam.zoom;
    view.cam.x -= (e.clientX - ptr.lastX) / zoom;
    view.cam.y -= (e.clientY - ptr.lastY) / zoom;
    ptr.lastX = e.clientX; ptr.lastY = e.clientY;
    clampCam();
    return;
  }
  if (ptr.mode && e.pointerId === ptr.id && !ptr.dragged) {
    const slop = ptr.mode === 'inspect' ? 6 : 9;
    if (Math.hypot(e.clientX - ptr.downX, e.clientY - ptr.downY) > slop) {
      ptr.dragged = true;
      if (ptr.mode === 'inspect') {
        ptr.mode = 'pan';
        ptr.lastX = e.clientX; ptr.lastY = e.clientY;
        document.body.classList.add('is-panning');
        view.hover = null;
        return;
      }
    }
  }
  const onCanvas = e.target === canvas;
  if (onCanvas) hoverPointer = { x: e.clientX, y: e.clientY };
  else if (!ptr.mode) hoverPointer = null;

  if (ptr.mode === 'paint' && drag) {
    if (!onCanvas) return;
    const t = tileAtScreen(e.clientX, e.clientY);
    const prev = drag.last;
    if (prev && (prev.x !== t.x || prev.y !== t.y)) addPaintSegment(prev, t);
    drag.last = t;
    if (inBounds(t.x, t.y)) setHoverOnTile(t);
    return;
  }
  if (ptr.mode === 'inspect' || ptr.mode === 'line' || ptr.mode === 'station') {
    if (onCanvas) updateHover(e.clientX, e.clientY);
    else { view.hover = null; view.hoverValid = false; view.hoverReason = ''; }
    return;
  }
  if (!ptr.mode) {
    if (onCanvas) updateHover(e.clientX, e.clientY);
    else if (view.hover) { view.hover = null; view.hoverValid = true; view.hoverReason = ''; }
  }
}

function onPointerUp(e) {
  if (!state || ptr.id !== e.pointerId) return;
  const mode = ptr.mode;
  const dragged = ptr.dragged;
  ptr.mode = null;
  ptr.id = null;
  if (mode === 'pan') {
    document.body.classList.remove('is-panning');
    if (hoverPointer) updateHover(hoverPointer.x, hoverPointer.y);
    return;
  }
  if (mode === 'inspect') {
    if (!dragged) { selectAt(e.clientX, e.clientY); if (hoverPointer) updateHover(hoverPointer.x, hoverPointer.y); }
    return;
  }
  if (mode === 'line') {
    if (!dragged) clickLineAt(e.clientX, e.clientY);
    if (hoverPointer) updateHover(hoverPointer.x, hoverPointer.y);
    return;
  }
  if (mode === 'station') {
    if (!dragged) placeSingle('station', tileAtScreen(e.clientX, e.clientY));
    if (hoverPointer) updateHover(hoverPointer.x, hoverPointer.y);
    return;
  }
  if (mode === 'paint') commitPaint();
}

function onPointerCancel(e) {
  if (ptr.id !== e.pointerId) return;
  if (ptr.mode === 'paint') {
    drag = null;
    view.dragTiles = [];
    view.dragLabel = '';
  }
  ptr.mode = null;
  ptr.id = null;
  document.body.classList.remove('is-panning');
}

canvas.addEventListener('pointerdown', onPointerDown);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', onPointerCancel);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => {
  if (!state || ui.modalOpen) return;
  e.preventDefault();
  const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  const factor = clamp(Math.exp(-delta * 0.0014), 0.78, 1.28);
  zoomAt(e.clientX, e.clientY, factor);
  if (e.target === canvas) {
    hoverPointer = { x: e.clientX, y: e.clientY };
    updateHover(e.clientX, e.clientY);
  }
}, { passive: false });

// ------------------------------ Keyboard ------------------------------
function isTypingTarget(t) {
  if (!t) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable === true;
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (isTypingTarget(e.target)) return;
  if (ui.modalOpen) return;
  const tag = e.target?.tagName;
  const key = e.key;
  const lower = key.toLowerCase();
  if ((key === ' ' || key === 'Enter') && tag === 'BUTTON') return;
  if (key === ' ' || key === 'Spacebar') { e.preventDefault(); togglePause(); return; }
  if (lower === 'r') { e.preventDefault(); enterRewind(); return; }
  if (key === 'Enter') {
    if (view.tool === 'line') { e.preventDefault(); finishLine(); }
    return;
  }
  if (key === 'Escape') {
    if (view.tool === 'line') { cancelLine(); return; }
    if (view.selected) { view.selected = null; return; }
    if (view.tool !== 'inspect') selectTool('inspect');
    return;
  }
  if (key === '+' || key === '=') { e.preventDefault(); zoomBy(1.2); return; }
  if (key === '-' || key === '_') { e.preventDefault(); zoomBy(1 / 1.2); return; }
  if (key === 'Home') { e.preventDefault(); resetView(false); return; }
  const def = TOOL_DEFS.find((d) => d.key === key);
  if (def) { e.preventDefault(); selectTool(def.id); return; }
  if (lower === 'w' || lower === 'a' || lower === 's' || lower === 'd' || lower.startsWith('arrow')) {
    e.preventDefault();
    moveKeys.add(lower);
  }
});
window.addEventListener('keyup', (e) => moveKeys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => {
  moveKeys.clear();
  if (ptr.mode === 'paint') {
    drag = null; view.dragTiles = []; view.dragLabel = '';
  }
  ptr.mode = null; ptr.id = null;
  document.body.classList.remove('is-panning');
});

// ------------------------------ Simulation controls ------------------------------
function togglePause() {
  flags.paused = !flags.paused;
  if (!flags.paused) resumeTimeline();
  last = performance.now();
}

function setSpeed(n) {
  if (![1, 2, 4].includes(n)) return;
  flags.speed = n;
  flags.paused = false;
  resumeTimeline();
}

function enterRewind() {
  if (!state) return;
  if (!flags.rewound) {
    if (snaps.length === 0) { ui.toast('No snapshot to rewind to yet.', 'info'); return; }
    presentState = cloneState(state);
    pausedBeforeRewind = flags.paused;
    flags.rewound = true;
    flags.canReturn = true;
    cursor = snaps.length;
  }
  if (cursor <= 0) {
    refreshTimelineFlags();
    ui.toast('Already at the earliest snapshot.', 'info');
    return;
  }
  cursor -= 1;
  state = cloneState(snaps[cursor].state);
  flags.paused = true;
  resetInteraction();
  renderer.setState(state);
  renderer.markGroundDirty();
  lastBucket = bucketOf(state);
  last = performance.now();
  refreshTimelineFlags();
}

function resumeRewind() {
  if (!flags.rewound) return;
  flags.paused = false;
  resumeTimeline();
}

function returnToPresent() {
  if (!flags.canReturn || !presentState) return;
  state = cloneState(presentState);
  presentState = null;
  flags.rewound = false;
  flags.canReturn = false;
  flags.paused = pausedBeforeRewind;
  cursor = snaps.length;
  resetInteraction();
  renderer.setState(state);
  renderer.markGroundDirty();
  lastBucket = bucketOf(state);
  last = performance.now();
  refreshTimelineFlags();
}

// ------------------------------ Persistence ------------------------------
function autosaveNow(force = false) {
  if (!state) return;
  if (!force && flags.rewound && flags.canReturn) return; // keep the present's autosave intact
  try {
    saveAutosave(state, { thumbnail: renderer.thumbnail() });
  } catch { /* storage may be unavailable */ }
}

function resetInteraction(clearLineTool = true) {
  ptr.mode = null; ptr.id = null;
  drag = null;
  view.dragTiles = [];
  view.dragLabel = '';
  view.hover = null;
  view.hoverValid = true;
  view.hoverReason = '';
  view.lineDraft = [];
  view.selected = null;
  hoverPointer = null;
  document.body.classList.remove('is-panning');
  if (clearLineTool && view.tool === 'line') {
    view.tool = 'inspect';
    setBodyTool();
  }
}

function adoptState(next, opts = {}) {
  state = next;
  resetInteraction();
  resetTimeline(state);
  flags.paused = false;
  renderer.setState(state);
  renderer.markGroundDirty();
  last = performance.now();
  if (!opts.initial) resetView(false);
  refreshHover();
}

function slugify(name) {
  return String(name || 'city').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'city';
}

// ------------------------------ App API for UI ------------------------------
const app = {
  flags,
  getState: () => state,

  selectTool,
  select(sel) {
    if (!state) return;
    if (view.tool !== 'inspect') selectTool('inspect');
    view.selected = sel || null;
  },
  togglePause,
  setSpeed,
  rewind: enterRewind,
  resumeRewind,
  returnToPresent,
  zoomBy,
  resetView: () => resetView(false),
  startLineTool: () => selectTool('line'),
  finishLine,
  cancelLine,
  removeDraftStop,
  removeLineById,

  setCityName(name) {
    if (!state) return;
    const clean = String(name || '').trim().slice(0, 26);
    if (clean) state.name = clean;
  },

  setTax(rate) {
    if (!state) return;
    const r = clamp(Math.round(Number(rate) || 9), 5, 15);
    if (r === state.taxRate) return;
    setTaxRate(state, r);
  },

  setUnlimited(on) {
    if (!state) return;
    const v = !!on;
    if (v === !!state.unlimited) return;
    setUnlimitedAction(state, v);
    afterStructuralEdit();
    ui.toast(v
      ? 'Sandbox funds on — build freely, the daily ledger is ignored.'
      : 'Sandbox funds off — costs and the daily budget apply again.', v ? 'success' : 'info');
  },

  startCity(mode) {
    if (state) autosaveNow(true);
    const next = createCity(mode === 'free' ? 'free' : 'starter');
    adoptState(next);
    ui.toast(next.mode === 'free'
      ? 'New Haven is yours — an empty plot with sandbox funds switched on.'
      : 'Welcome to Aurora Bay — the streets are already humming.', 'success');
    refreshHover();
    return { ok: true };
  },

  saveToSlot(i) {
    if (!state) return { ok: false, reason: 'No city to save.' };
    return writeSlot(i, state, { thumbnail: renderer.thumbnail() });
  },

  loadFromSlot(i) {
    const res = readSlot(i);
    if (!res.ok) return res;
    adoptState(res.state);
    return { ok: true, name: res.state.name };
  },

  deleteSlot(i) {
    clearSlot(i);
  },

  loadAutosaveCity() {
    const res = loadAutosave();
    if (!res || !res.ok) return { ok: false, reason: 'No autosave available.' };
    adoptState(res.state);
    return { ok: true, name: res.state.name };
  },

  exportCity() {
    if (!state) return;
    const blob = new Blob([exportState(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugify(state.name)}-day-${state.clock.day}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  },

  importCityText(text) {
    const res = importState(text);
    if (!res.ok) return res;
    adoptState(res.state);
    return { ok: true, name: res.state.name };
  },

  onModalClosed() {
    last = performance.now();
    if (hoverPointer) updateHover(hoverPointer.x, hoverPointer.y);
  },
};

const ui = new UI(app);

// ------------------------------ Resize / visibility ------------------------------
function onResize() {
  measureLayout();
  if (!state) return;
  clampCam();
  if (hoverPointer) updateHover(hoverPointer.x, hoverPointer.y);
}
window.addEventListener('resize', onResize);
if (typeof ResizeObserver !== 'undefined') {
  try {
    const ro = new ResizeObserver(() => onResize());
    ro.observe(topbarEl);
  } catch { /* ignore */ }
}
document.getElementById('btnPanel')?.addEventListener('click', () => {
  setTimeout(onResize, 60);
  setTimeout(onResize, 360);
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') autosaveNow();
  else last = performance.now();
});
window.addEventListener('pagehide', () => autosaveNow());

// ------------------------------ Frame loop ------------------------------
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (!Number.isFinite(dt) || dt < 0) dt = 0;
  if (dt > 0.25) dt = 0.25;
  animTime += dt;
  if (!state) return;

  applyKeyPan(dt);

  const frozen = flags.paused || ui.modalOpen;
  if (!frozen) {
    let simLeft = dt * flags.speed;
    let guard = 0;
    while (simLeft > 1e-4 && guard < 40) {
      const step = Math.min(simLeft, 0.05);
      updateSim(state, step, 1);
      simLeft -= step;
      guard += 1;
      if (bucketOf(state) !== lastBucket) break; // hit a snapshot boundary; re-anchor next
    }
    if (bucketOf(state) !== lastBucket) onBucketChange();
    drainEvents();
    refreshTimelineFlags();
    saveTimer += dt;
    if (saveTimer >= 20) {
      saveTimer = 0;
      autosaveNow();
    }
  }

  // Building pop-in animations run on wall time, even while paused.
  const decay = dt * 0.85;
  if (decay > 0) {
    for (const b of state.buildings) {
      if (b.buildAnim > 0) { b.buildAnim -= decay; if (b.buildAnim < 0) b.buildAnim = 0; }
    }
    for (const s of state.stations) {
      if (s.buildAnim > 0) { s.buildAnim -= decay; if (s.buildAnim < 0) s.buildAnim = 0; }
    }
  }

  ui.update(state, view);
  renderer.render(state, view, animTime);
  if (!firstFrame) {
    firstFrame = true;
    ui.hideLoading();
  }
}

// ------------------------------ Boot ------------------------------
function boot() {
  measureLayout();
  setBodyTool();
  let auto = null;
  try { auto = loadAutosave(); } catch { auto = null; }
  if (auto && auto.ok && auto.state) {
    resetView(true);
    adoptState(auto.state, { initial: true });
    ui.showModal('welcome');
  } else {
    resetView(true);
    adoptState(createCity('starter'), { initial: true });
    ui.toast('Welcome to Aurora Bay — pick a tool to shape the city, or open Help for the tour.', 'info');
  }
  requestAnimationFrame(frame);
}

// Read-only-ish debug handle (useful for console tinkering and automated checks).
window.__cityforge = {
  get state() { return state; },
  get view() { return view; },
  get flags() { return flags; },
  get cursor() { return cursor; },
  get snaps() { return snaps; },
  renderer,
};

boot();
