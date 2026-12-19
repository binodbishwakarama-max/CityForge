// Industrial buildings and monorail stations.
import {
  shade, rgba, isoBox, isoCylinder, gableRoof, facePoint, faceFill, drawWindows,
  stripedAwning, fillPoly, line, ellipseBlob,
} from './paper.js';
import { BLD, windowRect } from './buildings.js';

const AX = BLD.ax;
const BY = BLD.ay + 2;
const STROKE = 'rgba(42,28,38,0.36)';

const IND_PALS = [
  {
    wallL: '#c9c2b4', wallR: '#b0a798', roof: '#c46b4a', roofLight: '#d88462', roofDark: '#9f5339',
    trim: '#e9e1d2', steel: '#7f8c92', steelDark: '#5e6a70', accent: '#e2a24a', tank: '#b9c0bf',
    tankL: '#d3d9d7', chimney: '#a4614b', brick: '#b98570', door: '#d08a55',
  },
  {
    wallL: '#b96a58', wallR: '#9e5546', roof: '#8d969b', roofLight: '#a7b0b5', roofDark: '#6f787d',
    trim: '#eadfce', steel: '#8b989e', steelDark: '#66737a', accent: '#e6b05c', tank: '#bdb6a8',
    tankL: '#d8d2c4', chimney: '#8d5a4a', brick: '#c48772', door: '#d9a05e',
  },
  {
    wallL: '#a8ad92', wallR: '#8d937a', roof: '#c98052', roofLight: '#dd986a', roofDark: '#a4643d',
    trim: '#e9e2d2', steel: '#7b8789', steelDark: '#5c686a', accent: '#e0a54e', tank: '#b5b7a8',
    tankL: '#d2d4c5', chimney: '#8f7a5c', brick: '#b59a72', door: '#d39a58',
  },
];

const CONCRETE = { top: '#bdb6a8', left: '#a39c8e', right: '#8c8578' };

function stack(c, glow, x, baseY, rx, h, p, opts = {}) {
  const side = opts.side || p.chimney;
  const top = isoCylinder(c, x, baseY, rx, h, {
    side, top: shade(side, 0.3), sideDark: shade(side, -0.28), sideLight: shade(side, 0.1),
  }, {
    hole: 'rgba(38,30,36,0.85)',
    bands: [
      { v: 0.2, color: rgba('#2e2226', 0.25), w: 1.6 },
      { v: 0.55, color: rgba('#fff2dc', 0.22), w: 1.5 },
      { v: 0.82, color: rgba(p.accent, 0.75), w: 2.6 },
    ],
  });
  // lip
  c.beginPath();
  c.ellipse(x, top, rx, rx * 0.42, 0, 0, Math.PI * 2);
  c.strokeStyle = shade(side, 0.35);
  c.lineWidth = 1.6;
  c.stroke();
  if (glow) ellipseBlob(glow, x, top + 1, rx * 0.5, rx * 0.24, 'rgba(255,150,80,0.5)');
  return top;
}

function tank(c, x, baseY, rx, h, p) {
  const top = isoCylinder(c, x, baseY, rx, h, {
    side: p.tank, top: p.tankL, sideDark: shade(p.tank, -0.24), sideLight: shade(p.tank, 0.12),
  }, {
    bands: [
      { v: 0.25, color: rgba('#2e2a2c', 0.22), w: 1.2 },
      { v: 0.72, color: rgba('#2e2a2c', 0.2), w: 1.2 },
    ],
  });
  // dome cap
  c.beginPath();
  c.ellipse(x, top, rx * 0.92, rx * 0.38, 0, Math.PI, 0);
  c.fillStyle = p.tankL;
  c.fill();
  c.strokeStyle = STROKE; c.lineWidth = 0.8; c.stroke();
  // ladder
  line(c, x - rx * 0.45, top + 2, x - rx * 0.45, baseY - 1, rgba('#3a2c2c', 0.35), 1);
  for (let i = 1; i <= 4; i++) {
    const y = top + 2 + (h - 4) * i / 5;
    line(c, x - rx * 0.45, y, x - rx * 0.45 + 2.4, y, rgba('#3a2c2c', 0.3), 0.8);
  }
  return top;
}

function indWindows(c, glow, A, B, H, cols, rows, seed, o = {}) {
  drawWindows(c, glow, A, B, H, {
    cols, rows, mx: o.mx ?? 0.09, my: o.my ?? 0.14, fillW: o.fillW ?? 0.56, fillH: o.fillH ?? 0.44,
    glass: '#41525c', glass2: '#5d7480', frame: o.frame || '#e9e1d2', lit: o.lit ?? 0.52,
    seed, coolChance: 0.06, warm: '#ffc66e',
  });
}

function indWorkshop(c, glow, p, variant) {
  isoBox(c, AX, BY, 28.5, 14.2, 3, CONCRETE);
  const by = BY - 3, hw = 25.5, hh = 12.7, H = 24;
  const wallTop = by - H;
  isoBox(c, AX, by, hw, hh, H, { top: p.trim, left: p.wallL, right: p.wallR });
  const L = { x: AX - hw, y: by }, B = { x: AX, y: by + hh }, R = { x: AX + hw, y: by };
  // roller door
  faceFill(c, L, B, H, 0.08, 0.44, 0.02, 0.76, p.trim, STROKE, 0.7);
  faceFill(c, L, B, H, 0.1, 0.42, 0.05, 0.72, p.door, 'rgba(40,28,30,0.38)', 0.7);
  for (let i = 1; i < 5; i++) {
    const v = 0.05 + 0.67 * i / 5;
    const a = facePoint(L, B, H, 0.1, v), b = facePoint(L, B, H, 0.42, v);
    line(c, a.x, a.y, b.x, b.y, rgba('#3a2620', 0.3), 1);
  }
  // stencil number on door
  faceFill(c, L, B, H, 0.2, 0.32, 0.36, 0.5, rgba('#fff4e2', 0.75), null);
  // sign above door
  faceFill(c, L, B, H, 0.07, 0.45, 0.81, 0.94, p.trim, STROKE, 0.6);
  faceFill(c, L, B, H, 0.11, 0.25, 0.845, 0.905, p.accent, null);
  faceFill(c, L, B, H, 0.29, 0.41, 0.845, 0.905, p.steel, null);
  // window left + right
  windowRect(c, glow, L, B, H, 0.56, 0.84, 0.36, 0.68, { frame: p.trim, glass: '#465a64', rnd: 0.25, lit: 0.8, warm: '#ffc66e' });
  drawWindows(c, glow, B, R, H, {
    cols: 2, rows: 1, mx: 0.14, my: 0.3, fillW: 0.5, fillH: 0.42,
    glass: '#465a64', glass2: '#5d7480', frame: p.trim, lit: 0.5, seed: 101 + variant, coolChance: 0.05, warm: '#ffc66e',
  });
  // rusty streak accents
  faceFill(c, B, R, H, 0.08, 0.11, 0.3, 0.95, rgba(p.steelDark, 0.3), null);
  // roof
  gableRoof(c, AX, wallTop, hw, hh, 11, {
    roof: p.roof, roofLight: p.roofLight, gable: p.wallL, ridge: p.roofLight, shade: '#3a2430',
  });
  // chimney + pipe
  stack(c, glow, AX + 8, wallTop - 2, 3.6, 30, p);
  line(c, AX + 8, wallTop - 4, AX - 8, wallTop - 2, rgba(p.steelDark, 0.7), 2.2);
  // crates by the pad
  const wood = { top: '#d9b27c', left: '#c69c66', right: '#a98251' };
  isoBox(c, AX - 24, BY - 3, 4.4, 2.2, 6, wood);
  isoBox(c, AX - 17.5, BY - 1, 3.6, 1.8, 4.5, { top: '#e3c08c', left: '#cfa773', right: '#b28c5a' });
}

function indFactory(c, glow, p, variant) {
  isoBox(c, AX, BY, 29, 14.5, 3, CONCRETE);
  const by = BY - 3, hw = 27, hh = 13.5, H = 38;
  const wallTop = by - H;
  isoBox(c, AX, by, hw, hh, H, { top: p.trim, left: p.wallL, right: p.wallR });
  const L = { x: AX - hw, y: by }, B = { x: AX, y: by + hh }, R = { x: AX + hw, y: by };
  // corrugated banding
  faceFill(c, L, B, H, 0, 1, 0, 0.09, shade(p.wallR, -0.2), null);
  faceFill(c, B, R, H, 0, 1, 0, 0.09, shade(p.wallR, -0.14), null);
  for (let i = 1; i <= 5; i++) {
    const v = i / 6;
    const a = facePoint(L, B, H, 0.02, v), b = facePoint(L, B, H, 0.98, v);
    line(c, a.x, a.y, b.x, b.y, rgba('#2e2226', 0.08), 0.8);
  }
  indWindows(c, glow, L, B, H, 4, 2, 111 + variant, { mx: 0.08, my: 0.15, fillW: 0.54, fillH: 0.4 });
  indWindows(c, glow, B, R, H, 2, 2, 121 + variant, { mx: 0.14, my: 0.15, fillW: 0.56, fillH: 0.4 });
  // loading bay
  const u0 = 0.36, u1 = 0.56;
  faceFill(c, L, B, H, u0, u1, 0.12, 0.52, shade(p.wallR, -0.32), STROKE, 0.7);
  faceFill(c, L, B, H, u0 + 0.015, u1 - 0.015, 0.125, 0.34, rgba('#1f1a22', 0.55), null);
  stripedAwning(c, L, B, H, u0 - 0.06, u1 + 0.06, 0.56, [p.accent, p.trim, p.accent, p.trim], { vh: 0.07, offX: -3, offY: 2, valance: 0.03 });
  // roof
  gableRoof(c, AX, wallTop, hw, hh, 13, {
    roof: p.roof, roofLight: p.roofLight, gable: p.wallL, ridge: p.roofLight, shade: '#3a2430',
  });
  // tank + stacks
  tank(c, AX + 16, BY - 2, 6.4, 16, p);
  line(c, AX + 10, wallTop - 18, AX + 14, BY - 18, rgba(p.steelDark, 0.8), 2.6);
  line(c, AX + 10, wallTop - 17, AX + 14, BY - 18, rgba(p.steelLight || '#dfe6e6', 0.35), 0.9);
  stack(c, glow, AX - 9, wallTop - 4, 4.6, 44, p);
  stack(c, glow, AX + 7, wallTop - 2, 3.8, 32, p);
  // roof vents
  isoBox(c, AX - 1, wallTop - 1, 4, 2, 5, { top: p.steel, left: p.steelDark, right: shade(p.steelDark, -0.15) });
}

function indPlant(c, glow, p, variant) {
  isoBox(c, AX, BY, 29, 14.5, 3, CONCRETE);
  const by = BY - 3, hw = 28, hh = 14, H = 44;
  const wallTop = by - H;
  isoBox(c, AX, by, hw, hh, H, { top: p.trim, left: p.wallL, right: p.wallR });
  const L = { x: AX - hw, y: by }, B = { x: AX, y: by + hh }, R = { x: AX + hw, y: by };
  faceFill(c, L, B, H, 0, 1, 0, 0.07, shade(p.wallR, -0.22), null);
  faceFill(c, B, R, H, 0, 1, 0, 0.07, shade(p.wallR, -0.16), null);
  indWindows(c, glow, L, B, H, 5, 2, 131 + variant, { mx: 0.07, my: 0.2, fillW: 0.5, fillH: 0.38 });
  indWindows(c, glow, B, R, H, 3, 2, 141 + variant, { mx: 0.12, my: 0.2, fillW: 0.52, fillH: 0.38 });
  // hazard stripe + big bay door
  faceFill(c, L, B, H, 0.05, 0.23, 0.05, 0.42, shade(p.wallR, -0.3), STROKE, 0.7);
  for (let i = 0; i < 4; i++) {
    const uu = 0.06 + i * 0.042;
    faceFill(c, L, B, H, uu, uu + 0.02, 0.06, 0.41, rgba(p.accent, 0.7), null);
  }
  faceFill(c, L, B, H, 0.04, 0.24, 0.44, 0.52, p.accent, STROKE, 0.6);
  // roof
  gableRoof(c, AX, wallTop, hw, hh, 12, {
    roof: p.roof, roofLight: p.roofLight, gable: p.wallL, ridge: p.roofLight, shade: '#3a2430',
  });
  // pipes
  line(c, AX - 16, wallTop - 8, AX + 9, wallTop - 8, rgba(p.steelDark, 0.85), 3.2);
  line(c, AX - 16, wallTop - 9, AX + 9, wallTop - 9, rgba('#f2f4ef', 0.35), 1);
  // big primary stack
  stack(c, glow, AX - 10, wallTop + 2, 7.4, 62, p);
  // second stack
  stack(c, glow, AX + 10, wallTop, 4.4, 46, p);
  // silos front-right
  tank(c, AX + 20, BY - 1, 5.6, 21, p);
  tank(c, AX + 11.5, BY + 1, 4.6, 15, p);
  // connecting walkway
  line(c, AX - 10, wallTop - 24, AX + 10, wallTop - 20, rgba(p.steel, 0.85), 2.2);
  line(c, AX - 10, wallTop - 24, AX + 10, wallTop - 20, rgba('#fff6e6', 0.28), 0.8);
}

export function smokePoints(zone, level, variant) {
  if (zone !== 'ind') return [];
  if (level <= 1) return [[8, -59]];
  if (level === 2) return [[-9, -89], [8, -74]];
  return [[-10, -111], [10, -96]];
}

export function drawIndustrial(c, glow, level, variant) {
  const p = IND_PALS[((variant % 3) + 3) % 3];
  if (level <= 1) indWorkshop(c, glow, p, variant);
  else if (level === 2) indFactory(c, glow, p, variant);
  else indPlant(c, glow, p, variant);
}

// ------------------------- Monorail stations -------------------------

export const STN = { w: 158, h: 186, ax: 79, ay: 168 };

const STN_PALS = [
  { frame: '#3f7075', frameD: '#2e5a5f', deck: '#eddfc7', deckD: '#cfbea2', canopy: '#d97857', canopyL: '#e99272', canopyR: '#c4664a', gable: '#f8ecd9', trim: '#fff4e2', accent: '#f0a35e', glass: '#5f9fb0', glassL: '#9ad0d8' },
  { frame: '#4b6a88', frameD: '#395572', deck: '#efe1cb', deckD: '#d0bfa4', canopy: '#e2a452', canopyL: '#f0b96c', canopyR: '#c98c3e', gable: '#fbf0dd', trim: '#fff5e6', accent: '#d97857', glass: '#5f97b4', glassL: '#9ac7dc' },
  { frame: '#6a5d7d', frameD: '#544868', deck: '#eee0cc', deckD: '#d0bea6', canopy: '#4f8a83', canopyL: '#66a39a', canopyR: '#3f746e', gable: '#f7efdf', trim: '#fff4e6', accent: '#e9b05c', glass: '#5c94b0', glassL: '#97c6da' },
];

export function drawStation(c, glow, variant) {
  const p = STN_PALS[((variant % 3) + 3) % 3];
  const SX = STN.ax, SY = STN.ay;
  const by = SY + 2;
  // plaza
  isoBox(c, SX, by, 29.5, 14.8, 3, { top: '#e2d3bb', left: '#c9b99e', right: '#b2a287' });
  // plaza paving lines
  const gy = by - 3;
  for (const u of [0.25, 0.5, 0.75]) {
    const a = facePoint({ x: SX - 29.5, y: gy }, { x: SX, y: gy + 14.8 }, 0, u, 0);
    line(c, a.x, a.y, a.x, a.y + 0.01, 'rgba(80,60,40,0.2)', 0.1);
  }
  // concourse
  const cBase = gy;
  const chw = 22, chh = 11, cH = 15;
  isoBox(c, SX, cBase, chw, chh, cH, { top: p.deckD, left: p.frame, right: p.frameD });
  const kL = { x: SX - chw, y: cBase }, kB = { x: SX, y: cBase + chh }, kR = { x: SX + chw, y: cBase };
  // ticket hall windows glowing at night
  drawWindows(c, glow, kL, kB, cH, {
    cols: 3, rows: 1, mx: 0.12, my: 0.2, fillW: 0.62, fillH: 0.56,
    glass: p.glass, glass2: p.glassL, frame: p.glassL === undefined ? p.trim : p.trim, lit: 0.86, seed: 201 + variant, coolChance: 0.65, warm: '#ffd489', cool: '#a9edf2',
  });
  drawWindows(c, glow, kB, kR, cH, {
    cols: 2, rows: 1, mx: 0.15, my: 0.2, fillW: 0.66, fillH: 0.56,
    glass: p.glass, glass2: p.glassL, frame: p.trim, lit: 0.82, seed: 211 + variant, coolChance: 0.6, warm: '#ffd489', cool: '#a9edf2',
  });
  // deck slab
  const deckBase = cBase - cH;
  const dhw = 29, dhh = 14.5, dH = 4;
  isoBox(c, SX, deckBase, dhw, dhh, dH, { top: p.deck, left: p.deckD, right: shade(p.deckD, -0.14) });
  const deckTop = deckBase - dH;
  // accent stripe along the deck rim
  line(c, SX - dhw + 1, deckBase - 1, SX, deckBase + dhh - 1, p.accent, 2.2);
  line(c, SX, deckBase + dhh - 1, SX + dhw - 1, deckBase - 1, shade(p.accent, -0.1), 2.2);
  // canopy shadow on deck
  fillPoly(c, [[SX - 25, deckTop + 1], [SX, deckTop - 11], [SX + 25, deckTop + 1], [SX, deckTop + 13]], 'rgba(40,30,44,0.14)');

  // windscreen at the back
  const wl = { x: SX - 20, y: deckTop - 0.5 }, wt = { x: SX, y: deckTop - 10.5 };
  faceFill(c, wl, wt, 13, 0.04, 0.96, 0.05, 0.92, rgba(p.glassL, 0.55), 'rgba(255,246,230,0.75)', 1.2);
  for (const u of [0.3, 0.56, 0.8]) {
    const a = facePoint(wl, wt, 13, u, 0.05), b = facePoint(wl, wt, 13, u, 0.92);
    line(c, a.x, a.y, b.x, b.y, rgba(p.trim, 0.8), 1);
  }

  // posts
  const post = { x: SX - 25, y: deckTop - 1 }, postB = { x: SX, y: deckTop + 11.5 }, postR = { x: SX + 25, y: deckTop - 1 }, postT = { x: SX, y: deckTop - 12.5 };
  const postTop = deckTop - 16;
  for (const pt of [post, postB, postR, postT, { x: SX - 12, y: deckTop + 6 }]) {
    line(c, pt.x, pt.y, pt.x, postTop, p.frameD, 2.8);
    line(c, pt.x - 0.8, pt.y, pt.x - 0.8, postTop, rgba('#fff4e2', 0.3), 0.8);
  }

  // kiosk + benches on the deck
  isoBox(c, SX + 5, deckTop + 3, 7, 3.5, 11, { top: p.trim, left: p.accent, right: shade(p.accent, -0.16) });
  const kA = { x: SX - 2, y: deckTop + 3 }, kB2 = { x: SX + 5, y: deckTop + 6.5 };
  windowRect(c, glow, kA, kB2, 11, 0.18, 0.78, 0.22, 0.72, { frame: p.trim, glass: p.glassL, cross: false, rnd: 0.15, lit: 0.95, warm: '#ffe1a0' });
  isoBox(c, SX - 9, deckTop + 5, 5, 2.4, 3, { top: '#d9b27c', left: '#c69c66', right: '#a98251' });

  // canopy roof
  const roofY = deckTop - 16;
  gableRoof(c, SX, roofY, 26, 13, 19, {
    roof: p.canopy, roofLight: p.gable, gable: p.gable, ridge: shade(p.canopy, 0.36), shade: '#3a2430',
  });
  // ridge sign band
  const ridgeY = roofY + 6.5 - 19;
  line(c, SX - 12, ridgeY + 4, SX + 12, ridgeY + 4, rgba(p.trim, 0.85), 2.2);

  // pendants under canopy
  for (const dx of [-14, 0, 14]) {
    const y = deckTop - 10 + (dx === 0 ? 0 : 3.5);
    line(c, SX + dx, y - 3, SX + dx, y, rgba('#2e2428', 0.5), 0.9);
    ellipseBlob(c, SX + dx, y + 1.2, 2, 1.7, '#ffe2a4');
    ellipseBlob(glow, SX + dx, y + 1.4, 6.5, 5, 'rgba(255,196,110,0.6)');
    ellipseBlob(glow, SX + dx, y + 1.4, 2.4, 2.2, 'rgba(255,236,190,0.95)');
  }

  // stairs on the right
  for (let i = 0; i < 3; i++) {
    const sx = SX + 19 + i * 4.2;
    const sy = 165 + i * 3.1;
    const sh = 13 - i * 4;
    isoBox(c, sx, sy, 5, 2.4, sh, { top: i % 2 ? p.deck : p.deckD, left: p.deckD, right: shade(p.deckD, -0.14) });
    line(c, sx - 5, sy - sh, sx - 5, sy - sh - 0, rgba('#fff4e2', 0.4), 1);
  }

  // station totem with glow sign
  const tx = SX - 27, tBase = deckTop - 1;
  line(c, tx, tBase + 4, tx, tBase - 38, p.frameD, 2.6);
  const signBaseY = tBase - 31;
  isoBox(c, tx, signBaseY, 5.4, 2.7, 10, { top: p.trim, left: p.accent, right: shade(p.accent, -0.18) });
  const gA = { x: tx - 2.5, y: signBaseY - 2.5 }, gB = { x: tx + 2.9, y: signBaseY };
  faceFill(c, gA, gB, 9, 0.16, 0.42, 0.3, 0.72, p.trim, null);
  faceFill(c, gA, gB, 9, 0.58, 0.84, 0.3, 0.72, p.trim, null);
  faceFill(glow, gA, gB, 9, 0.08, 0.92, 0.16, 0.86, rgba('#ffc66e', 0.72));
  ellipseBlob(c, tx, signBaseY - 11.5, 2, 2, p.accent);
  ellipseBlob(glow, tx, signBaseY - 11.5, 4.6, 4.6, 'rgba(255,190,110,0.7)');
}
