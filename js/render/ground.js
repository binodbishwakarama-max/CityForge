// Pre-rendered ground layer: terrain, roads, parks, lots + a separate layer of
// warm light pools used after dark.
import { GRID_W, GRID_H, TILE } from '../core/constants.js';
import { hash2 } from '../core/util.js';

export const GROUND = { x0: -1064, y0: -44, w: 2128, h: 1092, ss: 1.5 };
const HW = 32, HH = 16;
const TAU = Math.PI * 2;

function diamondPath(c, cx, cy, s = 1) {
  c.beginPath();
  c.moveTo(cx, cy - HH * s);
  c.lineTo(cx + HW * s, cy);
  c.lineTo(cx, cy + HH * s);
  c.lineTo(cx - HW * s, cy);
  c.closePath();
}

function fillDiamond(c, cx, cy, s, fill, stroke = null, lw = 1) {
  diamondPath(c, cx, cy, s);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}

function radial(c, x, y, r, color, inner) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, color);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function tileCorners(cx, cy) {
  return {
    T: [cx, cy - HH], R: [cx + HW, cy], B: [cx, cy + HH], L: [cx - HW, cy],
  };
}

function lerp2(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

const GRASS = ['#9fae73', '#a4b378', '#9aa96e', '#a8b67d'];
const DIRS = [
  { dx: 0, dy: -1, e1: 'T', e2: 'R' },
  { dx: 1, dy: 0, e1: 'R', e2: 'B' },
  { dx: 0, dy: 1, e1: 'B', e2: 'L' },
  { dx: -1, dy: 0, e1: 'L', e2: 'T' },
];

function drawGrassDetails(c, cx, cy, x, y, seed, lush = 0) {
  const n = 3 + Math.floor(hash2(x, y, seed + 3) * 3);
  for (let i = 0; i < n; i++) {
    const h1 = hash2(x * 5 + i, y * 9 + 1, seed + 41);
    const h2 = hash2(x * 7 + 2, y * 3 + i, seed + 43);
    const px = cx + (h1 - 0.5) * 44;
    const py = cy + (h2 - 0.5) * 20;
    const g = (h1 + h2) % 1;
    if (g < 0.62 + lush * 0.2) {
      c.strokeStyle = 'rgba(64,88,48,0.26)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(px - 1.6, py - 2.4);
      c.lineTo(px, py);
      c.lineTo(px + 1.2, py - 2.8);
      c.stroke();
    } else {
      const cols = ['#fff5e0', '#ffd98a', '#f4a988', '#f7e9b8'];
      c.fillStyle = cols[Math.floor(h3(x, y, i, seed) * cols.length)];
      c.beginPath();
      c.arc(px, py, 1.15, 0, TAU);
      c.fill();
    }
  }
}

function h3(x, y, i, seed) {
  return hash2(x * 13 + i * 7, y * 11 + i * 3, seed + 77);
}

function drawPark(c, cx, cy, x, y, seed) {
  const r1 = hash2(x, y, seed + 201);
  fillDiamond(c, cx, cy, 1, r1 < 0.5 ? '#90b16f' : '#97b574');
  fillDiamond(c, cx, cy, 0.84, 'rgba(255,255,255,0.07)');
  // meandering footpath
  c.strokeStyle = '#e8d8b6';
  c.lineWidth = 5.2;
  c.lineCap = 'round';
  c.beginPath();
  const dir = hash2(x, y, seed + 202) < 0.5 ? 1 : -1;
  c.moveTo(cx - 20 * dir, cy + 5 * dir);
  c.quadraticCurveTo(cx - 4 * dir, cy - 8 * dir, cx + 3, cy + 1);
  c.quadraticCurveTo(cx + 9 * dir, cy + 7 * dir, cx + 21 * dir, cy - 4 * dir);
  c.stroke();
  c.strokeStyle = 'rgba(150,120,80,0.25)';
  c.lineWidth = 1;
  c.setLineDash([2, 4]);
  c.stroke();
  c.setLineDash([]);
  // shrub clusters
  const bushes = [[-17, -2, 5.4], [16, 3, 4.6], [-6, 7, 4], [11, -5, 4.2]];
  for (let i = 0; i < bushes.length; i++) {
    const [dx, dy, br] = bushes[i];
    if (hash2(x * 3 + i, y * 5 + 2, seed + 207) < 0.28) continue;
    const bx = cx + dx * (r1 < 0.5 ? 1 : -1), by = cy + dy;
    c.fillStyle = 'rgba(38,54,36,0.2)';
    c.beginPath(); c.ellipse(bx + 2, by + 2.5, br * 1.05, br * 0.55, 0, 0, TAU); c.fill();
    c.fillStyle = i % 2 ? '#6f9759' : '#7aa35f';
    c.beginPath(); c.arc(bx, by, br * 0.66, 0, TAU); c.fill();
    c.fillStyle = '#8cb16c';
    c.beginPath(); c.arc(bx - br * 0.24, by - br * 0.2, br * 0.36, 0, TAU); c.fill();
  }
  // flowers
  for (let i = 0; i < 4; i++) {
    const h1 = h3(x, y, i, seed);
    const h2 = hash2(x + i * 3, y + i * 5, seed + 211);
    const fx = cx + (h1 - 0.5) * 36, fy = cy + (h2 - 0.5) * 14;
    c.fillStyle = ['#ffe2a0', '#ffb59e', '#fff6e6'][i % 3];
    c.beginPath(); c.arc(fx, fy, 1.25, 0, TAU); c.fill();
  }
  // outline
  diamondPath(c, cx, cy, 0.97);
  c.strokeStyle = 'rgba(54,74,44,0.28)';
  c.lineWidth = 1;
  c.stroke();
}

function drawLot(c, cx, cy) {
  fillDiamond(c, cx, cy, 1, '#b7a888');
  fillDiamond(c, cx, cy, 0.8, '#c8b999');
  diamondPath(c, cx, cy, 0.8);
  c.strokeStyle = 'rgba(88,70,50,0.22)';
  c.lineWidth = 1;
  c.stroke();
  // tiny pebbles
  c.fillStyle = 'rgba(90,72,54,0.22)';
  c.fillRect(cx - 14, cy + 4, 1.4, 1.4);
  c.fillRect(cx + 10, cy - 2, 1.2, 1.2);
  c.fillRect(cx + 2, cy + 8, 1.1, 1.1);
}

function drawStationPad(c, cx, cy) {
  fillDiamond(c, cx, cy, 1, '#d9ccb5');
  fillDiamond(c, cx, cy, 0.88, '#e6dac6');
  // paving grid
  c.save();
  diamondPath(c, cx, cy, 0.88);
  c.clip();
  c.strokeStyle = 'rgba(120,100,76,0.2)';
  c.lineWidth = 0.9;
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(cx + i * 11 - 20, cy - 12 + i * 5.5 + 6);
    c.lineTo(cx + i * 11 + 20, cy + 12 + i * 5.5 + 6);
    c.stroke();
    c.beginPath();
    c.moveTo(cx + i * 11 + 20, cy - 12 + i * 5.5 + 6);
    c.lineTo(cx + i * 11 - 20, cy + 12 + i * 5.5 + 6);
    c.stroke();
  }
  c.restore();
  diamondPath(c, cx, cy, 0.98);
  c.strokeStyle = 'rgba(90,72,52,0.3)';
  c.lineWidth = 1;
  c.stroke();
}

function drawRoad(c, lc, cx, cy, x, y, state, seed, info) {
  const k = tileCorners(cx, cy);
  const center = [cx, cy];
  const r = hash2(x, y, seed + 301);
  fillDiamond(c, cx, cy, 1, r < 0.5 ? '#4d4b54' : '#504e58');
  // faint asphalt shading toward the front
  const g = c.createLinearGradient(cx, cy - HH, cx, cy + HH);
  g.addColorStop(0, 'rgba(255,255,255,0.045)');
  g.addColorStop(1, 'rgba(10,8,16,0.07)');
  fillDiamond(c, cx, cy, 1, g);

  // curbs on non-road edges
  for (const d of DIRS) {
    const nx = x + d.dx, ny = y + d.dy;
    const nb = nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H ? -1 : state.tiles[ny * GRID_W + nx];
    const p1 = k[d.e1], p2 = k[d.e2];
    if (nb !== TILE.ROAD) {
      const q1 = lerp2(p1, center, 0.16), q2 = lerp2(p2, center, 0.16);
      c.beginPath();
      c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.lineTo(q2[0], q2[1]); c.lineTo(q1[0], q1[1]);
      c.closePath();
      c.fillStyle = '#cfc2aa';
      c.fill();
      c.beginPath(); c.moveTo(q1[0], q1[1]); c.lineTo(q2[0], q2[1]);
      c.strokeStyle = 'rgba(50,46,48,0.55)'; c.lineWidth = 1.1; c.stroke();
      c.beginPath(); c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]);
      c.strokeStyle = 'rgba(255,246,228,0.4)'; c.lineWidth = 1; c.stroke();
    } else {
      // lane dashes along connected arms
      const m = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      const end = nb === TILE.ROAD ? 0.96 : 0.66;
      const a = lerp2(center, m, 0.3), b = lerp2(center, m, end);
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
      c.strokeStyle = 'rgba(238,206,132,0.72)';
      c.lineWidth = 2.2;
      c.lineCap = 'butt';
      c.stroke();
    }
  }

  // crosswalks on approaches of streets that touch a sidewalk
  const roadDirs = DIRS.filter((d) => {
    const nx = x + d.dx, ny = y + d.dy;
    return nx >= 0 && ny >= 0 && nx < GRID_W && ny < GRID_H && state.tiles[ny * GRID_W + nx] === TILE.ROAD;
  });
  const nonRoad = DIRS.length - roadDirs.length;
  if (nonRoad >= 1 && roadDirs.length >= 2 && roadDirs.length <= 3) {
    for (const d of roadDirs) {
      const p1 = k[d.e1], p2 = k[d.e2];
      const m = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      const vx = m[0] - cx, vy = m[1] - cy;
      const len = Math.hypot(vx, vy) || 1;
      const ux = vx / len, uy = vy / len;
      const px = -uy, py = ux;
      for (let i = -2; i <= 2; i++) {
        const bx = cx + vx * 0.78 + px * i * 4.4;
        const by = cy + vy * 0.78 + py * i * 4.4;
        c.beginPath();
        c.moveTo(bx - ux * 1.8, by - uy * 1.8);
        c.lineTo(bx + ux * 1.8, by + uy * 1.8);
        c.strokeStyle = 'rgba(240,230,212,0.5)';
        c.lineWidth = 2;
        c.lineCap = 'butt';
        c.stroke();
      }
    }
  }

  // street lamps
  if (hash2(x, y, seed + 331) < 0.44) {
    const side = (x + y) % 2 === 0 ? -1 : 1;
    const lx = cx + side * 21, ly = cy - side * 1 + 5;
    c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx, ly - 9);
    c.strokeStyle = '#38363f'; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.arc(lx, ly - 10, 2.1, 0, TAU);
    c.fillStyle = '#ffe2a4'; c.fill();
    if (lc) radial(lc, lx, ly - 10, 27, 'rgba(255,190,108,0)', 'rgba(255,196,116,0.42)');
    info.lamps.push({ x: lx, y: ly - 10 });
  }
}

let _groundCanvas = null;
let _lightsCanvas = null;

// Reuses its backing canvases across rebuilds to avoid allocation churn while painting.
export function buildGround(state) {
  const { x0, y0, w, h, ss } = GROUND;
  const cw = Math.ceil(w * ss), ch = Math.ceil(h * ss);
  if (!_groundCanvas || _groundCanvas.width !== cw || _groundCanvas.height !== ch) {
    _groundCanvas = document.createElement('canvas');
    _groundCanvas.width = cw; _groundCanvas.height = ch;
    _lightsCanvas = document.createElement('canvas');
    _lightsCanvas.width = cw; _lightsCanvas.height = ch;
  }
  const canvas = _groundCanvas;
  const lights = _lightsCanvas;
  const c = canvas.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cw, ch);
  c.scale(ss, ss);
  c.translate(-x0, -y0);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  const lc = lights.getContext('2d');
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.clearRect(0, 0, cw, ch);
  lc.scale(ss, ss);
  lc.translate(-x0, -y0);
  lc.lineJoin = 'round';
  lc.lineCap = 'round';

  const seed = (state.seed || 1) + 97;
  const info = { lamps: [] };
  const buildingsByTile = new Map();
  for (const b of state.buildings) buildingsByTile.set(`${b.x},${b.y}`, b);
  const stationTiles = new Set(state.stations.map((s) => `${s.x},${s.y}`));

  // Base wild grass under the visible map diamond (covers corner gaps).
  c.beginPath();
  c.moveTo(0, -16);
  c.lineTo(1024, 496);
  c.lineTo(0, 1008);
  c.lineTo(-1024, 496);
  c.closePath();
  c.fillStyle = '#9cab70';
  c.fill();

  // Draw in tile-depth order (back to front).
  for (let sum = 0; sum <= GRID_W + GRID_H - 2; sum++) {
    for (let y = 0; y < GRID_H; y++) {
      const x = sum - y;
      if (x < 0 || x >= GRID_W) continue;
      const cx = (x - y) * HW, cy = (x + y) * HH;
      const i = y * GRID_W + x;
      const t = state.tiles[i];
      const r = hash2(x, y, seed + 5);

      if (t === TILE.ROAD) {
        drawRoad(c, lc, cx, cy, x, y, state, seed, info);
        continue;
      }
      if (t === TILE.PARK) {
        drawPark(c, cx, cy, x, y, seed);
        const lx = cx + (r < 0.5 ? -10 : 12), ly = cy + 2;
        c.fillStyle = '#ffe2a4';
        c.beginPath(); c.arc(lx, ly, 1.4, 0, TAU); c.fill();
        radial(lc, lx, ly, 16, 'rgba(255,196,116,0)', 'rgba(255,200,124,0.28)');
        continue;
      }
      // grass base
      fillDiamond(c, cx, cy, 1, GRASS[Math.floor(r * GRASS.length)]);
      fillDiamond(c, cx, cy, 0.7, `rgba(255,250,232,${0.025 + r * 0.025})`);
      // paper edge
      diamondPath(c, cx, cy, 1);
      c.strokeStyle = 'rgba(70,86,52,0.12)';
      c.lineWidth = 0.8;
      c.stroke();
      drawGrassDetails(c, cx, cy, x, y, seed, 0);

      if (stationTiles.has(`${x},${y}`)) {
        drawStationPad(c, cx, cy);
        radial(lc, cx, cy - 2, 40, 'rgba(255,190,110,0)', 'rgba(255,196,118,0.26)');
      } else if (buildingsByTile.has(`${x},${y}`)) {
        const b = buildingsByTile.get(`${x},${y}`);
        drawLot(c, cx, cy);
        const a = 0.15 + b.level * 0.055;
        radial(lc, cx, cy + 2, 30 + b.level * 5, 'rgba(255,180,96,0)', `rgba(255,186,102,${a})`);
      } else if (t === TILE.TREE) {
        // clover patch under trees
        fillDiamond(c, cx, cy, 0.55, 'rgba(86,112,64,0.16)');
      }
    }
  }

  // Faint paper weave over the whole map for a printed feel.
  c.save();
  c.beginPath();
  c.moveTo(0, -16); c.lineTo(1024, 496); c.lineTo(0, 1008); c.lineTo(-1024, 496); c.closePath();
  c.clip();
  c.strokeStyle = 'rgba(255,250,236,0.035)';
  c.lineWidth = 1;
  for (let d = -1200; d < 1300; d += 9) {
    c.beginPath();
    c.moveTo(d, -60);
    c.lineTo(d + 560, 1100);
    c.stroke();
  }
  c.restore();

  return { canvas, lights, x0, y0, w, h, ss, lamps: info.lamps };
}
