import { TILE } from './constants.js';
import { uid, clamp, pick } from './util.js';
import { nextRand } from './rng.js';
import {
  bestAdjacentRoad, getBuilding, getStation, getLine, inBounds, isRoad, tileRaw,
} from './grid.js';
import { findRoadPath } from './pathfinding.js';
import { spawnCar, spawnWalker, randomCarColor } from './spawn.js';
import { findTransitRoute } from './transit.js';

const MORNING_START = 6.5 * 60;
const MORNING_END = 9.5 * 60;
const EVENING_START = 16 * 60;
const EVENING_END = 19.5 * 60;
const SHOP_START = 10 * 60;
const SHOP_END = 16.5 * 60;

function weightedPick(state, items, weightFn) {
  let total = 0;
  for (const it of items) total += weightFn(it);
  if (total <= 0) return null;
  let r = nextRand(state) * total;
  for (const it of items) {
    r -= weightFn(it);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

export function updateCars(state, dt) {
  const cars = state.agents.cars;
  const load = state.roadLoad;
  let write = 0;
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    let finished = false;
    const p = car.path;
    const cur = p[Math.min(car.seg, p.length - 1)];
    if (!cur || tileRaw(state, cur.x, cur.y) !== TILE.ROAD) {
      finished = true;
    } else if (car.single || p.length === 1) {
      car.age += dt;
      car.t = clamp(car.age / 0.65, 0, 1);
      car.x = p[0].x;
      car.y = p[0].y;
      car.brake = 0;
      if (car.age >= 0.65) finished = true;
    } else {
      const tileIdx = cur.y * state.w + cur.x;
      const tileLoad = load[tileIdx] || 0;
      const factor = clamp(1 / (1 + 0.32 * tileLoad), 0.3, 1);
      car.brake = clamp(tileLoad * 0.42 + (factor < 0.78 ? 0.42 : 0), 0, 1);
      let remaining = car.speed * factor * dt;
      let guard = 0;
      while (remaining > 0 && !finished && guard++ < 8) {
        const need = 1 - car.t;
        if (remaining < need) {
          car.t += remaining;
          remaining = 0;
        } else {
          remaining -= need;
          car.seg += 1;
          car.t = 0;
          if (car.seg >= p.length - 1) {
            finished = true;
            car.x = p[p.length - 1].x;
            car.y = p[p.length - 1].y;
          }
        }
      }
      if (!finished) {
        const a = p[car.seg];
        const b = p[Math.min(car.seg + 1, p.length - 1)];
        car.x = a.x + (b.x - a.x) * car.t;
        car.y = a.y + (b.y - a.y) * car.t;
      }
    }
    if (!finished) cars[write++] = car;
  }
  cars.length = write;
}

function handleWalkerArrival(state, w) {
  if (w.purpose === 'to-station') {
    const st = getStation(state, w.destStationId);
    const item = w.waitItem;
    if (!st || !st.active || !item) {
      state.stats.tripsToday.failed += 1;
      return;
    }
    const dest = getStation(state, item.destStationId);
    const served = dest && dest.active && state.lines.some((l) => l.open && l.stations.includes(st.id) && l.stations.includes(dest.id));
    if (!served) {
      state.stats.tripsToday.failed += 1;
      return;
    }
    if (st.waiting.length < 60) st.waiting.push(item);
    else state.stats.tripsToday.failed += 1;
  }
}

export function updateWalkers(state, dt) {
  const walkers = state.agents.walkers;
  let write = 0;
  for (let i = 0; i < walkers.length; i++) {
    const w = walkers[i];
    const p = w.path;
    let finished = false;
    const cur = p[Math.min(w.seg, p.length - 1)];
    if (!cur || tileRaw(state, cur.x, cur.y) !== TILE.ROAD) {
      finished = true;
    } else if (w.single || p.length === 1) {
      w.age += dt;
      w.t = clamp(w.age / 0.45, 0, 1);
      w.x = p[0].x;
      w.y = p[0].y;
      if (w.age >= 0.45) finished = true;
    } else {
      let remaining = w.speed * dt;
      let guard = 0;
      while (remaining > 0 && !finished && guard++ < 6) {
        const need = 1 - w.t;
        if (remaining < need) {
          w.t += remaining;
          remaining = 0;
        } else {
          remaining -= need;
          w.seg += 1;
          w.t = 0;
          if (w.seg >= p.length - 1) {
            finished = true;
            w.x = p[p.length - 1].x;
            w.y = p[p.length - 1].y;
          }
        }
      }
      if (!finished) {
        const a = p[w.seg];
        const b = p[Math.min(w.seg + 1, p.length - 1)];
        w.x = a.x + (b.x - a.x) * w.t;
        w.y = a.y + (b.y - a.y) * w.t;
      }
    }
    if (finished) {
      handleWalkerArrival(state, w);
    } else {
      walkers[write++] = w;
    }
  }
  walkers.length = write;
}

function activeRes(state) {
  return state.buildings.filter((b) => b.active && b.zone === 'res' && b.occupancy > 0.5);
}
function activeWorkplaces(state) {
  return state.buildings.filter((b) => b.active && b.zone !== 'res' && (b.jobsFilled > 0.2 || (b.jobsFilled === 0 && b.level > 0 && state.stats.jobsFilled < state.stats.jobs)));
}
function activeCommercial(state) {
  return state.buildings.filter((b) => b.active && b.zone === 'com');
}
function activeIndustry(state) {
  return state.buildings.filter((b) => b.active && b.zone === 'ind' && b.jobsFilled > 0);
}

// Spawn one trip agent between an origin and destination building.
export function dispatchTrip(state, origin, dest, opts = {}) {
  if (!origin || !dest) return { mode: 'failed' };
  const kind = opts.kind || 'toWork';
  const originRoad = bestAdjacentRoad(state, origin.x, origin.y);
  const destRoad = bestAdjacentRoad(state, dest.x, dest.y);
  if (!originRoad || !destRoad) {
    state.stats.tripsToday.failed += 1;
    return { mode: 'failed' };
  }

  let route = null;
  if (!opts.forceCar) route = findTransitRoute(state, origin, dest, 8);
  const transitChance = opts.transitChance ?? 0.62;
  const chooseTransit = route && (opts.mode === 'transit' || (opts.mode !== 'car' && nextRand(state) < transitChance));

  if (chooseTransit) {
    const waitItem = {
      id: uid('p'),
      destStationId: route.toStationId,
      destBuildingId: dest.id,
      group: 1,
      tripKind: kind,
    };
    const w = spawnWalker(state, route.fromPath, {
      kind: 'commuter',
      purpose: 'to-station',
      destStationId: route.fromStationId,
      waitItem,
      tripKind: kind,
      speed: 2.15,
      color: randomCarColor(state),
    });
    if (w) return { mode: 'transit' };
    state.stats.tripsToday.failed += 1;
    return { mode: 'failed' };
  }

  const path = findRoadPath(state, originRoad.x, originRoad.y, destRoad.x, destRoad.y, {
    congestionWeight: opts.kind === 'freight' ? 0.25 : 0.6,
  });
  if (!path) {
    if (route && !opts.forceCar) {
      // Transit exists but the road route failed: fall back to the station walk.
      return dispatchTrip(state, origin, dest, { ...opts, mode: 'transit', forceCar: false });
    }
    state.stats.tripsToday.failed += 1;
    return { mode: 'failed' };
  }
  const car = spawnCar(state, path, {
    kind: opts.kind === 'freight' ? 'truck' : 'car',
    speed: opts.kind === 'freight' ? 2.7 : 4.4 + nextRand(state) * 0.5,
    fromBuilding: origin.id,
    toBuilding: dest.id,
    color: opts.kind === 'freight' ? pick(['#8aa1b4', '#c9645b', '#e9e2d0'], nextRand(state)) : randomCarColor(state),
  });
  return { mode: car ? 'car' : 'car' };
}

export function emitCommuteTrips(state, dMin) {
  if (dMin <= 0) return;
  const m = state.clock.minutes;
  const morning = m >= MORNING_START && m < MORNING_END;
  const evening = m >= EVENING_START && m < EVENING_END;
  if (!morning && !evening) return;

  const homes = activeRes(state);
  const works = activeWorkplaces(state);
  if (homes.length === 0 || works.length === 0) return;

  const windowLen = morning ? MORNING_END - MORNING_START : EVENING_END - EVENING_START;
  if (morning) {
    for (const home of homes) {
      const groups = Math.ceil(home.occupancy / 4);
      const prob = (groups / windowLen) * dMin;
      if (nextRand(state) < prob) {
        const work = weightedPick(state, works, (b) => Math.max(0.2, b.jobsFilled));
        if (work) dispatchTrip(state, home, work, { kind: 'toWork' });
      }
    }
  } else {
    for (const work of works) {
      const groups = Math.ceil(Math.max(work.jobsFilled, 1) / 4);
      const prob = (groups / windowLen) * dMin;
      if (nextRand(state) < prob) {
        const home = weightedPick(state, homes, (b) => b.occupancy);
        if (home) dispatchTrip(state, work, home, { kind: 'toHome' });
      }
    }
  }
}

export function emitShoppingTrips(state, dMin) {
  if (dMin <= 0) return;
  const m = state.clock.minutes;
  if (m < SHOP_START || m >= SHOP_END) return;
  const homes = activeRes(state);
  const shops = activeCommercial(state).filter((b) => b.active);
  if (homes.length === 0 || shops.length === 0) return;
  const windowLen = SHOP_END - SHOP_START;
  for (const home of homes) {
    const groups = Math.ceil(home.occupancy / 4);
    const prob = (groups / windowLen) * dMin * 0.32;
    if (nextRand(state) < prob) {
      const shop = weightedPick(state, shops, (b) => Math.max(0.5, b.jobsFilled));
      if (shop) dispatchTrip(state, home, shop, { kind: 'shopping', transitChance: 0.5 });
    }
  }
}

export function emitFreight(state, dMin) {
  if (dMin <= 0) return;
  const industry = activeIndustry(state);
  const shops = activeCommercial(state).filter((b) => b.active);
  if (industry.length === 0 || shops.length === 0) return;
  for (const fac of industry) {
    const prob = ((Math.max(fac.jobsFilled, 1) / 18) * dMin) / 440;
    if (nextRand(state) < prob) {
      const shop = weightedPick(state, shops, (b) => Math.max(0.5, b.jobsFilled));
      if (shop) dispatchTrip(state, fac, shop, { kind: 'freight', forceCar: true });
    }
  }
}

function collectRoads(state) {
  const out = [];
  for (let y = 0; y < state.h; y++) {
    for (let x = 0; x < state.w; x++) {
      if (state.tiles[y * state.w + x] === TILE.ROAD) out.push({ x, y });
    }
  }
  return out;
}

function spawnAmbientWalker(state) {
  const roads = collectRoads(state);
  if (roads.length < 2) return null;
  const start = roads[Math.floor(nextRand(state) * roads.length)];
  const path = [{ x: start.x, y: start.y }];
  const steps = 4 + Math.floor(nextRand(state) * 8);
  let prev = null;
  let cur = start;
  for (let i = 0; i < steps; i++) {
    const opts = [];
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || !isRoad(state, nx, ny)) continue;
      if (prev && nx === prev.x && ny === prev.y) continue;
      opts.push({ x: nx, y: ny });
    }
    if (opts.length === 0) break;
    const next = opts[Math.floor(nextRand(state) * opts.length)];
    prev = cur;
    cur = next;
    path.push({ x: cur.x, y: cur.y });
  }
  if (path.length < 2) return null;
  return spawnWalker(state, path, { kind: 'ambient', purpose: 'wander', speed: 1.4 + nextRand(state) * 0.8 });
}

export function updateAmbient(state, dt) {
  const m = state.clock.minutes;
  const awake = m >= 6 * 60 && m < 22.5 * 60;
  let ambient = 0;
  for (const w of state.agents.walkers) if (w.kind === 'ambient') ambient += 1;
  const roadCount = state._roadCount ?? 0;
  const target = Math.round(clamp(roadCount / 5.5, 4, 44) * (awake ? 1 : 0.18));
  if (ambient < target && nextRand(state) < dt * 3.2) {
    spawnAmbientWalker(state);
  }
}

export function seedStarterLife(state, count = 16) {
  const homes = activeRes(state);
  const works = activeWorkplaces(state);
  if (homes.length && works.length) {
    for (let i = 0; i < count; i++) {
      const home = homes[Math.floor(nextRand(state) * homes.length)];
      const work = weightedPick(state, works, (b) => Math.max(0.5, b.jobsFilled));
      if (home && work) dispatchTrip(state, home, work, { kind: 'toWork' });
    }
  }
  for (let i = 0; i < 10; i++) spawnAmbientWalker(state);
}
