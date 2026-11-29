// Your photo, changed by your habits.
// The photo is taken during the face scan and saved only in this browser (localStorage). It is never uploaded.
// Habits change it the way they would in real life, gently:
//   fitness   -> the lower face slims and the jaw and cheekbones show more (a mesh warp along MediaPipe's landmarks)
//   skin      -> smoother, more even skin with a soft glow
//   rest      -> brighter eyes, fewer dark circles (or more, when sleep is short)
//   hydration -> fresher lips and a little more brightness
import { SHAPE_IDX } from './scan.js';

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
    p.lm.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => typeof v === 'number' && Number.isFinite(v)))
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
 * Where each control point moves to for a fitness level (0 = the photo as taken).
 * The lower face narrows towards the middle, most at the jaw and fading out by the neck and the background,
 * and the soft area under the chin lifts a little.
 */
function warpPoints(pts, F, fit) {
  if (fit <= 0) return pts;
  return pts.map(([x, y]) => {
    const dx0 = x - F.E[0];
    const dy0 = y - F.E[1];
    const v = (dx0 * F.down[0] + dy0 * F.down[1]) / F.len; // 0 at the eyes, 1 at the chin
    const u = (dx0 * F.right[0] + dy0 * F.right[1]) / F.width; // about ±0.5 at the cheeks
    const au = Math.abs(u);
    const wy = smoothstep(0.18, 0.72, v) * (1 - smoothstep(1.06, 1.5, v));
    const wx = smoothstep(0.06, 0.4, au) * (1 - smoothstep(0.68, 1.05, au));
    const inward = -Math.sign(u) * fit * 0.085 * F.width * wy * wx;
    const lift = -fit * 0.03 * F.len * smoothstep(0.86, 1.02, v) * (1 - smoothstep(1.1, 1.4, v)) * (1 - smoothstep(0.25, 0.5, au));
    return [x + inward * F.right[0] + lift * F.down[0], y + inward * F.right[1] + lift * F.down[1]];
  });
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

/* ---------- habit effects ---------- */

const canvas = (w = PHOTO_W, h = PHOTO_H) => {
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

/** A soft-edged mask: white inside the face, with the eyes, brows and lips cut out. */
function skinMask(L, F) {
  const cv = canvas();
  const ctx = cv.getContext('2d');
  ctx.filter = `blur(${(F.width * 0.03).toFixed(1)}px)`;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  // pull the outline in a little, so the edge of the face (and the background) stays crisp
  const fc = SHAPE_IDX.oval.reduce((a, i) => [a[0] + L[i][0] / 36, a[1] + L[i][1] / 36], [0, 0]);
  polygon(ctx, SHAPE_IDX.oval.map((i) => [fc[0] + (L[i][0] - fc[0]) * 0.94, fc[1] + (L[i][1] - fc[1]) * 0.95]));
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  const grow = (ids, k) => {
    const pts = ids.map((i) => L[i]);
    const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
    return pts.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
  };
  for (const key of ['eye', 'eyeL']) {
    ctx.beginPath();
    polygon(ctx, grow(SHAPE_IDX[key], 1.45));
    ctx.fill();
  }
  for (const key of ['brow', 'browL']) {
    ctx.beginPath();
    polygon(ctx, grow(SHAPE_IDX[key], 1.3));
    ctx.fill();
  }
  ctx.beginPath();
  polygon(ctx, grow(SHAPE_IDX.lips, 1.12));
  ctx.fill();
  ctx.beginPath();
  polygon(ctx, grow([98, 240, 64, 102, 49, 48, 115, 220, 45, 4, 275, 440, 344, 278, 279, 331, 294, 460, 327, 326, 2, 97], 1.05));
  ctx.fill();
  return cv;
}

/** Draws `layer` onto ctx through a mask, at some opacity. */
function throughMask(ctx, layer, mask, alpha, op = 'source-over') {
  if (alpha <= 0.005) return;
  const tmp = canvas();
  const t = tmp.getContext('2d');
  t.drawImage(layer, 0, 0);
  t.globalCompositeOperation = 'destination-in';
  t.drawImage(mask, 0, 0);
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.globalCompositeOperation = op;
  ctx.drawImage(tmp, 0, 0);
  ctx.restore();
}

function filtered(src, filter) {
  const cv = canvas();
  const c = cv.getContext('2d');
  c.filter = filter;
  c.drawImage(src, 0, 0);
  return cv;
}

function softSpots(spots, F) {
  const cv = canvas();
  const c = cv.getContext('2d');
  for (const { x, y, rx, ry, color, a } of spots) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color.replace('A', a.toFixed(3)));
    g.addColorStop(1, color.replace('A', '0'));
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 1, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  void F;
  return cv;
}

function effects(ctx, base, L, F, c) {
  const mask = skinMask(L, F);
  const fit = c.fitness;
  const skin = c.skin;
  const hyd = c.hydration;
  const rest = c.rest;

  // skin: smoother and more even (a soft blur with a little less redness), keeping some texture
  const r = (F.width * 0.016).toFixed(1);
  throughMask(ctx, filtered(base, `blur(${r}px) saturate(0.9)`), mask, skin * 0.62);

  // glow: soft light on the forehead, nose bridge, cheekbones and chin
  const glow = skin * 0.6 + hyd * 0.4;
  const mid = (a, b, t = 0.5) => [L[a][0] + (L[b][0] - L[a][0]) * t, L[a][1] + (L[b][1] - L[a][1]) * t];
  const W = F.width;
  const light = softSpots(
    [
      { x: L[151][0], y: L[151][1], rx: W * 0.22, ry: W * 0.1, color: 'rgba(255,246,236,A)', a: 0.55 },
      { x: L[6][0], y: L[6][1] + W * 0.05, rx: W * 0.05, ry: W * 0.14, color: 'rgba(255,248,240,A)', a: 0.5 },
      { x: L[117][0], y: L[117][1], rx: W * 0.12, ry: W * 0.07, color: 'rgba(255,240,230,A)', a: 0.5 },
      { x: L[346][0], y: L[346][1], rx: W * 0.12, ry: W * 0.07, color: 'rgba(255,240,230,A)', a: 0.5 },
      { x: L[175][0], y: L[175][1] - W * 0.03, rx: W * 0.08, ry: W * 0.04, color: 'rgba(255,246,236,A)', a: 0.4 },
    ],
    F,
  );
  throughMask(ctx, light, mask, glow * 0.55, 'soft-light');
  throughMask(ctx, filtered(base, 'brightness(1.08) saturate(1.04)'), mask, hyd * 0.35);

  // jaw and cheekbones: a little shadow under them as the face slims
  if (fit > 0.02) {
    const sh = canvas();
    const s = sh.getContext('2d');
    s.filter = `blur(${(W * 0.035).toFixed(1)}px)`;
    s.strokeStyle = 'rgba(60,30,20,1)';
    s.lineCap = 'round';
    s.lineWidth = W * 0.07;
    s.beginPath();
    const jaw = [361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132];
    jaw.forEach((i, k) => {
      const p = [L[i][0] + (L[1][0] - L[i][0]) * 0.06, L[i][1] + (L[1][1] - L[i][1]) * 0.06];
      if (k) s.lineTo(p[0], p[1]);
      else s.moveTo(p[0], p[1]);
    });
    s.stroke();
    s.lineWidth = W * 0.05;
    for (const [a, b] of [[93, 61], [323, 291]]) {
      const p0 = mid(a, b, 0.12);
      const p1 = mid(a, b, 0.55);
      s.beginPath();
      s.moveTo(p0[0], p0[1] + W * 0.05);
      s.lineTo(p1[0], p1[1] + W * 0.02);
      s.stroke();
    }
    const full = canvas();
    const fctx = full.getContext('2d');
    fctx.fillStyle = '#fff';
    fctx.beginPath();
    polygon(fctx, SHAPE_IDX.oval.map((i) => L[i]));
    fctx.fill();
    throughMask(ctx, sh, full, fit * 0.2, 'multiply');
    throughMask(
      ctx,
      softSpots(
        [
          { x: L[116][0], y: L[116][1] - W * 0.01, rx: W * 0.09, ry: W * 0.04, color: 'rgba(255,255,255,A)', a: 0.6 },
          { x: L[345][0], y: L[345][1] - W * 0.01, rx: W * 0.09, ry: W * 0.04, color: 'rgba(255,255,255,A)', a: 0.6 },
        ],
        F,
      ),
      mask,
      fit * 0.35,
      'soft-light',
    );
  }

  // under the eyes: brighter with good sleep, darker when it's short
  const under = [145, 374].map((i, k) => {
    const corner = k ? [L[263], L[362]] : [L[33], L[133]];
    const ew = Math.hypot(corner[0][0] - corner[1][0], corner[0][1] - corner[1][1]);
    return { x: L[i][0], y: L[i][1] + ew * 0.32, rx: ew * 0.62, ry: ew * 0.26 };
  });
  const underMask = softSpots(under.map((u) => ({ ...u, color: 'rgba(255,255,255,A)', a: 1 })), F);
  if (rest > 0.5) {
    throughMask(ctx, filtered(base, `brightness(1.14) saturate(0.92) blur(${(W * 0.008).toFixed(1)}px)`), underMask, (rest - 0.5) * 1.3);
  } else {
    throughMask(ctx, softSpots(under.map((u) => ({ ...u, color: 'rgba(80,45,60,A)', a: 1 })), F), underMask, (0.5 - rest) * 0.7, 'multiply');
  }
  // the whites of the eyes look clearer when rested
  if (rest > 0.5) {
    const eyes = canvas();
    const e = eyes.getContext('2d');
    e.fillStyle = '#fff';
    for (const key of ['eye', 'eyeL']) {
      e.beginPath();
      polygon(e, SHAPE_IDX[key].map((i) => L[i]));
      e.fill();
    }
    throughMask(ctx, filtered(base, 'brightness(1.1) contrast(1.05)'), eyes, (rest - 0.5) * 1.2);
  }

  // lips: fresher colour with water
  const lips = canvas();
  const lc = lips.getContext('2d');
  lc.filter = 'blur(1.5px)';
  lc.fillStyle = '#fff';
  lc.beginPath();
  polygon(lc, SHAPE_IDX.lips.map((i) => L[i]));
  lc.fill();
  throughMask(ctx, filtered(base, 'saturate(1.35) brightness(1.03)'), lips, hyd * 0.6);
}

/* ---------- rendering ---------- */

const images = new Map();
function imageFor(photo) {
  if (!images.has(photo.img)) {
    const img = new Image();
    img.src = photo.img;
    images.set(photo.img, img.decode().then(() => img));
  }
  return images.get(photo.img);
}

const meshes = new WeakMap();
function meshFor(photo) {
  if (!meshes.has(photo)) {
    const pts = controlPoints(photo.lm);
    meshes.set(photo, { pts, tris: delaunay(pts), F: faceFrame(photo.lm) });
  }
  return meshes.get(photo);
}

const cache = new Map();
const q = (v) => Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 40) / 40;

/** The photo with habits applied, as a JPEG data URL. cond: { fitness, skin, rest, hydration }, 0 to 1 (rest 0.5 = as taken). */
export async function renderPhoto(photo, cond = {}) {
  const c = { fitness: q(cond.fitness), skin: q(cond.skin), rest: q(cond.rest ?? 0.5), hydration: q(cond.hydration) };
  const key = `${photo.img.length}:${photo.img.slice(-24)}:${c.fitness}:${c.skin}:${c.rest}:${c.hydration}`;
  if (cache.has(key)) return cache.get(key);
  const job = (async () => {
    const img = await imageFor(photo);
    const { pts, tris, F } = meshFor(photo);
    const dst = warpPoints(pts, F, c.fitness);
    const base = canvas();
    const ctx = base.getContext('2d');
    ctx.drawImage(img, 0, 0, PHOTO_W, PHOTO_H);
    for (const [a, b, d] of tris) {
      const moved = [a, b, d].some((k) => Math.abs(dst[k][0] - pts[k][0]) + Math.abs(dst[k][1] - pts[k][1]) > 0.05);
      if (moved) drawTriangle(ctx, img, pts[a], pts[b], pts[d], dst[a], dst[b], dst[d]);
    }
    const L = dst.slice(0, 468);
    const out = canvas();
    const o = out.getContext('2d');
    o.drawImage(base, 0, 0);
    effects(o, base, L, F, c);
    return out.toDataURL('image/jpeg', 0.9);
  })();
  cache.set(key, job);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  job.catch(() => cache.delete(key));
  return job;
}
