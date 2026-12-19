// Papercraft trees and sky clouds.
import { SS, shade, rgba, ellipseBlob, blobCluster, isoCylinder, softCircle } from './paper.js';

export const TREE = { w: 60, h: 92, ax: 30, ay: 78 };
export const CLOUD = { w: 360, h: 150 };

const TREE_COLORS = [
  { leaf: '#7da35c', dark: '#5e874b', trunk: '#8a5a3e' },
  { leaf: '#6f9a63', dark: '#4f7d55', trunk: '#7d5239' },
  { leaf: '#4f8068', dark: '#3c6a59', trunk: '#7a4e38' },
  { leaf: '#d68a4c', dark: '#b4683a', trunk: '#7d5239' },
  { leaf: '#b9bf6a', dark: '#98a456', trunk: '#8a6042' },
];

function drawTrunk(c, ax, ay, h, w, col) {
  c.beginPath();
  c.moveTo(ax - w / 2, ay);
  c.lineTo(ax - w * 0.32, ay - h);
  c.lineTo(ax + w * 0.32, ay - h);
  c.lineTo(ax + w / 2, ay);
  c.closePath();
  c.fillStyle = col;
  c.fill();
  c.strokeStyle = 'rgba(50,32,30,0.3)';
  c.lineWidth = 0.8;
  c.stroke();
  // root flare
  c.beginPath();
  c.ellipse(ax, ay, w * 0.72, w * 0.24, 0, 0, Math.PI * 2);
  c.fillStyle = shade(col, -0.1);
  c.fill();
}

function drawRoundTree(c, ax, ay, col, big = 1) {
  drawTrunk(c, ax, ay, 22, 8, col.trunk);
  const r = 15 * big;
  const cy = ay - 40 * big;
  // back canopy
  blobCluster(c, ax, cy + 3, r, col.leaf);
  // paper-cut shadow wedge
  c.beginPath();
  c.arc(ax + r * 0.25, cy + r * 0.45, r * 0.78, 0.1, Math.PI * 0.9);
  c.fillStyle = rgba(col.dark, 0.5);
  c.fill();
  // top highlight cluster
  c.beginPath();
  c.arc(ax - r * 0.32, cy - r * 0.46, r * 0.42, 0, Math.PI * 2);
  c.fillStyle = rgba('#ffffff', 0.16);
  c.fill();
}

function drawPoplar(c, ax, ay, col) {
  drawTrunk(c, ax, ay, 18, 7, col.trunk);
  const cols = [col.dark, col.leaf, shade(col.leaf, 0.1), shade(col.leaf, -0.08)];
  for (let i = 0; i < 4; i++) {
    const y = ay - 22 - i * 11;
    const rx = 10 - i * 1.3;
    c.beginPath();
    c.ellipse(ax + (i % 2 ? 1.2 : -1.2), y, rx, 10.5, 0, 0, Math.PI * 2);
    c.fillStyle = cols[i];
    c.fill();
  }
  c.beginPath();
  c.ellipse(ax - 2.4, ay - 55, 4.2, 9, -0.2, 0, Math.PI * 2);
  c.fillStyle = rgba('#ffffff', 0.14);
  c.fill();
}

function drawPine(c, ax, ay, col) {
  drawTrunk(c, ax, ay, 14, 7, col.trunk);
  const tiers = [
    { y: ay - 14, w: 19, h: 22, c: col.dark },
    { y: ay - 29, w: 16, h: 21, c: col.leaf },
    { y: ay - 44, w: 12, h: 20, c: shade(col.leaf, 0.08) },
    { y: ay - 57, w: 7.5, h: 16, c: shade(col.leaf, 0.15) },
  ];
  for (const t of tiers) {
    c.beginPath();
    c.moveTo(ax, t.y - t.h);
    c.lineTo(ax + t.w, t.y);
    c.quadraticCurveTo(ax, t.y + 4, ax - t.w, t.y);
    c.closePath();
    c.fillStyle = t.c;
    c.fill();
    c.strokeStyle = 'rgba(36,44,36,0.24)';
    c.lineWidth = 0.8;
    c.stroke();
    // lit left facet
    c.beginPath();
    c.moveTo(ax, t.y - t.h + 2);
    c.lineTo(ax - t.w * 0.82, t.y - 1.5);
    c.lineTo(ax - t.w * 0.15, t.y - 1);
    c.closePath();
    c.fillStyle = rgba('#fff3d4', 0.14);
    c.fill();
  }
}

export function drawTree(c, variant) {
  const v = ((variant % 5) + 5) % 5;
  const col = TREE_COLORS[v];
  const ax = TREE.ax;
  const ay = TREE.ay - 2;
  if (v === 0) drawRoundTree(c, ax, ay, col, 1);
  else if (v === 1) drawPoplar(c, ax, ay, col);
  else if (v === 2) drawPine(c, ax, ay, col);
  else if (v === 3) drawRoundTree(c, ax, ay, col, 0.94);
  else {
    // low flowering shrub with a small trunk
    drawTrunk(c, ax, ay, 12, 6, col.trunk);
    blobCluster(c, ax, ay - 22, 14, col.leaf, { lobes: [[-0.5, 0.2, 0.55], [0.55, 0.15, 0.6], [0, -0.25, 0.68], [0.1, 0.3, 0.5]] });
    // blossoms
    const dots = [[-6, -30], [5, -27], [0, -36], [8, -20], [-9, -19]];
    for (const [dx, dy] of dots) {
      c.beginPath();
      c.arc(ax + dx, ay + dy, 1.7, 0, Math.PI * 2);
      c.fillStyle = '#fff0dc';
      c.fill();
    }
  }
}

// Clouds are painted with a warm lit top and cool underside.
export function drawCloud(c, variant) {
  const w = CLOUD.w;
  const h = CLOUD.h;
  const cx = w / 2;
  const cy = h / 2;
  c.clearRect(0, 0, w, h);
  const g = c.createLinearGradient(0, 20, 0, h - 14);
  g.addColorStop(0, '#fff4e2');
  g.addColorStop(0.55, '#ffd9b8');
  g.addColorStop(1, '#e9a890');
  const puffs =
    variant % 3 === 0
      ? [[-86, 8, 36], [-48, -12, 46], [-4, -24, 52], [44, -10, 44], [86, 8, 34], [20, 12, 42], [-28, 16, 40]]
      : variant % 3 === 1
        ? [[-70, 6, 34], [-34, -8, 42], [6, -18, 48], [50, -4, 40], [84, 10, 30]]
        : [[-96, 12, 28], [-58, -2, 40], [-16, -20, 46], [28, -28, 44], [70, -6, 42], [98, 12, 28]];
  c.save();
  c.globalAlpha = 0.92;
  for (const [dx, dy, r] of puffs) {
    const rg = c.createRadialGradient(cx + dx - r * 0.3, cy + dy - r * 0.4, r * 0.1, cx + dx, cy + dy, r);
    rg.addColorStop(0, '#fffaf0');
    rg.addColorStop(0.7, '#ffe4c8');
    rg.addColorStop(1, '#f2bd9d');
    c.beginPath();
    c.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
    c.fillStyle = rg;
    c.fill();
  }
  // flatten the base
  c.beginPath();
  c.ellipse(cx, cy + 26, 118, 22, 0, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,228,200,0.9)';
  c.fill();
  c.restore();
}

export { SS };
