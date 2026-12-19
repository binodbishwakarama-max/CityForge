// Residential and commercial papercraft buildings.
import {
  shade, rgba, isoBox, isoCylinder, gableRoof, hipRoof, facePoint, faceQuad, faceFill,
  drawWindows, stripedAwning, blobCluster, fillPoly, line, ellipseBlob,
} from './paper.js';

export const BLD = { w: 144, h: 212, ax: 72, ay: 188 };
const AX = BLD.ax;
const BY = BLD.ay + 2;
const STROKE = 'rgba(46,30,40,0.34)';

const STONE = { top: '#d6c6ac', left: '#c2b196', right: '#ab9a80' };

const RES_PALS = [
  {
    wallL: '#f6e6ca', wallR: '#e4cfad', roof: '#d97857', roofLight: '#e58e6c', roofTop: '#e8a882',
    trim: '#fff6e5', door: '#7a4e38', accent: '#e9b05c', chimney: '#b9674f', chimneyTop: '#d98d6f',
    stoneL: STONE.left, stoneR: STONE.right, stoneTop: STONE.top, brick: '#c98062', roofRidge: '#f0a482',
  },
  {
    wallL: '#f3dcc8', wallR: '#e0c3aa', roof: '#4f7b7c', roofLight: '#63908f', roofTop: '#6fa3a0',
    trim: '#fff5e8', door: '#47656f', accent: '#e8a85a', chimney: '#7c8d8e', chimneyTop: '#a5b4b2',
    stoneL: '#cbb9a8', stoneR: '#ae9c8f', stoneTop: '#dccbbc', brick: '#bf7c62', roofRidge: '#8ab5b2',
  },
  {
    wallL: '#eedcc0', wallR: '#d9c29f', roof: '#a95852', roofLight: '#bd6c64', roofTop: '#c98577',
    trim: '#fff6e4', door: '#5c4433', accent: '#6fa0a0', chimney: '#9a6a55', chimneyTop: '#c08e73',
    stoneL: '#c6b49a', stoneR: '#a8957c', stoneTop: '#d7c7ae', brick: '#8f6d5c', roofRidge: '#d4978b',
  },
];

const COM_PALS = [
  {
    wallL: '#efe5d4', wallR: '#dbcebb', glass: '#4b8893', glass2: '#69abb3', accent: '#f0a35e',
    accent2: '#d97f4a', trim: '#fff7ea', roof: '#c9b79d', roofL: '#dbc9ae', roofR: '#b3a086',
  },
  {
    wallL: '#d9dee1', wallR: '#c1cbd2', glass: '#3d6d86', glass2: '#5d92a7', accent: '#e9b05a',
    accent2: '#c96d4a', trim: '#f8f3ea', roof: '#a9b5bd', roofL: '#c0cad1', roofR: '#8e9aa3',
  },
  {
    wallL: '#edd6c2', wallR: '#d8bda6', glass: '#4a8491', glass2: '#68a8b1', accent: '#d97a56',
    accent2: '#f0b061', trim: '#fff4e6', roof: '#b98a70', roofL: '#cda086', roofR: '#9c705b',
  },
];

// A single framed window at arbitrary face coordinates.
export function windowRect(c, glow, A, B, H, u0, u1, v0, v1, o = {}) {
  const frame = o.frame || '#fff4e4';
  faceFill(c, A, B, H, u0, u1, v0, v1, frame, STROKE, 0.6);
  const padU = Math.min(0.018, (u1 - u0) * 0.12);
  const padV = Math.min(0.018, (v1 - v0) * 0.1);
  const ua = u0 + padU, ub = u1 - padU, va = v0 + padV, vb = v1 - padV;
  faceFill(c, A, B, H, ua, ub, va, vb, o.glass || '#4a6a78', 'rgba(30,22,30,0.4)', 0.6);
  const p1 = facePoint(A, B, H, ua + (ub - ua) * 0.16, vb - (vb - va) * 0.22);
  const p2 = facePoint(A, B, H, ua + (ub - ua) * 0.68, vb - (vb - va) * 0.1);
  line(c, p1.x, p1.y, p2.x, p2.y, 'rgba(255,255,255,0.26)', 0.9);
  if (o.cross !== false) {
    const um = (ua + ub) / 2;
    const a = facePoint(A, B, H, um, va), b = facePoint(A, B, H, um, vb);
    line(c, a.x, a.y, b.x, b.y, rgba(frame, 0.9), 0.9);
    const vm = (va + vb) / 2;
    const d = facePoint(A, B, H, ua, vm), e = facePoint(A, B, H, ub, vm);
    line(c, d.x, d.y, e.x, e.y, rgba(frame, 0.85), 0.8);
  }
  const off = o.cross === false ? 0.14 : 0.011;
  faceFill(c, A, B, H, ua + off, ub - off, va + off * 0.6, vb - off * 0.6, rgba(o.glass || '#4a6a78', 0.45), null);
  const rnd = o.rnd ?? 0.2;
  if (rnd < (o.lit ?? 0.6) && glow) {
    const warm = o.warm || '#ffd07a';
    faceFill(glow, A, B, H, ua, ub, va, vb, rgba(warm, 0.92));
    if (o.cross !== false) {
      const um = (ua + ub) / 2;
      const a = facePoint(A, B, H, um, va), b = facePoint(A, B, H, um, vb);
      line(glow, a.x, a.y, b.x, b.y, 'rgba(80,50,28,0.62)', 0.9);
      const vm = (va + vb) / 2;
      const d = facePoint(A, B, H, ua, vm), e = facePoint(A, B, H, ub, vm);
      line(glow, d.x, d.y, e.x, e.y, 'rgba(80,50,28,0.5)', 0.7);
    }
  }
}

function resCottage(c, glow, p, variant) {
  isoBox(c, AX, BY, 27, 13.5, 4, STONE);
  const by = BY - 4, hw = 22, hh = 11, H = variant === 2 ? 29 : 26;
  const wallTop = by - H;
  isoBox(c, AX, by, hw, hh, H, { top: p.trim, left: p.wallL, right: p.wallR });
  const L = { x: AX - hw, y: by }, B = { x: AX, y: by + hh }, R = { x: AX + hw, y: by };

  // little path mat + door
  const du = 0.3;
  faceFill(c, L, B, H, du - 0.15, du + 0.15, 0, 0.045, p.trim, STROKE, 0.6);
  faceFill(c, L, B, H, du - 0.1, du + 0.1, 0.045, 0.64, p.door, 'rgba(36,24,28,0.45)', 0.8);
  faceFill(c, L, B, H, du - 0.062, du + 0.062, 0.3, 0.56, shade(p.door, 0.14), 'rgba(36,24,28,0.3)', 0.5);
  const knob = facePoint(L, B, H, du + 0.066, 0.36);
  ellipseBlob(c, knob.x, knob.y, 1.3, 1.3, p.accent);
  stripedAwning(c, L, B, H, du - 0.17, du + 0.17, 0.68, [p.accent, p.trim, p.accent], { vh: 0.075, offX: -3, offY: 2, valance: 0.035 });

  windowRect(c, glow, L, B, H, 0.56, 0.82, 0.34, 0.7, { frame: p.trim, glass: '#4d6d7a', rnd: 0.1, lit: 0.85, warm: '#ffce78' });
  windowRect(c, glow, B, R, H, 0.15, 0.42, 0.3, 0.7, { frame: p.trim, glass: '#4d6d7a', rnd: 0.66, lit: 0.85, warm: '#ffce78' });
  windowRect(c, glow, B, R, H, 0.58, 0.85, 0.3, 0.7, { frame: p.trim, glass: '#4d6d7a', rnd: 0.2, lit: 0.85, warm: '#ffce78' });
  faceFill(c, B, R, H, 0.56, 0.87, 0.235, 0.285, p.chimney, STROKE, 0.6);
  faceFill(c, B, R, H, 0.58, 0.62, 0.285, 0.32, '#7da35c', null);
  faceFill(c, B, R, H, 0.66, 0.7, 0.285, 0.32, '#e9b05c', null);
  faceFill(c, B, R, H, 0.76, 0.8, 0.285, 0.32, '#d97857', null);

  gableRoof(c, AX, wallTop, hw, hh, 18, {
    roof: p.roof, roofLight: p.trim, gable: p.wallL, ridge: p.roofRidge, shade: '#3a2430',
  });
  // chimney
  isoBox(c, AX + 9, wallTop - 9, 4, 2, 16, { top: p.chimneyTop, left: shade(p.chimney, -0.04), right: shade(p.chimney, -0.2) });
  isoBox(c, AX + 9, wallTop - 25, 5, 2.5, 2.6, { top: p.stoneTop, left: p.stoneL, right: p.stoneR });
  // tiny dormer for variant 1
  if (variant === 1) {
    isoBox(c, AX - 4, wallTop - 6, 5, 2.6, 7, { top: p.trim, left: p.wallL, right: p.wallR });
    gableRoof(c, AX - 4, wallTop - 13, 5, 2.6, 6, { roof: p.roof, roofLight: p.trim, gable: p.wallL, overhang: 1.2, ridge: p.roofRidge });
  }
  // shrubs
  blobCluster(c, AX - 25, BY - 3, 5.5, '#7da35c');
  blobCluster(c, AX + 24, BY + 1, 4.2, '#8bae63');
}

function resTownhouse(c, glow, p, variant) {
  isoBox(c, AX, BY, 28, 14, 4, STONE);
  const by = BY - 4, hw = 24, hh = 12, H = 48 + variant * 3;
  const wallTop = by - H;
  isoBox(c, AX, by, hw, hh, H, { top: p.trim, left: p.wallL, right: p.wallR });
  const L = { x: AX - hw, y: by }, B = { x: AX, y: by + hh }, R = { x: AX + hw, y: by };

  // base course + cornice
  faceFill(c, L, B, H, 0, 1, 0, 0.08, p.stoneR, null);
  faceFill(c, B, R, H, 0, 1, 0, 0.08, p.stoneL, null);
  faceFill(c, L, B, H, 0, 1, 0.955, 1, shade(p.wallL, -0.16), null);
  faceFill(c, B, R, H, 0, 1, 0.955, 1, shade(p.wallR, -0.16), null);

  drawWindows(c, glow, L, B, H, {
    cols: 3, rows: 3, mx: 0.17, my: 0.11, fillW: 0.54, fillH: 0.48,
    glass: '#486675', glass2: '#5e8390', frame: p.trim, lit: 0.58, seed: 11 + variant, coolChance: 0.15, warm: '#ffd17c',
  });
  drawWindows(c, glow, B, R, H, {
    cols: 2, rows: 3, mx: 0.15, my: 0.11, fillW: 0.6, fillH: 0.48,
    glass: '#486675', glass2: '#5e8390', frame: p.trim, lit: 0.55, seed: 23 + variant, coolChance: 0.1, warm: '#ffd17c',
  });
  // accent pilaster
  faceFill(c, B, R, H, 0.475, 0.53, 0.04, 0.96, p.brick, rgba('#2a1c20', 0.18), 0.5);

  // door on left margin
  faceFill(c, L, B, H, 0.028, 0.155, 0.03, 0.34, p.door, 'rgba(36,24,28,0.45)', 0.8);
  faceFill(c, L, B, H, 0.06, 0.128, 0.2, 0.3, shade(p.door, 0.16), null);
  faceFill(c, L, B, H, 0.02, 0.165, 0, 0.03, p.stoneL, null);
  stripedAwning(c, L, B, H, 0.0, 0.185, 0.37, [p.accent, p.trim, p.accent], { vh: 0.05, offX: -3, offY: 2.2, valance: 0.028 });

  // balconies on right face
  for (const v of [0.37, 0.635]) {
    const slab = faceQuad(B, R, H, 0.1, 0.46, v - 0.04, v).map((pt) => [pt.x + 3.2, pt.y + 1.6]);
    fillPoly(c, slab, shade(p.trim, -0.12), STROKE, 0.6);
    for (let i = 0; i <= 4; i++) {
      const pt = facePoint(B, R, H, 0.1 + 0.36 * i / 4, v);
      line(c, pt.x + 3.2, pt.y + 0.6, pt.x + 3.2, pt.y - 5.6, 'rgba(64,46,46,0.62)', 0.9);
    }
    const a = facePoint(B, R, H, 0.1, v), b = facePoint(B, R, H, 0.46, v);
    line(c, a.x + 3.2, a.y - 5, b.x + 3.2, b.y - 5, 'rgba(64,46,46,0.7)', 1.1);
  }
  // flower boxes on upper left windows
  const fb = facePoint(L, B, H, 0.3, 0.58);
  faceFill(c, L, B, H, 0.24, 0.45, 0.54, 0.572, '#8a5a3e', null);
  ellipseBlob(c, fb.x - 3, fb.y, 1.8, 1.8, '#e78a6a');
  ellipseBlob(c, fb.x + 1, fb.y - 0.5, 1.8, 1.8, '#e9b05c');
  ellipseBlob(c, fb.x + 4.5, fb.y + 0.5, 1.7, 1.7, '#7da35c');

  hipRoof(c, AX, wallTop, hw, hh, 9, { roof: p.roof, roofLight: p.roofLight, top: p.roofTop }, { flat: true, cap: null });
  // rooftop water tank + vent + skylight
  isoCylinder(c, AX - 9, wallTop - 2, 5, 11, {
    side: p.chimney, top: p.chimneyTop, sideDark: shade(p.chimney, -0.25), sideLight: shade(p.chimney, 0.12),
  }, { bands: [{ v: 0.45, color: rgba('#3a2a26', 0.28), w: 1 }] });
  isoBox(c, AX + 8, wallTop - 2, 5, 2.5, 4, { top: p.trim, left: p.stoneL, right: p.stoneR });
  faceFill(c, { x: AX - 3, y: wallTop - 6 }, { x: AX + 6, y: wallTop - 1.5 }, 0, 0.1, 0.9, 0.8, 0.82, null);
}

function resTower(c, glow, p, variant) {
  isoBox(c, AX, BY, 28, 14, 4, STONE);
  const by = BY - 4, hw = 23, hh = 11.5, H = 84;
  const wallTop = by - H;
  isoBox(c, AX, by, hw, hh, H, { top: p.trim, left: p.wallL, right: p.wallR });
  const L = { x: AX - hw, y: by }, B = { x: AX, y: by + hh }, R = { x: AX + hw, y: by };

  // ground floor base course
  faceFill(c, L, B, H, 0, 1, 0, 0.075, p.stoneR, null);
  faceFill(c, B, R, H, 0, 1, 0, 0.075, p.stoneL, null);

  drawWindows(c, glow, L, B, H, {
    cols: 3, rows: 6, mx: 0.17, my: 0.09, fillW: 0.54, fillH: 0.5,
    glass: '#45606e', glass2: '#5b7f8b', frame: p.trim, lit: 0.62, seed: 31 + variant, coolChance: 0.12, warm: '#ffd17d',
  });
  drawWindows(c, glow, B, R, H, {
    cols: 2, rows: 6, mx: 0.15, my: 0.09, fillW: 0.62, fillH: 0.5,
    glass: '#45606e', glass2: '#5b7f8b', frame: p.trim, lit: 0.58, seed: 43 + variant, coolChance: 0.1, warm: '#ffd17d',
  });
  // brick pilaster + cornice
  faceFill(c, L, B, H, 0.455, 0.545, 0.055, 0.98, p.brick, rgba('#2a1c20', 0.18), 0.5);
  faceFill(c, L, B, H, 0, 1, 0.965, 1, shade(p.wallL, -0.16), null);
  faceFill(c, B, R, H, 0, 1, 0.965, 1, shade(p.wallR, -0.16), null);

  // balconies on right face, upper floors
  for (let r = 1; r < 6; r++) {
    const v = 0.09 + 0.82 * (r + 0.5) / 6;
    const slab = faceQuad(B, R, H, 0.1, 0.44, v - 0.042, v - 0.022).map((pt) => [pt.x + 3, pt.y + 1.5]);
    fillPoly(c, slab, shade(p.trim, -0.12), STROKE, 0.55);
    const a = facePoint(B, R, H, 0.1, v - 0.022), b = facePoint(B, R, H, 0.44, v - 0.022);
    line(c, a.x + 3, a.y - 4.6, b.x + 3, b.y - 4.6, 'rgba(64,46,46,0.62)', 1);
    for (let i = 0; i <= 3; i++) {
      const pt = facePoint(B, R, H, 0.1 + 0.34 * i / 3, v - 0.022);
      line(c, pt.x + 3, pt.y, pt.x + 3, pt.y - 4.4, 'rgba(64,46,46,0.55)', 0.8);
    }
  }

  // entrance
  faceFill(c, L, B, H, 0.026, 0.152, 0.02, 0.15, p.door, 'rgba(36,24,28,0.45)', 0.8);
  faceFill(c, L, B, H, 0.062, 0.12, 0.085, 0.13, shade(p.door, 0.16), null);
  stripedAwning(c, L, B, H, 0.0, 0.18, 0.175, [p.accent, p.trim, p.accent], { vh: 0.028, offX: -3, offY: 2, valance: 0.016 });

  // crown variants
  if (variant === 0) {
    isoBox(c, AX, wallTop, 16, 8, 12, { top: p.trim, left: p.wallL, right: p.wallR });
    hipRoof(c, AX, wallTop - 12, 16, 8, 9, { roof: p.roof, roofLight: p.roofLight, top: p.roofTop }, { overhang: 2 });
    const dA = { x: AX - 16, y: wallTop - 12 }, dB = { x: AX, y: wallTop - 4 };
    windowRect(c, glow, dA, dB, 12, 0.3, 0.7, 0.24, 0.7, { frame: p.trim, glass: '#4d6d7a', rnd: 0.2, lit: 0.8, warm: '#ffd17d' });
  } else if (variant === 1) {
    isoBox(c, AX, wallTop, 17, 8.5, 5, { top: '#9db978', left: '#8aa968', right: '#77955c' });
    blobCluster(c, AX - 8, wallTop - 8, 5.5, '#7da35c');
    blobCluster(c, AX + 6, wallTop - 7, 4.8, '#8bae63');
    isoBox(c, AX + 1, wallTop - 4, 3.2, 1.6, 9, { top: p.roof, left: p.accent, right: p.accent2 });
    gableRoof(c, AX + 1, wallTop - 13, 4, 2, 4.5, { roof: p.roof, roofLight: p.trim, gable: p.wallL, overhang: 1.2 });
  } else {
    isoBox(c, AX, wallTop, 16, 8, 14, { top: p.trim, left: p.wallL, right: p.wallR });
    gableRoof(c, AX, wallTop - 14, 16, 8, 11, { roof: p.roof, roofLight: p.roofLight, gable: p.wallL, ridge: p.roofRidge });
  }
}

export function drawResidential(c, glow, level, variant) {
  const p = RES_PALS[((variant % 3) + 3) % 3];
  if (level <= 1) resCottage(c, glow, p, variant);
  else if (level === 2) resTownhouse(c, glow, p, variant);
  else resTower(c, glow, p, variant);
}

function comShop(c, glow, p, variant) {
  isoBox(c, AX, BY, 28, 14, 3, { top: p.roofL, left: p.roofR, right: p.roof });
  const by = BY - 3, hw = 26, hh = 13, H = 24;
  const wallTop = by - H;
  isoBox(c, AX, by, hw, hh, H, { top: p.roofL, left: p.wallL, right: p.wallR });
  const L = { x: AX - hw, y: by }, B = { x: AX, y: by + hh }, R = { x: AX + hw, y: by };

  // storefront glass
  windowRect(c, glow, L, B, H, 0.07, 0.45, 0.07, 0.57, { frame: p.trim, glass: p.glass, cross: false, rnd: 0.12, warm: '#ffd889', lit: 0.92 });
  windowRect(c, glow, L, B, H, 0.52, 0.9, 0.07, 0.57, { frame: p.trim, glass: p.glass2, cross: false, rnd: 0.42, warm: '#ffd889', lit: 0.92 });
  for (const u of [0.183, 0.296, 0.63, 0.746]) {
    const a = facePoint(L, B, H, u, 0.075), b = facePoint(L, B, H, u, 0.555);
    line(c, a.x, a.y, b.x, b.y, rgba(p.trim, 0.75), 0.9);
  }
  // striped awning
  stripedAwning(c, L, B, H, 0.045, 0.93, 0.6, [p.accent, p.trim, p.accent, p.accent2, p.trim, p.accent], { vh: 0.095, offX: -4, offY: 2.5, valance: 0.04 });
  // sign band
  faceFill(c, L, B, H, 0.06, 0.91, 0.74, 0.92, p.trim, 'rgba(46,30,36,0.3)', 0.6);
  faceFill(c, L, B, H, 0.12, 0.36, 0.785, 0.875, p.accent2, null);
  faceFill(c, L, B, H, 0.4, 0.5, 0.785, 0.875, p.accent, null);
  faceFill(c, L, B, H, 0.54, 0.68, 0.785, 0.875, p.accent2, null);
  faceFill(c, L, B, H, 0.72, 0.84, 0.785, 0.875, p.accent, null);

  // right face: door + window
  faceFill(c, B, R, H, 0.11, 0.31, 0.0, 0.62, shade(p.accent2, -0.2), 'rgba(36,24,28,0.45)', 0.8);
  faceFill(c, B, R, H, 0.155, 0.265, 0.3, 0.54, p.glass, rgba('#fff', 0.28), 0.6);
  windowRect(c, glow, B, R, H, 0.52, 0.87, 0.1, 0.55, { frame: p.trim, glass: p.glass2, rnd: 0.08, warm: '#ffd889', lit: 0.92 });
  stripedAwning(c, B, R, H, 0.055, 0.39, 0.64, [p.accent, p.trim, p.accent, p.accent2], { vh: 0.075, offX: 3.5, offY: 2.5, valance: 0.03 });

  // rooftop clutter
  isoBox(c, AX - 10, wallTop + 3, 6, 3, 5, { top: '#e4ded2', left: '#b8b3a8', right: '#a39e94' });
  isoBox(c, AX + 8, wallTop + 1, 4, 2, 7, { top: p.accent2, left: shade(p.accent, -0.12), right: p.accent });
  isoBox(c, AX + 8, wallTop - 6, 4.7, 2.35, 2, { top: p.trim, left: p.accent, right: p.accent2 });
  // neon sign
  isoBox(c, AX + 15, wallTop + 4, 1.4, 0.8, 15, { top: '#6a5a50', left: '#5a4c44', right: '#4c403a' });
  const sA = { x: AX + 5, y: wallTop - 5 }, sB = { x: AX + 15, y: wallTop };
  faceFill(c, sA, sB, 13, 0.06, 0.94, 0.1, 0.86, p.accent, 'rgba(58,36,24,0.45)', 0.7);
  faceFill(c, sA, sB, 13, 0.2, 0.44, 0.32, 0.66, p.trim, null);
  faceFill(c, sA, sB, 13, 0.56, 0.8, 0.32, 0.66, p.trim, null);
  faceFill(glow, sA, sB, 13, 0.06, 0.94, 0.1, 0.86, rgba('#ffc46e', 0.62));
}

function comOffice(c, glow, p, variant) {
  isoBox(c, AX, BY, 28, 14, 4, { top: '#dcd4c6', left: '#c4b9a6', right: '#aa9f8c' });
  const by = BY - 4, hw = 24.5, hh = 12.2, H = 62 + (variant % 2) * 6;
  const wallTop = by - H;
  isoBox(c, AX, by, hw, hh, H, { top: '#cfd6d4', left: p.wallL, right: p.wallR });
  const L = { x: AX - hw, y: by }, B = { x: AX, y: by + hh }, R = { x: AX + hw, y: by };

  drawWindows(c, glow, L, B, H, {
    cols: 4, rows: 5, mx: 0.1, my: 0.07, fillW: 0.72, fillH: 0.62,
    glass: '#3f6f88', glass2: '#5e96aa', frame: p.trim, lit: 0.56, seed: 41 + variant, coolChance: 0.5, warm: '#ffd488', cool: '#a8ecf2',
  });
  drawWindows(c, glow, B, R, H, {
    cols: 3, rows: 5, mx: 0.1, my: 0.07, fillW: 0.72, fillH: 0.62,
    glass: '#3f6f88', glass2: '#5e96aa', frame: p.trim, lit: 0.52, seed: 53 + variant, coolChance: 0.45, warm: '#ffd488', cool: '#a8ecf2',
  });
  // accent piers and base band
  faceFill(c, L, B, H, 0, 1, 0, 0.05, p.accent2, null);
  faceFill(c, B, R, H, 0, 1, 0, 0.05, shade(p.accent2, -0.08), null);
  faceFill(c, L, B, H, 0.0, 0.03, 0, 1, p.accent2, rgba('#2a1c20', 0.2), 0.5);
  faceFill(c, L, B, H, 0.97, 1.0, 0, 1, p.accent, rgba('#2a1c20', 0.2), 0.5);
  faceFill(c, B, R, H, 0.475, 0.525, 0.04, 1, p.accent, rgba('#2a1c20', 0.22), 0.5);

  // entrance on left margin
  faceFill(c, L, B, H, 0.035, 0.15, 0.045, 0.17, shade(p.roof, -0.22), 'rgba(36,24,28,0.45)', 0.7);
  stripedAwning(c, L, B, H, 0.01, 0.18, 0.2, [p.accent, p.trim, p.accent], { vh: 0.05, offX: -3, offY: 2, valance: 0.025 });

  // roof mechanics
  isoBox(c, AX - 9, wallTop + 3, 8, 4, 6, { top: '#dfe3df', left: '#b6bebc', right: '#9ba5a3' });
  isoBox(c, AX + 5, wallTop + 3, 6, 3, 4, { top: '#d5dad6', left: '#aab3b1', right: '#919b99' });
  // billboard on roof
  const sA = { x: AX - 11, y: wallTop - 8 }, sB = { x: AX + 3, y: wallTop - 1 };
  line(c, AX - 9, wallTop - 1, AX - 9, wallTop - 12, '#6d6259', 1.6);
  line(c, AX + 1, wallTop + 1, AX + 1, wallTop - 8, '#6d6259', 1.6);
  faceFill(c, sA, sB, 13, 0, 1, 0, 1, p.trim, 'rgba(46,30,36,0.4)', 0.7);
  faceFill(c, sA, sB, 13, 0.08, 0.92, 0.16, 0.86, p.accent, null);
  faceFill(c, sA, sB, 13, 0.14, 0.55, 0.36, 0.66, p.trim, null);
  faceFill(c, sA, sB, 13, 0.62, 0.86, 0.36, 0.66, p.trim, null);
  faceFill(glow, sA, sB, 13, 0.08, 0.92, 0.16, 0.86, rgba('#ffcf82', 0.5));

  // antenna mast + red beacon
  const mx = AX + 11, mBase = wallTop - 2;
  line(c, mx, mBase, mx, mBase - 26, '#6f7b84', 1.7);
  line(c, mx - 5, mBase - 16, mx + 5, mBase - 16, '#6f7b84', 1.1);
  line(c, mx - 3, mBase - 22, mx + 3, mBase - 22, '#6f7b84', 1.0);
  ellipseBlob(c, mx, mBase - 27, 2, 2, '#e2685a');
  ellipseBlob(glow, mx, mBase - 27, 3.4, 3.4, 'rgba(255,116,94,0.95)');
}

function comTower(c, glow, p, variant) {
  isoBox(c, AX, BY, 29, 14.5, 4, { top: '#ded5c6', left: '#c6bba8', right: '#aca18e' });
  const by0 = BY - 4, podH = 20, phw = 27, phh = 13.5;
  isoBox(c, AX, by0, phw, phh, podH, { top: p.roofL, left: p.wallL, right: p.wallR });
  const pL = { x: AX - phw, y: by0 }, pB = { x: AX, y: by0 + phh }, pR = { x: AX + phw, y: by0 };
  const podTop = by0 - podH;

  // glowing lobby storefronts
  const lobbies = [
    [pL, pB, 0.06, 0.43, 0.12], [pL, pB, 0.5, 0.94, 0.38], [pB, pR, 0.08, 0.5, 0.2], [pB, pR, 0.58, 0.92, 0.56],
  ];
  for (const [A, B, u0, u1, rnd] of lobbies) {
    windowRect(c, glow, A, B, podH, u0, u1, 0.08, 0.78, { frame: p.trim, glass: p.glass, cross: false, rnd, warm: '#ffd88c', lit: 0.94 });
    for (let i = 1; i < 3; i++) {
      const u = u0 + (u1 - u0) * i / 3;
      const a = facePoint(A, B, podH, u, 0.085), b = facePoint(A, B, podH, u, 0.775);
      line(c, a.x, a.y, b.x, b.y, rgba(p.trim, 0.7), 1);
    }
  }
  // canopy
  stripedAwning(c, pL, pB, podH, 0.2, 0.62, 0.84, [p.accent, p.trim, p.accent, p.accent2, p.trim, p.accent], { vh: 0.09, offX: -4, offY: 2.5, valance: 0.035 });
  faceFill(c, pL, pB, podH, 0, 1, 0.955, 1, shade(p.wallL, -0.14), null);
  faceFill(c, pB, pR, podH, 0, 1, 0.955, 1, shade(p.wallR, -0.14), null);

  // tower shaft
  const thw = 20, thh = 10, TH = 96;
  isoBox(c, AX, podTop, thw, thh, TH, { top: p.roofL, left: p.wallL, right: p.wallR });
  const tL = { x: AX - thw, y: podTop }, tB = { x: AX, y: podTop + thh }, tR = { x: AX + thw, y: podTop };
  const tTop = podTop - TH;
  drawWindows(c, glow, tL, tB, TH, {
    cols: 3, rows: 7, mx: 0.13, my: 0.05, fillW: 0.66, fillH: 0.58,
    glass: '#3c6a84', glass2: '#5f9bb0', frame: p.trim, lit: 0.6, seed: 61 + variant, coolChance: 0.55, warm: '#ffd488', cool: '#a8ecf2',
  });
  drawWindows(c, glow, tB, tR, TH, {
    cols: 2, rows: 7, mx: 0.14, my: 0.05, fillW: 0.72, fillH: 0.58,
    glass: '#3c6a84', glass2: '#5f9bb0', frame: p.trim, lit: 0.56, seed: 73 + variant, coolChance: 0.5, warm: '#ffd488', cool: '#a8ecf2',
  });
  // corner mullion strips
  faceFill(c, tL, tB, TH, 0.0, 0.03, 0, 1, p.accent2, rgba('#2a1c20', 0.22), 0.5);
  faceFill(c, tL, tB, TH, 0.97, 1.0, 0, 1, p.accent, rgba('#2a1c20', 0.22), 0.5);
  faceFill(c, tB, tR, TH, 0.475, 0.525, 0, 1, p.accent2, rgba('#2a1c20', 0.22), 0.5);
  // crown
  isoBox(c, AX, tTop, 14, 7, 10, { top: p.trim, left: p.wallL, right: p.wallR });
  const cL = { x: AX - 14, y: tTop }, cB = { x: AX, y: tTop + 7 }, cR = { x: AX + 14, y: tTop };
  drawWindows(c, glow, cL, cB, 10, {
    cols: 3, rows: 1, mx: 0.14, my: 0.2, fillW: 0.58, fillH: 0.54,
    glass: '#4a8097', glass2: '#6fb0c2', frame: p.trim, lit: 0.86, seed: 91 + variant, coolChance: 0.6, warm: '#ffe09a', cool: '#b5f2f7',
  });
  drawWindows(c, glow, cB, cR, 10, {
    cols: 2, rows: 1, mx: 0.14, my: 0.2, fillW: 0.62, fillH: 0.54,
    glass: '#4a8097', glass2: '#6fb0c2', frame: p.trim, lit: 0.82, seed: 93 + variant, coolChance: 0.55, warm: '#ffe09a', cool: '#b5f2f7',
  });
  // rooftop sign + spire
  const spireBase = tTop - 10;
  isoBox(c, AX + 7, spireBase + 3, 4.5, 2.2, 7, { top: p.accent, left: p.accent2, right: shade(p.accent2, -0.16) });
  line(c, AX - 2, spireBase, AX - 2, spireBase - 27, '#7c8892', 1.8);
  line(c, AX - 7, spireBase - 16, AX + 3, spireBase - 16, '#7c8892', 1.1);
  ellipseBlob(c, AX - 2, spireBase - 28, 2.2, 2.2, '#e26a58');
  ellipseBlob(glow, AX - 2, spireBase - 28, 3.6, 3.6, 'rgba(255,120,96,0.95)');
  // subtle red beacon on the roof sign
  ellipseBlob(glow, AX + 7, spireBase + 1.5, 4, 4, rgba('#ffb066', 0.55));
}

export function drawCommercial(c, glow, level, variant) {
  const p = COM_PALS[((variant % 3) + 3) % 3];
  if (level <= 1) comShop(c, glow, p, variant);
  else if (level === 2) comOffice(c, glow, p, variant);
  else comTower(c, glow, p, variant);
}
