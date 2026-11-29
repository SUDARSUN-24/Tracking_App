// Draws the hero as a shaded SVG portrait, built from the face measurements of a camera scan (or a face-shape preset).
// Habits change the portrait the way they change a real face, over weeks:
//   fitness:   a leaner lower face, a sharper jaw angle, hollows under the cheekbones, a stronger neck and shoulders
//   skin:      an even, brighter tone with a healthy glow instead of dull skin and spots
//   rest:      no dark circles or puffy lids, clear and open eyes
//   hydration: fuller, rosier lips and fresher skin
// Every value that reaches the markup is a checked colour, a number computed here, or escaped text.
import { HAIR_STYLES, FACIAL_HAIR, faceParams } from './logic.js';

const HEX = /^#[0-9a-f]{6}$/i;
const color = (v, fallback) => (HEX.test(v) ? v : fallback);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const f = (n) => Math.round(n * 10) / 10;
const o = (n) => Math.max(0, Math.min(1, n)).toFixed(3);
const clamp01 = (v) => Math.min(1, Math.max(0, Number.isFinite(Number(v)) ? Number(v) : 0));

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function toHex(c) {
  return `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}
/** Mixes two hex colours: t = 0 gives a, t = 1 gives b. */
export function mix(a, b, t) {
  const A = rgb(a);
  const B = rgb(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}
/** Lighten (amt > 0) or darken (amt < 0) a hex colour. */
export function shade(hex, amt) {
  return amt < 0 ? mix(hex, '#000000', -amt) : mix(hex, '#ffffff', amt);
}
function grey(hex) {
  const [r, g, b] = rgb(hex);
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return toHex([l, l, l]);
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CX = 100;
const EY = 98; // eye line
const W = 88; // face width at the cheekbones

/** A smooth path through points (Catmull-Rom as cubic Béziers). A third value per point sets the tension: 1 smooth, 0 a corner. */
function smooth(pts, closed = true) {
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const t1 = (p1[2] ?? 1) / 6;
    const t2 = (p2[2] ?? 1) / 6;
    d += `C${f(p1[0] + (p2[0] - p0[0]) * t1)} ${f(p1[1] + (p2[1] - p0[1]) * t1)} ${f(p2[0] - (p3[0] - p1[0]) * t2)} ${f(p2[1] - (p3[1] - p1[1]) * t2)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}
const mirror = (pts) => pts.map(([x, y, t]) => [2 * CX - x, y, t]);

export const BACKDROPS = {
  night: ['#3d43a8', '#121438'],
  forest: ['#3f9b62', '#0f2e1f'],
  dusk: ['#ff9466', '#5b2163'],
  ocean: ['#35c6e0', '#0c3566'],
  ember: ['#ffb44a', '#7a1d22'],
  cosmos: ['#7a4bff', '#0a0620'],
};

const STARS = [
  [34, 62, 1.6], [58, 34, 1.2], [150, 40, 1.4], [170, 80, 1.1], [26, 110, 1], [176, 128, 1.5],
  [44, 150, 1.1], [132, 26, 1], [80, 22, 1.3], [160, 160, 1], [20, 84, 1.2], [118, 46, 0.9],
];

function backdropArt(kind, b1) {
  const stars = (n, op) => STARS.slice(0, n).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${op}"/>`).join('');
  switch (kind) {
    case 'forest':
      return `<circle cx="150" cy="54" r="14" fill="#fff3c4" opacity=".55"/>
        <path d="M-4 180 L22 112 L48 180 Z M24 196 L46 132 L68 196 Z M134 196 L156 128 L178 196 Z M156 180 L182 108 L208 180 Z" fill="#0b2616" opacity=".75"/>`;
    case 'dusk':
      return `<circle cx="100" cy="150" r="62" fill="#ffd27a" opacity=".32"/><circle cx="100" cy="150" r="40" fill="#ffe2a0" opacity=".3"/>
        <path d="M0 176 Q50 160 100 172 T200 166 V220 H0 Z" fill="#3b1446" opacity=".55"/>`;
    case 'ocean':
      return `${stars(4, 0.5)}<path d="M0 168 Q25 158 50 168 T100 168 T150 168 T200 168 V220 H0 Z" fill="#0a2a52" opacity=".55"/>
        <path d="M0 184 Q25 174 50 184 T100 184 T150 184 T200 184 V220 H0 Z" fill="#071d3b" opacity=".6"/>`;
    case 'ember':
      return `<g class="av-sparks" fill="#ffd27a">${[[40, 150], [62, 120], [150, 140], [164, 104], [128, 70], [70, 70]]
        .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.4 + (i % 3) * 0.6}" opacity=".8" style="--d:${i * 0.4}s"/>`)
        .join('')}</g>`;
    case 'cosmos':
      return `${stars(12, 0.85)}<g opacity=".8"><circle cx="156" cy="56" r="13" fill="#ffb3e1"/>
        <ellipse cx="156" cy="56" rx="24" ry="6" fill="none" stroke="#ffe6f6" stroke-width="2" transform="rotate(-20 156 56)"/></g>`;
    default:
      return `${stars(8, 0.7)}<circle cx="166" cy="50" r="10" fill="#fff6d5" opacity=".9"/><circle cx="171" cy="46" r="9" fill="${b1}"/>`;
  }
}

function pet(kind, id) {
  switch (kind) {
    case 'slime':
      return `<g transform="translate(170 188)"><g class="av-pet">
        <ellipse cx="0" cy="20" rx="18" ry="3.5" fill="#000" opacity=".25"/>
        <path d="M-20 18 C-22 0 -10 -16 0 -16 C10 -16 22 0 20 18 Z" fill="#6ee07a"/>
        <ellipse cx="-7" cy="-6" rx="5" ry="3" fill="#fff" opacity=".55"/>
        <circle cx="-6" cy="4" r="2.6" fill="#173b1f"/><circle cx="6" cy="4" r="2.6" fill="#173b1f"/>
        <path d="M-4 10 Q0 13 4 10" stroke="#173b1f" stroke-width="2" fill="none" stroke-linecap="round"/></g></g>`;
    case 'cat':
      return `<g transform="translate(170 186)"><g class="av-pet">
        <ellipse cx="0" cy="22" rx="18" ry="3.5" fill="#000" opacity=".25"/>
        <path d="M14 14 Q30 6 24 -8" stroke="#e08a3c" stroke-width="5" fill="none" stroke-linecap="round"/>
        <ellipse cx="0" cy="12" rx="15" ry="11" fill="#f2a65a"/>
        <path d="M-13 -6 L-12 -20 L-3 -12 Z M13 -6 L12 -20 L3 -12 Z" fill="#f2a65a"/>
        <circle cx="0" cy="-3" r="13" fill="#f2a65a"/>
        <circle cx="-5" cy="-4" r="2.2" fill="#2b1a0e"/><circle cx="5" cy="-4" r="2.2" fill="#2b1a0e"/>
        <path d="M-2 1 L2 1 L0 3 Z" fill="#c45a6a"/><path d="M-9 1 L-16 0 M-9 3 L-16 4 M9 1 L16 0 M9 3 L16 4" stroke="#fff3e3" stroke-width="1"/></g></g>`;
    case 'wisp':
      return `<g transform="translate(170 172)"><g class="av-pet av-pet--wisp">
        <defs><radialGradient id="${id}wisp"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#9ff3ff"/><stop offset="1" stop-color="#5b8cff" stop-opacity="0"/></radialGradient></defs>
        <circle r="24" fill="url(#${id}wisp)" opacity=".7"/><circle r="9" fill="#eafcff"/>
        <circle cx="-3" cy="-1" r="1.6" fill="#264a7a"/><circle cx="3" cy="-1" r="1.6" fill="#264a7a"/>
        <path d="M-14 -16 l1.5 3 3 1.5 -3 1.5 -1.5 3 -1.5 -3 -3 -1.5 3 -1.5z M16 12 l1 2 2 1 -2 1 -1 2 -1 -2 -2 -1 2 -1z" fill="#fff"/></g></g>`;
    default:
      return '';
  }
}

const EMBLEM = {
  scholar: '<path d="M-8 -6 H-1 V7 H-8 Z M1 -6 H8 V7 H1 Z"/>',
  warrior: '<path d="M0 -10 L3 2 L0 5 L-3 2 Z M-7 3 H7 V6 H-7 Z M-1.5 6 H1.5 V11 H-1.5 Z"/>',
  monk: '<circle r="8" fill="none" stroke="#ffd76a" stroke-width="2.4"/><circle r="3"/>',
  sage: '<path d="M0 -9 L2.6 -2.6 L9 0 L2.6 2.6 L0 9 L-2.6 2.6 L-9 0 L-2.6 -2.6 Z"/>',
  ranger: '<path d="M-7 7 C-7 -4 0 -9 8 -9 C8 0 3 7 -7 7 Z M-7 7 L2 -2" stroke="#ffd76a" stroke-width="1.5"/>',
};

/* ---------- geometry ---------- */

function geometry(fp, c) {
  const L = W * fp.length; // upper forehead to chin
  const fit = c.fitness;
  const fat = 1 - fit;
  const g = { L, fit, fat };
  g.y10 = EY - 0.32 * L;
  g.skullTop = g.y10 - 0.3 * L;
  g.hairline = g.y10 - 0.05 * L;
  g.templeY = EY - 0.17 * L;
  g.cheekY = EY + 0.11 * L;
  g.noseY = EY + 0.266 * L;
  g.mouthY = EY + 0.39 * L;
  g.jawY = EY + 0.47 * L + fat * 0.02 * L;
  g.chinY = EY + 0.68 * L + fat * 0.012 * L;
  g.cheekHalf = W / 2 + fat * 0.012 * W;
  g.jawHalf = (fp.jaw * W) / 2 + fat * 0.045 * W;
  g.chinHalf = (fp.chin * W) / 2 + fat * 0.03 * W;
  g.lowHalf = (g.cheekHalf + g.jawHalf) / 2 + fat * 0.035 * W - fit * 0.02 * W;
  const side = [
    [CX + 0.4 * W, g.skullTop + 0.06 * L],
    [CX + 0.49 * W, g.templeY - 0.05 * L],
    [CX + g.cheekHalf, g.cheekY],
    [CX + g.lowHalf, EY + 0.32 * L],
    [CX + g.jawHalf, g.jawY, 1 - fit * 0.7],
    [CX + g.chinHalf, g.chinY - 0.06 * L, 1 - fit * 0.4],
    [CX + g.chinHalf * 0.42, g.chinY - 0.004 * L],
  ];
  g.head = smooth([[CX, g.skullTop], ...side, [CX, g.chinY], ...mirror(side).reverse()]);
  const low = side.slice(3);
  g.jawLine = smooth([...low, [CX, g.chinY], ...mirror(low).reverse()], false);
  g.eyeW = fp.eyeSize * W;
  g.eyeH = g.eyeW * fp.eyeOpen;
  g.eyeDX = (fp.eyeGap * W) / 2 + g.eyeW / 2;
  g.noseW = fp.nose * W;
  g.mouthW = fp.mouth * W;
  g.lipH = fp.lips * W;
  g.browGap = fp.brow * W;
  g.tilt = fp.tilt;
  g.eyeCY = EY;
  if (fp.mesh) meshGeometry(g, fp.mesh, c);
  g.neckHalf = 0.28 * W + fit * 0.035 * W;
  g.shoulderY = g.chinY + 0.15 * g.L;
  g.shoulderHalf = 0.96 * W + fit * 0.12 * W;
  return g;
}

/**
 * A scanned face: the real outline of the head, eyes, brows, lips and nose (in face widths, origin between the eyes).
 * Habits still reshape the lower face on top of it: body fat widens and softens it, fitness slims and defines it.
 */
function meshGeometry(g, m, c) {
  const fit = c.fitness;
  // the scan itself is the starting point (fitness about 0.3): fitter slims and sharpens the jaw, less fit softens it
  const soft = 0.3 - fit;
  const oval = m.oval.map(([x, y]) => {
    const wt = Math.min(1, Math.max(0, (y - 0.12) / 0.4));
    return [CX + x * (1 + wt * soft * 0.09) * W, EY + (y + wt * wt * Math.max(0, soft) * 0.04) * W];
  });
  g.mesh = m;
  g.y10 = oval[0][1];
  g.chinY = oval[18][1];
  g.L = g.chinY - g.y10;
  const L = g.L;
  g.skullTop = g.y10 - 0.3 * L;
  g.hairline = g.y10 - 0.05 * L;
  g.templeY = EY - 0.17 * L;
  g.cheekY = EY + 0.11 * L;
  g.cheekHalf = oval[8][0] - CX;
  g.jawY = oval[12][1];
  g.jawHalf = oval[12][0] - CX;
  g.chinHalf = oval[16][0] - CX;
  g.lowHalf = oval[10][0] - CX;
  // the jaw corner (397) and chin corners (400, 378) sharpen as fitness builds
  const tension = (i) => (i === 12 ? 1.15 - fit * 0.8 : i === 15 || i === 16 ? 1.1 - fit * 0.5 : 1);
  const side = [[CX + (oval[5][0] - CX) * 0.9, g.skullTop + 0.06 * L], ...oval.slice(5, 18).map((p, j) => [p[0], p[1], tension(j + 5)])];
  g.head = smooth([[CX, g.skullTop], ...side, [CX, g.chinY], ...mirror(side).reverse()]);
  const low = side.slice(6);
  g.jawLine = smooth([...low, [CX, g.chinY], ...mirror(low).reverse()], false);
  const e = m.eye;
  g.eyeW = Math.abs(e[0][0] - e[8][0]) * W;
  g.eyeDX = (-(e[0][0] + e[8][0]) / 2) * W;
  g.eyeH = (e[12][1] - e[4][1]) * W;
  g.eyeCY = EY + ((e[0][1] + e[8][1]) / 2) * W;
  g.tilt = (e[8][1] - e[0][1]) / Math.abs(e[0][0] - e[8][0]);
  g.noseW = 2 * Math.abs(m.nose[11][0]) * W;
  g.noseY = EY + m.nose[7][1] * W;
  g.mouthY = EY + m.line[5][1] * W;
  g.mouthW = Math.abs(m.lips[10][0] - m.lips[0][0]) * W;
  g.lipH = (m.lips[15][1] - m.lips[5][1]) * W;
  g.browGap = (e[4][1] - m.brow[2][1]) * W - g.eyeH * 0.5;
}

/** A scanned point for one side of the face: s = -1 is the left of the picture, +1 the right (mirrored). */
const meshPt = (p, s) => [CX - s * p[0] * W, EY + p[1] * W];

/* ---------- palette ---------- */

function palette(hero, c) {
  const skin = color(hero.skin, '#e9b994');
  const hair = color(hero.hairColor, '#2b2236');
  const eyeC = color(hero.eyeColor, '#5b3a24');
  const dull = (1 - c.skin) * 0.2 + (1 - c.hydration) * 0.08;
  const base = mix(mix(skin, grey(skin), dull), '#ffe6d2', (c.skin * 0.6 + c.hydration * 0.4) * 0.07);
  const warm = '#3a1a12';
  const tired = 1 - c.rest;
  const lipBase = mix(base, '#b4434f', 0.38);
  const lip = mix(lipBase, mix(base, '#b99a92', 0.4), (1 - c.hydration) * 0.6);
  return {
    base,
    light: mix(base, '#fff3e8', 0.24),
    shadow: mix(base, warm, 0.3),
    deep: mix(base, warm, 0.55),
    blush: mix(base, '#e0525e', 0.32),
    circle: mix(base, '#34203a', 0.5),
    lid: mix(base, warm, 0.12),
    sclera: mix('#f7f2ec', '#efd2c9', tired * 0.45),
    lipU: shade(lip, -0.14),
    lipL: lip,
    lipLine: mix(lip, '#260b0e', 0.62),
    hair,
    hairLight: shade(hair, 0.24),
    hairDark: shade(hair, -0.4),
    brow: mix(hair, '#140b08', 0.3),
    lash: mix(hair, '#0e0806', 0.7),
    eye: eyeC,
    tired,
    glow: c.skin * 0.6 + c.hydration * 0.4,
    gloss: c.hydration,
  };
}

/* ---------- face parts ---------- */

function eyePath(cx, s, g) {
  const w = g.eyeW;
  const h = g.eyeH;
  const ix = cx - (s * w) / 2;
  const iy = EY + 0.08 * h;
  const ox = cx + (s * w) / 2;
  const oy = EY - g.tilt * w;
  const up = `C${f(ix + s * w * 0.14)} ${f(EY - h * 0.62)} ${f(ox - s * w * 0.3)} ${f(EY - h * 0.8)} ${f(ox)} ${f(oy)}`;
  const lo = `C${f(ox - s * w * 0.18)} ${f(EY + h * 0.5)} ${f(ix + s * w * 0.28)} ${f(EY + h * 0.56)} ${f(ix)} ${f(iy)}`;
  return { d: `M${f(ix)} ${f(iy)}${up}${lo}Z`, upper: `M${f(ix)} ${f(iy)}${up}`, lower: `M${f(ox)} ${f(oy)}${lo}`, ix, iy, ox, oy };
}

/** Everything about one eye's shape: from the scan when there is one, otherwise from the face-shape settings. */
function eyeGeom(s, g) {
  const w = g.eyeW;
  const h = g.eyeH;
  if (g.mesh) {
    const pts = g.mesh.eye.map((p) => meshPt(p, s));
    const outer = pts[0];
    const inner = pts[8];
    const corner = (p, i) => (i === 0 ? [...p, 0.55] : i === 8 ? [...p, 0.4] : p);
    const upperPts = pts.slice(0, 9).reverse(); // inner corner -> outer corner along the upper lid
    const cx = (outer[0] + inner[0]) / 2;
    const cy = (outer[1] + inner[1]) / 2;
    return {
      d: smooth(pts.map(corner)),
      upper: smooth(upperPts, false),
      lower: smooth([outer, ...pts.slice(9).reverse(), inner], false),
      ix: inner[0], iy: inner[1], ox: outer[0], oy: outer[1], cx, cy, w, h,
      top: Math.min(...upperPts.map((p) => p[1])),
      r: w * g.mesh.iris.r * 1.06,
      icy: cy + g.mesh.iris.dy * w,
      lidAt: (t) => {
        const u = t * 8;
        const i = Math.min(7, Math.floor(u));
        const a = upperPts[i];
        const b = upperPts[i + 1];
        return [a[0] + (b[0] - a[0]) * (u - i), a[1] + (b[1] - a[1]) * (u - i)];
      },
    };
  }
  const cx = CX + s * g.eyeDX;
  const e = eyePath(cx, s, g);
  return {
    ...e, cx, cy: EY, w, h,
    top: EY - h * 0.62,
    r: w * 0.215,
    icy: EY + h * 0.04,
    lidAt: (t) => [e.ix + (e.ox - e.ix) * t, EY - h * (0.5 - Math.abs(t - 0.45) * 0.55) - g.tilt * w * t],
  };
}

function eye(id, k, s, g, P) {
  const e = eyeGeom(s, g);
  const { cx, w, h, r, icy } = e;
  const clip = `${id}eye${k}`;
  const topY = e.top;
  const droop = 0.06 + P.tired * 0.24;
  const lashes = [0.5, 0.64, 0.78, 0.9]
    .map((t) => {
      const [x, y] = e.lidAt(t);
      return `M${f(x)} ${f(y + 0.3)} q${f(s * 0.9)} -1 ${f(s * 1.6)} ${f(-1.4 - t * 0.6)}`;
    })
    .join(' ');
  const veins =
    P.tired > 0.3
      ? `<path d="M${f(e.ix + s * w * 0.06)} ${f(e.cy + 0.4)} l${f(s * w * 0.14)} -0.7 l${f(s)} 0.5 M${f(e.ox - s * w * 0.05)} ${f(e.cy)} l${f(-s * w * 0.12)} 0.6" stroke="#c9414a" stroke-width=".3" fill="none" opacity="${o((P.tired - 0.3) * 0.9)}"/>`
      : '';
  return `<g class="av-eye av-eye--${k}">
    <clipPath id="${clip}"><path d="${e.d}"/></clipPath>
    <path d="${e.d}" fill="${P.sclera}"/>
    <g clip-path="url(#${clip})">
      <path d="${e.d}" fill="url(#${id}scl)"/>${veins}
      <g class="av-iris">
        <circle cx="${f(cx)}" cy="${f(icy)}" r="${f(r)}" fill="url(#${id}iris)"/>
        <circle cx="${f(cx)}" cy="${f(icy)}" r="${f(r * 0.94)}" fill="none" stroke="${shade(P.eye, -0.55)}" stroke-width=".6" opacity=".8"/>
        <circle cx="${f(cx)}" cy="${f(icy)}" r="${f(r * 0.42)}" fill="#090504"/>
        <circle cx="${f(cx - r * 0.38)}" cy="${f(icy - r * 0.38)}" r="${f(r * 0.27)}" fill="#fff" opacity="${o(0.7 + (1 - P.tired) * 0.25)}"/>
        <circle cx="${f(cx + r * 0.34)}" cy="${f(icy + r * 0.3)}" r="${f(r * 0.1)}" fill="#fff" opacity=".45"/>
      </g>
      <rect x="${f(cx - w)}" y="${f(topY - 1)}" width="${f(w * 2)}" height="${f(h * 0.62)}" fill="url(#${id}lidsh)"/>
      <path class="av-lid av-lid--${k}" d="${e.d}" fill="${P.lid}" style="transform-origin:${f(cx)}px ${f(topY)}px;--droop:${droop.toFixed(3)}"/>
    </g>
    <path d="${e.upper}" fill="none" stroke="${P.lash}" stroke-width="1.15" stroke-linecap="round"/>
    <path d="M${f(e.ox - s * w * 0.32)} ${f(e.oy - h * 0.45)} Q${f(e.ox - s * w * 0.06)} ${f(e.oy - h * 0.22)} ${f(e.ox + s * w * 0.07)} ${f(e.oy - h * 0.16)}" fill="none" stroke="${P.lash}" stroke-width="1.5" stroke-linecap="round"/>
    <path d="${lashes}" fill="none" stroke="${P.lash}" stroke-width=".55" stroke-linecap="round" opacity=".85"/>
    <path d="M${f(e.ix + s * w * 0.12)} ${f(topY - h * 0.22)} Q${f(cx)} ${f(topY - h * 0.78)} ${f(e.ox - s * w * 0.04)} ${f(e.oy - h * 0.62)}" fill="none" stroke="${P.shadow}" stroke-width=".8" opacity=".5"/>
    <path d="${e.lower}" fill="none" stroke="${P.shadow}" stroke-width=".7" opacity=".4"/>
  </g>`;
}

function underEye(s, g, P, id) {
  const e = eyeGeom(s, g);
  const { cx, cy, h } = e;
  const t = P.tired;
  return `<path d="M${f(e.ix)} ${f(e.iy + 1.2)} Q${f(cx)} ${f(cy + h * 1.55)} ${f(e.ox)} ${f(e.oy + h * 0.55)}" stroke="${P.circle}" stroke-width="${f(2.6 + t * 1.6)}" fill="none" stroke-linecap="round" opacity="${o(t * 0.65)}" filter="url(#${id}b2)"/>
    <path d="M${f(e.ix + s * g.eyeW * 0.12)} ${f(cy + h * 1.05)} Q${f(cx)} ${f(cy + h * 1.55)} ${f(e.ox - s * g.eyeW * 0.12)} ${f(cy + h * 0.85)}" stroke="${P.deep}" stroke-width=".7" fill="none" opacity="${o(t * 0.5)}"/>`;
}

function meshBrow(s, g, P) {
  const pts = g.mesh.brow.map((p) => meshPt(p, s));
  // upper edge outer->inner (0-4), lower edge inner->outer (5-9); thin it a little towards its middle line
  const mid = (i) => [(pts[i][0] + pts[9 - i][0]) / 2, (pts[i][1] + pts[9 - i][1]) / 2];
  const thin = pts.map((p, i) => {
    const m = mid(i < 5 ? i : 9 - i);
    const k = i === 0 || i === 9 ? 0.4 : 0.6;
    return [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k, i === 0 || i === 9 ? 0.25 : i === 4 || i === 5 ? 0.5 : 1];
  });
  const line = [0, 1, 2, 3, 4].map(mid);
  const strands = Array.from({ length: 9 }, (_, i) => {
    const u = (1 - i / 8) * 4;
    const j = Math.min(3, Math.floor(u));
    const a = line[j];
    const b = line[j + 1];
    const x = a[0] + (b[0] - a[0]) * (u - j);
    const y = a[1] + (b[1] - a[1]) * (u - j);
    const t = i / 8;
    return `M${f(x)} ${f(y + 1)} l${f(s * (1.6 + t))} ${f(-1.5 + t * 1.2)}`;
  }).join(' ');
  return `<g class="av-brow"><path d="${smooth(thin)}" fill="${P.brow}" opacity=".92"/><path d="${strands}" stroke="${shade(P.brow, 0.25)}" stroke-width=".4" opacity=".45" fill="none"/></g>`;
}

function brow(s, g, P) {
  if (g.mesh) return meshBrow(s, g, P);
  const cx = CX + s * g.eyeDX;
  const w = g.eyeW;
  const base = EY - g.eyeH * 0.55 - g.browGap;
  const ix = cx - s * w * 0.66;
  const px = cx + s * w * 0.2;
  const tx = cx + s * w * 0.8;
  const iy = base + 1.4;
  const py = base - 2.4;
  const ty = base + 1.8 - g.tilt * w * 0.5;
  const d = smooth([
    [ix, iy - 1.9, 0.4],
    [(ix + px) / 2, (iy + py) / 2 - 1.7],
    [px, py - 1.3],
    [tx, ty - 0.3, 0.2],
    [px, py + 1.3],
    [(ix + px) / 2, (iy + py) / 2 + 1.4],
    [ix, iy + 1.5, 0.4],
  ]);
  const strands = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const x = ix + (tx - ix) * t;
    const y = t < 0.55 ? iy + (py - iy) * (t / 0.55) : py + (ty - py) * ((t - 0.55) / 0.45);
    return `M${f(x)} ${f(y + 1.2 - t)} l${f(s * (1.6 + t))} ${f(-1.6 + t * 1.2)}`;
  }).join(' ');
  return `<g class="av-brow"><path d="${d}" fill="${P.brow}" opacity=".92"/><path d="${strands}" stroke="${shade(P.brow, 0.25)}" stroke-width=".4" opacity=".45" fill="none"/></g>`;
}

function nose(g, P, id) {
  const nw = g.noseW;
  const y = g.noseY;
  const L = g.L;
  const wing = (s) =>
    `M${f(CX + s * nw * 0.32)} ${f(y - 0.08 * L)} C${f(CX + s * nw * 0.56)} ${f(y - 0.065 * L)} ${f(CX + s * nw * 0.56)} ${f(y - 0.004 * L)} ${f(CX + s * nw * 0.3)} ${f(y + 0.002 * L)}`;
  const nostril = (s) => {
    const x = CX + s * nw * 0.18;
    const ny = y - 0.01 * L;
    return `<ellipse cx="${f(x)}" cy="${f(ny)}" rx="${f(nw * 0.11)}" ry="${f(nw * 0.05)}" transform="rotate(${s * 14} ${f(x)} ${f(ny)})" fill="${mix(P.base, '#200c0a', 0.72)}" opacity=".78"/>`;
  };
  return `<g class="av-nose">
    <path d="M${f(CX - g.eyeDX * 0.42)} ${f(EY - g.eyeH * 0.3)} Q${f(CX - nw * 0.3)} ${f(EY + 0.12 * L)} ${f(CX - nw * 0.38)} ${f(y - 0.07 * L)}" stroke="${P.shadow}" stroke-width="2.2" fill="none" opacity=".2" filter="url(#${id}b1)"/>
    <path d="M${f(CX + g.eyeDX * 0.42)} ${f(EY - g.eyeH * 0.3)} Q${f(CX + nw * 0.3)} ${f(EY + 0.12 * L)} ${f(CX + nw * 0.38)} ${f(y - 0.07 * L)}" stroke="${P.deep}" stroke-width="2.6" fill="none" opacity=".32" filter="url(#${id}b1)"/>
    <path d="M${f(CX - 0.6)} ${f(EY - 0.02 * L)} L${f(CX - 0.6)} ${f(y - 0.08 * L)}" stroke="${P.light}" stroke-width="2" opacity="${o(0.16 + P.glow * 0.3)}" filter="url(#${id}b1)"/>
    <ellipse cx="${f(CX)}" cy="${f(y + 0.016 * L)}" rx="${f(nw * 0.36)}" ry="1.8" fill="${P.deep}" opacity=".3" filter="url(#${id}b1)"/>
    <path d="${wing(-1)} ${wing(1)}" stroke="${P.deep}" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".42"/>
    ${nostril(-1)}${nostril(1)}
    <circle cx="${f(CX - 0.8)}" cy="${f(y - 0.055 * L)}" r="${f(nw * 0.13)}" fill="${P.light}" opacity="${o(0.28 + P.glow * 0.22)}" filter="url(#${id}b1)"/>
  </g>`;
}

function mouth(g, P, id) {
  const mw = g.mouthW;
  const lh = g.lipH;
  const y = g.mouthY;
  const Lx = (dx) => CX - dx;
  const Rx = (dx) => CX + dx;
  const midLine = `Q${f(Rx(mw * 0.22))} ${f(y + lh * 0.07)} ${f(CX)} ${f(y + lh * 0.03)} Q${f(Lx(mw * 0.22))} ${f(y + lh * 0.07)} ${f(Lx(mw / 2))} ${f(y)}`;
  const upper = `M${f(Lx(mw / 2))} ${f(y)} C${f(Lx(mw * 0.3))} ${f(y - lh * 0.2)} ${f(Lx(mw * 0.2))} ${f(y - lh * 0.47)} ${f(Lx(mw * 0.1))} ${f(y - lh * 0.46)} Q${f(Lx(mw * 0.04))} ${f(y - lh * 0.46)} ${f(CX)} ${f(y - lh * 0.34)} Q${f(Rx(mw * 0.04))} ${f(y - lh * 0.46)} ${f(Rx(mw * 0.1))} ${f(y - lh * 0.46)} C${f(Rx(mw * 0.2))} ${f(y - lh * 0.47)} ${f(Rx(mw * 0.3))} ${f(y - lh * 0.2)} ${f(Rx(mw / 2))} ${f(y)} ${midLine}Z`;
  const lower = `M${f(Lx(mw / 2))} ${f(y)} Q${f(Lx(mw * 0.22))} ${f(y + lh * 0.07)} ${f(CX)} ${f(y + lh * 0.03)} Q${f(Rx(mw * 0.22))} ${f(y + lh * 0.07)} ${f(Rx(mw / 2))} ${f(y)} C${f(Rx(mw * 0.34))} ${f(y + lh * 0.46)} ${f(Rx(mw * 0.15))} ${f(y + lh * 0.62)} ${f(CX)} ${f(y + lh * 0.62)} C${f(Lx(mw * 0.15))} ${f(y + lh * 0.62)} ${f(Lx(mw * 0.34))} ${f(y + lh * 0.46)} ${f(Lx(mw / 2))} ${f(y)}Z`;
  let line = `M${f(Rx(mw / 2))} ${f(y)} ${midLine}`;
  let lipsUpper = upper;
  let lipsLower = lower;
  if (g.mesh) {
    // the real lip outline: outer edge plus the closed-mouth line between the lips
    const out = g.mesh.lips.map((p) => meshPt(p, -1));
    const seam = g.mesh.line.map((p) => meshPt(p, -1));
    const c = (p, i) => (i === 0 || i === 10 ? [...p, 0.3] : i === 5 ? [...p, 0.55] : p);
    lipsUpper = smooth([...out.slice(0, 11).map(c), ...seam.slice().reverse()]);
    lipsLower = smooth([[...out[10], 0.3], ...out.slice(11), [...out[0], 0.3], ...seam]);
    line = smooth(seam, false);
  }
  const cracks = [-0.2, -0.07, 0.06, 0.18].map((t) => `M${f(CX + mw * t)} ${f(y + lh * 0.2)} l0.3 ${f(lh * 0.24)}`).join(' ');

  // smile: the corners lift and widen, the teeth show, the cheeks rise
  const cw = mw / 2 + 2.6;
  const cy = y - 3.2;
  const sUpper = `M${f(Lx(cw))} ${f(cy)} C${f(Lx(mw * 0.32))} ${f(y - lh * 0.32)} ${f(Lx(mw * 0.2))} ${f(y - lh * 0.52)} ${f(Lx(mw * 0.1))} ${f(y - lh * 0.5)} Q${f(CX)} ${f(y - lh * 0.48)} ${f(CX)} ${f(y - lh * 0.38)} Q${f(CX)} ${f(y - lh * 0.48)} ${f(Rx(mw * 0.1))} ${f(y - lh * 0.5)} C${f(Rx(mw * 0.2))} ${f(y - lh * 0.52)} ${f(Rx(mw * 0.32))} ${f(y - lh * 0.32)} ${f(Rx(cw))} ${f(cy)} Q${f(Rx(mw * 0.26))} ${f(y - lh * 0.02)} ${f(CX)} ${f(y - lh * 0.06)} Q${f(Lx(mw * 0.26))} ${f(y - lh * 0.02)} ${f(Lx(cw))} ${f(cy)}Z`;
  const gap = `M${f(Lx(cw - 1))} ${f(cy + 0.3)} Q${f(Lx(mw * 0.26))} ${f(y - lh * 0.02)} ${f(CX)} ${f(y - lh * 0.06)} Q${f(Rx(mw * 0.26))} ${f(y - lh * 0.02)} ${f(Rx(cw - 1))} ${f(cy + 0.3)} Q${f(Rx(mw * 0.3))} ${f(y + lh * 0.36)} ${f(CX)} ${f(y + lh * 0.38)} Q${f(Lx(mw * 0.3))} ${f(y + lh * 0.36)} ${f(Lx(cw - 1))} ${f(cy + 0.3)}Z`;
  const teeth = `M${f(Lx(cw - 2.5))} ${f(cy + 0.8)} Q${f(Lx(mw * 0.26))} ${f(y + 0.2)} ${f(CX)} ${f(y - lh * 0.04)} Q${f(Rx(mw * 0.26))} ${f(y + 0.2)} ${f(Rx(cw - 2.5))} ${f(cy + 0.8)} Q${f(Rx(mw * 0.26))} ${f(y + lh * 0.26)} ${f(CX)} ${f(y + lh * 0.26)} Q${f(Lx(mw * 0.26))} ${f(y + lh * 0.26)} ${f(Lx(cw - 2.5))} ${f(cy + 0.8)}Z`;
  const sLower = `M${f(Lx(cw))} ${f(cy)} Q${f(Lx(mw * 0.3))} ${f(y + lh * 0.4)} ${f(CX)} ${f(y + lh * 0.42)} Q${f(Rx(mw * 0.3))} ${f(y + lh * 0.4)} ${f(Rx(cw))} ${f(cy)} C${f(Rx(mw * 0.36))} ${f(y + lh * 0.62)} ${f(Rx(mw * 0.16))} ${f(y + lh * 0.78)} ${f(CX)} ${f(y + lh * 0.78)} C${f(Lx(mw * 0.16))} ${f(y + lh * 0.78)} ${f(Lx(mw * 0.36))} ${f(y + lh * 0.62)} ${f(Lx(cw))} ${f(cy)}Z`;
  const fold = (s) => `M${f(CX + s * g.noseW * 0.5)} ${f(g.noseY - 0.04 * g.L)} Q${f(CX + s * (cw + 5))} ${f(g.noseY + 0.04 * g.L)} ${f(CX + s * (cw + 3))} ${f(y + lh * 0.5)}`;

  return `<g class="av-mouth">
    <ellipse cx="${f(CX)}" cy="${f(y + lh * 0.82)}" rx="${f(mw * 0.24)}" ry="1.8" fill="${P.deep}" opacity=".3" filter="url(#${id}b1)"/>
    <path d="M${f(CX - mw * 0.08)} ${f(g.noseY + 0.02 * g.L)} L${f(CX - mw * 0.1)} ${f(y - lh * 0.46)} M${f(CX + mw * 0.08)} ${f(g.noseY + 0.02 * g.L)} L${f(CX + mw * 0.1)} ${f(y - lh * 0.46)}" stroke="${P.shadow}" stroke-width=".9" opacity=".22" filter="url(#${id}b1)"/>
    <g class="av-mouth-n">
      <path class="av-lip-low" d="${lipsLower}" fill="${P.lipL}"/>
      <g class="av-mouth-o"><ellipse cx="${f(CX)}" cy="${f(y + lh * 0.16)}" rx="${f(mw * 0.3)}" ry="${f(lh * 0.34)}" fill="#3a1216"/><path d="M${f(CX - mw * 0.22)} ${f(y - lh * 0.03)} Q${f(CX)} ${f(y + lh * 0.1)} ${f(CX + mw * 0.22)} ${f(y - lh * 0.03)}" stroke="#f1ebe3" stroke-width="1.6" fill="none"/></g>
      <path d="${lipsUpper}" fill="${P.lipU}"/>
      <path d="${line}" stroke="${P.lipLine}" stroke-width=".9" fill="none" stroke-linecap="round"/>
      <ellipse cx="${f(CX - 1)}" cy="${f(y + lh * 0.3)}" rx="${f(mw * 0.15)}" ry="${f(lh * 0.09)}" fill="#fff" opacity="${o(0.08 + P.gloss * 0.3)}" filter="url(#${id}b1)"/>
      <path d="${cracks}" stroke="${P.lipLine}" stroke-width=".35" opacity="${o((1 - P.gloss) * 0.5 - 0.05)}"/>
      <circle cx="${f(Lx(mw / 2))}" cy="${f(y)}" r=".8" fill="${P.lipLine}" opacity=".5"/><circle cx="${f(Rx(mw / 2))}" cy="${f(y)}" r=".8" fill="${P.lipLine}" opacity=".5"/>
    </g>
    <g class="av-mouth-s">
      <path d="${fold(-1)} ${fold(1)}" stroke="${P.deep}" stroke-width="1.4" fill="none" opacity=".28" filter="url(#${id}b1)"/>
      <ellipse cx="${f(CX - W * 0.27)}" cy="${f(g.cheekY + 0.03 * g.L)}" rx="${f((W * 0.1) * 1.5)}" ry="${f((0.05 * g.L) * 1.5)}" fill="url(#${id}g-light)" opacity=".3"/>
      <ellipse cx="${f(CX + W * 0.27)}" cy="${f(g.cheekY + 0.03 * g.L)}" rx="${f((W * 0.1) * 1.5)}" ry="${f((0.05 * g.L) * 1.5)}" fill="url(#${id}g-light)" opacity=".24"/>
      <path d="${sLower}" fill="${P.lipL}"/>
      <path d="${gap}" fill="#3a1216"/>
      <path d="${teeth}" fill="#f2ede6"/>
      <path d="M${f(CX)} ${f(y - lh * 0.04)} V${f(y + lh * 0.24)} M${f(CX - mw * 0.13)} ${f(y - lh * 0.01)} V${f(y + lh * 0.2)} M${f(CX + mw * 0.13)} ${f(y - lh * 0.01)} V${f(y + lh * 0.2)}" stroke="#d6cfc6" stroke-width=".4"/>
      <path d="${sUpper}" fill="${P.lipU}"/>
      <ellipse cx="${f(CX - 1)}" cy="${f(y + lh * 0.6)}" rx="${f(mw * 0.15)}" ry="${f(lh * 0.07)}" fill="#fff" opacity="${o(0.08 + P.gloss * 0.28)}" filter="url(#${id}b1)"/>
    </g>
  </g>`;
}

function ears(g, P) {
  const ear = (s) => {
    const x = CX + s * (g.cheekHalf - 2.5);
    const top = EY - 0.05 * g.L;
    const bot = EY + 0.24 * g.L;
    const out = CX + s * (g.cheekHalf + 0.09 * W);
    return `<path d="M${f(x)} ${f(top)} C${f(out)} ${f(top - 0.07 * g.L)} ${f(out + s * 2)} ${f(EY + 0.12 * g.L)} ${f(x + s * 2)} ${f(bot)} Z" fill="${s > 0 ? P.shadow : P.base}"/>
      <path d="M${f(x + s * 1.5)} ${f(top + 3)} C${f(out - s * 2.5)} ${f(top - 0.02 * g.L)} ${f(out - s * 2)} ${f(EY + 0.12 * g.L)} ${f(x + s * 2.8)} ${f(bot - 4)}" fill="none" stroke="${P.deep}" stroke-width="1.2" opacity=".55"/>`;
  };
  return `<g class="av-ears">${ear(-1)}${ear(1)}</g>`;
}

/* ---------- hair ---------- */

function hairShape(style, g) {
  const T = g.skullTop;
  const hl = g.hairline;
  const L = g.L;
  const tY = g.templeY;
  const fringe = (lift = 0) => [
    [CX + 0.44 * W, hl + 0.05 * L, 0.4],
    [CX + 0.33 * W, hl - 0.005 * L - lift * 0.5],
    [CX + 0.16 * W, hl + 0.012 * L - lift],
    [CX, hl + 0.02 * L - lift * 0.8],
    [CX - 0.15 * W, hl + 0.014 * L - lift * 0.6],
    [CX - 0.32 * W, hl - 0.002 * L - lift * 0.3],
    [CX - 0.44 * W, hl + 0.05 * L, 0.4],
  ];
  const crown = (v) => [
    [CX - 0.485 * W, tY + 0.02 * L, 0.3],
    [CX - 0.53 * W - v * 0.25, tY - 0.1 * L],
    [CX - 0.42 * W - v * 0.3, T + 0.04 * L - v * 0.6],
    [CX, T - v],
    [CX + 0.42 * W + v * 0.3, T + 0.04 * L - v * 0.6],
    [CX + 0.53 * W + v * 0.25, tY - 0.1 * L],
    [CX + 0.485 * W, tY + 0.02 * L, 0.3],
  ];
  switch (style) {
    case 'short':
      return smooth([...crown(5), ...fringe(0)]);
    case 'sidepart':
      return smooth([
        ...crown(9),
        [CX + 0.42 * W, hl + 0.07 * L, 0.5],
        [CX + 0.18 * W, hl + 0.04 * L],
        [CX - 0.08 * W, hl - 0.02 * L],
        [CX - 0.2 * W, hl - 0.05 * L, 0.2],
        [CX - 0.3 * W, hl + 0.02 * L],
        [CX - 0.42 * W, hl + 0.07 * L, 0.5],
      ]);
    case 'curly': {
      const pts = [];
      const cy = tY + 0.06 * L;
      const rx = 0.6 * W;
      const ry = cy - T + 11;
      for (let i = 0; i <= 16; i += 1) {
        const a = Math.PI * (1.02 + (i / 16) * 0.96);
        const r = i % 2 ? 1.07 : 0.97;
        pts.push([CX + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r, 0.9]);
      }
      return smooth([...pts, ...fringe(-2).map(([x, y]) => [x, y + 1, 0.8])]);
    }
    case 'long':
      return smooth([
        [CX, T - 5],
        [CX + 0.44 * W, T + 0.03 * L],
        [CX + 0.57 * W, tY],
        [CX + 0.58 * W, EY + 0.2 * L],
        [CX + 0.55 * W, EY + 0.46 * L, 0.4],
        [CX + 0.46 * W, EY + 0.3 * L],
        [CX + 0.44 * W, EY + 0.02 * L],
        [CX + 0.34 * W, hl + 0.06 * L],
        [CX + 0.06 * W, hl - 0.01 * L],
        [CX, T + 0.1 * L, 0.2],
        [CX - 0.06 * W, hl - 0.01 * L],
        [CX - 0.34 * W, hl + 0.06 * L],
        [CX - 0.44 * W, EY + 0.02 * L],
        [CX - 0.46 * W, EY + 0.3 * L],
        [CX - 0.55 * W, EY + 0.46 * L, 0.4],
        [CX - 0.58 * W, EY + 0.2 * L],
        [CX - 0.57 * W, tY],
        [CX - 0.44 * W, T + 0.03 * L],
      ]);
    case 'bun':
      return smooth([...crown(2.5), ...fringe(-1)]);
    case 'buzz':
      return smooth([...crown(1.2), ...fringe(-1.5)]);
    default:
      return '';
  }
}

function hairBack(style, g, P, id) {
  const T = g.skullTop;
  const L = g.L;
  if (style === 'long') {
    return `<path d="${smooth([
      [CX, T - 6],
      [CX + 0.5 * W, T + 0.06 * L],
      [CX + 0.63 * W, EY],
      [CX + 0.66 * W, g.chinY + 0.12 * L],
      [CX + 0.7 * W, g.chinY + 0.36 * L, 0.5],
      [CX + 0.2 * W, g.chinY + 0.4 * L],
      [CX - 0.2 * W, g.chinY + 0.4 * L],
      [CX - 0.7 * W, g.chinY + 0.36 * L, 0.5],
      [CX - 0.66 * W, g.chinY + 0.12 * L],
      [CX - 0.63 * W, EY],
      [CX - 0.5 * W, T + 0.06 * L],
    ])}" fill="url(#${id}hairb)"/>`;
  }
  if (style === 'bun') {
    const r = 0.17 * W;
    return `<circle cx="${CX}" cy="${f(T - r * 0.5)}" r="${f(r)}" fill="url(#${id}hair)"/>
      <path d="M${f(CX - r * 0.7)} ${f(T - r * 0.4)} Q${CX} ${f(T - r * 1.3)} ${f(CX + r * 0.7)} ${f(T - r * 0.6)}" stroke="${P.hairLight}" stroke-width="1" fill="none" opacity=".45"/>
      <path d="M${f(CX - r * 0.8)} ${f(T + r * 0.3)} Q${CX} ${f(T + r * 0.7)} ${f(CX + r * 0.8)} ${f(T + r * 0.3)}" stroke="${P.hairDark}" stroke-width="2.2" fill="none"/>`;
  }
  if (style === 'curly') {
    return `<path d="${smooth([
      [CX - 0.6 * W, g.templeY + 0.14 * L],
      [CX - 0.66 * W, g.templeY - 0.04 * L],
      [CX, T - 12],
      [CX + 0.66 * W, g.templeY - 0.04 * L],
      [CX + 0.6 * W, g.templeY + 0.14 * L],
      [CX, g.templeY],
    ])}" fill="${P.hairDark}"/>`;
  }
  return '';
}

function hairTexture(style, g, P) {
  if (style === 'bald' || style === 'buzz') return '';
  const r = rng(3);
  const T = g.skullTop;
  const hl = g.hairline;
  if (style === 'curly') {
    let d = '';
    for (let i = 0; i < 34; i += 1) {
      const a = Math.PI * (1.05 + r() * 0.9);
      const rad = 0.2 + r() * 0.78;
      const x = CX + Math.cos(a) * 0.58 * W * rad;
      const y = g.templeY + 0.06 * g.L + Math.sin(a) * (g.templeY + 0.06 * g.L - T + 6) * rad;
      const s = 1.6 + r() * 1.8;
      d += `M${f(x - s)} ${f(y)} a${f(s)} ${f(s)} 0 1 1 ${f(s * 1.6)} ${f(s * 0.6)} `;
    }
    return `<path d="${d}" fill="none" stroke="${P.hairLight}" stroke-width=".7" opacity=".38"/>`;
  }
  const lines = [];
  const n = style === 'long' ? 16 : 13;
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const x0 = CX - 0.4 * W + 0.8 * W * t + (r() - 0.5) * 3;
    const y0 = hl + 0.03 * g.L + Math.abs(t - 0.5) * 0.08 * g.L;
    const sweep = style === 'sidepart' ? 6 + t * 4 : (t - 0.5) * 6;
    lines.push(`M${f(x0)} ${f(y0)} Q${f(x0 - sweep * 0.3)} ${f((y0 + T) / 2)} ${f(CX + (x0 - CX) * 0.35 - sweep * 0.4)} ${f(T + 2 + r() * 4)}`);
  }
  const shine = `M${f(CX - 0.3 * W)} ${f(T + 0.06 * g.L)} Q${f(CX - 0.05 * W)} ${f(T - 3)} ${f(CX + 0.22 * W)} ${f(T + 0.04 * g.L)}`;
  const part = style === 'sidepart'
    ? `<path d="M${f(CX - 0.2 * W)} ${f(hl - 0.05 * g.L)} Q${f(CX - 0.2 * W)} ${f((hl + T) / 2)} ${f(CX - 0.16 * W)} ${f(T + 1)}" stroke="${P.hairDark}" stroke-width="1" fill="none" opacity=".7"/>`
    : '';
  return `<path d="${lines.join(' ')}" stroke="${P.hairDark}" stroke-width=".55" fill="none" opacity=".45"/>
    <path d="${lines.filter((_, i) => i % 2).join(' ')}" stroke="${P.hairLight}" stroke-width=".45" fill="none" opacity=".35"/>
    <path d="${shine}" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".12"/>${part}`;
}

function facialHair(kind, g, P, id) {
  if (kind === 'none') return '';
  const L = g.L;
  const mw = g.mouthW;
  const lh = g.lipH;
  const right = [
    [CX + g.cheekHalf - 1, EY + 0.12 * L],
    [CX + g.lowHalf + 0.5, EY + 0.32 * L],
    [CX + g.jawHalf + 1.5, g.jawY + 1, 0.6],
    [CX + g.chinHalf + 2, g.chinY - 0.04 * L],
  ];
  const inner = [
    [CX + g.noseW * 0.3, g.noseY + 0.035 * L],
    [CX + mw * 0.64, g.mouthY - lh * 0.6],
    [CX + g.cheekHalf * 0.6, EY + 0.22 * L],
  ];
  const beard = smooth([...right, [CX, g.chinY + 0.055 * L], ...mirror(right).reverse(), ...mirror(inner).reverse(), ...inner]);
  const moustache = smooth([
    [CX - mw * 0.62, g.mouthY + lh * 0.02, 0.5],
    [CX - mw * 0.46, g.mouthY - lh * 0.62],
    [CX, g.noseY + 0.04 * L],
    [CX + mw * 0.46, g.mouthY - lh * 0.62],
    [CX + mw * 0.62, g.mouthY + lh * 0.02, 0.5],
    [CX + mw * 0.3, g.mouthY - lh * 0.36],
    [CX, g.mouthY - lh * 0.42],
    [CX - mw * 0.3, g.mouthY - lh * 0.36],
  ]);
  if (kind === 'stubble') {
    return `<path d="${beard}" fill="${P.hair}" opacity=".08" filter="url(#${id}b2)"/><path d="${beard}" fill="url(#${id}stub)" opacity=".42"/>`;
  }
  if (kind === 'mustache') {
    return `<path d="${moustache}" fill="url(#${id}hair)"/><path d="${moustache}" fill="url(#${id}stub)" opacity=".5"/>`;
  }
  const r = rng(7);
  let strands = '';
  for (let i = 0; i < 46; i += 1) {
    const a = (r() - 0.5) * 2;
    const x = CX + a * (g.jawHalf + 1);
    const y = g.mouthY + lh * 0.6 + r() * (g.chinY - g.mouthY) * (1 - Math.abs(a) * 0.5);
    strands += `M${f(x)} ${f(y)} l${f(a * 1.2)} ${f(2 + r() * 2)} `;
  }
  return `<path d="${beard}" fill="url(#${id}hair)"/><path d="${beard}" fill="url(#${id}stub)" opacity=".4"/>
    <path d="${strands}" stroke="${P.hairLight}" stroke-width=".5" opacity=".4"/>
    <path d="${moustache}" fill="${P.hair}"/>`;
}

/* ---------- gear ---------- */

function accessory(kind, g) {
  const T = g.skullTop;
  const hl = g.hairline;
  switch (kind) {
    case 'glasses': {
      const r = g.eyeW * 0.78;
      const lx = CX - g.eyeDX;
      const rx = CX + g.eyeDX;
      const y = EY + 0.6;
      return `<g class="av-gear"><circle cx="${f(lx)}" cy="${f(y)}" r="${f(r)}" fill="#bfe8ff" opacity=".12"/><circle cx="${f(rx)}" cy="${f(y)}" r="${f(r)}" fill="#bfe8ff" opacity=".12"/>
        <g fill="none" stroke="#1d1830" stroke-width="1.8" stroke-linecap="round"><circle cx="${f(lx)}" cy="${f(y)}" r="${f(r)}"/><circle cx="${f(rx)}" cy="${f(y)}" r="${f(r)}"/>
        <path d="M${f(lx + r)} ${f(y - 1)} Q${CX} ${f(y - 4)} ${f(rx - r)} ${f(y - 1)} M${f(lx - r)} ${f(y - 1.5)} L${f(CX - g.cheekHalf + 1)} ${f(y - 3)} M${f(rx + r)} ${f(y - 1.5)} L${f(CX + g.cheekHalf - 1)} ${f(y - 3)}"/></g>
        <path d="M${f(lx - r * 0.5)} ${f(y - r * 0.5)} q${f(r * 0.3)} ${f(-r * 0.25)} ${f(r * 0.6)} ${f(-r * 0.2)} M${f(rx - r * 0.5)} ${f(y - r * 0.5)} q${f(r * 0.3)} ${f(-r * 0.25)} ${f(r * 0.6)} ${f(-r * 0.2)}" stroke="#fff" stroke-width="1" opacity=".5" fill="none"/></g>`;
    }
    case 'headband': {
      const y = hl + 0.015 * g.L;
      const x = 0.52 * W;
      return `<g class="av-gear"><path d="M${f(CX - x)} ${f(y + 4)} Q${CX} ${f(y - 9)} ${f(CX + x)} ${f(y + 4)} L${f(CX + x)} ${f(y + 13)} Q${CX} ${f(y)} ${f(CX - x)} ${f(y + 13)} Z" fill="#e64553"/>
        <path d="M${f(CX + x - 2)} ${f(y + 6)} L${f(CX + x + 16)} ${f(y - 2)} L${f(CX + x + 11)} ${f(y + 11)} L${f(CX + x + 20)} ${f(y + 19)} L${f(CX + x + 1)} ${f(y + 16)} Z" fill="#c83442"/>
        <path d="M${f(CX - x + 3)} ${f(y + 6)} Q${CX} ${f(y - 5)} ${f(CX + x - 3)} ${f(y + 6)}" stroke="#ff8a95" stroke-width="1.6" fill="none" opacity=".7"/></g>`;
    }
    case 'wizard': {
      const b = T + 10;
      return `<g class="av-gear"><path d="M${f(CX - 0.44 * W)} ${f(b)} L${f(CX + 0.08 * W)} ${f(b - 82)} L${f(CX + 0.44 * W)} ${f(b)} Z" fill="#5a49d6"/>
        <path d="M${f(CX + 0.08 * W)} ${f(b - 82)} L${f(CX + 0.44 * W)} ${f(b)} L${f(CX + 0.24 * W)} ${f(b)} Z" fill="#4636b8"/>
        <path d="M${f(CX)} ${f(b - 44)} l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="#ffd76a"/>
        <path d="M${f(CX - 0.42 * W)} ${f(b - 8)} Q${CX} ${f(b + 2)} ${f(CX + 0.42 * W)} ${f(b - 8)} L${f(CX + 0.44 * W)} ${f(b)} Q${CX} ${f(b + 10)} ${f(CX - 0.44 * W)} ${f(b)} Z" fill="#ffd76a"/>
        <path d="M${f(CX - 0.72 * W)} ${f(b + 2)} Q${CX} ${f(b + 18)} ${f(CX + 0.72 * W)} ${f(b + 2)} L${f(CX + 0.8 * W)} ${f(b + 8)} Q${CX} ${f(b + 28)} ${f(CX - 0.8 * W)} ${f(b + 8)} Z" fill="#4b3bb5"/></g>`;
    }
    case 'crown': {
      const b = T + 8;
      const x = 0.38 * W;
      return `<g class="av-gear"><path d="M${f(CX - x)} ${f(b)} L${f(CX - x + 3)} ${f(b - 30)} L${f(CX - x / 2)} ${f(b - 14)} L${CX} ${f(b - 36)} L${f(CX + x / 2)} ${f(b - 14)} L${f(CX + x - 3)} ${f(b - 30)} L${f(CX + x)} ${f(b)} Z" fill="#ffcc4d" stroke="#d99a1a" stroke-width="2" stroke-linejoin="round"/>
        <rect x="${f(CX - x)}" y="${f(b - 7)}" width="${f(2 * x)}" height="8" rx="3" fill="#f0b429"/>
        <circle cx="${CX}" cy="${f(b - 3)}" r="3.2" fill="#e64553"/><circle cx="${f(CX - x / 2)}" cy="${f(b - 3)}" r="2.4" fill="#4b8cff"/><circle cx="${f(CX + x / 2)}" cy="${f(b - 3)}" r="2.4" fill="#4b8cff"/></g>`;
    }
    default:
      return '';
  }
}

/* ---------- the portrait ---------- */

export const DEFAULT_COND = { fitness: 0.25, skin: 0.35, rest: 0.55, hydration: 0.45 };
let uid = 0;

/**
 * Options:
 *   label  an accessible name (otherwise the image is decorative)
 *   cond   { fitness, skin, rest, hydration } from 0 to 1 (see conditions() in logic.js)
 *   still  no idle animation (for small previews)
 */
export function avatarSVG(hero, { label = '', cond = null, still = false } = {}) {
  uid += 1;
  const id = `av${uid}`;
  const c = {};
  for (const k of Object.keys(DEFAULT_COND)) c[k] = clamp01(cond?.[k] ?? DEFAULT_COND[k]);
  const fp = faceParams(hero);
  const g = geometry(fp, c);
  const P = palette(hero, c);
  const outfit = color(hero.outfit, '#6d5dfc');
  const style = HAIR_STYLES.includes(hero.hairStyle) ? hero.hairStyle : 'short';
  const fhair = FACIAL_HAIR.includes(hero.facialHair) ? hero.facialHair : 'none';
  const backdrop = BACKDROPS[hero.backdrop] ? hero.backdrop : 'night';
  const [b1, b2] = BACKDROPS[backdrop];
  const emblem = EMBLEM[hero.cls] || EMBLEM.scholar;
  const a11y = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
  const L = g.L;
  const fit = c.fitness;
  const fat = 1 - fit;
  const r = rng(11);

  // skin: spots fade as the skincare habit builds
  const spots = Array.from({ length: 11 }, (_, i) => {
    const zone = i % 3;
    const x = zone === 0 ? CX + (r() - 0.5) * 0.5 * W : CX + (zone === 1 ? -1 : 1) * (0.18 + r() * 0.18) * W;
    const y = zone === 0 ? (i % 2 ? g.y10 + r() * 0.12 * L : g.chinY - 0.1 * L + r() * 0.05 * L) : EY + (0.12 + r() * 0.2) * L;
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.6 + r() * 0.7)}"/>`;
  }).join('');
  const hairPath = hairShape(style, g);
  const neckTop = g.jawY - 0.1 * L;
  const n = g.neckHalf;
  const sy = g.shoulderY;
  const sh = g.shoulderHalf;
  const body = `M${f(CX - n)} ${f(neckTop)} L${f(CX - n - 1)} ${f(sy - 8)} C${f(CX - n - 6)} ${f(sy)} ${f(CX - sh + 14)} ${f(sy + 2)} ${f(CX - sh)} ${f(sy + 16)} L${f(CX - sh - 8)} 240 L${f(CX + sh + 8)} 240 L${f(CX + sh)} ${f(sy + 16)} C${f(CX + sh - 14)} ${f(sy + 2)} ${f(CX + n + 6)} ${f(sy)} ${f(CX + n + 1)} ${f(sy - 8)} L${f(CX + n)} ${f(neckTop)} Z`;
  const cy = sy - 3;
  const shirt = `M${f(CX - sh - 8)} 240 L${f(CX - sh)} ${f(sy + 16)} C${f(CX - sh + 12)} ${f(sy + 3)} ${f(CX - n - 8)} ${f(cy)} ${f(CX - n - 3)} ${f(cy)} Q${CX} ${f(cy + 17)} ${f(CX + n + 3)} ${f(cy)} C${f(CX + n + 8)} ${f(cy)} ${f(CX + sh - 12)} ${f(sy + 3)} ${f(CX + sh)} ${f(sy + 16)} L${f(CX + sh + 8)} 240 Z`;
  const collar = `M${f(CX - n - 3)} ${f(cy)} Q${CX} ${f(cy + 17)} ${f(CX + n + 3)} ${f(cy)}`;
  const twin = (x, y, rx, ry, tone, op, _blur, op2 = op) =>
    `<ellipse cx="${f(CX - x)}" cy="${f(y)}" rx="${f(rx * 1.5)}" ry="${f(ry * 1.5)}" fill="url(#${id}g-${tone})" opacity="${o(op)}"/><ellipse cx="${f(CX + x)}" cy="${f(y)}" rx="${f(rx * 1.5)}" ry="${f(ry * 1.5)}" fill="url(#${id}g-${tone})" opacity="${o(op2)}"/>`;
  const hairFront = hairPath
    ? `<path d="${hairPath}" fill="url(#${id}hair)"${style === 'buzz' ? ' opacity=".72"' : ''}/>${style === 'buzz' ? `<path d="${hairPath}" fill="url(#${id}stub)" opacity=".6"/>` : ''}${hairTexture(style, g, P)}`
    : `<ellipse cx="${f(CX - 0.1 * W)}" cy="${f(g.skullTop + 0.08 * L)}" rx="${f(0.2 * W)}" ry="${f(0.06 * L)}" fill="url(#${id}g-light)" opacity=".5"/>`;

  return `<svg class="avatar-svg${still ? ' avatar-svg--still' : ''}" viewBox="0 0 200 220" ${a11y} focusable="false">
  <defs>
    <radialGradient id="${id}bg" cx="50%" cy="32%" r="78%"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></radialGradient>
    <linearGradient id="${id}cloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(outfit, 0.14)}"/><stop offset="1" stop-color="${shade(outfit, -0.34)}"/></linearGradient>
    <radialGradient id="${id}face" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="${P.light}"/><stop offset=".55" stop-color="${P.base}"/><stop offset="1" stop-color="${P.shadow}"/></radialGradient>
    <linearGradient id="${id}side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${P.light}" stop-opacity=".18"/><stop offset=".3" stop-color="${P.base}" stop-opacity="0"/><stop offset=".64" stop-color="${P.deep}" stop-opacity="0"/><stop offset="1" stop-color="${P.deep}" stop-opacity=".6"/></linearGradient>
    <linearGradient id="${id}neck" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${P.base}"/><stop offset=".6" stop-color="${P.shadow}"/><stop offset="1" stop-color="${P.deep}"/></linearGradient>
    <radialGradient id="${id}iris"><stop offset="0" stop-color="${shade(P.eye, 0.4)}"/><stop offset=".5" stop-color="${P.eye}"/><stop offset="1" stop-color="${shade(P.eye, -0.5)}"/></radialGradient>
    <radialGradient id="${id}scl" cx="50%" cy="45%" r="62%"><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${P.shadow}" stop-opacity=".55"/></radialGradient>
    <linearGradient id="${id}lidsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0d08" stop-opacity=".42"/><stop offset="1" stop-color="#1a0d08" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}hair" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="${P.hairLight}"/><stop offset=".45" stop-color="${P.hair}"/><stop offset="1" stop-color="${P.hairDark}"/></linearGradient>
    <linearGradient id="${id}hairb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.hair}"/><stop offset="1" stop-color="${P.hairDark}"/></linearGradient>
    <pattern id="${id}stub" width="1.9" height="1.9" patternUnits="userSpaceOnUse" patternTransform="rotate(18)"><circle cx=".5" cy=".6" r=".3" fill="${P.hairDark}"/><circle cx="1.4" cy="1.5" r=".24" fill="${P.hairDark}"/></pattern>
    ${['light', 'shadow', 'deep', 'blush', 'red'].map((k) => `<radialGradient id="${id}g-${k}"><stop offset="0" stop-color="${k === 'red' ? '#d9666c' : P[k]}"/><stop offset=".5" stop-color="${k === 'red' ? '#d9666c' : P[k]}" stop-opacity=".5"/><stop offset="1" stop-color="${k === 'red' ? '#d9666c' : P[k]}" stop-opacity="0"/></radialGradient>`).join('')}
    <filter id="${id}b1" filterUnits="userSpaceOnUse" x="0" y="0" width="200" height="240"><feGaussianBlur stdDeviation="1"/></filter>
    <filter id="${id}b2" filterUnits="userSpaceOnUse" x="0" y="0" width="200" height="240"><feGaussianBlur stdDeviation="2"/></filter>
    <filter id="${id}b3" filterUnits="userSpaceOnUse" x="0" y="0" width="200" height="240"><feGaussianBlur stdDeviation="3.4"/></filter>
    <filter id="${id}bj" filterUnits="userSpaceOnUse" x="0" y="0" width="200" height="240"><feGaussianBlur stdDeviation="${f(3.2 - fit * 1.7)}"/></filter>
    <clipPath id="${id}clip"><circle cx="100" cy="112" r="96"/><rect x="0" y="-60" width="200" height="172"/></clipPath>
    <clipPath id="${id}headclip"><path d="${g.head}"/></clipPath>
    <clipPath id="${id}bodyclip"><path d="${body}"/></clipPath>
  </defs>
  <circle cx="100" cy="112" r="96" fill="url(#${id}bg)"/>
  <circle cx="100" cy="112" r="95" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>
  <g clip-path="url(#${id}clip)">
    <g>${backdropArt(backdrop, b1)}</g>
    <g class="av-figure"><g class="av-breathe">
      <g class="av-head av-head--back" style="transform-origin:${CX}px ${f(sy)}px">${style === 'long' ? hairBack(style, g, P, id) : ''}</g>
      <path d="${body}" fill="url(#${id}neck)"/>
      <g clip-path="url(#${id}bodyclip)">
      <path d="${g.jawLine}" stroke="${P.deep}" stroke-width="${f(10 - fit * 3)}" fill="none" opacity="${o(0.4 + fit * 0.3)}" filter="url(#${id}bj)"/>
      <ellipse cx="${CX}" cy="${f(g.chinY + 0.03 * L)}" rx="${f(g.chinHalf * 1.35)}" ry="${f(0.045 * L)}" fill="${P.base}" opacity="${o((fat - 0.3) * 1.2)}" filter="url(#${id}b1)"/>
      <path d="M${f(CX - g.chinHalf * 1.3)} ${f(g.chinY + 0.035 * L)} Q${CX} ${f(g.chinY + 0.1 * L)} ${f(CX + g.chinHalf * 1.3)} ${f(g.chinY + 0.035 * L)}" stroke="${P.shadow}" stroke-width="1.3" fill="none" opacity="${o((fat - 0.35) * 0.9)}" filter="url(#${id}b1)"/>
      <path d="M${f(CX - n + 3)} ${f(g.jawY - 0.02 * L)} Q${f(CX - n * 0.5)} ${f(sy - 12)} ${f(CX - 3)} ${f(cy + 10)} M${f(CX + n - 3)} ${f(g.jawY - 0.02 * L)} Q${f(CX + n * 0.5)} ${f(sy - 12)} ${f(CX + 3)} ${f(cy + 10)}" stroke="${P.shadow}" stroke-width="2.2" fill="none" opacity="${o(0.06 + fit * 0.34)}" filter="url(#${id}b1)"/>
      </g>
      <path d="${shirt}" fill="url(#${id}cloth)"/>
      <path d="M${f(CX - sh + 8)} ${f(sy + 12)} Q${f(CX - sh * 0.55)} ${f(sy + 4)} ${f(CX - n - 6)} ${f(cy + 2)} M${f(CX + sh - 8)} ${f(sy + 12)} Q${f(CX + sh * 0.55)} ${f(sy + 4)} ${f(CX + n + 6)} ${f(cy + 2)}" stroke="#fff" stroke-width="3" fill="none" opacity="${o(0.06 + fit * 0.1)}" filter="url(#${id}b1)"/>
      <path d="M${f(CX - sh * 0.62)} ${f(sy + 30)} Q${f(CX - sh * 0.3)} ${f(sy + 38)} ${f(CX - 2)} ${f(sy + 30)} M${f(CX + 2)} ${f(sy + 30)} Q${f(CX + sh * 0.3)} ${f(sy + 38)} ${f(CX + sh * 0.62)} ${f(sy + 30)}" stroke="${shade(outfit, -0.45)}" stroke-width="1.4" fill="none" opacity="${o(fit * 0.5)}" filter="url(#${id}b1)"/>
      <path d="${collar}" stroke="${shade(outfit, -0.4)}" stroke-width="3.2" fill="none"/>
      <path d="${collar}" stroke="${shade(outfit, 0.25)}" stroke-width=".8" fill="none" opacity=".6" transform="translate(0 1.6)"/>
      <g transform="translate(${f(CX + sh * 0.42)} ${f(sy + 22)}) scale(.62)"><circle r="12" fill="${shade(outfit, -0.45)}"/><g fill="#ffd76a">${emblem}</g></g>
      <g class="av-head" style="transform-origin:${CX}px ${f(sy)}px">
        <g class="av-hair-back">${style !== 'long' ? hairBack(style, g, P, id) : ''}</g>
        ${ears(g, P)}
        <path d="${g.head}" fill="url(#${id}face)"/>
        <g clip-path="url(#${id}headclip)">
          <path d="${g.head}" fill="url(#${id}side)"/>
          <ellipse cx="${CX}" cy="${f(g.hairline)}" rx="${f((0.5 * W) * 1.5)}" ry="${f((0.07 * L) * 1.5)}" fill="url(#${id}g-shadow)" opacity="${style === 'bald' ? '.08' : '.3'}"/>
          <path d="${g.jawLine}" stroke="${P.deep}" stroke-width="7" fill="none" opacity="${o(0.14 + fit * 0.3)}" filter="url(#${id}b3)"/>
          <g class="av-face">
            <path d="M${f(CX - g.cheekHalf + 1)} ${f(g.cheekY + 0.05 * L)} Q${f(CX - 0.3 * W)} ${f(g.cheekY + 0.12 * L)} ${f(CX - 0.19 * W)} ${f(g.mouthY - 0.05 * L)} M${f(CX + g.cheekHalf - 1)} ${f(g.cheekY + 0.05 * L)} Q${f(CX + 0.3 * W)} ${f(g.cheekY + 0.12 * L)} ${f(CX + 0.19 * W)} ${f(g.mouthY - 0.05 * L)}" stroke="${P.deep}" stroke-width="${f(4 + fit * 2)}" fill="none" opacity="${o(0.05 + fit * 0.32)}" filter="url(#${id}b3)"/>
            ${twin(0.3 * W, EY + 0.3 * L, 0.11 * W, 0.07 * L, 'light', fat * 0.2, 'b3', fat * 0.12)}
            ${twin(g.eyeDX, g.eyeCY - g.eyeH * 0.3, g.eyeW * 0.8, g.eyeH * 1.4, 'shadow', 0.22, 'b2', 0.28)}
            ${underEye(-1, g, P, id)}${underEye(1, g, P, id)}
            ${twin(0.3 * W, g.cheekY - 0.01 * L, 0.11 * W, 0.034 * L, 'light', 0.1 + P.glow * 0.34 + fit * 0.06, 'b2', 0.05 + P.glow * 0.2)}
            <ellipse cx="${f(CX - 0.04 * W)}" cy="${f(g.y10 + 0.04 * L)}" rx="${f((0.17 * W) * 1.5)}" ry="${f((0.055 * L) * 1.5)}" fill="url(#${id}g-light)" opacity="${o(0.1 + P.glow * 0.32)}"/>
            <ellipse cx="${CX}" cy="${f(g.chinY - 0.065 * L)}" rx="${f((0.1 * W) * 1.5)}" ry="${f((0.03 * L) * 1.5)}" fill="url(#${id}g-light)" opacity="${o(0.14 + P.glow * 0.2)}"/>
            ${twin(0.29 * W, EY + 0.21 * L, 0.11 * W, 0.05 * L, 'blush', 0.08 + (c.rest + c.hydration) * 0.08, 'b3')}
            ${twin(0.15 * W, g.noseY - 0.03 * L, 0.06 * W, 0.035 * L, 'red', (1 - c.skin) * 0.22, 'b2')}
            <g fill="${mix(P.base, '#b8424d', 0.45)}" opacity="${o((1 - c.skin) * 0.75 - 0.05)}">${spots}</g>
            ${nose(g, P, id)}
            ${facialHair(fhair, g, P, id)}
            ${mouth(g, P, id)}
            ${eye(id, 'l', -1, g, P)}${eye(id, 'r', 1, g, P)}
            ${brow(-1, g, P)}${brow(1, g, P)}
          </g>
        </g>
        ${hairFront}
        ${accessory(hero.accessory, g)}
      </g>
    </g></g>
  </g>
  ${pet(hero.pet, id)}
</svg>`;
}
