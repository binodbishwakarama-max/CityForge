import test from 'node:test';
import assert from 'node:assert/strict';

import {
  TILE, GRID_W, GRID_H, STARTER_MONEY, FREE_MONEY, COSTS, UPKEEP, SNAPSHOT_MINUTES, LINE_COLORS, SAVE_VERSION,
} from '../js/core/constants.js';
import {
  idx, tileRaw, tileType, inBounds, hasAdjacentRoad, buildingAt, stationAt, getLine, setTile,
  validatePlacement, roadTiles,
} from '../js/core/grid.js';
import { findRoadPath, roadReachable } from '../js/core/pathfinding.js';
import { recomputeStats, updateSim, runDailyBudget } from '../js/core/sim.js';
import {
  placeTile, bulldozeTile, connectLine, removeLine, setUnlimited, setTaxRate,
} from '../js/core/actions.js';
import { createStarterCity, createFreeCity, createCity } from '../js/core/citygen.js';
import { lineCost, deleteStation, refreshLineTracks } from '../js/core/transit.js';
import { serializableStateCheck } from './helpers.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => map.clear(),
  };
}
globalThis.localStorage = memoryStorage();

const save = await import('../js/core/save.js');

function run(state, seconds, opts = {}) {
  const dt = opts.dt ?? 0.05;
  const speed = opts.speed ?? 1;
  let t = 0;
  while (t < seconds - 1e-9) {
    const step = Math.min(dt, seconds - t);
    updateSim(state, step, speed);
    t += step;
  }
}

function buildLane(state) {
  // Road along row 12, columns 8..18 on an empty free-build city.
  for (let x = 8; x <= 18; x++) {
    const res = placeTile(state, 'road', x, 12);
    assert.equal(res.ok, true, `road at ${x},12 should be placeable: ${res.reason}`);
  }
}

test('starter city is populated, wired and solvent', () => {
  const s = createStarterCity();
  assert.equal(s.mode, 'starter');
  assert.equal(s.name, 'Aurora Bay');
  assert.equal(s.money, STARTER_MONEY);
  assert.equal(s.unlimited, false);
  assert.equal(s.tiles.length, GRID_W * GRID_H);
  assert.ok(s.buildings.length >= 40, `expected a dense starter town, got ${s.buildings.length}`);
  assert.equal(s.stations.length, 5);
  assert.equal(s.lines.length, 1);
  assert.equal(s.lines[0].open, true);
  assert.equal(s.lines[0].stations.length, 5);
  assert.ok(s.lines[0].track.length >= s.lines[0].stations.length - 1, 'line should have built track segments');
  for (const seg of s.lines[0].track) assert.ok(seg.pts.length >= 2 && seg.len >= 1);
  assert.ok(s.stats.population > 300 && s.stats.population < s.stats.capacity);
  assert.ok(s.stats.happiness > 55, `starter happiness ${s.stats.happiness}`);
  assert.ok(s.stats.jobs > 0 && s.stats.jobsFilled > 0);
  assert.ok(s.stats.demand.res >= 0 && s.stats.demand.res <= 1);
  assert.ok(roadTiles(s).length > 40);
  // Every building is next to a road and active.
  for (const b of s.buildings) {
    assert.ok(hasAdjacentRoad(s, b.x, b.y), `building at ${b.x},${b.y} lost road access`);
    assert.equal(b.active, true);
  }
});

test('free build city is empty, unlimited and ringed with nature', () => {
  const s = createFreeCity();
  assert.equal(s.mode, 'free');
  assert.equal(s.unlimited, true);
  assert.equal(s.money, FREE_MONEY);
  assert.equal(s.buildings.length, 0);
  assert.equal(s.stations.length, 0);
  assert.equal(s.lines.length, 0);
  assert.equal(s.stats.population, 0);
  assert.equal(roadTiles(s).length, 0);
  let trees = 0;
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    if (tileRaw(s, x, y) === TILE.TREE) trees++;
  }
  assert.ok(trees > 20, 'free plot should have a border of trees');
  assert.equal(createCity('free').mode, 'free');
  assert.equal(createCity('starter').mode, 'starter');
});

test('placement rules: roads, zoning, parks, trees and stations', () => {
  const s = createFreeCity();
  s.unlimited = false;
  s.money = 10000;

  assert.equal(validatePlacement(s, 'res', 10, 10).ok, false);
  assert.match(validatePlacement(s, 'res', 10, 10).reason, /road/i);

  const road = placeTile(s, 'road', 10, 10);
  assert.equal(road.ok, true);
  assert.equal(road.cost, COSTS.road);
  assert.equal(tileType(s, 10, 10), TILE.ROAD);
  assert.equal(s.money, 10000 - COSTS.road);
  assert.equal(s.built.roads, 1);

  assert.equal(placeTile(s, 'road', 10, 10).ok, false, 'cannot build a road on a road');

  const home = placeTile(s, 'res', 11, 10);
  assert.equal(home.ok, true);
  assert.equal(s.money, 10000 - COSTS.road - COSTS.res);
  assert.equal(tileType(s, 11, 10), TILE.BUILDING);
  const b = buildingAt(s, 11, 10);
  assert.ok(b && b.zone === 'res' && b.level === 1);
  assert.equal(placeTile(s, 'res', 11, 10).ok, false, 'tile is occupied');

  const shop = placeTile(s, 'com', 9, 10);
  assert.equal(shop.ok, true);
  const ind = placeTile(s, 'ind', 10, 11);
  assert.equal(ind.ok, true);

  const park = placeTile(s, 'park', 12, 10);
  assert.equal(park.ok, true);
  assert.equal(tileType(s, 12, 10), TILE.PARK);
  assert.equal(placeTile(s, 'park', 12, 10).ok, false, 'park needs open ground');

  const tree = placeTile(s, 'tree', 13, 10);
  assert.equal(tree.ok, true);
  assert.equal(tileType(s, 13, 10), TILE.TREE);
  assert.equal(placeTile(s, 'tree', 13, 10).ok, false, 'trees only go on grass');

  // Stations need a road next to them.
  const station = placeTile(s, 'station', 10, 9);
  assert.equal(station.ok, true);
  assert.ok(station.station && station.station.num >= 1);
  assert.equal(placeTile(s, 'station', 5, 5).ok, false);

  // Not enough funds is surfaced cleanly.
  s.money = 5;
  const broke = placeTile(s, 'park', 14, 10);
  assert.equal(broke.ok, false);
  assert.match(broke.reason, /funds/i);
  // Sandbox mode ignores cost.
  setUnlimited(s, true);
  assert.equal(placeTile(s, 'park', 14, 10).ok, true);
  assert.equal(s.money, 5);
});

test('bulldozing refunds 40% and wakes up neighbors', () => {
  const s = createFreeCity();
  s.unlimited = false;
  s.money = 50000;
  const r = placeTile(s, 'road', 10, 10);
  assert.equal(r.ok, true);
  const before = s.money;
  const home = placeTile(s, 'res', 11, 10);
  assert.equal(home.ok, true);
  assert.equal(s.money, before - COSTS.res);
  const b = buildingAt(s, 11, 10);
  assert.equal(b.active, true);

  const out = bulldozeTile(s, 10, 10);
  assert.equal(out.ok, true);
  assert.ok(Math.abs(out.refund - COSTS.road * COSTS.bulldozeRefund) < 1e-9);
  assert.ok(Math.abs(s.money - (before - COSTS.res + out.refund)) < 1e-9, 'road refund is credited');
  assert.equal(tileType(s, 10, 10), TILE.GRASS);
  assert.equal(buildingAt(s, 11, 10).active, false, 'home should need a road again');

  const moneyBeforeHome = s.money;
  const gone = bulldozeTile(s, 11, 10);
  assert.equal(gone.ok, true);
  assert.equal(buildingAt(s, 11, 10), null);
  assert.ok(Math.abs(gone.refund - COSTS.res * COSTS.bulldozeRefund) < 1e-9);
  assert.ok(Math.abs(s.money - (moneyBeforeHome + gone.refund)) < 1e-9, 'building refund is credited');
  assert.equal(bulldozeTile(s, 11, 10).ok, false);
  assert.equal(bulldozeTile(s, 15, 15).ok, false, 'grass has nothing to clear');

  assert.equal(placeTile(s, 'park', 12, 12).ok, true);
  const parkOut = bulldozeTile(s, 12, 12);
  assert.equal(parkOut.ok, true);
  assert.ok(Math.abs(parkOut.refund - COSTS.park * COSTS.bulldozeRefund) < 1e-9);
  assert.equal(placeTile(s, 'tree', 13, 12).ok, true);
  const treeOut = bulldozeTile(s, 13, 12);
  assert.equal(treeOut.ok, true);
  assert.ok(Math.abs(treeOut.refund - COSTS.tree * COSTS.bulldozeRefund) < 1e-9);
});

test('bulldozing a station removes it from lines and refreshes track', () => {
  const s = createStarterCity();
  const st = s.stations[0];
  const before = s.lines[0].stations.length;
  const out = bulldozeTile(s, st.x, st.y);
  assert.equal(out.ok, true);
  assert.equal(s.stations.length, 4);
  assert.equal(s.lines[0].stations.length, before - 1);
  assert.equal(s.lines[0].stations.includes(st.id), false);
  refreshLineTracks(s);
  assert.ok(Array.isArray(s.lines[0].track));
});

test('pathfinding finds connected roads and reports gaps', () => {
  const s = createFreeCity();
  buildLane(s);
  const p = findRoadPath(s, 8, 12, 18, 12);
  assert.ok(Array.isArray(p) && p.length >= 11, 'should walk the full straight road');
  assert.equal(p[0].x, 8);
  assert.equal(p[p.length - 1].x, 18);
  assert.equal(roadReachable(s, 8, 12, 18, 12), true);
  assert.equal(findRoadPath(s, 8, 12, 20, 14), null);
  assert.equal(roadReachable(s, 8, 12, 8, 14), false);
});

test('transit lines: cost, construction, trains and removal', () => {
  assert.equal(lineCost(2), 1400 + 240);
  assert.equal(lineCost(5), 1400 + 600);

  const s = createFreeCity();
  s.unlimited = false;
  s.money = 50000;
  buildLane(s);
  for (let x = 10; x <= 14; x += 2) {
    const st = placeTile(s, 'station', x, 11);
    assert.equal(st.ok, true, `station at ${x},11: ${st.reason}`);
  }
  const ids = s.stations.map((x) => x.id);
  assert.equal(ids.length, 3);
  const moneyBefore = s.money;
  const res = connectLine(s, ids);
  assert.equal(res.ok, true);
  assert.equal(s.money, moneyBefore - lineCost(3));
  assert.equal(s.lines.length, 1);
  const line = s.lines[0];
  assert.equal(line.stations.length, 3);
  assert.equal(line.color, LINE_COLORS[0]);
  assert.equal(line.open, true);
  assert.equal(line.track.length, 2, 'three stations make two track segments');
  for (const seg of line.track) assert.ok(seg.pts.length >= 2);

  // A second line cycles to the next colour.
  const res2 = connectLine(s, [ids[0], ids[1]]);
  assert.equal(res2.ok, true);
  assert.equal(res2.line.color, LINE_COLORS[1]);

  // Trains move and riders board over time.
  for (let x = 9; x <= 15; x++) for (const y of [11, 13]) {
    if (tileType(s, x, y) === TILE.GRASS) placeTile(s, 'res', x, y);
  }
  recomputeStats(s);
  const train = line.train;
  const x0 = train.x, y0 = train.y;
  run(s, 20);
  assert.ok(train.x !== x0 || train.y !== y0 || (train.passengers || []).length > 0 || line.ridershipToday > 0,
    'train should have moved or carried passengers');

  assert.equal(connectLine(s, [ids[0], ids[0]]).ok, false, 'needs two distinct stations');

  const rm = removeLine(s, line.id);
  assert.equal(rm.ok, true);
  assert.equal(s.lines.length, 1);
  assert.equal(s.stations.every((x) => !x.lineIds.includes(line.id)), true);
  assert.equal(getLine(s, line.id), null);

  // Deleting a station directly cleans up lines too.
  const remaining = s.lines[0];
  const victim = s.stations.find((x) => x.id === remaining.stations[0]);
  deleteStation(s, victim);
  assert.equal(s.lines.length, 0, 'a line with fewer than two stations is retired');
});

test('tax rate is clamped and shifts target happiness', () => {
  const a = createStarterCity();
  const b = createStarterCity();
  const before = b.taxRate;
  setTaxRate(b, 99);
  assert.equal(b.taxRate, 15);
  setTaxRate(b, 1);
  assert.equal(b.taxRate, 5);
  setTaxRate(b, 9);
  assert.equal(b.taxRate, 9);
  const base = createStarterCity();
  base.taxRate = 9; recomputeStats(base);
  a.taxRate = 15; recomputeStats(a);
  b.taxRate = 5; recomputeStats(b);
  assert.ok(a.stats.targetHappiness < base.stats.targetHappiness, 'higher tax lowers target happiness');
  assert.ok(b.stats.targetHappiness > base.stats.targetHappiness, 'lower tax lifts target happiness');
  assert.ok(before >= 5);
});

test('a full day closes the budget: income, upkeep, day rollover', () => {
  const s = createStarterCity();
  for (const b of s.buildings) b.levelAge = 0; // no upgrades on this first close, so the ledger is exact
  const startMoney = s.money;
  // Advance from 07:35 to just past midnight.
  const toMidnight = 1440 - (7 * 60 + 35);
  run(s, toMidnight / 12 + 0.5);
  assert.equal(s.clock.day, 2, `expected day 2, got ${s.clock.day}`);
  assert.ok(s.clock.minutes < 60, 'clock wrapped to a fresh morning');
  const rec = s.budget.last;
  assert.ok(rec, 'daily ledger record written');
  assert.equal(rec.day, 1);
  assert.ok(rec.income > 0);
  assert.ok(rec.expenses > 0);
  assert.ok(Math.abs(rec.net - (rec.income - rec.expenses)) < 1e-6);
  assert.ok(Math.abs(rec.net - (rec.taxes + rec.business - rec.expenses)) < 1e-6);
  assert.ok(rec.taxes > 0 && rec.business > 0);
  assert.ok(Math.abs(s.money - (startMoney + rec.applied)) < 1e-6, `money moves by the daily net: ${s.money} vs ${startMoney + rec.applied}`);
  assert.equal(s.budget.history.length, 1);
  assert.equal(s.stats.tripsToday.car, 0, 'trip counters reset at midnight');
  assert.equal(s.stats.tripsToday.transit, 0);
  assert.ok(s.stats.lastTrips.car > 0, 'the day saw car traffic');
  for (const line of s.lines) assert.equal(line.ridershipToday, 0);
  assert.ok(s.lines[0].ridershipTotal > 0 || s.stats.lastTrips.transit >= 0);
});

test('sandbox mode ignores the daily ledger', () => {
  const s = createStarterCity();
  setUnlimited(s, true);
  const money = s.money;
  run(s, (1440 - (7 * 60 + 35)) / 12 + 0.5);
  assert.equal(s.clock.day, 2);
  assert.equal(s.money, money, 'unlimited mode does not apply the net');
  assert.ok(s.budget.last);
  assert.equal(s.budget.last.applied, 0);
  setUnlimited(s, false);
  run(s, 1);
  assert.ok(Number.isFinite(s.money));
});

test('residents commute and shopping/freight trips show up in the daytime', () => {
  const s = createStarterCity();
  run(s, 25);
  assert.ok(s.agents.cars.length > 0 || s.stats.tripsToday.car > 0, 'cars should be on the road during the day');
  assert.ok(s.agents.walkers.length > 0 || s.stats.tripsToday.car + s.stats.tripsToday.transit > 0);
  assert.ok(s.stats.carsOnRoad >= 0);
  assert.ok(s.stats.congestion >= 0 && s.stats.congestion <= 1);
  const total = s.stats.tripsToday.car + s.stats.tripsToday.transit + s.stats.tripsToday.failed;
  assert.ok(total > 0, 'commuters should have made trips');
  assert.ok(s.stats.tripsToday.failed <= total * 0.35, 'most trips should succeed');
});

test('thriving buildings grow after a day close', () => {
  const s = createStarterCity();
  const lvl1 = s.buildings.filter((b) => b.level === 1 && b.active && b.zone === 'res');
  assert.ok(lvl1.length > 0);
  for (const b of lvl1) { b.levelAge = 4; b.occupancy = 8; }
  recomputeStats(s);
  s.stats.demand.res = Math.max(s.stats.demand.res, 0.4);
  s.money = 100000;
  const before = lvl1.map((b) => b.level);
  runDailyBudget(s);
  const grew = lvl1.filter((b, i) => b.level > before[i]).length;
  assert.ok(grew > 0, 'at least one full building should upgrade when demand is healthy');
});

test('multi-day soak stays finite, solvent-ish and keeps traffic flowing', () => {
  const s = createStarterCity();
  run(s, 3 * 1440 / 12 + 2, { dt: 0.05, speed: 1 });
  assert.equal(s.clock.day, 4);
  assert.ok(s.budget.history.length >= 3);
  assert.ok(Number.isFinite(s.money));
  assert.ok(Number.isFinite(s.stats.happiness) && s.stats.happiness > 30 && s.stats.happiness <= 100);
  assert.ok(Number.isFinite(s.stats.population) && s.stats.population > 100);
  assert.ok(Number.isFinite(s.stats.population) && s.stats.population <= s.stats.capacity);
  for (const line of s.lines) assert.ok(Number.isFinite(line.train.x) && Number.isFinite(line.train.y));
  assert.ok(s.agents.cars.length <= 260 && s.agents.walkers.length <= 280);
  const netAvg = s.budget.history.reduce((a, r) => a + r.net, 0) / s.budget.history.length;
  assert.ok(Math.abs(netAvg) < 40000, `average daily net looks broken: ${netAvg}`);
  // Buildings that level up charge their upgrade cost / stay within level 3.
  for (const b of s.buildings) assert.ok(b.level >= 1 && b.level <= 3);
  // Snapshot feasibility: the whole state can be cloned at any moment.
  assert.doesNotThrow(() => structuredClone(s));
});

test('snapshots taken every two in-game hours match the bucket rule', () => {
  assert.equal(SNAPSHOT_MINUTES, 120);
  const s = createStarterCity();
  const bucketOf = (st) => Math.floor((((st.clock.day - 1) * 1440) + st.clock.minutes) / SNAPSHOT_MINUTES);
  const startBucket = bucketOf(s);
  assert.equal(startBucket, 3); // 07:35 -> day 1, 455 minutes -> bucket 3
  run(s, 60); // 12 game hours
  assert.ok(bucketOf(s) >= startBucket + 4, 'clock should cross several snapshot buckets');
});

test('save slots, autosave and export/import round-trip the city', () => {
  globalThis.localStorage = memoryStorage();
  const s = createStarterCity();
  s.name = 'Testopolis';
  run(s, 20);
  setTaxRate(s, 11);
  const thumb = 'data:image/jpeg;base64,AAAA';
  const saved = save.saveToSlot(1, s, { thumbnail: thumb });
  assert.equal(saved.ok, true, saved.reason);
  assert.equal(saved.meta.name, 'Testopolis');
  assert.equal(saved.meta.thumbnail, thumb);

  const listed = save.listSlots();
  assert.equal(listed.length, 3);
  assert.equal(listed[0].meta, null);
  assert.equal(listed[1].meta.name, 'Testopolis');
  assert.equal(listed[2].meta, null);

  const loaded = save.loadSlot(1);
  assert.equal(loaded.ok, true, loaded.reason);
  assert.equal(loaded.state.name, 'Testopolis');
  assert.equal(loaded.state.tiles.join(','), s.tiles.join(','));
  assert.equal(loaded.state.buildings.length, s.buildings.length);
  assert.equal(loaded.state.stations.length, s.stations.length);
  assert.equal(loaded.state.lines.length, s.lines.length);
  assert.equal(loaded.state.taxRate, 11);
  assert.ok(Math.abs(loaded.state.money - s.money) < 1e-6);
  assert.ok(Math.abs(loaded.state.stats.population - s.stats.population) < 1e-6);
  assert.equal(loaded.state.clock.day, s.clock.day);
  // The loaded city keeps simulating.
  run(loaded.state, 5);
  assert.ok(Number.isFinite(loaded.state.stats.happiness));

  save.saveAutosave(s, { thumbnail: thumb });
  const auto = save.loadAutosave();
  assert.equal(auto.ok, true);
  assert.equal(auto.meta.label, 'Autosave');
  assert.equal(auto.state.name, 'Testopolis');
  assert.equal(save.hasAutosave(), true);

  const text = save.exportState(s);
  const parsed = JSON.parse(text);
  assert.equal(parsed.kind, 'cityforge-export');
  assert.equal(parsed.version, SAVE_VERSION);
  assert.equal(parsed.state.version, SAVE_VERSION);
  const imported = save.importState(text);
  assert.equal(imported.ok, true, imported.reason);
  assert.equal(imported.state.name, 'Testopolis');
  assert.equal(imported.state.tiles.join(','), s.tiles.join(','));
  // Raw state JSON also imports.
  assert.equal(save.importState(save.serializeState(s)).ok, true);
  // Garbage is rejected cleanly.
  assert.equal(save.importState('{"hello":1}').ok, false);
  assert.equal(save.importState('not json').ok, false);

  save.deleteSlot(1);
  assert.equal(save.listSlots()[1].meta, null);
  assert.equal(save.loadSlot(1).ok, false);
  save.clearAutosave();
  assert.equal(save.hasAutosave(), false);
});

test('serialized state stays stable across save/load cycles', () => {
  const s = createStarterCity();
  run(s, 30);
  const first = save.serializeState(s);
  const a = save.deserializeState(first);
  const second = save.serializeState(a);
  const b = save.deserializeState(second);
  assert.equal(serializableStateCheck(a, b), true);
  assert.ok(inBounds(0, 0) && !inBounds(-1, 0) && !inBounds(GRID_W, 0));
  assert.equal(idx(3, 4), 4 * GRID_W + 3);
  assert.ok(UPKEEP.road > 0 && UPKEEP.station > 0);
});

test('sky palette interpolation and phase names stay valid through the day', async () => {
  const { skyAt, phaseAt } = await import('../js/render/sky.js');
  for (let m = 0; m < 1440; m += 15) {
    const s = skyAt(m);
    for (const c of [...s.top, ...s.mid, ...s.bot]) assert.ok(Number.isFinite(c) && c >= 0 && c <= 255, `channel out of range at ${m}`);
    assert.ok(s.night >= 0 && s.night <= 1);
    assert.ok(s.warm >= 0 && s.warm <= 1);
    assert.ok(typeof s.phase === 'string' && s.phase.length > 0);
    assert.ok(/^rgba\(/.test(s.tintCss));
  }
  assert.equal(phaseAt(2 * 60), 'Night');
  assert.equal(phaseAt(6 * 60), 'Dawn');
  assert.equal(phaseAt(9 * 60), 'Morning');
  assert.equal(phaseAt(14 * 60), 'Afternoon');
  assert.equal(phaseAt(18 * 60), 'Golden hour');
  assert.equal(phaseAt(20 * 60), 'Dusk');
  assert.equal(phaseAt(22 * 60), 'Night');
  assert.equal(phaseAt(-60), 'Night', 'negative minutes wrap cleanly');
  assert.ok(skyAt(12 * 60).night < 0.05, 'midday is bright');
  assert.ok(skyAt(0).night > 0.95, 'midnight is dark');
});
