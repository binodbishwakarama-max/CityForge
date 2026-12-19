// Moving pieces of the city: cars, pedestrians, monorail trains and elevated rail.
import { getStation, tileToWorld } from '../core/grid.js';
import { clamp, samplePolyline } from '../core/util.js';
import { RAIL_ELEV } from './slab.js';

const TAU = Math.PI * 2;
const SKIN = ['#f6d5b8', '#e8b892', '#c98f66', '#a8734f', '#f2c6a0'];
const HAIR = ['#3a2a2a', '#5b3a28', '#231c22', '#8a5a34', '#c7a26a', '#6a6a72'];
const PED_COLS = ['#f0a35e', '#6fd6c4', '#ef7d6d', '#e9e2d0', '#b59df5', '#8fd06a', '#f2d05c', '#7fb7e8'];

export function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// Soft round light without needing a fresh gradient each time.
function dot(ctx, x, y, r, rgb, a) {
  ctx.fillStyle = `rgba(${rgb},${a * 0.32})`;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(${rgb},${a * 0.6})`;
  ctx.beginPath(); ctx.arc(x, y, r * 0.52, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(${rgb},${Math.min(1, a)})`;
  ctx.beginPath(); ctx.arc(x, y, r * 0.24, 0, TAU); ctx.fill();
}

// World pose of a car/walker from its tile-space path interpolation.
export function pathPose(ent) {
  const path = ent.path;
  if (!path || path.length === 0) {
    const w = tileToWorld(ent.x || 0, ent.y || 0);
    return { wx: w.x, wy: w.y, fx: 0.894, fy: 0.447, rx: -0.447, ry: 0.894, tx: ent.x || 0, ty: ent.y || 0 };
  }
  if (path.length === 1) {
    const w = tileToWorld(path[0].x, path[0].y);
    return { wx: w.x, wy: w.y, fx: 0.894, fy: 0.447, rx: -0.447, ry: 0.894, tx: path[0].x, ty: path[0].y };
  }
  const seg = clamp(ent.seg | 0, 0, path.length - 2);
  const a = path[seg], b = path[seg + 1];
  const wa = tileToWorld(a.x, a.y), wb = tileToWorld(b.x, b.y);
  let dx = wb.x - wa.x, dy = wb.y - wa.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  // While turning, blend briefly with the incoming direction so corners feel smooth.
  if (seg > 0 && (ent.t || 0) < 0.22) {
    const pa = path[seg - 1];
    const pw = tileToWorld(pa.x, pa.y);
    let pdx = wa.x - pw.x, pdy = wa.y - pw.y;
    const pl = Math.hypot(pdx, pdy) || 1;
    pdx /= pl; pdy /= pl;
    const k = (ent.t || 0) / 0.22;
    const bx = pdx * (1 - k) + dx * k, by = pdy * (1 - k) + dy * k;
    const bl = Math.hypot(bx, by) || 1;
    dx = bx / bl; dy = by / bl;
  }
  const w = tileToWorld(ent.x, ent.y);
  return { wx: w.x, wy: w.y, fx: dx, fy: dy, rx: -dy, ry: dx, tx: ent.x, ty: ent.y };
}

// ------------------------------- Cars -------------------------------

export function drawCar(ctx, it) {
  const { pose, car } = it;
  const truck = car.kind === 'truck';
  const truckCol = car.color || '#c9645b';
  ctx.save();
  ctx.transform(pose.fx, pose.fy, pose.rx, pose.ry, pose.wx + pose.rx * 3.4, pose.wy + pose.ry * 3.4);
  // contact shadow
  ctx.fillStyle = 'rgba(14,10,24,0.32)';
  ctx.beginPath(); ctx.ellipse(0.9, 1.5, truck ? 10.2 : 8.6, 4.9, 0, 0, TAU); ctx.fill();
  ctx.lineJoin = 'round';
  if (truck) {
    // cargo box
    rr(ctx, -9.8, -4.5, 11.4, 9, 1.5);
    ctx.fillStyle = '#efe7d8'; ctx.fill();
    ctx.strokeStyle = 'rgba(46,30,44,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = 'rgba(60,44,50,0.18)'; ctx.fillRect(-8.8, -1.6, 9.4, 1);
    ctx.fillStyle = truckCol; ctx.fillRect(-8.8, 1.1, 9.4, 1.4);
    // cab
    rr(ctx, 1.8, -4, 7, 8, 2);
    ctx.fillStyle = truckCol; ctx.fill();
    ctx.strokeStyle = 'rgba(46,30,44,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
    rr(ctx, 4.4, -3, 1.7, 6, 0.7); ctx.fillStyle = 'rgba(52,72,90,0.9)'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(-8.6, -3.7, 8.4, 1.2);
  } else {
    // body
    rr(ctx, -7.8, -4.2, 15.6, 8.4, 2.8);
    ctx.fillStyle = car.color || '#e9e2d0'; ctx.fill();
    ctx.strokeStyle = 'rgba(40,26,40,0.55)'; ctx.lineWidth = 0.85; ctx.stroke();
    // cabin / glass
    rr(ctx, -3.6, -3.1, 6.8, 6.2, 1.8);
    ctx.fillStyle = 'rgba(42,56,72,0.9)'; ctx.fill();
    // front windshield glint
    rr(ctx, 2.0, -2.7, 1.5, 5.4, 0.7);
    ctx.fillStyle = 'rgba(206,236,248,0.55)'; ctx.fill();
    // rear window
    rr(ctx, -3.3, -2.5, 1.1, 5, 0.5);
    ctx.fillStyle = 'rgba(52,72,92,0.8)'; ctx.fill();
    // top highlight
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(-6.2, -4, 11, 1);
  }
  // wheels
  ctx.fillStyle = 'rgba(28,22,32,0.85)';
  for (const [wx, wy] of [[-5.2, -4.1], [-5.2, 4.1], [4.6, -4.1], [4.6, 4.1]]) {
    rr(ctx, wx - 1.6, wy - 0.8, 3.2, 1.6, 0.7); ctx.fill();
  }
  // lamps
  ctx.fillStyle = '#fff0c4';
  ctx.beginPath(); ctx.arc(7.3, -2.4, 1.05, 0, TAU); ctx.arc(7.3, 2.4, 1.05, 0, TAU); ctx.fill();
  ctx.fillStyle = car.brake > 0.3 ? '#ff8a72' : '#c9473f';
  ctx.beginPath(); ctx.arc(-7.4, -2.6, 1.0, 0, TAU); ctx.arc(-7.4, 2.6, 1.0, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawCarGlow(ctx, it, night) {
  const { pose, car } = it;
  const truck = car.kind === 'truck';
  const a = 0.22 + night * 0.78;
  const my = pose.ry * 3.4, mx = pose.rx * 3.4;
  ctx.save();
  ctx.transform(pose.fx, pose.fy, pose.rx, pose.ry, pose.wx + mx, pose.wy + my);
  // headlight cone
  const x0 = truck ? 8.6 : 7.4;
  const reach = truck ? 34 : 40;
  const g = ctx.createLinearGradient(x0, 0, reach, 0);
  g.addColorStop(0, `rgba(255,236,188,${(0.5 * a).toFixed(3)})`);
  g.addColorStop(0.55, `rgba(255,226,166,${(0.17 * a).toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,226,166,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x0, -2.2);
  ctx.lineTo(reach, -10.5);
  ctx.lineTo(reach, 10.5);
  ctx.lineTo(x0, 2.2);
  ctx.closePath();
  ctx.fill();
  dot(ctx, x0 - 0.2, -2.4, 4.6, '255,240,198', 0.55 + night * 0.4);
  dot(ctx, x0 - 0.2, 2.4, 4.6, '255,240,198', 0.55 + night * 0.4);
  // tail lights (stronger while braking)
  const brake = car.brake || 0;
  const ta = 0.3 + night * 0.3 + brake * 0.55;
  dot(ctx, -7.7, -2.5, 3.8 + brake * 3, '255,88,72', ta);
  dot(ctx, -7.7, 2.5, 3.8 + brake * 3, '255,88,72', ta);
  ctx.restore();
}

// ------------------------------ Walkers ------------------------------

export function drawWalker(ctx, it, time) {
  const { pose, w } = it;
  const wx = pose.wx - pose.rx * 8.4;
  const wy = pose.wy - pose.ry * 8.4;
  const ph = (w.phase || 0) + time * 9.5 * (0.75 + (w.speed || 2) * 0.09);
  const bob = Math.abs(Math.sin(ph)) * 1.25;
  // shadow
  ctx.fillStyle = 'rgba(14,10,24,0.25)';
  ctx.beginPath(); ctx.ellipse(wx, wy + 0.6, 3.4, 1.6, 0, 0, TAU); ctx.fill();
  // legs
  const stride = Math.sin(ph) * 1.8;
  ctx.strokeStyle = '#3c3444'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(wx - 1.1, wy - 4.3); ctx.lineTo(wx - 1.1 + stride, wy - 0.5);
  ctx.moveTo(wx + 1.1, wy - 4.3); ctx.lineTo(wx + 1.1 - stride, wy - 0.5);
  ctx.stroke();
  // body
  const by = wy - 7.2 - bob;
  rr(ctx, wx - 2.6, by - 2.8, 5.2, 6.4, 2.4);
  ctx.fillStyle = w.color || '#f0a35e'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.beginPath(); ctx.ellipse(wx - 0.9, by - 0.9, 1.05, 1.9, -0.15, 0, TAU); ctx.fill();
  // arms swing hint
  ctx.strokeStyle = w.color || '#f0a35e'; ctx.lineWidth = 1.15;
  const swing = Math.sin(ph) * 1.5;
  ctx.beginPath();
  ctx.moveTo(wx - 2.5, by - 1.2); ctx.lineTo(wx - 3.4, by + 1.6 + swing * 0.5);
  ctx.moveTo(wx + 2.5, by - 1.2); ctx.lineTo(wx + 3.4, by + 1.6 - swing * 0.5);
  ctx.stroke();
  // head + hair
  const idx = Math.floor((w.phase || 0) * 6) % SKIN.length;
  const hy = by - 4.9;
  ctx.fillStyle = SKIN[idx];
  ctx.beginPath(); ctx.arc(wx, hy, 2.15, 0, TAU); ctx.fill();
  ctx.fillStyle = HAIR[idx % HAIR.length];
  ctx.beginPath(); ctx.arc(wx, hy - 0.55, 2.05, Math.PI * 0.96, Math.PI * 2.04); ctx.fill();
}

// ------------------------------- Rail --------------------------------

export function drawRailPost(ctx, a, color) {
  const w = tileToWorld(a.x, a.y);
  const gx = w.x, gy = w.y + 1.5;
  ctx.fillStyle = 'rgba(14,10,22,0.28)';
  ctx.beginPath(); ctx.ellipse(gx + 1.2, gy + 1.8, 6.4, 2.6, 0, 0, TAU); ctx.fill();
  // post
  ctx.strokeStyle = '#4a4254';
  ctx.lineWidth = 3.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy - RAIL_ELEV + 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,228,0.28)';
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(gx - 1, gy - 2); ctx.lineTo(gx - 1, gy - RAIL_ELEV + 4); ctx.stroke();
  // foot cap and bracket
  ctx.fillStyle = '#665d72';
  rr(ctx, gx - 3.4, gy - 2.6, 6.8, 3, 1.2); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, gx - 3.8, gy - RAIL_ELEV + 1.6, 7.6, 3.2, 1.4); ctx.fill();
}

export function drawRailPiece(ctx, a, b, color) {
  const wa = tileToWorld(a.x, a.y), wb = tileToWorld(b.x, b.y);
  const y = -RAIL_ELEV;
  ctx.lineCap = 'round';
  // soft drop shadow on the street below
  ctx.beginPath(); ctx.moveTo(wa.x + 2, wa.y + y + 7); ctx.lineTo(wb.x + 2, wb.y + y + 7);
  ctx.strokeStyle = 'rgba(16,10,24,0.14)'; ctx.lineWidth = 6.5; ctx.stroke();
  // beam underside + deck
  ctx.beginPath(); ctx.moveTo(wa.x, wa.y + y + 2.4); ctx.lineTo(wb.x, wb.y + y + 2.4);
  ctx.strokeStyle = 'rgba(28,20,34,0.5)'; ctx.lineWidth = 7.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(wa.x, wa.y + y); ctx.lineTo(wb.x, wb.y + y);
  ctx.strokeStyle = '#5d5468'; ctx.lineWidth = 6.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(wa.x, wa.y + y - 1.3); ctx.lineTo(wb.x, wb.y + y - 1.3);
  ctx.strokeStyle = '#f4ead7'; ctx.lineWidth = 3.7; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(wa.x, wa.y + y - 1.7); ctx.lineTo(wb.x, wb.y + y - 1.7);
  ctx.strokeStyle = color; ctx.lineWidth = 1.9; ctx.stroke();
}

export function drawRailPieceGlow(ctx, it, alpha) {
  // subtle luminous stripe along the monorail at night
  const wa = tileToWorld(it.a.x, it.a.y), wb = tileToWorld(it.b.x, it.b.y);
  const y = -RAIL_ELEV - 1.7;
  ctx.strokeStyle = hexA(it.color, 0.55 * alpha);
  ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(wa.x, wa.y + y); ctx.lineTo(wb.x, wb.y + y); ctx.stroke();
}

// ------------------------------ Trains -------------------------------

export function trainPose(state, line) {
  const sts = (line.stations || []).map((id) => getStation(state, id)).filter(Boolean);
  if (!sts.length) return null;
  const train = line.train || {};
  const fromI = clamp(train.from | 0, 0, sts.length - 1);
  const toI = clamp(train.to | 0, 0, sts.length - 1);
  let wx, wy, fx, fy;
  let seg = null;
  if (line.track && line.track.length) seg = line.track[Math.min(fromI, toI)];
  if (train.state === 'moving' && seg && seg.pts && seg.pts.length >= 2) {
    const frac = train.to > train.from ? train.t || 0 : 1 - (train.t || 0);
    const p = samplePolyline(seg.pts, clamp(frac, 0, 1));
    const p0 = samplePolyline(seg.pts, clamp(frac - 0.06, 0, 1));
    const p1 = samplePolyline(seg.pts, clamp(frac + 0.06, 0, 1));
    const w = tileToWorld(p.x, p.y);
    const w0 = tileToWorld(p0.x, p0.y), w1 = tileToWorld(p1.x, p1.y);
    let dx = w1.x - w0.x, dy = w1.y - w0.y;
    let len = Math.hypot(dx, dy);
    if (len < 0.01) {
      const a = sts[fromI], b = sts[toI];
      const wa = tileToWorld(a.x, a.y), wb = tileToWorld(b.x, b.y);
      dx = wb.x - wa.x; dy = wb.y - wa.y; len = Math.hypot(dx, dy) || 1;
    }
    wx = w.x; wy = w.y - RAIL_ELEV - 6; fx = dx / len; fy = dy / len;
  } else {
    const a = sts[fromI], b = sts[toI] || sts[fromI];
    const wa = tileToWorld(a.x, a.y), wb = tileToWorld(b.x, b.y);
    let dx = wb.x - wa.x, dy = wb.y - wa.y;
    let len = Math.hypot(dx, dy);
    if (len < 0.01) { dx = 1; dy = 0.45; len = Math.hypot(dx, dy); }
    wx = wa.x; wy = wa.y - RAIL_ELEV - 6; fx = dx / len; fy = dy / len;
  }
  return { wx, wy, fx, fy, rx: -fy, ry: fx, tx: train.x ?? sts[0].x, ty: train.y ?? sts[0].y };
}

export function drawTrain(ctx, it) {
  const { pose, line } = it;
  ctx.save();
  ctx.transform(pose.fx, pose.fy, pose.rx, pose.ry, pose.wx, pose.wy);
  // shadow on the beam / ground
  ctx.fillStyle = 'rgba(14,10,24,0.26)';
  ctx.beginPath(); ctx.ellipse(1.5, 4.5, 25, 6.4, 0, 0, TAU); ctx.fill();
  // main capsule
  rr(ctx, -24, -6.2, 48, 12.4, 6.2);
  ctx.fillStyle = '#f8f1e3'; ctx.fill();
  ctx.strokeStyle = 'rgba(42,28,44,0.55)'; ctx.lineWidth = 1.05; ctx.stroke();
  // livery stripe
  ctx.save();
  rr(ctx, -24, -6.2, 48, 12.4, 6.2); ctx.clip();
  ctx.fillStyle = hexA(line.color, 0.95); ctx.fillRect(-24, 2.4, 48, 4.0);
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-24, -5.6, 48, 1.7);
  ctx.fillStyle = 'rgba(30,20,34,0.12)'; ctx.fillRect(-24, -1.6, 48, 0.9);
  ctx.restore();
  // roof skylights
  for (const sx of [-15.5, -8.6, -1.7, 5.2]) {
    rr(ctx, sx, -4.0, 5.4, 4.6, 1.6);
    ctx.fillStyle = '#4d7f96'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(sx + 0.8, -3.4, 3.4, 0.9);
  }
  // front windshield
  rr(ctx, 13.6, -4.6, 6.4, 9.2, 3.0);
  ctx.fillStyle = '#36526a'; ctx.fill();
  ctx.fillStyle = 'rgba(220,244,255,0.34)';
  ctx.beginPath(); ctx.ellipse(15.8, -1.5, 2.3, 1.25, -0.45, 0, TAU); ctx.fill();
  // doors / seams
  ctx.strokeStyle = 'rgba(44,30,44,0.32)'; ctx.lineWidth = 0.9;
  for (const sx of [-12, -4.8, 2.4, 9.6]) {
    ctx.beginPath(); ctx.moveTo(sx, -6); ctx.lineTo(sx, 6); ctx.stroke();
  }
  // nose light
  ctx.fillStyle = '#fff1c2';
  ctx.beginPath(); ctx.arc(21.6, 2.6, 1.9, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawTrainGlow(ctx, it, night) {
  const { pose, line } = it;
  const a = 0.25 + night * 0.75;
  ctx.save();
  ctx.transform(pose.fx, pose.fy, pose.rx, pose.ry, pose.wx, pose.wy);
  // headlight beam
  const g = ctx.createLinearGradient(22, 0, 78, 0);
  g.addColorStop(0, `rgba(255,236,188,${(0.5 * a).toFixed(3)})`);
  g.addColorStop(0.5, `rgba(255,226,166,${(0.16 * a).toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,226,166,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(21, -2.4); ctx.lineTo(82, -15); ctx.lineTo(82, 15); ctx.lineTo(21, 2.4); ctx.closePath(); ctx.fill();
  dot(ctx, 22.6, 2.6, 6.5, '255,240,198', 0.6 + night * 0.4);
  // glowing cabin windows
  ctx.fillStyle = `rgba(255,214,140,${(0.5 * (0.35 + night * 0.65)).toFixed(3)})`;
  for (const sx of [-15.5, -8.6, -1.7, 5.2]) { rr(ctx, sx, -4.0, 5.4, 4.6, 1.6); ctx.fill(); }
  // under-livery glow
  ctx.fillStyle = hexA(line.color, 0.32 + night * 0.25);
  rr(ctx, -23, 3.2, 46, 4.4, 2.2); ctx.fill();
  ctx.restore();
}

// Tiny waiting passengers gathered on a station plaza.
export function drawStationQueue(ctx, wx, wy, count, time) {
  const n = Math.min(count, 8);
  for (let i = 0; i < n; i++) {
    const u = 0.14 + (i / Math.max(1, n)) * 0.62 + (i % 2) * 0.04;
    const x = wx - 29.5 + 29.5 * u + 2.2 + (i % 2) * 4.2;
    const y = wy + 2 + 14.8 * u + 2.6 + (i % 2) * 2.6;
    const bob = Math.sin(time * 3.1 + i * 1.9) * 0.45;
    ctx.fillStyle = 'rgba(14,10,24,0.24)';
    ctx.beginPath(); ctx.ellipse(x, y + 0.4, 2.9, 1.25, 0, 0, TAU); ctx.fill();
    rr(ctx, x - 1.9, y - 6.2 + bob, 3.8, 5.4, 1.7);
    ctx.fillStyle = PED_COLS[(i + 2) % PED_COLS.length]; ctx.fill();
    const hy = y - 8.2 + bob;
    ctx.fillStyle = SKIN[(i + 1) % SKIN.length];
    ctx.beginPath(); ctx.arc(x, hy, 1.75, 0, TAU); ctx.fill();
    ctx.fillStyle = HAIR[i % HAIR.length];
    ctx.beginPath(); ctx.arc(x, hy - 0.4, 1.65, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  }
}
