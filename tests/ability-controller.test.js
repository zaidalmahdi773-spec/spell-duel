import test from 'node:test';
import assert from 'node:assert/strict';
import { createAbilityController, createFlickDetector } from '../src/core/ability-controller.js';

const play = (c, gesture, from, to, extra = {}) => {
  const out = [];
  for (let t = from; t <= to; t += 50) out.push(...c.update({ gesture, t, ...extra }));
  return out.map((e) => e.type + (e.spell ? ':' + e.spell : ''));
};

test('تُفعَّل وتبقى بعد تغيير اليد واختفائها', () => {
  const c = createAbilityController();
  assert.deepEqual(play(c, 'ice', 0, 400), ['arm:lightning']);
  play(c, 'none', 450, 3000);
  assert.equal(c.spell, 'lightning');
});

test('الكف تلغي، ولا ترفع الدرع في نفس الرفعة', () => {
  const c = createAbilityController();
  play(c, 'fire', 0, 400);
  assert.deepEqual(play(c, 'shield', 500, 2500), ['cancel']);
  assert.equal(c.shield, false);
});

test('الكف بلا قدرة ترفع الدرع ثم تنزله', () => {
  const c = createAbilityController();
  assert.deepEqual(play(c, 'shield', 0, 500), ['shield-on']);
  play(c, 'none', 550, 900);
  assert.equal(c.shield, true);
  assert.deepEqual(play(c, 'shield', 950, 1450), ['shield-off']);
});

test('الاستبدال يحتاج تثبيتاً أطول', () => {
  const c = createAbilityController();
  play(c, 'fire', 0, 300);
  assert.deepEqual(play(c, 'ice', 400, 750), []);
  assert.deepEqual(play(c, 'ice', 800, 950), ['arm:lightning']);
});

test('لا إطلاق بلا قدرة، ولا بالكف، ولا فور التفعيل', () => {
  const c = createAbilityController();
  assert.deepEqual(c.update({ gesture: 'none', flick: true, t: 0 }), []);
  play(c, 'fire', 0, 250);
  assert.deepEqual(c.update({ gesture: 'fire', flick: true, t: 300 }), []);
  assert.deepEqual(c.update({ gesture: 'shield', flick: true, t: 900 }), []);
  assert.deepEqual(c.update({ gesture: 'none', flick: true, t: 950 }), [{ type: 'cast', spell: 'fire' }]);
});

test('الرفع السريع يُكشف والبطيء لا', () => {
  const run = (step) => {
    const f = createFlickDetector();
    let n = 0;
    for (let i = 0; i < 6; i++) n += f.update({ palmY: 600 - i * step, palmSize: 100, t: i * 33 });
    return n;
  };
  assert.equal(run(40), 1);
  assert.equal(run(4), 0);
});

test('اختيار القدرة من زر يسلّحها ويلغي الدرع', () => {
  const c = createAbilityController();
  assert.deepEqual(c.toggleShield(), [{ type: 'shield-on' }]);
  assert.equal(c.shield, true);
  assert.deepEqual(c.select('ice', 100), [{ type: 'shield-off' }, { type: 'arm', spell: 'ice' }]);
  assert.equal(c.shield, false);
  assert.equal(c.spell, 'ice');
  // إعادة اختيار القدرة نفسها لا تكرر حدث التسلّح
  assert.deepEqual(c.select('ice', 200), []);
});

test('زر الدرع يرفع الدرع وينزله ويلغي القدرة المسلّحة', () => {
  const c = createAbilityController();
  play(c, 'fire', 0, 300);
  assert.equal(c.spell, 'fire');
  assert.deepEqual(c.toggleShield(), [{ type: 'cancel' }, { type: 'shield-on' }]);
  assert.equal(c.spell, null);
  assert.equal(c.shield, true);
  assert.deepEqual(c.toggleShield(), [{ type: 'shield-off' }]);
  assert.equal(c.shield, false);
});
