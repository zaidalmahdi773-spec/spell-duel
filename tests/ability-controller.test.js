import test from 'node:test';
import assert from 'node:assert/strict';
import { createAbilityController } from '../src/core/ability-controller.js';
import { pickTarget, shotPath } from '../src/game/targeting.js';
import { reticleFromPoints } from '../src/core/gestures.js';

const play = (c, gesture, from, to) => {
  const out = [];
  for (let t = from; t <= to; t += 50) out.push(...c.update({ gesture, t }));
  return out.map((e) => e.type + (e.spell ? ':' + e.spell : ''));
};

test('السبابة تفعّل البرق ولا تبدّله وضعية أخرى', () => {
  const c = createAbilityController();
  assert.deepEqual(play(c, 'point', 0, 400), ['arm:lightning']);
  assert.deepEqual(play(c, 'victory', 500, 1500), []);
  assert.deepEqual(play(c, 'point', 1600, 3000), []);
  assert.equal(c.spell, 'lightning');
});

test('الكف تطلق فوراً ثم تتكرر، ولا تطلق بلا تعويذة', () => {
  const c = createAbilityController();
  assert.deepEqual(play(c, 'palm', 0, 1000), []);
  play(c, 'three', 1100, 1500);
  assert.deepEqual(play(c, 'palm', 1800, 1800), ['cast:fire']);
  assert.deepEqual(play(c, 'palm', 1850, 2400), []);
  assert.deepEqual(play(c, 'palm', 2450, 2500), ['cast:fire']);
});

test('القبضة وحدها تلغي، وبعدها تُختار تعويذة أخرى', () => {
  const c = createAbilityController();
  play(c, 'three', 0, 400);
  assert.deepEqual(play(c, 'fist', 500, 1050), []);
  assert.deepEqual(play(c, 'fist', 1100, 1500), ['cancel']);
  assert.deepEqual(play(c, 'victory', 1600, 2000), ['arm:ice']);
});

test('اختفاء اليد لا يُكمل توقيت القبضة', () => {
  const c = createAbilityController();
  play(c, 'three', 0, 400);
  play(c, 'fist', 500, 700);
  c.handLost();
  assert.deepEqual(play(c, 'fist', 2000, 2400), []);
  assert.equal(c.spell, 'fire');
});

test('إشارة الروك ترفع الدرع وتنزله، والإطلاق ينزله', () => {
  const c = createAbilityController();
  play(c, 'victory', 0, 400);
  assert.deepEqual(play(c, 'horns', 500, 900), ['shield-on']);
  play(c, 'none', 950, 1050);
  assert.deepEqual(play(c, 'horns', 1100, 1700), []);
  assert.deepEqual(play(c, 'horns', 2300, 2700), ['shield-off']);
  play(c, 'horns', 3400, 3800);
  assert.deepEqual(play(c, 'palm', 3900, 3900), ['shield-off', 'cast:ice']);
});

test('علامة التصويب فوق الكف، وتقفل الأقرب ضمن نصف القطر فقط', () => {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  pts[0] = { x: 200, y: 600 };
  pts[9] = { x: 200, y: 500 };
  const aim = reticleFromPoints(pts);
  assert.deepEqual([aim.x, aim.y, aim.ox, aim.oy], [200, 380, 200, 500]);
  const near = { id: 1, x: 230, y: 340, hpRatio: 1 };
  const far = { id: 2, x: 200, y: 100, hpRatio: 1 };
  assert.equal(pickTarget([far, near], aim, 25, 90).id, 1);
  const miss = shotPath(aim, [far], 390, 844);
  assert.deepEqual([miss.miss, miss.x, miss.y], [true, 200, 380]);
});
