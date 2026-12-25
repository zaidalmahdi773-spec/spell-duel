import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RELIC_DEFS, applyRelic, rollRelicChoices, createRelicPicker, HOVER_PICK_MS
} from '../src/game/relics.js';

test('الآثار الثمانية تطابق القائمة وتعدّل المضاعفات صحيحاً', () => {
  assert.equal(RELIC_DEFS.length, 8);
  assert.deepEqual(RELIC_DEFS.map((r) => r.id), [
    'fireDamage', 'iceFreeze', 'lightningChain', 'maxHp',
    'manaReturn', 'perfectMana', 'slowDrain', 'magnet'
  ]);
  assert.equal(applyRelic({}, 'fireDamage').fireMul, 1.25);
  assert.equal(applyRelic({}, 'iceFreeze').freezeExtraMs, 1500);
  assert.equal(applyRelic({}, 'lightningChain').chainExtra, 1);
  assert.equal(applyRelic({}, 'maxHp').maxHpBonus, 25);
  assert.ok(Math.abs(applyRelic({}, 'manaReturn').manaRegenMul - 1.4) < 1e-9);
  assert.equal(applyRelic({}, 'perfectMana').perfectMana, 30);
  assert.ok(Math.abs(applyRelic({}, 'slowDrain').shieldDrainMul - 0.6) < 1e-9);
  assert.equal(applyRelic({}, 'magnet').collectRadiusMul, 2);
  // لا يعدّل الكائن الأصلي، والتكرار يراكم
  const base = {};
  const once = applyRelic(base, 'fireDamage');
  assert.deepEqual(base, {});
  assert.equal(applyRelic(once, 'fireDamage').fireMul, 1.5);
});

test('ثلاثة اختيارات عشوائية مختلفة وتستبعد المملوك', () => {
  let s = 42;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const first = rollRelicChoices(rnd, []);
  assert.equal(first.length, 3);
  assert.equal(new Set(first).size, 3);
  const owned = ['fireDamage', 'iceFreeze'];
  const next = rollRelicChoices(rnd, owned);
  assert.equal(next.length, 3);
  assert.ok(next.every((id) => !owned.includes(id)));
  // البذرة نفسها تعطي النتيجة نفسها
  let a = 7, b = 7;
  const r1 = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const r2 = () => { b = (b * 1664525 + 1013904223) >>> 0; return b / 4294967296; };
  assert.deepEqual(rollRelicChoices(r1, []), rollRelicChoices(r2, []));
});

const RECTS = [
  { x: 20, y: 300, w: 100, h: 150 },
  { x: 150, y: 300, w: 100, h: 150 },
  { x: 280, y: 300, w: 100, h: 150 }
];
const handOn = (i) => ({ x: RECTS[i].x + 50, y: RECTS[i].y + 75 });

test('الاختيار بتثبيت اليد على البطاقة 1.2s', () => {
  assert.equal(HOVER_PICK_MS, 1200);
  const picker = createRelicPicker(['fireDamage', 'magnet', 'maxHp'], 0);
  assert.equal(picker.isActive(), true);
  assert.equal(picker.update(0, { hand: handOn(1), rects: RECTS }).picked, null);
  assert.equal(picker.update(600, { hand: handOn(1), rects: RECTS }).picked, null);
  const mid = picker.update(1199, { hand: handOn(1), rects: RECTS });
  assert.equal(mid.picked, null);
  assert.ok(mid.progress > 0.99 && mid.progress < 1);
  // الانتقال إلى بطاقة أخرى يصفّر التثبيت
  picker.update(1300, { hand: handOn(2), rects: RECTS });
  assert.equal(picker.update(2499, { hand: handOn(2), rects: RECTS }).picked, null);
  const done = picker.update(2500, { hand: handOn(2), rects: RECTS });
  assert.equal(done.picked, 'maxHp');
  assert.equal(picker.isActive(), false);
  assert.equal(picker.getPicked(), 'maxHp');
  // بعد الاختيار لا يُقبل اختيار آخر
  assert.equal(picker.update(9999, { touch: handOn(0), rects: RECTS }).picked, null);
});

test('الاختيار باللمس فوري', () => {
  const picker = createRelicPicker(['fireDamage', 'magnet', 'maxHp'], 0);
  const res = picker.update(50, { touch: handOn(0), rects: RECTS });
  assert.equal(res.picked, 'fireDamage');
  assert.equal(picker.isActive(), false);
  // لمسة خارج البطاقات لا تختار
  const p2 = createRelicPicker(['fireDamage', 'magnet'], 0);
  assert.equal(p2.update(10, { touch: { x: 5, y: 5 }, rects: RECTS }).picked, null);
  assert.equal(p2.isActive(), true);
});
