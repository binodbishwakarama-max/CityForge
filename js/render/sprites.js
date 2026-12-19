// Sprite factory and cache. Every sprite is painted procedurally into an
// offscreen canvas pair: base colors + emissive (night lights) layer.
import { makeSurface, SS } from './paper.js';
import { BLD, drawResidential, drawCommercial } from './buildings.js';
import { STN, drawIndustrial, drawStation } from './industry.js';
import { TREE, CLOUD, drawTree, drawCloud } from './nature.js';

export { BLD, STN, TREE, CLOUD, SS };

const buildingCache = new Map();
const stationCache = new Map();
const treeCache = new Map();
const cloudCache = new Map();

function makePair(size, draw) {
  const base = makeSurface(size.w, size.h);
  const glow = makeSurface(size.w, size.h);
  draw(base.ctx, glow.ctx);
  return { base: base.canvas, glow: glow.canvas, ax: size.ax, ay: size.ay, w: size.w, h: size.h };
}

export function getBuildingSprite(zone, level, variant) {
  const lv = Math.max(1, Math.min(3, level | 0));
  const vr = (((variant | 0) % 3) + 3) % 3;
  const z = zone === 'res' || zone === 'com' ? zone : 'ind';
  const key = `${z}:${lv}:${vr}`;
  let sp = buildingCache.get(key);
  if (!sp) {
    sp = makePair(BLD, (c, g) => {
      if (z === 'res') drawResidential(c, g, lv, vr);
      else if (z === 'com') drawCommercial(c, g, lv, vr);
      else drawIndustrial(c, g, lv, vr);
    });
    sp.kind = 'building';
    sp.zone = z;
    sp.level = lv;
    sp.variant = vr;
    buildingCache.set(key, sp);
  }
  return sp;
}

export function getStationSprite(variant) {
  const vr = (((variant | 0) % 3) + 3) % 3;
  let sp = stationCache.get(vr);
  if (!sp) {
    sp = makePair(STN, (c, g) => drawStation(c, g, vr));
    sp.kind = 'station';
    sp.variant = vr;
    stationCache.set(vr, sp);
  }
  return sp;
}

export function getTreeSprite(variant) {
  const vr = (((variant | 0) % 5) + 5) % 5;
  let sp = treeCache.get(vr);
  if (!sp) {
    const surf = makeSurface(TREE.w, TREE.h);
    drawTree(surf.ctx, vr);
    sp = { base: surf.canvas, glow: null, ax: TREE.ax, ay: TREE.ay, w: TREE.w, h: TREE.h, kind: 'tree', variant: vr };
    treeCache.set(vr, sp);
  }
  return sp;
}

export function getCloudSprite(variant) {
  const vr = ((variant % 3) + 3) % 3;
  let cv = cloudCache.get(vr);
  if (!cv) {
    const canvas = document.createElement('canvas');
    canvas.width = CLOUD.w;
    canvas.height = CLOUD.h;
    const ctx = canvas.getContext('2d');
    drawCloud(ctx, vr);
    cv = canvas;
    cloudCache.set(vr, cv);
  }
  return cv;
}

// Draw a sprite with its anchor at world (wx, wy) in a context already
// transformed to world coordinates.
export function drawSprite(ctx, sp, wx, wy, scale = 1) {
  const w = sp.w * scale;
  const h = sp.h * scale;
  ctx.drawImage(sp.base, wx - sp.ax * scale, wy - sp.ay * scale, w, h);
}

export function drawGlow(ctx, sp, wx, wy, alpha = 1) {
  if (!sp.glow || alpha <= 0.01) return;
  const prevA = ctx.globalAlpha;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalAlpha = prevA * alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(sp.glow, wx - sp.ax, wy - sp.ay, sp.w, sp.h);
  ctx.globalCompositeOperation = prevOp;
  ctx.globalAlpha = prevA;
}

// Small soft blob used for contact shadows on the ground.
export function drawContactShadow(ctx, wx, wy, rx, ry, alpha = 0.22) {
  ctx.save();
  ctx.translate(wx, wy);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
  g.addColorStop(0, `rgba(22,16,30,${alpha})`);
  g.addColorStop(0.65, `rgba(22,16,30,${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(22,16,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
