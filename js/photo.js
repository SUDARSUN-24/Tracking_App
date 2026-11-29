// Your photo, changed by your habits.
// The photo is taken during the face scan and saved only in this browser (localStorage). It is never uploaded.
// Habits retouch it the way a portrait retoucher would (see "the glow-up" below), driven by how steady each habit is.
import { SHAPE_IDX, loadSegmenter } from './scan.js';

const KEY = 'levelup-daily-photo';
export const PHOTO_W = 480;
export const PHOTO_H = 600;
const EYE_Y = 0.4; // where the eyes sit in the photo, from the top

/* ---------- storage ---------- */

function validPhoto(p) {
  return (
    p &&
    p.v === 1 &&
    typeof p.img === 'string' &&
    p.img.startsWith('data:image/jpeg;base64,') &&
    p.img.length < 1_500_000 &&
    Array.isArray(p.lm) &&
    p.lm.length >= 468 &&
    p.lm.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => typeof v === 'number' && Number.isFinite(v))) &&
    (p.seg == null || (typeof p.seg === 'string' && p.seg.startsWith('data:image/png;base64,') && p.seg.length < 800_000))
  );
}

export function loadPhoto() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY));
    return validPhoto(p) ? p : null;
  } catch {
    return null;
  }
}

export function savePhoto(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export function deletePhoto() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing saved */
  }
  cache.clear();
}

/* ---------- taking the photo ---------- */

/** How sharp the face is in a frame (variance of a Laplacian on a small grey crop). */
export function sharpness(source, sw, sh, lm) {
  const xs = [234, 454, 10, 152].map((i) => lm[i].x * sw);
  const ys = [234, 454, 10, 152].map((i) => lm[i].y * sh);
  const x0 = Math.max(0, Math.min(...xs));
  const y0 = Math.max(0, Math.min(...ys));
  const w = Math.min(sw - x0, Math.max(...xs) - x0);
  const h = Math.min(sh - y0, Math.max(...ys) - y0);
  if (w < 20 || h < 20) return 0;
  const S = 96;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, x0, y0, w, h, 0, 0, S, S);
  const d = ctx.getImageData(0, 0, S, S).data;
  const g = new Float32Array(S * S);
  for (let i = 0; i < S * S; i += 1) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  let sum = 0;
  let sq = 0;
  let n = 0;
  for (let y = 1; y < S - 1; y += 1) {
    for (let x = 1; x < S - 1; x += 1) {
      const i = y * S + x;
      const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - S] - g[i + S];
      sum += l;
      sq += l * l;
      n += 1;
    }
  }
  return sq / n - (sum / n) ** 2;
}

/**
 * Crops a level, mirrored (selfie-view) portrait of the face from a frame.
 * source: a video or canvas; sw/sh: its size; lm: MediaPipe landmarks (0 to 1).
 * Returns { v, img, lm } with the landmarks in photo pixels.
 */
export function capturePhoto(source, sw, sh, lm) {
  const M = (i) => [sw - lm[i].x * sw, lm[i].y * sh]; // mirrored, like the camera preview
  const left = M(263); // the subject's left eye shows on the left in a mirror
  const right = M(33);
  const angle = Math.atan2(right[1] - left[1], right[0] - left[0]);
  const eye = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  const faceW = Math.hypot(M(454)[0] - M(234)[0], M(454)[1] - M(234)[1]);
  // frame the head with room for hair and neck, but zoom in rather than run off the edge of the camera picture
  const room = Math.min(eye[1] / EYE_Y, (sh - eye[1]) / (1 - EYE_Y)) / (PHOTO_H / PHOTO_W);
  const side = 2 * Math.min(eye[0], sw - eye[0]);
  const cropW = Math.max(faceW * 1.3, Math.min(faceW * 1.8, room, side));
  const s = PHOTO_W / cropW;
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const map = ([x, y]) => {
    const dx = (x - eye[0]) * s;
    const dy = (y - eye[1]) * s;
    return [Math.round((PHOTO_W / 2 + dx * cos - dy * sin) * 10) / 10, Math.round((PHOTO_H * EYE_Y + dx * sin + dy * cos) * 10) / 10];
  };
  const cv = document.createElement('canvas');
  cv.width = PHOTO_W;
  cv.height = PHOTO_H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#16181d';
  ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);
  ctx.translate(PHOTO_W / 2, PHOTO_H * EYE_Y);
  ctx.rotate(-angle);
  ctx.scale(s, s);
  ctx.translate(-eye[0], -eye[1]);
  ctx.translate(sw, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(source, 0, 0, sw, sh);
  return { v: 1, img: cv.toDataURL('image/jpeg', 0.9), lm: lm.slice(0, 478).map((_, i) => map(M(i))) };
}

/* ---------- the mesh ---------- */

/** Delaunay triangulation (Bowyer-Watson). Returns triangles as index triples. */
export function delaunay(pts) {
  const n = pts.length;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const d = Math.max(maxX - minX, maxY - minY) || 1;
  const mx = (minX + maxX) / 2;
  const my = (minY + maxY) / 2;
  const P = [...pts, [mx - 20 * d, my - d], [mx, my + 20 * d], [mx + 20 * d, my - d]];
  const circ = (a, b, c) => {
    const [ax, ay] = P[a];
    const [bx, by] = P[b];
    const [cx, cy] = P[c];
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(D) < 1e-12) return { x: 0, y: 0, r: Infinity };
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const x = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / D;
    const y = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / D;
    return { x, y, r: (x - ax) ** 2 + (y - ay) ** 2 };
  };
  let tris = [{ v: [n, n + 1, n + 2], c: circ(n, n + 1, n + 2) }];
  for (let i = 0; i < n; i += 1) {
    const [px, py] = P[i];
    const bad = [];
    const keep = [];
    for (const t of tris) ((px - t.c.x) ** 2 + (py - t.c.y) ** 2 < t.c.r ? bad : keep).push(t);
    const edges = new Map();
    for (const t of bad) {
      for (let k = 0; k < 3; k += 1) {
        const a = t.v[k];
        const b = t.v[(k + 1) % 3];
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        edges.set(key, edges.has(key) ? null : [a, b]);
      }
    }
    for (const e of edges.values()) if (e) keep.push({ v: [e[0], e[1], i], c: circ(e[0], e[1], i) });
    tris = keep;
  }
  return tris.filter((t) => t.v.every((k) => k < n)).map((t) => t.v);
}

/** Control points for a photo: the 468 face landmarks, two rings around the face, and the photo's edges. */
function controlPoints(lm) {
  const pts = lm.slice(0, 468).map((p) => [...p]);
  const oval = SHAPE_IDX.oval.map((i) => lm[i]);
  const fc = oval.reduce((a, p) => [a[0] + p[0] / oval.length, a[1] + p[1] / oval.length], [0, 0]);
  const inside = ([x, y]) => [Math.min(PHOTO_W - 2, Math.max(2, x)), Math.min(PHOTO_H - 2, Math.max(2, y))];
  for (const k of [1.22, 1.55]) for (let i = 0; i < oval.length; i += 2) pts.push(inside([fc[0] + (oval[i][0] - fc[0]) * k, fc[1] + (oval[i][1] - fc[1]) * k]));
  for (let i = 0; i <= 4; i += 1) {
    const t = i / 4;
    pts.push([t * PHOTO_W, 0], [t * PHOTO_W, PHOTO_H]);
    if (i > 0 && i < 4) pts.push([0, t * PHOTO_H], [PHOTO_W, t * PHOTO_H]);
  }
  return pts;
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The face's own axes in the photo: eye line centre, down towards the chin, and its width. */
function faceFrame(lm) {
  const E = [(lm[33][0] + lm[263][0]) / 2, (lm[33][1] + lm[263][1]) / 2];
  const C = lm[152];
  const len = Math.hypot(C[0] - E[0], C[1] - E[1]) || 1;
  const down = [(C[0] - E[0]) / len, (C[1] - E[1]) / len];
  const right = [-down[1], down[0]];
  const width = Math.hypot(lm[454][0] - lm[234][0], lm[454][1] - lm[234][1]) || 1;
  return { E, down, right, len, width };
}

/**
 * Where each control point moves to for some habit levels (all 0 = the photo as taken).
 * Fitness: the lower face narrows towards the middle, most at the jaw and fading out by the neck and the background,
 * and the soft area under the chin lifts. Water: the lips get a little fuller. Sleep: the eyes open a touch.
 */
function warpPoints(pts, F, c) {
  const fit = c.fitness;
  const hyd = c.hydration;
  const open = Math.min(1, Math.max(0, (c.rest - 0.5) * 2));
  if (fit <= 0 && hyd <= 0 && open <= 0) return pts;
  const out = pts.map(([x, y]) => {
    if (fit <= 0) return [x, y];
    const dx0 = x - F.E[0];
    const dy0 = y - F.E[1];
    const v = (dx0 * F.down[0] + dy0 * F.down[1]) / F.len; // 0 at the eyes, 1 at the chin
    const u = (dx0 * F.right[0] + dy0 * F.right[1]) / F.width; // about ±0.5 at the cheeks
    const au = Math.abs(u);
    const wy = smoothstep(0.15, 0.72, v) * (1 - smoothstep(1.06, 1.5, v));
    const wx = smoothstep(0.06, 0.4, au) * (1 - smoothstep(0.7, 1.08, au));
    const inward = -Math.sign(u) * fit * 0.085 * F.width * wy * wx;
    const lift = -fit * 0.035 * F.len * smoothstep(0.86, 1.02, v) * (1 - smoothstep(1.1, 1.4, v)) * (1 - smoothstep(0.25, 0.5, au));
    return [x + inward * F.right[0] + lift * F.down[0], y + inward * F.right[1] + lift * F.down[1]];
  });
  const stretch = (ids, kx, ky) => {
    const cen = ids.reduce((a, i) => [a[0] + out[i][0] / ids.length, a[1] + out[i][1] / ids.length], [0, 0]);
    for (const i of ids) {
      const dx = out[i][0] - cen[0];
      const dy = out[i][1] - cen[1];
      const along = (dx * F.right[0] + dy * F.right[1]) * kx;
      const down = (dx * F.down[0] + dy * F.down[1]) * ky;
      out[i] = [cen[0] + F.right[0] * along + F.down[0] * down, cen[1] + F.right[1] * along + F.down[1] * down];
    }
  };
  if (hyd > 0) stretch(SHAPE_IDX.lips, 1 + 0.02 * hyd, 1 + 0.1 * hyd);
  if (open > 0) for (const k of ['eye', 'eyeL']) stretch(SHAPE_IDX[k], 1, 1 + 0.07 * open);
  return out;
}

function drawTriangle(ctx, img, s0, s1, s2, d0, d1, d2) {
  const den = s0[0] * (s1[1] - s2[1]) + s1[0] * (s2[1] - s0[1]) + s2[0] * (s0[1] - s1[1]);
  if (Math.abs(den) < 1e-6) return;
  const cx = (d0[0] + d1[0] + d2[0]) / 3;
  const cy = (d0[1] + d1[1] + d2[1]) / 3;
  const grow = (p) => {
    const dx = p[0] - cx;
    const dy = p[1] - cy;
    const l = Math.hypot(dx, dy) || 1;
    return [p[0] + (dx / l) * 0.7, p[1] + (dy / l) * 0.7];
  };
  const [g0, g1, g2] = [grow(d0), grow(d1), grow(d2)];
  const coef = (k) => [
    (d0[k] * (s1[1] - s2[1]) + d1[k] * (s2[1] - s0[1]) + d2[k] * (s0[1] - s1[1])) / den,
    (d0[k] * (s2[0] - s1[0]) + d1[k] * (s0[0] - s2[0]) + d2[k] * (s1[0] - s0[0])) / den,
    (d0[k] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[k] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[k] * (s0[0] * s1[1] - s1[0] * s0[1])) / den,
  ];
  const [a, c, e] = coef(0);
  const [b, d, f] = coef(1);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(g0[0], g0[1]);
  ctx.lineTo(g1[0], g1[1]);
  ctx.lineTo(g2[0], g2[1]);
  ctx.closePath();
  ctx.clip();
  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

const IN_WORKER = typeof document === 'undefined';
const canvas = (w = PHOTO_W, h = PHOTO_H) => {
  if (IN_WORKER) return new OffscreenCanvas(w, h);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
};

function polygon(ctx, pts) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

/* ---------- the glow-up: a real retouch, pixel by pixel ----------
 * Each habit drives its own part, the way a good retoucher would work on a portrait:
 *   skin      -> edge-preserving smoothing that keeps pore texture, blemishes and dark spots lifted, an even tone
 *   hydration -> a dewy glow on the high points of the face, fresher and fuller lips
 *   fitness   -> a slimmer lower face (mesh warp), a defined jaw and cheekbones (contour shadow and light)
 *   rest      -> no dark circles, clearer whites of the eyes, brighter irises, slightly more open eyes
 *   all of it -> better light: balanced colour, a soft key light, richer hair, sharper features,
 *                and a soft, darker background so the face stands out
 * Nothing here lightens skin tone: the colour balance keeps the face's own brightness, and exposure lifts are capped.
 */

const NPX = PHOTO_W * PHOTO_H;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;

/** One box-blur pass (separable, edges clamped). */
function boxBlur(src, r) {
  r = Math.max(1, Math.round(r));
  const W = PHOTO_W;
  const H = PHOTO_H;
  const tmp = new Float32Array(NPX);
  const out = new Float32Array(NPX);
  const d = 2 * r + 1;
  for (let y = 0; y < H; y += 1) {
    const o = y * W;
    let s = 0;
    for (let k = -r; k <= r; k += 1) s += src[o + Math.min(W - 1, Math.max(0, k))];
    for (let x = 0; x < W; x += 1) {
      tmp[o + x] = s / d;
      s += src[o + Math.min(W - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < W; x += 1) {
    let s = 0;
    for (let k = -r; k <= r; k += 1) s += tmp[Math.min(H - 1, Math.max(0, k)) * W + x];
    for (let y = 0; y < H; y += 1) {
      out[y * W + x] = s / d;
      s += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
    }
  }
  return out;
}
/** Close to a Gaussian blur with sigma about r. */
const blur = (src, r) => boxBlur(boxBlur(boxBlur(src, r), r), r);

/** Blurs v only from where the mask is on, so nothing outside the mask bleeds in. */
function maskedBlur(v, m, r) {
  const vm = new Float32Array(NPX);
  for (let i = 0; i < NPX; i += 1) vm[i] = v[i] * m[i];
  const a = blur(vm, r);
  const b = blur(m, r);
  for (let i = 0; i < NPX; i += 1) a[i] = b[i] > 1e-3 ? a[i] / b[i] : v[i];
  return a;
}

/** Edge-preserving smoothing (a guided filter, guided by the channel itself). */
function guided(I, r, eps) {
  const mI = boxBlur(I, r);
  const II = new Float32Array(NPX);
  for (let i = 0; i < NPX; i += 1) II[i] = I[i] * I[i];
  const mII = boxBlur(II, r);
  const a = new Float32Array(NPX);
  const b = new Float32Array(NPX);
  for (let i = 0; i < NPX; i += 1) {
    const v = mII[i] - mI[i] * mI[i];
    a[i] = v / (v + eps);
    b[i] = mI[i] - a[i] * mI[i];
  }
  const ma = boxBlur(a, r);
  const mb = boxBlur(b, r);
  for (let i = 0; i < NPX; i += 1) a[i] = ma[i] * I[i] + mb[i];
  return a;
}

const luma = (R, G, B) => {
  const Y = new Float32Array(NPX);
  for (let i = 0; i < NPX; i += 1) Y[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
  return Y;
};

/** Draws shapes and returns their coverage (0 to 1) as a mask; soft edges come from blurring afterwards. */
function drawMask(draw, soften = 0) {
  const cv = canvas();
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  draw(c);
  const d = c.getImageData(0, 0, PHOTO_W, PHOTO_H).data;
  const m = new Float32Array(NPX);
  for (let i = 0; i < NPX; i += 1) m[i] = d[i * 4 + 3] / 255;
  return soften > 0.5 ? blur(m, soften) : m;
}

const centroid = (pts) => pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
const scaled = (pts, k, ky = k) => {
  const c = centroid(pts);
  return pts.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * ky]);
};
function fillPoly(c, pts) {
  c.beginPath();
  polygon(c, pts);
  c.fill();
}
function strokePath(c, pts, width) {
  c.lineWidth = width;
  c.beginPath();
  pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.stroke();
}
/** Soft round light spots: {x, y, rx, ry, a}. */
function spotMask(spots) {
  return drawMask((c) => {
    for (const { x, y, rx, ry, a = 1 } of spots) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.save();
      c.translate(x, y);
      c.scale(Math.max(rx, 1), Math.max(ry, 1));
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 1, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  });
}

/** Weighted mean colour where the mask is on. */
function meanIn(R, G, B, m) {
  let w = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < NPX; i += 1) {
    const k = m[i];
    if (k < 0.05) continue;
    w += k;
    r += R[i] * k;
    g += G[i] * k;
    b += B[i] * k;
  }
  return w ? [r / w, g / w, b / w] : null;
}

/** The retouch itself. data: RGBA bytes of the (already warped) photo, changed in place. */
function retouch(data, L, iris, F, c, seg) {
  const W = F.width;
  const fit = c.fitness;
  const sk = c.skin;
  const hyd = c.hydration;
  const rested = clamp01((c.rest - 0.5) * 2);
  const tired = clamp01((0.5 - c.rest) * 2);
  const all = (fit + sk + hyd + rested) / 4;

  const R = new Float32Array(NPX);
  const G = new Float32Array(NPX);
  const B = new Float32Array(NPX);
  for (let i = 0; i < NPX; i += 1) {
    R[i] = data[i * 4] / 255;
    G[i] = data[i * 4 + 1] / 255;
    B[i] = data[i * 4 + 2] / 255;
  }

  /* -- where things are -- */
  const P = (i) => L[i];
  const oval = SHAPE_IDX.oval.map(P);
  const fc = centroid(oval);
  const face = drawMask((x) => fillPoly(x, scaled(oval, 0.97)), W * 0.02);
  const faceHard = drawMask((x) => fillPoly(x, oval), 1.5);
  const jawIdx = [454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234];
  const jaw = jawIdx.map(P);
  const neck = drawMask((x) => {
    const l = P(172);
    const r = P(397);
    const drop = F.len * 0.75;
    fillPoly(x, [l, P(150), P(176), P(152), P(400), P(379), r, [r[0] + F.down[0] * drop, r[1] + F.down[1] * drop], [l[0] + F.down[0] * drop, l[1] + F.down[1] * drop]]);
  }, W * 0.03);
  const features = drawMask((x) => {
    for (const k of ['eye', 'eyeL']) fillPoly(x, scaled(SHAPE_IDX[k].map(P), 1.5, 1.9));
    for (const k of ['brow', 'browL']) fillPoly(x, scaled(SHAPE_IDX[k].map(P), 1.2, 1.6));
    fillPoly(x, scaled(SHAPE_IDX.lips.map(P), 1.1, 1.2));
    fillPoly(x, scaled([98, 240, 64, 102, 49, 48, 115, 220, 45, 4, 275, 440, 344, 278, 279, 331, 294, 460, 327, 326, 2, 97].map(P), 1.05));
  }, W * 0.01);
  const cheeks = drawMask((x) => {
    for (const i of [50, 280]) {
      x.beginPath();
      x.ellipse(P(i)[0], P(i)[1], W * 0.07, W * 0.05, 0, 0, Math.PI * 2);
      x.fill();
    }
  });
  let hair = null;
  let person = null;
  let segSkin = null;
  if (seg) ({ hair, person, skin: segSkin } = seg);

  /* -- the face's own colour, sampled on the cheeks -- */
  const cm = meanIn(R, G, B, cheeks.map((v, i) => v * faceHard[i])) || [0.6, 0.45, 0.38];
  const cY = 0.299 * cm[0] + 0.587 * cm[1] + 0.114 * cm[2];
  const ccr = cm[0] - cY;
  const ccb = cm[2] - cY;

  // how much each pixel looks like that skin (wide on brightness, so shadows count; tighter on colour)
  const skinM = new Float32Array(NPX);
  for (let i = 0; i < NPX; i += 1) {
    const y = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
    const dc = Math.hypot(R[i] - y - ccr, B[i] - y - ccb) / 0.075;
    const dy = Math.abs(y - cY) / 0.42;
    const sim = 1 - smoothstep(0.9, 1.7, Math.hypot(dc, dy));
    const where = segSkin ? segSkin[i] : Math.max(face[i], neck[i]);
    skinM[i] = where * (segSkin ? 0.45 + 0.55 * sim : sim) * (1 - features[i]);
  }
  const skinS = blur(skinM, 1.5);

  /* -- 1. light and colour: balance the colour cast and lift a dark photo a little -- */
  if (all > 0.01) {
    const k = cY / (0.299 + 0.587 * 0.76 + 0.114 * 0.6);
    const gain = [k / cm[0], (k * 0.76) / cm[1], (k * 0.6) / cm[2]].map((g) => 1 + (Math.min(1.1, Math.max(0.92, g)) - 1) * 0.5 * all);
    const target = cY < 0.42 ? Math.min(cY * 1.1, cY + 0.05, 0.42) : cY;
    const gamma = 1 + ((cY > 0.02 ? Math.log(target) / Math.log(cY) : 1) - 1) * all;
    const sc = 0.26 * all;
    const vib = 1 + 0.12 * all;
    for (let i = 0; i < NPX; i += 1) {
      let r = R[i] * gain[0];
      let g = G[i] * gain[1];
      let b = B[i] * gain[2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      if (y > 1e-4) {
        const t = Math.pow(Math.min(1, y), gamma) / y;
        r *= t;
        g *= t;
        b *= t;
      }
      r = clamp01(r);
      g = clamp01(g);
      b = clamp01(b);
      r = mix(r, r * r * (3 - 2 * r), sc);
      g = mix(g, g * g * (3 - 2 * g), sc);
      b = mix(b, b * b * (3 - 2 * b), sc);
      const yy = 0.299 * r + 0.587 * g + 0.114 * b;
      R[i] = clamp01(yy + (r - yy) * vib);
      G[i] = clamp01(yy + (g - yy) * vib);
      B[i] = clamp01(yy + (b - yy) * vib);
    }
  }

  /* -- 2. skin: smooth, even, clear, keeping fine texture -- */
  if (sk > 0.01) {
    const rr = Math.max(3, Math.round(W * 0.022));
    const ch = [R, G, B].map((I) => {
      const sm = guided(I, rr, 0.0012);
      const fine = boxBlur(I, 1);
      for (let i = 0; i < NPX; i += 1) sm[i] += (I[i] - fine[i]) * 0.85;
      return sm;
    });
    const Y = luma(ch[0], ch[1], ch[2]);
    const cr = new Float32Array(NPX);
    const cb = new Float32Array(NPX);
    for (let i = 0; i < NPX; i += 1) {
      cr[i] = ch[0][i] - Y[i];
      cb[i] = ch[2][i] - Y[i];
    }
    const Yl = maskedBlur(Y, skinS, W * 0.035);
    const crl = maskedBlur(cr, skinS, W * 0.07);
    const cbl = maskedBlur(cb, skinS, W * 0.07);
    for (let i = 0; i < NPX; i += 1) {
      const a = skinS[i] * sk * 0.72;
      if (a < 0.003) continue;
      const y = Y[i] + Math.max(0, Yl[i] - Y[i] - 0.012) * 0.75; // dark spots and blemishes lifted to the skin around them
      const r2 = mix(cr[i], crl[i], 0.6); // redness and patches evened out
      const b2 = mix(cb[i], cbl[i], 0.6);
      const r = y + r2;
      const b = y + b2;
      const g = (y - 0.299 * r - 0.114 * b) / 0.587;
      R[i] = mix(R[i], r, a);
      G[i] = mix(G[i], g, a);
      B[i] = mix(B[i], b, a);
    }
  }

  /* -- 3. glow: light on the high points of the face, a little dew, healthy warmth -- */
  const glow = sk * 0.55 + hyd * 0.45;
  if (glow > 0.01) {
    const spots = spotMask([
      { x: P(151)[0], y: P(151)[1] + W * 0.03, rx: W * 0.22, ry: W * 0.12, a: 0.7 },
      { x: (P(168)[0] + P(4)[0]) / 2, y: (P(168)[1] + P(4)[1]) / 2, rx: W * 0.035, ry: W * 0.16, a: 0.6 },
      { x: P(117)[0] + (fc[0] - P(117)[0]) * 0.05, y: P(117)[1] - W * 0.03, rx: W * 0.13, ry: W * 0.09, a: 0.35 },
      { x: P(346)[0] + (fc[0] - P(346)[0]) * 0.05, y: P(346)[1] - W * 0.03, rx: W * 0.13, ry: W * 0.09, a: 0.35 },
      { x: P(152)[0], y: P(152)[1] - W * 0.07, rx: W * 0.08, ry: W * 0.05, a: 0.5 },
    ]);
    const Y = luma(R, G, B);
    const Ys = blur(Y, 2);
    for (let i = 0; i < NPX; i += 1) {
      const s = skinS[i];
      if (s < 0.003) continue;
      const dew = smoothstep(cY + 0.03, cY + 0.2, Ys[i]);
      const light = (spots[i] * 0.09 + dew * 0.06) * glow * s;
      let r = R[i] * (1 + light * 1.05);
      let g = G[i] * (1 + light);
      let b = B[i] * (1 + light * 0.9);
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = 1 + 0.08 * glow * s;
      R[i] = clamp01(y + (r - y) * sat);
      G[i] = clamp01(y + (g - y) * sat);
      B[i] = clamp01(y + (b - y) * sat);
    }
  }

  /* -- 4. jaw and cheekbones: contour shadow under them, light on top -- */
  if (fit > 0.01) {
    const out = (p, k) => [p[0] + (p[0] - fc[0]) * k + F.down[0] * W * 0.02, p[1] + (p[1] - fc[1]) * k + F.down[1] * W * 0.02];
    const under = drawMask((x) => strokePath(x, jaw.slice(2, -2).map((p) => out(p, 0.07)), W * 0.08), W * 0.035);
    const hollow = drawMask((x) => {
      for (const [a, b] of [[234, 61], [454, 291]]) {
        const p0 = P(a);
        const p1 = P(b);
        const q = (t, dy) => [p0[0] + (p1[0] - p0[0]) * t + F.down[0] * dy, p0[1] + (p1[1] - p0[1]) * t + F.down[1] * dy];
        strokePath(x, [q(0.08, W * 0.1), q(0.5, W * 0.06)], W * 0.07);
      }
    }, W * 0.05);
    const sides = drawMask((x) => {
      strokePath(x, [93, 132, 58, 172, 136].map(P), W * 0.06);
      strokePath(x, [323, 361, 288, 397, 365].map(P), W * 0.06);
    }, W * 0.04);
    const tops = spotMask([
      { x: P(116)[0] + (fc[0] - P(116)[0]) * 0.15, y: P(116)[1] - W * 0.04, rx: W * 0.1, ry: W * 0.05, a: 0.8 },
      { x: P(345)[0] + (fc[0] - P(345)[0]) * 0.15, y: P(345)[1] - W * 0.04, rx: W * 0.1, ry: W * 0.05, a: 0.8 },
      { x: P(152)[0], y: P(152)[1] - W * 0.05, rx: W * 0.06, ry: W * 0.035, a: 0.7 },
    ]);
    for (let i = 0; i < NPX; i += 1) {
      const body = segSkin ? smoothstep(0.45, 0.85, segSkin[i]) : neck[i];
      const shade = 1 - fit * (0.34 * under[i] * (1 - faceHard[i]) * body + 0.16 * hollow[i] * face[i] + 0.12 * sides[i] * face[i]);
      const lift = 1 + fit * 0.06 * tops[i] * skinS[i];
      R[i] = clamp01(R[i] * shade * lift);
      G[i] = clamp01(G[i] * shade * lift);
      B[i] = clamp01(B[i] * shade * lift * (1 - 0.03 * fit * under[i]));
    }
  }

  /* -- 4b. sculpt -- */
  if (fit + all > 0.02) {
    const k = 0.18 * fit + 0.14 * all;
    const big = [R, G, B].map((I) => blur(I, W * 0.06));
    for (let i = 0; i < NPX; i += 1) {
      const m = face[i] * k;
      if (m < 0.003) continue;
      R[i] = clamp01(R[i] + (R[i] - big[0][i]) * m);
      G[i] = clamp01(G[i] + (G[i] - big[1][i]) * m);
      B[i] = clamp01(B[i] + (B[i] - big[2][i]) * m);
    }
  }

  /* -- 5. eyes: no dark circles, clear whites, brighter irises, crisp lashes -- */
  if (rested > 0.01 || tired > 0.01 || all > 0.01) {
    const eyes = drawMask((x) => {
      for (const k of ['eye', 'eyeL']) fillPoly(x, SHAPE_IDX[k].map(P));
    }, 0.8);
    const underEye = drawMask((x) => {
      for (const [lid, a, b] of [[[33, 7, 163, 144, 145, 153, 154, 155, 133], 33, 133], [[263, 249, 390, 373, 374, 380, 381, 382, 362], 263, 362]]) {
        const ew = Math.hypot(P(a)[0] - P(b)[0], P(a)[1] - P(b)[1]);
        const top = lid.map((i) => [P(i)[0], P(i)[1] + ew * 0.06]);
        const low = lid.map((i, k) => {
          const t = Math.sin((Math.PI * k) / (lid.length - 1));
          return [P(i)[0], P(i)[1] + ew * (0.1 + 0.42 * t)];
        });
        fillPoly(x, [...top, ...low.reverse()]);
      }
    }, W * 0.02);
    const irisM = iris
      ? drawMask((x) => {
          for (const { c: ic, r } of iris) {
            x.beginPath();
            x.arc(ic[0], ic[1], r, 0, Math.PI * 2);
            x.fill();
          }
        }, 0.8)
      : null;
    const Y = luma(R, G, B);
    const em = meanIn(Y, Y, Y, eyes);
    const eyeY = em ? em[0] : 0.4;
    const det = [R, G, B].map((I) => blur(I, 1.2));
    const sharpZone = drawMask((x) => {
      for (const k of ['eye', 'eyeL']) fillPoly(x, scaled(SHAPE_IDX[k].map(P), 1.35, 2.2));
      for (const k of ['brow', 'browL']) fillPoly(x, scaled(SHAPE_IDX[k].map(P), 1.1, 1.5));
    }, 2);
    for (let i = 0; i < NPX; i += 1) {
      let r = R[i];
      let g = G[i];
      let b = B[i];
      const u = underEye[i] * (1 - eyes[i]);
      if (u > 0.003) {
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        const k = u * rested;
        const y2 = y + Math.max(0, cY - y) * 0.7 * k - y * 0.22 * tired * u;
        const cr = mix(r - y, ccr, 0.6 * k);
        const cb = mix(b - y, ccb, 0.6 * k) + 0.015 * tired * u;
        r = y2 + cr;
        b = y2 + cb;
        g = (y2 - 0.299 * r - 0.114 * b) / 0.587;
      }
      const e = eyes[i];
      if (e > 0.003 && rested > 0) {
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const white = e * smoothstep(eyeY - 0.03, eyeY + 0.12, y) * (1 - smoothstep(0.12, 0.32, sat)) * (1 - (irisM ? irisM[i] : 0));
        const w = white * rested;
        r = mix(r, y, 0.45 * w) * (1 + 0.07 * w);
        g = mix(g, y, 0.45 * w) * (1 + 0.07 * w);
        b = mix(b, y, 0.45 * w) * (1 + 0.06 * w);
        if (irisM && irisM[i] > 0.01) {
          const ir = irisM[i] * rested;
          r += (r - det[0][i]) * 0.8 * ir + 0.012 * ir;
          g += (g - det[1][i]) * 0.8 * ir + 0.012 * ir;
          b += (b - det[2][i]) * 0.8 * ir + 0.012 * ir;
        }
      }
      const sz = sharpZone[i] * all;
      if (sz > 0.003) {
        r += (R[i] - det[0][i]) * 0.9 * sz;
        g += (G[i] - det[1][i]) * 0.9 * sz;
        b += (B[i] - det[2][i]) * 0.9 * sz;
      }
      R[i] = clamp01(r);
      G[i] = clamp01(g);
      B[i] = clamp01(b);
    }
  }

  /* -- 6. lips: smooth, even, a healthy flush and a touch of shine -- */
  if (hyd > 0.01) {
    const lips = drawMask((x) => {
      x.beginPath();
      polygon(x, SHAPE_IDX.lips.map(P));
      polygon(x, [...SHAPE_IDX.lipsIn.map(P)].reverse());
      x.fill('evenodd');
    }, 1.2);
    const lo = P(17);
    const mid = P(14);
    const gloss = spotMask([{ x: (lo[0] + mid[0]) / 2, y: mid[1] + (lo[1] - mid[1]) * 0.4, rx: W * 0.05, ry: W * 0.014 }]);
    const sm = [R, G, B].map((I) => blur(I, 1.5));
    for (let i = 0; i < NPX; i += 1) {
      const m = lips[i] * hyd;
      if (m < 0.003) continue;
      let r = mix(R[i], sm[0][i], 0.4 * m);
      let g = mix(G[i], sm[1][i], 0.4 * m);
      let b = mix(B[i], sm[2][i], 0.4 * m);
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      r = y + (r - y) * (1 + 0.12 * m);
      g = y + (g - y) * (1 + 0.12 * m);
      b = y + (b - y) * (1 + 0.12 * m);
      const s = gloss[i] * m * 0.18;
      R[i] = clamp01(r + (1 - r) * s);
      G[i] = clamp01(g + (1 - g) * s);
      B[i] = clamp01(b + (1 - b) * s);
    }
  }

  /* -- 7. hair: richer, more defined, with a little shine -- */
  if (hair && all > 0.01) {
    const Y = luma(R, G, B);
    const hm = meanIn(Y, Y, Y, hair);
    const hY = hm ? hm[0] : 0.25;
    const det = [R, G, B].map((I) => blur(I, 3));
    const Ys = blur(Y, 3);
    const topY = Math.min(...oval.map((p) => p[1]));
    for (let i = 0; i < NPX; i += 1) {
      const m = hair[i] * all;
      if (m < 0.003) continue;
      const y = Y[i];
      const yy = Math.floor(i / PHOTO_W);
      const band = 1 - smoothstep(topY - F.len * 0.1, topY + F.len * 0.2, yy);
      const shine = smoothstep(hY, hY + 0.15, Ys[i]) * band * 0.07;
      const ch = [R, G, B];
      for (let k = 0; k < 3; k += 1) {
        let v = ch[k][i];
        v += (v - det[k][i]) * 0.7 * m; // definition
        v = hY + (v - hY) * (1 + 0.2 * m) - 0.025 * m; // depth
        v = y + (v - y) * (1 - 0.1 * m);
        v += (1 - v) * shine * m;
        ch[k][i] = clamp01(v);
      }
    }
  }

  /* -- 8. a soft key light on the face and a gentle vignette -- */
  if (all > 0.01) {
    const key = spotMask([{ x: fc[0] - W * 0.12, y: fc[1] - F.len * 0.25, rx: W * 1.0, ry: F.len * 1.2 }]);
    const cx = fc[0];
    const cy = fc[1] - F.len * 0.1;
    const rad = Math.hypot(PHOTO_W, PHOTO_H) / 2;
    for (let i = 0; i < NPX; i += 1) {
      const x = i % PHOTO_W;
      const y = (i - x) / PHOTO_W;
      const v = smoothstep(0.45, 1.15, Math.hypot(x - cx, y - cy) / rad);
      const k = (1 + 0.1 * all * key[i]) * (1 - 0.35 * all * v);
      R[i] = clamp01(R[i] * k);
      G[i] = clamp01(G[i] * k);
      B[i] = clamp01(B[i] * k);
    }
  }

  /* -- 9. the background: softly blurred and a little darker, so you stand out -- */
  if (person && all > 0.01) {
    const bgW = new Float32Array(NPX);
    for (let i = 0; i < NPX; i += 1) bgW[i] = 1 - smoothstep(0.15, 0.6, person[i]);
    const bl = [R, G, B].map((I) => maskedBlur(I, bgW, 7));
    for (let i = 0; i < NPX; i += 1) {
      const pe = person[i];
      // edge pixels (wisps of hair with wall showing through) are dimmed too, so no bright halo is left
      if (pe < 0.98 && pe > 0.3 && hair[i] > 0.05) {
        const e = (1 - smoothstep(0.6, 0.98, pe)) * all * 0.45 * smoothstep(0.05, 0.4, hair[i]);
        R[i] *= 1 - e;
        G[i] *= 1 - e;
        B[i] *= 1 - e;
      }
      const a = (1 - smoothstep(0.45, 0.95, pe)) * all * 0.95;
      if (a < 0.003) continue;
      const r = bl[0][i];
      const g = bl[1][i];
      const b = bl[2][i];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const dim = 0.5;
      R[i] = mix(R[i], (y + (r - y) * 0.45) * dim, a);
      G[i] = mix(G[i], (y + (g - y) * 0.45) * dim, a);
      B[i] = mix(B[i], (y + (b - y) * 0.45) * dim + 0.012, a);
    }
  }

  /* -- 10. a soft bloom on the brightest parts -- */
  if (all > 0.01) {
    const hl = luma(R, G, B);
    for (let i = 0; i < NPX; i += 1) hl[i] = Math.max(0, hl[i] - 0.68) / 0.32;
    const bl = blur(hl, 9);
    for (let i = 0; i < NPX; i += 1) {
      const s = bl[i] * 0.16 * all;
      R[i] += (1 - R[i]) * s;
      G[i] += (0.97 - G[i]) * s;
      B[i] += (0.92 - B[i]) * s;
    }
  }

  for (let i = 0; i < NPX; i += 1) {
    data[i * 4] = R[i] * 255;
    data[i * 4 + 1] = G[i] * 255;
    data[i * 4 + 2] = B[i] * 255;
  }
}

/* ---------- segmentation: which pixels are hair, skin and you (a second MediaPipe model, once per photo) ---------- */

let segFailed = false;
const segJobs = new Map();

/** Works out the hair, skin and person masks for a photo and keeps them with it (a small PNG). Main thread only. */
async function makeSeg(photo) {
  const img = await bitmapFor(photo.img);
  const model = await loadSegmenter();
  const cv = canvas();
  cv.getContext('2d').drawImage(img, 0, 0, PHOTO_W, PHOTO_H);
  let url = null;
  model.segment(cv, (res) => {
    const m = res.confidenceMasks;
    if (!m || m.length < 4) return;
    const w = m[0].width;
    const h = m[0].height;
    const [bg, hairC, bodyC, faceC] = m.slice(0, 4).map((x) => x.getAsFloat32Array());
    const raw = canvas(w, h);
    const rc = raw.getContext('2d');
    const id = rc.createImageData(w, h);
    for (let i = 0; i < w * h; i += 1) {
      id.data[i * 4] = hairC[i] * 255;
      id.data[i * 4 + 1] = Math.min(1, bodyC[i] + faceC[i]) * 255;
      id.data[i * 4 + 2] = (1 - bg[i]) * 255;
      id.data[i * 4 + 3] = 255;
    }
    rc.putImageData(id, 0, 0);
    const small = canvas(PHOTO_W / 2, PHOTO_H / 2);
    small.getContext('2d').drawImage(raw, 0, 0, PHOTO_W / 2, PHOTO_H / 2);
    url = small.toDataURL('image/png');
  });
  if (!url) throw new Error('segmentation gave no masks');
  return url;
}

/** Starts working out the masks in the background; tells the app when the photo can be redrawn with them. */
function ensureSeg(photo) {
  if (IN_WORKER || photo.seg || segFailed || segJobs.has(photo.img)) return;
  segJobs.set(
    photo.img,
    makeSeg(photo)
      .then((url) => {
        photo.seg = url;
        const saved = loadPhoto();
        if (saved && saved.img === photo.img) savePhoto({ ...saved, seg: url });
        cache.clear();
        window.dispatchEvent(new CustomEvent('levelup:photo-refined'));
      })
      .catch(() => {
        segFailed = true;
      }),
  );
}

/* ---------- rendering (in a worker when the browser allows, so the page never freezes) ---------- */

const bitmaps = new Map();
/** Decodes a data URL into a drawable image (works on the page and in a worker). */
function bitmapFor(url) {
  if (!bitmaps.has(url)) {
    bitmaps.set(
      url,
      fetch(url)
        .then((r) => r.blob())
        .then((b) => createImageBitmap(b)),
    );
    if (bitmaps.size > 6) bitmaps.delete(bitmaps.keys().next().value);
  }
  return bitmaps.get(url);
}

const segCanvases = new Map();
function segCanvasFor(url) {
  if (!segCanvases.has(url)) {
    segCanvases.set(
      url,
      bitmapFor(url).then((img) => {
        const cv = canvas();
        const c = cv.getContext('2d');
        c.imageSmoothingQuality = 'high';
        c.drawImage(img, 0, 0, PHOTO_W, PHOTO_H);
        return cv;
      }),
    );
    if (segCanvases.size > 4) segCanvases.delete(segCanvases.keys().next().value);
  }
  return segCanvases.get(url);
}

const meshes = new Map();
function meshFor(photo) {
  if (!meshes.has(photo.img)) {
    const pts = controlPoints(photo.lm);
    meshes.set(photo.img, { pts, tris: delaunay(pts), F: faceFrame(photo.lm) });
    if (meshes.size > 4) meshes.delete(meshes.keys().next().value);
  }
  return meshes.get(photo.img);
}

/** The hair, skin and person masks, moved by the same warp as the face. */
function warpedMasks(segCv, tris, pts, dst) {
  const cv = canvas();
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(segCv, 0, 0);
  for (const [a, b, d] of tris) {
    const moved = [a, b, d].some((k) => Math.abs(dst[k][0] - pts[k][0]) + Math.abs(dst[k][1] - pts[k][1]) > 0.05);
    if (moved) drawTriangle(c, segCv, pts[a], pts[b], pts[d], dst[a], dst[b], dst[d]);
  }
  const d = c.getImageData(0, 0, PHOTO_W, PHOTO_H).data;
  const hair = new Float32Array(NPX);
  const skin = new Float32Array(NPX);
  const person = new Float32Array(NPX);
  for (let i = 0; i < NPX; i += 1) {
    hair[i] = d[i * 4] / 255;
    skin[i] = d[i * 4 + 1] / 255;
    person[i] = d[i * 4 + 2] / 255;
  }
  return { hair, skin, person };
}

function irisOf(lm) {
  if (lm.length < 478) return null;
  return [468, 473].map((c) => ({ c: lm[c], r: Math.max(2, Math.hypot(lm[c + 1][0] - lm[c + 3][0], lm[c + 1][1] - lm[c + 3][1]) / 2) }));
}

/** Draws the glow-up and returns it as a JPEG blob. photo: { img, lm, seg? }; c: the habit levels. */
export async function renderBlob(photo, c) {
  const [img, segCv] = await Promise.all([bitmapFor(photo.img), photo.seg ? segCanvasFor(photo.seg).catch(() => null) : null]);
  const { pts, tris, F } = meshFor(photo);
  const dst = warpPoints(pts, F, c);
  const base = canvas();
  const ctx = base.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, PHOTO_W, PHOTO_H);
  for (const [a, b, d] of tris) {
    const moved = [a, b, d].some((k) => Math.abs(dst[k][0] - pts[k][0]) + Math.abs(dst[k][1] - pts[k][1]) > 0.05);
    if (moved) drawTriangle(ctx, img, pts[a], pts[b], pts[d], dst[a], dst[b], dst[d]);
  }
  const id = ctx.getImageData(0, 0, PHOTO_W, PHOTO_H);
  retouch(id.data, dst.slice(0, 468), irisOf(photo.lm), F, c, segCv && warpedMasks(segCv, tris, pts, dst));
  ctx.putImageData(id, 0, 0);
  return base.convertToBlob ? base.convertToBlob({ type: 'image/jpeg', quality: 0.92 }) : new Promise((r) => base.toBlob(r, 'image/jpeg', 0.92));
}

let worker = null;
let workerOff = IN_WORKER || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined';
const waiting = new Map();
let nextId = 1;

function workerFor() {
  if (workerOff) return null;
  if (!worker) {
    try {
      worker = new Worker(new URL('./glow-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        const job = waiting.get(e.data.id);
        if (!job) return;
        waiting.delete(e.data.id);
        if (e.data.blob) job.resolve(e.data.blob);
        else job.reject(new Error(e.data.error || 'render failed'));
      };
      worker.onerror = () => {
        // the worker could not start (an older browser): draw on the page instead
        workerOff = true;
        worker = null;
        for (const job of waiting.values()) job.retry();
        waiting.clear();
      };
    } catch {
      workerOff = true;
      return null;
    }
  }
  return worker;
}

function drawBlob(photo, c) {
  const data = { img: photo.img, lm: photo.lm, seg: photo.seg || null };
  const run = () => renderBlob(data, c);
  const w = workerFor();
  if (!w) return run();
  return new Promise((resolve, reject) => {
    const id = nextId;
    nextId += 1;
    waiting.set(id, { resolve, reject, retry: () => run().then(resolve, reject) });
    w.postMessage({ id, photo: data, c });
  });
}

const cache = new Map();
const q = (v) => Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 40) / 40;
const slots = new Map();

/**
 * The photo with habits applied, as an image URL. cond: { fitness, skin, rest, hydration }, 0 to 1 (rest 0.5 = as taken).
 * slot: callers that redraw one picture over and over (the preview slider) pass a name, and only their newest request
 * is drawn; an older one that never started resolves to null.
 */
export function renderPhoto(photo, cond = {}, slot = null) {
  const c = { fitness: q(cond.fitness), skin: q(cond.skin), rest: q(cond.rest ?? 0.5), hydration: q(cond.hydration) };
  if (!c.fitness && !c.skin && !c.hydration && c.rest === 0.5) return Promise.resolve(photo.img);
  ensureSeg(photo);
  const key = `${photo.img.length}:${photo.img.slice(-24)}:${photo.seg ? photo.seg.length : 0}:${c.fitness}:${c.skin}:${c.rest}:${c.hydration}`;
  if (cache.has(key)) return cache.get(key);
  const start = () => {
    const job = drawBlob(photo, c).then((blob) => URL.createObjectURL(blob));
    cache.set(key, job);
    if (cache.size > 40) {
      const [oldKey, old] = cache.entries().next().value;
      cache.delete(oldKey);
      old.then((u) => typeof u === 'string' && u.startsWith('blob:') && setTimeout(() => URL.revokeObjectURL(u), 5000)).catch(() => {});
    }
    job.catch(() => cache.delete(key));
    return job;
  };
  if (!slot) return start();
  const s = slots.get(slot) || { busy: false, next: null };
  slots.set(slot, s);
  if (!s.busy) {
    s.busy = true;
    const job = start();
    const done = () => {
      s.busy = false;
      const n = s.next;
      s.next = null;
      if (n) renderPhoto(photo, n.cond, slot).then(n.resolve, n.reject);
    };
    job.then(done, done);
    return job;
  }
  if (s.next) s.next.resolve(null);
  return new Promise((resolve, reject) => {
    s.next = { cond, resolve, reject };
  });
}
