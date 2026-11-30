// Focus games: short rounds that train one sense each. Every game draws into a stage element and
// reports back through `api`: hud(text) for the status line, done(score, summary) when it ends,
// tone(freq, seconds) for the hearing game, sfx(name) for feedback sounds, and tier: the stage (1 to 10).
// A higher stage starts each game harder. start() returns a function that stops the game when the player leaves.

export const GAME_INFO = [
  {
    id: 'reflex',
    name: 'Reflex',
    sense: 'Reaction',
    color: '#22d3ee',
    icon: 'i-bolt',
    blurb: 'Tap the moment the pad lights up.',
    how: 'Five taps. Wait for the glow, then tap as fast as you can. Tapping early does not count.',
    fmt: (v) => `${Math.round(v)} ms`,
    unit: 'average',
  },
  {
    id: 'pattern',
    name: 'Pattern',
    sense: 'Memory',
    color: '#a78bfa',
    icon: 'i-grid',
    blurb: 'Remember which tiles flashed.',
    how: 'Some tiles light up for a moment. Tap the same ones. Each level adds a tile. You have three lives.',
    fmt: (v) => `Level ${v}`,
    unit: 'reached',
  },
  {
    id: 'ink',
    name: 'Ink',
    sense: 'Focus',
    color: '#f0abfc',
    icon: 'i-palette',
    blurb: 'Pick the colour, not the word.',
    how: 'A colour word appears in a coloured ink. Tap the ink colour and ignore what the word says. 30 seconds.',
    fmt: (v) => `${v} pts`,
    unit: 'in 30 s',
  },
  {
    id: 'hunt',
    name: 'Number hunt',
    sense: 'Vision',
    color: '#4ade80',
    icon: 'i-hash',
    blurb: 'Find 1 to 25 as fast as you can.',
    how: 'Tap the numbers in order, from 1 to 25. Keep your eyes on the centre and let your side vision find them. A wrong tap adds a second.',
    fmt: (v) => `${v.toFixed(1)} s`,
    unit: 'time',
  },
  {
    id: 'spot',
    name: 'Spot it',
    sense: 'Perception',
    color: '#fbbf24',
    icon: 'i-eye',
    blurb: 'Find the one tile that is a different shade.',
    how: 'One tile is a slightly different shade. Tap it. The grid grows and the difference shrinks. 45 seconds, three lives.',
    fmt: (v) => `${v} found`,
    unit: 'in 45 s',
  },
  {
    id: 'pitch',
    name: 'Pitch',
    sense: 'Hearing',
    color: '#fb923c',
    icon: 'i-wave',
    blurb: 'Is the second note higher or lower?',
    how: 'Listen to two notes, then say whether the second was higher or lower. They get closer every time you are right. Turn your sound on.',
    fmt: (v) => `${v} right`,
    unit: 'in a row',
  },
  {
    id: 'breathe',
    name: 'Breathe',
    sense: 'Calm',
    color: '#67e8f9',
    icon: 'i-wind',
    blurb: 'One minute of slow, even breathing.',
    how: 'Follow the circle: breathe in for 4, hold for 4, out for 4, hold for 4. Four rounds, about a minute.',
    fmt: (v) => `${v} breaths`,
    unit: 'slow breaths',
  },
];
export const gameInfo = (id) => GAME_INFO.find((g) => g.id === id);

/** What a stage adds, in a few words, for the intro screen. */
export function stageNote(id, tier) {
  switch (id) {
    case 'reflex':
      return tier >= 3 ? 'Watch out: a red decoy flash can appear. Do not tap it.' : 'Just you and the glow.';
    case 'pattern':
      return tier > 1 ? `You start at level ${patternStart(tier)} and the tiles flash for less time.` : 'You start at level 1.';
    case 'ink':
      return tier >= 7 ? 'The buttons move every turn and lose their colour dots.' : tier >= 4 ? 'The buttons move to new places every turn.' : 'The buttons stay put.';
    case 'hunt':
      return tier >= 7 ? 'Numbers come in mixed sizes, angles and colours.' : tier >= 4 ? 'Numbers come in mixed sizes and angles.' : 'Plain numbers in a 5 by 5 grid.';
    case 'spot':
      return tier > 1 ? 'The shades start closer together and the grid is bigger.' : 'The shades start far apart.';
    case 'pitch':
      return `The first two notes are ${pitchStart(tier).toFixed(1)}% apart.`;
    default:
      return '';
  }
}
const patternStart = (tier) => 1 + Math.floor((tier - 1) * 0.7);
const pitchStart = (tier) => 12 * Math.pow(0.86, tier - 1);

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (n) => Math.floor(Math.random() * n);
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const mmss = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `0:${String(t).padStart(2, '0')}`;
};

/** Timers and listeners that all stop together. */
function life() {
  const timers = new Set();
  const offs = [];
  let raf = 0;
  return {
    alive: true,
    later(fn, ms) {
      const t = setTimeout(() => {
        timers.delete(t);
        if (this.alive) fn();
      }, ms);
      timers.add(t);
      return t;
    },
    cancel(t) {
      clearTimeout(t);
      timers.delete(t);
    },
    on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      offs.push(() => target.removeEventListener(type, fn, opts));
    },
    frame(fn) {
      const loop = (t) => {
        if (!this.alive) return;
        if (fn(t) !== false) raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    },
    stop() {
      this.alive = false;
      timers.forEach(clearTimeout);
      timers.clear();
      offs.forEach((f) => f());
      cancelAnimationFrame(raf);
    },
  };
}

/** A countdown shown in the HUD and as a thin bar above the stage. Calls end() at zero. */
function countdown(L, stage, ms, onTick, end) {
  const bar = el('div', 'game__timebar');
  const fill = el('span');
  bar.append(fill);
  stage.prepend(bar);
  const t0 = performance.now();
  L.frame((t) => {
    const left = ms - (t - t0);
    fill.style.transform = `scaleX(${Math.max(0, left / ms)})`;
    onTick(left);
    if (left <= 0) {
      end();
      return false;
    }
    return true;
  });
}

/* ---------- Reflex: reaction time ---------- */
function reflex(stage, api) {
  const L = life();
  const ROUNDS = 5;
  const times = [];
  const pad = el('button', 'reflex');
  pad.type = 'button';
  const big = el('span', 'reflex__big');
  const small = el('span', 'reflex__small');
  pad.append(big, small);
  stage.append(pad);
  let mode = 'idle';
  let t0 = 0;
  let wait = 0;
  const tier = api.tier || 1;
  const decoyChance = tier >= 3 ? Math.min(0.4, 0.1 + (tier - 3) * 0.045) : 0;
  const hud = () => api.hud(`Tap ${Math.min(times.length + 1, ROUNDS)} of ${ROUNDS}`);
  function arm() {
    mode = 'wait';
    pad.className = 'reflex is-wait';
    big.textContent = 'Wait for the glow';
    small.textContent = 'Keep your finger ready';
    hud();
    const go = () => {
      mode = 'go';
      pad.className = 'reflex is-go';
      big.textContent = 'Tap!';
      small.textContent = '';
      t0 = performance.now();
    };
    wait = L.later(() => {
      if (Math.random() >= decoyChance) return go();
      // a decoy: red, not the glow. Hold still, and the real one follows.
      mode = 'decoy';
      pad.className = 'reflex is-decoy';
      big.textContent = 'Not this one';
      small.textContent = '';
      wait = L.later(() => {
        mode = 'wait';
        pad.className = 'reflex is-wait';
        big.textContent = 'Wait for the glow';
        wait = L.later(go, rand(500, 1500));
      }, 650);
    }, rand(1000, 3200));
  }
  function hit(e) {
    e.preventDefault();
    if (mode === 'wait' || mode === 'decoy') {
      L.cancel(wait);
      const decoy = mode === 'decoy';
      mode = 'early';
      pad.className = 'reflex is-early';
      big.textContent = decoy ? 'That was a decoy' : 'Too soon';
      small.textContent = decoy ? 'Only the glow counts. Try again.' : 'That one does not count. Wait for the glow.';
      api.sfx('error');
      L.later(arm, 1100);
    } else if (mode === 'go') {
      const rt = Math.round(performance.now() - t0);
      times.push(rt);
      mode = 'shown';
      pad.className = 'reflex is-done';
      big.textContent = `${rt} ms`;
      small.textContent = rt < 250 ? 'Lightning.' : rt < 320 ? 'Sharp.' : rt < 420 ? 'Good.' : 'Keep at it.';
      api.sfx('click');
      if (times.length >= ROUNDS) {
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        L.later(() => api.done(Math.round(avg), `Average of ${ROUNDS} taps. Fastest: ${Math.min(...times)} ms.`), 800);
      } else L.later(arm, 900);
    }
  }
  L.on(pad, 'pointerdown', hit);
  L.on(pad, 'keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') hit(e);
  });
  L.on(pad, 'click', (e) => e.preventDefault());
  pad.focus({ preventScroll: true });
  arm();
  return () => L.stop();
}

/* ---------- Pattern: visual memory ---------- */
function pattern(stage, api) {
  const L = life();
  const tier = api.tier || 1;
  let level = patternStart(tier);
  const flash = 1 - (tier - 1) * 0.04;
  let lives = 3;
  const grid = el('div', 'cells');
  stage.append(grid);
  const hud = (extra = '') => api.hud(`Level ${level} · ${'●'.repeat(lives)}${'○'.repeat(3 - lives)} lives${extra}`);
  function round() {
    const n = level < 3 ? 3 : level < 7 ? 4 : 5;
    const count = Math.min(n * n - 2, level + 2);
    const pick = new Set(shuffle([...Array(n * n).keys()]).slice(0, count));
    grid.style.setProperty('--n', n);
    grid.replaceChildren();
    const cells = [...Array(n * n).keys()].map((i) => {
      const b = el('button', 'cell');
      b.type = 'button';
      b.disabled = true;
      b.setAttribute('aria-label', `Tile ${i + 1}`);
      b.dataset.i = i;
      grid.append(b);
      return b;
    });
    let found = 0;
    let open = false;
    hud(' · watch');
    L.later(() => pick.forEach((i) => cells[i].classList.add('is-lit')), 350);
    L.later(() => {
      pick.forEach((i) => cells[i].classList.remove('is-lit'));
      cells.forEach((c) => (c.disabled = false));
      open = true;
      hud(' · your turn');
      cells[0].focus({ preventScroll: true });
    }, 350 + Math.round((800 + count * 140) * flash));
    grid.onclick = (e) => {
      const b = e.target.closest('.cell');
      if (!b || !open || b.classList.contains('is-hit')) return;
      const i = Number(b.dataset.i);
      if (pick.has(i)) {
        b.classList.add('is-hit');
        api.sfx('click');
        found += 1;
        if (found === count) {
          open = false;
          api.sfx('add');
          grid.classList.add('is-clear');
          level += 1;
          L.later(() => {
            grid.classList.remove('is-clear');
            round();
          }, 650);
        }
      } else {
        open = false;
        b.classList.add('is-miss');
        api.sfx('error');
        lives -= 1;
        pick.forEach((k) => cells[k].classList.contains('is-hit') || cells[k].classList.add('is-show'));
        hud();
        L.later(() => {
          if (lives <= 0) api.done(level - 1, level > 1 ? `You got up to level ${level - 1}, with ${level + 1} tiles at once.` : 'Nothing cleared this time. Try again.');
          else round();
        }, 1100);
      }
    };
  }
  round();
  return () => {
    grid.onclick = null;
    L.stop();
  };
}

/* ---------- Ink: colour-word interference ---------- */
const INKS = [
  { name: 'Red', c: '#fb7185' },
  { name: 'Blue', c: '#60a5fa' },
  { name: 'Green', c: '#4ade80' },
  { name: 'Yellow', c: '#facc15' },
];
function ink(stage, api) {
  const L = life();
  const tier = api.tier || 1;
  const same = Math.max(0.08, 0.27 - tier * 0.02);
  const MS = 30000;
  let right = 0;
  let wrong = 0;
  let answer = 0;
  let over = false;
  const word = el('p', 'ink__word');
  word.setAttribute('aria-live', 'off');
  const btns = el('div', 'ink__btns');
  INKS.forEach((k, i) => {
    const b = el('button', 'ink__btn');
    b.type = 'button';
    b.dataset.i = i;
    b.style.setProperty('--c', k.c);
    b.append(el('span', 'ink__sw'), el('span', null, k.name), el('kbd', null, String(i + 1)));
    btns.append(b);
  });
  if (tier >= 7) btns.classList.add('is-plain');
  stage.append(word, btns);
  let last = -1;
  function next() {
    let w;
    do {
      w = randInt(4);
      answer = Math.random() < same ? w : (w + 1 + randInt(3)) % 4;
    } while (w * 4 + answer === last);
    last = w * 4 + answer;
    word.textContent = INKS[w].name.toUpperCase();
    word.style.color = INKS[answer].c;
    word.setAttribute('aria-label', `The word ${INKS[w].name} in ${INKS[answer].name} ink`);
    word.classList.remove('is-pop');
    void word.offsetWidth;
    word.classList.add('is-pop');
    if (tier >= 4) shuffle([...btns.children]).forEach((b) => btns.append(b));
  }
  function pickIt(i) {
    if (over) return;
    if (i === answer) {
      right += 1;
      api.sfx('click');
    } else {
      wrong += 1;
      api.sfx('error');
      stage.classList.remove('is-wrong');
      void stage.offsetWidth;
      stage.classList.add('is-wrong');
    }
    next();
  }
  L.on(btns, 'click', (e) => {
    const b = e.target.closest('.ink__btn');
    if (b) pickIt(Number(b.dataset.i));
  });
  L.on(window, 'keydown', (e) => {
    const k = Number(e.key);
    if (k >= 1 && k <= 4) pickIt(k - 1);
  });
  next();
  countdown(
    L,
    stage,
    MS,
    (left) => api.hud(`${mmss(left)} · ${right - wrong} points`),
    () => {
      over = true;
      api.done(Math.max(0, right - wrong), `${right} right and ${wrong} wrong in 30 seconds.`);
    },
  );
  return () => L.stop();
}

/* ---------- Number hunt: visual search ---------- */
function hunt(stage, api) {
  const L = life();
  const N = 25;
  let next = 1;
  let misses = 0;
  const grid = el('div', 'cells cells--nums');
  grid.style.setProperty('--n', 5);
  const tier = api.tier || 1;
  shuffle([...Array(N).keys()].map((i) => i + 1)).forEach((v) => {
    const b = el('button', 'cell cell--num');
    b.type = 'button';
    b.dataset.v = v;
    b.setAttribute('aria-label', String(v));
    const t = el('span', 'cell__n', String(v));
    if (tier >= 4) t.style.transform = `rotate(${Math.round(rand(-30, 30))}deg) scale(${rand(0.75, 1.4).toFixed(2)})`;
    if (tier >= 7) b.style.setProperty('--tint', `hsl(${randInt(360)} 70% 60% / 0.16)`);
    b.append(t);
    grid.append(b);
  });
  stage.append(grid);
  const t0 = performance.now();
  const secs = () => (performance.now() - t0) / 1000 + misses;
  L.frame(() => {
    api.hud(`Find ${Math.min(next, N)} · ${secs().toFixed(1)} s${misses ? ` (${misses} miss${misses === 1 ? '' : 'es'})` : ''}`);
    return next <= N;
  });
  L.on(grid, 'click', (e) => {
    const b = e.target.closest('.cell');
    if (!b || b.classList.contains('is-hit') || next > N) return;
    if (Number(b.dataset.v) === next) {
      b.classList.add('is-hit');
      next += 1;
      api.sfx('click');
      if (next > N) {
        const s = Math.min(999, Math.round(secs() * 10) / 10);
        api.done(s, misses ? `All 25 found, with ${misses} wrong tap${misses === 1 ? '' : 's'} (+1 s each).` : 'All 25 found without a wrong tap.');
      }
    } else {
      misses += 1;
      api.sfx('error');
      b.classList.remove('is-miss');
      void b.offsetWidth;
      b.classList.add('is-miss');
    }
  });
  return () => L.stop();
}

/* ---------- Spot it: colour discrimination ---------- */
function spot(stage, api) {
  const L = life();
  const boost = ((api.tier || 1) - 1) * 1.5;
  let level = 1;
  let lives = 3;
  let over = false;
  const grid = el('div', 'cells cells--spot');
  stage.append(grid);
  function round() {
    const n = Math.min(8, 2 + Math.floor((level + boost + 1) / 2.4));
    const diff = Math.max(1.6, 20 - (level + boost) * 1.35);
    const hue = randInt(360);
    const sat = rand(45, 70);
    const lig = rand(42, 58);
    const odd = randInt(n * n);
    const sign = lig > 50 ? -1 : 1;
    grid.style.setProperty('--n', n);
    grid.replaceChildren(
      ...[...Array(n * n).keys()].map((i) => {
        const b = el('button', 'cell cell--spot');
        b.type = 'button';
        b.dataset.odd = String(i === odd);
        b.setAttribute('aria-label', `Tile ${i + 1}`);
        b.style.background = `hsl(${hue} ${sat}% ${i === odd ? lig + sign * diff : lig}%)`;
        return b;
      }),
    );
  }
  L.on(grid, 'click', (e) => {
    const b = e.target.closest('.cell');
    if (!b || over) return;
    if (b.dataset.odd === 'true') {
      level += 1;
      api.sfx('click');
      round();
    } else {
      lives -= 1;
      api.sfx('error');
      grid.querySelector('[data-odd="true"]').classList.add('is-show');
      if (lives <= 0) finish();
      else {
        over = true;
        L.later(() => {
          if (over === 'done') return;
          over = false;
          round();
        }, 700);
      }
    }
  });
  function finish() {
    if (over === 'done') return;
    over = 'done';
    api.done(level - 1, `You found ${level - 1} odd tile${level === 2 ? '' : 's'}. The last ones were only a few shades apart.`);
  }
  round();
  countdown(
    L,
    stage,
    45000,
    (left) => api.hud(`${mmss(left)} · ${level - 1} found · ${'●'.repeat(lives)}${'○'.repeat(3 - lives)}`),
    finish,
  );
  return () => L.stop();
}

/* ---------- Pitch: hearing ---------- */
function pitch(stage, api) {
  const L = life();
  let lives = 3;
  let score = 0;
  const start = pitchStart(api.tier || 1);
  let pct = start;
  let finest = null;
  let up = true;
  let base = 440;
  let busy = false;
  const wave = el('div', 'pitch__wave');
  for (let i = 0; i < 5; i += 1) wave.append(el('span'));
  const msg = el('p', 'pitch__msg', 'Listen…');
  const row = el('div', 'pitch__btns');
  const lower = el('button', 'btn btn--soft btn--lg', 'Lower');
  const higher = el('button', 'btn btn--soft btn--lg', 'Higher');
  const again = el('button', 'link-btn', 'Play the notes again');
  [lower, higher].forEach((b) => (b.type = 'button'));
  again.type = 'button';
  lower.prepend(el('span', 'pitch__arrow', '↓'));
  higher.prepend(el('span', 'pitch__arrow', '↑'));
  row.append(lower, higher);
  stage.append(wave, msg, row, again);
  const hud = () => api.hud(`${score} right · ${'●'.repeat(lives)}${'○'.repeat(3 - lives)} · ${pct.toFixed(1)}% apart`);
  function play() {
    busy = true;
    [lower, higher, again].forEach((b) => (b.disabled = true));
    msg.textContent = 'Listen…';
    const second = base * (up ? 1 + pct / 100 : 1 / (1 + pct / 100));
    wave.className = 'pitch__wave is-a';
    api.tone(base, 0.5);
    L.later(() => {
      wave.className = 'pitch__wave is-b';
      api.tone(second, 0.5);
    }, 750);
    L.later(() => {
      wave.className = 'pitch__wave';
      busy = false;
      [lower, higher, again].forEach((b) => (b.disabled = false));
      msg.textContent = 'Was the second note higher or lower?';
    }, 1400);
  }
  function round() {
    base = rand(300, 620);
    up = Math.random() < 0.5;
    hud();
    play();
  }
  function answer(saidUp) {
    if (busy) return;
    busy = true;
    if (saidUp === up) {
      score += 1;
      finest = finest == null ? pct : Math.min(finest, pct);
      msg.textContent = `Right, it was ${up ? 'higher' : 'lower'}.`;
      api.sfx('add');
      pct = Math.max(0.3, pct * 0.78);
    } else {
      lives -= 1;
      msg.textContent = `It was ${up ? 'higher' : 'lower'}.`;
      api.sfx('error');
      pct = Math.min(start, pct * 1.35);
    }
    hud();
    L.later(() => {
      if (lives <= 0) api.done(score, finest != null ? `The closest notes you told apart were ${finest.toFixed(1)}% apart.` : 'Those were tricky. Try again with headphones.');
      else round();
    }, 900);
  }
  L.on(lower, 'click', () => answer(false));
  L.on(higher, 'click', () => answer(true));
  L.on(again, 'click', () => !busy && play());
  L.on(window, 'keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') answer(true);
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') answer(false);
  });
  round();
  return () => L.stop();
}

/* ---------- Breathe: box breathing ---------- */
function breathe(stage, api) {
  const L = life();
  const ROUNDS = 4;
  const PHASES = [
    ['Breathe in', 'is-in'],
    ['Hold', 'is-hold-in'],
    ['Breathe out', 'is-out'],
    ['Hold', 'is-hold-out'],
  ];
  const wrap = el('div', 'breath');
  const orb = el('div', 'breath__orb');
  const word = el('p', 'breath__word');
  const count = el('p', 'breath__count');
  orb.append(word, count);
  wrap.append(orb);
  stage.append(wrap);
  let r = 0;
  let p = 0;
  function phase() {
    const [label, cls] = PHASES[p];
    orb.className = `breath__orb ${cls}`;
    word.textContent = label;
    api.hud(`Round ${r + 1} of ${ROUNDS}`);
    if (p === 0) api.tone(392, 0.6, { vol: 0.05, soft: true });
    if (p === 2) api.tone(294, 0.6, { vol: 0.05, soft: true });
    let n = 4;
    count.textContent = String(n);
    const tick = () => {
      n -= 1;
      if (n > 0) {
        count.textContent = String(n);
        L.later(tick, 1000);
        return;
      }
      p += 1;
      if (p === PHASES.length) {
        p = 0;
        r += 1;
      }
      if (r >= ROUNDS) api.done(ROUNDS, 'Four slow, even breaths. Slow breathing like this helps your body settle.');
      else phase();
    };
    L.later(tick, 1000);
  }
  phase();
  return () => L.stop();
}

const GAMES = { reflex, pattern, ink, hunt, spot, pitch, breathe };

export function startGame(id, stage, api) {
  stage.replaceChildren();
  stage.className = `game__stage game__stage--${id}`;
  return GAMES[id](stage, api);
}
