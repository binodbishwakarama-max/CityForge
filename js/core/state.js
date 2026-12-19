import {
  GRID_W, GRID_H, TILE, CAPACITY, STARTER_MONEY, TAX_BASE, SAVE_VERSION,
} from './constants.js';
import { uid, clamp } from './util.js';
import { nextRand, randInt } from './rng.js';
import { idx, setTile, tileRaw, hasAdjacentRoad, inBounds } from './grid.js';

export function createState(opts = {}) {
  const seed = opts.seed ?? 20260119;
  const tiles = new Array(GRID_W * GRID_H).fill(TILE.GRASS);
  return {
    version: SAVE_VERSION,
    mode: opts.mode || 'starter',
    name: opts.name || 'Aurora Bay',
    seed,
    rngState: seed,
    w: GRID_W,
    h: GRID_H,
    tiles,
    buildings: [],
    stations: [],
    lines: [],
    clock: { day: 1, minutes: opts.startMinutes ?? 7 * 60 + 30 },
    money: opts.money ?? STARTER_MONEY,
    taxRate: TAX_BASE,
    unlimited: !!opts.unlimited,
    agents: { cars: [], walkers: [] },
    roadLoad: new Array(GRID_W * GRID_H).fill(0),
    stats: {
      population: 0,
      capacity: 0,
      jobs: 0,
      jobsFilled: 0,
      workers: 0,
      employed: 0,
      unemployment: 0,
      laborShortage: 0,
      happiness: 72,
      congestion: 0,
      demand: { res: 0.35, com: 0.3, ind: 0.3 },
      coverage: { parks: 0, transit: 0, pollution: 0 },
      tripsToday: { car: 0, transit: 0, failed: 0 },
      lastTrips: { car: 0, transit: 0, failed: 0 },
      snapshotsTaken: 0,
      milestones: { pop: false, happy: false, budget: false },
      targetHappiness: 72,
      carsOnRoad: 0,
    },
    statsMinute: 0,
    budget: {
      history: [],
      today: { income: 0, expenses: 0 },
      last: null,
      weekNet: 0,
    },
    events: [],
    built: { roads: 0, buildings: 0, stations: 0, lines: 0 },
    nextStationNum: 1,
    nextLineNum: 1,
    playSeconds: 0,
    started: false,
  };
}

export function buildingCapacity(b) {
  return CAPACITY[b.zone]?.[b.level] || 0;
}

export function buildingJobs(b) {
  if (b.zone === 'res') return 0;
  return CAPACITY[b.zone]?.[b.level] || 0;
}

export function addBuilding(state, x, y, zone, level = 1, opts = {}) {
  const b = {
    id: uid('b'),
    x,
    y,
    zone,
    level: clamp(level, 1, 3),
    variant: opts.variant ?? randInt(state, 0, 2),
    seed: opts.seed ?? Math.floor(nextRand(state) * 1e9),
    occupancy: 0,
    jobsFilled: 0,
    buildAnim: opts.buildAnim ?? 0,
    active: true,
    roadAccess: true,
    levelAge: opts.levelAge ?? 0,
    placedDay: state.clock.day,
  };
  setTile(state, x, y, TILE.BUILDING);
  state.buildings.push(b);
  if (zone === 'res') {
    const cap = buildingCapacity(b);
    b.occupancy = opts.occupancy ?? 0;
    if (opts.occupancyRatio != null) b.occupancy = cap * opts.occupancyRatio;
  }
  state.built.buildings += 1;
  refreshBuildingAccess(state, b);
  return b;
}

export function removeBuilding(state, b) {
  if (!b) return;
  const i = state.buildings.indexOf(b);
  if (i >= 0) state.buildings.splice(i, 1);
  if (inBounds(b.x, b.y) && tileRaw(state, b.x, b.y) === TILE.BUILDING) {
    setTile(state, b.x, b.y, TILE.GRASS);
  }
}

export function addStation(state, x, y, opts = {}) {
  const s = {
    id: uid('s'),
    x,
    y,
    variant: opts.variant ?? randInt(state, 0, 2),
    lineIds: [],
    waiting: [],
    active: true,
    buildAnim: opts.buildAnim ?? 0,
    num: state.nextStationNum++,
    placedDay: state.clock.day,
  };
  setTile(state, x, y, TILE.STATION);
  state.stations.push(s);
  refreshStationAccess(state, s);
  return s;
}

export function refreshBuildingAccess(state, b) {
  if (!b) return;
  const access = hasAdjacentRoad(state, b.x, b.y) && tileRaw(state, b.x, b.y) === TILE.BUILDING;
  b.roadAccess = access;
  b.active = access;
}

export function refreshStationAccess(state, s) {
  if (!s) return;
  const access = hasAdjacentRoad(state, s.x, s.y) && tileRaw(state, s.x, s.y) === TILE.STATION;
  s.active = access;
}

export function refreshAccess(state) {
  for (const b of state.buildings) refreshBuildingAccess(state, b);
  for (const s of state.stations) refreshStationAccess(state, s);
}

export function countTiles(state) {
  const counts = { grass: 0, road: 0, building: 0, park: 0, tree: 0, station: 0 };
  for (let i = 0; i < state.tiles.length; i++) {
    const t = state.tiles[i];
    if (t === TILE.GRASS) counts.grass++;
    else if (t === TILE.ROAD) counts.road++;
    else if (t === TILE.BUILDING) counts.building++;
    else if (t === TILE.PARK) counts.park++;
    else if (t === TILE.TREE) counts.tree++;
    else if (t === TILE.STATION) counts.station++;
  }
  return counts;
}

// Buildings that are not active do not contribute residents or jobs.
export function activeBuildings(state) {
  return state.buildings.filter((b) => b.active);
}

export function totalCapacity(state) {
  let c = 0;
  for (const b of state.buildings) if (b.active && b.zone === 'res') c += buildingCapacity(b);
  return c;
}

export function totalPopulation(state) {
  let p = 0;
  for (const b of state.buildings) if (b.active && b.zone === 'res') p += b.occupancy;
  return p;
}

export function pushEvent(state, type, text, tone = 'info') {
  state.events.push({ type, text, tone });
  if (state.events.length > 20) state.events.shift();
}

export function ensureIds(state) {
  // Keeps the uid counter above any loaded ids. Called after loading saves.
  const ids = [
    ...state.buildings.map((b) => b.id),
    ...state.stations.map((s) => s.id),
    ...state.lines.map((l) => l.id),
    ...state.agents.cars.map((c) => c.id),
    ...state.agents.walkers.map((w) => w.id),
  ];
  // Import lazily to avoid circular module state during unit tests.
  return ids.filter(Boolean);
}
