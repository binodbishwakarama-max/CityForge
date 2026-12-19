export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (a === b ? 0 : (v - a) / (b - a));
export const smooth = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatTime(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(Math.floor(m % 60))}`;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function weekday(day) {
  return WEEKDAYS[(Math.max(1, day) - 1) % 7];
}

export function formatMoney(n, compact = false) {
  const v = Math.round(n);
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (compact && abs >= 1000000) return `${sign}$${(abs / 1000000).toFixed(2)}M`;
  if (compact && abs >= 10000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
  return `${sign}$${abs.toLocaleString('en-US')}`;
}

export function formatSigned(v) {
  const r = Math.round(v);
  return `${r > 0 ? '+' : r < 0 ? '-' : ''}$${Math.abs(r).toLocaleString('en-US')}`;
}

export function hash2(x, y, seed = 0) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (seed | 0) * 1442695041;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export function hash3(x, y, z, seed = 0) {
  return hash2(x + (z | 0) * 131, y - (z | 0) * 71, seed);
}

export function pick(arr, r) {
  return arr[Math.floor(clamp(r, 0, 0.999999) * arr.length)];
}

let idCounter = 1000;
export function uid(prefix = 'e') {
  idCounter += 1;
  return `${prefix}_${idCounter.toString(36)}`;
}
export function noteId(id) {
  const m = /_([0-9a-z]+)$/.exec(String(id || ''));
  if (m) {
    const n = parseInt(m[1], 36);
    if (Number.isFinite(n) && n > idCounter) idCounter = n;
  }
}
export function resetIds(floor = 1000) {
  idCounter = floor;
}

export function roundTo(v, step) {
  return Math.round(v / step) * step;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function polylineLength(points) {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return d;
}

export function samplePolyline(points, t) {
  // Returns position and segment index at normalized distance t (0..1).
  if (!points || points.length === 0) return { x: 0, y: 0, i: 0, angle: 0 };
  if (points.length === 1) return { x: points[0].x, y: points[0].y, i: 0, angle: 0 };
  const lens = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const l = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    lens.push(l);
    total += l;
  }
  let target = clamp(t, 0, 1) * total;
  for (let i = 0; i < lens.length; i++) {
    if (target <= lens[i] || i === lens.length - 1) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const local = lens[i] > 0 ? clamp(target / lens[i], 0, 1) : 0;
      return {
        x: lerp(p0.x, p1.x, local),
        y: lerp(p0.y, p1.y, local),
        i,
        angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
      };
    }
    target -= lens[i];
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, i: points.length - 2, angle: 0 };
}

export function deepClone(obj) {
  return typeof structuredClone === 'function' ? structuredClone(obj) : JSON.parse(JSON.stringify(obj));
}
