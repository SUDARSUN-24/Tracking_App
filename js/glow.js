// Ambient glow, all of it decoration:
// - a field of drifting, twinkling embers behind the app that leans with the pointer and the scroll
// - a soft light that follows the pointer, and card edges that light up under it
// - a ring of light on every tap, a faint ember trail and a gentle 3D tilt on the game cards
// It switches off with reduced motion or the "Glow effects" setting, and pauses when the tab is hidden.
import { fx, calm } from './fx.js';

const COLORS = ['#a78bfa', '#22d3ee', '#f0abfc', '#c4b5fd', '#67e8f9', '#a78bfa', '#ffffff'];
const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
const TAPPABLE = 'button, .btn, [role="button"], .switch-row, .seg label, a[href]';
const LIT = '.card, .game-card, .brain__item, .sharpen__chip';
const TILT = '.game-card';

let on = false;
let sky = null;
let sx = null;
let stars = [];
let raf = 0;
let lastT = 0;
let W = 0;
let H = 0;
let warpV = 0;
const lean = { x: 0, y: 0, tx: 0, ty: 0 };
const sprites = new Map();
let aura = null;
let lastTrail = { x: -99, y: -99 };
let lit = null;
let tilted = null;

/** A small soft dot of light, drawn once and reused for every star of that colour. */
function sprite(color) {
  if (sprites.has(color)) return sprites.get(color);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.1, color);
  grad.addColorStop(0.45, `${color}55`);
  grad.addColorStop(1, `${color}00`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  sprites.set(color, c);
  return c;
}

function size() {
  if (!sky) return;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  sky.width = Math.round(W * dpr);
  sky.height = Math.round(H * dpr);
  sx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const want = Math.round(Math.min(80, Math.max(26, (W * H) / 22000)));
  while (stars.length < want) stars.push(star(true));
  stars.length = want;
}

function star(anywhere) {
  const z = 0.25 + Math.random() * 0.75; // depth: near stars are bigger, brighter and faster
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * H : H + 10,
    z,
    r: (1 + Math.random() * 2.2) * z,
    c: COLORS[Math.floor(Math.random() * COLORS.length)],
    ph: Math.random() * Math.PI * 2,
    tw: 0.6 + Math.random() * 1.6,
    drift: (Math.random() - 0.5) * 0.12,
  };
}

function frame(t) {
  raf = requestAnimationFrame(frame);
  if (t - lastT < 32) return; // about 30 frames a second is plenty for a backdrop
  const k = lastT ? Math.min(3, (t - lastT) / 33) : 1;
  lastT = t;
  lean.x += (lean.tx - lean.x) * 0.06 * k;
  lean.y += (lean.ty - lean.y) * 0.06 * k;
  warpV *= Math.pow(0.93, k);
  const scroll = window.scrollY || 0;
  sx.clearRect(0, 0, W, H);
  const s = t / 1000;
  for (const p of stars) {
    p.y -= (0.12 + warpV * 9) * p.z * k;
    p.x += p.drift * k;
    if (p.y < -12) Object.assign(p, star(false));
    if (p.x < -12) p.x = W + 10;
    if (p.x > W + 12) p.x = -10;
    const x = p.x - lean.x * 34 * p.z;
    const y = (((p.y - lean.y * 22 * p.z - scroll * 0.06 * p.z) % (H + 24)) + H + 24) % (H + 24) - 12;
    const a = (0.2 + 0.65 * (0.5 + 0.5 * Math.sin(s * p.tw + p.ph))) * (0.3 + 0.6 * p.z);
    const d = p.r * 7;
    sx.globalAlpha = a;
    if (warpV > 0.04) {
      // stretch into a streak while warping between screens
      const len = Math.min(60, warpV * 140 * p.z);
      sx.drawImage(sprite(p.c), x - d / 2, y - d / 2, d, d + len);
    } else {
      sx.drawImage(sprite(p.c), x - d / 2, y - d / 2, d, d);
    }
  }
  sx.globalAlpha = 1;
}

function play() {
  if (!on || raf || document.hidden) return;
  lastT = 0;
  raf = requestAnimationFrame(frame);
}

function pause() {
  cancelAnimationFrame(raf);
  raf = 0;
}

/* pointer: aura, lit card edges, tilt and trail */

function colorOf(el) {
  const c = el && getComputedStyle(el).getPropertyValue('--c').trim();
  return c || '#c4b5fd';
}

function unlight() {
  if (lit) lit.classList.remove('is-lit');
  lit = null;
}

function untilt() {
  if (tilted) {
    tilted.classList.remove('is-tilt');
    tilted.style.removeProperty('--rx');
    tilted.style.removeProperty('--ry');
  }
  tilted = null;
}

function onMove(e) {
  if (!on) return;
  lean.tx = e.clientX / W - 0.5;
  lean.ty = e.clientY / H - 0.5;
  if (e.pointerType !== 'mouse' || !fine.matches) return;
  if (aura) aura.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;

  const card = e.target.closest?.(LIT);
  if (card !== lit) {
    unlight();
    if (card) {
      lit = card;
      card.classList.add('is-lit');
    }
  }
  if (card) {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }

  const tc = e.target.closest?.(TILT);
  if (tc !== tilted) untilt();
  if (tc) {
    tilted = tc;
    const r = tc.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    tc.classList.add('is-tilt');
    tc.style.setProperty('--rx', `${(-ny * 9).toFixed(2)}deg`);
    tc.style.setProperty('--ry', `${(nx * 11).toFixed(2)}deg`);
  }

  const dx = e.clientX - lastTrail.x;
  const dy = e.clientY - lastTrail.y;
  if (dx * dx + dy * dy > 22 * 22) {
    lastTrail = { x: e.clientX, y: e.clientY };
    fx.trail(e.clientX, e.clientY, COLORS[Math.floor(Math.random() * 3)]);
  }
}

function onDown(e) {
  if (!on || e.button > 0) return;
  const t = e.target.closest?.(TAPPABLE);
  if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
  fx.tap(e.clientX, e.clientY, colorOf(t));
}

export const glow = {
  /** Turn the whole layer on or off (the "Glow effects" setting). */
  set(want) {
    on = !!want && !calm();
    document.body.classList.toggle('fx-off', !want);
    if (on) {
      if (!sky) {
        sky = document.createElement('canvas');
        sky.className = 'sky';
        sky.setAttribute('aria-hidden', 'true');
        sx = sky.getContext('2d');
        const back = document.querySelector('.aurora');
        if (back) back.after(sky);
        else document.body.prepend(sky);
        aura = document.createElement('div');
        aura.className = 'cursor-aura';
        aura.setAttribute('aria-hidden', 'true');
        sky.after(aura);
        size();
      }
      sky.hidden = false;
      aura.hidden = false;
      play();
    } else {
      pause();
      unlight();
      untilt();
      if (sky) {
        sky.hidden = true;
        aura.hidden = true;
      }
    }
  },
  get on() {
    return on;
  },
  /** Stars streak past for a moment, for a change of screen. */
  warp(power = 0.12) {
    if (on) warpV = Math.max(warpV, power);
  },
};

window.addEventListener('resize', size);
window.addEventListener('pointermove', onMove, { passive: true });
window.addEventListener('pointerdown', onDown, { passive: true });
document.addEventListener('pointerleave', () => {
  unlight();
  untilt();
});
document.addEventListener('visibilitychange', () => (document.hidden ? pause() : play()));
