import { GRID_W, GRID_H, TILE } from './constants.js';
import { idx, inBounds, isRoad, tileRaw } from './grid.js';

class MinHeap {
  constructor() {
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  push(node, priority) {
    const items = this.items;
    items.push({ node, priority });
    let i = items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (items[p].priority <= items[i].priority) break;
      [items[p], items[i]] = [items[i], items[p]];
      i = p;
    }
  }
  pop() {
    const items = this.items;
    if (items.length === 0) return null;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let s = i;
        if (l < items.length && items[l].priority < items[s].priority) s = l;
        if (r < items.length && items[r].priority < items[s].priority) s = r;
        if (s === i) break;
        [items[s], items[i]] = [items[i], items[s]];
        i = s;
      }
    }
    return top.node;
  }
}

const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];

/**
 * A* across the road network. Positions are tile coordinates.
 * options.congestionWeight adds current road load to step cost so drivers can
 * route around jams. Returns an array of {x, y} including start and goal.
 */
export function findRoadPath(state, sx, sy, gx, gy, options = {}) {
  if (!inBounds(sx, sy) || !inBounds(gx, gy)) return null;
  if (tileRaw(state, sx, sy) !== TILE.ROAD || tileRaw(state, gx, gy) !== TILE.ROAD) return null;
  if (sx === gx && sy === gy) return [{ x: sx, y: sy }];

  const w = options.congestionWeight ?? 0.55;
  const load = state.roadLoad || [];
  const total = GRID_W * GRID_H;
  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const came = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const start = idx(sx, sy);
  const goal = idx(gx, gy);
  const heap = new MinHeap();

  const heuristic = (x, y) => Math.abs(x - gx) + Math.abs(y - gy);

  gScore[start] = 0;
  fScore[start] = heuristic(sx, sy);
  heap.push(start, fScore[start]);
  let guard = 0;

  while (heap.size > 0 && guard++ < 8000) {
    const cur = heap.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === goal) break;
    const cx = cur % GRID_W;
    const cy = (cur / GRID_W) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (!inBounds(nx, ny)) continue;
      if (!isRoad(state, nx, ny)) continue;
      const ni = idx(nx, ny);
      if (closed[ni]) continue;
      const stepCost = 1 + w * (load[ni] || 0);
      const tentative = gScore[cur] + stepCost;
      if (tentative < gScore[ni]) {
        came[ni] = cur;
        gScore[ni] = tentative;
        fScore[ni] = tentative + heuristic(nx, ny);
        heap.push(ni, fScore[ni]);
      }
    }
  }

  if (came[goal] === -1) return null;
  const path = [];
  let cur = goal;
  let safety = 0;
  while (cur !== -1 && safety++ < 4000) {
    path.push({ x: cur % GRID_W, y: (cur / GRID_W) | 0 });
    if (cur === start) break;
    cur = came[cur];
  }
  path.reverse();
  if (path[0].x !== sx || path[0].y !== sy) return null;
  return path;
}

// Plain BFS distance over roads, used for connectivity/coverage checks.
export function roadReachable(state, sx, sy, gx, gy) {
  if (!isRoad(state, sx, sy) || !isRoad(state, gx, gy)) return false;
  if (sx === gx && sy === gy) return true;
  const seen = new Uint8Array(GRID_W * GRID_H);
  const queue = new Int32Array(GRID_W * GRID_H);
  let head = 0;
  let tail = 0;
  const start = idx(sx, sy);
  queue[tail++] = start;
  seen[start] = 1;
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % GRID_W;
    const cy = (cur / GRID_W) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (!inBounds(nx, ny) || !isRoad(state, nx, ny)) continue;
      const ni = idx(nx, ny);
      if (seen[ni]) continue;
      if (nx === gx && ny === gy) return true;
      seen[ni] = 1;
      queue[tail++] = ni;
    }
  }
  return false;
}

// Connected components of the road network, for diagnostics.
export function roadComponents(state) {
  const seen = new Uint8Array(GRID_W * GRID_H);
  const comps = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (!isRoad(state, x, y)) continue;
      const start = idx(x, y);
      if (seen[start]) continue;
      const comp = [];
      const queue = [start];
      seen[start] = 1;
      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        const cx = cur % GRID_W;
        const cy = (cur / GRID_W) | 0;
        comp.push(cur);
        for (let d = 0; d < 4; d++) {
          const nx = cx + DX[d];
          const ny = cy + DY[d];
          if (!inBounds(nx, ny) || !isRoad(state, nx, ny)) continue;
          const ni = idx(nx, ny);
          if (!seen[ni]) {
            seen[ni] = 1;
            queue.push(ni);
          }
        }
      }
      comps.push(comp);
    }
  }
  return comps;
}
