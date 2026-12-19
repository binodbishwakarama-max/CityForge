import { findRoadPath } from './pathfinding.js';
import { bestAdjacentRoad } from './grid.js';
import { uid, pick, clamp } from './util.js';
import { nextRand } from './rng.js';

export const CAR_COLORS = ['#ef7d6d', '#f0a35e', '#6fd6c4', '#e9e2d0', '#8aa1b4', '#d6b46a', '#b59df5', '#5d7a8a', '#c9645b'];
export const PED_COLORS = ['#f0a35e', '#6fd6c4', '#ef7d6d', '#e9e2d0', '#b59df5', '#8fd06a', '#f2d05c', '#7fb7e8'];
export const MAX_CARS = 190;
export const MAX_WALKERS = 240;
export const MAX_TRAIN_PASSENGERS = 48;

export function randomCarColor(state) {
  return pick(CAR_COLORS, nextRand(state));
}
export function randomPedColor(state) {
  return pick(PED_COLORS, nextRand(state));
}

export function spawnCar(state, path, opts = {}) {
  if (!path || path.length === 0) return null;
  const counted = opts.count !== false;
  if (state.agents.cars.length >= MAX_CARS) {
    if (counted) state.stats.tripsToday.car += 1;
    return null;
  }
  const car = {
    id: uid('c'),
    kind: opts.kind || 'car',
    path: path.map((p) => ({ x: p.x, y: p.y })),
    seg: 0,
    t: 0,
    speed: opts.speed ?? (opts.kind === 'truck' ? 2.7 : 4.4),
    color: opts.color || randomCarColor(state),
    x: path[0].x,
    y: path[0].y,
    fromBuilding: opts.fromBuilding || null,
    toBuilding: opts.toBuilding || null,
    single: path.length === 1,
    brake: 0,
    phase: nextRand(state) * 6.28,
    age: 0,
  };
  state.agents.cars.push(car);
  if (counted) state.stats.tripsToday.car += 1;
  return car;
}

export function spawnWalker(state, path, opts = {}) {
  if (!path || path.length === 0) return null;
  const kind = opts.kind || 'ped';
  if (kind === 'ambient' && state.agents.walkers.length >= MAX_WALKERS) return null;
  const w = {
    id: uid('w'),
    kind,
    purpose: opts.purpose || 'wander',
    path: path.map((p) => ({ x: p.x, y: p.y })),
    seg: 0,
    t: 0,
    speed: opts.speed ?? (kind === 'ambient' ? 1.5 + nextRand(state) * 0.7 : 2.1),
    color: opts.color || randomPedColor(state),
    phase: nextRand(state) * 6.28,
    x: path[0].x,
    y: path[0].y,
    single: path.length === 1,
    waitItem: opts.waitItem || null,
    destBuildingId: opts.destBuildingId || null,
    destStationId: opts.destStationId || null,
    tripKind: opts.tripKind || null,
    age: 0,
  };
  state.agents.walkers.push(w);
  return w;
}

export function spawnWalkerToBuilding(state, startRoad, building, opts = {}) {
  if (!startRoad || !building) return null;
  const destRoad = bestAdjacentRoad(state, building.x, building.y);
  if (!destRoad) return null;
  const path = findRoadPath(state, startRoad.x, startRoad.y, destRoad.x, destRoad.y, { congestionWeight: 0 });
  if (!path) return null;
  return spawnWalker(state, path, {
    kind: 'commuter',
    purpose: 'to-building',
    destBuildingId: building.id,
    tripKind: opts.tripKind || null,
    speed: opts.speed ?? 2.25,
    color: opts.color,
  });
}

export function spawnWalkerToStation(state, startRoad, station, waitItem, opts = {}) {
  if (!startRoad || !station) return null;
  const destRoad = bestAdjacentRoad(state, station.x, station.y);
  if (!destRoad) return null;
  const path = findRoadPath(state, startRoad.x, startRoad.y, destRoad.x, destRoad.y, { congestionWeight: 0 });
  if (!path) return null;
  return spawnWalker(state, path, {
    kind: 'commuter',
    purpose: 'to-station',
    destStationId: station.id,
    waitItem,
    tripKind: opts.tripKind || null,
    speed: opts.speed ?? 2.25,
    color: opts.color,
  });
}
