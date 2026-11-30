import * as L from './logic.js';
import { avatarSVG } from './avatar.js';
import { fx, sound, calm, note } from './fx.js';
import { GAME_INFO, gameInfo, startGame, stageNote } from './games.js';
import { glow } from './glow.js';
import { loadModel, measure, toParams, median, sampleColors, shapeSample, buildMesh, meshRatios } from './scan.js';
import { loadPhoto, savePhoto, deletePhoto, renderPhoto, capturePhoto, sharpness } from './photo.js';

const KEY = 'levelup-daily-v2';
const OLD_KEY = 'levelup-daily';
const SVG_NS = 'http://www.w3.org/2000/svg';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.filter((k) => k != null && k !== false));
  return n;
}

function icon(id, cls = 'ic') {
  const s = document.createElementNS(SVG_NS, 'svg');
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS(SVG_NS, 'use');
  u.setAttribute('href', `#${id}`);
  s.append(u);
  return s;
}

const CAT_ICON = { study: 'i-study', workout: 'i-workout', skill: 'i-skill', read: 'i-read', health: 'i-health' };
const ACH_ICON = {
  first: 'i-flag', q10: 'i-check', q50: 'i-skill', q100: 'i-trophy',
  streak3: 'i-flame', streak7: 'i-flame', streak30: 'i-flame',
  perfect: 'i-star', hard5: 'i-bolt', lvl5: 'i-shield', lvl10: 'i-shield',
  balanced: 'i-penta', early: 'i-sun', owl: 'i-moon', shopper: 'i-bag', goal1: 'i-target', journal7: 'i-journal',
  hydrated: 'i-drop', rested: 'i-moon', glow: 'i-sparkle', chiselled: 'i-workout',
  focus1: 'i-focus', sharp7: 'i-eye', unhooked: 'i-bolt', stage5: 'i-grid', mastermind: 'i-star',
};
const SKINS = ['#ffe3cf', '#f3cfb3', '#e5b48f', '#c99470', '#a8714d', '#865637', '#5e3a25'];
const HAIR_COLORS = ['#141011', '#2b2236', '#4a3022', '#7a5232', '#b98446', '#e0b25a', '#d9dce8', '#a8432f'];
const EYE_COLORS = ['#2e1c12', '#5b3a24', '#7a5a2e', '#4f7a9a', '#5d8a5a', '#6b7280'];
const OUTFITS = ['#6d5dfc', '#2f9e8f', '#e0584f', '#e39b2d', '#3b82f6', '#d14d9a', '#3c4466', '#4caf50'];
const HAIR_LABEL = { short: 'Short', sidepart: 'Side part', curly: 'Curly', long: 'Long', bun: 'Bun', buzz: 'Buzz cut', bald: 'Bald' };
const FACIAL_LABEL = { none: 'None', stubble: 'Stubble', mustache: 'Moustache', beard: 'Beard' };
const FACE_LABEL = { oval: 'Oval', round: 'Round', square: 'Square', heart: 'Heart', long: 'Long' };
const SWATCH_NAME = { skin: 'skin tone', hairColor: 'hair colour', outfit: 'outfit colour', eyeColor: 'eye colour' };
const KIND_LABEL = { accessory: 'Headgear', backdrop: 'Backdrop', pet: 'Companion' };
const FREE_LABEL = { accessory: 'None', backdrop: 'Night', pet: 'None' };

/* ---------- storage ---------- */

const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  },
};

function readJSON(k) {
  try {
    return JSON.parse(store.get(k));
  } catch {
    return null;
  }
}

function load() {
  const today = L.dayKey();
  let raw = readJSON(KEY);
  let migrated = false;
  if (!raw) {
    const old = readJSON(OLD_KEY);
    if (old && (old.character || old.tasks)) {
      raw = old;
      migrated = true;
    }
  }
  const s = L.normalize(raw, today);
  L.rollover(s, today);
  return { s, migrated };
}

const loaded = load();
let state = loaded.s;
let saveWarned = false;

function save() {
  if (!store.set(KEY, JSON.stringify(state)) && !saveWarned) {
    saveWarned = true;
    toast({
      title: "Progress can't be saved here",
      body: 'This browser is blocking storage (a private window?). Your progress lasts until you close the tab.',
      kind: 'warn',
      timeout: 8000,
    });
  }
}

sound.enabled = state.settings.sound;
glow.set(state.settings.effects);

/* ---------- small helpers ---------- */

const shown = { level: state.level, xp: state.xp, gold: state.gold };
let filter = 'all';
let radarVals = L.STATS.map(() => 0);
let undoState = null;

function announce(msg) {
  const a = $('#announcer');
  a.textContent = '';
  requestAnimationFrame(() => {
    a.textContent = msg;
  });
}

const cond = () => L.conditions(state);

/** Draws a portrait into el, skipping the work when nothing it shows has changed. */
function setAvatar(el, hero, opts = {}) {
  const key = JSON.stringify([hero, opts.cond, opts.label, opts.still]);
  if (el._avKey === key) return false;
  el._avKey = key;
  el.innerHTML = avatarSVG(hero, opts);
  return true;
}
const fmtHours = (v) => `${Number.isInteger(v) ? v : v.toFixed(1)} h`;

function streakNow() {
  return L.computeStreak(state.history, state.day);
}

function classCat(cls = state.hero.cls) {
  return L.CATEGORIES[L.CLASSES[cls].category];
}

function applyAccent() {
  // the light theme keeps one accent colour for every class
}

/** Your photo with today's habits applied, or your initial until you take one. */
function showPortrait(el, name, c = cond()) {
  el.classList.toggle('is-photo', !!photo);
  if (photo) {
    showPhoto(el, c, '');
    return;
  }
  el._want = null;
  const ch = (name || '').trim().charAt(0).toUpperCase() || '?';
  const mono = el.querySelector(':scope > .mono');
  if (mono && mono.textContent === ch) return;
  el.replaceChildren(h('span', { class: 'mono', 'aria-hidden': 'true', text: ch }));
}

function cheer() {
  const svg = $('#heroAvatar .avatar-svg');
  if (svg && !calm()) fx.replay(svg, 'is-cheer', 900);
}

/* ---------- toasts ---------- */

const pendingToasts = [];

function toast(opts) {
  if ($('#levelDialog')?.open || $('#gameDialog')?.open) {
    pendingToasts.push(opts);
    return () => {};
  }
  const { title, body, icon: ic, kind = 'info', action, timeout = 4500 } = opts;
  const t = h('div', { class: `toast toast--${kind}` });
  if (ic) t.append(h('span', { class: 'toast__icon' }, icon(ic)));
  t.append(h('div', { class: 'toast__text' }, h('p', { class: 'toast__title', text: title }), body ? h('p', { class: 'toast__body', text: body }) : null));
  let timer = 0;
  const dismiss = () => {
    clearTimeout(timer);
    if (!t.isConnected || t.classList.contains('is-leaving')) return;
    t.classList.add('is-leaving');
    setTimeout(() => t.remove(), calm() ? 0 : 260);
  };
  if (action) {
    t.append(
      h('button', {
        class: 'toast__action',
        type: 'button',
        text: action.label,
        onclick: () => {
          action.fn();
          dismiss();
        },
      }),
    );
  }
  t.append(h('button', { class: 'toast__close', type: 'button', 'aria-label': 'Dismiss', onclick: dismiss }, icon('i-close')));
  const box = $('#toasts');
  box.append(t);
  while (box.children.length > 4) box.firstElementChild.remove();
  timer = setTimeout(dismiss, timeout);
  t.addEventListener('mouseenter', () => clearTimeout(timer));
  t.addEventListener('mouseleave', () => {
    timer = setTimeout(dismiss, 2000);
  });
  t.addEventListener('focusin', () => clearTimeout(timer));
  return dismiss;
}

function flushToasts() {
  pendingToasts.splice(0).forEach((opts, i) => setTimeout(() => toast(opts), i * 250));
}

function achievementToast(a) {
  toast({ title: 'Achievement unlocked', body: `${a.name}: ${a.desc}`, icon: ACH_ICON[a.id], kind: 'ach', timeout: 5500 });
  sound.play('achievement');
  const badge = $(`#badges [data-ach="${a.id}"]`);
  if (badge) fx.replay(badge, 'just-unlocked', 1600);
}

/* ---------- undo ---------- */

function offerUndo(snapshot, opts) {
  undoState?.dismiss();
  const entry = { snapshot };
  entry.dismiss = toast({ ...opts, action: { label: 'Undo', fn: () => undo(entry) }, timeout: 7000 });
  undoState = entry;
}

function undo(entry = undoState) {
  if (!entry || entry !== undoState) return;
  undoState = null;
  entry.dismiss?.();
  state = entry.snapshot;
  save();
  renderAll();
  sound.play('undo');
  announce('Undone.');
}

/* ---------- rendering ---------- */

function renderHeader() {
  $('#todayLabel').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const btn = $('#soundBtn');
  btn.setAttribute('aria-pressed', String(sound.enabled));
  btn.querySelector('use').setAttribute('href', sound.enabled ? '#i-sound' : '#i-mute');
}

function renderHero() {
  const hero = state.hero;
  const cls = L.CLASSES[hero.cls];
  for (const el of [$('#heroAvatar'), $('#miniMe')]) showPortrait(el, hero.name);
  $('#profilePhotoText').textContent = photo ? 'New photo' : 'Add photo';
  const hr = new Date().getHours();
  $('#greetWord').textContent = hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  $('#greetName').textContent = hero.name;
  $('#heroAvatar').setAttribute('aria-label', `${hero.name}, level ${state.level} ${cls.label}. Edit your profile`);
  $('#heroName').textContent = hero.name;
  $('#heroClass').textContent = cls.label;
  $('#heroTitle').textContent = L.titleFor(state.level);
  $('#heroPerk').textContent = `Class perk: +${L.CLASS_BONUS * 100}% XP on ${classCat().label} quests`;
  applyAccent();
  renderLevel();
  renderStreak();
  renderGold();
}

function renderLevel() {
  const need = L.xpToNext(state.level);
  const pct = Math.min(100, Math.round((state.xp / need) * 100));
  const bar = $('#xpFill');
  const wrap = $('#xpBar');
  wrap.setAttribute('aria-valuemax', String(need));
  wrap.setAttribute('aria-valuenow', String(state.xp));
  wrap.setAttribute('aria-valuetext', `${state.xp} of ${need} XP to level ${state.level + 1}`);
  const levelled = state.level > shown.level;
  if (levelled && !calm()) {
    bar.style.width = '100%';
    setTimeout(() => {
      bar.classList.add('no-anim');
      bar.style.width = '0%';
      void bar.offsetWidth;
      bar.classList.remove('no-anim');
      bar.style.width = `${pct}%`;
    }, 650);
    fx.replay($('#levelBadge'), 'pop', 900);
  } else {
    bar.style.width = `${pct}%`;
  }
  fx.countUp($('#levelNum'), shown.level, state.level, 500);
  $('#xpText').textContent = `${state.xp} / ${need} XP`;
  $('#miniLevel').textContent = String(state.level);
  $('#miniXp').style.width = `${pct}%`;
  $('#xpNext').textContent = `${need - state.xp} to level ${state.level + 1}`;
  $('#heroTitle').textContent = L.titleFor(state.level);
  shown.level = state.level;
  shown.xp = state.xp;
}

function renderGold() {
  fx.countUp($('#goldValue'), shown.gold, state.gold, 600);
  fx.countUp($('#goldVal2'), shown.gold, state.gold, 600);
  shown.gold = state.gold;
}

function renderStreak() {
  const streak = streakNow();
  $('#streakVal').textContent = String(streak);
  $('#streakUnit').textContent = streak === 1 ? 'day' : 'days';
  $('#streakStat').classList.toggle('is-lit', streak > 0);
  const doneToday = (state.history[state.day]?.done || 0) > 0;
  $('#streakStat').title = streak > 0 && !doneToday ? 'Finish a quest today to keep your streak going' : 'Days in a row with at least one quest done';
  $('#streakStat').classList.toggle('is-at-risk', streak > 0 && !doneToday);
  const bonus = Math.round(L.streakBonus(streak) * 100);
  $('#bonusVal').textContent = `+${bonus}%`;
  $('#bonusVal').title = 'Streak bonus: +2% XP for each day in a row, up to +20%';
}

function renderToday() {
  const total = state.quests.length;
  const done = state.quests.filter((q) => q.done).length;
  const xpToday = state.history[state.day]?.xp || 0;
  $('#todayCount').textContent = `${done}/${total}`;
  const C = 2 * Math.PI * 26;
  const ring = $('#ringFill');
  ring.style.strokeDasharray = `${C}`;
  ring.style.strokeDashoffset = `${C * (1 - (total ? done / total : 0))}`;
  $('.ring').classList.toggle('is-full', total > 0 && done === total);
  $('#todaySummary').textContent = !total
    ? 'No quests yet. Add your first one below.'
    : done === total
      ? `All ${total} done · ${xpToday} XP earned today`
      : `${done} of ${total} done · ${xpToday} XP earned today`;
  $('#allDone').hidden = !(total > 0 && done === total);
}

function renderFilters() {
  const counts = {};
  for (const q of state.quests) counts[q.category] = (counts[q.category] || 0) + 1;
  if (filter !== 'all' && !counts[filter]) filter = 'all';
  const items = [['all', 'All', state.quests.length, null]];
  for (const [k, c] of Object.entries(L.CATEGORIES)) if (counts[k]) items.push([k, c.label, counts[k], c.color]);
  $('#filters').replaceChildren(
    ...items.map(([k, label, n, color]) =>
      h(
        'button',
        { type: 'button', class: 'filter', 'data-filter': k, 'aria-pressed': String(filter === k), style: color ? `--c:${color}` : null },
        label,
        h('span', { class: 'filter__n', text: String(n) }),
      ),
    ),
  );
}

function questItem(q, streak) {
  const li = $('#questTpl').content.firstElementChild.cloneNode(true);
  const cat = L.CATEGORIES[q.category];
  li.dataset.id = q.id;
  li.style.setProperty('--c', cat.color);
  li.classList.toggle('is-done', q.done);
  $('.quest__name', li).textContent = q.name;
  const meta = $('.quest__meta', li);
  meta.textContent = [cat.label, L.DIFFICULTY[q.difficulty].label, q.repeat === 'daily' ? 'Daily' : 'One-time'].join(' · ');
  const reward = $('.quest__reward', li);
  if (q.done) {
    reward.textContent = `+${q.earned} XP`;
    reward.classList.add('is-earned');
  } else {
    const r = L.rewardFor(q, state.hero, streak);
    reward.textContent = `+${r.xp} XP`;
    if (r.bonus > 0) {
      reward.classList.add('has-bonus');
      reward.title = `Includes a +${Math.round(r.bonus * 100)}% bonus`;
    }
  }
  const check = $('.quest__check', li);
  check.setAttribute('aria-label', q.done ? `${q.name}: done` : `Complete quest: ${q.name}`);
  if (q.done) check.setAttribute('aria-disabled', 'true');
  $('[data-act="edit"]', li).setAttribute('aria-label', `Edit ${q.name}`);
  $('[data-act="delete"]', li).setAttribute('aria-label', `Delete ${q.name}`);
  return li;
}

/** Re-renders the list and slides items from their old positions to their new ones (FLIP). */
function renderQuests({ focusId = null, animateNew = true } = {}) {
  const list = $('#questList');
  const before = new Map($$('.quest', list).map((el) => [el.dataset.id, el.getBoundingClientRect()]));
  const firstRender = before.size === 0 && !list.dataset.ready;
  list.dataset.ready = '1';

  const order = [...state.quests.filter((q) => !q.done), ...state.quests.filter((q) => q.done)];
  const visible = order.filter((q) => (filter === 'all' || q.category === filter) && (status === 'all' || q.done === (status === 'done')));
  const nDone = state.quests.filter((q) => q.done).length;
  $('#cntPending').textContent = String(state.quests.length - nDone);
  $('#cntDone').textContent = String(nDone);
  $('#cntAll').textContent = String(state.quests.length);
  $('#emptyText').textContent = !state.quests.length
    ? 'Nothing here yet. Add a task above.'
    : status === 'pending'
      ? 'Nothing pending. Everything is done for today.'
      : status === 'done'
        ? 'Nothing finished yet today.'
        : 'No tasks in this category.';
  const streak = streakNow();
  list.replaceChildren(...visible.map((q) => questItem(q, streak)));

  if (!calm()) {
    $$('.quest', list).forEach((el, i) => {
      const old = before.get(el.dataset.id);
      if (!old) {
        if (animateNew) {
          el.style.setProperty('--i', String(firstRender ? i : 0));
          el.classList.add('is-new');
        }
        return;
      }
      const dy = old.top - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) {
        el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    });
  }
  $('#emptyState').hidden = visible.length > 0;
  renderFilters();
  renderHome();
  if (focusId) $(`.quest[data-id="${focusId}"] .quest__check`)?.focus();
}

function buildRadar() {
  const svg = $('#radar');
  const C = { x: 120, y: 118 };
  const R = 78;
  const pt = (i, r) => {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    return [C.x + r * Math.cos(a), C.y + r * Math.sin(a)];
  };
  const ns = (tag, attrs) => {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const grid = ns('g', { class: 'radar__grid' });
  for (const f of [0.25, 0.5, 0.75, 1]) {
    grid.append(ns('polygon', { points: L.STATS.map((_, i) => pt(i, R * f).join(',')).join(' ') }));
  }
  L.STATS.forEach((_, i) => {
    const [x, y] = pt(i, R);
    grid.append(ns('line', { x1: C.x, y1: C.y, x2: x, y2: y }));
  });
  const area = ns('polygon', { class: 'radar__area', id: 'radarArea', points: '' });
  const dots = ns('g', { class: 'radar__dots', id: 'radarDots' });
  const labels = ns('g', { class: 'radar__labels' });
  L.STATS.forEach((k, i) => {
    const [x, y] = pt(i, R + 22);
    const t = ns('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'data-stat': k });
    const name = ns('tspan', { class: 'radar__name', x, dy: '-0.45em' });
    name.textContent = L.STAT_LABEL[k];
    const val = ns('tspan', { class: 'radar__val', x, dy: '1.15em', style: `fill:${Object.values(L.CATEGORIES).find((c) => c.stat === k).color}` });
    val.textContent = '0';
    t.append(name, val);
    labels.append(t);
    dots.append(ns('circle', { r: 3.2, cx: C.x, cy: C.y }));
  });
  svg.append(grid, area, dots, labels);
  svg._pt = pt;
  svg._R = R;
}

function drawRadar(vals, max) {
  const svg = $('#radar');
  const pts = vals.map((v, i) => svg._pt(i, svg._R * Math.min(1, v / max)));
  $('#radarArea').setAttribute('points', pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '));
  $$('#radarDots circle').forEach((c, i) => {
    c.setAttribute('cx', pts[i][0].toFixed(1));
    c.setAttribute('cy', pts[i][1].toFixed(1));
  });
}

function renderStats() {
  const target = L.STATS.map((k) => state.stats[k]);
  const max = Math.max(10, Math.ceil(Math.max(...target) / 5) * 5);
  L.STATS.forEach((k) => {
    $(`#radar [data-stat="${k}"] .radar__val`).textContent = String(state.stats[k]);
  });
  $('#radar').setAttribute('aria-label', `Your stats: ${L.STATS.map((k) => `${L.STAT_LABEL[k]} ${state.stats[k]}`).join(', ')}`);
  const from = [...radarVals];
  radarVals = target;
  if (calm()) {
    drawRadar(target, max);
  } else {
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 700);
      const e = 1 - Math.pow(1 - p, 3);
      drawRadar(from.map((f, i) => f + (target[i] - f) * e), max);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  $('#tCompleted').textContent = String(state.counters.completed);
  $('#tBest').textContent = String(state.bestStreak);
  $('#tTotalXp').textContent = state.totalXp.toLocaleString();
  $('#tPerfect').textContent = String(state.counters.perfect);
  renderWorthy();
}

const VERDICT = {
  earned: ['Earned', (c) => `Your week backs it up. You are a real ${c.title}.`],
  close: ['Almost', (c) => { const m = c.checks.find((x) => !x.ok); return `${c.title} is nearly backed up. ${m.label}: ${m.need - m.value} more to go.`; }],
  slipping: ['Prove it', (c) => `Your level says ${c.title}, but this week does not back it up yet. Hit the marks below to prove it.`],
};

/** Is the title earned? A straight answer from the last seven days. */
function renderWorthy() {
  const c = L.titleCheck(state);
  const [word, line] = VERDICT[c.verdict];
  $('#worthyTitle').textContent = `Are you worthy of "${c.title}"?`;
  const v = $('#worthyVerdict');
  v.textContent = word;
  v.className = `worthy__verdict is-${c.verdict}`;
  $('#worthySub').textContent = `${line(c)} Level ${c.level} asks for more each week as you climb. Brain rank: ${c.rank.name}.`;
  $('#worthyChecks').replaceChildren(
    ...c.checks.map((x) =>
      h(
        'li',
        { class: `worthy__check${x.ok ? ' is-ok' : ''}` },
        h('span', { class: 'worthy__mark' }, icon(x.ok ? 'i-check' : 'i-close')),
        h('span', { class: 'worthy__label', text: x.label }),
        h('span', { class: 'worthy__num', text: `${x.value} / ${x.need}` }),
        h('span', { class: 'worthy__bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, Math.round((x.value / x.need) * 100))}%` })),
      ),
    ),
  );
}

function renderHeatmap() {
  const WEEKS = 17;
  const today = state.day;
  const [y, m, d] = today.split('-').map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // Monday = 0
  const start = L.addDays(today, -dow - 7 * (WEEKS - 1));
  const fmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'short' });
  const grid = $('#heatmap');
  const months = h('div', { class: 'heatmap__months' });
  const cells = h('div', { class: 'heatmap__cells' });
  let lastMonth = -1;
  let activeDays = 0;
  for (let w = 0; w < WEEKS; w += 1) {
    const colStart = L.addDays(start, w * 7);
    const [cy, cm, cd] = colStart.split('-').map(Number);
    const month = cm;
    months.append(h('span', { text: month !== lastMonth ? monthFmt.format(new Date(cy, cm - 1, cd)) : '' }));
    lastMonth = month;
    for (let i = 0; i < 7; i += 1) {
      const key = L.addDays(colStart, i);
      const entry = state.history[key];
      const xp = entry?.xp || 0;
      const future = key > today;
      const lvl = future ? -1 : xp === 0 ? 0 : xp < 40 ? 1 : xp < 80 ? 2 : xp < 130 ? 3 : 4;
      if (xp > 0) activeDays += 1;
      const [ky, km, kd] = key.split('-').map(Number);
      const label = `${fmt.format(new Date(ky, km - 1, kd))}: ${xp ? `${xp} XP, ${entry.done} quest${entry.done === 1 ? '' : 's'}` : 'no quests'}`;
      cells.append(h('i', { 'data-l': String(lvl), title: future ? null : label, class: key === today ? 'is-today' : null }));
    }
  }
  grid.replaceChildren(months, cells);
  grid.setAttribute('aria-label', `Activity for the last ${WEEKS} weeks: ${activeDays} active day${activeDays === 1 ? '' : 's'}.`);
}

function renderAchievements() {
  const got = L.ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  $('#achCount').textContent = `${got} / ${L.ACHIEVEMENTS.length}`;
  $('#badges').replaceChildren(
    ...L.ACHIEVEMENTS.map((a) => {
      const when = state.achievements[a.id];
      return h(
        'li',
        { class: `badge${when ? ' is-unlocked' : ''}`, 'data-ach': a.id, title: when ? `${a.desc}. Unlocked ${when}` : `Locked: ${a.desc}` },
        h('span', { class: 'badge__icon' }, icon(when ? ACH_ICON[a.id] : 'i-lock')),
        h('span', { class: 'badge__name', text: a.name }),
        h('span', { class: 'sr-only', text: when ? `, unlocked: ${a.desc}` : `, locked: ${a.desc}` }),
      );
    }),
  );
}

function renderAddForm() {
  const sel = $('#questCat');
  if (!sel.options.length) {
    for (const [k, c] of Object.entries(L.CATEGORIES)) sel.append(h('option', { value: k, text: `${c.label} · ${L.STAT_LABEL[c.stat]}` }));
    sel.value = L.CLASSES[state.hero.cls].category;
    const seg = $('#diffSeg');
    for (const [k, d] of Object.entries(L.DIFFICULTY)) {
      seg.append(h('label', {}, h('input', { type: 'radio', name: 'difficulty', value: k, checked: k === 'normal' }), h('span', { text: d.label })));
    }
  }
  updateAddReward();
}

function updateAddReward() {
  const f = new FormData($('#addForm'));
  const r = L.rewardFor({ category: f.get('category') || 'study', difficulty: f.get('difficulty') || 'normal' }, state.hero, streakNow());
  $('#addReward').textContent = `+${r.xp} XP`;
}

function renderAll() {
  shown.level = Math.min(shown.level, state.level);
  renderHeader();
  renderHero();
  renderToday();
  renderQuests({ animateNew: false });
  renderStats();
  renderHeatmap();
  renderAchievements();
  updateAddReward();
  renderBody();
  renderGoals();
  renderJournal(true);
  renderFocus();
  renderHome();
}

/* ---------- quest actions ---------- */

function completeFlow(id, btn, li) {
  const before = structuredClone(state);
  const hadFocus = document.activeElement === btn;
  const res = L.completeQuest(state, id, new Date());
  if (!res) return;
  save();
  const { reward, quest } = res;
  const cat = L.CATEGORIES[quest.category];

  li.classList.add('is-completing', 'is-done');
  btn.setAttribute('aria-disabled', 'true');
  const r = btn.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  fx.burst(cx, cy, { colors: [cat.color, '#a78bfa', '#22d3ee', '#ffffff'] });
  fx.ring(cx, cy, { color: cat.color, size: 120, life: 40, width: 3 });
  fx.ring(cx, cy, { color: '#ffffff', size: 70, life: 30, width: 1.5 });
  fx.replay($('#xpBar'), 'surge', 1000);
  fx.floatText(cx, cy - 14, `+${reward.xp} XP`, 'xp');
  setTimeout(() => fx.floatText(cx + 26, cy - 4, `+${reward.gold}`, 'gold'), 140);
  sound.play('complete');
  cheer();

  setTimeout(() => {
    sound.play('coin');
    renderGold();
    fx.replay($('#goldChip'), 'bump', 500);
  }, 420);

  renderLevel();
  renderStreak();
  renderToday();
  renderStats();
  renderHeatmap();
  renderAchievements();
  updateAddReward();

  const next = state.quests.find((q) => !q.done && (filter === 'all' || q.category === filter));
  setTimeout(() => renderQuests({ focusId: hadFocus ? next?.id ?? null : null }), calm() ? 0 : 520);
  if (hadFocus && !next) setTimeout(() => $('#questName').focus(), calm() ? 0 : 560);

  announce(`Quest complete: ${quest.name}. Plus ${reward.xp} XP and ${reward.gold} gold.${res.levels.length ? ` Level up! You are now level ${state.level}.` : ''}`);

  offerUndo(before, { title: 'Quest complete', body: `${quest.name} · +${reward.xp} XP · +${reward.gold} gold`, icon: 'i-check', kind: 'good' });

  let delay = 900;
  if (res.levels.length) {
    setTimeout(() => showLevelUp(res.levels), delay);
    delay += 300;
  }
  if (res.perfect) {
    setTimeout(() => {
      toast({ title: 'Perfect day!', body: `Every quest done. Bonus +${L.PERFECT_DAY_GOLD} gold.`, icon: 'i-star', kind: 'ach' });
      fx.confetti({ count: 110 });
      fx.shockwave(window.innerWidth / 2, window.innerHeight / 2, { size: Math.max(window.innerWidth, window.innerHeight) * 0.6 });
      renderGold();
    }, delay);
    delay += 400;
  }
  if (res.streakUp && res.streak >= 2) {
    setTimeout(() => {
      toast({ title: `${res.streak}-day streak!`, body: `Your XP bonus is now +${Math.round(L.streakBonus(res.streak) * 100)}%.`, icon: 'i-flame', kind: 'fire' });
      fx.replay($('#streakStat'), 'flare', 1200);
    }, delay);
    delay += 400;
  }
  res.unlocked.forEach((a, i) => setTimeout(() => achievementToast(a), delay + i * 700));
}

function deleteFlow(id, li) {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return;
  const before = structuredClone(state);
  const hadFocus = li?.contains(document.activeElement);
  const finish = () => {
    L.removeQuest(state, id);
    save();
    renderQuests();
    renderToday();
    if (hadFocus) ($('#questList .quest__check:not([aria-disabled])') || $('#questName')).focus();
  };
  if (li && !calm()) {
    li.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(28px) scale(.96)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished.then(finish);
  } else {
    finish();
  }
  sound.play('click');
  offerUndo(before, { title: 'Quest deleted', body: q.name, icon: 'i-trash' });
  announce(`Deleted quest: ${q.name}`);
}

function shake(el) {
  if (calm()) return;
  el.animate(
    [{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }],
    { duration: 320 },
  );
}

$('#addForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.currentTarget);
  const input = $('#questName');
  const res = L.addQuest(state, { name: f.get('name'), category: f.get('category'), difficulty: f.get('difficulty'), repeat: f.get('repeat') });
  if (!res.ok) {
    sound.play('error');
    shake(input);
    input.focus();
    toast({ title: res.reason, kind: 'warn', icon: 'i-edit', timeout: 3000 });
    return;
  }
  save();
  input.value = '';
  if (filter !== 'all' && filter !== res.quest.category) filter = 'all';
  renderQuests();
  renderToday();
  sound.play('add');
  const li = $(`.quest[data-id="${res.quest.id}"]`);
  li?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  if (li) {
    const r = li.getBoundingClientRect();
    fx.burst(r.left + 24, r.top + r.height / 2, { colors: [L.CATEGORIES[res.quest.category].color, '#ffffff'], count: 12, speed: 4 });
  }
  announce(`Added quest: ${res.quest.name}`);
});

$('#addForm').addEventListener('change', updateAddReward);

$('#questList').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const li = btn.closest('.quest');
  const id = li?.dataset.id;
  if (!id) return;
  if (btn.classList.contains('quest__check')) {
    if (btn.getAttribute('aria-disabled') === 'true') {
      toast({ title: 'Already done today', body: 'It comes back tomorrow. Use Undo if you ticked it by mistake.', icon: 'i-check', timeout: 3000 });
      return;
    }
    completeFlow(id, btn, li);
  } else if (btn.dataset.act === 'edit') {
    openQuestEditor(id);
  } else if (btn.dataset.act === 'delete') {
    deleteFlow(id, li);
  }
});

$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-filter]');
  if (!b || b.dataset.filter === filter) return;
  filter = b.dataset.filter;
  sound.play('click');
  renderQuests();
});

/* ---------- dialogs ---------- */

function openDialog(d) {
  if (!d.open) d.showModal();
}

document.addEventListener('click', (e) => {
  const closer = e.target.closest('[data-close]');
  if (closer) closer.closest('dialog')?.close('cancel');
});

$$('dialog').forEach((d) => {
  // Click on the dimmed backdrop closes the dialog (not during first-run setup).
  d.addEventListener('click', (e) => {
    if (e.target === d && !(d.id === 'heroDialog' && !state.onboarded)) d.close('cancel');
  });
});

$('#levelDialog').addEventListener('close', () => {
  flushToasts();
});

/* level up */

function showLevelUp(levels) {
  const newLevel = levels[levels.length - 1];
  const oldLevel = levels[0] - 1;
  $('#lvNum').textContent = String(newLevel);
  $('#lvTitle').textContent = `You reached level ${newLevel}`;
  const oldTitle = L.titleFor(oldLevel);
  const newTitle = L.titleFor(newLevel);
  $('#lvSub').textContent = newTitle !== oldTitle ? `New title: ${newTitle}` : `Next level needs ${L.xpToNext(newLevel)} XP. Keep going!`;
  const unlocks = L.SHOP.filter((i) => i.level > oldLevel && i.level <= newLevel);
  $('#lvUnlocks').replaceChildren(
    ...unlocks.map((i) => h('li', {}, icon('i-sparkle'), `${i.name} is now in the shop`, h('span', { class: 'price', text: ` · ${i.price} gold` }))),
  );
  $('#lvUnlocks').hidden = true; // the shop is gone with the drawn hero
  openDialog($('#levelDialog'));
  sound.play('level');
  // Wait for the pop-in to finish: while a dialog is animating, it is the reference box for the effects layer.
  setTimeout(() => {
    if ($('#levelDialog').open) {
      fx.confetti();
      const r = $('#lvNum').getBoundingClientRect();
      fx.shockwave(r.left + r.width / 2, r.top + r.height / 2, { size: 320 });
    }
  }, 650);
}

/* quest editor */

let editingId = null;

function openQuestEditor(id) {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return;
  editingId = id;
  const sel = $('#editCat');
  if (!sel.options.length) {
    for (const [k, c] of Object.entries(L.CATEGORIES)) sel.append(h('option', { value: k, text: `${c.label} · ${L.STAT_LABEL[c.stat]}` }));
    const seg = $('#editDiff');
    for (const [k, d] of Object.entries(L.DIFFICULTY)) {
      seg.append(h('label', {}, h('input', { type: 'radio', name: 'difficulty', value: k }), h('span', { text: `${d.label} · ${d.xp} XP` })));
    }
  }
  $('#editName').value = q.name;
  sel.value = q.category;
  $(`#editDiff input[value="${q.difficulty}"]`).checked = true;
  $(`#questForm input[name="repeat"][value="${q.repeat}"]`).checked = true;
  openDialog($('#questDialog'));
  $('#editName').focus();
  $('#editName').select();
}

$('#questForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.currentTarget);
  const res = L.updateQuest(state, editingId, { name: f.get('name'), category: f.get('category'), difficulty: f.get('difficulty'), repeat: f.get('repeat') });
  if (!res.ok) {
    sound.play('error');
    shake($('#editName'));
    $('#editName').focus();
    return;
  }
  save();
  $('#questDialog').close('save');
  renderQuests();
  updateAddReward();
  sound.play('click');
  announce(`Saved quest: ${res.quest.name}`);
  $(`.quest[data-id="${res.quest.id}"] [data-act="edit"]`)?.focus();
});

$('#editDelete').addEventListener('click', () => {
  const id = editingId;
  $('#questDialog').close('delete');
  deleteFlow(id, $(`.quest[data-id="${id}"]`));
});

/* hero editor */

let draft = null;
let scanBackup = null;

function radioOption(name, value, current, content, extra = {}) {
  return h(
    'label',
    { class: extra.class || 'opt', title: extra.title || null, style: extra.style || null },
    h('input', { type: 'radio', name, value, checked: value === current, class: 'opt__input' }),
    content,
  );
}

function swatchGroup(container, name, colors, current, labelFor) {
  const custom = !colors.includes(current);
  container.replaceChildren(
    ...colors.map((c, i) =>
      radioOption(name, c, current, h('span', { class: 'sr-only', text: labelFor(i) }), { class: 'swatch', style: `--sw:${c}`, title: labelFor(i) }),
    ),
    h(
      'label',
      { class: `swatch swatch--custom${custom ? ' is-custom' : ''}`, title: 'Pick any colour', style: custom ? `--sw:${current}` : null },
      h('input', { type: 'color', value: current, 'data-name': name, 'aria-label': `Custom ${SWATCH_NAME[name]}` }),
    ),
  );
}

function renderEditor() {
  const hero = draft;
  $('#heroNameInput').value = hero.name;
  $('#classOptions').replaceChildren(
    ...Object.entries(L.CLASSES).map(([k, c]) => {
      const cat = L.CATEGORIES[c.category];
      return radioOption(
        'cls',
        k,
        hero.cls,
        h('span', { class: 'class-card', style: `--c:${cat.color}` }, icon(CAT_ICON[c.category]), h('b', { text: c.label }), h('small', { text: `+20% ${cat.label} XP` })),
        { class: 'opt opt--class' },
      );
    }),
  );
  const shapes = [...(hero.face || scanBackup ? ['scan'] : []), ...L.FACE_SHAPES];
  $('#faceShapeOptions').replaceChildren(
    ...shapes.map((v) => radioOption('faceShape', v, hero.face ? 'scan' : hero.faceShape, h('span', { class: `pill${v === 'scan' ? ' pill--scan' : ''}`, text: v === 'scan' ? 'My scan' : FACE_LABEL[v] }))),
  );
  $('#faceShapeNote').textContent = hero.face ? `your scan reads as ${FACE_LABEL[L.classifyFace(L.faceParams(hero))].toLowerCase()}` : 'or scan your face for an exact match';
  swatchGroup($('#skinOptions'), 'skin', SKINS, hero.skin, (i) => `Skin tone ${i + 1}`);
  $('#hairStyleOptions').replaceChildren(...L.HAIR_STYLES.map((s) => radioOption('hairStyle', s, hero.hairStyle, h('span', { class: 'pill', text: HAIR_LABEL[s] }))));
  swatchGroup($('#hairColorOptions'), 'hairColor', HAIR_COLORS, hero.hairColor, (i) => `Hair colour ${i + 1}`);
  $('#facialHairOptions').replaceChildren(...L.FACIAL_HAIR.map((s) => radioOption('facialHair', s, hero.facialHair, h('span', { class: 'pill', text: FACIAL_LABEL[s] }))));
  swatchGroup($('#eyeColorOptions'), 'eyeColor', EYE_COLORS, hero.eyeColor, (i) => `Eye colour ${i + 1}`);
  swatchGroup($('#outfitOptions'), 'outfit', OUTFITS, hero.outfit, (i) => `Outfit colour ${i + 1}`);

  const gear = $('#gearOptions');
  gear.replaceChildren(
    ...Object.keys(L.FREE_ITEMS).map((kind) => {
      const owned = L.SHOP.filter((i) => i.kind === kind && state.owned.includes(i.id));
      const locked = L.SHOP.filter((i) => i.kind === kind && !state.owned.includes(i.id)).length;
      return h(
        'fieldset',
        { class: 'gear__row' },
        h('legend', { class: 'gear__label', text: KIND_LABEL[kind] }),
        h(
          'div',
          { class: 'pills' },
          radioOption(kind, L.FREE_ITEMS[kind], hero[kind], h('span', { class: 'pill', text: FREE_LABEL[kind] })),
          ...owned.map((i) => radioOption(kind, i.id, hero[kind], h('span', { class: 'pill', text: i.name }))),
          locked
            ? h('button', { type: 'button', class: 'pill pill--shop', 'data-open-shop': '1' }, icon('i-lock'), `${locked} in shop`)
            : null,
        ),
      );
    }),
  );
  updatePreview();
}

function updatePreview() {
  showPortrait($('#editorAvatar'), draft.name);
  $('#editorScanText').textContent = photo ? 'Take a new photo' : 'Take my photo';
  const cls = L.CLASSES[draft.cls];
  $('#editorCaption').textContent = `${draft.name || 'You'} · ${cls.label}. ${cls.blurb}`;
}

function openHeroEditor(first = false) {
  draft = structuredClone(state.hero);
  scanBackup = state.hero.face || null;
  $('#heroDialogTitle').textContent = first ? 'Welcome to LevelUp Daily' : 'Edit your profile';
  $('#heroDialogSub').textContent = first
    ? 'Every habit you finish earns XP. Pick a name and a class to start.'
    : 'Change your name or class any time. Your level and progress stay the same.';
  $('#heroSave').textContent = first ? 'Get started' : 'Save';
  $('#heroCancel').hidden = first;
  $('#heroClose').hidden = first;
  renderEditor();
  openDialog($('#heroDialog'));
  if (first) {
    $('#heroNameInput').focus();
    $('#heroNameInput').select();
  }
}

$('#heroForm').addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'heroNameInput') {
    draft.name = t.value;
  } else if (t.type === 'color') {
    draft[t.dataset.name] = t.value;
    const label = t.closest('.swatch');
    label.classList.add('is-custom');
    label.style.setProperty('--sw', t.value);
    $$(`input[type="radio"][name="${t.dataset.name}"]`, $('#heroForm')).forEach((r) => {
      r.checked = false;
    });
  } else if (t.type === 'radio' && t.name === 'faceShape') {
    if (t.value === 'scan') {
      draft.face = scanBackup;
    } else {
      if (draft.face) scanBackup = draft.face;
      draft.face = null;
      draft.faceShape = t.value;
    }
    $('#faceShapeNote').textContent = draft.face ? `your scan reads as ${FACE_LABEL[L.classifyFace(L.faceParams(draft))].toLowerCase()}` : 'or scan your face for an exact match';
    sound.play('click');
  } else if (t.type === 'radio') {
    draft[t.name] = t.value;
    if (t.name in SWATCH_NAME) t.closest('.swatches').querySelector('.swatch--custom').classList.remove('is-custom');
    sound.play('click');
  }
  updatePreview();
});

$('#heroForm').addEventListener('click', (e) => {
  if (e.target.closest('[data-open-shop]')) {
    $('#heroDialog').close('shop');
    openShop();
  }
});

$('#randomBtn').addEventListener('click', () => {
  const any = (arr) => arr[Math.floor(Math.random() * arr.length)];
  Object.assign(draft, { skin: any(SKINS), hairStyle: any(L.HAIR_STYLES), hairColor: any(HAIR_COLORS), eyeColor: any(EYE_COLORS), facialHair: any(L.FACIAL_HAIR), outfit: any(OUTFITS) });
  renderEditor();
  sound.play('add');
  const svg = $('#editorAvatar .avatar-svg');
  if (svg && !calm()) fx.replay(svg, 'is-cheer', 900);
});

$('#heroForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = String(draft.name || '').replace(/\s+/g, ' ').trim().slice(0, L.HERO_NAME_MAX);
  if (!name) {
    sound.play('error');
    shake($('#heroNameInput'));
    $('#heroNameInput').focus();
    return;
  }
  const first = !state.onboarded;
  state.hero = L.normalize({ ...state, v: 2, hero: { ...draft, name } }).hero;
  state.onboarded = true;
  save();
  $('#heroDialog').close('save');
  renderHero();
  renderQuests({ animateNew: false });
  updateAddReward();
  if (first) $('#questCat').value = L.CLASSES[state.hero.cls].category;
  updateAddReward();
  cheer();
  sound.play(first ? 'level' : 'add');
  if (first) {
    fx.confetti({ count: 120 });
    toast({ title: `Welcome, ${state.hero.name}!`, body: 'Tick off a quest to earn your first XP.', icon: 'i-sparkle', kind: 'good', timeout: 6000 });
    $('#questList .quest__check')?.focus();
  }
});

$('#heroDialog').addEventListener('cancel', (e) => {
  // Esc during first-run setup: keep the setup open so the hero gets made.
  if (!state.onboarded) e.preventDefault();
});

/* shop */

function openShop() {
  renderShop();
  openDialog($('#shopDialog'));
}

let shopCond = null;
function renderShop() {
  shopCond = cond();
  $('#shopGold').textContent = String(state.gold);
  const body = $('#shopBody');
  body.replaceChildren(
    ...Object.keys(L.FREE_ITEMS).map((kind) =>
      h(
        'section',
        { class: 'shop__group' },
        h('h3', { text: KIND_LABEL[kind] === 'Companion' ? 'Companions' : KIND_LABEL[kind] === 'Backdrop' ? 'Backdrops' : 'Headgear' }),
        h('div', { class: 'shop__grid' }, ...L.SHOP.filter((i) => i.kind === kind).map(shopCard)),
      ),
    ),
  );
}

function shopCard(item) {
  const owned = state.owned.includes(item.id);
  const equipped = state.hero[item.kind] === item.id;
  const lockedByLevel = state.level < item.level;
  const poor = state.gold < item.price;
  const status = equipped ? 'equipped' : owned ? 'owned' : lockedByLevel ? 'locked' : poor ? 'poor' : 'buy';
  const preview = h('div', { class: 'shop-card__preview' });
  preview.innerHTML = avatarSVG({ ...state.hero, [item.kind]: item.id }, { cond: shopCond, still: true });
  let label;
  if (equipped) label = 'Equipped · take off';
  else if (owned) label = 'Equip';
  else if (lockedByLevel) label = `Level ${item.level}`;
  else if (poor) label = `Need ${item.price - state.gold} more`;
  else label = `Buy for ${item.price}`;
  return h(
    'article',
    { class: `shop-card shop-card--${status}` },
    preview,
    h('p', { class: 'shop-card__name', text: item.name }),
    h(
      'p',
      { class: 'shop-card__price' },
      owned ? h('span', { text: 'Owned' }) : h('span', {}, icon('i-coin', 'ic ic--fill'), ` ${item.price}`),
      !owned && lockedByLevel ? h('span', { class: 'shop-card__lvl', text: `Lv ${item.level}` }) : null,
    ),
    h(
      'button',
      {
        type: 'button',
        class: `btn btn--sm ${status === 'buy' ? 'btn--gold' : 'btn--soft'}`,
        'data-item': item.id,
        'aria-disabled': status === 'locked' || status === 'poor' ? 'true' : null,
        'aria-label': `${item.name}: ${label}${status === 'poor' ? ' gold' : status === 'locked' ? ' needed' : ''}`,
      },
      status === 'locked' ? icon('i-lock') : null,
      label,
    ),
  );
}

$('#shopBody').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-item]');
  if (!btn) return;
  const item = L.SHOP.find((i) => i.id === btn.dataset.item);
  const id = item.id;
  if (state.owned.includes(id)) {
    const equipped = state.hero[item.kind] === id;
    L.equip(state, item.kind, equipped ? L.FREE_ITEMS[item.kind] : id);
    save();
    sound.play('click');
    renderShop();
    renderHero();
    $(`#shopBody [data-item="${id}"]`)?.focus();
    return;
  }
  const r = btn.getBoundingClientRect();
  const res = L.buyItem(state, id);
  if (!res.ok) {
    sound.play('error');
    shake(btn);
    toast({ title: res.reason, icon: 'i-coin', kind: 'warn', timeout: 3000 });
    return;
  }
  save();
  sound.play('coin');
  setTimeout(() => sound.play('achievement'), 120);
  fx.burst(r.left + r.width / 2, r.top + r.height / 2, { colors: ['#ffcc4d', '#ffffff', '#ffe9a6'], count: 34 });
  renderShop();
  renderHero();
  cheer();
  $(`#shopBody [data-item="${id}"]`)?.focus();
  toast({ title: `${item.name} is yours`, body: 'Equipped on your hero.', icon: 'i-bag', kind: 'good' });
  res.unlocked.forEach((a, i) => setTimeout(() => achievementToast(a), 700 + i * 700));
  renderAchievements();
});

/* settings */

function setSound(on) {
  sound.enabled = on;
  state.settings.sound = on;
  save();
  renderHeader();
  $('#soundToggle').checked = on;
  if (on) sound.play('click');
}

function setEffects(want) {
  state.settings.effects = want;
  save();
  glow.set(want);
  $('#fxToggle').checked = want;
  if (want) {
    const r = $('#fxToggle').getBoundingClientRect();
    fx.shockwave(r.left + r.width / 2, r.top + r.height / 2, { size: 160, flash: false });
  }
}
$('#fxToggle').addEventListener('change', (e) => setEffects(e.target.checked));

$('#soundBtn').addEventListener('click', () => setSound(!sound.enabled));
$('#soundToggle').addEventListener('change', (e) => setSound(e.target.checked));

$('#settingsBtn').addEventListener('click', () => {
  $('#soundToggle').checked = sound.enabled;
  $('#fxToggle').checked = state.settings.effects;
  $('#resetConfirm').hidden = true;
  $('#resetBtn').hidden = false;
  openDialog($('#settingsDialog'));
});

$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: `levelup-daily-backup-${state.day}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast({ title: 'Backup saved', body: 'Load it on another device from Settings.', icon: 'i-download', kind: 'good' });
});

$('#importBtn').addEventListener('click', () => $('#importFile').click());

$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 1_000_000) throw new Error('too big');
    const raw = JSON.parse(await file.text());
    if (!raw || (raw.v !== 2 && !raw.character)) throw new Error('not a backup');
    const before = structuredClone(state);
    const next = L.normalize(raw, L.dayKey());
    L.rollover(next, L.dayKey());
    next.onboarded = true;
    state = next;
    sound.enabled = state.settings.sound;
    glow.set(state.settings.effects);
    save();
    Object.assign(shown, { level: state.level, xp: state.xp, gold: state.gold });
    $('#settingsDialog').close();
    renderAll();
    offerUndo(before, { title: 'Backup loaded', body: `${state.hero.name}, level ${state.level}`, icon: 'i-upload', kind: 'good' });
  } catch {
    sound.play('error');
    toast({ title: "That file isn't a LevelUp Daily backup", kind: 'warn', icon: 'i-upload' });
  }
});

$('#resetBtn').addEventListener('click', () => {
  $('#resetConfirm').hidden = false;
  $('#resetBtn').hidden = true;
  $('#resetNo').focus();
});
$('#resetNo').addEventListener('click', () => {
  $('#resetConfirm').hidden = true;
  $('#resetBtn').hidden = false;
  $('#resetBtn').focus();
});
$('#resetYes').addEventListener('click', () => {
  state = L.defaultState(L.dayKey());
  state.settings.sound = sound.enabled;
  state.settings.effects = !document.body.classList.contains('fx-off');
  undoState?.dismiss();
  undoState = null;
  save();
  Object.assign(shown, { level: 1, xp: 0, gold: 0 });
  filter = 'all';
  $('#settingsDialog').close();
  renderAll();
  openHeroEditor(true);
});

/* ---------- navigation, shortcuts, new day ---------- */

$('#customizeBtn').addEventListener('click', () => openHeroEditor(false));
$('#heroAvatar').addEventListener('click', () => openHeroEditor(false));
$('#profilePhotoBtn').addEventListener('click', () => scanFromGlow());

document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing && undoState) {
    e.preventDefault();
    undo();
    return;
  }
  if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    setTab('tasks');
    $('#questName').focus();
  }
});

function checkDay() {
  const today = L.dayKey();
  if (today === state.day) return;
  L.rollover(state, today);
  undoState?.dismiss();
  undoState = null;
  save();
  renderAll();
  toast({ title: 'A new day begins', body: 'Your daily quests are ready again, and your body-care goals start fresh.', icon: 'i-sun', kind: 'good', timeout: 6000 });
}
setInterval(checkDay, 30_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkDay();
});

/* ---------- body care: water, sleep, workout, skincare ---------- */

const GOAL_ICON = { water: 'i-drop', sleep: 'i-moon', workout: 'i-workout', skin: 'i-sparkle' };
const GOAL_EFFECT = {
  water: 'Your skin and lips look fresher.',
  sleep: 'The dark circles are fading.',
  workout: 'Your jawline gets a little sharper.',
  skin: 'Your skin is glowing a little more.',
};
const GOAL_COLOR = { water: '#6ee7ff', sleep: '#a78bfa', workout: '#ff7a7a', skin: '#ffd76a' };

function buildBody() {
  const glasses = $('#glasses');
  for (let i = 0; i < L.WELLNESS_GOALS.water; i += 1) glasses.append(h('i', { class: 'glass' }));
  $('#sleepChips').replaceChildren(...[6, 7, 8, 9].map((v) => h('button', { type: 'button', class: 'chip', 'data-sleep': String(v), 'aria-pressed': 'false', text: `${v} h` })));
  $('#routine').replaceChildren(
    ...['am', 'pm'].map((part) =>
      h(
        'fieldset',
        { class: 'routine__part' },
        h('legend', {}, icon(part === 'am' ? 'i-sun' : 'i-moon'), part === 'am' ? 'Morning' : 'Evening'),
        ...L.SKIN_ROUTINE[part].map((st) =>
          h('label', { class: 'step', title: st.tip }, h('input', { type: 'checkbox', 'data-step': st.id }), h('span', { class: 'step__box', 'aria-hidden': 'true' }, icon('i-check')), h('span', { text: st.label })),
        ),
      ),
    ),
  );
}

function renderBody() {
  const d = L.wellnessDay(state);
  const c = cond();
  $('#bodyDay').textContent = c.day ? `Day ${c.day}` : 'Day 1 starts with your first log';
  $('#waterVal').textContent = String(d.water);
  $$('#glasses .glass').forEach((g, i) => g.classList.toggle('is-full', i < d.water));
  $('#waterMinus').disabled = d.water === 0;
  $('#sleepVal').textContent = d.sleep == null ? 'Not logged' : `${fmtHours(d.sleep)} last night`;
  $$('#sleepChips [data-sleep]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.sleep) === d.sleep)));
  $('#workoutVal').textContent = String(d.workout);
  $('#workoutBar').style.width = `${Math.min(100, (d.workout / L.WELLNESS_GOALS.workout) * 100)}%`;
  $$('#routine [data-step]').forEach((cb) => {
    cb.checked = d.steps.includes(cb.dataset.step);
  });
  $('#skinVal').textContent = `${d.steps.length} / ${L.SKIN_ROUTINE.am.length + L.SKIN_ROUTINE.pm.length} steps`;
  for (const goal of Object.keys(L.GOAL_MET)) $(`.tracker--${goal}`).classList.toggle('is-met', L.GOAL_MET[goal](d));
  renderCoach(d, c);
  renderGlow(c);
}

function coachTips(d, c, now = new Date()) {
  const hr = now.getHours();
  if (Object.values(L.GOAL_MET).every((met) => met(d))) {
    return [{ icon: 'i-trophy', title: 'Every body goal done today', body: 'This is how the glow-up happens: the same again tomorrow.' }];
  }
  const tips = [];
  const am = L.routineDone(d, 'am');
  const pm = L.routineDone(d, 'pm');
  if (d.sleep == null && hr >= 4 && hr < 14) tips.push({ icon: 'i-moon', title: "Log last night's sleep", body: 'Sleep is when skin repairs itself and dark circles fade. Aim for 7 to 9 hours.' });
  if (!am && hr >= 4 && hr < 15) tips.push({ icon: 'i-sun', title: 'Morning skincare', body: 'Cleanse, moisturise, then sunscreen SPF 30+. Daily sunscreen is the single best step for even, younger-looking skin.' });
  const expected = Math.min(L.WELLNESS_GOALS.water, Math.max(0, Math.floor((hr - 7) / 2) + 1));
  if (d.water < expected) tips.push({ icon: 'i-drop', title: 'Drink a glass of water', body: `You're at ${d.water} of ${L.WELLNESS_GOALS.water}. About one glass every two hours keeps you on track.` });
  if (d.workout < L.WELLNESS_GOALS.workout && hr >= 5 && hr < 22) {
    tips.push({
      icon: 'i-workout',
      title: d.workout ? `${L.WELLNESS_GOALS.workout - d.workout} more minutes of movement` : '30 minutes of movement today',
      body: "A sharper jawline comes from losing overall body fat, so cardio and strength training are what work. Face exercises alone don't change the jaw.",
    });
  }
  if (!pm && hr >= 18) tips.push({ icon: 'i-moon', title: 'Evening skincare', body: 'Wash off sunscreen and the day, then moisturise. Skin does most of its repair overnight.' });
  if (hr >= 21 || hr < 4) tips.push({ icon: 'i-moon', title: 'Wind down for bed', body: 'Screens off 30 minutes before sleep, and keep the room cool and dark.' });
  if (c.avgSleep != null && c.avgSleep < 7) tips.push({ icon: 'i-moon', title: `You average ${fmtHours(c.avgSleep)} of sleep`, body: 'Going to bed 30 minutes earlier is the easiest win for brighter, clearer eyes.' });
  tips.push({ icon: 'i-user', title: 'Posture check', body: 'Stand tall with your chin slightly back. Good posture shows off the jawline more than any face exercise.' });
  return tips.slice(0, 2);
}

function renderCoach(d, c) {
  const [t] = coachTips(d, c);
  $('#coach').replaceChildren(
    h('span', { class: 'coach__icon' }, icon(t.icon)),
    h('p', { class: 'coach__text' }, h('b', { text: t.title }), h('span', { text: t.body })),
  );
}

/** What the next `days` of steady habits would do (about five workouts a week, both skincare routines, 8 h sleep, 8 glasses). */
function project(c, days) {
  if (!days) return c;
  const ease = (from, n) => from + (1 - from) * Math.min(1, days / n);
  return {
    fitness: Math.min(1, c.fitness + (days * (5 / 7)) / 16),
    skin: Math.min(1, c.skin + days / 20),
    rest: ease(c.rest, 7),
    hydration: ease(c.hydration, 7),
  };
}

const METERS = [
  ['fitness', 'Jawline and cheekbones', (c) => `${c.workoutDays} of 16 workout days in the last 4 weeks`],
  ['skin', 'Skin glow', (c) => `${c.skinDays % 1 ? c.skinDays.toFixed(1) : c.skinDays} of 20 full routines in the last 4 weeks`],
  ['rest', 'Rested eyes', (c) => (c.avgSleep == null ? 'Log your sleep to track this' : `${fmtHours(c.avgSleep)} average sleep this week`)],
  ['hydration', 'Hydration', (c) => `${c.waterAvg.toFixed(1)} glasses a day this week`],
];

/* your photo (when there is one) */
let photo = loadPhoto();
const pickCond = (x) => ({ fitness: x.fitness, skin: x.skin, rest: x.rest, hydration: x.hydration });

/** Shows the photo with habits applied in el (drawn off the main path; a newer request wins). */
async function showPhoto(el, c, alt) {
  const want = JSON.stringify(pickCond(c));
  el._want = want;
  const slow = setTimeout(() => el._want === want && el.classList.add('is-rendering'), 120);
  let url;
  try {
    url = await renderPhoto(photo, c, el.id || null);
  } catch {
    url = null;
  }
  clearTimeout(slow);
  if (el._want === want) el.classList.remove('is-rendering');
  if (!url || el._want !== want || !photo) return;
  let img = el.querySelector(':scope > img.photo');
  if (!img) {
    img = h('img', { class: 'photo', alt: '' });
    el.replaceChildren(img);
    el._avKey = null;
  }
  if (img.getAttribute('src') !== url) img.src = url;
  img.alt = alt;
}

window.addEventListener('levelup:photo-refined', () => {
  renderHero();
  if (document.body.dataset.tab === 'you') renderGlow();
});

let glowFrame = 0;
function renderGlow(c = cond()) {
  const has = !!photo;
  $('#photoCta').hidden = has;
  $('#compare').hidden = !has;
  $('.future').hidden = !has;
  $('#photoDeleteBtn').hidden = !has;
  if (has) showPhoto($('#beforeAv'), L.BASELINE, 'Your photo on day 1');
  renderNow(c);
  $('#meters').replaceChildren(
    ...METERS.map(([k, name, note]) => {
      const pct = Math.round(c[k] * 100);
      return h(
        'li',
        { class: `meter meter--${k}`, style: `--p:${pct}%` },
        h('div', { class: 'meter__top' }, h('span', { text: name }), h('b', { text: `${pct}%` })),
        h('div', { class: 'meter__bar', role: 'progressbar', 'aria-label': name, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) }, h('span')),
        h('small', { text: note(c) }),
      );
    }),
  );
  $('#scanBtnText').textContent = has ? 'Retake my photo' : state.hero.face ? 'Rescan my face' : 'Scan my face';
}

function renderNow(c = cond()) {
  if (!photo) return;
  const days = Number($('#futureRange').value) || 0;
  const label = days ? `In ${days} day${days === 1 ? '' : 's'}` : 'Today';
  showPhoto($('#nowAv'), project(c, days), `Your photo: ${label.toLowerCase()}`);
  $('#nowCap').textContent = label;
  $('#futureVal').textContent = label;
  $('#futureRange').setAttribute('aria-valuetext', days ? `${label} of steady habits` : 'Today');
}

$('#futureRange').addEventListener('input', () => {
  cancelAnimationFrame(glowFrame);
  glowFrame = requestAnimationFrame(() => renderNow());
});

$('#photoDeleteBtn').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (!btn.classList.contains('is-armed')) {
    btn.classList.add('is-armed');
    btn.lastChild.textContent = 'Tap again to delete';
    setTimeout(() => {
      btn.classList.remove('is-armed');
      btn.lastChild.textContent = 'Delete photo';
    }, 4000);
    return;
  }
  deletePhoto();
  photo = null;
  btn.classList.remove('is-armed');
  btn.lastChild.textContent = 'Delete photo';
  renderHero();
  renderGlow();
  sound.play('undo');
  toast({ title: 'Photo deleted', body: 'It has been removed from this browser.', icon: 'i-trash' });
  $('#scanOpenBtn').focus();
});


function wellnessFlow(patch, from) {
  const res = L.logWellness(state, patch, new Date());
  save();
  renderBody();
  renderHero();
  renderStats();
  renderHeatmap();
  renderHome();
  renderJournal();
  if (!res.rewards.length) return res;
  const r0 = from?.getBoundingClientRect();
  res.rewards.forEach((r, i) => {
    setTimeout(() => {
      if (r0 && r0.width) {
        const cx = r0.left + r0.width / 2;
        const cy = r0.top + r0.height / 2;
        fx.burst(cx, cy, { colors: [GOAL_COLOR[r.goal], '#a78bfa', '#ffffff'] });
        fx.floatText(cx, cy - 14, `+${r.xp} XP`, 'xp');
      }
      sound.play('complete');
      cheer();
      setTimeout(() => {
        sound.play('coin');
        renderGold();
        fx.replay($('#goldChip'), 'bump', 500);
      }, 420);
      fx.replay($(`.tracker--${r.goal}`), 'goal-pop', 1200);
      toast({ title: r.label, body: `+${r.xp} XP · +${r.gold} gold. ${GOAL_EFFECT[r.goal]}`, icon: GOAL_ICON[r.goal], kind: 'good' });
    }, i * 600);
  });
  announce(res.rewards.map((r) => `${r.label}. Plus ${r.xp} XP and ${r.gold} gold.`).join(' '));
  let delay = 400 + res.rewards.length * 600;
  if (res.levels.length) {
    setTimeout(() => showLevelUp(res.levels), delay);
    delay += 300;
  }
  if (res.streakUp && res.streak >= 2) {
    setTimeout(() => {
      toast({ title: `${res.streak}-day streak!`, body: `Your XP bonus is now +${Math.round(L.streakBonus(res.streak) * 100)}%.`, icon: 'i-flame', kind: 'fire' });
      fx.replay($('#streakStat'), 'flare', 1200);
    }, delay);
    delay += 400;
  }
  renderLevel();
  renderStreak();
  renderAchievements();
  res.unlocked.forEach((a, i) => setTimeout(() => achievementToast(a), delay + i * 700));
  return res;
}

$('#waterPlus').addEventListener('click', (e) => {
  const d = L.wellnessDay(state);
  if (d.water >= 20) return;
  sound.play('click');
  wellnessFlow({ water: d.water + 1 }, e.currentTarget);
  const g = $$('#glasses .glass')[Math.min(L.WELLNESS_GOALS.water, d.water + 1) - 1];
  if (g) fx.replay(g, 'pour', 700);
});
$('#waterMinus').addEventListener('click', () => {
  const d = L.wellnessDay(state);
  if (!d.water) return;
  sound.play('undo');
  wellnessFlow({ water: d.water - 1 });
  ($('#waterMinus').disabled ? $('#waterPlus') : $('#waterMinus')).focus();
});
$('#sleepChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sleep]');
  if (!b) return;
  sound.play('click');
  wellnessFlow({ sleep: Number(b.dataset.sleep) }, b);
});
const nudgeSleep = (delta, el) => {
  const d = L.wellnessDay(state);
  const next = Math.min(14, Math.max(0, (d.sleep ?? 7 - delta) + delta));
  sound.play('click');
  wellnessFlow({ sleep: next }, el);
};
$('#sleepMinus').addEventListener('click', (e) => nudgeSleep(-0.5, e.currentTarget));
$('#sleepPlus').addEventListener('click', (e) => nudgeSleep(0.5, e.currentTarget));
$$('[data-workout]').forEach((b) =>
  b.addEventListener('click', () => {
    const d = L.wellnessDay(state);
    sound.play('click');
    wellnessFlow({ workout: d.workout + Number(b.dataset.workout) }, b);
  }),
);
$('#routine').addEventListener('change', (e) => {
  const cb = e.target.closest('[data-step]');
  if (!cb) return;
  const d = L.wellnessDay(state);
  const steps = cb.checked ? [...d.steps, cb.dataset.step] : d.steps.filter((x) => x !== cb.dataset.step);
  sound.play(cb.checked ? 'add' : 'undo');
  wellnessFlow({ steps }, cb.closest('.step'));
});

/* ---------- face scan dialog ---------- */

const SCAN_FRAMES = 48;
const scanUI = { stream: null, raf: 0, collecting: false, samples: [], colors: [], best: null, bestScore: -1, maxOpen: 0, frames: 0, result: null, photo: null, onUse: null, lastT: -1 };

function scanStatus(text, kind = '') {
  const el = $('#scanStatus');
  if (el.textContent !== text) el.textContent = text;
  el.dataset.kind = kind;
}

function openScan(onUse) {
  scanUI.onUse = onUse;
  scanUI.result = null;
  scanUI.photo = null;
  $('#scanIntro').hidden = false;
  $('#scanResult').hidden = true;
  $('#scanTips').hidden = false;
  $('#scanPhoto').hidden = true;
  $('#scanUse').disabled = true;
  $('#scanAgain').hidden = true;
  $('#scanBar').style.width = '0%';
  $('#scanCam').classList.remove('is-live', 'is-scanning', 'is-done');
  $('#scanHint').textContent = '';
  scanStatus('');
  openDialog($('#scanDialog'));
  $('#scanStart').focus();
}

function stopCamera() {
  cancelAnimationFrame(scanUI.raf);
  scanUI.collecting = false;
  scanUI.stream?.getTracks().forEach((t) => t.stop());
  scanUI.stream = null;
  const v = $('#scanVideo');
  v.srcObject = null;
  const cv = $('#scanOverlay');
  cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
  $('#scanCam').classList.remove('is-live', 'is-scanning');
}

async function startScan() {
  if (!navigator.mediaDevices?.getUserMedia) {
    scanStatus("This browser can't use the camera here. Try Chrome, Edge, Safari or Firefox over https.", 'warn');
    return;
  }
  scanStatus('Starting the camera…');
  $('#scanStart').disabled = true;
  try {
    scanUI.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch (err) {
    $('#scanStart').disabled = false;
    scanStatus(err?.name === 'NotAllowedError' ? "Camera access was blocked. Allow the camera from your browser's address bar, then press Start camera again." : 'No camera was found, or another app is using it.', 'warn');
    return;
  }
  $('#scanStart').disabled = false;
  if (!$('#scanDialog').open) {
    stopCamera();
    return;
  }
  const v = $('#scanVideo');
  v.srcObject = scanUI.stream;
  await v.play().catch(() => {});
  if (v.videoWidth) $('#scanCam').style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`;
  $('#scanIntro').hidden = true;
  $('#scanCam').classList.add('is-live');
  scanStatus('Loading the face model (about 4 MB, only the first time)…');
  let model;
  try {
    model = await loadModel();
  } catch {
    stopCamera();
    $('#scanIntro').hidden = false;
    scanStatus("Couldn't load the face model. Check your internet connection and try again.", 'warn');
    return;
  }
  if (!scanUI.stream) return;
  beginCollect();
  scanLoop(model);
}

function beginCollect() {
  Object.assign(scanUI, { samples: [], colors: [], best: null, bestScore: -1, maxOpen: 0, frames: 0, collecting: true });
  $('#scanBar').style.width = '0%';
  $('#scanCam').classList.remove('is-done');
  $('#scanCam').classList.add('is-scanning');
  scanStatus('Look straight at the camera…');
}

function drawOverlay(lm) {
  const v = $('#scanVideo');
  const cv = $('#scanOverlay');
  const w = v.videoWidth || 640;
  const hh = v.videoHeight || 480;
  if (cv.width !== w) {
    cv.width = w;
    cv.height = hh;
  }
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, w, hh);
  if (!lm || !scanUI.collecting) return;
  ctx.fillStyle = 'rgba(167, 155, 255, 0.8)';
  const r = Math.max(1.1, w / 600);
  for (let i = 0; i < 468; i += 3) {
    ctx.beginPath();
    ctx.arc(lm[i].x * w, lm[i].y * hh, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function scanLoop(model) {
  const v = $('#scanVideo');
  const step = () => {
    if (!scanUI.stream) return;
    scanUI.raf = requestAnimationFrame(step);
    if (v.readyState < 2 || v.currentTime === scanUI.lastT) return;
    scanUI.lastT = v.currentTime;
    let res;
    try {
      res = model.detectForVideo(v, performance.now());
    } catch {
      return;
    }
    const lm = res?.faceLandmarks?.[0];
    drawOverlay(lm);
    if (!scanUI.collecting) return;
    if (!lm) {
      scanStatus("Can't see a face yet. Face the camera in good light.");
      return;
    }
    const b = {};
    for (const c of res.faceBlendshapes?.[0]?.categories || []) b[c.categoryName] = c.score;
    collectFrame(lm, v.videoWidth, v.videoHeight, v, b);
  };
  step();
}

function collectFrame(lm, w, hh, v, b) {
  const p = measure(lm, w, hh).pose;
  const smile = ((b.mouthSmileLeft || 0) + (b.mouthSmileRight || 0)) / 2;
  let msg = '';
  if (p.size < 0.16) msg = 'Come a little closer.';
  else if (p.size > 0.62) msg = 'Move back a little, so your whole head fits.';
  else if (Math.abs(p.yaw) > 0.09) msg = 'Turn to face the camera straight on.';
  else if (Math.abs(p.roll) > 12) msg = 'Keep your head level.';
  else if (smile > 0.32 || (b.jawOpen || 0) > 0.24) msg = 'Relax your face: lips together, no smile, for a moment.';
  if (msg) {
    scanStatus(msg);
    return;
  }
  const sample = shapeSample(lm, w, hh);
  scanUI.samples.push(sample);
  scanUI.frames += 1;
  scanUI.maxOpen = Math.max(scanUI.maxOpen, sample.open);
  if (scanUI.frames % 6 === 1) {
    try {
      scanUI.colors.push(sampleColors(v, lm));
    } catch {
      /* a frame we couldn't read; the next one will do */
    }
  }
  // the photo: the sharpest, most straight-on frame with the eyes fully open
  if (scanUI.frames % 3 === 1 && sample.open >= scanUI.maxOpen * 0.88) {
    const score = sharpness(v, w, hh, lm) * (1 - Math.min(0.9, Math.abs(p.yaw) * 6));
    if (score > scanUI.bestScore) {
      const cv = scanUI.best?.canvas || document.createElement('canvas');
      cv.width = w;
      cv.height = hh;
      cv.getContext('2d').drawImage(v, 0, 0, w, hh);
      scanUI.best = { canvas: cv, lm: lm.map((q) => ({ x: q.x, y: q.y, z: q.z })), w, h: hh };
      scanUI.bestScore = score;
    }
  }
  const pct = Math.min(1, scanUI.samples.length / SCAN_FRAMES);
  $('#scanBar').style.width = `${pct * 100}%`;
  scanStatus(`Hold still… ${Math.round(pct * 100)}%`);
  if (scanUI.samples.length >= SCAN_FRAMES) finishScan();
}

function medianHex(list) {
  const ch = [0, 1, 2].map((k) => median(list.map((x) => parseInt(x.slice(1 + k * 2, 3 + k * 2), 16))));
  return `#${ch.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

function finishScan() {
  scanUI.collecting = false;
  $('#scanCam').classList.remove('is-scanning');
  $('#scanCam').classList.add('is-done');
  const mesh = buildMesh(scanUI.samples);
  const face = L.faceFromScan({ ...toParams(meshRatios(mesh), 1), mesh }, L.dayKey());
  const look = { face, faceShape: L.classifyFace(L.faceParams({ face })) };
  const pick = (key) => {
    const list = scanUI.colors.map((x) => x[key]).filter(Boolean);
    return list.length ? medianHex(list) : null;
  };
  const skin = pick('skin');
  const hair = pick('hair');
  const eye = pick('eye');
  if (skin) look.skin = skin;
  if (hair) look.hairColor = hair;
  if (eye) look.eyeColor = eye;
  scanUI.result = look;
  if (scanUI.best) {
    const bst = scanUI.best;
    scanUI.photo = { ...capturePhoto(bst.canvas, bst.w, bst.h, bst.lm), at: L.dayKey() };
    $('#scanPhoto').src = scanUI.photo.img;
    $('#scanPhoto').hidden = false;
    $('#scanTips').hidden = true;
  }
  const base = $('#heroDialog').open ? draft : state.hero;
  $('#scanShape').textContent = FACE_LABEL[look.faceShape];
  const sw = (id, val, fallback) => {
    const el = $(id);
    el.style.background = val || fallback;
    el.title = val ? val : 'Not detected, keeping your current colour';
    el.classList.toggle('is-kept', !val);
  };
  sw('#scanSkin', skin, base.skin);
  sw('#scanHair', hair, base.hairColor);
  sw('#scanEye', eye, base.eyeColor);
  $('#scanResult').hidden = false;
  $('#scanUse').disabled = false;
  $('#scanAgain').hidden = false;
  $('#scanHint').textContent = 'Happy with the photo? Save it, or scan again for a better one.';
  scanStatus('Done! Your photo and face shape are ready.', 'good');
  stopCamera();
  $('#scanCam').classList.add('is-done');
  sound.play('achievement');
  const r = $('#scanPhoto').getBoundingClientRect();
  if (r.width) fx.burst(r.left + r.width / 2, r.top + r.height / 2, { colors: ['#a79bff', '#5ee6a8', '#ffffff'], count: 36 });
}

$('#scanStart').addEventListener('click', startScan);
$('#scanAgain').addEventListener('click', () => {
  $('#scanResult').hidden = true;
  $('#scanUse').disabled = true;
  $('#scanAgain').hidden = true;
  $('#scanPhoto').hidden = true;
  $('#scanTips').hidden = false;
  $('#scanHint').textContent = '';
  if (scanUI.stream) beginCollect();
  else startScan();
});
$('#scanUse').addEventListener('click', () => {
  const look = scanUI.result;
  const onUse = scanUI.onUse;
  if (scanUI.photo) {
    if (savePhoto(scanUI.photo)) photo = loadPhoto();
    else toast({ title: "Couldn't save the photo", body: 'This browser has no room left for it. Your face shape was still saved.', icon: 'i-camera', kind: 'warn' });
  }
  $('#scanDialog').close('use');
  if (look && onUse) onUse(look);
});
$('#scanDialog').addEventListener('close', stopCamera);

$('#editorScanBtn').addEventListener('click', () =>
  openScan((look) => {
    Object.assign(draft, look);
    scanBackup = look.face;
    renderEditor();
    sound.play('add');
  }),
);

function scanFromGlow() {
  openScan((look) => {
    state.hero = L.normalize({ ...state, v: 2, hero: { ...state.hero, ...look } }).hero;
    state.settings.portrait = 'photo';
    save();
    renderHero();
    renderBody();
    cheer();
    sound.play('level');
    toast({ title: photo ? 'Your photo is saved' : 'Your hero has your face now', body: photo ? 'Keep up your habits and watch your glow-up build, day by day.' : 'Keep up your body-care habits and watch it glow up.', icon: 'i-face', kind: 'good' });
  });
}
$('#scanOpenBtn').addEventListener('click', scanFromGlow);
$('#photoCtaBtn').addEventListener('click', scanFromGlow);

/* ---------- guided workout ---------- */

const WORKOUT = (() => {
  const moves = [
    ['Squats', 45, 'Feet shoulder-width apart. Sit back as if into a chair, chest up.'],
    ['Push-ups', 40, 'A straight line from head to heels. On your knees is fine.'],
    ['Reverse lunges', 45, 'Step back until both knees bend to about 90 degrees. Switch legs each time.'],
    ['Plank', 40, 'Elbows under shoulders, squeeze your glutes, keep breathing.'],
    ['Mountain climbers', 40, 'Hands under shoulders. Drive your knees in, quick and steady.'],
  ];
  const steps = [{ name: 'Warm-up: march and arm circles', secs: 120, tip: 'An easy pace to get the blood moving.' }];
  for (let r = 1; r <= 3; r += 1) {
    for (const [name, secs, tip] of moves) steps.push({ name, secs, tip, round: r });
    if (r < 3) steps.push({ name: 'Rest', secs: 45, tip: 'Breathe and sip some water.', rest: true, round: r });
  }
  steps.push({ name: 'Cool-down stretch', secs: 120, tip: 'Hamstrings, quads, chest and neck. Slow breaths.' });
  return steps;
})();
const WORKOUT_TOTAL = WORKOUT.reduce((a, x) => a + x.secs, 0);
const wo = { i: 0, left: WORKOUT[0].secs, done: 0, running: false, timer: 0, lock: null };
const mmss = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

function renderWorkout() {
  const step = WORKOUT[wo.i];
  const next = WORKOUT[wo.i + 1];
  $('#woStep').textContent = wo.done === 0 && !wo.running ? 'Ready when you are' : `${step.name}${step.round && !step.rest ? ` · round ${step.round} of 3` : ''}`;
  $('#woTip').textContent = wo.done === 0 && !wo.running ? `First up: ${step.name.toLowerCase()}. ${step.tip}` : step.tip;
  $('#woNext').textContent = next ? `Next: ${next.name}` : 'Last one!';
  $('#woTime').textContent = mmss(wo.left);
  const C = 2 * Math.PI * 52;
  const ring = $('#woRing');
  ring.style.strokeDasharray = `${C}`;
  ring.style.strokeDashoffset = `${C * (1 - wo.left / step.secs)}`;
  $('#woTotal').style.width = `${(wo.done / WORKOUT_TOTAL) * 100}%`;
  $('#woPlay span').textContent = wo.running ? 'Pause' : wo.done ? 'Resume' : 'Start';
  $('#woPlay use').setAttribute('href', wo.running ? '#i-pause' : '#i-play');
  $('.workout').classList.toggle('is-rest', !!step.rest);
  $('#woFinish').disabled = wo.done < 60;
}

async function keepAwake(on) {
  try {
    if (on && !wo.lock && navigator.wakeLock) wo.lock = await navigator.wakeLock.request('screen');
    if (!on && wo.lock) {
      await wo.lock.release();
      wo.lock = null;
    }
  } catch {
    wo.lock = null;
  }
}

function nextStep() {
  if (wo.i >= WORKOUT.length - 1) {
    finishWorkout(true);
    return;
  }
  wo.i += 1;
  wo.left = WORKOUT[wo.i].secs;
  sound.play(WORKOUT[wo.i].rest ? 'undo' : 'complete');
  fx.replay($('.workout__ring'), 'pop', 600);
}

function tickWorkout() {
  wo.left -= 1;
  wo.done += 1;
  if (wo.left > 0 && wo.left <= 3) sound.play('click');
  if (wo.left <= 0) nextStep();
  if (wo.running) renderWorkout();
}

function setRunning(on) {
  wo.running = on;
  clearInterval(wo.timer);
  if (on) wo.timer = setInterval(tickWorkout, 1000);
  keepAwake(on);
  renderWorkout();
}

function finishWorkout(complete = false) {
  const minutes = Math.round(wo.done / 60);
  setRunning(false);
  $('#workoutDialog').close('done');
  Object.assign(wo, { i: 0, left: WORKOUT[0].secs, done: 0 });
  if (minutes < 1) return;
  const d = L.wellnessDay(state);
  wellnessFlow({ workout: d.workout + minutes }, $('#guidedBtn'));
  toast({ title: complete ? 'Workout complete!' : 'Workout logged', body: `${minutes} minutes added to today.`, icon: 'i-workout', kind: 'good' });
  if (complete) fx.confetti({ count: 90 });
}

$('#guidedBtn').addEventListener('click', () => {
  renderWorkout();
  openDialog($('#workoutDialog'));
  $('#woPlay').focus();
});
$('#woPlay').addEventListener('click', () => {
  sound.play('click');
  setRunning(!wo.running);
});
$('#woSkip').addEventListener('click', () => {
  nextStep();
  renderWorkout();
});
$('#woFinish').addEventListener('click', () => finishWorkout(false));
$('#workoutDialog').addEventListener('close', () => {
  if (wo.running) setRunning(false);
});

buildBody();

/* ---------- home, goals and journal ---------- */

const GLOW = ['#a78bfa', '#22d3ee', '#ffffff'];
const MOOD_LABEL = { rough: 'Rough', low: 'Low', okay: 'Okay', good: 'Good', great: 'Great' };
const fmtDay = (key, long = false) =>
  new Intl.DateTimeFormat(undefined, long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' }).format(new Date(`${key}T12:00:00`));

/** 0 to 100: half for today's tasks, half for the four body-care goals. */
function dayScore() {
  const total = state.quests.length;
  const done = state.quests.filter((q) => q.done).length;
  const d = L.wellnessDay(state);
  const met = ['water', 'sleep', 'workout', 'skin'].filter((k) => L.GOAL_MET[k](d)).length;
  const parts = [met / 4];
  if (total) parts.push(done / total);
  return Math.round((100 * parts.reduce((a, b) => a + b, 0)) / parts.length);
}

let shownScore = 0;
function renderHome() {
  const score = dayScore();
  const C = 2 * Math.PI * 52;
  const ring = $('#dayRing');
  ring.style.strokeDasharray = `${C}`;
  ring.style.strokeDashoffset = `${C * (1 - score / 100)}`;
  fx.countUp($('#dayPct'), shownScore, score, 800);
  shownScore = score;
  $('#dayRingWrap').setAttribute('aria-label', `Today's score: ${score} out of 100`);
  $('#dayRingWrap').classList.toggle('is-full', score === 100);
  const streak = streakNow();
  $('#homeStreak').textContent = String(streak);
  $('#homeXp').textContent = String(state.history[state.day]?.xp || 0);
  const pending = state.quests.filter((q) => !q.done);
  $('#homePending').textContent = String(pending.length);

  const tick = $('#questTpl').content.querySelector('.quest__check');
  $('#nextList').replaceChildren(
    ...pending.slice(0, 4).map((q) => {
      const cat = L.CATEGORIES[q.category];
      const check = tick.cloneNode(true);
      check.setAttribute('aria-label', `Complete task: ${q.name}`);
      return h(
        'li',
        { class: 'next__item', 'data-id': q.id, style: `--c:${cat.color}` },
        check,
        h('div', { class: 'next__body' }, h('p', { class: 'next__name', text: q.name }), h('p', { class: 'next__meta', text: `${cat.label} · +${L.rewardFor(q, state.hero, streak).xp} XP` })),
      );
    }),
  );
  $('#nextEmpty').hidden = pending.length > 0;
  $('#nextEmpty').textContent = state.quests.length ? 'Nothing pending. Nice work today.' : 'No tasks yet. Add one in Tasks.';

  const active = state.goals.filter((g) => !g.doneAt);
  $('#goalsPeek').replaceChildren(
    ...active.slice(0, 3).map((g) => {
      const pct = Math.round((g.progress / g.target) * 100);
      return h(
        'li',
        { class: 'peek__goal', style: `--p:${pct}%` },
        h('div', { class: 'peek__row' }, h('span', { text: g.title }), h('b', { text: `${g.progress}/${g.target}` })),
        h('div', { class: 'goal__bar', 'aria-hidden': 'true' }, h('span')),
      );
    }),
  );
  $('#goalsPeekEmpty').hidden = active.length > 0;
  $('#goalsPeekEmpty').textContent = state.goals.length ? 'Every goal reached. Set a new one.' : 'No goals yet. Set one for the weeks ahead.';

  const entry = state.journal[state.day];
  $('#journalPeek').replaceChildren(
    ...(entry
      ? [h('span', { class: `mood-dot mood--${entry.mood || 'none'}`, 'aria-hidden': 'true' }), h('span', { text: entry.text ? entry.text.slice(0, 140) + (entry.text.length > 140 ? '…' : '') : `Feeling ${MOOD_LABEL[entry.mood].toLowerCase()} today.` })]
      : [h('span', { text: `You haven't written today. A few lines earn +${L.JOURNAL_XP} XP.` })]),
  );
  $('#journalPeekBtn').textContent = entry ? "Edit today's entry" : "Write today's entry";
}

$('#nextList').addEventListener('click', (e) => {
  const btn = e.target.closest('.quest__check');
  const li = btn?.closest('.next__item');
  if (!li || btn.getAttribute('aria-disabled') === 'true') return;
  completeFlow(li.dataset.id, btn, li);
});

/* goals */

function goalItem(g) {
  const pct = Math.round((g.progress / g.target) * 100);
  const left = L.daysLeft(g, state.day);
  const due = g.doneAt
    ? `Reached ${fmtDay(g.doneAt)}`
    : left == null
      ? 'No deadline'
      : left > 1
        ? `${left} days left`
        : left === 1
          ? '1 day left'
          : left === 0
            ? 'Due today'
            : `${-left} day${left === -1 ? '' : 's'} overdue`;
  const unit = g.unit ? ` ${g.unit}` : '';
  const late = !g.doneAt && left != null && left < 0;
  return h(
    'li',
    { class: `goal${g.doneAt ? ' is-done' : ''}${late ? ' is-late' : ''}`, 'data-id': g.id, style: `--p:${pct}%` },
    h('div', { class: 'goal__ring', 'aria-hidden': 'true' }, h('span', { text: `${pct}%` })),
    h(
      'div',
      { class: 'goal__body' },
      h('p', { class: 'goal__title', text: g.title }),
      h('p', { class: 'goal__meta', text: `${g.progress} / ${g.target}${unit} · ${due}` }),
      h('div', { class: 'goal__bar', role: 'progressbar', 'aria-label': g.title, 'aria-valuemin': '0', 'aria-valuemax': String(g.target), 'aria-valuenow': String(g.progress) }, h('span')),
    ),
    h(
      'div',
      { class: 'goal__tools' },
      ...(g.doneAt
        ? [h('span', { class: 'goal__badge' }, icon('i-check'), 'Done')]
        : [
            h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'data-act': 'minus', 'aria-label': `Take 1 off ${g.title}` }, icon('i-minus')),
            h('button', { class: 'btn btn--soft btn--sm', type: 'button', 'data-act': 'plus', 'aria-label': `Add 1 to ${g.title}` }, icon('i-plus'), '1'),
          ]),
      h('button', { class: 'icon-btn icon-btn--sm goal__del', type: 'button', 'data-act': 'delete', 'aria-label': `Delete goal: ${g.title}` }, icon('i-trash')),
    ),
  );
}

function renderGoals({ focus = null, fresh = null } = {}) {
  const order = [...state.goals.filter((g) => !g.doneAt), ...state.goals.filter((g) => g.doneAt)];
  $('#goalList').replaceChildren(...order.map(goalItem));
  $('#goalEmpty').hidden = state.goals.length > 0;
  $('#goalDeadline').min = state.day;
  if (fresh && !calm()) $(`.goal[data-id="${fresh}"]`)?.classList.add('is-new');
  if (focus) {
    const [id, act] = focus;
    ($(`.goal[data-id="${id}"] [data-act="${act}"]`) || $(`.goal[data-id="${id}"] [data-act="delete"]`))?.focus();
  }
}

$('#goalForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const res = L.addGoal(state, { title: $('#goalTitle').value, target: Number($('#goalTarget').value), unit: $('#goalUnit').value, deadline: $('#goalDeadline').value || null });
  if (!res.ok) {
    toast({ title: res.reason, kind: 'warn', icon: 'i-target', timeout: 3200 });
    sound.play('error');
    shake($('#goalForm'));
    return;
  }
  save();
  $('#goalTitle').value = '';
  $('#goalUnit').value = '';
  $('#goalDeadline').value = '';
  $('#goalTarget').value = '10';
  sound.play('add');
  renderGoals({ fresh: res.goal.id });
  renderHome();
  announce(`Goal added: ${res.goal.title}.`);
});

$('#goalList').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-act]');
  const li = btn?.closest('.goal');
  const g = li && state.goals.find((x) => x.id === li.dataset.id);
  if (!g) return;
  const act = btn.dataset.act;
  if (act === 'delete') {
    const before = structuredClone(state);
    L.removeGoal(state, g.id);
    save();
    renderGoals();
    renderHome();
    sound.play('click');
    offerUndo(before, { title: 'Goal deleted', body: g.title, icon: 'i-trash' });
    $('#goalTitle').focus();
    return;
  }
  const r = btn.getBoundingClientRect();
  const res = L.stepGoal(state, g.id, act === 'plus' ? 1 : -1);
  if (!res) return;
  save();
  renderGoals({ focus: [g.id, act] });
  renderHome();
  if (!res.completed) {
    sound.play(act === 'plus' ? 'add' : 'click');
    if (act === 'plus') fx.burst(r.left + r.width / 2, r.top + r.height / 2, { colors: GLOW, count: 10, speed: 3.5 });
    announce(`${g.title}: ${g.progress} of ${g.target}.`);
    return;
  }
  fx.burst(r.left + r.width / 2, r.top + r.height / 2, { colors: GLOW, count: 40 });
  fx.floatText(r.left + r.width / 2, r.top - 6, `+${L.GOAL_XP} XP`, 'xp');
  sound.play('achievement');
  toast({ title: 'Goal reached', body: `${g.title} · +${L.GOAL_XP} XP · +${L.GOAL_GOLD} gold`, icon: 'i-target', kind: 'ach' });
  announce(`Goal reached: ${g.title}. Plus ${L.GOAL_XP} XP.`);
  renderLevel();
  renderGold();
  renderStats();
  renderHeatmap();
  renderAchievements();
  if (res.levels.length) setTimeout(() => showLevelUp(res.levels), 900);
  res.unlocked.forEach((a, i) => setTimeout(() => achievementToast(a), 1300 + i * 700));
});

/* journal */

let journalDirty = false;

function buildMoods() {
  $('#moods').append(
    ...L.MOODS.map((m, i) =>
      h('label', { class: `mood mood--${m}`, style: `--lv:${i}` }, h('input', { type: 'radio', name: 'mood', value: m }), h('span', { class: 'mood__dot', 'aria-hidden': 'true' }), h('span', { class: 'mood__label', text: MOOD_LABEL[m] })),
    ),
  );
}

/** Today's finished tasks, met habits and goal steps, in words. */
function didToday() {
  const out = state.quests.filter((q) => q.done).map((q) => q.name);
  const d = L.wellnessDay(state);
  if (d.water > 0) out.push(`Drank ${d.water} glass${d.water === 1 ? '' : 'es'} of water`);
  if (d.sleep != null) out.push(`Slept ${fmtHours(d.sleep)}`);
  if (d.workout > 0) out.push(`Worked out for ${d.workout} min`);
  if (L.routineDone(d, 'am')) out.push('Morning skincare');
  if (L.routineDone(d, 'pm')) out.push('Evening skincare');
  for (const g of state.goals) {
    const n = g.log[state.day];
    if (n > 0) out.push(`${g.title}: +${n}${g.unit ? ` ${g.unit}` : ''}`);
  }
  return out;
}

function updateJournalCount() {
  $('#journalCount').textContent = `${$('#journalText').value.length} / ${L.JOURNAL_MAX}`;
}

function renderJournal(reset = false) {
  const entry = state.journal[state.day];
  $('#entryTitle').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${state.day}T12:00:00`));
  $('#entryState').textContent = entry ? 'Saved' : 'Not written yet';
  if (reset || !journalDirty) {
    $('#journalText').value = entry?.text || '';
    $$('#moods input').forEach((r) => (r.checked = r.value === entry?.mood));
    journalDirty = false;
  }
  updateJournalCount();
  const did = didToday();
  $('#didList').replaceChildren(
    ...(did.length ? did.map((t) => h('li', {}, icon('i-check'), h('span', { text: t }))) : [h('li', { class: 'did__none', text: 'Nothing logged yet today. Finished tasks, habits and goal steps show up here.' })]),
  );
  $('#journalSave').textContent = entry ? 'Update entry' : `Save entry · +${L.JOURNAL_XP} XP`;

  const days = Object.keys(state.journal)
    .filter((k) => k !== state.day)
    .sort()
    .reverse();
  $('#pastEmpty').hidden = days.length > 0;
  $('#pastList').replaceChildren(
    ...days.slice(0, 60).map((k) => {
      const e = state.journal[k];
      return h(
        'li',
        {},
        h(
          'details',
          { class: 'past__item' },
          h(
            'summary',
            {},
            h('span', { class: `mood-dot mood--${e.mood || 'none'}`, 'aria-hidden': 'true' }),
            h('span', { class: 'past__date', text: fmtDay(k, true) }),
            h('span', { class: 'past__mood', text: e.mood ? MOOD_LABEL[e.mood] : '' }),
            h('span', { class: 'past__count', text: e.did.length ? `${e.did.length} done` : '' }),
          ),
          e.text ? h('p', { class: 'past__text', text: e.text }) : null,
          e.did.length ? h('ul', { class: 'past__did' }, ...e.did.map((t) => h('li', { text: t }))) : null,
        ),
      );
    }),
  );
}

$('#journalText').addEventListener('input', () => {
  journalDirty = true;
  updateJournalCount();
});
$('#moods').addEventListener('change', () => {
  journalDirty = true;
  sound.play('click');
});
$('#journalForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const res = L.saveJournal(state, { mood: $('#moods input:checked')?.value || null, text: $('#journalText').value, did: didToday() });
  if (!res.ok) {
    toast({ title: res.reason, kind: 'warn', icon: 'i-journal', timeout: 3000 });
    sound.play('error');
    shake($('#journalForm'));
    return;
  }
  save();
  journalDirty = false;
  const r = $('#journalSave').getBoundingClientRect();
  if (res.xp) {
    fx.burst(r.left + r.width / 2, r.top + r.height / 2, { colors: GLOW, count: 30 });
    fx.floatText(r.left + r.width / 2, r.top - 6, `+${res.xp} XP`, 'xp');
    sound.play('complete');
  } else {
    sound.play('add');
  }
  toast({ title: res.xp ? 'Entry saved' : 'Entry updated', body: res.xp ? `+${res.xp} XP for showing up for yourself.` : 'Your changes are saved.', icon: 'i-journal', kind: 'good' });
  announce(res.xp ? `Journal entry saved. Plus ${res.xp} XP.` : 'Journal entry updated.');
  renderLevel();
  renderJournal(true);
  renderHome();
  renderStats();
  renderHeatmap();
  renderAchievements();
  if (res.levels.length) setTimeout(() => showLevelUp(res.levels), 800);
  res.unlocked.forEach((a, i) => setTimeout(() => achievementToast(a), 1200 + i * 700));
});

/* navigation */

const TABS = ['home', 'tasks', 'focus', 'goals', 'journal', 'you'];
const TAB_ALIAS = { today: 'home', hero: 'you', glow: 'you', progress: 'you', quests: 'tasks' };

function moveDockGlow() {
  const b = $('.dock [aria-current="page"]');
  const g = $('.dock__glow');
  if (!b || !g) return;
  g.style.width = `${b.offsetWidth}px`;
  g.style.transform = `translateX(${b.offsetLeft}px)`;
}

/** Cards rise in one after another when a screen opens. */
function stagger(view) {
  if (!view || calm()) return;
  const items = $$(':scope > *, :scope > .games > *, :scope > .home-grid > *, :scope > .journal-grid > *, :scope > .progress-grid > *, :scope > .glow > *, :scope > .goal-list > *', view).filter(
    (el) => !el.classList.contains('games') && !el.classList.contains('home-grid') && !el.classList.contains('journal-grid') && !el.classList.contains('progress-grid') && !el.classList.contains('glow') && !el.classList.contains('goal-list'),
  );
  items.slice(0, 18).forEach((el, i) => {
    el.style.setProperty('--i', String(i));
    el.classList.remove('rise-in');
    void el.offsetWidth;
    el.classList.add('rise-in');
  });
}

function setTab(tab) {
  tab = TAB_ALIAS[tab] || tab;
  if (!TABS.includes(tab)) tab = 'home';
  if (document.body.dataset.tab === tab) return;
  document.body.dataset.tab = tab;
  $$('.dock [data-tab]').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  moveDockGlow();
  glow.warp();
  const db = $(`.dock [data-tab="${tab}"]`);
  if (db) fx.replay(db, 'is-pop', 520);
  window.scrollTo({ top: 0, behavior: 'auto' });
  if (tab === 'you') renderGlow();
  if (tab === 'journal') renderJournal();
  if (tab === 'goals') renderGoals();
  if (tab === 'focus') renderFocus();
  if (tab === 'home') renderHome();
  stagger($(`#${tab}`));
  if (!calm()) fx.replay($(`#${tab} .view__title`), 'flare-in', 1150);
}
$$('.dock [data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
$$('[data-go]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.go)));
$('#miniMe').addEventListener('click', () => setTab('you'));
window.addEventListener('resize', moveDockGlow);
document.fonts?.ready.then(moveDockGlow);

/* tasks: pending, done or all */
let status = 'pending';
$('#statusSeg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-status]');
  if (!b) return;
  status = b.dataset.status;
  $$('#statusSeg [data-status]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  renderQuests();
});

/* ---------- focus: brain games and scroll breaks ---------- */

const URGE_POOL = ['breathe', 'breathe', 'reflex', 'ink', 'spot'];
const game = { id: null, stop: null, urge: false };

/** The last ten scores as a tiny line; up is always better. */
function sparkline(id) {
  const list = (state.focus.scores[id] || []).slice(-10).map((x) => x[1]);
  if (list.length < 2) return null;
  const lo = Math.min(...list);
  const span = Math.max(...list) - lo || 1;
  const low = L.GAMES[id].better === 'low';
  const pts = list.map((v, i) => {
    const y = low ? 1 - (v - lo) / span : (v - lo) / span;
    return `${((i / (list.length - 1)) * 100).toFixed(1)},${(25 - y * 21).toFixed(1)}`;
  });
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'spark');
  svg.setAttribute('viewBox', '0 0 100 28');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(SVG_NS, 'polyline');
  line.setAttribute('points', pts.join(' '));
  svg.append(line);
  return svg;
}

function bestText(id) {
  const best = state.focus.best[id];
  if (id === 'breathe') {
    const last = state.focus.scores.breathe?.at(-1)?.[0];
    return last ? `Last: ${last === state.day ? 'today' : fmtDay(last)}` : 'Not tried yet';
  }
  return best == null ? 'Not played yet' : `Best: ${gameInfo(id).fmt(best)}`;
}

/** "45.0 s or faster", "Level 6 or more". */
function goalText(id, v) {
  return `${gameInfo(id).fmt(v)} or ${L.GAMES[id].better === 'low' ? 'faster' : 'more'}`;
}

/** Ten small dots: cleared stages filled, the current one glowing. */
function pips(info) {
  const wrap = h('span', { class: 'pips', 'aria-hidden': 'true' });
  for (let i = 1; i <= L.STAGE_MAX; i += 1) wrap.append(h('i', { class: i < info.stage || info.mastered ? 'is-on' : i === info.stage ? 'is-now' : '' }));
  return wrap;
}

function stageBadge(info) {
  if (info.mastered) return ['Mastered', 'is-master'];
  if (info.strikes) return [`Strike ${info.strikes} of ${L.STRIKES_TO_DROP}`, 'is-strike'];
  if (info.stage > 1) return ['Proven', 'is-proven'];
  return [info.peak ? 'Proven' : 'New', info.peak ? 'is-proven' : 'is-new'];
}

function renderRank() {
  const r = L.brainRank(state);
  $('#rankName').textContent = r.name;
  $('#rankPts').textContent = `${r.points} / ${r.max} stage points`;
  const span = r.next ? r.next.at - r.floor : 1;
  $('#rankFill').style.width = `${r.next ? Math.round(((r.points - r.floor) / span) * 100) : 100}%`;
  $('#rankSub').textContent = r.next
    ? `${r.next.at - r.points} more stage${r.next.at - r.points === 1 ? '' : 's'} to ${r.next.name}. Your rank counts the stages you hold today, so a stage you lose costs you points.`
    : 'The top rank. Hold your stages to keep it.';
  $('#proofList').replaceChildren(
    ...L.STAGED.map((id) => {
      const g = gameInfo(id);
      const info = L.stageInfo(state, id);
      const [badge, cls] = stageBadge(info);
      const next = info.mastered ? 'All ten stages cleared' : `Clear stage ${info.stage}: ${goalText(id, info.target)}`;
      return h(
        'li',
        {},
        h(
          'button',
          { class: 'proof__row', type: 'button', 'data-game': id, style: `--c:${g.color}` },
          h('span', { class: 'proof__icon' }, icon(g.icon)),
          h('span', { class: 'proof__text' }, h('b', { text: `${g.name} · stage ${info.stage}` }), h('small', { text: next })),
          pips(info),
          h('span', { class: `proof__badge ${cls}`, text: badge }),
        ),
      );
    }),
  );
}

function renderFocus() {
  renderRank();
  const daily = L.dailyGames(state.day);
  const fd = L.focusDay(state);
  const n = daily.filter((g) => fd.played.includes(g)).length;
  $('#brainState').textContent = fd.done ? 'Done today' : `${n} / ${daily.length}`;
  $('#brainState').classList.toggle('is-done', !!fd.done);
  $('#brainSub').textContent = fd.done
    ? `Brain workout done: +${L.BRAIN_XP} XP and ${L.BRAIN_MIND} Mind points. Keep playing to beat your bests.`
    : `Play all three today for +${L.BRAIN_XP} XP and ${L.BRAIN_MIND} Mind points. Each game's first play of the day pays +${L.GAME_XP} XP.`;
  $('#brainList').replaceChildren(
    ...daily.map((id, i) => {
      const g = gameInfo(id);
      const done = fd.played.includes(id);
      return h(
        'li',
        {},
        h(
          'button',
          { class: `brain__item${done ? ' is-done' : ''}`, type: 'button', 'data-game': id, style: `--c:${g.color}`},
          h('span', { class: 'brain__num', text: done ? null : String(i + 1) }, done ? icon('i-check') : null),
          h('span', { class: 'brain__icon' }, icon(g.icon)),
          h('span', { class: 'brain__text' }, h('b', { text: g.name }), h('small', { text: `${g.sense} · stage ${L.gameStage(state, id)}` })),
          h('span', { class: 'brain__go', text: done ? 'Again' : 'Play' }),
        ),
      );
    }),
  );
  $('#gameGrid').replaceChildren(
    ...GAME_INFO.map((g) =>
      h(
        'li',
        {},
        h(
          'button',
          { class: 'game-card', type: 'button', 'data-game': g.id, style: `--c:${g.color}`},
          h(
            'span',
            { class: 'game-card__top' },
            h('span', { class: 'game-card__icon' }, icon(g.icon)),
            h('span', { class: 'game-card__sense', text: g.sense }),
            daily.includes(g.id) ? h('span', { class: `game-card__today${fd.played.includes(g.id) ? ' is-done' : ''}`, text: fd.played.includes(g.id) ? 'Played' : 'Today' }) : null,
          ),
          h('span', { class: 'game-card__name', text: g.name }),
          h('span', { class: 'game-card__blurb', text: g.blurb }),
          L.stageInfo(state, g.id) ? h('span', { class: 'game-card__stage' }, h('span', { text: L.stageInfo(state, g.id).mastered ? 'Mastered' : `Stage ${L.gameStage(state, g.id)}` }), pips(L.stageInfo(state, g.id))) : null,
          h('span', { class: 'game-card__foot' }, h('span', { class: 'game-card__best', text: bestText(g.id) }), sparkline(g.id)),
        ),
      ),
    ),
  );
  $('#urgeCount').textContent = state.counters.urges ? `Swapped today: ${fd.urges} · all time: ${state.counters.urges}` : 'No urges swapped yet. The next one is yours.';

  $('#sharpenSub').textContent = fd.done ? `Brain workout done. +${L.BRAIN_XP} XP earned today.` : `Today's brain workout: ${n} of ${daily.length} played. Finish all three for +${L.BRAIN_XP} XP.`;
  $('#sharpenGames').replaceChildren(
    ...daily.map((id) => {
      const g = gameInfo(id);
      const done = fd.played.includes(id);
      return h(
        'li',
        {},
        h(
          'button',
          { class: `sharpen__chip${done ? ' is-done' : ''}`, type: 'button', 'data-game': id, style: `--c:${g.color}`},
          h('span', { class: 'sharpen__ic' }, icon(done ? 'i-check' : g.icon)),
          h('span', { class: 'sharpen__txt' }, h('b', { text: g.name }), h('small', { text: done ? `${g.sense} · played` : `${g.sense} · stage ${L.gameStage(state, id)}` })),
        ),
      );
    }),
  );
}

function openGame(id, { urge = false } = {}) {
  const g = gameInfo(id);
  if (!g) return;
  game.stop?.();
  game.stop = null;
  game.id = id;
  game.urge = urge;
  const d = $('#gameDialog');
  d.style.setProperty('--c', g.color);
  $('#gameIcon').replaceChildren(icon(g.icon));
  $('#gameSense').textContent = urge ? 'Scroll swap' : g.sense;
  $('#gameTitle').textContent = g.name;
  $('#gameHow').textContent = urge ? `Good catch. Give this one minute, then see if you still want to scroll. ${g.how}` : g.how;
  $('#gameBest').textContent = bestText(id);
  renderStageInfo(id);
  $('#gameHud').textContent = '';
  $('#gameIntro').hidden = false;
  $('#gameStage').hidden = true;
  $('#gameResult').hidden = true;
  openDialog(d);
  $('#gameStart').focus();
}

function renderStageInfo(id) {
  const info = L.stageInfo(state, id);
  const box = $('#gameStageInfo');
  box.hidden = !info;
  if (!info) return;
  const rows = [h('p', { class: 'stageinfo__head' }, h('b', { text: `Stage ${info.stage} of ${L.STAGE_MAX}` }), pips(info))];
  rows.push(h('p', { class: 'stageinfo__row' }, h('span', { text: info.mastered ? 'Mastered. Stay sharp:' : 'Clear it:' }), h('b', { text: goalText(id, info.target) })));
  if (info.keep != null)
    rows.push(
      h(
        'p',
        { class: `stageinfo__row${info.strikes ? ' is-strike' : ''}` },
        h('span', { text: 'Keep it:' }),
        h('b', { text: goalText(id, info.keep) }),
        info.strikes ? h('small', { text: ` strike ${info.strikes} of ${L.STRIKES_TO_DROP}` }) : null,
      ),
    );
  rows.push(h('p', { class: 'stageinfo__note', text: stageNote(id, info.stage) }));
  box.replaceChildren(...rows);
}

function beginGame() {
  const id = game.id;
  game.tier = L.gameStage(state, id);
  $('#gameIntro').hidden = true;
  $('#gameResult').hidden = true;
  const stage = $('#gameStage');
  stage.hidden = false;
  let last = '';
  game.stop = startGame(id, stage, {
    hud: (t) => {
      if (t !== last) $('#gameHud').textContent = last = t;
    },
    done: (score, summary) => finishGame(id, score, summary),
    tone: (f, dur, o = {}) => {
      if (o.soft && !sound.enabled) return;
      try {
        note(f, dur, o);
      } catch {
        /* audio is optional */
      }
    },
    sfx: (name) => sound.play(name),
    tier: L.stageInfo(state, id) ? game.tier : 1,
  });
}

function nextDaily() {
  const fd = L.focusDay(state);
  return L.dailyGames(state.day).find((g) => !fd.played.includes(g)) || null;
}

function finishGame(id, score, summary) {
  if (game.id !== id || !game.stop) return;
  const stop = game.stop;
  game.stop = null;
  stop();
  const urge = game.urge;
  game.urge = false;
  const rankBefore = L.brainRank(state);
  const res = L.recordGame(state, id, score, { urge, stage: L.stageInfo(state, id) ? game.tier : null });
  const g = gameInfo(id);
  $('#resStage').hidden = true;
  $('#gameStage').hidden = true;
  $('#gameResult').hidden = false;
  if (!res.ok) {
    $('#resKicker').textContent = 'Not saved';
    $('#resScore').textContent = '–';
    $('#resUnit').textContent = '';
    $('#resSummary').textContent = res.reason;
    $('#resReward').replaceChildren();
    return;
  }
  save();
  const first = res.prev == null;
  const calmGame = id === 'breathe';
  $('#resKicker').textContent = calmGame ? (urge ? 'Reset done' : 'Nicely done') : first ? 'First score' : res.best ? 'New best' : 'Done';
  $('#resKicker').classList.toggle('is-best', res.best && !first && !calmGame);
  $('#resScore').textContent = g.fmt(score);
  $('#resUnit').textContent = !first && !calmGame ? `${g.unit} · best ${g.fmt(state.focus.best[id])}` : g.unit;
  $('#resSummary').textContent = summary;
  const st = res.stage;
  if (st) {
    const box = $('#resStage');
    box.hidden = false;
    box.className = `game__stageres is-${st.kind}`;
    const nextInfo = L.stageInfo(state, id);
    const text = {
      cleared: () => st.mastered ? [`Stage ${st.stage} cleared`, `You have mastered ${g.name}. Keep hitting ${goalText(id, st.target)} to stay on top.`] : [`Stage ${st.stage} cleared`, `Stage ${st.next} is unlocked and starts harder. Clear it with ${goalText(id, nextInfo.target)}.`],
      held: () => [`Stage ${st.stage} held`, `To clear it you need ${goalText(id, st.target)}.`],
      strike: () => [`Strike ${st.strikes} of ${L.STRIKES_TO_DROP}`, `That was under your stage ${st.stage} bar of ${goalText(id, st.keep)}. Hit it next time to keep your stage.`],
      dropped: () => [`Back to stage ${st.stage}`, `Three misses in a row under the bar. Win stage ${st.from} back with ${goalText(id, nextInfo.target)}.`],
    }[st.kind]();
    box.replaceChildren(h('b', { text: text[0] }), h('span', { text: text[1] }));
    if (st.kind === 'cleared') {
      $('#resKicker').textContent = st.mastered ? 'Mastered' : 'Stage cleared';
      $('#resKicker').classList.add('is-best');
    }
  }
  const fd = L.focusDay(state);
  const lines = [];
  if (res.xp) lines.push(h('span', { class: 'xp-pill', text: `+${res.xp} XP` }));
  if (res.brain) lines.push(h('span', { class: 'reward-line', text: `Brain workout complete: +${L.BRAIN_MIND} Mind` }));
  if (st?.xp) lines.push(h('span', { class: 'reward-line', text: `First clear of stage ${st.stage}: +${st.xp} XP, +${st.mind} Mind` }));
  if (urge) lines.push(h('span', { class: 'reward-line', text: `Urge swapped (${fd.urges} today)` }));
  if (!res.xp && !urge) lines.push(h('span', { class: 'reward-line muted', text: 'XP is paid on the first play of each game a day.' }));
  $('#resReward').replaceChildren(...lines);
  const nx = urge ? null : nextDaily();
  $('#resNext').dataset.next = nx || '';
  $('#resNext span').textContent = nx ? `Next: ${gameInfo(nx).name}` : urge ? 'Back to my day' : 'Done';
  announce(`${g.name}: ${g.fmt(score)}. ${res.best && !first ? 'New best. ' : ''}${st ? `${$('#resStage b').textContent}. ` : ''}${res.xp ? `Plus ${res.xp} XP.` : ''}`);
  const rankAfter = L.brainRank(state);
  if (rankAfter.index !== rankBefore.index) {
    const up = rankAfter.index > rankBefore.index;
    toast(up ? { title: `New brain rank: ${rankAfter.name}`, body: `${rankAfter.points} stage points. Hold your stages to keep it.`, icon: 'i-star', kind: 'ach' } : { title: `Brain rank down to ${rankAfter.name}`, body: 'You lost a stage. Win it back to climb again.', icon: 'i-focus', kind: 'warn' });
  }
  sound.play(st?.kind === 'cleared' ? 'level' : res.brain || (res.best && !first) ? 'achievement' : st?.kind === 'dropped' ? 'undo' : 'complete');
  fx.replay($('#gameResult'), 'is-in', 700);
  $('#resNext').focus({ preventScroll: true });
  requestAnimationFrame(() => {
    const r = $('#resScore').getBoundingClientRect();
    if (st?.kind === 'cleared') fx.shockwave(r.left + r.width / 2, r.top + r.height / 2, { colors: [g.color, '#fbbf24', '#ffffff'], size: 320 });
    else if (res.best && !first) fx.shockwave(r.left + r.width / 2, r.top + r.height / 2, { colors: [g.color, '#ffffff', '#a78bfa'], size: 260 });
    else if (res.brain) fx.shockwave(r.left + r.width / 2, r.top + r.height / 2, { colors: [g.color, '#22d3ee', '#ffffff'], size: 300 });
    else fx.ring(r.left + r.width / 2, r.top + r.height / 2, { color: g.color, size: 140, life: 40, width: 3 });
    if (res.xp || res.best) {
      fx.burst(r.left + r.width / 2, r.top + r.height / 2, { colors: [g.color, '#ffffff', '#a78bfa'], count: res.brain ? 60 : 30 });
      if (res.xp) fx.floatText(r.left + r.width / 2, r.top - 8, `+${res.xp} XP`, 'xp');
    }
  });
  renderFocus();
  renderLevel();
  renderStats();
  if (st?.kind === 'cleared') fx.replay($('#resStage'), 'is-pop', 900);
  renderHeatmap();
  renderAchievements();
  renderHome();
  if (res.levels.length) setTimeout(() => showLevelUp(res.levels), 900);
  res.unlocked.forEach((a, i) => setTimeout(() => achievementToast(a), 300 + i * 700));
}

function urgeReset() {
  sound.play('click');
  openGame(URGE_POOL[Math.floor(Math.random() * URGE_POOL.length)], { urge: true });
}

$('#gameStart').addEventListener('click', beginGame);
$('#resAgain').addEventListener('click', () => {
  $('#gameBest').textContent = bestText(game.id);
  beginGame();
});
$('#resNext').addEventListener('click', () => {
  const nx = $('#resNext').dataset.next;
  if (nx) openGame(nx);
  else $('#gameDialog').close();
});
$('#gameDialog').addEventListener('close', () => {
  game.stop?.();
  game.stop = null;
  game.urge = false;
  flushToasts();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-game]');
  if (b && !b.closest('#gameDialog')) openGame(b.dataset.game);
});
$('#urgeBtn').addEventListener('click', urgeReset);
$('#homeUrge').addEventListener('click', urgeReset);

/* ---------- start ---------- */

buildMoods();
buildRadar();
renderAddForm();
renderHeader();
renderHero();
renderToday();
renderQuests();
renderStats();
renderHeatmap();
renderAchievements();
renderBody();
renderGoals();
renderJournal(true);
renderFocus();
renderHome();
moveDockGlow();
document.body.classList.add('is-ready');
stagger($('#home'));

if (loaded.migrated) {
  save();
  toast({ title: `Welcome back, ${state.hero.name}`, body: 'LevelUp Daily has a new look. Your level, stats and quests came with you.', icon: 'i-sparkle', kind: 'good', timeout: 8000 });
}
if (!state.onboarded) openHeroEditor(true);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
