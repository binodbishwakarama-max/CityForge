import {
  GRID_W, GRID_H, TILE, TILE_W, TILE_H, COSTS, ZONE,
} from './constants.js';

export const idx = (x, y) => y * GRID_W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;

export function tileType(state, x, y) {
  return inBounds(x, y) ? state.tiles[idx(x, y)] : -1;
}

export function tileRaw(state, x, y) {
  return state.tiles[idx(x, y)];
}

export function setTile(state, x, y, type) {
  state.tiles[idx(x, y)] = type;
}

export function isRoad(state, x, y) {
  return tileType(state, x, y) === TILE.ROAD;
}

// Bitmask: 1 = +x, 2 = +y, 4 = -x, 8 = -y
export function roadMask(state, x, y) {
  let m = 0;
  if (isRoad(state, x + 1, y)) m |= 1;
  if (isRoad(state, x, y + 1)) m |= 2;
  if (isRoad(state, x - 1, y)) m |= 4;
  if (isRoad(state, x, y - 1)) m |= 8;
  return m;
}

export function neighbors4(x, y) {
  return [
    { x: x + 1, y },
    { x, y: y + 1 },
    { x: x - 1, y },
    { x, y: y - 1 },
  ];
}

export function adjacentRoads(state, x, y) {
  const out = [];
  for (const n of neighbors4(x, y)) {
    if (isRoad(state, n.x, n.y)) out.push(n);
  }
  return out;
}

export function hasAdjacentRoad(state, x, y) {
  return isRoad(state, x + 1, y) || isRoad(state, x, y + 1) || isRoad(state, x - 1, y) || isRoad(state, x, y - 1);
}

export function adjacentRoad(state, x, y) {
  const a = adjacentRoads(state, x, y);
  if (a.length === 0) return null;
  return a[(x * 7 + y * 13) % a.length];
}

export function buildingAt(state, x, y) {
  for (let i = 0; i < state.buildings.length; i++) {
    const b = state.buildings[i];
    if (b.x === x && b.y === y) return b;
  }
  return null;
}

export function getBuilding(state, id) {
  for (let i = 0; i < state.buildings.length; i++) {
    if (state.buildings[i].id === id) return state.buildings[i];
  }
  return null;
}

export function stationAt(state, x, y) {
  for (let i = 0; i < state.stations.length; i++) {
    const s = state.stations[i];
    if (s.x === x && s.y === y) return s;
  }
  return null;
}

export function getStation(state, id) {
  for (let i = 0; i < state.stations.length; i++) {
    if (state.stations[i].id === id) return state.stations[i];
  }
  return null;
}

export function getLine(state, id) {
  for (let i = 0; i < state.lines.length; i++) {
    if (state.lines[i].id === id) return state.lines[i];
  }
  return null;
}

export function roadTiles(state) {
  const out = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (isRoad(state, x, y)) out.push({ x, y });
    }
  }
  return out;
}

export function tileToWorld(x, y) {
  return {
    x: (x - y) * (TILE_W / 2),
    y: (x + y) * (TILE_H / 2),
  };
}

export function worldToTile(wx, wy) {
  const a = wx / (TILE_W / 2);
  const b = wy / (TILE_H / 2);
  return {
    x: Math.round((a + b) / 2),
    y: Math.round((b - a) / 2),
  };
}

export function canAfford(state, cost) {
  return state.unlimited || state.money >= cost;
}

export function spend(state, cost) {
  if (state.unlimited) return true;
  if (state.money < cost) return false;
  state.money -= cost;
  return true;
}

export function validatePlacement(state, tool, x, y) {
  if (!inBounds(x, y)) return { ok: false, reason: 'Outside the city limits' };
  const t = tileType(state, x, y);
  const empty = t === TILE.GRASS || t === TILE.TREE || t === TILE.PARK;
  const freeTool = tool === 'tree' || tool === 'park';
  if (tool === 'road') {
    if (t === TILE.ROAD) return { ok: false, reason: 'Already a road', cost: 0 };
    if (!empty) return { ok: false, reason: 'Cannot build a road here', cost: COSTS.road };
    if (!canAfford(state, COSTS.road)) return { ok: false, reason: 'Not enough funds', cost: COSTS.road };
    return { ok: true, cost: COSTS.road };
  }
  if (tool === 'res' || tool === 'com' || tool === 'ind') {
    if (!empty) return { ok: false, reason: 'Tile is occupied', cost: COSTS[tool] };
    if (!hasAdjacentRoad(state, x, y)) return { ok: false, reason: 'Needs a road beside it', cost: COSTS[tool] };
    if (!canAfford(state, COSTS[tool])) return { ok: false, reason: 'Not enough funds', cost: COSTS[tool] };
    return { ok: true, cost: COSTS[tool] };
  }
  if (tool === 'park') {
    if (t !== TILE.GRASS && t !== TILE.TREE) {
      return { ok: false, reason: t === TILE.PARK ? 'Already a park' : 'Needs open ground', cost: COSTS.park };
    }
    if (!canAfford(state, COSTS.park)) return { ok: false, reason: 'Not enough funds', cost: COSTS.park };
    return { ok: true, cost: COSTS.park };
  }
  if (tool === 'tree') {
    if (t !== TILE.GRASS) return { ok: false, reason: 'Plant trees on grass', cost: COSTS.tree };
    if (!canAfford(state, COSTS.tree)) return { ok: false, reason: 'Not enough funds', cost: COSTS.tree };
    return { ok: true, cost: COSTS.tree };
  }
  if (tool === 'station') {
    if (!empty) return { ok: false, reason: 'Tile is occupied', cost: COSTS.station };
    if (!hasAdjacentRoad(state, x, y)) return { ok: false, reason: 'Needs a road beside it', cost: COSTS.station };
    if (!canAfford(state, COSTS.station)) return { ok: false, reason: 'Not enough funds', cost: COSTS.station };
    return { ok: true, cost: COSTS.station };
  }
  return { ok: false, reason: 'Unknown tool' };
}

// Find a connected road tile near a building. Returns the adjacent road with the
// most road neighbours so junctions are preferred as access points.
export function bestAdjacentRoad(state, x, y) {
  const list = adjacentRoads(state, x, y);
  if (list.length === 0) return null;
  let best = list[0];
  let bestScore = -1;
  for (const n of list) {
    const score = (roadMask(state, n.x, n.y).toString(2).match(/1/g) || []).length + ((n.x * 31 + n.y * 17) % 5) / 10;
    if (score > bestScore) {
      bestScore = score;
      best = n;
    }
  }
  return best;
}

export function isZonedTool(tool) {
  return tool === 'res' || tool === 'com' || tool === 'ind';
}

export function zoneFromTool(tool) {
  if (tool === 'res') return ZONE.RES;
  if (tool === 'com') return ZONE.COM;
  if (tool === 'ind') return ZONE.IND;
  return null;
}
