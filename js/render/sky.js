// Sky dome: time-of-day gradient, stars, sun/moon, drifting clouds and far ridges.
import { SKY_KEYS } from '../core/constants.js';
import { clamp } from '../core/util.js';
import { getCloudSprite } from './sprites.js';

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
export function rgbCss(c, a = 1) {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
}
function parseRgba(s) {
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (!m) return [0, 0, 0, 0];
  const p = m[1].split(',').map(Number);
  return [p[0], p[1], p[2], p[3] ?? 1];
}

export function skyAt(minutes) {
  const keys = SKY_KEYS;
  const m = ((minutes % 1440) + 1440) % 1440;
  let i = 0;
  while (i < keys.length - 2 && m >= keys[i + 1].t) i++;
  const k0 = keys[i];
  const k1 = keys[i + 1];
  const f = clamp((m - k0.t) / Math.max(1, k1.t - k0.t), 0, 1);
  const top = mixRgb(hexToRgb(k0.top), hexToRgb(k1.top), f);
  const mid = mixRgb(hexToRgb(k0.mid), hexToRgb(k1.mid), f);
  const bot = mixRgb(hexToRgb(k0.bot), hexToRgb(k1.bot), f);
  const t0 = parseRgba(k0.tint);
  const t1 = parseRgba(k1.tint);
  const tint = lerpArr(t0, t1, f);
  const night = k0.night + (k1.night - k0.night) * f;
  const warm = k0.warm + (k1.warm - k0.warm) * f;
  let phase = sky.phase || 'Golden hour';
  if (m < 320 || m >= 1295) phase = 'Night';
  else if (m < 425) phase = 'Dawn';
  else if (m < 700) phase = 'Morning';
  else if (m < 900) phase = 'Midday';
  else if (m < 1050) phase = 'Afternoon';
  else if (m < 1215) phase = 'Golden hour';
  else phase = 'Dusk';
  // Boost warmth during golden hour for diorama effect
  const warmth = phase === 'Golden hour' ? Math.min(1, warm + 0.15) : warm;
  return { top, mid, bot, tint, tintCss: rgbCss(tint, tint[3]), night, warm: warmth, phase };
}
function lerpArr(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t);
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function drawSky(ctx, W, H, minutes, time, cam, sky) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, rgbCss(sky.top));
  bg.addColorStop(0.52, rgbCss(sky.mid));
  bg.addColorStop(1, rgbCss(sky.bot));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const scale = clamp(Math.min(W, H) / 900, 0.72, 1.45);
  const rnd = makeRng(90210);

  // Stars
  if (sky.night > 0.06) {
    for (let i = 0; i < 120; i++) {
      const u = rnd();
      const v = rnd() * 0.66;
      const r = 0.5 + rnd() * 1.25;
      const ph = rnd() * 6.28;
      const sp = 0.5 + rnd() * 1.8;
      const a = sky.night * (0.3 + 0.7 * Math.abs(Math.sin(time * sp + ph))) * (1 - v * 0.75);
      if (a < 0.03) continue;
      ctx.fillStyle = `rgba(255,244,224,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(u * W, v * H, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun
  const sunT = (m - 305) / 900;
  if (sunT > -0.04 && sunT < 1.04) {
    const t = clamp(sunT, 0, 1);
    const sx = W * (0.08 + 0.84 * t) - cam.x * 0.015;
    const sy = H * (0.62 - 0.5 * Math.sin(t * Math.PI)) + (cam.y - 496) * 0.025;
    const low = 1 - Math.sin(t * Math.PI);
    const col = mixRgb([255, 240, 208], [255, 168, 96], clamp(low * 1.15, 0, 1));
    const rad = (340 - low * 60) * scale;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    g.addColorStop(0, rgbCss(col, 0.5));
    g.addColorStop(0.3, rgbCss(col, 0.24));
    g.addColorStop(1, rgbCss(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.fill();
    const g2 = ctx.createRadialGradient(sx, sy, 0, sx, sy, 74 * scale);
    g2.addColorStop(0, rgbCss(col, 0.85));
    g2.addColorStop(0.55, rgbCss(col, 0.28));
    g2.addColorStop(1, rgbCss(col, 0));
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(sx, sy, 74 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, 34 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,246,226,0.96)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx - 8 * scale, sy - 8 * scale, 18 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,246,0.55)';
    ctx.fill();
  }

  // Moon
  if (m < 320 || m > 1195) {
    let nt;
    if (m >= 1195) nt = (m - 1195) / (1440 - 1195 + 320);
    else nt = (m + 245) / (1440 - 1195 + 320);
    nt = clamp(nt, 0, 1);
    const mx = W * (0.82 - 0.64 * nt) - cam.x * 0.012;
    const my = H * (0.56 - 0.42 * Math.sin(nt * Math.PI)) + (cam.y - 496) * 0.02;
    const fade = clamp(Math.min(nt * 6, (1 - nt) * 6), 0, 1);
    const g = ctx.createRadialGradient(mx, my, 0, mx, my, 150 * scale);
    g.addColorStop(0, `rgba(205,222,255,${0.34 * fade})`);
    g.addColorStop(0.45, `rgba(180,205,255,${0.12 * fade})`);
    g.addColorStop(1, 'rgba(160,190,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(mx, my, 150 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(248,240,224,${0.95 * fade})`;
    ctx.beginPath();
    ctx.arc(mx, my, 24 * scale, 0, Math.PI * 2);
    ctx.fill();
    // crescent shade
    ctx.fillStyle = `rgba(130,150,200,${0.28 * fade})`;
    ctx.beginPath();
    ctx.arc(mx + 10 * scale, my - 6 * scale, 19 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(248,240,224,${0.95 * fade})`;
    ctx.beginPath();
    ctx.arc(mx - 3 * scale, my + 2 * scale, 20 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clouds (drift slowly, dim and desaturate at night)
  const crnd = makeRng(77123);
  for (let i = 0; i < 8; i++) {
    const u0 = crnd();
    const v = 0.05 + crnd() * 0.34;
    const sc = 0.5 + crnd() * 0.65;
    const sp = 0.004 + crnd() * 0.008;
    const variant = Math.floor(crnd() * 3);
    const alpha = 0.55 + crnd() * 0.35;
    const depth = 0.4 + crnd();
    const u = (((u0 + time * sp) % 1.3) + 1.3) % 1.3 - 0.15;
    const x = u * W - cam.x * 0.02 * depth + Math.sin(time * 0.03 + i) * 12;
    const y = v * H + (cam.y - 496) * 0.04 * depth + Math.sin(time * 0.05 + i * 1.7) * 4;
    const cw = 360 * sc * scale;
    const ch = cw * 150 / 360;
    ctx.save();
    ctx.globalAlpha = clamp(alpha * (0.95 - sky.night * 0.6), 0.04, 1);
    if ('filter' in ctx) {
      ctx.filter = `brightness(${(1 - sky.night * 0.52).toFixed(2)}) saturate(${(1 - sky.night * 0.25).toFixed(2)})`;
    }
    ctx.drawImage(getCloudSprite(variant), x, y, cw, ch);
    ctx.restore();
  }

  // Distant ridge silhouettes behind the diorama
  const baseShift = (cam.y - 496) * 0.04;
  drawRidge(ctx, W, H, H * 0.74 + baseShift, 70 * scale, rgbCss(mixRgb(sky.bot, [92, 76, 122], 0.42), 0.5), -cam.x * 0.018, 1.7);
  drawRidge(ctx, W, H, H * 0.83 + baseShift, 54 * scale, rgbCss(mixRgb(sky.bot, [60, 52, 98], 0.58), 0.64), -cam.x * 0.03, 4.1);
}

function drawRidge(ctx, W, H, baseY, amp, color, offset, seed) {
  ctx.beginPath();
  ctx.moveTo(-40, baseY + amp);
  for (let x = -40; x <= W + 60; x += 26) {
    const xx = x + offset;
    const w = Math.sin(xx * 0.006 + seed) * 0.5 + Math.sin(xx * 0.0135 + seed * 2.3) * 0.28 + Math.sin(xx * 0.0028 + seed * 4.1) * 0.42;
    ctx.lineTo(x, baseY - (w * 0.5 + 0.5) * amp);
  }
  ctx.lineTo(W + 60, H + 40);
  ctx.lineTo(-40, H + 40);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
