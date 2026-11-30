// Visual effects (one shared canvas for particles) and sound effects made with the Web Audio API.
// Nothing here is needed for the app to work: with reduced motion the particles are skipped.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => reduceMotion.matches;

let canvas = null;
let ctx = null;
let parts = [];
let raf = 0;
let last = 0;

function ensureCanvas() {
  if (canvas) {
    hostCanvas();
    return;
  }
  canvas = document.createElement('canvas');
  canvas.className = 'fx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
  hostCanvas();
}

// An open <dialog> sits in the browser's top layer, above everything else on the page.
// Moving the canvas into it keeps the particles in front of the dialog instead of behind its backdrop.
function hostCanvas() {
  const host = document.querySelector('dialog[open]') || document.body;
  if (canvas.parentNode !== host) host.appendChild(canvas);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function tick(t) {
  const k = last ? Math.min(3, (t - last) / 16.67) : 1;
  last = t;
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  parts = parts.filter((p) => p.life > 0 && p.y < window.innerHeight + 40);
  for (const p of parts) {
    const drag = Math.pow(p.drag, k);
    p.vx *= drag;
    p.vy = p.vy * drag + p.g * k;
    p.x += p.vx * k;
    p.y += p.vy * k;
    p.rot += p.vr * k;
    p.life -= k;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 24));
    ctx.fillStyle = p.c;
    ctx.strokeStyle = p.c;
    ctx.shadowColor = p.c;
    ctx.shadowBlur = p.s * 1.6;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.shape === 'ring') {
      // an expanding ring of light: fast at first, then easing out as it fades
      const t = 1 - p.life / p.life0;
      const e = 1 - Math.pow(1 - t, 3);
      ctx.globalAlpha = Math.max(0, (1 - t) * p.a);
      ctx.lineWidth = Math.max(0.5, p.w * (1 - t * 0.7));
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.1, p.r0 + (p.s - p.r0) * e), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'spark') {
      // a short streak along the direction of travel
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.lineWidth = Math.max(1, p.s / 4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-p.s * 0.9, 0);
      ctx.lineTo(p.s * 0.9, 0);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.s / 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  if (parts.length) {
    raf = requestAnimationFrame(tick);
  } else {
    raf = 0;
    last = 0;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

function run() {
  if (!raf) raf = requestAnimationFrame(tick);
}

const SHAPES = ['spark', 'dot', 'spark'];

export const fx = {
  /** A small explosion of stars and sparks at (x, y). */
  burst(x, y, { colors = ['#ffffff'], count = 28, speed = 6.5 } = {}) {
    if (calm()) return;
    ensureCanvas();
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      parts.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 1.8,
        g: 0.2,
        drag: 0.93,
        s: 5 + Math.random() * 6,
        c: colors[i % colors.length],
        life: 38 + Math.random() * 26,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 0.35,
        shape: SHAPES[i % 3],
      });
    }
    run();
  },

  /** A ring of light that spreads from (x, y), like a ripple on water. */
  ring(x, y, { color = '#c4b5fd', size = 56, life = 30, width = 2.4, alpha = 0.9, from = 4 } = {}) {
    if (calm()) return;
    ensureCanvas();
    parts.push({ x, y, vx: 0, vy: 0, g: 0, drag: 1, s: size, r0: from, w: width, a: alpha, c: color, life, life0: life, rot: 0, vr: 0, shape: 'ring' });
    run();
  },

  /** A tap: one small ring and a few sparks. */
  tap(x, y, color = '#c4b5fd') {
    if (calm()) return;
    this.ring(x, y, { color, size: 42, life: 24, width: 2 });
    this.burst(x, y, { colors: [color, '#ffffff'], count: 6, speed: 3.2 });
  },

  /** A big win: rings that roll out one after another, a burst and a flash of colour. */
  shockwave(x, y, { colors = ['#a78bfa', '#22d3ee', '#ffffff'], size = 240, flash = true } = {}) {
    if (calm()) return;
    colors.slice(0, 3).forEach((c, i) => {
      setTimeout(() => this.ring(x, y, { color: c, size: size * (1 - i * 0.18), life: 46 + i * 6, width: 4 - i, alpha: 0.85, from: 10 }), i * 90);
    });
    this.burst(x, y, { colors, count: 44, speed: 8.5 });
    if (flash) this.flash(x, y, colors[0]);
  },

  /** A soft flash of light over the screen, centred on (x, y). */
  flash(x = window.innerWidth / 2, y = window.innerHeight / 2, color = '#a78bfa') {
    if (calm()) return;
    const el = document.createElement('span');
    el.className = 'fx-flash';
    el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('--fx', `${x}px`);
    el.style.setProperty('--fy', `${y}px`);
    el.style.setProperty('--fc', color);
    (document.querySelector('dialog[open]') || document.body).appendChild(el);
    const done = () => el.remove();
    el.addEventListener('animationend', done, { once: true });
    setTimeout(done, 1200);
  },

  /** A faint ember left behind by the pointer. */
  trail(x, y, color) {
    if (calm() || parts.length > 160) return;
    ensureCanvas();
    parts.push({ x, y, vx: (Math.random() - 0.5) * 0.6, vy: -0.4 - Math.random() * 0.5, g: 0, drag: 0.98, s: 3 + Math.random() * 3, c: color, life: 22 + Math.random() * 12, rot: 0, vr: 0, shape: 'dot' });
    run();
  },

  /** Confetti from the top of the screen. */
  confetti({ count = 120, colors = ['#a78bfa', '#22d3ee', '#ffffff', '#f0abfc', '#5eead4'] } = {}) {
    if (calm()) return;
    ensureCanvas();
    const w = window.innerWidth;
    for (let i = 0; i < count; i += 1) {
      parts.push({
        x: Math.random() * w,
        y: -20 - Math.random() * window.innerHeight * 0.4,
        vx: (Math.random() - 0.5) * 3,
        vy: 2 + Math.random() * 3.5,
        g: 0.06,
        drag: 0.995,
        s: 4 + Math.random() * 5,
        c: colors[i % colors.length],
        life: 200 + Math.random() * 80,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 0.25,
        shape: 'dot',
      });
    }
    run();
  },

  /** Text that floats up and fades, such as "+25 XP". */
  floatText(x, y, text, kind = 'xp') {
    const el = document.createElement('span');
    el.className = `float-text float-text--${kind}`;
    el.setAttribute('aria-hidden', 'true');
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    const done = () => el.remove();
    el.addEventListener('animationend', done, { once: true });
    setTimeout(done, 2000);
  },

  /** Coins that arc from one element to another, then call onArrive once. */
  coins(fromEl, toEl, n, onArrive) {
    if (calm() || !fromEl || !toEl || !toEl.getClientRects().length) {
      onArrive?.();
      return;
    }
    const a = fromEl.getBoundingClientRect();
    const b = toEl.getBoundingClientRect();
    const sx = a.left + a.width / 2;
    const sy = a.top + a.height / 2;
    const dx = b.left + b.width / 2 - sx;
    const dy = b.top + b.height / 2 - sy;
    let arrived = 0;
    for (let i = 0; i < n; i += 1) {
      const coin = document.createElement('span');
      coin.className = 'fly-coin';
      coin.setAttribute('aria-hidden', 'true');
      coin.style.left = `${sx}px`;
      coin.style.top = `${sy}px`;
      document.body.appendChild(coin);
      const spread = (Math.random() - 0.5) * 90;
      const lift = -50 - Math.random() * 60;
      const anim = coin.animate(
        [
          { transform: 'translate(-50%, -50%) scale(.4)', opacity: 0 },
          { transform: `translate(calc(-50% + ${spread}px), calc(-50% + ${lift}px)) scale(1.1)`, opacity: 1, offset: 0.35 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.55)`, opacity: 0.9 },
        ],
        { duration: 720 + Math.random() * 220, delay: i * 55, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' },
      );
      anim.onfinish = () => {
        coin.remove();
        arrived += 1;
        if (arrived === n) onArrive?.();
      };
    }
  },

  /** Counts a number up (or down) inside an element. */
  countUp(el, from, to, ms = 600, format = (v) => String(v)) {
    if (!el) return;
    if (calm() || from === to) {
      el.textContent = format(to);
      return;
    }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = format(Math.round(from + (to - from) * eased));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },

  /** Restart a one-shot CSS animation class on an element. */
  replay(el, cls, ms = 900) {
    if (!el) return;
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
    clearTimeout(el._fxTimer);
    el._fxTimer = setTimeout(() => el.classList.remove(cls), ms);
  },
};

/* ---------- sound ---------- */

let audio = null;
function ac() {
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio = new AC();
  }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

function tone(freq, at, dur, { type = 'sine', vol = 0.1, slideTo = null } = {}) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** A clean held note (for the hearing game and breathing cues): soft attack, steady, soft release. */
export function note(freq, dur, { vol = 0.14 } = {}) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.02;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.04);
  gain.gain.setValueAtTime(vol, t + dur - 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

const SOUNDS = {
  complete() {
    tone(660, 0, 0.14, { type: 'triangle', vol: 0.12 });
    tone(990, 0.08, 0.26, { type: 'triangle', vol: 0.12 });
  },
  coin() {
    tone(1320, 0, 0.07, { type: 'square', vol: 0.035 });
    tone(1760, 0.06, 0.14, { type: 'square', vol: 0.035 });
  },
  add() {
    tone(520, 0, 0.09, { type: 'triangle', vol: 0.08 });
    tone(780, 0.06, 0.14, { type: 'triangle', vol: 0.08 });
  },
  level() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, { type: 'triangle', vol: 0.12 }));
    tone(1319, 0.38, 0.7, { type: 'sine', vol: 0.12 });
    tone(1568, 0.38, 0.7, { type: 'sine', vol: 0.06 });
  },
  achievement() {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.3, { type: 'sine', vol: 0.09 }));
  },
  undo() {
    tone(660, 0, 0.16, { type: 'triangle', vol: 0.09, slideTo: 392 });
  },
  click() {
    tone(880, 0, 0.05, { type: 'triangle', vol: 0.05 });
  },
  error() {
    tone(196, 0, 0.18, { type: 'sawtooth', vol: 0.05 });
  },
};

export const sound = {
  enabled: true,
  play(name) {
    if (!this.enabled) return;
    try {
      SOUNDS[name]?.();
    } catch {
      /* audio is optional */
    }
  },
};
