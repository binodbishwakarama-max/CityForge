import { TILE, LINE_COLORS, LINE_COLOR_NAMES } from './constants.js';
import { uid, clamp, samplePolyline } from './util.js';
import { nextRand } from './rng.js';
import {
  bestAdjacentRoad, getStation, getBuilding, getLine, hasAdjacentRoad, setTile, tileRaw,
} from './grid.js';
import { findRoadPath } from './pathfinding.js';
import { spawnWalkerToBuilding, MAX_TRAIN_PASSENGERS } from './spawn.js';

export function createTrain() {
  return {
    state: 'dwell',
    from: 0,
    to: 1,
    dir: 1,
    t: 0,
    dwell: 1.1,
    needsService: true,
    passengers: [],
    x: 0,
    y: 0,
  };
}

export function createLine(state, stationIds, opts = {}) {
  const idx = state.nextLineNum - 1;
  const id = uid('l');
  const line = {
    id,
    index: idx,
    color: LINE_COLORS[idx % LINE_COLORS.length],
    colorName: LINE_COLOR_NAMES[idx % LINE_COLOR_NAMES.length],
    stations: stationIds.slice(),
    train: createTrain(),
    ridershipToday: 0,
    ridershipTotal: 0,
    builtDay: state.clock.day,
    open: true,
  };
  for (const sid of stationIds) {
    const st = getStation(state, sid);
    if (st && !st.lineIds.includes(id)) st.lineIds.push(id);
  }
  state.lines.push(line);
  state.nextLineNum += 1;
  state.built.lines += 1;
  rebuildLineTrack(state, line);
  const first = getStation(state, stationIds[0]);
  if (first) {
    line.train.x = first.x;
    line.train.y = first.y;
  }
  return line;
}

function tilePathLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return Math.max(1, len);
}

// Elevated monorail runs above the road network between each pair of stations.
export function rebuildLineTrack(state, line) {
  const segs = [];
  for (let i = 0; i < line.stations.length - 1; i++) {
    const a = getStation(state, line.stations[i]);
    const b = getStation(state, line.stations[i + 1]);
    if (!a || !b) continue;
    const ra = bestAdjacentRoad(state, a.x, a.y);
    const rb = bestAdjacentRoad(state, b.x, b.y);
    let pts = null;
    if (ra && rb) {
      const roadPath = findRoadPath(state, ra.x, ra.y, rb.x, rb.y, { congestionWeight: 0 });
      if (roadPath) pts = [{ x: a.x, y: a.y }, ...roadPath.map((p) => ({ x: p.x, y: p.y })), { x: b.x, y: b.y }];
    }
    if (!pts) pts = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
    const clean = [];
    for (const p of pts) {
      const last = clean[clean.length - 1];
      if (!last || last.x !== p.x || last.y !== p.y) clean.push(p);
    }
    segs.push({ pts: clean, len: tilePathLength(clean) });
  }
  line.track = segs;
}

export function refreshLineTracks(state) {
  for (const line of state.lines) rebuildLineTrack(state, line);
}

export function lineCost(stationCount) {
  return 1400 + 120 * Math.max(0, stationCount);
}

export function deleteLine(state, line) {
  if (!line) return;
  const i = state.lines.indexOf(line);
  if (i >= 0) state.lines.splice(i, 1);
  for (const sid of line.stations) {
    const st = getStation(state, sid);
    if (st) st.lineIds = st.lineIds.filter((id) => id !== line.id);
  }
  for (const st of state.stations) cleanWaiting(state, st);
}

export function deleteStation(state, station) {
  if (!station) return;
  const i = state.stations.indexOf(station);
  if (i >= 0) state.stations.splice(i, 1);
  if (tileRaw(state, station.x, station.y) === TILE.STATION) setTile(state, station.x, station.y, TILE.GRASS);
  const touching = state.lines.filter((l) => l.stations.includes(station.id));
  for (const line of touching) {
    if (line.train) line.train.passengers = [];
    line.stations = line.stations.filter((id) => id !== station.id);
    if (line.stations.length < 2) {
      deleteLine(state, line);
    } else {
      line.train = createTrain();
      const first = getStation(state, line.stations[0]);
      if (first) {
        line.train.x = first.x;
        line.train.y = first.y;
      }
      line.open = line.stations.every((sid) => {
        const st = getStation(state, sid);
        return st && st.active;
      });
      rebuildLineTrack(state, line);
    }
  }
  for (const l of state.lines) {
    for (const sid of l.stations) {
      const st = getStation(state, sid);
      if (st) st.lineIds = st.lineIds.filter((id) => id !== l.id);
    }
  }
  for (const l of state.lines) {
    for (const sid of l.stations) {
      const st = getStation(state, sid);
      if (st && !st.lineIds.includes(l.id)) st.lineIds.push(l.id);
    }
  }
}

function cleanWaiting(state, station) {
  if (!station) return;
  station.waiting = station.waiting.filter((item) => {
    const dest = getStation(state, item.destStationId);
    if (!dest || !dest.active) return false;
    const served = state.lines.some((l) => l.open && l.stations.includes(station.id) && l.stations.includes(dest.id));
    return served;
  });
}

export function activeTransitStations(state) {
  return state.stations.filter((s) => s.active && s.lineIds.some((id) => {
    const l = getLine(state, id);
    return l && l.open && l.stations.length >= 2;
  }));
}

// Find a direct-line transit route for a trip between two buildings.
// Returns { lineId, fromStationId, toStationId, fromPath, toPath } or null.
export function findTransitRoute(state, origin, dest, maxWalk = 8) {
  if (!state.lines.length || !state.stations.length) return null;
  if (!hasAdjacentRoad(state, origin.x, origin.y) || !hasAdjacentRoad(state, dest.x, dest.y)) return null;
  const originRoad = bestAdjacentRoad(state, origin.x, origin.y);
  const destRoad = bestAdjacentRoad(state, dest.x, dest.y);
  if (!originRoad || !destRoad) return null;

  const candidates = [];
  for (const line of state.lines) {
    if (!line.open || line.stations.length < 2) continue;
    const sts = line.stations.map((id) => getStation(state, id)).filter((s) => s && s.active && hasAdjacentRoad(state, s.x, s.y));
    if (sts.length < 2) continue;
    for (const from of sts) {
      const df = Math.hypot(from.x - origin.x, from.y - origin.y);
      if (df > maxWalk) continue;
      for (const to of sts) {
        if (to.id === from.id) continue;
        const dt = Math.hypot(to.x - dest.x, to.y - dest.y);
        if (dt > maxWalk) continue;
        // Stations adjacent to the origin/destination building shouldn't exist on the same tile,
        // but a short walking leg is fine.
        candidates.push({ lineId: line.id, from, to, score: df + dt });
      }
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.score - b.score);
  for (let i = 0; i < Math.min(candidates.length, 8); i++) {
    const c = candidates[i];
    const fromRoad = bestAdjacentRoad(state, c.from.x, c.from.y);
    const toRoad = bestAdjacentRoad(state, c.to.x, c.to.y);
    if (!fromRoad || !toRoad) continue;
    const fromPath = findRoadPath(state, originRoad.x, originRoad.y, fromRoad.x, fromRoad.y, { congestionWeight: 0 });
    if (!fromPath) continue;
    const toPath = findRoadPath(state, toRoad.x, toRoad.y, destRoad.x, destRoad.y, { congestionWeight: 0 });
    if (!toPath) continue;
    return {
      lineId: c.lineId,
      fromStationId: c.from.id,
      toStationId: c.to.id,
      fromPath,
      toPath,
    };
  }
  return null;
}

function stationRoad(state, st) {
  return st ? bestAdjacentRoad(state, st.x, st.y) : null;
}

function serviceStation(state, line, station, dt) {
  const train = line.train;
  // Drop passengers whose destination is this station.
  if (train.passengers.length > 0) {
    const staying = [];
    for (const p of train.passengers) {
      if (p.destStationId === station.id) {
        const destB = getBuilding(state, p.destBuildingId);
        let spawned = null;
        if (destB) {
          const startRoad = stationRoad(state, station);
          spawned = spawnWalkerToBuilding(state, startRoad, destB, { tripKind: p.tripKind });
        }
        if (!spawned) state.stats.tripsToday.failed += 1;
      } else {
        staying.push(p);
      }
    }
    train.passengers = staying;
  }
  cleanWaiting(state, station);
  // Board waiting passengers heading to another station on this line.
  const remaining = [];
  let onBoard = train.passengers.length;
  for (const item of station.waiting) {
    const destOnLine = line.stations.includes(item.destStationId) && item.destStationId !== station.id;
    const dest = getStation(state, item.destStationId);
    if (destOnLine && dest && dest.active && onBoard < MAX_TRAIN_PASSENGERS) {
      train.passengers.push(item);
      onBoard += 1;
      line.ridershipToday += 1;
      line.ridershipTotal += 1;
      state.stats.tripsToday.transit += item.group || 1;
    } else {
      remaining.push(item);
    }
  }
  station.waiting = remaining;
}

function segmentLength(a, b) {
  return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
}

export function updateTransit(state, dt) {
  for (const line of state.lines) {
    const sts = line.stations.map((id) => getStation(state, id));
    const valid = sts.length >= 2 && sts.every(Boolean);
    if (!valid) {
      line.open = false;
      continue;
    }
    // A line whose station lost road access pauses service until the road returns.
    line.open = sts.every((s) => s.active && hasAdjacentRoad(state, s.x, s.y));
    const train = line.train;
    if (!line.open) {
      // Trains hold at their station; nobody boards while the line is disrupted.
      train.state = 'dwell';
      train.dwell = Math.max(train.dwell, 0.4);
      const hold = sts[clamp(train.from, 0, sts.length - 1)];
      train.x = hold.x;
      train.y = hold.y;
      continue;
    }
    if (!line.track || line.track.length !== sts.length - 1) rebuildLineTrack(state, line);
    const clampIndex = (i) => clamp(i, 0, sts.length - 1);
    train.from = clampIndex(train.from);
    train.to = clampIndex(train.to);

    if (train.state === 'dwell') {
      if (train.needsService) {
        serviceStation(state, line, sts[train.from], dt);
        train.needsService = false;
      }
      train.dwell -= dt;
      train.x = sts[train.from].x;
      train.y = sts[train.from].y;
      if (train.dwell <= 0) {
        if (train.from >= sts.length - 1) train.dir = -1;
        else if (train.from <= 0) train.dir = 1;
        let to = train.from + train.dir;
        if (to < 0 || to >= sts.length) {
          train.dir *= -1;
          to = train.from + train.dir;
        }
        train.to = clampIndex(to);
        train.t = 0;
        train.state = 'moving';
      }
    } else {
      const seg = line.track[Math.min(train.from, train.to)];
      const len = seg?.len || 1;
      train.t += (dt * 7.2) / len;
      if (train.t >= 1) {
        train.t = 1;
        train.from = train.to;
        train.state = 'dwell';
        train.dwell = 2.5;
        train.needsService = true;
        train.x = sts[train.from].x;
        train.y = sts[train.from].y;
      } else if (seg) {
        const frac = train.to > train.from ? train.t : 1 - train.t;
        const p = samplePolyline(seg.pts, frac);
        train.x = p.x;
        train.y = p.y;
      }
    }
  }
}

export function trainPassengerCount(line) {
  return line?.train?.passengers?.length || 0;
}

// Re-label colors sequentially when lines change, so names stay tidy.
export function tidyLines(state) {
  // Intentionally left simple: existing line colors stay stable for recognition.
}
