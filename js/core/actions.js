import { TILE, COSTS, ZONE } from './constants.js';
import { spend, canAfford, validatePlacement, setTile, tileRaw, buildingAt, stationAt, getStation, getLine } from './grid.js';
import {
  addBuilding, removeBuilding, addStation, refreshAccess, pushEvent, buildingCapacity,
} from './state.js';
import { recomputeStats } from './sim.js';
import { deleteStation, deleteLine, createLine, lineCost, refreshLineTracks } from './transit.js';

export function placeTile(state, tool, x, y) {
  const check = validatePlacement(state, tool, x, y);
  if (!check.ok) return { ok: false, reason: check.reason, cost: check.cost || 0 };
  const cost = check.cost || 0;
  if (!spend(state, cost)) return { ok: false, reason: 'Not enough funds', cost };

  if (tool === 'road') {
    setTile(state, x, y, TILE.ROAD);
    state.built.roads += 1;
    refreshAccess(state);
    recomputeStats(state);
    refreshLineTracks(state);
    return { ok: true, kind: 'road', x, y, cost };
  }
  if (tool === ZONE.RES || tool === ZONE.COM || tool === ZONE.IND) {
    const zone = tool;
    const startOcc = zone === 'res'
      ? buildingCapacity({ zone, level: 1 }) * Math.max(0.18, Math.min(0.5, 0.16 + (state.stats.demand?.res ?? 0.3) * 0.4))
      : 0;
    const b = addBuilding(state, x, y, zone, 1, { buildAnim: 1.1, occupancy: startOcc });
    refreshAccess(state);
    recomputeStats(state);
    return { ok: true, kind: zone, building: b, x, y, cost };
  }
  if (tool === 'park') {
    setTile(state, x, y, TILE.PARK);
    recomputeStats(state);
    return { ok: true, kind: 'park', x, y, cost };
  }
  if (tool === 'tree') {
    setTile(state, x, y, TILE.TREE);
    recomputeStats(state);
    return { ok: true, kind: 'tree', x, y, cost };
  }
  if (tool === 'station') {
    const s = addStation(state, x, y, { buildAnim: 1.0 });
    recomputeStats(state);
    return { ok: true, kind: 'station', station: s, x, y, cost };
  }
  return { ok: false, reason: 'Unknown tool', cost };
}

function creditRefund(state, refund) {
  const r = Math.max(0, refund || 0);
  if (r > 0 && !state.unlimited) state.money += r;
  return r;
}

function paidForBuilding(b) {
  let paid = COSTS[b.zone] || 0;
  for (let l = 1; l < b.level; l++) paid += COSTS.upgrade[b.zone]?.[l] || 0;
  return paid;
}

export function bulldozeTile(state, x, y) {
  const t = tileRaw(state, x, y);
  const refundRate = COSTS.bulldozeRefund;
  if (t === TILE.ROAD) {
    const refund = creditRefund(state, COSTS.road * refundRate);
    setTile(state, x, y, TILE.GRASS);
    refreshAccess(state);
    recomputeStats(state);
    refreshLineTracks(state);
    return { ok: true, kind: 'road', x, y, refund };
  }
  if (t === TILE.BUILDING) {
    const b = buildingAt(state, x, y);
    if (!b) return { ok: false, reason: 'Nothing to clear' };
    const refund = creditRefund(state, paidForBuilding(b) * refundRate);
    removeBuilding(state, b);
    refreshAccess(state);
    recomputeStats(state);
    refreshLineTracks(state);
    return { ok: true, kind: b.zone, x, y, refund, removed: b };
  }
  if (t === TILE.PARK) {
    const refund = creditRefund(state, COSTS.park * refundRate);
    setTile(state, x, y, TILE.GRASS);
    recomputeStats(state);
    return { ok: true, kind: 'park', x, y, refund };
  }
  if (t === TILE.TREE) {
    const refund = creditRefund(state, COSTS.tree * refundRate);
    setTile(state, x, y, TILE.GRASS);
    recomputeStats(state);
    return { ok: true, kind: 'tree', x, y, refund };
  }
  if (t === TILE.STATION) {
    const st = stationAt(state, x, y);
    if (!st) return { ok: false, reason: 'Nothing to clear' };
    const refund = creditRefund(state, COSTS.station * refundRate);
    deleteStation(state, st);
    refreshAccess(state);
    recomputeStats(state);
    refreshLineTracks(state);
    return { ok: true, kind: 'station', x, y, refund, removed: st };
  }
  return { ok: false, reason: 'Nothing to clear' };
}

export function connectLine(state, stationIds) {
  const ids = stationIds.filter((id, i) => stationIds.indexOf(id) === i);
  if (ids.length < 2) return { ok: false, reason: 'Pick at least two stations' };
  const stations = ids.map((id) => getStation(state, id));
  if (stations.some((s) => !s)) return { ok: false, reason: 'A station is missing' };
  if (stations.some((s) => !s.active)) return { ok: false, reason: 'Stations need road access' };
  const cost = lineCost(ids.length);
  if (!canAfford(state, cost)) return { ok: false, reason: 'Not enough funds', cost };
  spend(state, cost);
  const line = createLine(state, ids);
  recomputeStats(state);
  pushEvent(state, 'transit', `${line.colorName} Line opened with ${ids.length} stations.`, 'success');
  return { ok: true, line, cost };
}

export function removeLine(state, lineId) {
  const line = getLine(state, lineId);
  if (!line) return { ok: false };
  deleteLine(state, line);
  recomputeStats(state);
  return { ok: true };
}

export function setUnlimited(state, unlimited) {
  state.unlimited = !!unlimited;
  recomputeStats(state);
}

export function setTaxRate(state, rate) {
  state.taxRate = Math.max(5, Math.min(15, Math.round(rate)));
  recomputeStats(state);
}
