// CityForge renderer: sky, floating slab, cached ground, depth-sorted city,
// tinted night pass with additive lights, then crisp first-pass overlays.
import { TILE } from '../core/constants.js';
import { tileToWorld } from '../core/grid.js';
import { clamp, hash2 } from '../core/util.js';
import { GROUND, buildGround } from './ground.js';
import { skyAt, drawSky } from './sky.js';
import { drawSlab, drawMotes, RAIL_ELEV } from './slab.js';
import {
  getBuildingSprite, getStationSprite, getTreeSprite, drawSprite, drawGlow, drawContactShadow,
} from './sprites.js';
import { smokePoints } from './industry.js';
import {
  pathPose, drawCar, drawWalker, drawCarGlow, trainPose, drawTrain, drawTrainGlow,
  drawRailPiece, drawRailPost, drawRailPieceGlow, drawStationQueue,
} from './vehicles.js';
import { drawOverlays } from './overlays.js';

const TAU = Math.PI * 2;
export const ZOOM_MIN = 0.46;
export const ZOOM_MAX = 1.9;

function drawSmoke(ctx, smoke, time, night) {
  for (const s of smoke) {
    const pts = smokePoints('ind', s.level, s.variant);
    for (let pi = 0; pi < pts.length; pi++) {
      const [dx, dy] = pts[pi];
      for (let k = 0; k < 3; k++) {
        const h = hash2(s.seed + k * 13, pi * 7 + 1, 5);
        let ph = (time * 0.17 + k / 3 + h) % 1;
        if (ph < 0) ph += 1;
        const r = 4.5 + ph * 13;
        const x = s.wx + dx + ph * 24 + Math.sin(ph * 5.2 + time * 0.7 + pi * 1.3 + h * 6) * 6;
        const y = s.wy + dy - ph * 56;
        const fadeIn = ph < 0.14 ? ph / 0.14 : 1;
        const a = Math.max(0, (1 - ph) * fadeIn * (0.32 - night * 0.1));
        const col = night > 0.55 ? '152,150,176' : '246,234,222';
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${col},${a.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${col},${(a * 0.55).toFixed(3)})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
    }
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.state = null;
    this.W = 1;
    this.H = 1;
    this.dpr = 1;
    this.ground = null;
    this.groundDirty = true;
    this.layout = { offX: 0, offY: 0, zoom: 1, camX: 0, camY: 0, W: 1, H: 1 };
    this._items = [];
    this._smoke = [];
    this._sky = null;
    this.groundBuilds = 0;
  }

  setState(state) {
    this.state = state;
    this.groundDirty = true;
  }

  markGroundDirty() {
    this.groundDirty = true;
  }

  resize(w, h, dpr) {
    this.W = Math.max(1, w);
    this.H = Math.max(1, h);
    this.dpr = clamp(dpr || 1, 1, 2);
    const cw = Math.max(1, Math.round(this.W * this.dpr));
    const ch = Math.max(1, Math.round(this.H * this.dpr));
    if (this.canvas.width !== cw) this.canvas.width = cw;
    if (this.canvas.height !== ch) this.canvas.height = ch;
  }

  computeLayout(view) {
    const L = this.layout;
    const inset = view.inset;
    const left = inset ? inset.left : 0, right = inset ? inset.right : 0;
    const top = inset ? inset.top : 0, bottom = inset ? inset.bottom : 0;
    L.offX = this.W / 2 + (left - right) * 0.5;
    L.offY = this.H / 2 + (top - bottom) * 0.5 + 10;
    L.zoom = clamp(view.cam.zoom, ZOOM_MIN, ZOOM_MAX);
    L.camX = view.cam.x;
    L.camY = view.cam.y;
    L.W = this.W;
    L.H = this.H;
    return L;
  }

  applyCam(ctx, L) {
    ctx.translate(L.offX, L.offY);
    ctx.scale(L.zoom, L.zoom);
    ctx.translate(-L.camX, -L.camY);
  }

  screenToWorld(sx, sy, view) {
    const L = this.computeLayout(view);
    return { x: (sx - L.offX) / L.zoom + L.camX, y: (sy - L.offY) / L.zoom + L.camY };
  }

  worldToScreen(wx, wy, view) {
    const L = this.computeLayout(view);
    return { x: (wx - L.camX) * L.zoom + L.offX, y: (wy - L.camY) * L.zoom + L.offY };
  }

  pickTile(wx, wy) {
    const a = wx / 32, b = wy / 16;
    return { x: Math.floor((a + b) / 2 + 0.5), y: Math.floor((b - a) / 2 + 0.5) };
  }

  // Topmost building or station under a screen pixel. Uses the cached
  // procedural sprites for alpha-accurate picking, so a tall station canopy
  // never steals a click meant for the home beside it.
  hitTest(sx, sy, view) {
    const L = this.computeLayout(view);
    const wx = (sx - L.offX) / L.zoom + L.camX;
    const wy = (sy - L.offY) / L.zoom + L.camY;
    const items = this._items;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.kind !== 'bld' && it.kind !== 'station') continue;
      const sp = it.sp;
      const lx = wx - it.wx + sp.ax;
      const ly = wy - it.wy + sp.ay;
      if (lx < 0 || ly < 0 || lx >= sp.w || ly >= sp.h) continue;
      try {
        const cv = sp.base;
        const px = Math.min(cv.width - 1, Math.max(0, Math.floor((lx / sp.w) * cv.width)));
        const py = Math.min(cv.height - 1, Math.max(0, Math.floor((ly / sp.h) * cv.height)));
        const d = cv.getContext('2d').getImageData(px, py, 1, 1).data;
        if (d[3] > 28) {
          return it.kind === 'bld'
            ? { kind: 'building', ref: it.b }
            : { kind: 'station', ref: it.s };
        }
      } catch { /* ignore pixel probe errors */ }
    }
    return null;
  }

  thumbnail() {
    const src = this.canvas;
    if (!src.width || !src.height) return null;
    try {
      const tw = 320, th = 180;
      const c = document.createElement('canvas');
      c.width = tw; c.height = th;
      const g = c.getContext('2d');
      g.fillStyle = '#18203a';
      g.fillRect(0, 0, tw, th);
      const L = this.layout;
      const fx = (L.offX || this.W / 2) * this.dpr, fy = (L.offY || this.H / 2) * this.dpr;
      const sw = src.width, sh = src.height;
      let cw = sw, ch = Math.round((cw * th) / tw);
      if (ch > sh) { ch = sh; cw = Math.round((ch * tw) / th); }
      const sx0 = clamp(fx - cw / 2, 0, sw - cw);
      const sy0 = clamp(fy - ch / 2, 0, sh - ch);
      g.drawImage(src, sx0, sy0, cw, ch, 0, 0, tw, th);
      // subtle inset border so thumbnails read as photos
      g.strokeStyle = 'rgba(255,244,224,0.22)';
      g.lineWidth = 2;
      g.strokeRect(1, 1, tw - 2, th - 2);
      return c.toDataURL('image/jpeg', 0.72);
    } catch {
      return null;
    }
  }

  collect(state, L, zoom) {
    const W = this.W, H = this.H;
    const halfW = W / (2 * zoom) + 60, halfH = H / (2 * zoom) + 60;
    const vis = {
      x0: L.camX - halfW, x1: L.camX + halfW,
      y0: L.camY - halfH, y1: L.camY + halfH,
    };
    const items = [];
    const smoke = [];
    const seed = (state.seed || 1) + 31;
    const inView = (wx, wy, padX = 95, top = 30, bottom = 215) => (
      wx > vis.x0 - padX && wx < vis.x1 + padX && wy > vis.y0 - top && wy < vis.y1 + bottom
    );

    // Buildings
    for (const b of state.buildings) {
      const w = tileToWorld(b.x, b.y);
      if (!inView(w.x, w.y)) continue;
      const sp = getBuildingSprite(b.zone, b.level, b.variant);
      items.push({ kind: 'bld', depth: b.x + b.y, tie: 1, b, sp, wx: w.x, wy: w.y });
      if (b.active && b.zone === 'ind') smoke.push({ wx: w.x, wy: w.y, level: b.level, variant: b.variant, seed: b.seed || 1 });
    }
    // Stations
    for (const s of state.stations) {
      const w = tileToWorld(s.x, s.y);
      if (!inView(w.x, w.y, 110, 20, 160)) continue;
      items.push({ kind: 'station', depth: s.x + s.y, tie: 2, s, sp: getStationSprite(s.variant), wx: w.x, wy: w.y });
    }
    // Trees (read straight from the tile map)
    const tiles = state.tiles, gw = state.w, gh = state.h;
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        if (tiles[y * gw + x] !== TILE.TREE) continue;
        const wx = (x - y) * 32, wy = (x + y) * 16;
        if (!inView(wx, wy, 50, 20, 110)) continue;
        const variant = Math.floor(hash2(x, y, seed) * 5) % 5;
        items.push({ kind: 'tree', depth: x + y, tie: 0, sp: getTreeSprite(variant), wx, wy, sway: hash2(x, y, seed + 9) * 6.28 });
      }
    }
    // Monorail tracks + trains
    for (const line of state.lines) {
      if (line.track) {
        for (const seg of line.track) {
          const pts = seg.pts || [];
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1];
            const ax = (a.x - a.y) * 32, ay = (a.x + a.y) * 16;
            const bx = (b.x - b.y) * 32, by = (b.x + b.y) * 16;
            if (Math.max(ax, bx) < vis.x0 - 60 || Math.min(ax, bx) > vis.x1 + 60) continue;
            if (Math.min(ay - RAIL_ELEV, by - RAIL_ELEV) > vis.y1 + 30 || Math.max(ay, by) < vis.y0 - 30) continue;
            const onRoad = a.x >= 0 && a.y >= 0 && a.x < gw && a.y < gh && tiles[a.y * gw + a.x] === TILE.ROAD;
            items.push({
              kind: 'rail', depth: (a.x + a.y + b.x + b.y) / 2 + 0.24, tie: 3, a, b, color: line.color,
              post: onRoad && (a.x + a.y) % 2 === 0,
            });
          }
        }
      }
      const tp = trainPose(state, line);
      if (tp && tp.wx > vis.x0 - 90 && tp.wx < vis.x1 + 90 && tp.wy > vis.y0 - 60 && tp.wy < vis.y1 + 90) {
        items.push({
          kind: 'train', depth: clamp(tp.tx + tp.ty, 0, gw + gh) + 0.66, tie: 8,
          pose: tp, line, train: line.train,
        });
      }
    }
    // Cars
    for (const c of state.agents.cars) {
      const pose = pathPose(c);
      if (!inView(pose.wx, pose.wy, 55, 40, 55)) continue;
      items.push({ kind: 'car', depth: pose.tx + pose.ty, tie: 5, car: c, pose, wx: pose.wx, wy: pose.wy });
    }
    // Pedestrians
    for (const w of state.agents.walkers) {
      const pose = pathPose(w);
      if (!inView(pose.wx, pose.wy, 40, 26, 32)) continue;
      items.push({ kind: 'walker', depth: pose.tx + pose.ty + 0.015, tie: 6, w, pose, wx: pose.wx, wy: pose.wy });
    }

    items.sort((p, q) => (p.depth - q.depth) || (p.tie - q.tie));
    this._items = items;
    this._smoke = smoke;
  }

  render(state, view, time) {
    const ctx = this.ctx, W = this.W, H = this.H;
    if (!state) return;
    if (this.groundDirty || !this.ground) {
      this.ground = buildGround(state);
      this.groundDirty = false;
      this.groundBuilds += 1;
    }
    const L = this.computeLayout(view);
    const zoom = L.zoom;
    const sky = skyAt(state.clock.minutes);
    this._sky = sky;
    this.collect(state, L, zoom);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Sky dome
    drawSky(ctx, W, H, state.clock.minutes, time, view.cam, sky);

    // 2. Base world pass
    ctx.save();
    this.applyCam(ctx, L);
    drawSlab(ctx, time);
    const g = this.ground;
    ctx.drawImage(g.canvas, g.x0, g.y0, g.w, g.h);

    const night = clamp(sky.night, 0, 1);
    for (const it of this._items) {
      if (it.kind === 'bld') {
        const b = it.b, wx = it.wx, wy = it.wy;
        drawContactShadow(ctx, wx + 2, wy + 4, 38, 16, 0.26);
        const anim = b.buildAnim || 0;
        ctx.save();
        if (anim > 0) {
          const k = clamp(anim, 0, 1);
          const s = 1 + Math.sin(k * Math.PI) * 0.15;
          const lift = Math.sin(k * Math.PI) * 7;
          ctx.translate(wx, wy + 2);
          ctx.scale(s, s);
          ctx.translate(-wx, -(wy + 2) - lift);
        }
        if (!b.active) ctx.globalAlpha *= 0.72;
        drawSprite(ctx, it.sp, wx, wy);
        ctx.restore();
      } else if (it.kind === 'station') {
        const s = it.s, wx = it.wx, wy = it.wy;
        drawContactShadow(ctx, wx + 2, wy + 5, 54, 23, 0.27);
        const anim = s.buildAnim || 0;
        ctx.save();
        if (anim > 0) {
          const k = clamp(anim, 0, 1);
          const sc = 1 + Math.sin(k * Math.PI) * 0.12;
          ctx.translate(wx, wy + 2);
          ctx.scale(sc, sc);
          ctx.translate(-wx, -(wy + 2));
        }
        drawSprite(ctx, it.sp, wx, wy);
        ctx.restore();
        if (s.waiting && s.waiting.length) drawStationQueue(ctx, wx, wy, s.waiting.length, time);
      } else if (it.kind === 'tree') {
        drawContactShadow(ctx, it.wx + 2, it.wy + 1, 15, 6.8, 0.22);
        ctx.save();
        ctx.translate(it.wx, it.wy + 2);
        ctx.rotate(Math.sin(time * 1.3 + it.sway) * 0.014);
        ctx.translate(-it.wx, -(it.wy + 2));
        drawSprite(ctx, it.sp, it.wx, it.wy);
        ctx.restore();
      } else if (it.kind === 'rail') {
        if (it.post) drawRailPost(ctx, it.a, it.color);
        drawRailPiece(ctx, it.a, it.b, it.color);
      } else if (it.kind === 'car') {
        drawCar(ctx, it);
      } else if (it.kind === 'walker') {
        drawWalker(ctx, it, time);
      } else if (it.kind === 'train') {
        drawTrain(ctx, it);
      }
    }
    if (this._smoke.length) drawSmoke(ctx, this._smoke, time, night);
    ctx.restore();

    // 3. Ambient tint (screen space so the whole diorama settles into dusk/night)
    if (sky.tint[3] > 0.006) {
      ctx.fillStyle = sky.tintCss;
      ctx.fillRect(0, 0, W, H);
    }

    // 4. Additive lights pass
    ctx.save();
    this.applyCam(ctx, L);
    ctx.globalCompositeOperation = 'lighter';
    const halfW = W / (2 * zoom) + 40, halfH = H / (2 * zoom) + 40;
    const vx0 = L.camX - halfW, vx1 = L.camX + halfW, vy0 = L.camY - halfH, vy1 = L.camY + halfH;
    if (night > 0.02) {
      ctx.globalAlpha = clamp(night * 0.92, 0, 1);
      ctx.drawImage(g.lights, g.x0, g.y0, g.w, g.h);
      ctx.globalAlpha = 1;
      // Lamp bulbs
      for (const lamp of g.lamps) {
        if (lamp.x < vx0 - 16 || lamp.x > vx1 + 16 || lamp.y < vy0 - 16 || lamp.y > vy1 + 16) continue;
        ctx.fillStyle = `rgba(255,196,110,${(0.13 * night).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 16, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(255,224,170,${(0.22 * night).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(255,244,214,${(0.85 * night).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(lamp.x, lamp.y, 2.3, 0, TAU); ctx.fill();
      }
    }
    for (const it of this._items) {
      if (it.kind === 'bld') {
        if (night > 0.02) drawGlow(ctx, it.sp, it.wx, it.wy, clamp(night * 1.3, 0, 1));
      } else if (it.kind === 'station') {
        if (night > 0.02) drawGlow(ctx, it.sp, it.wx, it.wy, clamp(night * 1.25, 0, 1));
      } else if (it.kind === 'car') {
        if (night > 0.03) drawCarGlow(ctx, it, night);
      } else if (it.kind === 'train') {
        if (night > 0.03) drawTrainGlow(ctx, it, night);
      } else if (it.kind === 'rail') {
        if (night > 0.3) drawRailPieceGlow(ctx, it, (night - 0.3) / 0.7);
      }
    }
    drawMotes(ctx, time, night);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();

    // 5. First-pass overlays (never tinted)
    ctx.save();
    this.applyCam(ctx, L);
    drawOverlays(ctx, state, view, time);
    ctx.restore();

    // 6. Soft vignette
    const vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.34, W / 2, H * 0.55, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(10,8,22,0)');
    vg.addColorStop(1, 'rgba(10,8,22,0.34)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }
}
