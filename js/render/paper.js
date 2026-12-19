// Low-level papercraft drawing primitives. All coordinates are in world pixels
// at 1x; surfaces are rendered at SS times density for crisp zooming.

export const SS = 1.5;

export function makeSurface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * SS);
  canvas.height = Math.ceil(h * SS);
  const ctx = canvas.getContext('2d');
  ctx.scale(SS, SS);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (f >= 0) {
    r = Math.round(r + (255 - r) * f);
    g = Math.round(g + (255 - g) * f);
    b = Math.round(b + (255 - b) * f);
  } else {
    r = Math.round(r * (1 + f));
    g = Math.round(g * (1 + f));
    b = Math.round(b * (1 + f));
  }
  return `rgb(${r},${g},${b})`;
}

export function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function pathPoly(c, pts) {
  const px = (p) => (Array.isArray(p) ? p[0] : p.x);
  const py = (p) => (Array.isArray(p) ? p[1] : p.y);
  c.beginPath();
  c.moveTo(px(pts[0]), py(pts[0]));
  for (let i = 1; i < pts.length; i++) c.lineTo(px(pts[i]), py(pts[i]));
  c.closePath();
}

export function fillPoly(c, pts, fill, stroke = null, lw = 0.9) {
  pathPoly(c, pts);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}

export function line(c, x1, y1, x2, y2, stroke, lw = 1) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = stroke;
  c.lineWidth = lw;
  c.stroke();
}

export function clipPoly(c, pts, fn) {
  c.save();
  pathPoly(c, pts);
  c.clip();
  fn();
  c.restore();
}

export function roundRect(c, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.arcTo(x + w, y, x + w, y + rr, rr);
  c.lineTo(x + w, y + h - rr);
  c.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  c.lineTo(x + rr, y + h);
  c.arcTo(x, y + h, x, y + h - rr, rr);
  c.lineTo(x, y + rr);
  c.arcTo(x, y, x + rr, y, rr);
  c.closePath();
}

export function ellipseBlob(c, x, y, rx, ry, fill) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

// The four corners of a tile-sized diamond centered at (cx, cy).
export function corners(cx, cy, hw, hh) {
  return {
    T: [cx, cy - hh],
    R: [cx + hw, cy],
    B: [cx, cy + hh],
    L: [cx - hw, cy],
  };
}

// Draw an extruded isometric box. baseY is the centre of the bottom diamond.
export function isoBox(c, cx, baseY, hw, hh, h, cols, opts = {}) {
  const k = corners(cx, baseY, hw, hh);
  const up = (p) => [p[0], p[1] - h];
  const stroke = cols.line ?? 'rgba(46,30,44,0.32)';
  const lw = opts.lw ?? 0.8;
  // left (+y) face
  fillPoly(c, [k.L, k.B, up(k.B), up(k.L)], cols.left, stroke, lw);
  // right (+x) face
  fillPoly(c, [k.B, k.R, up(k.R), up(k.B)], cols.right, stroke, lw);
  // top face
  fillPoly(c, [up(k.T), up(k.R), up(k.B), up(k.L)], cols.top, stroke, lw);
  // soft highlight along the lit top rim
  if (opts.highlight !== false) {
    c.beginPath();
    c.moveTo(k.L[0], k.L[1] - h);
    c.lineTo(k.T[0], k.T[1] - h);
    c.lineTo(k.R[0], k.R[1] - h);
    c.strokeStyle = 'rgba(255,248,230,0.34)';
    c.lineWidth = 1;
    c.stroke();
  }
  return { top: baseY - h, T: up(k.T), R: up(k.R), B: up(k.B), L: up(k.L) };
}

// Vertical cylinder sitting on base center (cx, baseY).
export function isoCylinder(c, cx, baseY, rx, h, cols, opts = {}) {
  const ry = opts.ry ?? rx * 0.42;
  const topY = baseY - h;
  const grad = c.createLinearGradient(cx - rx, 0, cx + rx, 0);
  grad.addColorStop(0, cols.sideDark || shade(cols.side, -0.22));
  grad.addColorStop(0.45, cols.side);
  grad.addColorStop(0.78, cols.sideLight || shade(cols.side, 0.18));
  grad.addColorStop(1, cols.sideDark || shade(cols.side, -0.18));
  c.beginPath();
  c.moveTo(cx - rx, topY);
  c.lineTo(cx - rx, baseY);
  c.ellipse(cx, baseY, rx, ry, 0, Math.PI, 0, true);
  c.lineTo(cx + rx, topY);
  c.closePath();
  c.fillStyle = grad;
  c.fill();
  c.strokeStyle = 'rgba(42,28,40,0.32)';
  c.lineWidth = 0.8;
  c.stroke();
  // top
  c.beginPath();
  c.ellipse(cx, topY, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = cols.top || shade(cols.side, 0.25);
  c.fill();
  c.stroke();
  if (opts.hole) {
    c.beginPath();
    c.ellipse(cx, topY, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2);
    c.fillStyle = opts.hole;
    c.fill();
  }
  if (opts.bands) {
    for (const b of opts.bands) {
      const y = topY + h * b.v;
      c.beginPath();
      c.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
      c.strokeStyle = b.color;
      c.lineWidth = b.w ?? 1.2;
      c.stroke();
    }
  }
  return topY;
}

// Gable roof. Ridge runs along grid x. Returns ridge endpoints.
export function gableRoof(c, cx, wallTopY, hw, hh, h, cols, opts = {}) {
  const o = opts.overhang ?? 2.5;
  const k = corners(cx, wallTopY + 1, hw + o, hh + o);
  const PA = [cx - hw * 0.5, wallTopY + hh * 0.5 - h];
  const PB = [cx + hw * 0.5, wallTopY + hh * 0.5 - h];
  const stroke = 'rgba(46,30,44,0.34)';
  // visible gable triangle on the +x face
  fillPoly(c, [k.R, k.B, PB], cols.gable || cols.roofLight, stroke, 0.8);
  // front roof slope
  const slope = [k.L, k.B, PB, PA];
  fillPoly(c, slope, cols.roof, stroke, 0.8);
  // shingle rows clipped to the slope
  clipPoly(c, slope, () => {
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const a = [k.L[0] + (PA[0] - k.L[0]) * t, k.L[1] + (PA[1] - k.L[1]) * t];
      const b = [k.B[0] + (PB[0] - k.B[0]) * t, k.B[1] + (PB[1] - k.B[1]) * t];
      line(c, a[0], a[1], b[0], b[1], rgba(cols.shade || '#3a2430', 0.18), 0.8);
    }
  });
  // ridge cap
  line(c, PA[0], PA[1], PB[0], PB[1], cols.ridge || shade('#ffffff', 0.35), 2);
  line(c, PA[0], PA[1] + 1.2, PB[0], PB[1] + 1.2, rgba('#3a2430', 0.25), 0.8);
  return { PA, PB };
}

// Hipped roof frustum above a box top. Returns top centre y.
export function hipRoof(c, cx, wallTopY, hw, hh, h, cols, opts = {}) {
  const o = opts.overhang ?? 2.5;
  const k = corners(cx, wallTopY + 1, hw + o, hh + o);
  const kk = opts.flat ? 0.62 : 0.32;
  const ty = wallTopY - h;
  const iw = (hw + o) * kk;
  const ih = (hh + o) * kk;
  const it = corners(cx, ty + ih * (opts.flat ? 0.4 : 0.15), iw, ih);
  const stroke = 'rgba(46,30,44,0.34)';
  fillPoly(c, [k.L, k.B, it.B, it.L], cols.roofLeft || shade(cols.roof, -0.08), stroke, 0.8);
  fillPoly(c, [k.B, k.R, it.R, it.B], cols.roofRight || cols.roof, stroke, 0.8);
  fillPoly(c, [it.T, it.R, it.B, it.L], cols.top || cols.roofLight || shade(cols.roof, 0.15), stroke, 0.8);
  // ridge cap
  const cap = opts.cap || cols.ridge;
  if (cap) {
    line(c, it.L[0], it.L[1], it.T[0], it.T[1], cap, 1.4);
    line(c, it.T[0], it.T[1], it.R[0], it.R[1], shade(cap, 0.15), 1.1);
  }
  return it;
}

// ---------- Face-space helpers ----------
// A face is described by its bottom edge A -> B and height H above it.
// u runs 0..1 from A to B, v runs 0..1 from bottom to top.

export function facePoint(A, B, H, u, v) {
  return { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u - H * v };
}

export function faceQuad(A, B, H, u0, u1, v0, v1) {
  return [
    facePoint(A, B, H, u0, v0),
    facePoint(A, B, H, u1, v0),
    facePoint(A, B, H, u1, v1),
    facePoint(A, B, H, u0, v1),
  ];
}

export function faceFill(c, A, B, H, u0, u1, v0, v1, fill, stroke = null, lw = 0.7) {
  fillPoly(c, faceQuad(A, B, H, u0, u1, v0, v1), fill, stroke, lw);
}

// Draw a grid of windows on a face. Also paints matching lit-window emissive
// rectangles onto the glow context.
export function drawWindows(c, glow, A, B, H, opts = {}) {
  const cols = opts.cols ?? 3;
  const rows = opts.rows ?? 2;
  const mx = opts.mx ?? 0.14;
  const my = opts.my ?? 0.14;
  const fillW = opts.fillW ?? 0.56;
  const fillH = opts.fillH ?? 0.52;
  const glass = opts.glass || '#3e5a66';
  const glass2 = opts.glass2 || '#557887';
  const frame = opts.frame || null;
  const lit = opts.lit ?? 0.5;
  const warm = opts.warm || '#ffd07a';
  const cool = opts.cool || '#9fe8ee';
  const coolChance = opts.coolChance ?? 0.25;
  const seed = opts.seed ?? 7;
  const framePad = 0.012;
  const spanU = 1 - mx * 2;
  const spanV = 1 - my * 2;
  const stepU = spanU / cols;
  const stepV = spanV / rows;
  const wU = stepU * fillW;
  const wV = stepV * fillH;
  if (opts.forceGlow) {
    // skip base windows (used for streaks etc.)
  }
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      const u0 = mx + q * stepU + (stepU - wU) / 2;
      const v0 = my + r * stepV + (stepV - wV) / 2;
      const u1 = u0 + wU;
      const v1 = v0 + wV;
      if (frame) {
        faceFill(c, A, B, H, u0 - framePad, u1 + framePad, v0 - framePad, v1 + framePad, frame, 'rgba(40,28,40,0.28)', 0.6);
      }
      const h = (Math.sin(q * 12.9898 + r * 78.233 + seed * 3.17) * 43758.5453) % 1;
      const rnd = Math.abs(h);
      const litHere = rnd < lit;
      const isCool = ((Math.abs(Math.sin(q * 4.1 + r * 7.7 + seed)) * 1000) % 1) < coolChance;
      const sheen = (q + r + seed) % 3 === 0;
      faceFill(c, A, B, H, u0, u1, v0, v1, sheen ? glass2 : glass, 'rgba(30,22,34,0.35)', 0.6);
      // glass highlight line
      const p1 = facePoint(A, B, H, u0 + wU * 0.15, v1 - wV * 0.18);
      const p2 = facePoint(A, B, H, u0 + wU * 0.6, v1 - wV * 0.08);
      const p3 = facePoint(A, B, H, u0 + wU * 0.85, v1 - wV * 0.35);
      c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.lineTo(p3.x, p3.y);
      c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 0.9; c.stroke();
      if (litHere) {
        const col = isCool ? cool : warm;
        // base gets a soft daytime hint of lit glass
        faceFill(c, A, B, H, u0, u1, v0, v1, rgba(col, isCool ? 0.5 : 0.62), null);
        if (glow) {
          faceFill(glow, A, B, H, u0, u1, v0, v1, rgba(col, 0.9), null);
          // mullion cross on glow for structure
          const pv = facePoint(A, B, H, (u0 + u1) / 2, v0);
          const pvt = facePoint(A, B, H, (u0 + u1) / 2, v1);
          glow.strokeStyle = 'rgba(60,40,30,0.55)';
          glow.lineWidth = 0.8;
          glow.beginPath(); glow.moveTo(pv.x, pv.y); glow.lineTo(pvt.x, pvt.y); glow.stroke();
        }
      }
    }
  }
}

export function drawDoor(c, A, B, H, u, width, height, fill, opts = {}) {
  const v0 = opts.v0 ?? 0;
  faceFill(c, A, B, H, u - width / 2, u + width / 2, v0, v0 + height, fill, 'rgba(40,28,34,0.4)', 0.8);
  if (opts.knob) {
    const p = facePoint(A, B, H, u + width * 0.26, v0 + height * 0.5);
    c.beginPath();
    c.arc(p.x, p.y, 1.1, 0, Math.PI * 2);
    c.fillStyle = opts.knob;
    c.fill();
  }
  if (opts.awning) {
    const a = opts.awning;
    faceFill(c, A, B, H, u - width * 0.8, u + width * 0.8, v0 + height + 0.015, v0 + height + 0.07, a, 'rgba(40,28,34,0.3)', 0.7);
  }
}

// Alternating striped awning across a range of a face.
export function stripedAwning(c, A, B, H, u0, u1, v, stripes, opts = {}) {
  const n = stripes.length;
  const vh = opts.vh ?? 0.085;
  const offX = opts.offX ?? 0;
  const offY = opts.offY ?? 0;
  const w = (u1 - u0) / n;
  for (let i = 0; i < n; i++) {
    const q = faceQuad(A, B, H, u0 + i * w, u0 + (i + 1) * w, v, v + vh);
    fillPoly(c, q.map((p) => [p.x + offX, p.y + offY]), stripes[i % stripes.length], 'rgba(40,28,34,0.22)', 0.6);
  }
  // valance
  const vn = opts.valance ?? 0.03;
  for (let i = 0; i < n; i++) {
    const q = faceQuad(A, B, H, u0 + i * w, u0 + (i + 1) * w, v - vn, v);
    fillPoly(c, q.map((p) => [p.x + offX, p.y + offY]), stripes[i % stripes.length], 'rgba(40,28,34,0.18)', 0.5);
  }
}

// Small leafy canopy made of overlapping paper circles.
export function blobCluster(c, cx, cy, r, color, opts = {}) {
  const lobes = opts.lobes ?? [
    [-0.55, 0.12, 0.62], [0.5, 0.18, 0.66], [0.05, -0.38, 0.72], [0.0, 0.22, 0.64],
  ];
  for (const [dx, dy, s] of lobes) {
    c.beginPath();
    c.arc(cx + dx * r, cy + dy * r, r * s, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  // highlight
  c.beginPath();
  c.arc(cx - r * 0.24, cy - r * 0.38, r * 0.44, 0, Math.PI * 2);
  c.fillStyle = shade(color, 0.18);
  c.fill();
  c.beginPath();
  c.arc(cx + r * 0.3, cy + r * 0.1, r * 0.34, 0, Math.PI * 2);
  c.fillStyle = shade(color, -0.12);
  c.fill();
}

// Bezier-free soft smoke / dust puff.
export function softCircle(c, x, y, r, inner, outer) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = g;
  c.fill();
}

// Paper grain: sparse tiny strokes over a clipped region.
export function grain(c, pts, seed = 1, n = 26, color = 'rgba(60,40,30,0.10)') {
  clipPoly(c, pts, () => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) {
      const px = Array.isArray(p) ? p[0] : p.x;
      const py = Array.isArray(p) ? p[1] : p.y;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    c.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const h1 = Math.abs(Math.sin(seed * 9.1 + i * 12.9898) * 43758.5) % 1;
      const h2 = Math.abs(Math.sin(seed * 3.7 + i * 78.233) * 12345.6) % 1;
      const h3 = Math.abs(Math.sin(seed * 1.3 + i * 4.141) * 2134.7) % 1;
      c.fillRect(x0 + h1 * (x1 - x0), y0 + h2 * (y1 - y0), 0.7 + h3 * 1.3, 0.7 + h3 * 0.8);
    }
  });
}
