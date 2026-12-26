import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBehavior, stepBehavior, behaviorHit, behaviorKind, attackAllowed, jumpFade,
  JUMP_DEG, JUMP_LOCK_MS, EMBER, FROST, WHIRL, WEAK_OF
} from '../src/game/behaviors.js';
import { createEncounter } from '../src/game/encounter.js';
import { createDuelist } from '../src/game/rules.js';

const seeded = (seed = 1) => {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};

test('السلوكيات: القفز عند 66% ثم 33% مع قفل هجوم 1.2 ثانية', () => {
  const b = createBehavior('ember', { random: seeded(7) });
  assert.equal(stepBehavior(b, { t: 1000, hpRatio: 1, element: 'fire' }).length, 0);
  const first = stepBehavior(b, { t: 1000, hpRatio: 0.66, element: 'fire' });
  assert.equal(first.length, 1);
  assert.equal(first[0].type, 'enemy-jump');
  assert.ok([-1, 1].includes(first[0].side));
  assert.ok(first[0].angle >= JUMP_DEG[0] && first[0].angle <= JUMP_DEG[1]);
  assert.equal(first[0].until, 1000 + JUMP_LOCK_MS);
  assert.equal(first[0].yawOffset, first[0].side * first[0].angle);
  assert.equal(attackAllowed(b, 2199), false);
  assert.equal(attackAllowed(b, 2200), true);
  assert.equal(stepBehavior(b, { t: 2200, hpRatio: 0.66, element: 'fire' }).length, 0, 'لا قفزة ثانية عند 66%');
  const second = stepBehavior(b, { t: 2200, hpRatio: 0.33, element: 'fire' });
  assert.equal(second.length, 1);
  assert.equal(second[0].index, 1);
  assert.equal(stepBehavior(b, { t: 5000, hpRatio: 0.1, element: 'fire' }).length, 0);
  // التلاشي: 1 عند لحظة القفز ثم 0 بعد 460ms.
  assert.equal(jumpFade(b, 2200), 1);
  assert.equal(jumpFade(b, 2660), 0);
  assert.ok(jumpFade(b, 2430) > 0 && jumpFade(b, 2430) < 1);
});

test('قَبَس: يقترب حتى 1.6 خلال 6 ثوانٍ، يضرب 20 ويرتد، والإصابة تعيده خطوة', () => {
  const b = createBehavior('ember', { random: seeded(1) });
  assert.equal(b.kind, 'ember');
  stepBehavior(b, { t: 0, dtMs: 3000, hpRatio: 1, element: 'fire' });
  assert.ok(Math.abs(b.scale - 1.3) < 1e-9);
  assert.ok(Math.abs(b.walk - 0.5) < 1e-9);
  const hit = behaviorHit(b, { spell: 'fire', element: 'fire', t: 3000 });
  assert.equal(hit.absorbed, false);
  assert.ok(Math.abs(b.walk - (0.5 - EMBER.retreatStep)) < 1e-9, 'الإصابة تعيده خطوة');
  b.walk = 0.99;
  const events = stepBehavior(b, { t: 6000, dtMs: 60, hpRatio: 1, element: 'fire' });
  const reach = events.find((e) => e.type === 'enemy-reach');
  assert.ok(reach);
  assert.equal(reach.damage, 20);
  assert.ok(b.walk < 1, 'تراجع بعد الضربة');
  assert.ok(b.scale <= EMBER.maxScale);
});

test('صَقِيع: الدرع يمتص كل شيء عدا الضعيف، ويسقط بإصابتين بالضعف أو 3 بغيره', () => {
  assert.equal(WEAK_OF.frost, 'lightning');
  const a = createBehavior('frost', { random: seeded(2) });
  assert.equal(a.shieldUp, true);
  const h1 = behaviorHit(a, { spell: 'lightning', element: 'ice', t: 100 });
  assert.equal(h1.absorbed, false, 'الضعف يمر');
  assert.equal(h1.shieldBroke, false);
  assert.equal(a.shieldUp, true);
  const h2 = behaviorHit(a, { spell: 'lightning', element: 'ice', t: 200 });
  assert.equal(h2.absorbed, false);
  assert.equal(h2.shieldBroke, true);
  assert.equal(a.shieldUp, false);
  assert.equal(behaviorHit(a, { spell: 'fire', element: 'ice', t: 300 }).absorbed, false, 'سقط الدرع');

  const b = createBehavior('frost', { random: seeded(3) });
  for (let i = 1; i <= FROST.otherHits; i++) {
    const r = behaviorHit(b, { spell: 'fire', element: 'ice', t: i * 100 });
    assert.equal(r.absorbed, true, `الإصابة ${i} مُمتصة`);
    assert.equal(b.shieldUp, i < FROST.otherHits);
  }
});

test('زَوبَعة: انتقال قصير 15–30° كل 4 ثوانٍ', () => {
  const b = createBehavior('whirl', { random: seeded(4) });
  assert.equal(stepBehavior(b, { t: 0, dtMs: 16, hpRatio: 1, element: 'lightning' }).length, 0);
  assert.equal(stepBehavior(b, { t: 3900, dtMs: 16, hpRatio: 1, element: 'lightning' }).length, 0);
  const ev = stepBehavior(b, { t: 4000, dtMs: 16, hpRatio: 1, element: 'lightning' });
  const blink = ev.find((e) => e.type === 'enemy-blink');
  assert.ok(blink);
  assert.ok(Math.abs(blink.deg) >= WHIRL.jumpDeg[0] && Math.abs(blink.deg) <= WHIRL.jumpDeg[1]);
  assert.equal(b.yawOffset, blink.deg);
  assert.equal(stepBehavior(b, { t: 7600, dtMs: 16, hpRatio: 1, element: 'lightning' }).length, 0);
  const ev2 = stepBehavior(b, { t: 8000, dtMs: 16, hpRatio: 1, element: 'lightning' });
  assert.ok(ev2.some((e) => e.type === 'enemy-blink'));
});

test('المارد: يجمع السلوكيات الثلاثة حسب عنصره الحالي', () => {
  assert.equal(behaviorKind('marid', 'fire'), 'ember');
  assert.equal(behaviorKind('marid', 'ice'), 'frost');
  assert.equal(behaviorKind('marid', 'lightning'), 'whirl');
  const b = createBehavior('marid', { random: seeded(5) });
  stepBehavior(b, { t: 0, dtMs: 3000, hpRatio: 1, element: 'fire' });
  assert.ok(b.walk > 0 && b.scale > 1, 'نار = اقتراب');
  stepBehavior(b, { t: 3000, dtMs: 16, hpRatio: 1, element: 'ice' });
  assert.equal(b.kind, 'frost');
  assert.equal(b.shieldUp, true, 'جليد = درع');
  assert.equal(behaviorHit(b, { spell: 'fire', element: 'ice', t: 3016 }).absorbed, true);
  stepBehavior(b, { t: 3016, dtMs: 16, hpRatio: 1, element: 'lightning' });
  assert.equal(b.kind, 'whirl');
  assert.equal(b.shieldUp, false);
  assert.equal(stepBehavior(b, { t: 3100, dtMs: 16, hpRatio: 1, element: 'lightning' }).length, 0);
  const ev = stepBehavior(b, { t: 7016, dtMs: 16, hpRatio: 1, element: 'lightning' });
  assert.ok(ev.some((e) => e.type === 'enemy-blink'), 'برق = انتقال');
});

test('holdAttack في encounter: يلغي التحضير ويؤخر الهجوم ولا يغيّر السلوك الافتراضي', () => {
  const enc = createEncounter({ random: seeded(6), waves: [['ember']], spawnMs: 100 });
  const player = createDuelist();
  enc.start(0);
  let t = 0, windupAt = null;
  for (; t < 10000 && windupAt === null; t += 50) {
    enc.update(t, player);
    if (enc.getEnemies(t)[0].state === 'windup') windupAt = t;
  }
  assert.ok(windupAt !== null, 'وصل إلى التحضير');
  enc.holdAttack(1, t + 1200);
  const after = enc.getEnemies(t)[0];
  assert.notEqual(after.state, 'windup', 'أُلغي التحضير');
  assert.equal(enc.getShots().length, 0);
  let shotAt = null;
  for (let u = t; u < t + 6000 && shotAt === null; u += 50) {
    enc.update(u, player);
    if (enc.getShots().length > 0) shotAt = u;
  }
  assert.ok(shotAt !== null && shotAt >= t + 1200, `أول طلقة بعد القفل عند ${shotAt - t}ms`);
});
