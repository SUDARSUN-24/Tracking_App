// LevelUp Daily: the game rules. No DOM in here, so the tests run in plain Node.

export const STATS = ['mind', 'strength', 'discipline', 'clarity', 'vitality'];
export const STAT_LABEL = {
  mind: 'Mind',
  strength: 'Strength',
  discipline: 'Discipline',
  clarity: 'Clarity',
  vitality: 'Vitality',
};

export const CATEGORIES = {
  study: { label: 'Study', stat: 'mind', color: '#8ea2ff' },
  workout: { label: 'Workout', stat: 'strength', color: '#ff7a7a' },
  skill: { label: 'Skill', stat: 'discipline', color: '#ffbe55' },
  read: { label: 'Read', stat: 'clarity', color: '#5fe0cf' },
  health: { label: 'Health', stat: 'vitality', color: '#86e88a' },
};

export const CLASSES = {
  scholar: { label: 'Scholar', category: 'study', blurb: 'Knowledge is power.' },
  warrior: { label: 'Warrior', category: 'workout', blurb: 'Stronger every day.' },
  monk: { label: 'Monk', category: 'skill', blurb: 'Practice makes the master.' },
  sage: { label: 'Sage', category: 'read', blurb: 'A page a day.' },
  ranger: { label: 'Ranger', category: 'health', blurb: 'Body and mind in balance.' },
};
export const CLASS_BONUS = 0.2;

export const DIFFICULTY = {
  easy: { label: 'Easy', xp: 10, gold: 4, points: 1 },
  normal: { label: 'Normal', xp: 25, gold: 10, points: 2 },
  hard: { label: 'Hard', xp: 50, gold: 20, points: 3 },
};

export const HAIR_STYLES = ['short', 'spiky', 'long', 'bun', 'buzz'];
export const EYES = ['round', 'happy', 'sharp'];

export const PERFECT_DAY_GOLD = 25;
export const MIN_QUESTS_FOR_PERFECT = 3;
export const MAX_QUESTS = 30;
export const NAME_MAX = 60;
export const HERO_NAME_MAX = 20;

const TITLES = [
  [1, 'Novice'],
  [3, 'Apprentice'],
  [5, 'Adventurer'],
  [8, 'Veteran'],
  [12, 'Champion'],
  [16, 'Hero'],
  [20, 'Legend'],
  [30, 'Mythic'],
];
export function titleFor(level) {
  let title = TITLES[0][1];
  for (const [min, name] of TITLES) if (level >= min) title = name;
  return title;
}

/** XP needed to go from `level` to `level + 1`. Level 1 needs 100. */
export const xpToNext = (level) => 80 + level * 20;

export const SHOP = [
  { id: 'glasses', kind: 'accessory', name: 'Round glasses', price: 30, level: 1 },
  { id: 'headband', kind: 'accessory', name: 'Training headband', price: 45, level: 2 },
  { id: 'wizard', kind: 'accessory', name: 'Wizard hat', price: 90, level: 4 },
  { id: 'crown', kind: 'accessory', name: 'Golden crown', price: 200, level: 8 },
  { id: 'forest', kind: 'backdrop', name: 'Forest', price: 40, level: 1 },
  { id: 'dusk', kind: 'backdrop', name: 'Dusk', price: 40, level: 2 },
  { id: 'ocean', kind: 'backdrop', name: 'Ocean', price: 60, level: 3 },
  { id: 'ember', kind: 'backdrop', name: 'Ember', price: 80, level: 5 },
  { id: 'cosmos', kind: 'backdrop', name: 'Cosmos', price: 150, level: 7 },
  { id: 'slime', kind: 'pet', name: 'Slime', price: 70, level: 2 },
  { id: 'cat', kind: 'pet', name: 'Cat', price: 120, level: 4 },
  { id: 'wisp', kind: 'pet', name: 'Wisp', price: 180, level: 6 },
];
export const FREE_ITEMS = { accessory: 'none', backdrop: 'night', pet: 'none' };
export const isOwned = (s, kind, id) => id === FREE_ITEMS[kind] || s.owned.includes(id);

export const ACHIEVEMENTS = [
  { id: 'first', name: 'First Step', desc: 'Complete your first quest', test: (s) => s.counters.completed >= 1 },
  { id: 'q10', name: 'Getting Going', desc: 'Complete 10 quests', test: (s) => s.counters.completed >= 10 },
  { id: 'q50', name: 'Quest Hunter', desc: 'Complete 50 quests', test: (s) => s.counters.completed >= 50 },
  { id: 'q100', name: 'Centurion', desc: 'Complete 100 quests', test: (s) => s.counters.completed >= 100 },
  { id: 'streak3', name: 'On a Roll', desc: 'Keep a 3-day streak', test: (s) => s.bestStreak >= 3 },
  { id: 'streak7', name: 'Week Warrior', desc: 'Keep a 7-day streak', test: (s) => s.bestStreak >= 7 },
  { id: 'streak30', name: 'Unstoppable', desc: 'Keep a 30-day streak', test: (s) => s.bestStreak >= 30 },
  { id: 'perfect', name: 'Perfect Day', desc: 'Finish every quest in a day (3 or more)', test: (s) => s.counters.perfect >= 1 },
  { id: 'hard5', name: 'Glutton for Glory', desc: 'Complete 5 hard quests', test: (s) => s.counters.hard >= 5 },
  { id: 'lvl5', name: 'Adventurer', desc: 'Reach level 5', test: (s) => s.level >= 5 },
  { id: 'lvl10', name: 'Seasoned', desc: 'Reach level 10', test: (s) => s.level >= 10 },
  { id: 'balanced', name: 'Well Rounded', desc: 'Get every stat to 10', test: (s) => STATS.every((k) => s.stats[k] >= 10) },
  { id: 'early', name: 'Early Bird', desc: 'Complete a quest before 8 a.m.', test: (s) => s.counters.early >= 1 },
  { id: 'owl', name: 'Night Owl', desc: 'Complete a quest after 10 p.m.', test: (s) => s.counters.late >= 1 },
  { id: 'shopper', name: 'Treat Yourself', desc: 'Buy something in the shop', test: (s) => s.counters.bought >= 1 },
];

/* ---------- dates (local time) ---------- */

export function dayKey(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

/** Days in a row with at least one quest done, ending today (or yesterday, if today has none yet). */
export function computeStreak(history, today) {
  let day = today;
  if (!(history[day]?.done > 0)) day = addDays(today, -1);
  let n = 0;
  while (history[day]?.done > 0) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

/** +2% XP per streak day, up to +20%. */
export const streakBonus = (streak) => Math.min(streak, 10) * 0.02;

export function rewardFor(quest, hero, streak) {
  const d = DIFFICULTY[quest.difficulty] || DIFFICULTY.normal;
  const classBonus = CLASSES[hero.cls]?.category === quest.category ? CLASS_BONUS : 0;
  const bonus = classBonus + streakBonus(streak);
  return {
    xp: Math.round(d.xp * (1 + bonus)),
    gold: d.gold,
    points: d.points,
    stat: CATEGORIES[quest.category].stat,
    bonus,
  };
}

/* ---------- state ---------- */

const STARTER = [
  ['Study for 30 minutes', 'study', 'normal'],
  ['Workout or a brisk walk', 'workout', 'normal'],
  ['Practise a skill for 20 minutes', 'skill', 'easy'],
  ['Read 15 pages', 'read', 'easy'],
  ['Drink 8 glasses of water', 'health', 'easy'],
];

export function defaultState(today = dayKey()) {
  return {
    v: 2,
    day: today,
    created: today,
    onboarded: false,
    hero: {
      name: 'Nova',
      cls: 'scholar',
      skin: '#f1c7a1',
      hairStyle: 'short',
      hairColor: '#2b2236',
      outfit: '#6d5dfc',
      eyes: 'round',
      accessory: 'none',
      backdrop: 'night',
      pet: 'none',
    },
    level: 1,
    xp: 0,
    totalXp: 0,
    gold: 0,
    stats: Object.fromEntries(STATS.map((k) => [k, 0])),
    quests: STARTER.map(([name, category, difficulty], i) => ({
      id: `q${i + 1}`,
      name,
      category,
      difficulty,
      repeat: 'daily',
      done: false,
      doneAt: null,
      earned: 0,
    })),
    nextId: STARTER.length + 1,
    history: {},
    counters: { completed: 0, hard: 0, perfect: 0, bought: 0, early: 0, late: 0 },
    achievements: {},
    owned: [],
    bestStreak: 0,
    settings: { sound: true },
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
const int = (v, min = 0, fallback = 0) => (Number.isFinite(Number(v)) ? Math.max(min, Math.floor(Number(v))) : fallback);
const cleanText = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

function cleanQuest(q, i) {
  if (!q || typeof q !== 'object') return null;
  const name = cleanText(q.name, NAME_MAX);
  if (!name) return null;
  return {
    id: typeof q.id === 'string' && /^q\d+$/.test(q.id) ? q.id : `q${1000 + i}`,
    name,
    category: pick(q.category, Object.keys(CATEGORIES), 'study'),
    difficulty: pick(q.difficulty, Object.keys(DIFFICULTY), 'normal'),
    repeat: q.repeat === 'once' ? 'once' : 'daily',
    done: q.done === true,
    doneAt: Number.isFinite(q.doneAt) ? q.doneAt : null,
    earned: int(q.earned),
  };
}

/** Accepts anything (saved data, an imported file, the old v1 app's data) and returns a valid v2 state. */
export function normalize(raw, today = dayKey()) {
  const base = defaultState(today);
  if (!raw || typeof raw !== 'object') return base;
  if (raw.v !== 2) return raw.character || raw.tasks ? fromV1(raw, base, today) : base;

  const s = base;
  s.day = typeof raw.day === 'string' && DAY.test(raw.day) ? raw.day : today;
  s.created = typeof raw.created === 'string' && DAY.test(raw.created) ? raw.created : s.day;
  s.onboarded = raw.onboarded === true;
  s.owned = Array.isArray(raw.owned) ? [...new Set(raw.owned.filter((id) => SHOP.some((i) => i.id === id)))] : [];

  const h = raw.hero || {};
  s.hero.name = cleanText(h.name, HERO_NAME_MAX) || base.hero.name;
  s.hero.cls = pick(h.cls, Object.keys(CLASSES), base.hero.cls);
  for (const k of ['skin', 'hairColor', 'outfit']) if (HEX.test(h[k])) s.hero[k] = h[k];
  s.hero.hairStyle = pick(h.hairStyle, HAIR_STYLES, base.hero.hairStyle);
  s.hero.eyes = pick(h.eyes, EYES, base.hero.eyes);
  for (const kind of Object.keys(FREE_ITEMS)) {
    const id = h[kind];
    const valid = SHOP.some((i) => i.id === id && i.kind === kind) && s.owned.includes(id);
    s.hero[kind] = valid ? id : FREE_ITEMS[kind];
  }

  s.level = int(raw.level, 1, 1);
  s.xp = int(raw.xp);
  s.totalXp = int(raw.totalXp);
  s.gold = int(raw.gold);
  for (const k of STATS) s.stats[k] = int(raw.stats?.[k]);
  for (const k of Object.keys(s.counters)) s.counters[k] = int(raw.counters?.[k]);
  s.bestStreak = int(raw.bestStreak);
  s.settings.sound = raw.settings?.sound !== false;

  if (Array.isArray(raw.quests)) {
    const seen = new Set();
    s.quests = raw.quests
      .slice(0, MAX_QUESTS)
      .map(cleanQuest)
      .filter((q) => q && !seen.has(q.id) && seen.add(q.id));
  }
  const maxId = Math.max(0, ...s.quests.map((q) => Number(q.id.slice(1))));
  s.nextId = Math.max(int(raw.nextId, 1, 1), maxId + 1);

  s.history = {};
  if (raw.history && typeof raw.history === 'object') {
    for (const [k, v] of Object.entries(raw.history)) {
      if (DAY.test(k) && v && typeof v === 'object') s.history[k] = { xp: int(v.xp), done: int(v.done), ...(v.perfect ? { perfect: true } : {}) };
    }
  }
  s.achievements = {};
  if (raw.achievements && typeof raw.achievements === 'object') {
    for (const a of ACHIEVEMENTS) if (typeof raw.achievements[a.id] === 'string') s.achievements[a.id] = raw.achievements[a.id];
  }
  // Keep XP inside the current level, in case a file was edited by hand.
  while (s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level += 1;
  }
  return s;
}

/** The first version of the app saved { character, stats, tasks } under "levelup-daily". */
function fromV1(raw, base, today) {
  const c = raw.character || {};
  const st = raw.stats || {};
  const v1Class = { Scholar: 'scholar', Warrior: 'warrior', Ranger: 'ranger', Monk: 'monk' };
  const v1Cat = { study: 'study', train: 'skill', workout: 'workout', read: 'read' };
  const level = int(st.level, 1, 1);
  const xp = int(st.xp);
  let totalXp = xp;
  for (let l = 1; l < level; l += 1) totalXp += xpToNext(l);
  const tasks = Array.isArray(raw.tasks) ? raw.tasks : [];
  return normalize(
    {
      v: 2,
      day: today,
      created: today,
      onboarded: true,
      hero: {
        ...base.hero,
        name: c.name,
        cls: v1Class[c.className] || 'scholar',
        skin: c.skinTone,
        hairColor: c.hairColor,
        hairStyle: c.hairStyle,
        outfit: c.outfitColor,
      },
      level,
      xp,
      totalXp,
      stats: { mind: st.mind, strength: st.strength, discipline: st.discipline, clarity: st.clarity, vitality: 0 },
      bestStreak: st.streak,
      quests: tasks.length
        ? tasks.map((t, i) => ({
            id: `q${i + 1}`,
            name: t?.name,
            category: v1Cat[t?.category] || 'study',
            difficulty: t?.xp <= 15 ? 'easy' : t?.xp <= 35 ? 'normal' : 'hard',
            repeat: 'daily',
          }))
        : base.quests,
      settings: { sound: true },
    },
    today,
  );
}

/** A new day: daily quests come back, finished one-time quests are cleared. Returns true if the day changed. */
export function rollover(s, today) {
  if (s.day === today) return false;
  s.quests = s.quests
    .filter((q) => !(q.repeat === 'once' && q.done))
    .map((q) => (q.repeat === 'daily' ? { ...q, done: false, doneAt: null, earned: 0 } : q));
  s.day = today;
  return true;
}

function gainXp(s, amount) {
  s.xp += amount;
  s.totalXp += amount;
  const levels = [];
  while (s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level += 1;
    levels.push(s.level);
  }
  return levels;
}

export function unlockAchievements(s, today = s.day) {
  const out = [];
  for (const a of ACHIEVEMENTS) {
    if (!s.achievements[a.id] && a.test(s)) {
      s.achievements[a.id] = today;
      out.push(a);
    }
  }
  return out;
}

/** Mutates `s`. Returns what happened, or null if the quest is missing or already done. */
export function completeQuest(s, id, now = new Date()) {
  const today = dayKey(now);
  rollover(s, today);
  const q = s.quests.find((x) => x.id === id);
  if (!q || q.done) return null;

  const streakBefore = computeStreak(s.history, today);
  const reward = rewardFor(q, s.hero, streakBefore);
  q.done = true;
  q.doneAt = now.getTime();
  q.earned = reward.xp;
  s.stats[reward.stat] += reward.points;
  s.gold += reward.gold;

  const day = (s.history[today] ||= { xp: 0, done: 0 });
  day.xp += reward.xp;
  day.done += 1;

  s.counters.completed += 1;
  if (q.difficulty === 'hard') s.counters.hard += 1;
  const hour = now.getHours();
  if (hour < 8) s.counters.early += 1;
  if (hour >= 22) s.counters.late += 1;

  const levels = gainXp(s, reward.xp);

  let perfect = false;
  if (!day.perfect && s.quests.length >= MIN_QUESTS_FOR_PERFECT && s.quests.every((x) => x.done)) {
    day.perfect = true;
    perfect = true;
    s.counters.perfect += 1;
    s.gold += PERFECT_DAY_GOLD;
  }

  const streak = computeStreak(s.history, today);
  s.bestStreak = Math.max(s.bestStreak, streak);
  const unlocked = unlockAchievements(s, today);
  return { quest: q, reward, levels, perfect, streak, streakUp: streak > streakBefore, unlocked };
}

function questFields(fields, current = {}) {
  return {
    name: cleanText(fields.name ?? current.name, NAME_MAX),
    category: pick(fields.category ?? current.category, Object.keys(CATEGORIES), 'study'),
    difficulty: pick(fields.difficulty ?? current.difficulty, Object.keys(DIFFICULTY), 'normal'),
    repeat: (fields.repeat ?? current.repeat) === 'once' ? 'once' : 'daily',
  };
}

export function addQuest(s, fields) {
  const f = questFields(fields);
  if (!f.name) return { ok: false, reason: 'Give the quest a name first.' };
  if (s.quests.length >= MAX_QUESTS) return { ok: false, reason: `You can have up to ${MAX_QUESTS} quests.` };
  const quest = { id: `q${s.nextId}`, ...f, done: false, doneAt: null, earned: 0 };
  s.nextId += 1;
  s.quests.push(quest);
  return { ok: true, quest };
}

export function updateQuest(s, id, fields) {
  const q = s.quests.find((x) => x.id === id);
  if (!q) return { ok: false, reason: 'That quest no longer exists.' };
  const f = questFields(fields, q);
  if (!f.name) return { ok: false, reason: 'Give the quest a name first.' };
  Object.assign(q, f);
  return { ok: true, quest: q };
}

export function removeQuest(s, id) {
  const i = s.quests.findIndex((x) => x.id === id);
  if (i < 0) return false;
  s.quests.splice(i, 1);
  return true;
}

export function buyItem(s, id) {
  const item = SHOP.find((i) => i.id === id);
  if (!item) return { ok: false, reason: 'That item does not exist.' };
  if (s.owned.includes(id)) return { ok: false, reason: 'You already own it.' };
  if (s.level < item.level) return { ok: false, reason: `Unlocks at level ${item.level}.` };
  if (s.gold < item.price) return { ok: false, reason: `You need ${item.price - s.gold} more gold.` };
  s.gold -= item.price;
  s.owned.push(id);
  s.counters.bought += 1;
  s.hero[item.kind] = id;
  return { ok: true, item, unlocked: unlockAchievements(s) };
}

export function equip(s, kind, id) {
  if (!(kind in FREE_ITEMS)) return false;
  const fits = id === FREE_ITEMS[kind] || SHOP.some((i) => i.id === id && i.kind === kind);
  if (!fits || !isOwned(s, kind, id)) return false;
  s.hero[kind] = id;
  return true;
}
