import * as L from './logic.js';
import { avatarSVG } from './avatar.js';
import { fx, sound, calm } from './fx.js';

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
  balanced: 'i-penta', early: 'i-sun', owl: 'i-moon', shopper: 'i-bag',
};
const SKINS = ['#ffe0c7', '#f1c7a1', '#d9a57b', '#b07a52', '#8a5a3c', '#5c3a27'];
const HAIR_COLORS = ['#2b2236', '#5a3a26', '#a0662d', '#e0b25a', '#d9dce8', '#c4473a', '#4b6bd8', '#8e5bd8'];
const OUTFITS = ['#6d5dfc', '#2f9e8f', '#e0584f', '#e39b2d', '#3b82f6', '#d14d9a', '#3c4466', '#4caf50'];
const HAIR_LABEL = { short: 'Short', spiky: 'Spiky', long: 'Long', bun: 'Bun', buzz: 'Buzz' };
const EYE_LABEL = { round: 'Round', happy: 'Happy', sharp: 'Sharp' };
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

function streakNow() {
  return L.computeStreak(state.history, state.day);
}

function classCat(cls = state.hero.cls) {
  return L.CATEGORIES[L.CLASSES[cls].category];
}

function applyAccent() {
  document.documentElement.style.setProperty('--accent', classCat().color);
}

function cheer() {
  const svg = $('#heroAvatar .avatar-svg');
  if (svg && !calm()) fx.replay(svg, 'is-cheer', 900);
}

/* ---------- toasts ---------- */

const pendingToasts = [];

function toast(opts) {
  if ($('#levelDialog')?.open) {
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
  $('#heroAvatar').innerHTML = avatarSVG(hero);
  $('#heroAvatar').setAttribute('aria-label', `${hero.name}, level ${state.level} ${cls.label}. Customize your hero`);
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
        k === 'all' ? null : icon(CAT_ICON[k]),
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
  meta.append(
    h('span', { class: 'quest__cat', text: cat.label }),
    h('span', { class: `diff diff--${q.difficulty}`, text: L.DIFFICULTY[q.difficulty].label }),
    h('span', { text: q.repeat === 'daily' ? 'Daily' : 'One-time' }),
  );
  $('.quest__icon use', li).setAttribute('href', `#${CAT_ICON[q.category]}`);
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
  const visible = order.filter((q) => filter === 'all' || q.category === filter);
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
  fx.burst(cx, cy, { colors: [cat.color, '#ffd76a', '#ffffff'] });
  fx.floatText(cx, cy - 14, `+${reward.xp} XP`, 'xp');
  setTimeout(() => fx.floatText(cx + 26, cy - 4, `+${reward.gold}`, 'gold'), 140);
  sound.play('complete');
  cheer();

  const goldTarget = $('#goldChip');
  fx.coins(btn, goldTarget, Math.min(8, 2 + Math.round(reward.gold / 5)), () => {
    sound.play('coin');
    renderGold();
    fx.replay(goldTarget, 'bump', 500);
  });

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
  $('#lvUnlocks').hidden = unlocks.length === 0;
  openDialog($('#levelDialog'));
  sound.play('level');
  // Wait for the pop-in to finish: while a dialog is animating, it is the reference box for the effects layer.
  setTimeout(() => {
    if ($('#levelDialog').open) fx.confetti();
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
      h('input', { type: 'color', value: current, 'data-name': name, 'aria-label': `Custom ${name === 'skin' ? 'skin tone' : name === 'hairColor' ? 'hair colour' : 'outfit colour'}` }),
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
  swatchGroup($('#skinOptions'), 'skin', SKINS, hero.skin, (i) => `Skin tone ${i + 1}`);
  $('#hairStyleOptions').replaceChildren(...L.HAIR_STYLES.map((s) => radioOption('hairStyle', s, hero.hairStyle, h('span', { class: 'pill', text: HAIR_LABEL[s] }))));
  swatchGroup($('#hairColorOptions'), 'hairColor', HAIR_COLORS, hero.hairColor, (i) => `Hair colour ${i + 1}`);
  $('#eyeOptions').replaceChildren(...L.EYES.map((s) => radioOption('eyes', s, hero.eyes, h('span', { class: 'pill', text: EYE_LABEL[s] }))));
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
  $('#editorAvatar').innerHTML = avatarSVG(draft, { label: `Preview of ${draft.name || 'your hero'}` });
  const cls = L.CLASSES[draft.cls];
  $('#editorCaption').textContent = `${draft.name || 'Your hero'} the ${cls.label}. ${cls.blurb}`;
  $('#heroDialog').style.setProperty('--accent', classCat(draft.cls).color);
}

function openHeroEditor(first = false) {
  draft = structuredClone(state.hero);
  $('#heroDialogTitle').textContent = first ? 'Create your hero' : 'Customize your hero';
  $('#heroDialogSub').textContent = first
    ? 'Every habit you finish is a quest. Your hero levels up with you.'
    : 'Change your look any time. Your level and progress stay the same.';
  $('#heroSave').textContent = first ? 'Begin your adventure' : 'Save hero';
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
  } else if (t.type === 'radio') {
    draft[t.name] = t.value;
    if (['skin', 'hairColor', 'outfit'].includes(t.name)) t.closest('.swatches').querySelector('.swatch--custom').classList.remove('is-custom');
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
  Object.assign(draft, { skin: any(SKINS), hairStyle: any(L.HAIR_STYLES), hairColor: any(HAIR_COLORS), eyes: any(L.EYES), outfit: any(OUTFITS) });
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

function renderShop() {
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
  preview.innerHTML = avatarSVG({ ...state.hero, [item.kind]: item.id });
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

$('#soundBtn').addEventListener('click', () => setSound(!sound.enabled));
$('#soundToggle').addEventListener('change', (e) => setSound(e.target.checked));

$('#settingsBtn').addEventListener('click', () => {
  $('#soundToggle').checked = sound.enabled;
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

function setTab(tab) {
  document.body.dataset.tab = tab;
  $$('.tabbar button').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  window.scrollTo({ top: 0, behavior: 'auto' });
}
$$('.tabbar button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

$('#customizeBtn').addEventListener('click', () => openHeroEditor(false));
$('#heroAvatar').addEventListener('click', () => openHeroEditor(false));
$('#shopBtn').addEventListener('click', openShop);
$('#goldChip').addEventListener('click', openShop);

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
    setTab('quests');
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
  toast({ title: 'A new day begins', body: 'Your daily quests are ready again.', icon: 'i-sun', kind: 'good', timeout: 6000 });
}
setInterval(checkDay, 30_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkDay();
});

/* ---------- start ---------- */

buildRadar();
renderAddForm();
renderHeader();
renderHero();
renderToday();
renderQuests();
renderStats();
renderHeatmap();
renderAchievements();
document.body.classList.add('is-ready');

if (loaded.migrated) {
  save();
  toast({ title: `Welcome back, ${state.hero.name}`, body: 'LevelUp Daily has a new look. Your level, stats and quests came with you.', icon: 'i-sparkle', kind: 'good', timeout: 8000 });
}
if (!state.onboarded) openHeroEditor(true);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
