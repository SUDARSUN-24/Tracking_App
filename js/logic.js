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
  study: { label: 'Study', stat: 'mind', color: '#818cf8' },
  workout: { label: 'Workout', stat: 'strength', color: '#fb7185' },
  skill: { label: 'Skill', stat: 'discipline', color: '#fbbf24' },
  read: { label: 'Read', stat: 'clarity', color: '#2dd4bf' },
  health: { label: 'Health', stat: 'vitality', color: '#4ade80' },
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

export const HAIR_STYLES = ['short', 'sidepart', 'curly', 'long', 'bun', 'buzz', 'bald'];
export const FACIAL_HAIR = ['none', 'stubble', 'mustache', 'beard'];
export const FACE_SHAPES = ['oval', 'round', 'square', 'heart', 'long'];

/**
 * Face measurements, as fractions of the face width at the cheekbones: [min, max, default].
 * A camera scan fills these in; without one, the face-shape preset is used.
 */
export const FACE_KEYS = {
  length: [1.02, 1.5, 1.2], // upper forehead to chin
  jaw: [0.6, 0.96, 0.78], // width at the jaw angles
  chin: [0.22, 0.52, 0.36], // width of the chin
  eyeSize: [0.14, 0.25, 0.19], // eye width
  eyeOpen: [0.2, 0.5, 0.34], // eye height / eye width
  eyeGap: [0.18, 0.34, 0.25], // gap between the inner eye corners
  tilt: [-0.12, 0.16, 0.03], // outer eye corner higher (+) or lower (-)
  nose: [0.18, 0.34, 0.25], // nose width
  mouth: [0.28, 0.5, 0.37], // mouth width
  lips: [0.08, 0.22, 0.14], // lip height
  brow: [0.06, 0.2, 0.12], // brow to eye
};
export const FACE_PRESETS = {
  oval: {},
  round: { length: 1.1, jaw: 0.86, chin: 0.44 },
  square: { length: 1.16, jaw: 0.92, chin: 0.46 },
  heart: { length: 1.2, jaw: 0.68, chin: 0.26 },
  long: { length: 1.4, jaw: 0.76, chin: 0.34 },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Every face measurement the portrait needs: defaults, then the face-shape preset, then the scan. */
export function faceParams(hero) {
  const out = {};
  for (const [k, [, , d]] of Object.entries(FACE_KEYS)) out[k] = d;
  if (!hero.face) Object.assign(out, FACE_PRESETS[hero.faceShape] || {});
  if (hero.face) for (const k of Object.keys(FACE_KEYS)) if (Number.isFinite(hero.face[k])) out[k] = hero.face[k];
  if (hero.face?.mesh) out.mesh = hero.face.mesh;
  return out;
}

/** The nearest everyday face-shape name for a set of measurements. */
export function classifyFace(f) {
  if (f.length >= 1.33) return 'long';
  if (f.jaw >= 0.88 && f.length < 1.24) return 'square';
  if (f.jaw <= 0.71 || f.chin <= 0.28) return 'heart';
  if (f.length <= 1.13) return 'round';
  return 'oval';
}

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
  { id: 'goal1', name: 'Goal Getter', desc: 'Reach one of your goals', test: (s) => s.counters.goals >= 1 },
  { id: 'focus1', name: 'Warmed Up', desc: 'Play your first brain game', test: (s) => s.counters.games >= 1 },
  { id: 'sharp7', name: 'Sharp Mind', desc: "Finish the day's brain workout on 7 days", test: (s) => s.counters.brain >= 7 },
  { id: 'stage5', name: 'Levelled Up', desc: 'Reach stage 5 in any brain game', test: (s) => Object.values(s.focus?.stage || {}).some((n) => n >= 5) },
  { id: 'mastermind', name: 'Mastermind', desc: 'Earn the Mastermind brain rank', test: (s) => brainRank(s).name === 'Mastermind' },
  { id: 'unhooked', name: 'Unhooked', desc: 'Swap 10 urges to scroll for a reset', test: (s) => s.counters.urges >= 10 },
  { id: 'journal7', name: 'Reflective', desc: 'Write in your journal on 7 days', test: (s) => s.counters.journal >= 7 },
  { id: 'hydrated', name: 'Hydrated', desc: 'Reach your water goal on 7 days', test: (s) => wellnessCount(s, GOAL_MET.water) >= 7 },
  { id: 'rested', name: 'Well Rested', desc: 'Sleep 7 hours or more on 7 nights', test: (s) => wellnessCount(s, GOAL_MET.sleep) >= 7 },
  { id: 'glow', name: 'Glow Getter', desc: 'Do your morning and evening skincare on 14 days', test: (s) => wellnessCount(s, GOAL_MET.skin) >= 14 },
  { id: 'chiselled', name: 'Chiselled', desc: 'Work out on 16 days', test: (s) => wellnessCount(s, (d) => d.workout >= WORKOUT_DAY_MIN) >= 16 },
];

function wellnessCount(s, fn) {
  return Object.values(s.wellness?.days || {}).filter(fn).length;
}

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
  ['Stretch for 10 minutes', 'health', 'easy'],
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
      eyeColor: '#5b3a24',
      facialHair: 'none',
      faceShape: 'oval',
      face: null,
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
    counters: { completed: 0, hard: 0, perfect: 0, bought: 0, early: 0, late: 0, goals: 0, journal: 0, games: 0, brain: 0, urges: 0 },
    achievements: {},
    owned: [],
    bestStreak: 0,
    wellness: { start: null, days: {} },
    goals: [],
    nextGoalId: 1,
    journal: {},
    focus: { best: {}, scores: {}, days: {}, stage: {}, peak: {}, strikes: {} },
    settings: { sound: true, portrait: 'photo', effects: true },
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
const int = (v, min = 0, fallback = 0) => (Number.isFinite(Number(v)) ? Math.max(min, Math.floor(Number(v))) : fallback);
const cleanText = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
/** Like cleanText, but keeps line breaks (at most one blank line in a row). */
const cleanLines = (v, max) =>
  String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);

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
  for (const k of ['skin', 'hairColor', 'outfit', 'eyeColor']) if (HEX.test(h[k])) s.hero[k] = h[k];
  s.hero.hairStyle = pick(h.hairStyle === 'spiky' ? 'curly' : h.hairStyle, HAIR_STYLES, base.hero.hairStyle);
  s.hero.facialHair = pick(h.facialHair, FACIAL_HAIR, 'none');
  s.hero.faceShape = pick(h.faceShape, FACE_SHAPES, 'oval');
  s.hero.face = cleanFace(h.face);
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
  s.settings.portrait = raw.settings?.portrait === 'hero' ? 'hero' : 'photo';
  s.settings.effects = raw.settings?.effects !== false;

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
  s.wellness = { start: null, days: {} };
  const w = raw.wellness;
  if (w && typeof w === 'object') {
    if (w.days && typeof w.days === 'object') {
      for (const [k, d] of Object.entries(w.days)) if (DAY.test(k) && d && typeof d === 'object') s.wellness.days[k] = cleanWellnessDay(d);
    }
    const first = Object.keys(s.wellness.days).sort()[0] || null;
    s.wellness.start = typeof w.start === 'string' && DAY.test(w.start) ? w.start : first;
    if (first && s.wellness.start > first) s.wellness.start = first;
  }
  if (Array.isArray(raw.goals)) {
    const seen = new Set();
    s.goals = raw.goals
      .slice(0, GOAL_MAX)
      .map(cleanGoal)
      .filter((g) => g && !seen.has(g.id) && seen.add(g.id));
  }
  const maxGoal = Math.max(0, ...s.goals.map((g) => Number(g.id.slice(1))));
  s.nextGoalId = Math.max(int(raw.nextGoalId, 1, 1), maxGoal + 1);
  if (raw.journal && typeof raw.journal === 'object') {
    const keys = Object.keys(raw.journal).filter((k) => DAY.test(k)).sort().slice(-JOURNAL_KEEP);
    for (const k of keys) {
      const e = cleanEntry(raw.journal[k]);
      if (e) s.journal[k] = e;
    }
  }
  s.focus = cleanFocus(raw.focus);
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

/* ---------- goals ---------- */

export const GOAL_MAX = 20;
export const GOAL_TITLE_MAX = 60;
export const GOAL_UNIT_MAX = 16;
export const GOAL_TARGET_MAX = 10000;
export const GOAL_XP = 100;
export const GOAL_GOLD = 30;

function cleanGoal(g, i) {
  if (!g || typeof g !== 'object') return null;
  const title = cleanText(g.title, GOAL_TITLE_MAX);
  if (!title) return null;
  const target = Math.min(GOAL_TARGET_MAX, int(g.target, 1, 1));
  const log = {};
  if (g.log && typeof g.log === 'object') {
    for (const k of Object.keys(g.log).filter((x) => DAY.test(x)).sort().slice(-60)) {
      const n = Math.trunc(Number(g.log[k]));
      if (Number.isFinite(n) && n) log[k] = Math.max(-GOAL_TARGET_MAX, Math.min(GOAL_TARGET_MAX, n));
    }
  }
  return {
    id: typeof g.id === 'string' && /^g\d+$/.test(g.id) ? g.id : `g${1000 + i}`,
    title,
    unit: cleanText(g.unit, GOAL_UNIT_MAX),
    target,
    progress: Math.min(target, int(g.progress)),
    deadline: typeof g.deadline === 'string' && DAY.test(g.deadline) ? g.deadline : null,
    created: typeof g.created === 'string' && DAY.test(g.created) ? g.created : null,
    doneAt: typeof g.doneAt === 'string' && DAY.test(g.doneAt) ? g.doneAt : null,
    log,
  };
}

export function addGoal(s, fields, today = s.day) {
  const title = cleanText(fields.title, GOAL_TITLE_MAX);
  if (!title) return { ok: false, reason: 'Give the goal a name first.' };
  const target = Number(fields.target);
  if (!Number.isInteger(target) || target < 1 || target > GOAL_TARGET_MAX) return { ok: false, reason: `The target must be a whole number from 1 to ${GOAL_TARGET_MAX}.` };
  if (s.goals.length >= GOAL_MAX) return { ok: false, reason: `You can have up to ${GOAL_MAX} goals.` };
  const deadline = typeof fields.deadline === 'string' && DAY.test(fields.deadline) ? fields.deadline : null;
  if (deadline && deadline < today) return { ok: false, reason: 'The deadline is already in the past.' };
  const goal = { id: `g${s.nextGoalId}`, title, unit: cleanText(fields.unit, GOAL_UNIT_MAX), target, progress: 0, deadline, created: today, doneAt: null, log: {} };
  s.nextGoalId += 1;
  s.goals.unshift(goal);
  return { ok: true, goal };
}

/** Moves a goal forward (or back) by `delta`. Reaching the target pays GOAL_XP and GOAL_GOLD, once. */
export function stepGoal(s, id, delta, today = s.day) {
  const g = s.goals.find((x) => x.id === id);
  if (!g || g.doneAt || !Number.isInteger(delta) || !delta) return null;
  const before = g.progress;
  g.progress = Math.max(0, Math.min(g.target, g.progress + delta));
  const moved = g.progress - before;
  if (!moved) return null;
  g.log[today] = (g.log[today] || 0) + moved;
  if (!g.log[today]) delete g.log[today];
  const out = { goal: g, moved, completed: false, levels: [], unlocked: [] };
  if (g.progress >= g.target) {
    g.doneAt = today;
    out.completed = true;
    s.counters.goals += 1;
    s.gold += GOAL_GOLD;
    out.levels = gainXp(s, GOAL_XP);
    const day = (s.history[today] ||= { xp: 0, done: 0 });
    day.xp += GOAL_XP;
    out.unlocked = unlockAchievements(s, today);
  }
  return out;
}

export function removeGoal(s, id) {
  const i = s.goals.findIndex((x) => x.id === id);
  if (i < 0) return false;
  s.goals.splice(i, 1);
  return true;
}

/** Days left until a goal's deadline (0 on the day itself, negative once it has passed), or null. */
export const daysLeft = (g, today) => (g.deadline ? daysBetween(today, g.deadline) : null);

/* ---------- journal ---------- */

export const MOODS = ['rough', 'low', 'okay', 'good', 'great'];
export const JOURNAL_MAX = 2000;
export const JOURNAL_KEEP = 400;
export const JOURNAL_XP = 15;

function cleanEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const mood = MOODS.includes(e.mood) ? e.mood : null;
  const text = cleanLines(e.text, JOURNAL_MAX);
  const did = Array.isArray(e.did) ? e.did.slice(0, 40).map((x) => cleanText(x, 90)).filter(Boolean) : [];
  if (!mood && !text) return null;
  return { mood, text, did, ...(e.rewarded ? { rewarded: true } : {}) };
}

/** Saves today's entry. The first entry of a day pays JOURNAL_XP. An empty entry is refused. */
export function saveJournal(s, fields, today = s.day) {
  const entry = cleanEntry({ ...fields, rewarded: s.journal[today]?.rewarded });
  if (!entry) return { ok: false, reason: 'Pick a mood or write a line first.' };
  const out = { ok: true, entry, xp: 0, levels: [], unlocked: [] };
  if (!entry.rewarded) {
    entry.rewarded = true;
    out.xp = JOURNAL_XP;
    s.counters.journal += 1;
    out.levels = gainXp(s, JOURNAL_XP);
    const day = (s.history[today] ||= { xp: 0, done: 0 });
    day.xp += JOURNAL_XP;
  }
  s.journal[today] = entry;
  const keys = Object.keys(s.journal).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - JOURNAL_KEEP))) delete s.journal[k];
  out.unlocked = unlockAchievements(s, today);
  return out;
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

/* ---------- face scan values ---------- */

/** Point counts of each outline in a scanned face mesh (see SHAPE_IDX in scan.js). */
export const MESH_SIZES = { oval: 36, eye: 16, brow: 10, lips: 20, line: 11, nose: 18 };

/** A scanned face mesh, checked point by point; null if anything is missing or not face-like. */
function cleanMesh(m) {
  if (!m || typeof m !== 'object') return null;
  const out = {};
  for (const [k, n] of Object.entries(MESH_SIZES)) {
    const a = m[k];
    if (!Array.isArray(a) || a.length !== n) return null;
    out[k] = [];
    for (const pt of a) {
      if (!Array.isArray(pt) || pt.length !== 2 || !pt.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
      out[k].push(pt.map((v) => clamp(Math.round(v * 1000) / 1000, -1.5, 1.5)));
    }
  }
  // the chin is below the eyes, the cheeks are about one face width apart, the eyes sit either side of the middle
  if (out.oval[18][1] < 0.5 || out.oval[0][1] > -0.15 || Math.abs(out.oval[8][0] - out.oval[28][0]) < 0.7 || out.eye[0][0] > -0.1) return null;
  const r = Number(m.iris?.r);
  const dy = Number(m.iris?.dy);
  out.iris = { r: Number.isFinite(r) ? clamp(r, 0.14, 0.28) : 0.2, dy: Number.isFinite(dy) ? clamp(dy, -0.12, 0.12) : 0 };
  return out;
}

function cleanFace(f) {
  if (!f || typeof f !== 'object') return null;
  const out = {};
  for (const [k, [lo, hi]] of Object.entries(FACE_KEYS)) {
    const v = Number(f[k]);
    if (f[k] != null && Number.isFinite(v)) out[k] = clamp(v, lo, hi);
  }
  if (!Object.keys(out).length) return null;
  const mesh = cleanMesh(f.mesh);
  if (mesh) out.mesh = mesh;
  if (typeof f.scannedAt === 'string' && DAY.test(f.scannedAt)) out.scannedAt = f.scannedAt;
  return out;
}

/** Turns raw scan measurements into a clean hero.face (clamped to human ranges). */
export const faceFromScan = (m, today) => cleanFace({ ...m, scannedAt: today });

/* ---------- body care: water, sleep, workout, skincare ---------- */

export const WELLNESS_GOALS = { water: 8, sleep: 7, workout: 30 };
export const WORKOUT_DAY_MIN = 20; // minutes that count as a workout day for the avatar
export const SKIN_ROUTINE = {
  am: [
    { id: 'am-cleanse', label: 'Gentle cleanser', tip: 'Lukewarm water, 30 to 60 seconds. Hot water dries skin out.' },
    { id: 'am-moist', label: 'Moisturiser', tip: 'On slightly damp skin, to lock the water in.' },
    { id: 'am-spf', label: 'Sunscreen SPF 30+', tip: 'Two finger-lengths for face and neck, even on cloudy days. It is the biggest anti-ageing step.' },
  ],
  pm: [
    { id: 'pm-cleanse', label: 'Cleanse off the day', tip: 'Wash off sunscreen, sweat and oil before bed.' },
    { id: 'pm-moist', label: 'Moisturiser', tip: 'Skin repairs itself overnight; help it with a simple cream.' },
  ],
};
const STEP_IDS = [...SKIN_ROUTINE.am, ...SKIN_ROUTINE.pm].map((x) => x.id);

export const WELLNESS_REWARDS = {
  water: { xp: 15, gold: 5, stat: 'vitality', label: 'Water goal reached' },
  sleep: { xp: 20, gold: 5, stat: 'vitality', label: 'Slept 7 hours or more' },
  workout: { xp: 25, gold: 8, stat: 'strength', label: '30-minute workout done' },
  skin: { xp: 15, gold: 5, stat: 'clarity', label: 'Morning and evening skincare done' },
};
export const GOAL_MET = {
  water: (d) => d.water >= WELLNESS_GOALS.water,
  sleep: (d) => d.sleep != null && d.sleep >= WELLNESS_GOALS.sleep,
  workout: (d) => d.workout >= WELLNESS_GOALS.workout,
  skin: (d) => routineDone(d, 'am') && routineDone(d, 'pm'),
};

export const routineDone = (d, part) => SKIN_ROUTINE[part].every((x) => d.steps.includes(x.id));

const emptyWellnessDay = () => ({ water: 0, sleep: null, workout: 0, steps: [], awarded: [] });

function cleanWellnessDay(d) {
  const sleep = Number(d.sleep);
  return {
    water: clamp(int(d.water), 0, 20),
    sleep: d.sleep == null || d.sleep === '' || !Number.isFinite(sleep) ? null : clamp(Math.round(sleep * 2) / 2, 0, 14),
    workout: clamp(int(d.workout), 0, 300),
    steps: Array.isArray(d.steps) ? STEP_IDS.filter((id) => d.steps.includes(id)) : [],
    awarded: Array.isArray(d.awarded) ? Object.keys(WELLNESS_REWARDS).filter((g) => d.awarded.includes(g)) : [],
  };
}

export function wellnessDay(s, day = s.day) {
  const d = s.wellness.days[day];
  return d ? structuredClone(d) : emptyWellnessDay();
}

/**
 * Updates today's water / sleep / workout / skincare steps. Each goal pays XP and gold once a day,
 * and counts as activity for the streak. patch: { water?, sleep?, workout?, steps? }. Mutates s.
 */
export function logWellness(s, patch, now = new Date()) {
  const today = dayKey(now);
  rollover(s, today);
  const d = cleanWellnessDay({ ...emptyWellnessDay(), ...s.wellness.days[today], ...patch });
  s.wellness.days[today] = d;
  if (!s.wellness.start || s.wellness.start > today) s.wellness.start = today;

  const streakBefore = computeStreak(s.history, today);
  const rewards = [];
  const levels = [];
  for (const goal of Object.keys(WELLNESS_REWARDS)) {
    if (!GOAL_MET[goal](d) || d.awarded.includes(goal)) continue;
    d.awarded.push(goal);
    const r = WELLNESS_REWARDS[goal];
    const xp = Math.round(r.xp * (1 + streakBonus(streakBefore)));
    s.gold += r.gold;
    s.stats[r.stat] += 1;
    const h = (s.history[today] ||= { xp: 0, done: 0 });
    h.xp += xp;
    h.done += 1;
    levels.push(...gainXp(s, xp));
    rewards.push({ goal, xp, gold: r.gold, label: r.label });
  }
  const streak = computeStreak(s.history, today);
  s.bestStreak = Math.max(s.bestStreak, streak);
  return { day: d, rewards, levels, streak, streakUp: streak > streakBefore, unlocked: unlockAchievements(s, today) };
}

export function daysBetween(a, b) {
  const t = (k) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 86400000);
}

/** Days in a row (ending today, or yesterday if today isn't done yet) on which `fn` holds. */
export function habitStreak(s, fn, today = s.day) {
  const days = s.wellness.days;
  let day = today;
  if (!(days[day] && fn(days[day]))) day = addDays(today, -1);
  let n = 0;
  while (days[day] && fn(days[day])) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

/**
 * How the last weeks of habits show on the avatar, each from 0 to 1.
 * Fitness and skin build over about four weeks; rest and hydration follow the last seven days.
 * Stop a habit and its effect fades again, the way it would in real life.
 */
export function conditions(s, today = s.day) {
  const days = s.wellness.days;
  const back = (n) => Array.from({ length: n }, (_, i) => days[addDays(today, -i)]).filter(Boolean);
  const last28 = back(28);
  const last7 = back(7);
  const workoutDays = last28.filter((d) => d.workout >= WORKOUT_DAY_MIN).length;
  const skinScore = last28.reduce((a, d) => a + (routineDone(d, 'am') ? 0.5 : 0) + (routineDone(d, 'pm') ? 0.5 : 0), 0);
  const sleeps = last7.map((d) => d.sleep).filter((v) => v != null);
  const avgSleep = sleeps.length ? sleeps.reduce((a, v) => a + v, 0) / sleeps.length : null;
  return {
    fitness: Math.min(1, workoutDays / 16),
    skin: Math.min(1, skinScore / 20),
    rest: avgSleep == null ? 0.5 : clamp((avgSleep - 5) / 3, 0, 1),
    hydration: Math.min(1, last7.reduce((a, d) => a + Math.min(1, d.water / WELLNESS_GOALS.water), 0) / 7),
    workoutDays,
    skinDays: skinScore,
    avgSleep,
    waterAvg: last7.reduce((a, d) => a + d.water, 0) / 7,
    day: s.wellness.start ? daysBetween(s.wellness.start, today) + 1 : 0,
  };
}

/** Day one: the same face before any habit has had an effect. */
export const BASELINE = { fitness: 0, skin: 0, rest: 0.5, hydration: 0 };
/** Where steady habits lead: what the "future you" preview shows. */
export const POTENTIAL = { fitness: 1, skin: 1, rest: 1, hydration: 1 };

/* ---------- focus: brain games and scroll breaks ---------- */

/** better: whether a lower or a higher score wins. */
export const GAMES = {
  reflex: { better: 'low', max: 5000 },
  pattern: { better: 'high', max: 99 },
  ink: { better: 'high', max: 200 },
  hunt: { better: 'low', max: 999 },
  spot: { better: 'high', max: 99 },
  pitch: { better: 'high', max: 99 },
  breathe: { better: 'high', max: 99 },
};
export const DAILY_POOL = ['reflex', 'pattern', 'ink', 'hunt', 'spot', 'pitch'];
export const DAILY_COUNT = 3;
export const GAME_XP = 10; // the first play of each game on a day
export const BRAIN_XP = 30; // all of the day's three games played
export const BRAIN_MIND = 2;
export const URGE_XP = 5;
export const URGE_XP_DAY = 5; // urges that pay XP each day
export const SCORES_KEEP = 30;
const FOCUS_DAYS_KEEP = 400;

/*
 * Stages: every game (except Breathe) has ten stages. A higher stage starts harder, and each stage has a
 * target score. Hit it and the next stage unlocks, so tomorrow's game is harder than today's.
 * The stage below is the bar you must keep: miss it STRIKES_TO_DROP times in a row and you drop back.
 */
export const STAGE_MAX = 10;
export const STRIKES_TO_DROP = 3;
export const STAGE_TARGET = {
  reflex: [420, 400, 380, 365, 350, 335, 320, 305, 290, 275],
  pattern: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  ink: [10, 13, 15, 18, 20, 22, 24, 26, 28, 30],
  hunt: [45, 40, 36, 33, 30, 28, 26, 24, 22, 20],
  spot: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
  pitch: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
};
export const STAGED = Object.keys(STAGE_TARGET);
/** XP for clearing stage n for the first time (replays of a cleared stage pay nothing extra). */
export const stageXp = (n) => 10 + 5 * n;
export const STAGE_MIND = 1;

export const meets = (id, score, target) => (GAMES[id].better === 'low' ? score <= target : score >= target);
export const gameStage = (s, id) => s.focus.stage?.[id] || 1;

/** Where a game stands: its stage, the score that clears it, the bar to keep it, strikes so far. */
export function stageInfo(s, id) {
  if (!(id in STAGE_TARGET)) return null;
  const stage = gameStage(s, id);
  const peak = s.focus.peak?.[id] || 0;
  return {
    stage,
    target: STAGE_TARGET[id][stage - 1],
    keep: stage > 1 ? STAGE_TARGET[id][stage - 2] : null,
    strikes: s.focus.strikes?.[id] || 0,
    peak,
    mastered: stage === STAGE_MAX && peak >= STAGE_MAX,
  };
}

const BRAIN_RANKS = [
  [0, 'Rookie'],
  [3, 'Alert'],
  [8, 'Sharp'],
  [15, 'Keen'],
  [24, 'Brilliant'],
  [36, 'Elite'],
  [50, 'Mastermind'],
];
export const BRAIN_POINTS_MAX = STAGED.length * STAGE_MAX;

/** A rank from the stages you hold right now (not your best ever), so it has to be kept up. */
export function brainRank(s) {
  let points = 0;
  for (const id of STAGED) {
    const info = stageInfo(s, id);
    points += info.stage - 1 + (info.mastered ? 1 : 0);
  }
  let i = 0;
  BRAIN_RANKS.forEach(([min], k) => {
    if (points >= min) i = k;
  });
  const next = BRAIN_RANKS[i + 1];
  return { name: BRAIN_RANKS[i][1], index: i, points, max: BRAIN_POINTS_MAX, floor: BRAIN_RANKS[i][0], next: next ? { name: next[1], at: next[0] } : null };
}

/**
 * Is your title earned? The higher your level, the more proof it asks for from the last seven days:
 * tasks done, active days and brain workouts. Nothing is taken away; it just tells you straight.
 */
export function titleCheck(s, today = s.day) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const tasks = days.reduce((n, d) => n + (s.history[d]?.done || 0), 0);
  const active = days.filter((d) => s.history[d]?.done > 0 || s.focus.days[d]?.played?.length || s.journal?.[d]).length;
  const brain = days.filter((d) => s.focus.days[d]?.done).length;
  const lv = s.level;
  const checks = [
    { id: 'tasks', label: 'Tasks done this week', value: tasks, need: Math.min(21, 3 + lv) },
    { id: 'days', label: 'Active days this week', value: active, need: Math.min(7, 3 + Math.floor(lv / 5)) },
    { id: 'brain', label: 'Brain workouts this week', value: brain, need: Math.min(6, 1 + Math.floor(lv / 5)) },
  ].map((c) => ({ ...c, ok: c.value >= c.need }));
  const passed = checks.filter((c) => c.ok).length;
  return { title: titleFor(lv), level: lv, rank: brainRank(s), checks, passed, verdict: passed === 3 ? 'earned' : passed === 2 ? 'close' : 'slipping' };
}

/** The day's three games: the same for everyone on a given day, different from one day to the next. */
export function dailyGames(day) {
  let seed = 0;
  for (const ch of day) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = [...DAILY_POOL];
  const out = [];
  while (out.length < DAILY_COUNT) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    out.push(pool.splice((seed >>> 8) % pool.length, 1)[0]);
  }
  return out;
}

const better = (id, a, b) => (GAMES[id].better === 'low' ? a < b : a > b);
const validScore = (id, v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= GAMES[id].max;

function cleanFocus(f) {
  const out = { best: {}, scores: {}, days: {}, stage: {}, peak: {}, strikes: {} };
  if (!f || typeof f !== 'object') return out;
  for (const id of STAGED) {
    const peak = Math.min(STAGE_MAX, int(f.peak?.[id]));
    const stage = Math.max(1, Math.min(STAGE_MAX, peak + 1, int(f.stage?.[id])));
    const strikes = Math.min(STRIKES_TO_DROP - 1, int(f.strikes?.[id]));
    if (stage > 1) out.stage[id] = stage;
    if (peak) out.peak[id] = peak;
    if (strikes && stage > 1) out.strikes[id] = strikes;
  }
  for (const id of Object.keys(GAMES)) {
    if (validScore(id, f.best?.[id])) out.best[id] = f.best[id];
    const list = Array.isArray(f.scores?.[id]) ? f.scores[id] : [];
    const clean = list.filter((x) => Array.isArray(x) && DAY.test(x[0]) && validScore(id, x[1])).slice(-SCORES_KEEP).map((x) => [x[0], x[1]]);
    if (clean.length) out.scores[id] = clean;
  }
  if (f.days && typeof f.days === 'object') {
    const keys = Object.keys(f.days).filter((k) => DAY.test(k)).sort().slice(-FOCUS_DAYS_KEEP);
    for (const k of keys) {
      const d = f.days[k];
      if (!d || typeof d !== 'object') continue;
      const played = Array.isArray(d.played) ? [...new Set(d.played.filter((id) => id in GAMES))] : [];
      out.days[k] = { played, urges: Math.min(999, int(d.urges)), ...(d.done ? { done: true } : {}) };
    }
  }
  return out;
}

export const focusDay = (s, day = s.day) => s.focus.days[day] || { played: [], urges: 0 };

/**
 * Records a finished game. urge: it was started from "I was about to scroll".
 * Pays GAME_XP for each game's first play of the day, URGE_XP for the first URGE_XP_DAY urges a day,
 * and BRAIN_XP plus BRAIN_MIND Mind points once the day's three games are all played.
 */
export function recordGame(s, id, score, { urge = false, today = s.day, stage = null } = {}) {
  if (!(id in GAMES)) return { ok: false, reason: 'Unknown game.' };
  if (!validScore(id, score)) return { ok: false, reason: 'That score looks wrong.' };
  const prev = s.focus.best[id];
  const isBest = prev == null || better(id, score, prev);
  if (isBest) s.focus.best[id] = score;
  const list = (s.focus.scores[id] ||= []);
  list.push([today, score]);
  if (list.length > SCORES_KEEP) list.splice(0, list.length - SCORES_KEEP);
  const day = (s.focus.days[today] ||= { played: [], urges: 0 });
  let xp = 0;
  if (!day.played.includes(id)) {
    day.played.push(id);
    xp += GAME_XP;
  }
  s.counters.games += 1;
  if (urge) {
    day.urges += 1;
    s.counters.urges += 1;
    if (day.urges <= URGE_XP_DAY) xp += URGE_XP;
  }
  let brain = false;
  if (!day.done && dailyGames(today).every((g) => day.played.includes(g))) {
    day.done = true;
    brain = true;
    s.counters.brain += 1;
    s.stats.mind += BRAIN_MIND;
    xp += BRAIN_XP;
  }
  const staged = stageResult(s, id, score, stage);
  if (staged?.xp) xp += staged.xp;
  const keys = Object.keys(s.focus.days).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - FOCUS_DAYS_KEEP))) delete s.focus.days[k];
  const levels = xp ? gainXp(s, xp) : [];
  if (xp) (s.history[today] ||= { xp: 0, done: 0 }).xp += xp;
  return { ok: true, xp, best: isBest, prev: prev ?? null, brain, stage: staged, levels, unlocked: unlockAchievements(s, today) };
}

/** Moves a game up a stage, counts a strike, or drops it back. Only counts a game played at the current stage. */
function stageResult(s, id, score, played) {
  if (!(id in STAGE_TARGET)) return null;
  const f = s.focus;
  f.stage ||= {};
  f.peak ||= {};
  f.strikes ||= {};
  const cur = gameStage(s, id);
  if (played != null && played !== cur) return null;
  const target = STAGE_TARGET[id][cur - 1];
  const keep = cur > 1 ? STAGE_TARGET[id][cur - 2] : null;
  if (meets(id, score, target)) {
    delete f.strikes[id];
    const first = (f.peak[id] || 0) < cur;
    let xp = 0;
    if (first) {
      f.peak[id] = cur;
      xp = stageXp(cur);
      s.stats.mind += STAGE_MIND;
    }
    if (cur < STAGE_MAX) f.stage[id] = cur + 1;
    return { kind: 'cleared', stage: cur, next: gameStage(s, id), target, first, xp, mind: first ? STAGE_MIND : 0, mastered: cur === STAGE_MAX };
  }
  if (keep != null && !meets(id, score, keep)) {
    const strikes = (f.strikes[id] || 0) + 1;
    if (strikes >= STRIKES_TO_DROP) {
      delete f.strikes[id];
      f.stage[id] = cur - 1;
      if (f.stage[id] === 1) delete f.stage[id];
      return { kind: 'dropped', stage: cur - 1, from: cur, keep, xp: 0 };
    }
    f.strikes[id] = strikes;
    return { kind: 'strike', stage: cur, strikes, keep, target, xp: 0 };
  }
  delete f.strikes[id];
  return { kind: 'held', stage: cur, keep, target, xp: 0 };
}
