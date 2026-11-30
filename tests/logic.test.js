import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

const at = (iso) => new Date(iso); // local time, e.g. '2026-11-29T09:00:00'

function fresh(day = '2026-11-29') {
  const s = L.defaultState(day);
  s.onboarded = true;
  return s;
}

test('dayKey and addDays handle month and year edges', () => {
  assert.equal(L.dayKey(at('2026-03-05T23:59:00')), '2026-03-05');
  assert.equal(L.addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addDays('2028-03-01', -1), '2028-02-29');
});

test('xp curve: level 1 needs 100 XP, and it grows by 20 a level', () => {
  assert.equal(L.xpToNext(1), 100);
  assert.equal(L.xpToNext(2), 120);
  assert.equal(L.xpToNext(10), 280);
});

test('streak counts days in a row and survives until the end of today', () => {
  const h = { '2026-11-27': { done: 1 }, '2026-11-28': { done: 2 } };
  assert.equal(L.computeStreak(h, '2026-11-29'), 2, 'yesterday still counts before today has a quest');
  h['2026-11-29'] = { done: 1 };
  assert.equal(L.computeStreak(h, '2026-11-29'), 3);
  assert.equal(L.computeStreak(h, '2026-12-01'), 0, 'a missed day breaks it');
  assert.equal(L.computeStreak({}, '2026-11-29'), 0);
});

test('streak bonus is +2% a day, capped at +20%', () => {
  assert.equal(L.streakBonus(0), 0);
  assert.equal(L.streakBonus(3), 0.06);
  assert.equal(L.streakBonus(50), 0.2);
});

test('rewards: difficulty, class bonus and streak bonus', () => {
  const hero = { cls: 'warrior' };
  assert.deepEqual(L.rewardFor({ category: 'study', difficulty: 'easy' }, hero, 0).xp, 10);
  assert.equal(L.rewardFor({ category: 'workout', difficulty: 'normal' }, hero, 0).xp, 30, '+20% class bonus');
  assert.equal(L.rewardFor({ category: 'workout', difficulty: 'hard' }, hero, 5).xp, 65, '+20% class +10% streak');
  assert.equal(L.rewardFor({ category: 'health', difficulty: 'hard' }, hero, 0).stat, 'vitality');
});

test('completing a quest gives XP, gold, stat points and history', () => {
  const s = fresh();
  const res = L.completeQuest(s, 'q1', at('2026-11-29T09:00:00'));
  assert.ok(res);
  assert.equal(res.reward.xp, 30, 'Study is the scholar class bonus: 25 * 1.2');
  assert.equal(s.xp, 30);
  assert.equal(s.gold, 10);
  assert.equal(s.stats.mind, 2);
  assert.deepEqual(s.history['2026-11-29'], { xp: 30, done: 1 });
  assert.equal(s.quests[0].earned, 30);
  assert.equal(L.completeQuest(s, 'q1', at('2026-11-29T10:00:00')), null, 'no double completion');
  assert.equal(L.completeQuest(s, 'nope', at('2026-11-29T10:00:00')), null);
});

test('XP over the bar levels you up and carries the rest over', () => {
  const s = fresh();
  s.quests = [{ id: 'q1', name: 'Big', category: 'skill', difficulty: 'hard', repeat: 'daily', done: false, doneAt: null, earned: 0 }];
  s.xp = 99;
  // 99 + 50 = 149 -> level 2 with 49 left (level 2 needs 120)
  const res = L.completeQuest(s, 'q1', at('2026-11-29T12:00:00'));
  assert.deepEqual(res.levels, [2]);
  assert.equal(s.level, 2);
  assert.equal(s.xp, 49);
  assert.equal(s.totalXp, 50);
});

test('class and streak bonuses stack on the reward', () => {
  const s = fresh();
  s.hero.cls = 'monk';
  s.level = 2;
  s.xp = 119;
  s.quests = [{ id: 'q1', name: 'Kata', category: 'skill', difficulty: 'hard', repeat: 'daily', done: false, doneAt: null, earned: 0 }];
  s.history = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [L.addDays('2026-11-29', -1 - i), { xp: 1, done: 1 }]));
  // monk on a Skill quest +20%, 12-day streak +20%: 50 * 1.4 = 70. 119 + 70 = 189 -> level 3 with 69 left
  const res = L.completeQuest(s, 'q1', at('2026-11-29T12:00:00'));
  assert.equal(res.reward.xp, 70);
  assert.deepEqual(res.levels, [3]);
  assert.equal(s.xp, 69);
  assert.equal(res.streak, 13);
});

test('a new day brings daily quests back and clears finished one-time quests', () => {
  const s = fresh();
  L.addQuest(s, { name: 'Book dentist', category: 'health', difficulty: 'easy', repeat: 'once' });
  L.addQuest(s, { name: 'Pay rent', category: 'skill', difficulty: 'easy', repeat: 'once' });
  const once = s.quests.find((q) => q.name === 'Book dentist');
  L.completeQuest(s, 'q1', at('2026-11-29T09:00:00'));
  L.completeQuest(s, once.id, at('2026-11-29T09:05:00'));
  assert.equal(L.rollover(s, '2026-11-29'), false);
  assert.equal(L.rollover(s, '2026-11-30'), true);
  assert.equal(s.day, '2026-11-30');
  assert.equal(s.quests.find((q) => q.id === 'q1').done, false);
  assert.equal(s.quests.find((q) => q.id === 'q1').earned, 0);
  assert.ok(!s.quests.some((q) => q.name === 'Book dentist'), 'finished one-time quest removed');
  assert.ok(s.quests.some((q) => q.name === 'Pay rent'), 'unfinished one-time quest kept');
});

test('completing on a later day rolls over first and continues the streak', () => {
  const s = fresh('2026-11-28');
  L.completeQuest(s, 'q1', at('2026-11-28T09:00:00'));
  const res = L.completeQuest(s, 'q1', at('2026-11-29T09:00:00'));
  assert.ok(res, 'daily quest is available again the next day');
  assert.equal(res.streak, 2);
  assert.equal(res.streakUp, true);
  assert.equal(s.bestStreak, 2);
});

test('perfect day pays bonus gold once', () => {
  const s = fresh();
  const ids = s.quests.map((q) => q.id);
  let res;
  for (const id of ids) res = L.completeQuest(s, id, at('2026-11-29T10:00:00'));
  assert.equal(res.perfect, true);
  assert.equal(s.counters.perfect, 1);
  const goldFromQuests = 10 + 10 + 4 + 4 + 4;
  assert.equal(s.gold, goldFromQuests + L.PERFECT_DAY_GOLD);
  L.addQuest(s, { name: 'Extra', category: 'read' });
  const extra = s.quests[s.quests.length - 1].id;
  assert.equal(L.completeQuest(s, extra, at('2026-11-29T11:00:00')).perfect, false);
  assert.equal(s.counters.perfect, 1);
});

test('achievements unlock once, with the day they happened', () => {
  const s = fresh();
  const res = L.completeQuest(s, 'q1', at('2026-11-29T07:30:00'));
  const ids = res.unlocked.map((a) => a.id);
  assert.ok(ids.includes('first'));
  assert.ok(ids.includes('early'));
  assert.equal(s.achievements.first, '2026-11-29');
  const again = L.completeQuest(s, 'q2', at('2026-11-29T23:10:00'));
  assert.deepEqual(again.unlocked.map((a) => a.id), ['owl']);
});

test('quests: add, validate, edit and remove', () => {
  const s = fresh();
  assert.equal(L.addQuest(s, { name: '   ' }).ok, false);
  const r = L.addQuest(s, { name: '  Stretch   for\n10 min ', category: 'nope', difficulty: 'bogus', repeat: 'weird' });
  assert.equal(r.ok, true);
  assert.deepEqual(
    { name: r.quest.name, category: r.quest.category, difficulty: r.quest.difficulty, repeat: r.quest.repeat },
    { name: 'Stretch for 10 min', category: 'study', difficulty: 'normal', repeat: 'daily' },
  );
  assert.equal(L.addQuest(s, { name: 'x'.repeat(200) }).quest.name.length, L.NAME_MAX);
  assert.equal(L.updateQuest(s, r.quest.id, { name: 'Stretch', difficulty: 'hard' }).quest.difficulty, 'hard');
  assert.equal(L.updateQuest(s, r.quest.id, { name: '' }).ok, false);
  assert.equal(L.removeQuest(s, r.quest.id), true);
  assert.equal(L.removeQuest(s, r.quest.id), false);
  while (s.quests.length < L.MAX_QUESTS) L.addQuest(s, { name: 'filler' });
  assert.equal(L.addQuest(s, { name: 'one too many' }).ok, false);
});

test('names with HTML stay as plain text in the data', () => {
  const s = fresh();
  const r = L.addQuest(s, { name: '<img src=x onerror=alert(1)>' });
  assert.equal(r.quest.name, '<img src=x onerror=alert(1)>');
});

test('shop: level gate, gold check, buy equips, owned items equip', () => {
  const s = fresh();
  assert.match(L.buyItem(s, 'crown').reason, /level 8/);
  assert.match(L.buyItem(s, 'glasses').reason, /30 more gold/);
  s.gold = 100;
  const r = L.buyItem(s, 'glasses');
  assert.equal(r.ok, true);
  assert.equal(s.gold, 70);
  assert.equal(s.hero.accessory, 'glasses');
  assert.ok(!r.unlocked.some((a) => a.id === 'shopper'), 'the shop achievement is retired');
  assert.equal(L.buyItem(s, 'glasses').ok, false);
  assert.equal(L.equip(s, 'accessory', 'none'), true);
  assert.equal(L.equip(s, 'accessory', 'crown'), false, 'cannot equip what you do not own');
  assert.equal(L.equip(s, 'pet', 'glasses'), false);
});

test('normalize repairs bad or hostile data', () => {
  const s = L.normalize(
    {
      v: 2,
      hero: { name: '', cls: 'hacker', skin: 'red; background:url(x)', hairStyle: 'mohawk', accessory: 'crown' },
      level: -4,
      xp: 'lots',
      gold: 1e9,
      quests: [{ id: 'q1', name: 'ok' }, { id: 'q1', name: 'duplicate id' }, { name: '' }, null, 'junk'],
      history: { 'not-a-date': { xp: 5 }, '2026-11-28': { xp: '20', done: 1 } },
      achievements: { first: '2026-11-28', fake: 'x' },
      owned: ['glasses', 'rocket'],
    },
    '2026-11-29',
  );
  assert.equal(s.hero.name, 'Nova');
  assert.equal(s.hero.cls, 'scholar');
  assert.equal(s.hero.skin, '#f1c7a1');
  assert.equal(s.hero.hairStyle, 'short');
  assert.equal(s.hero.accessory, 'none', 'cannot wear an item you do not own');
  assert.equal(s.level, 1);
  assert.equal(s.xp, 0);
  assert.equal(s.quests.length, 1);
  assert.deepEqual(Object.keys(s.history), ['2026-11-28']);
  assert.equal(s.history['2026-11-28'].xp, 20);
  assert.deepEqual(Object.keys(s.achievements), ['first']);
  assert.deepEqual(s.owned, ['glasses']);
  assert.equal(s.nextId, 2);
  assert.deepEqual(L.normalize(null, '2026-11-29').quests.length, 5);
  assert.deepEqual(L.normalize('garbage', '2026-11-29').v, 2);
});

test('normalize keeps XP inside the level', () => {
  // 250 XP at level 1: 100 to reach level 2, 120 to reach level 3, 30 left over
  const s = L.normalize({ v: 2, level: 1, xp: 250 }, '2026-11-29');
  assert.equal(s.level, 3);
  assert.equal(s.xp, 30);
});

test('data from the first version of the app carries over', () => {
  const v1 = {
    character: { name: 'Aria', className: 'Ranger', skinTone: '#8a5a3c', hairColor: '#c4473a', hairStyle: 'bun', outfitColor: '#2f9e8f', accent: '#6c5ce7' },
    stats: { mind: 3, strength: 5, discipline: 1, clarity: 2, streak: 4, xp: 40, level: 3 },
    tasks: [
      { name: 'Study for 45 minutes', category: 'study', xp: 25, completed: true },
      { name: 'Skill training', category: 'train', xp: 50, completed: false },
      { name: 'Read', category: 'read', xp: 10, completed: false },
    ],
  };
  const s = L.normalize(v1, '2026-11-29');
  assert.equal(s.v, 2);
  assert.equal(s.onboarded, true);
  assert.equal(s.hero.name, 'Aria');
  assert.equal(s.hero.cls, 'ranger');
  assert.equal(s.hero.hairStyle, 'bun');
  assert.equal(s.hero.skin, '#8a5a3c');
  assert.equal(s.level, 3);
  assert.equal(s.xp, 40);
  assert.equal(s.totalXp, 40 + 100 + 120);
  assert.deepEqual(s.stats, { mind: 3, strength: 5, discipline: 1, clarity: 2, vitality: 0 });
  assert.equal(s.bestStreak, 4);
  assert.deepEqual(s.quests.map((q) => [q.category, q.difficulty, q.done]), [
    ['study', 'normal', false],
    ['skill', 'hard', false],
    ['read', 'easy', false],
  ]);
});

test('titles follow level', () => {
  assert.equal(L.titleFor(1), 'Novice');
  assert.equal(L.titleFor(4), 'Apprentice');
  assert.equal(L.titleFor(12), 'Champion');
  assert.equal(L.titleFor(99), 'Mythic');
});

/* ---------- body care ---------- */

test('water goal pays once a day and counts for the streak', () => {
  const s = fresh();
  const gold = s.gold;
  let r = L.logWellness(s, { water: 7 }, at('2026-11-29T12:00:00'));
  assert.equal(r.rewards.length, 0);
  r = L.logWellness(s, { water: 8 }, at('2026-11-29T13:00:00'));
  assert.deepEqual(r.rewards.map((x) => x.goal), ['water']);
  assert.equal(s.gold, gold + 5);
  assert.equal(s.stats.vitality, 1);
  assert.equal(r.streak, 1);
  // going down and back up does not pay twice
  L.logWellness(s, { water: 7 }, at('2026-11-29T14:00:00'));
  r = L.logWellness(s, { water: 8 }, at('2026-11-29T15:00:00'));
  assert.equal(r.rewards.length, 0);
  assert.equal(s.gold, gold + 5);
});

test('sleep, workout and the full skincare routine each pay', () => {
  const s = fresh();
  const now = at('2026-11-29T21:00:00');
  assert.equal(L.logWellness(s, { sleep: 6.5 }, now).rewards.length, 0);
  assert.equal(L.logWellness(s, { sleep: 7 }, now).rewards[0].goal, 'sleep');
  assert.equal(L.logWellness(s, { workout: 30 }, now).rewards[0].goal, 'workout');
  assert.equal(L.logWellness(s, { steps: ['am-cleanse', 'am-moist', 'am-spf'] }, now).rewards.length, 0);
  const r = L.logWellness(s, { steps: ['am-cleanse', 'am-moist', 'am-spf', 'pm-cleanse', 'pm-moist', 'bogus'] }, now);
  assert.equal(r.rewards[0].goal, 'skin');
  assert.deepEqual(L.wellnessDay(s, '2026-11-29').steps.length, 5);
  assert.equal(s.stats.strength, 1);
  assert.equal(s.stats.clarity, 1);
});

test('conditions build over weeks and fade when habits stop', () => {
  const s = fresh('2026-11-01');
  const empty = L.conditions(s, '2026-11-01');
  assert.deepEqual({ fitness: empty.fitness, skin: empty.skin, rest: empty.rest, hydration: empty.hydration }, L.BASELINE);
  for (let i = 0; i < 28; i += 1) {
    const day = L.addDays('2026-11-01', i);
    L.logWellness(s, { water: 8, sleep: 8, workout: 30, steps: ['am-cleanse', 'am-moist', 'am-spf', 'pm-cleanse', 'pm-moist'] }, at(`${day}T21:00:00`));
  }
  const c = L.conditions(s, '2026-11-28');
  assert.equal(c.fitness, 1);
  assert.equal(c.skin, 1);
  assert.equal(c.rest, 1);
  assert.equal(c.hydration, 1);
  assert.equal(c.day, 28);
  assert.equal(L.habitStreak(s, (d) => d.water >= 8, '2026-11-28'), 28);
  const later = L.conditions(s, '2026-12-20');
  assert.ok(later.fitness < 0.5 && later.hydration === 0);
  for (const id of ['hydrated', 'rested', 'glow', 'chiselled']) assert.ok(s.achievements[id], id);
});

test('face shapes, scans and classification', () => {
  const oval = L.faceParams({ faceShape: 'oval', face: null });
  assert.equal(L.classifyFace(oval), 'oval');
  for (const shape of ['round', 'square', 'heart', 'long']) assert.equal(L.classifyFace(L.faceParams({ faceShape: shape, face: null })), shape);
  const scanned = L.faceParams({ faceShape: 'round', face: { length: 1.45, jaw: 0.7 } });
  assert.equal(scanned.length, 1.45);
  assert.equal(scanned.chin, 0.36); // default, not the round preset
  assert.equal(L.classifyFace(scanned), 'long');
});

test('normalize keeps a clean face scan and wellness log', () => {
  const s = fresh();
  s.hero.face = { length: 9, jaw: 0.8, junk: 'x' };
  s.hero.eyeColor = 'not-a-colour';
  s.hero.hairStyle = 'spiky';
  s.wellness.days['2026-11-28'] = { water: 99, sleep: '7.3', workout: -5, steps: ['am-spf', 'nope'], awarded: ['water', 'gold'] };
  const n = L.normalize(JSON.parse(JSON.stringify(s)), '2026-11-29');
  assert.ok(n.hero.face.length <= 1.5);
  assert.equal(n.hero.face.junk, undefined);
  assert.match(n.hero.eyeColor, /^#[0-9a-f]{6}$/i);
  assert.equal(n.hero.hairStyle, 'curly');
  assert.deepEqual(n.wellness.days['2026-11-28'], { water: 20, sleep: 7.5, workout: 0, steps: ['am-spf'], awarded: ['water'] });
  assert.equal(n.wellness.start, '2026-11-28');
});

/* ---------- face mesh from the scan ---------- */

import * as S from '../js/scan.js';

const mirror = (pts) => pts.map(([x, y]) => [-x, y]);
function canonSample(change = (k, p) => p) {
  const C = S.CANON_SHAPE;
  const lipsIn = new Array(20);
  [0, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10].forEach((j, i) => (lipsIn[j] = C.line[i]));
  C.line.forEach((p, i) => (lipsIn[i] = p));
  const raw = { oval: C.oval, eye: C.eye, eyeL: mirror(C.eye), brow: C.brow, browL: mirror(C.brow), lips: C.lips, lipsIn, nose: C.nose };
  const out = { iris: [[0.2, 0], [0.2, 0]], open: 0.26 };
  for (const [k, pts] of Object.entries(raw)) out[k] = pts.map((p) => change(k, p));
  return out;
}

test('an average face scans as the average face', () => {
  const mesh = S.buildMesh(Array.from({ length: 12 }, () => canonSample()));
  for (const k of ['oval', 'eye', 'brow', 'lips', 'nose']) {
    mesh[k].forEach((p, i) => {
      assert.ok(Math.abs(p[0] - S.CANON_SHAPE[k][i][0]) < 0.002 && Math.abs(p[1] - S.CANON_SHAPE[k][i][1]) < 0.002, `${k}[${i}]`);
    });
  }
  const r = S.meshRatios(mesh);
  for (const k of Object.keys(S.CANON)) assert.ok(Math.abs(r[k] - S.CANON[k]) < (k === 'tilt' ? 0.01 : 0.004), k); // 3-decimal storage moves tilt a little
});

test('a wider jaw scans wider still (gentle caricature), and blinks are left out', () => {
  const wide = (k, [x, y]) => (k === 'oval' && y > 0.3 ? [x * 1.1, y] : [x, y]);
  const samples = Array.from({ length: 12 }, () => canonSample(wide));
  // two blinking frames with squashed eyes must not change the eye shape
  for (let i = 0; i < 2; i += 1) samples.push({ ...canonSample(wide), eye: S.CANON_SHAPE.eye.map(([x, y]) => [x, y * 0.2]), open: 0.05 });
  const mesh = S.buildMesh(samples);
  const r = S.meshRatios(mesh);
  assert.ok(r.jaw > S.CANON.jaw * 1.1, `jaw ${r.jaw}`);
  assert.ok(Math.abs(r.eyeOpen - S.CANON.eyeOpen) < 0.01, `eyeOpen ${r.eyeOpen}`);
  const face = L.faceFromScan({ ...S.toParams(r, 1), mesh }, '2026-11-29');
  assert.equal(face.mesh.oval.length, 36);
  assert.equal(L.faceParams({ face }).mesh, face.mesh);
});

test('a broken or tampered face mesh is dropped, the rest of the scan kept', () => {
  const mesh = S.buildMesh([canonSample(), canonSample()]);
  const ok = L.normalize({ v: 2, hero: { name: 'A', face: { length: 1.2, mesh } } }, '2026-11-29');
  assert.ok(ok.hero.face.mesh);
  const bad = structuredClone(mesh);
  bad.oval = bad.oval.slice(1);
  const s1 = L.normalize({ v: 2, hero: { name: 'A', face: { length: 1.2, mesh: bad } } }, '2026-11-29');
  assert.equal(s1.hero.face.mesh, undefined);
  assert.equal(s1.hero.face.length, 1.2);
  const upside = structuredClone(mesh);
  upside.oval = upside.oval.map(([x, y]) => [x, -y]);
  assert.equal(L.normalize({ v: 2, hero: { name: 'A', face: { length: 1.2, mesh: upside } } }, '2026-11-29').hero.face.mesh, undefined);
  const str = structuredClone(mesh);
  str.eye[3] = ['1', '2'];
  assert.equal(L.normalize({ v: 2, hero: { name: 'A', face: { length: 1.2, mesh: str } } }, '2026-11-29').hero.face.mesh, undefined);
});

test('the profile portrait setting defaults to the photo and only accepts known values', () => {
  assert.equal(L.defaultState('2026-11-29').settings.portrait, 'photo');
  const keep = L.normalize({ ...L.defaultState('2026-11-29'), settings: { sound: false, portrait: 'hero' } }, '2026-11-29');
  assert.equal(keep.settings.portrait, 'hero');
  assert.equal(keep.settings.sound, false);
  const bad = L.normalize({ ...L.defaultState('2026-11-29'), settings: { portrait: '<img onerror=x>' } }, '2026-11-29');
  assert.equal(bad.settings.portrait, 'photo');
});

test('goals: add, step, complete once with a reward, and clamp', () => {
  const s = fresh();
  assert.equal(L.addGoal(s, { title: '  ', target: 5 }).ok, false);
  assert.equal(L.addGoal(s, { title: 'Read books', target: 0 }).ok, false);
  assert.equal(L.addGoal(s, { title: 'Read books', target: 2.5 }).ok, false);
  assert.equal(L.addGoal(s, { title: 'Read books', target: 3, deadline: '2026-11-01' }).ok, false);
  const { goal } = L.addGoal(s, { title: 'Read books', target: 3, unit: 'books', deadline: '2026-12-31' });
  assert.equal(goal.id, 'g1');
  assert.equal(L.daysLeft(goal, '2026-11-29'), 32);
  assert.equal(L.stepGoal(s, 'g1', -1), null, 'cannot go below zero');
  assert.equal(L.stepGoal(s, 'g1', 1).completed, false);
  const xp = s.totalXp;
  const gold = s.gold;
  const done = L.stepGoal(s, 'g1', 5);
  assert.equal(done.completed, true);
  assert.equal(goal.progress, 3, 'clamped to the target');
  assert.equal(goal.doneAt, '2026-11-29');
  assert.equal(s.totalXp - xp, L.GOAL_XP);
  assert.equal(s.gold - gold, L.GOAL_GOLD);
  assert.deepEqual(goal.log, { '2026-11-29': 3 });
  assert.ok(s.achievements.goal1);
  assert.equal(L.stepGoal(s, 'g1', 1), null, 'a finished goal is locked');
  assert.equal(L.removeGoal(s, 'g1'), true);
  assert.equal(s.goals.length, 0);
});

test('journal: one reward a day, text cleaned, empty refused', () => {
  const s = fresh();
  assert.equal(L.saveJournal(s, { mood: 'nope', text: '   ' }).ok, false);
  const a = L.saveJournal(s, { mood: 'good', text: 'Line one  \r\n\n\n\nLine   two', did: ['Read 15 pages', ''] });
  assert.equal(a.ok, true);
  assert.equal(a.xp, L.JOURNAL_XP);
  assert.equal(s.journal['2026-11-29'].text, 'Line one\n\nLine two');
  assert.deepEqual(s.journal['2026-11-29'].did, ['Read 15 pages']);
  const b = L.saveJournal(s, { mood: 'great', text: 'Edited' });
  assert.equal(b.xp, 0, 'editing the same day pays nothing more');
  assert.equal(s.journal['2026-11-29'].mood, 'great');
  assert.equal(s.counters.journal, 1);
  assert.equal(L.saveJournal(s, { text: 'x'.repeat(5000) }).entry.text.length, L.JOURNAL_MAX);
});

test('normalize cleans hostile goals and journal entries', () => {
  const s = L.normalize(
    {
      ...L.defaultState('2026-11-29'),
      goals: [{ id: 'g7', title: '<b>Run</b>', target: 1e9, progress: -4, deadline: 'soon', log: { 'bad': 3, '2026-11-28': 2 } }, { title: '' }, 'x', { id: 'g7', title: 'dup', target: 2 }],
      journal: { '2026-11-28': { mood: 'great', text: 'ok', did: 'not a list' }, nope: { mood: 'good' }, '2026-11-27': { mood: 'meh', text: '' } },
    },
    '2026-11-29',
  );
  assert.equal(s.goals.length, 1);
  assert.deepEqual([s.goals[0].title, s.goals[0].target, s.goals[0].progress, s.goals[0].deadline], ['<b>Run</b>', L.GOAL_TARGET_MAX, 0, null]);
  assert.deepEqual(s.goals[0].log, { '2026-11-28': 2 });
  assert.equal(s.nextGoalId, 8);
  assert.deepEqual(Object.keys(s.journal), ['2026-11-28']);
  assert.deepEqual(s.journal['2026-11-28'].did, []);
});

test('daily brain workout: three different games, the same all day, changing day to day', () => {
  const a = L.dailyGames('2026-11-30');
  assert.equal(a.length, 3);
  assert.equal(new Set(a).size, 3);
  assert.ok(a.every((g) => L.DAILY_POOL.includes(g)));
  assert.deepEqual(L.dailyGames('2026-11-30'), a);
  const week = new Set(Array.from({ length: 7 }, (_, i) => L.dailyGames(L.addDays('2026-11-30', i)).join()));
  assert.ok(week.size > 1, 'the picks change');
});

test('games pay XP once a day each, the brain workout once, urges up to five a day', () => {
  const day = '2026-11-30';
  const s = L.defaultState(day);
  const [g1, g2, g3] = L.dailyGames(day);
  const miss = (id) => (L.GAMES[id].better === 'low' ? 999 : 0); // scores that clear no stage
  const r1 = L.recordGame(s, g1, miss(g1), { today: day });
  assert.equal(r1.xp, L.GAME_XP);
  assert.equal(r1.best, true);
  assert.ok(s.achievements.focus1);
  assert.equal(L.recordGame(s, g1, miss(g1), { today: day }).xp, 0, 'second play of the same game');
  L.recordGame(s, g2, miss(g2), { today: day });
  const mind = s.stats.mind;
  const r3 = L.recordGame(s, g3, miss(g3), { today: day });
  assert.equal(r3.brain, true);
  assert.equal(r3.xp, L.GAME_XP + L.BRAIN_XP);
  assert.equal(s.stats.mind, mind + L.BRAIN_MIND);
  assert.equal(L.focusDay(s, day).done, true);
  assert.equal(s.counters.brain, 1);
  const xps = Array.from({ length: 7 }, () => L.recordGame(s, 'breathe', 4, { urge: true, today: day }).xp);
  assert.deepEqual(xps, [L.GAME_XP + L.URGE_XP, L.URGE_XP, L.URGE_XP, L.URGE_XP, L.URGE_XP, 0, 0]);
  assert.equal(s.counters.urges, 7);
  assert.equal(s.history[day].xp, L.GAME_XP * 4 + L.BRAIN_XP + L.URGE_XP * 5);
});

test('best scores respect lower-is-better games and bad scores are refused', () => {
  const s = L.defaultState('2026-11-30');
  L.recordGame(s, 'reflex', 320);
  assert.equal(L.recordGame(s, 'reflex', 350).best, false);
  assert.equal(L.recordGame(s, 'reflex', 280).best, true);
  assert.equal(s.focus.best.reflex, 280);
  assert.equal(L.recordGame(s, 'pattern', 3).best, true);
  assert.equal(L.recordGame(s, 'pattern', 2).best, false);
  assert.equal(L.recordGame(s, 'nope', 1).ok, false);
  assert.equal(L.recordGame(s, 'reflex', NaN).ok, false);
  assert.equal(L.recordGame(s, 'reflex', -1).ok, false);
  for (let i = 0; i < 40; i += 1) L.recordGame(s, 'ink', i);
  assert.equal(s.focus.scores.ink.length, L.SCORES_KEEP);
});

test('focus data survives a save and junk is cleaned out', () => {
  const s = L.defaultState('2026-11-30');
  L.recordGame(s, 'spot', 7, { urge: true });
  const back = L.normalize(JSON.parse(JSON.stringify(s)), '2026-11-30');
  assert.deepEqual(back.focus, s.focus);
  assert.equal(back.counters.urges, 1);
  const junk = L.normalize({ ...JSON.parse(JSON.stringify(s)), focus: { best: { spot: 'x', reflex: 1e9, hunt: 12.5 }, scores: { spot: [['bad', 1], ['2026-11-30', 3]] }, days: { x: {}, '2026-11-30': { played: ['spot', 'zzz'], urges: -3 } } } }, '2026-11-30');
  assert.deepEqual(junk.focus.best, { hunt: 12.5 });
  assert.deepEqual(junk.focus.scores, { spot: [['2026-11-30', 3]] });
  assert.deepEqual(junk.focus.days, { '2026-11-30': { played: ['spot'], urges: 0 } });
  assert.deepEqual(L.normalize({ v: 2 }, '2026-11-30').focus, { best: {}, scores: {}, days: {}, stage: {}, peak: {}, strikes: {} });
});

test('glow effects are on by default and the choice is kept', () => {
  assert.equal(L.defaultState('2026-11-30').settings.effects, true);
  const off = L.normalize({ ...L.defaultState('2026-11-30'), settings: { sound: true, effects: false } }, '2026-11-30');
  assert.equal(off.settings.effects, false);
  assert.equal(L.normalize({ v: 2 }, '2026-11-30').settings.effects, true);
});

test('clearing a stage target unlocks the next, harder stage and pays once', () => {
  const s = L.defaultState('2026-11-30');
  assert.equal(L.stageInfo(s, 'ink').stage, 1);
  assert.equal(L.stageInfo(s, 'breathe'), null);
  const mind = s.stats.mind;
  const r = L.recordGame(s, 'ink', 10, { stage: 1 });
  assert.equal(r.stage.kind, 'cleared');
  assert.equal(r.stage.next, 2);
  assert.equal(r.stage.xp, L.stageXp(1));
  assert.equal(r.xp, L.GAME_XP + L.stageXp(1));
  assert.equal(s.stats.mind, mind + L.STAGE_MIND);
  assert.equal(L.stageInfo(s, 'ink').target, L.STAGE_TARGET.ink[1]);
  assert.equal(L.stageInfo(s, 'ink').keep, L.STAGE_TARGET.ink[0]);
  // a game started at an old stage does not move anything
  assert.equal(L.recordGame(s, 'ink', 99, { stage: 1 }).stage, null);
  // lower-is-better games clear by going under the target
  assert.equal(L.recordGame(s, 'reflex', 421).stage.kind, 'held');
  assert.equal(L.recordGame(s, 'reflex', 420).stage.kind, 'cleared');
  assert.equal(L.gameStage(s, 'reflex'), 2);
});

test('missing the bar below your stage three times in a row drops you back, and re-clearing pays nothing', () => {
  const s = L.defaultState('2026-11-30');
  L.recordGame(s, 'pitch', 6);
  assert.equal(L.gameStage(s, 'pitch'), 2);
  assert.equal(L.recordGame(s, 'pitch', 2).stage.kind, 'strike');
  assert.equal(L.recordGame(s, 'pitch', 6).stage.kind, 'held', 'meeting the keep bar clears the strikes');
  assert.equal(L.stageInfo(s, 'pitch').strikes, 0);
  L.recordGame(s, 'pitch', 1);
  assert.equal(L.recordGame(s, 'pitch', 1).stage.strikes, 2);
  const drop = L.recordGame(s, 'pitch', 1).stage;
  assert.equal(drop.kind, 'dropped');
  assert.equal(L.gameStage(s, 'pitch'), 1);
  const again = L.recordGame(s, 'pitch', 9).stage;
  assert.equal(again.kind, 'cleared');
  assert.equal(again.xp, 0, 'stage 1 was already cleared once');
  // the last stage stays put and counts as mastered
  s.focus.stage.spot = L.STAGE_MAX;
  s.focus.peak.spot = L.STAGE_MAX - 1;
  const top = L.recordGame(s, 'spot', 30).stage;
  assert.equal(top.mastered, true);
  assert.equal(L.stageInfo(s, 'spot').mastered, true);
  assert.equal(L.gameStage(s, 'spot'), L.STAGE_MAX);
});

test('stages survive a save and bad stage data is cleaned', () => {
  const s = L.defaultState('2026-11-30');
  L.recordGame(s, 'hunt', 30);
  L.recordGame(s, 'hunt', 99);
  const back = L.normalize(JSON.parse(JSON.stringify(s)), '2026-11-30');
  assert.deepEqual(back.focus.stage, { hunt: 2 });
  assert.deepEqual(back.focus.peak, { hunt: 1 });
  assert.deepEqual(back.focus.strikes, { hunt: 1 });
  const junk = L.normalize({ ...JSON.parse(JSON.stringify(s)), focus: { stage: { hunt: 9, ink: 'x', breathe: 4 }, peak: { hunt: 2 }, strikes: { hunt: 50 } } }, '2026-11-30');
  assert.deepEqual(junk.focus.stage, { hunt: 3 }, 'a stage can only be one past the best cleared');
  assert.deepEqual(junk.focus.strikes, { hunt: L.STRIKES_TO_DROP - 1 });
});

test('brain rank comes from the stages you hold, and the title check asks more of higher levels', () => {
  const s = L.defaultState('2026-11-30');
  assert.equal(L.brainRank(s).name, 'Rookie');
  for (const id of L.STAGED) s.focus.stage[id] = 3;
  assert.equal(L.brainRank(s).points, 12);
  assert.equal(L.brainRank(s).name, 'Sharp');
  for (const id of L.STAGED) Object.assign(s.focus, { stage: { ...s.focus.stage, [id]: 10 }, peak: { ...s.focus.peak, [id]: 10 } });
  assert.equal(L.brainRank(s).name, 'Mastermind');
  assert.equal(L.brainRank(s).next, null);
  const t = L.defaultState('2026-11-30');
  let c = L.titleCheck(t, '2026-11-30');
  assert.equal(c.verdict, 'slipping');
  for (let i = 0; i < 4; i += 1) t.history[L.addDays('2026-11-30', -i)] = { xp: 20, done: 2 };
  t.focus.days['2026-11-30'] = { played: ['ink'], urges: 0, done: true };
  c = L.titleCheck(t, '2026-11-30');
  assert.equal(c.verdict, 'earned');
  t.level = 12;
  c = L.titleCheck(t, '2026-11-30');
  assert.equal(c.title, 'Champion');
  assert.notEqual(c.verdict, 'earned', 'a higher title needs more proof');
});
