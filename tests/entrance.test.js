import test from 'node:test';
import assert from 'node:assert/strict';
import { createEncounter } from '../src/game/encounter.js';
import { ENTRANCE_MS, MIN_ATTACK_WARNING_MS, entranceLine } from '../src/game/entrance.js';
import { createExplore, FOCUS_HOLD_MS } from '../src/game/explore.js';
import { createDuelist } from '../src/game/rules.js';

const seeded = (seed = 1) => {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};
const W = 390, H = 844;

test('دخول الوحش: لا هجوم قبل انتهاء الـ1.8 ثانية، وأول تحضير لا يسبق المدة', () => {
  const enc = createEncounter({
    random: seeded(11), waves: [['ember']], spawnMs: ENTRANCE_MS, minWindupMs: MIN_ATTACK_WARNING_MS
  });
  const player = createDuelist();
  let t = 0;
  enc.start(t);
  for (; t < ENTRANCE_MS; t += 30) {
    const events = enc.update(t, player);
    assert.ok(!events.some((e) => e.type === 'windup' || e.type === 'enemy-attack'), `هجوم أثناء الدخول عند ${t}`);
    assert.equal(enc.getShots().length, 0);
    assert.equal(enc.getEnemies(t)[0].state, 'spawn', `الحالة عند ${t}`);
  }
  enc.update(ENTRANCE_MS, player);
  t = ENTRANCE_MS;
  // بعد الدخول ينتهي spawn ثم لا يهاجم قبل مرور intervalMs.
  const enemy = enc.getEnemies(t)[0];
  assert.notEqual(enemy.state, 'spawn');
  let firstWindup = null, firstShot = null;
  for (; t < 15000 && firstShot === null; t += 30) {
    const events = enc.update(t, player);
    if (firstWindup === null) {
      const w = events.find((e) => e.type === 'windup');
      if (w) { firstWindup = t; assert.ok(w.ms >= MIN_ATTACK_WARNING_MS, `زمن التحضير ${w.ms}`); }
    }
    const s = enc.getShots()[0];
    if (s && firstShot === null) firstShot = t;
  }
  assert.ok(firstWindup >= ENTRANCE_MS, `أول تحضير عند ${firstWindup}`);
  assert.ok(firstShot !== null && firstSlotAfter(firstShot, ENTRANCE_MS));
  function firstSlotAfter(shotAt, min) { return shotAt >= min + 1000; }
});

test('دخول الوحش: سطر الاسم والضعف', () => {
  assert.equal(entranceLine('ember'), 'قَبَس — يضعفه الجليد');
  assert.equal(entranceLine('frost'), 'صَقيع — يضعفه البرق');
  assert.equal(entranceLine('whirl'), 'زَوبَعة — يضعفه النار');
  assert.ok(entranceLine('marid').startsWith('المارد —'));
});

test('دخول الوحش في الاستكشاف: هدير عند الاشتباك وسطر الاسم بعد 1.8 ثانية فقط', () => {
  let clock = 1000;
  const ex = createExplore({ seed: 1, random: seeded(21), now: () => clock });
  ex.start();
  const target = ex.getEntities().find((e) => e.kind === 'monster' || e.kind === 'puzzle');
  ex.setHeading(target.yaw, target.pitch);
  let cues = [];
  for (let i = 0; i < 40 && ex.getPhase() === 'scanning'; i++) {
    clock += 100;
    cues.push(...ex.update(clock, { width: W, height: H }));
  }
  assert.notEqual(ex.getPhase(), 'scanning');
  if (target.kind === 'monster') {
    const start = clock;
    assert.ok(cues.some((c) => c.type === 'sfx' && c.name === 'roar'), 'هدير الدخول');
    assert.ok(!cues.some((c) => c.type === 'toast' && c.text.includes('يضعفه')), 'السطر بعد الدخول');
    const enc = ex.getEncounter();
    let toastAt = null;
    for (let i = 0; i < 200 && toastAt === null; i++) {
      clock += 100;
      const out = ex.update(clock, { width: W, height: H });
      assert.ok(!ex.isOver());
      if (out.some((c) => c.type === 'toast' && c.text.includes('يضعفه'))) toastAt = clock;
      if (ex.getPhase() !== 'engaged') break;
    }
    assert.ok(toastAt !== null, 'ظهر سطر الاسم والضعف');
    assert.ok(toastAt - start >= ENTRANCE_MS, `السطر عند ${toastAt - start}ms`);
    assert.ok(enc);
  }
  assert.ok(FOCUS_HOLD_MS > 0);
});
