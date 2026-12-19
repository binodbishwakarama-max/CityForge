// The floating papercraft slab beneath the city + drifting light motes.
export const RAIL_ELEV = 34;

const L = [-1024, 496];
const B = [0, 1008];
const R = [1024, 496];
const T = [0, -16];
const DEPTH = 82;
const N = 20;

function lerp(a, b, t) { return a + (b - a) * t; }
function lerp2(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }

function edgePath(A0, B0, seed) {
  const arr = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const [x, y] = lerp2(A0, B0, t);
    const bump = Math.pow(Math.sin(t * Math.PI), 0.55);
    const off = DEPTH + bump * (5 + Math.sin(t * 23 + seed) * 5.5 + Math.sin(t * 51 + seed * 2.1) * 3.2 + 2.5);
    arr.push([x, y + off, off, t]);
  }
  return arr;
}

const EDGE_L = edgePath(L, B, 1.3);
const EDGE_R = edgePath(B, R, 4.2);

function edgeAt(edge, t) {
  const f = Math.max(0, Math.min(N - 0.0001, t * N));
  const i = Math.floor(f);
  const k = f - i;
  const a = edge[i], b = edge[i + 1];
  return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), off: lerp(a[2], b[2], k) };
}

function facePath(ctx, A0, B0, edge) {
  ctx.beginPath();
  ctx.moveTo(A0[0], A0[1]);
  ctx.lineTo(B0[0], B0[1]);
  for (let i = edge.length - 1; i >= 0; i--) ctx.lineTo(edge[i][0], edge[i][1]);
  ctx.closePath();
}

function drawStrata(ctx, A0, B0, edge, seed) {
  ctx.save();
  facePath(ctx, A0, B0, edge);
  ctx.clip();
  for (let k = 0; k < 4; k++) {
    const f = 0.2 + k * 0.2;
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      const [x, y] = lerp2(A0, B0, t);
      const off = edgeAt(edge, t).off;
      const yy = y + off * f + Math.sin(t * 17 + k * 2.3 + seed) * 3.4 + Math.sin(t * 43 + k) * 1.5;
      if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = k % 2 ? 'rgba(255,226,190,0.14)' : 'rgba(44,24,34,0.26)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // faceted paper chips
  const chips = [
    [0.12, 0.25, 0.34, 22], [0.48, 0.18, 0.32, 18], [0.72, 0.34, 0.5, 24], [0.28, 0.5, 0.24, 16],
  ];
  for (let c = 0; c < chips.length; c++) {
    const [u, v, w, h] = chips[c];
    const [px, py] = lerp2(A0, B0, u);
    const off = edgeAt(edge, u).off;
    ctx.beginPath();
    ctx.moveTo(px - w * 50, py + off * v);
    ctx.lineTo(px + w * 60, py + off * v + 6);
    ctx.lineTo(px + w * 20, py + off * v + h);
    ctx.lineTo(px - w * 55, py + off * v + h * 0.7);
    ctx.closePath();
    ctx.fillStyle = c % 2 ? 'rgba(255,230,200,0.09)' : 'rgba(30,16,28,0.12)';
    ctx.fill();
  }
  ctx.restore();
}

function drawVines(ctx, edge, A0, B0, seed, time) {
  const ts = [0.1, 0.21, 0.33, 0.46, 0.57, 0.69, 0.8, 0.9];
  for (let i = 0; i < ts.length; i++) {
    if ((i + seed) % 4 === 0) continue;
    const p = edgeAt(edge, ts[i]);
    const len = 16 + ((i * 7 + seed * 3) % 20);
    const sway = Math.sin(time * 0.7 + i * 1.3 + seed) * 3.5;
    const x0 = p.x, y0 = p.y - 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + sway * 0.4 - 3, y0 + len * 0.55, x0 + sway, y0 + len);
    ctx.strokeStyle = '#57764e';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    for (let j = 1; j <= 2; j++) {
      const k = j / 3;
      const lx = x0 + sway * k * k - 3 * k * (1 - k) + (j % 2 ? 2.6 : -2.6);
      const ly = y0 + len * k;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 3.4, 1.7, j % 2 ? 0.5 : -0.5, 0, Math.PI * 2);
      ctx.fillStyle = j % 2 ? '#6f9160' : '#587a52';
      ctx.fill();
    }
  }
}

function drawRocks(ctx, time) {
  const rocks = [
    [-820, 1150, 15, 10, 0.4], [-520, 1230, 11, 8, 1.9], [-150, 1290, 17, 11, 3.2],
    [240, 1260, 10, 7, 4.4], [560, 1190, 16, 10, 5.1], [840, 1100, 12, 8, 2.6], [380, 1350, 8, 6, 0.9],
  ];
  for (const [x, y, w, h, ph] of rocks) {
    const bob = Math.sin(time * 0.7 + ph * 2.1) * 5;
    const yy = y + bob;
    ctx.beginPath();
    ctx.ellipse(x, yy + h * 3.4, w * 1.15, h * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16,14,34,0.22)';
    ctx.fill();
    // top facet
    ctx.beginPath();
    ctx.moveTo(x - w, yy);
    ctx.lineTo(x - w * 0.25, yy - h * 0.9);
    ctx.lineTo(x + w, yy - h * 0.15);
    ctx.lineTo(x + w * 0.2, yy + h * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#c79b78';
    ctx.fill();
    ctx.strokeStyle = 'rgba(50,30,36,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // side facets
    ctx.beginPath();
    ctx.moveTo(x - w, yy);
    ctx.lineTo(x + w * 0.2, yy + h * 0.5);
    ctx.lineTo(x + w * 0.2, yy + h * 2.1);
    ctx.lineTo(x - w, yy + h * 1.55);
    ctx.closePath();
    ctx.fillStyle = '#7b5148';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + w, yy - h * 0.15);
    ctx.lineTo(x + w * 0.2, yy + h * 0.5);
    ctx.lineTo(x + w * 0.2, yy + h * 2.1);
    ctx.lineTo(x + w, yy + h * 1.4);
    ctx.closePath();
    ctx.fillStyle = '#5a3a42';
    ctx.fill();
    // glint
    ctx.beginPath();
    ctx.moveTo(x - w * 0.6, yy - h * 0.28);
    ctx.lineTo(x - w * 0.22, yy - h * 0.72);
    ctx.lineTo(x + w * 0.25, yy - h * 0.4);
    ctx.strokeStyle = 'rgba(255,238,206,0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

export function drawSlab(ctx, time) {
  // soft floating shadow far underneath
  ctx.save();
  ctx.translate(0, 1180);
  ctx.scale(1, 0.13);
  const sg = ctx.createRadialGradient(0, 0, 80, 0, 0, 1120);
  sg.addColorStop(0, 'rgba(14,12,34,0.42)');
  sg.addColorStop(0.6, 'rgba(14,12,34,0.22)');
  sg.addColorStop(1, 'rgba(14,12,34,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, 1120, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // top bed (ground layer sits over this)
  ctx.beginPath();
  ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(L[0], L[1]);
  ctx.closePath();
  ctx.fillStyle = '#b7a98c';
  ctx.fill();

  // left face
  facePath(ctx, L, B, EDGE_L);
  const gl = ctx.createLinearGradient(0, 500, 0, 1120);
  gl.addColorStop(0, '#bb8559');
  gl.addColorStop(0.3, '#9a634b');
  gl.addColorStop(0.68, '#75473f');
  gl.addColorStop(1, '#4f303a');
  ctx.fillStyle = gl;
  ctx.fill();
  // right face
  facePath(ctx, B, R, EDGE_R);
  const gr = ctx.createLinearGradient(0, 500, 0, 1120);
  gr.addColorStop(0, '#9e6d55');
  gr.addColorStop(0.32, '#7d5244');
  gr.addColorStop(0.7, '#5c3a3d');
  gr.addColorStop(1, '#3e2734');
  ctx.fillStyle = gr;
  ctx.fill();

  drawStrata(ctx, L, B, EDGE_L, 1.3);
  drawStrata(ctx, B, R, EDGE_R, 4.2);

  // rim
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(R[0], R[1]);
  ctx.strokeStyle = '#f2dcb6';
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L[0], L[1] + 3); ctx.lineTo(B[0], B[1] + 3); ctx.lineTo(R[0], R[1] + 3);
  ctx.strokeStyle = 'rgba(58,32,30,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawVines(ctx, EDGE_L, L, B, 1, time);
  drawVines(ctx, EDGE_R, B, R, 2, time);
  drawRocks(ctx, time);
}

// Warm dust motes drifting around the diorama (drawn additively).
export function drawMotes(ctx, time, night) {
  for (let i = 0; i < 26; i++) {
    const h1 = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5) % 1;
    const h2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 12543.2) % 1;
    const h3 = Math.abs(Math.sin(i * 37.719 + 8.4) * 31415.9) % 1;
    const bx = -900 + h1 * 1800;
    const by = 420 + h2 * 780;
    const ph = h3 * 6.28;
    const x = bx + Math.sin(time * (0.18 + h1 * 0.2) + ph) * 62;
    const y = by + Math.cos(time * (0.3 + h2 * 0.2) + ph * 1.7) * 26 - ((time * 0 + 1) - 1);
    const a = (0.25 + 0.4 * (0.5 + 0.5 * Math.sin(time * (0.9 + h3) + ph * 2))) * (0.3 + night * 0.7);
    const r = 1.3 + h3 * 2.2;
    const warm = i % 5 !== 0;
    const col = warm ? '255,198,122' : '170,232,255';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
    g.addColorStop(0, `rgba(${col},${a})`);
    g.addColorStop(0.35, `rgba(${col},${a * 0.35})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,244,220,${a * 0.9})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}
