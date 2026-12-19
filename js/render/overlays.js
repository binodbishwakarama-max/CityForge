// Crisp first-pass overlays: ghosts, selection rings, station badges, line drafting.
import { LINE_COLORS, ZONE_LABEL, TILE } from '../core/constants.js';
import { tileToWorld, inBounds, tileRaw } from '../core/grid.js';
import { clamp, hash2 } from '../core/util.js';
import { getBuildingSprite, getStationSprite, getTreeSprite, drawSprite } from './sprites.js';
import { RAIL_ELEV } from './slab.js';
import { hexA } from './vehicles.js';

export const FONT = '"Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif';
const TAU = Math.PI * 2;

// How far above the tile center each building's art reaches, by zone and level.
const ART_TOP = {
  res: [0, 56, 70, 106],
  com: [0, 40, 94, 154],
  ind: [0, 58, 88, 106],
};
export function buildingArtTop(zone, level) {
  return (ART_TOP[zone] || ART_TOP.res)[clamp(level | 0, 1, 3)];
}
export function stationArtTop() {
  return 66;
}

export function pill(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

function tilePath(ctx, x, y, s = 0.95) {
  const w = tileToWorld(x, y);
  ctx.beginPath();
  ctx.moveTo(w.x, w.y - 16 * s);
  ctx.lineTo(w.x + 32 * s, w.y);
  ctx.lineTo(w.x, w.y + 16 * s);
  ctx.lineTo(w.x - 32 * s, w.y);
  ctx.closePath();
  return w;
}

export function drawTag(ctx, x, y, text, accent = null) {
  ctx.save();
  ctx.font = `600 12px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const dotW = accent ? 13 : 0;
  const w = tw + 22 + dotW, h = 24;
  const bx = x - w / 2, by = y - h - 9;
  // pointer
  ctx.fillStyle = 'rgba(32,25,42,0.93)';
  ctx.beginPath();
  ctx.moveTo(x - 6, by + h - 1); ctx.lineTo(x + 6, by + h - 1); ctx.lineTo(x, by + h + 7);
  ctx.closePath(); ctx.fill();
  pill(ctx, bx, by, w, h, 12);
  ctx.fillStyle = 'rgba(32,25,42,0.93)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,214,0.28)'; ctx.lineWidth = 1; ctx.stroke();
  if (accent) {
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(bx + 12, by + h / 2, 3.6, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#fff4e2';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + 11 + dotW, by + h / 2 + 0.5);
  ctx.restore();
}

function drawStationBadge(ctx, state, s) {
  const w = tileToWorld(s.x, s.y);
  const label = `S${s.num}`;
  const lines = state.lines.filter((l) => (l.stations || []).includes(s.id));
  const dots = Math.min(lines.length, 4);
  ctx.save();
  ctx.font = `700 10px ${FONT}`;
  const tw = ctx.measureText(label).width;
  const bw = tw + 14 + (dots ? dots * 7.5 - 1 : 0);
  const bh = 17;
  const bx = w.x - bw / 2, by = w.y - 82;
  ctx.fillStyle = 'rgba(30,24,40,0.86)';
  ctx.beginPath();
  ctx.moveTo(w.x - 4.5, by + bh - 0.5); ctx.lineTo(w.x + 4.5, by + bh - 0.5); ctx.lineTo(w.x, by + bh + 6);
  ctx.closePath(); ctx.fill();
  pill(ctx, bx, by, bw, bh, 8.5);
  ctx.fillStyle = 'rgba(30,24,40,0.86)'; ctx.fill();
  ctx.strokeStyle = s.active ? 'rgba(255,238,204,0.36)' : 'rgba(239,125,109,0.6)';
  ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = s.active ? '#ffe2a8' : '#f0a79a';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + 7, by + bh / 2 + 0.6);
  for (let i = 0; i < dots; i++) {
    ctx.beginPath(); ctx.arc(bx + 7 + tw + 6 + i * 7.5, by + bh / 2, 2.6, 0, TAU);
    ctx.fillStyle = lines[i].color; ctx.fill();
    ctx.strokeStyle = 'rgba(20,14,28,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.restore();
}

function ringEllipse(ctx, x, y, rx, ry, pulse) {
  ctx.save();
  ctx.lineCap = 'round';
  const rxp = rx + pulse * 2.5, ryp = ry + pulse * 1.2;
  ctx.beginPath(); ctx.ellipse(x, y, rxp, ryp, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(24,16,32,0.5)'; ctx.lineWidth = 5.2; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, rxp, ryp, 0, 0, TAU);
  ctx.strokeStyle = `rgba(255,218,140,${(0.72 + pulse * 0.26).toFixed(3)})`; ctx.lineWidth = 2.4; ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    const px = x + Math.cos(a) * (rx + 9 + pulse * 3);
    const py = y + Math.sin(a) * (ry + 6 + pulse * 1.5);
    ctx.beginPath(); ctx.arc(px, py, 2.1, 0, TAU);
    ctx.fillStyle = 'rgba(255,226,158,0.95)'; ctx.fill();
  }
  ctx.restore();
}

function drawLineDraft(ctx, state, view, time, pulse, hv) {
  const draft = view.lineDraft || [];
  const draftSet = new Set(draft);
  const color = LINE_COLORS[(Math.max(0, state.nextLineNum - 1)) % LINE_COLORS.length];
  const hoverStation = hv ? state.stations.find((s) => s.x === hv.x && s.y === hv.y) : null;
  const byId = new Map(state.stations.map((s) => [s.id, s]));
  const lift = -RAIL_ELEV - 2;

  // Ring around every station so the player can see what is clickable.
  for (const s of state.stations) {
    if (draftSet.has(s.id)) continue;
    const w = tileToWorld(s.x, s.y);
    const hot = hoverStation && hoverStation.id === s.id && s.active;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(w.x, w.y + 2, 36, 18, 0, 0, TAU);
    if (!s.active) ctx.setLineDash([4, 4]);
    ctx.strokeStyle = hot ? 'rgba(255,246,226,0.96)' : `rgba(255,246,226,${(0.26 + pulse * 0.22).toFixed(3)})`;
    ctx.lineWidth = hot ? 2.6 : 1.5;
    ctx.stroke();
    ctx.restore();
  }

  const seq = draft.map((id) => byId.get(id)).filter(Boolean);
  const segs = [];
  for (let i = 0; i < seq.length - 1; i++) segs.push([seq[i], seq[i + 1], 1]);
  if (seq.length && hoverStation && hoverStation.active && !draftSet.has(hoverStation.id)) {
    segs.push([seq[seq.length - 1], hoverStation, 0.62]);
  }
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [a, b, alpha] of segs) {
    const wa = tileToWorld(a.x, a.y), wb = tileToWorld(b.x, b.y);
    ctx.beginPath(); ctx.moveTo(wa.x, wa.y + lift + 2.4); ctx.lineTo(wb.x, wb.y + lift + 2.4);
    ctx.strokeStyle = `rgba(22,16,30,${(0.42 * alpha).toFixed(3)})`; ctx.lineWidth = 7.4; ctx.setLineDash([]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wa.x, wa.y + lift); ctx.lineTo(wb.x, wb.y + lift);
    ctx.strokeStyle = hexA(color, 0.92 * alpha); ctx.lineWidth = 4.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wa.x, wa.y + lift - 1.2); ctx.lineTo(wb.x, wb.y + lift - 1.2);
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = -time * 26;
    ctx.strokeStyle = `rgba(255,250,240,${(0.9 * alpha).toFixed(3)})`; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.setLineDash([]);
    // direction chevron at the middle of the span
    const mx = (wa.x + wb.x) / 2, my = (wa.y + wb.y) / 2 + lift - 1;
    const ang = Math.atan2(wb.y - wa.y, wb.x - wa.x);
    ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
    ctx.fillStyle = `rgba(255,250,240,${(0.95 * alpha).toFixed(3)})`;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -5.2); ctx.lineTo(-4, 5.2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Numbered stops for the drafted stations.
  seq.forEach((s, i) => {
    const w = tileToWorld(s.x, s.y);
    ctx.beginPath(); ctx.ellipse(w.x, w.y + 2, 39, 19.5, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(22,16,30,0.5)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(w.x, w.y + 2, 39, 19.5, 0, 0, TAU);
    ctx.strokeStyle = color; ctx.lineWidth = 2.8; ctx.stroke();
    const cx = w.x + 30, cy = w.y - 14;
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, TAU);
    ctx.fillStyle = '#2a2236'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff4e2'; ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), cx, cy + 0.6);
  });
}

function drawSelection(ctx, state, view, time, pulse) {
  const sel = view.selected;
  if (!sel) return;
  if (sel.type === 'building') {
    const b = state.buildings.find((x) => x.id === sel.id);
    if (!b) return;
    const w = tileToWorld(b.x, b.y);
    ringEllipse(ctx, w.x, w.y + 2, 44, 21, pulse);
    const top = w.y - buildingArtTop(b.zone, b.level) - 13;
    drawTag(ctx, w.x, top, `${ZONE_LABEL[b.zone]} · Lv ${b.level}`, b.active ? '#ffd98c' : '#ef7d6d');
  } else if (sel.type === 'station') {
    const s = state.stations.find((x) => x.id === sel.id);
    if (!s) return;
    const w = tileToWorld(s.x, s.y);
    ringEllipse(ctx, w.x, w.y + 2, 50, 24, pulse);
    const lineNames = state.lines.filter((l) => (l.stations || []).includes(s.id)).map((l) => l.colorName);
    drawTag(ctx, w.x, w.y - 100, lineNames.length ? `Station ${s.num} · ${lineNames.join(' / ')}` : `Station ${s.num}`, s.active ? '#6fd6c4' : '#ef7d6d');
  } else if (sel.type === 'line') {
    const line = state.lines.find((l) => l.id === sel.id);
    if (!line) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const seg of line.track || []) {
      const pts = seg.pts || [];
      if (pts.length < 2) continue;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = tileToWorld(pts[i].x, pts[i].y);
        if (i === 0) ctx.moveTo(p.x, p.y - RAIL_ELEV - 2); else ctx.lineTo(p.x, p.y - RAIL_ELEV - 2);
      }
      ctx.strokeStyle = `rgba(22,16,30,${0.4 + pulse * 0.2})`;
      ctx.lineWidth = 7.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 34; ctx.stroke();
      ctx.strokeStyle = `rgba(255,250,238,${(0.55 + pulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 2.6; ctx.lineDashOffset = -time * 34; ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  } else if (sel.type === 'tile') {
    tilePath(ctx, sel.x, sel.y, 0.94);
    ctx.fillStyle = `rgba(255,214,132,${(0.1 + pulse * 0.08).toFixed(3)})`; ctx.fill();
    ctx.strokeStyle = `rgba(255,224,150,${(0.72 + pulse * 0.28).toFixed(3)})`; ctx.lineWidth = 2.2; ctx.stroke();
  }
}

const PLACE_TOOLS = new Set(['park', 'tree', 'res', 'com', 'ind', 'station']);

export function drawOverlays(ctx, state, view, time) {
  const tool = view.tool || 'inspect';
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.4);
  const hv = view.hover;

  // Tiles that a drag is about to change
  if (view.dragTiles && view.dragTiles.length) {
    for (const t of view.dragTiles) {
      if (!inBounds(t.x, t.y)) continue;
      tilePath(ctx, t.x, t.y, 0.95);
      ctx.fillStyle = t.ok ? 'rgba(255,214,132,0.30)' : 'rgba(239,125,109,0.20)';
      ctx.fill();
      ctx.strokeStyle = t.ok ? 'rgba(255,246,224,0.95)' : 'rgba(239,125,109,0.9)';
      ctx.lineWidth = 1.7; ctx.stroke();
    }
  }

  if (tool === 'line') drawLineDraft(ctx, state, view, time, pulse, hv);

  drawSelection(ctx, state, view, time, pulse);

  if (hv && inBounds(hv.x, hv.y) && tool !== 'line') {
    const valid = view.hoverValid !== false;
    const w = tileToWorld(hv.x, hv.y);
    if (tool === 'inspect') {
      if (!view.selected) {
        tilePath(ctx, hv.x, hv.y, 0.96);
        ctx.strokeStyle = `rgba(255,246,226,${(0.34 + pulse * 0.26).toFixed(3)})`;
        ctx.lineWidth = 1.6; ctx.stroke();
      }
    } else if (tool === 'bulldoze') {
      tilePath(ctx, hv.x, hv.y, 0.95);
      const t = tileRaw(state, hv.x, hv.y);
      ctx.fillStyle = t === TILE.GRASS ? 'rgba(255,255,255,0.05)' : 'rgba(239,125,109,0.26)';
      ctx.fill();
      ctx.strokeStyle = t === TILE.GRASS ? 'rgba(255,246,226,0.4)' : 'rgba(255,150,132,0.95)';
      ctx.lineWidth = 1.8; ctx.stroke();
    } else if (tool === 'road') {
      tilePath(ctx, hv.x, hv.y, 0.95);
      ctx.fillStyle = valid ? 'rgba(255,214,132,0.34)' : 'rgba(239,125,109,0.22)';
      ctx.fill();
      ctx.strokeStyle = valid ? 'rgba(255,246,224,0.95)' : 'rgba(239,125,109,0.9)';
      ctx.lineWidth = 1.8; ctx.stroke();
    } else if (PLACE_TOOLS.has(tool)) {
      tilePath(ctx, hv.x, hv.y, 0.95);
      ctx.fillStyle = valid ? 'rgba(160,232,170,0.26)' : 'rgba(239,125,109,0.25)';
      ctx.fill();
      ctx.strokeStyle = valid ? 'rgba(240,255,232,0.95)' : 'rgba(255,150,132,0.95)';
      ctx.lineWidth = 1.8; ctx.stroke();
      if (valid) {
        let sp = null;
        if (tool === 'res' || tool === 'com' || tool === 'ind') sp = getBuildingSprite(tool, 1, 0);
        else if (tool === 'station') sp = getStationSprite(0);
        else if (tool === 'tree') sp = getTreeSprite(Math.floor(hash2(hv.x, hv.y, (state.seed || 1) + 31) * 5));
        if (sp) {
          ctx.save();
          ctx.globalAlpha = 0.6 + 0.1 * Math.sin(time * 6);
          drawSprite(ctx, sp, w.x, w.y);
          ctx.restore();
        }
      }
    }
  }

  // Station badges always sit on top so lines stay readable.
  for (const s of state.stations) drawStationBadge(ctx, state, s);
}
