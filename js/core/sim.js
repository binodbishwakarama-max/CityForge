import {
  TILE, CAPACITY, UPKEEP, TAX_BASE, WORKER_RATE, MINUTES_PER_REAL_SECOND, COSTS, ZONE_LABEL,
} from './constants.js';
import { clamp, formatMoney, uid } from './util.js';
import { nextRand } from './rng.js';
import { idx, tileType } from './grid.js';
import {
  buildingCapacity, countTiles, pushEvent,
} from './state.js';
import {
  updateCars, updateWalkers, emitCommuteTrips, updateAmbient, emitShoppingTrips, emitFreight,
} from './agents.js';
import { updateTransit, activeTransitStations } from './transit.js';

function resHomes(state) {
  return state.buildings.filter((b) => b.active && b.zone === 'res');
}

function parkScoreAround(state, b) {
  let best = 0;
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 6) continue;
      const t = tileType(state, b.x + dx, b.y + dy);
      if (t === TILE.PARK) return 1;
      if (t === TILE.TREE && Math.abs(dx) + Math.abs(dy) <= 3 && best < 0.45) best = 0.45;
    }
  }
  return best;
}

export function recomputeStats(state, opts = {}) {
  const keepSmooth = opts.keepSmooth === true;
  const counts = countTiles(state);
  state._roadCount = counts.road;
  const stats = state.stats;

  let pop = 0;
  let cap = 0;
  let comJobs = 0;
  let indJobs = 0;
  for (const b of state.buildings) {
    const c = buildingCapacity(b);
    if (b.zone === 'res') {
      if (b.active) {
        b.occupancy = clamp(b.occupancy, 0, c);
        pop += b.occupancy;
        cap += c;
      } else {
        b.occupancy = clamp(b.occupancy, 0, c);
      }
    } else if (b.active) {
      if (b.zone === 'com') comJobs += c;
      else indJobs += c;
    }
  }
  const totalJobs = comJobs + indJobs;
  const workers = pop * WORKER_RATE;
  const employed = Math.min(workers, totalJobs);
  const fill = totalJobs > 0 ? employed / totalJobs : 0;
  let comFilled = 0;
  let indFilled = 0;
  for (const b of state.buildings) {
    if (b.zone === 'res') continue;
    if (!b.active) {
      b.jobsFilled = 0;
      continue;
    }
    const j = buildingCapacity(b);
    b.jobsFilled = j * fill;
    if (b.zone === 'com') comFilled += b.jobsFilled;
    else indFilled += b.jobsFilled;
  }
  const unemployment = workers > 0 ? Math.max(0, workers - employed) / workers : 0;
  const laborShortage = totalJobs > 0 ? Math.max(0, totalJobs - workers) / totalJobs : 0;

  // Coverage metrics that feed happiness.
  const homes = resHomes(state);
  let parks = 0;
  let transit = 0;
  let pollution = 0;
  if (homes.length > 0) {
    const stations = activeTransitStations(state);
    let polluted = 0;
    for (const b of state.buildings) {
      if (!b.active || b.zone !== 'ind') continue;
      for (const h of homes) {
        if (Math.abs(h.x - b.x) <= 6 && Math.abs(h.y - b.y) <= 6) {
          polluted += 1 / 3;
          break;
        }
      }
    }
    // Recompute an accurate per-home pollution share.
    let pollutionSum = 0;
    for (const h of homes) {
      let nearbyInd = 0;
      for (const b of state.buildings) {
        if (!b.active || b.zone !== 'ind') continue;
        const dx = h.x - b.x;
        const dy = h.y - b.y;
        if (dx * dx + dy * dy <= 36) nearbyInd += 1;
      }
      pollutionSum += Math.min(1, nearbyInd / 3);
      parks += parkScoreAround(state, h);
      let covered = false;
      for (const st of stations) {
        const dx = h.x - st.x;
        const dy = h.y - st.y;
        if (dx * dx + dy * dy <= 42) {
          covered = true;
          break;
        }
      }
      if (covered) transit += 1;
    }
    parks /= homes.length;
    transit /= homes.length;
    pollution = pollutionSum / homes.length;
    void polluted;
  } else {
    parks = counts.park > 0 ? 0.4 : 0.1;
    transit = 0;
    pollution = 0;
  }

  stats.coverage = { parks, transit, pollution };
  stats.population = pop;
  stats.capacity = cap;
  stats.jobs = totalJobs;
  stats.comJobs = comJobs;
  stats.indJobs = indJobs;
  stats.jobsFilled = employed;
  stats.comFilled = comFilled;
  stats.indFilled = indFilled;
  stats.workers = workers;
  stats.employed = employed;
  stats.unemployment = unemployment;
  stats.laborShortage = laborShortage;
  stats.carsOnRoad = state.agents.cars.length;

  const happiness = Number.isFinite(stats.happiness) ? stats.happiness : 65;
  const resDemand = clamp(
    0.16 + 0.84 * clamp((totalJobs - workers) / Math.max(60, totalJobs) + 0.16, 0, 1) - unemployment * 0.45 + (happiness - 65) / 320,
    0.04, 1,
  );
  const comDemand = clamp(1 - comJobs / Math.max(30, pop * 0.27) + 0.14 + (happiness - 65) / 400, 0.05, 1);
  const indDemand = clamp(1 - indJobs / Math.max(30, pop * 0.24 + comJobs * 0.22) + 0.1, 0.05, 1);
  if (!keepSmooth) stats.demand = { res: resDemand, com: comDemand, ind: indDemand };

  let target = 68;
  target += parks * 9;
  target += transit * 6;
  target -= pollution * 11;
  target -= stats.congestion * 12;
  target -= unemployment * 24;
  target -= Math.max(0, state.taxRate - TAX_BASE) * 1.3;
  target += state.taxRate < TAX_BASE ? (TAX_BASE - state.taxRate) * 0.4 : 0;
  if (!state.unlimited) {
    if (state.money < 0) target -= 14;
    else if (state.money < 5000) target -= 4;
    else target += 2;
  }
  stats.targetHappiness = clamp(target, 5, 99);
  if (!keepSmooth) stats.happiness = clamp(happiness + (stats.targetHappiness - happiness) * 0.3, 0, 100);
  else stats.happiness = clamp(happiness, 0, 100);

  checkMilestones(state);
  return stats;
}

function checkMilestones(state) {
  const stats = state.stats;
  if (!stats.milestones) stats.milestones = { pop: false, happy: false, budget: false };
  const ms = stats.milestones;
  if (!ms.pop && stats.population >= 900) {
    ms.pop = true;
    pushEvent(state, 'milestone', 'Milestone reached: 900 residents call this city home.', 'success');
  }
  if (!ms.happy && stats.happiness >= 85 && stats.population >= 250) {
    ms.happy = true;
    pushEvent(state, 'milestone', 'Milestone reached: happiness climbed to 85%.', 'success');
  }
  if (!ms.budget && state.budget.history.length >= 7 && state.budget.weekNet > 0) {
    ms.budget = true;
    pushEvent(state, 'milestone', 'Milestone reached: seven straight days in the black.', 'success');
  }
}

export function updateRoadLoad(state) {
  const load = state.roadLoad;
  if (!load) {
    state.roadLoad = new Array(state.w * state.h).fill(0);
  }
  const arr = state.roadLoad;
  arr.fill(0);
  let sum = 0;
  for (const car of state.agents.cars) {
    const p = car.path[Math.min(car.seg, car.path.length - 1)];
    if (!p) continue;
    if (tileType(state, p.x, p.y) !== TILE.ROAD) continue;
    const w = car.kind === 'truck' ? 1.6 : 1;
    arr[idx(p.x, p.y)] += w;
    sum += w;
  }
  const roads = Math.max(1, state._roadCount || 0);
  const raw = clamp(sum / roads / 1.65, 0, 1);
  state.stats.congestion += (raw - state.stats.congestion) * 0.1;
  state.stats.carsOnRoad = state.agents.cars.length;
}

export function runDailyBudget(state) {
  recomputeStats(state);
  const counts = countTiles(state);
  const stats = state.stats;
  const mult = state.taxRate / TAX_BASE;
  const taxes = stats.employed * mult * 4.2;
  const business = (stats.comFilled * 1.95 + stats.indFilled * 1.55) * mult;
  const income = taxes + business;

  const roadCost = counts.road * UPKEEP.road;
  let buildingCost = 0;
  for (const b of state.buildings) buildingCost += UPKEEP[b.zone][b.level] || 0;
  const parkCost = counts.park * UPKEEP.park;
  const treeCost = counts.tree * UPKEEP.tree;
  const transitCost = state.stations.length * UPKEEP.station + state.lines.length * UPKEEP.line;
  const expenses = roadCost + buildingCost + parkCost + treeCost + transitCost;
  const net = income - expenses;
  const applied = state.unlimited ? 0 : net;
  state.money += applied;

  const day = state.clock.day;
  const rec = {
    day,
    income,
    expenses,
    net,
    applied,
    taxes,
    business,
    road: roadCost,
    building: buildingCost,
    park: parkCost + treeCost,
    transit: transitCost,
    population: stats.population,
    employed: stats.employed,
    unlimited: state.unlimited,
    taxRate: state.taxRate,
  };
  state.budget.last = rec;
  state.budget.today = { income, expenses };
  state.budget.history.push(rec);
  if (state.budget.history.length > 30) state.budget.history.shift();
  const last7 = state.budget.history.slice(-7);
  state.budget.weekNet = last7.reduce((s, r) => s + r.applied, 0);

  if (!state.unlimited) {
    if (net >= 0) {
      pushEvent(state, 'budget', `Day ${day} closed at ${formatMoney(Math.round(net))} — taxes ${formatMoney(taxes + business)} vs. services ${formatMoney(expenses)}.`, 'success');
    } else {
      pushEvent(state, 'budget', `Day ${day} ran a deficit of ${formatMoney(Math.round(net))}. Trim upkeep or grow the tax base.`, 'warn');
    }
  }

  state.stats.lastTrips = { ...state.stats.tripsToday };
  state.stats.tripsToday = { car: 0, transit: 0, failed: 0 };
  for (const line of state.lines) line.ridershipToday = 0;

  // Residents move in or out gradually, following jobs and happiness.
  const demand = state.stats.demand;
  for (const b of state.buildings) {
    if (!b.active || b.zone !== 'res') continue;
    const c = buildingCapacity(b);
    if (demand.res > 0.2 && stats.happiness > 48) {
      const add = c * (0.03 + 0.085 * demand.res) * (0.65 + stats.happiness / 240);
      b.occupancy = clamp(b.occupancy + add, 0, c);
    } else if (demand.res < 0.12 || stats.happiness < 40) {
      b.occupancy = clamp(b.occupancy - c * 0.02, 0, c);
    }
  }
  recomputeStats(state);

  // Buildings that are thriving grow into their next level.
  const demandByZone = { res: state.stats.demand.res, com: state.stats.demand.com, ind: state.stats.demand.ind };
  for (const b of state.buildings) {
    if (!b.active) continue;
    b.levelAge = (b.levelAge || 0) + 1;
    if (b.level < 3) {
      const c = buildingCapacity(b);
      const ratio = b.zone === 'res' ? (c > 0 ? b.occupancy / c : 0) : (() => {
        const j = buildingCapacity(b);
        return j > 0 ? b.jobsFilled / j : 0;
      })();
      const cost = COSTS.upgrade[b.zone][b.level] || 0;
      const canPay = state.unlimited || state.money >= cost;
      if ((b.levelAge || 0) >= 2 && ratio > 0.8 && state.stats.happiness > 56 && demandByZone[b.zone] > 0.18 && canPay) {
        if (!state.unlimited) state.money -= cost;
        b.level += 1;
        b.levelAge = 0;
        b.buildAnim = 1.6;
        pushEvent(state, 'upgrade', `${ZONE_LABEL[b.zone]} building grew to level ${b.level}.`, 'success');
      }
    }
  }
  recomputeStats(state);
}

export function updateSim(state, dtReal, speed) {
  const simDt = dtReal * speed;
  const dMin = simDt * MINUTES_PER_REAL_SECOND;
  if (simDt <= 0) return;

  state.clock.minutes += dMin;
  if (state.clock.minutes >= 1440) {
    state.clock.minutes -= 1440;
    runDailyBudget(state);
    state.clock.day += 1;
  }
  state.playSeconds += simDt;

  updateCars(state, simDt);
  updateWalkers(state, simDt);
  updateTransit(state, simDt);
  emitCommuteTrips(state, dMin);
  emitShoppingTrips(state, dMin);
  emitFreight(state, dMin);
  updateAmbient(state, simDt);
  updateRoadLoad(state);

  state.statsMinute = (state.statsMinute || 0) + dMin;
  if (state.statsMinute >= 10) {
    state.statsMinute = 0;
    recomputeStats(state);
  }
  if (state.agents.walkers.length > 260) state.agents.walkers.length = 260;
}

export function initializeStarterStats(state) {
  recomputeStats(state);
  recomputeStats(state);
  recomputeStats(state);
  state.stats.happiness = state.stats.targetHappiness ?? state.stats.happiness;
  recomputeStats(state);
  state.stats.happiness = state.stats.targetHappiness ?? state.stats.happiness;
}
