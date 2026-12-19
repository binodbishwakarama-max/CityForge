import { GRID_W, GRID_H, SAVE_PREFIX, SAVE_VERSION, TAX_BASE, STARTER_MONEY, LINE_COLORS, LINE_COLOR_NAMES } from './constants.js';
import { noteId, clamp } from './util.js';
import { refreshAccess, refreshStationAccess, refreshBuildingAccess, buildingCapacity } from './state.js';
import { recomputeStats } from './sim.js';
import { createTrain, refreshLineTracks } from './transit.js';

export const SLOT_COUNT = 3;
const keys = {
  slot: (i) => `${SAVE_PREFIX}slot.${i}`,
  auto: `${SAVE_PREFIX}autosave`,
};

function storage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* ignore */
  }
  return null;
}

export function makeMeta(state, opts = {}) {
  return {
    name: opts.name || state.name || 'Unnamed City',
    mode: state.mode,
    day: state.clock?.day || 1,
    minutes: state.clock?.minutes || 0,
    population: Math.round(state.stats?.population || 0),
    money: state.money,
    unlimited: !!state.unlimited,
    savedAt: new Date().toISOString(),
    label: opts.label || `${state.clock?.day || 1}d ${Math.round(state.stats?.population || 0)} pop`,
    thumbnail: opts.thumbnail || null,
  };
}

export function serializeState(state) {
  const copy = structuredClone(state);
  copy.events = [];
  if (Array.isArray(copy.roadLoad)) copy.roadLoad = new Array(GRID_W * GRID_H).fill(0);
  delete copy._roadCount;
  delete copy._parkCount;
  copy.version = SAVE_VERSION;
  return JSON.stringify(copy);
}

export function normalizeState(input) {
  const state = structuredClone(input);
  if (!state || !Array.isArray(state.tiles)) throw new Error('This save file is missing city tiles.');
  if (state.tiles.length !== GRID_W * GRID_H) throw new Error('This save was made for a different map size.');
  const hadDerived = Number.isFinite(state.stats?.happiness)
    && Number.isFinite(state.stats?.demand?.res)
    && Number.isFinite(state.stats?.targetHappiness);
  state.version = SAVE_VERSION;
  state.w = GRID_W;
  state.h = GRID_H;
  state.mode = state.mode === 'free' ? 'free' : 'starter';
  state.name = state.name || 'Unnamed City';
  state.seed = state.seed ?? 1;
  state.rngState = state.rngState ?? state.seed;
  state.clock = state.clock || { day: 1, minutes: 8 * 60 };
  state.clock.day = Math.max(1, Math.floor(state.clock.day || 1));
  state.clock.minutes = clamp(Number(state.clock.minutes) || 0, 0, 1439.999);
  state.money = Number.isFinite(state.money) ? state.money : STARTER_MONEY;
  state.taxRate = Number.isFinite(state.taxRate) ? clamp(state.taxRate, 5, 15) : TAX_BASE;
  state.unlimited = !!state.unlimited;
  state.buildings = Array.isArray(state.buildings) ? state.buildings : [];
  state.stations = Array.isArray(state.stations) ? state.stations : [];
  state.lines = Array.isArray(state.lines) ? state.lines : [];
  state.agents = state.agents || {};
  state.agents.cars = Array.isArray(state.agents.cars) ? state.agents.cars : [];
  state.agents.walkers = Array.isArray(state.agents.walkers) ? state.agents.walkers : [];
  state.roadLoad = new Array(GRID_W * GRID_H).fill(0);
  state.events = [];
  state.stats = state.stats || {};
  const defaults = {
    population: 0, capacity: 0, jobs: 0, jobsFilled: 0, workers: 0, employed: 0,
    unemployment: 0, laborShortage: 0, happiness: 72, congestion: 0,
    demand: { res: 0.3, com: 0.3, ind: 0.3 },
    coverage: { parks: 0, transit: 0, pollution: 0 },
    tripsToday: { car: 0, transit: 0, failed: 0 },
    lastTrips: { car: 0, transit: 0, failed: 0 },
    milestones: { pop: false, happy: false, budget: false },
    targetHappiness: 72, carsOnRoad: 0,
  };
  state.stats = { ...defaults, ...state.stats };
  state.stats.demand = { ...defaults.demand, ...(state.stats.demand || {}) };
  state.stats.coverage = { ...defaults.coverage, ...(state.stats.coverage || {}) };
  state.stats.tripsToday = { ...defaults.tripsToday, ...(state.stats.tripsToday || {}) };
  state.stats.lastTrips = { ...defaults.lastTrips, ...(state.stats.lastTrips || {}) };
  state.stats.milestones = { ...defaults.milestones, ...(state.stats.milestones || {}) };
  state.statsMinute = state.statsMinute || 0;
  if (!state.budget || typeof state.budget !== 'object') {
    state.budget = { history: [], today: { income: 0, expenses: 0 }, last: null, weekNet: 0 };
  }
  state.budget.history = Array.isArray(state.budget.history) ? state.budget.history : [];
  state.budget.today = state.budget.today || { income: 0, expenses: 0 };
  state.budget.weekNet = state.budget.weekNet || 0;
  state.built = state.built || { roads: 0, buildings: state.buildings.length, stations: state.stations.length, lines: state.lines.length };
  state.nextStationNum = state.nextStationNum || state.stations.length + 1;
  state.nextLineNum = state.nextLineNum || state.lines.length + 1;
  state.playSeconds = state.playSeconds || 0;

  // Repair buildings/stations and bump id counters.
  for (const b of state.buildings) {
    noteId(b.id);
    b.level = clamp(b.level || 1, 1, 3);
    b.occupancy = Math.max(0, Number(b.occupancy) || 0);
    b.jobsFilled = Math.max(0, Number(b.jobsFilled) || 0);
    b.buildAnim = Number(b.buildAnim) || 0;
    b.levelAge = Number(b.levelAge) || 0;
    b.seed = b.seed ?? 1;
    b.variant = b.variant ?? 0;
  }
  for (const s of state.stations) {
    noteId(s.id);
    s.waiting = Array.isArray(s.waiting) ? s.waiting : [];
    s.lineIds = Array.isArray(s.lineIds) ? s.lineIds : [];
    for (const w of s.waiting) noteId(w.id);
  }
  for (let i = 0; i < state.lines.length; i++) {
    const line = state.lines[i];
    noteId(line.id);
    if (!Array.isArray(line.stations)) line.stations = [];
    line.index = i;
    line.color = line.color || LINE_COLORS[i % LINE_COLORS.length];
    line.colorName = line.colorName || LINE_COLOR_NAMES[i % LINE_COLOR_NAMES.length];
    line.ridershipToday = line.ridershipToday || 0;
    line.ridershipTotal = line.ridershipTotal || 0;
    if (!line.train || typeof line.train !== 'object') line.train = createTrain();
    if (!Array.isArray(line.train.passengers)) line.train.passengers = [];
    const train = line.train;
    train.from = clamp(train.from || 0, 0, Math.max(0, line.stations.length - 1));
    train.to = clamp(train.to || 1, 0, Math.max(0, line.stations.length - 1));
    if (line.stations.length < 2) line.open = false;
    for (const p of train.passengers) noteId(p.id);
  }
  for (const c of state.agents.cars) {
    noteId(c.id);
    if (!Array.isArray(c.path) || c.path.length === 0) c.path = [{ x: 0, y: 0 }];
  }
  for (const w of state.agents.walkers) {
    noteId(w.id);
    if (!Array.isArray(w.path) || w.path.length === 0) w.path = [{ x: 0, y: 0 }];
  }
  refreshAccess(state);
  refreshLineTracks(state);
  recomputeStats(state, { keepSmooth: hadDerived });
  state.events = [];
  return state;
}

export function deserializeState(json) {
  const raw = typeof json === 'string' ? JSON.parse(json) : json;
  if (!raw || typeof raw !== 'object') throw new Error('Not a CityForge save.');
  if (raw.version != null && raw.version !== SAVE_VERSION) {
    // Version 1 is the only schema shipped so far; still accept compatible data.
    if (raw.version > SAVE_VERSION) throw new Error('This save was made with a newer version of CityForge.');
  }
  return normalizeState(raw);
}

export function saveToSlot(index, state, opts = {}) {
  const ls = storage();
  if (!ls) return { ok: false, reason: 'Local storage is not available in this browser.' };
  try {
    const meta = makeMeta(state, opts);
    const payload = { meta, state: JSON.parse(serializeState(state)) };
    ls.setItem(keys.slot(index), JSON.stringify(payload));
    return { ok: true, meta };
  } catch (err) {
    return { ok: false, reason: err?.name === 'QuotaExceededError' ? 'Local storage is full.' : String(err.message || err) };
  }
}

export function loadSlot(index) {
  const ls = storage();
  if (!ls) return { ok: false, reason: 'Local storage is not available.' };
  try {
    const raw = ls.getItem(keys.slot(index));
    if (!raw) return { ok: false, reason: 'That slot is empty.' };
    const payload = JSON.parse(raw);
    const state = deserializeState(payload.state);
    if (payload.meta?.name) state.name = payload.meta.name;
    return { ok: true, state, meta: payload.meta || makeMeta(state) };
  } catch (err) {
    return { ok: false, reason: String(err.message || err) };
  }
}

export function deleteSlot(index) {
  const ls = storage();
  if (!ls) return;
  try {
    ls.removeItem(keys.slot(index));
  } catch {
    /* ignore */
  }
}

export function listSlots() {
  const ls = storage();
  const out = [];
  for (let i = 0; i < SLOT_COUNT; i++) {
    let meta = null;
    if (ls) {
      try {
        const raw = ls.getItem(keys.slot(i));
        if (raw) {
          const payload = JSON.parse(raw);
          meta = payload.meta || null;
        }
      } catch {
        meta = null;
      }
    }
    out.push({ index: i, meta });
  }
  return out;
}

export function saveAutosave(state, opts = {}) {
  const ls = storage();
  if (!ls) return false;
  try {
    const payload = { meta: makeMeta(state, { ...opts, label: 'Autosave' }), state: JSON.parse(serializeState(state)) };
    ls.setItem(keys.auto, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadAutosave() {
  const ls = storage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(keys.auto);
    if (!raw) return null;
    const payload = JSON.parse(raw);
    const state = deserializeState(payload.state);
    if (payload.meta?.name) state.name = payload.meta.name;
    return { ok: true, state, meta: payload.meta || makeMeta(state) };
  } catch {
    return null;
  }
}

export function hasAutosave() {
  return !!loadAutosave();
}

export function clearAutosave() {
  const ls = storage();
  if (!ls) return;
  try {
    ls.removeItem(keys.auto);
  } catch {
    /* ignore */
  }
}

export function exportState(state) {
  return JSON.stringify({ kind: 'cityforge-export', version: SAVE_VERSION, meta: makeMeta(state), state: JSON.parse(serializeState(state)) }, null, 2);
}

export function importState(text) {
  try {
    const parsed = JSON.parse(text);
    const raw = parsed && parsed.kind === 'cityforge-export' ? parsed.state : parsed;
    const state = deserializeState(raw);
    if (parsed?.meta?.name) state.name = parsed.meta.name;
    return { ok: true, state };
  } catch (err) {
    return { ok: false, reason: String(err.message || err) };
  }
}
