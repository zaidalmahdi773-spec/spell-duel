import test from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzle, ELEMENTS, PUZZLE_KINDS, PUZZLE_REWARD } from '../src/game/puzzles.js';

const seq = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const other = (el) => ELEMENTS.find((e) => e !== el);

test('صندوق مقفل بعنصر: يفتح بإصابة مطابقة فقط', () => {
  const chest = createPuzzle('chest', { random: seq(0.4) }); // ice
  assert.ok(PUZZLE_KINDS.includes('chest'));
  assert.equal(chest.element, 'ice');
  const wrong = chest.cast(other(chest.element));
  assert.equal(wrong[0].accepted, false);
  assert.equal(chest.solved, false);
  assert.equal(chest.open, false);
  const ok = chest.cast('ice');
  assert.ok(ok.some((e) => e.type === 'puzzle-solved'));
  assert.equal(ok.find((e) => e.type === 'puzzle-solved').essence, PUZZLE_REWARD.essence);
  assert.equal(ok.find((e) => e.type === 'puzzle-solved').relic, true);
  assert.equal(chest.solved, true);
  assert.equal(chest.open, true);
  // بعد الفتح لا شيء
  assert.deepEqual(chest.cast('ice'), []);
});

test('تسلسل الرموز: 3 أحجار تضيء بالترتيب والخطأ يعيد من البداية بلا عقوبة', () => {
  // fire, ice, lightning
  const runes = createPuzzle('runes', { random: seq(0.0, 0.4, 0.8) });
  assert.deepEqual(runes.sequence, ['fire', 'ice', 'lightning']);
  assert.equal(runes.cast('ice')[0].accepted, false);
  assert.equal(runes.index, 0);
  assert.equal(runes.cast('fire')[0].accepted, true);
  assert.equal(runes.index, 1);
  // خطأ في المنتصف يعيد للصفر
  const wrong = runes.cast('lightning')[0];
  assert.equal(wrong.accepted, false);
  assert.equal(wrong.reset, true);
  assert.equal(runes.index, 0);
  assert.equal(runes.solved, false);
  // التسلسل كاملاً
  assert.equal(runes.cast('fire')[0].accepted, true);
  assert.equal(runes.cast('ice')[0].accepted, true);
  const done = runes.cast('lightning');
  assert.equal(runes.solved, true);
  assert.ok(done.some((e) => e.type === 'puzzle-solved'));
  assert.equal(runes.index, 3);
  assert.deepEqual(runes.cast('fire'), []);
});

test('المشاعل: 3 لكل منها عنصر وتُشعل بترتيب النقاط تحت كل واحد', () => {
  const p = createPuzzle('braziers', { random: seq(0.0, 0.4, 0.8, 0.1, 0.2, 0.3) });
  assert.equal(p.braziers.length, 3);
  assert.deepEqual(p.braziers.map((b) => b.dots).sort(), [1, 2, 3]);
  const byDots = (d) => p.braziers.find((b) => b.dots === d);
  const one = byDots(1), two = byDots(2), three = byDots(3);
  // المشعل الثاني (نقطتان) قبل الأول لا يُشعل
  assert.equal(p.cast(two.element, two.index)[0].accepted, false);
  assert.equal(two.lit, false);
  // العنصر الخطأ على المشعل الأول لا يُشعل
  assert.equal(p.cast(other(one.element), one.index)[0].accepted, false);
  assert.equal(p.cast(one.element, one.index)[0].accepted, true);
  assert.equal(one.lit, true);
  // إعادة إشعال مشعل مضاء مرفوضة
  assert.equal(p.cast(one.element, one.index)[0].accepted, false);
  assert.equal(p.cast(two.element, two.index)[0].accepted, true);
  assert.equal(p.solved, false);
  const done = p.cast(three.element, three.index);
  assert.ok(done.some((e) => e.type === 'puzzle-solved'));
  assert.equal(p.solved, true);
  // المكافأة جوهر وأثر إضافي
  const reward = done.find((e) => e.type === 'puzzle-solved');
  assert.equal(reward.essence, 1);
  assert.equal(reward.relic, true);
  assert.deepEqual(p.cast(three.element, three.index), []);
});

test('الألغاز لا تستهلك طاقة ولا تعاقب على الفشل', async () => {
  const mod = await import('../src/game/puzzles.js');
  assert.ok(!('mana' in mod));
  const src = (await import('node:fs')).readFileSync(new URL('../src/game/puzzles.js', import.meta.url), 'utf8');
  assert.ok(!/mana|Mana/.test(src.replace(/\/\/.*$/gm, '')));
  // الفشل المتكرر لا يغير الحالة ولا يمنع المحاولة التالية
  const chest = createPuzzle('chest', { random: seq(0.0) });
  for (let i = 0; i < 5; i++) chest.cast(other(chest.element));
  assert.equal(chest.solved, false);
  assert.equal(chest.cast(chest.element).at(-1).type, 'puzzle-solved');
});
