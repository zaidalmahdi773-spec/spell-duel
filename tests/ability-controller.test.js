import test from 'node:test';
import assert from 'node:assert/strict';
import { createAbilityController } from '../src/core/ability-controller.js';
import { aimFromPoints, readHand } from '../src/core/gestures.js';

const play = (c, gesture, from, to) => {
  const out = [];
  for (let t = from; t <= to; t += 50) out.push(...c.update({ gesture, t }));
  return out.map((e) => e.type + (e.spell ? ':' + e.spell : ''));
};

test('التفعيل يبقى بعد تغيير اليد', () => {
  const c = createAbilityController();
  assert.deepEqual(play(c, 'horns', 0, 400), ['arm:lightning']);
  play(c, 'none', 450, 3000);
  assert.equal(c.spell, 'lightning');
});

test('القبضة تلغي بعد 600ms لا قبلها', () => {
  const c = createAbilityController();
  play(c, 'three', 0, 400);
  assert.deepEqual(play(c, 'fist', 500, 1050), []);
  assert.deepEqual(play(c, 'fist', 1100, 1500), ['cancel']);
});

test('الكف تقلب الدرع ولا تلغي القدرة، وانقطاع قصير لا يقلبه', () => {
  const c = createAbilityController();
  play(c, 'victory', 0, 400);
  assert.deepEqual(play(c, 'palm', 500, 900), ['shield-on']);
  assert.equal(c.spell, 'ice');
  play(c, 'none', 950, 1050);
  assert.deepEqual(play(c, 'palm', 1100, 1700), []);
  assert.deepEqual(play(c, 'palm', 2300, 2700), ['shield-off']);
});

test('الإشارة تطلق مرة، ثم تتكرر كل 900ms', () => {
  const c = createAbilityController();
  play(c, 'horns', 0, 400);
  assert.deepEqual(play(c, 'point', 700, 1550), ['cast:lightning']);
  assert.deepEqual(play(c, 'point', 1600, 1800), ['cast:lightning']);
});

test('ومضة أثناء الإشارة لا تطلق مرتين', () => {
  const c = createAbilityController();
  play(c, 'horns', 0, 400);
  assert.equal(play(c, 'point', 700, 900).length, 1);
  play(c, 'none', 950, 950);
  assert.deepEqual(play(c, 'point', 1000, 1300), []);
});

test('لا إطلاق بلا قدرة، والإطلاق ينزل الدرع', () => {
  const c = createAbilityController();
  assert.deepEqual(play(c, 'point', 0, 1500), []);
  c.select('arcane', 2000);
  c.toggleShield();
  assert.deepEqual(play(c, 'point', 2400, 2600), ['shield-off', 'cast:arcane']);
});

test('اتجاه السبابة: جانبي مقابل نحو العمق', () => {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  pts[9] = { x: 0, y: -100 };
  pts[5] = { x: 0, y: -100 };
  pts[8] = { x: 90, y: -100 };
  assert.deepEqual([aimFromPoints(pts).dx, aimFromPoints(pts).forward], [1, false]);
  pts[8] = { x: 10, y: -110 };
  assert.equal(aimFromPoints(pts).forward, true);
});

test('السبابة الممدودة نحو العمق تُقرأ من النقاط ثلاثية الأبعاد', () => {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  [5, 6, 7, 8].forEach((i, j) => { pts[i] = { x: 0, y: -0.08, z: -0.03 * j }; });
  [9, 13, 17].forEach((mcp) => {
    [-0.08, -0.11, -0.09, -0.06].forEach((y, j) => { pts[mcp + j] = { x: 0.01, y, z: 0 }; });
  });
  assert.equal(readHand(pts).gesture, 'point');
});

test('التعويذة المسلّحة لا تبدّلها وضعية أخرى، وبعد القبضة تُختار غيرها', () => {
  const c = createAbilityController();
  play(c, 'horns', 0, 400);
  assert.deepEqual(play(c, 'victory', 500, 2000), []);
  assert.deepEqual(play(c, 'three', 2100, 3500), []);
  assert.equal(c.spell, 'lightning');
  play(c, 'fist', 3600, 4400);
  assert.equal(c.spell, null);
  assert.deepEqual(play(c, 'victory', 4500, 4900), ['arm:ice']);
});

test('اختفاء اليد لا يُكمل توقيت القبضة', () => {
  const c = createAbilityController();
  play(c, 'horns', 0, 400);
  play(c, 'fist', 500, 700);
  c.handLost();
  assert.deepEqual(play(c, 'fist', 2000, 2400), []);
  assert.equal(c.spell, 'lightning');
});
