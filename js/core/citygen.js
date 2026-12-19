import {
  GRID_W, GRID_H, TILE, STARTER_MONEY, FREE_MONEY,
} from './constants.js';
import { hash2, clamp } from './util.js';
import { setTile, tileRaw, inBounds, hasAdjacentRoad } from './grid.js';
import { createState, addBuilding, addStation, refreshAccess, buildingCapacity } from './state.js';
import { createLine } from './transit.js';
import { initializeStarterStats, recomputeStats } from './sim.js';
import { seedStarterLife } from './agents.js';

export const ROAD_X = [7, 15, 23];
export const ROAD_Y = [7, 15, 23];

const BLOCKS = {
  A: [8, 14, 8, 14, 'res'],
  B: [16, 22, 8, 14, 'com'],
  C: [24, 30, 8, 14, 'ind'],
  D: [8, 14, 16, 22, 'res'],
  E: [16, 22, 16, 22, 'park'],
  F: [24, 30, 16, 22, 'ind'],
  G: [8, 14, 24, 30, 'res'],
  H: [16, 22, 24, 30, 'mixed'],
  I: [24, 30, 24, 30, 'ind'],
};

const BUILDINGS = [
  // Block A - northwest homes
  [8, 8, 'res', 2], [10, 8, 'res', 1], [12, 8, 'res', 1], [14, 8, 'res', 2],
  [8, 10, 'res', 1], [8, 12, 'res', 2], [9, 14, 'res', 3], [11, 14, 'res', 2],
  [14, 10, 'res', 3], [14, 12, 'res', 2],
  // Block B - north downtown
  [16, 8, 'com', 3], [19, 8, 'com', 2], [22, 8, 'com', 3],
  [16, 10, 'com', 2], [16, 12, 'com', 3], [22, 10, 'com', 3], [22, 12, 'com', 2],
  [17, 14, 'com', 2], [20, 14, 'com', 3],
  // Block C - northeast industry
  [25, 8, 'ind', 2], [27, 8, 'ind', 2], [28, 8, 'ind', 3],
  [24, 10, 'ind', 2], [24, 12, 'ind', 2], [26, 14, 'ind', 2], [28, 14, 'ind', 3],
  // Block D - west homes
  [9, 16, 'res', 2], [12, 16, 'res', 3], [8, 18, 'res', 2], [8, 20, 'res', 3],
  [9, 22, 'res', 1], [11, 22, 'res', 2], [13, 22, 'res', 2], [14, 18, 'res', 2], [14, 20, 'res', 3],
  // Block F - east industry
  [26, 16, 'ind', 2], [28, 16, 'ind', 3], [24, 18, 'ind', 2], [24, 20, 'ind', 2],
  [25, 22, 'ind', 1], [27, 22, 'ind', 3], [28, 22, 'ind', 2],
  // Block G - southwest homes
  [9, 24, 'res', 2], [11, 24, 'res', 2], [13, 24, 'res', 1], [8, 26, 'res', 2],
  [8, 28, 'res', 3], [14, 26, 'res', 1], [14, 28, 'res', 3],
  // Block H - south mixed
  [17, 24, 'com', 2], [20, 24, 'com', 2], [16, 26, 'com', 1], [16, 28, 'com', 1],
  [22, 24, 'com', 2], [22, 26, 'res', 2], [22, 28, 'res', 3],
  // Block I - southeast industry
  [25, 24, 'ind', 2], [27, 24, 'ind', 2], [28, 24, 'ind', 1], [24, 26, 'ind', 2], [24, 28, 'ind', 3],
];

const STATIONS = [
  [10, 6], [18, 6], [14, 14], [14, 22], [24, 22],
];

function inBlock(b, x, y) {
  return x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3];
}

function blockAt(x, y) {
  for (const key of Object.keys(BLOCKS)) {
    const b = BLOCKS[key];
    if (inBlock(b, x, y)) return { key, ...{ type: b[4] } };
  }
  return null;
}

function paintRoads(state) {
  for (const x of ROAD_X) {
    for (let y = 4; y <= 28; y++) {
      if (inBounds(x, y)) setTile(state, x, y, TILE.ROAD);
    }
  }
  for (const y of ROAD_Y) {
    for (let x = 4; x <= 28; x++) {
      if (inBounds(x, y)) setTile(state, x, y, TILE.ROAD);
    }
  }
}

function scatterNature(state) {
  const stationKeys = new Set(STATIONS.map(([x, y]) => `${x},${y}`));
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (tileRaw(state, x, y) !== TILE.GRASS) continue;
      if (stationKeys.has(`${x},${y}`)) continue;
      const r = hash2(x, y, state.seed + 17);
      const block = blockAt(x, y);
      if (block && block.key === 'E') {
        setTile(state, x, y, TILE.PARK);
        continue;
      }
      if (block) {
        if (block.type === 'res' || block.type === 'mixed') {
          if (r < 0.17) setTile(state, x, y, TILE.PARK);
          else if (r < 0.55) setTile(state, x, y, TILE.TREE);
        } else if (block.type === 'com') {
          if (r < 0.1) setTile(state, x, y, TILE.PARK);
          else if (r < 0.36) setTile(state, x, y, TILE.TREE);
        } else if (block.type === 'ind') {
          if (r < 0.05) setTile(state, x, y, TILE.PARK);
          else if (r < 0.24) setTile(state, x, y, TILE.TREE);
        }
      } else {
        if (r < 0.4) setTile(state, x, y, TILE.TREE);
        else if (r < 0.44) setTile(state, x, y, TILE.PARK);
      }
    }
  }
}

export function createStarterCity(seed = 20260119) {
  const state = createState({
    mode: 'starter',
    name: 'Aurora Bay',
    seed,
    money: STARTER_MONEY,
    unlimited: false,
    startMinutes: 7 * 60 + 35,
  });
  paintRoads(state);
  const reserved = new Set(STATIONS.map(([x, y]) => `${x},${y}`));
  for (const [x, y, zone, level] of BUILDINGS) {
    if (!inBounds(x, y) || reserved.has(`${x},${y}`)) continue;
    if (tileRaw(state, x, y) !== TILE.GRASS) continue;
    if (!hasAdjacentRoad(state, x, y)) continue;
    const ratio = 0.88 + hash2(x, y, state.seed + 3) * 0.08;
    const cap = buildingCapacity({ zone, level });
    addBuilding(state, x, y, zone, level, {
      occupancy: zone === 'res' ? cap * ratio : 0,
      levelAge: hash2(x, y, state.seed + 9) * 1.6,
      variant: Math.floor(hash2(x, y, state.seed + 27) * 3),
    });
  }
  for (const [x, y] of STATIONS) {
    if (tileRaw(state, x, y) === TILE.BUILDING) continue;
    addStation(state, x, y, { variant: Math.floor(hash2(x, y, state.seed + 5) * 3) });
  }
  // A second pass scatters parks and trees into every remaining open tile.
  scatterNature(state);
  refreshAccess(state);
  recomputeStats(state);
  const stationIds = state.stations.map((s) => s.id);
  if (stationIds.length >= 2) {
    const line = createLine(state, stationIds);
    const first = state.stations[0];
    line.train.x = first.x;
    line.train.y = first.y;
  }
  initializeStarterStats(state);
  seedStarterLife(state, 16);
  state.started = true;
  return state;
}

export function createFreeCity(seed = 424242) {
  const state = createState({
    mode: 'free',
    name: 'New Haven',
    seed,
    money: FREE_MONEY,
    unlimited: true,
    startMinutes: 8 * 60,
  });
  // Keep the central build area clear, but frame it with a belt of trees.
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const edge = x < 2 || x > GRID_W - 3 || y < 2 || y > GRID_H - 3;
      if (!edge) continue;
      const r = hash2(x, y, seed + 11);
      if (r < 0.42) setTile(state, x, y, TILE.TREE);
      else if (r < 0.47) setTile(state, x, y, TILE.PARK);
    }
  }
  refreshAccess(state);
  recomputeStats(state);
  state.started = true;
  return state;
}

export function createCity(mode) {
  return mode === 'free' ? createFreeCity() : createStarterCity();
}
