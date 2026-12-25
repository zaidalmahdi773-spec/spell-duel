import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoot, rollDrops, LOOT_TTL_MS, HOVER_COLLECT_MS, HEALTH, MANA, ESSENCE_VALUE } from '../src/game/loot.js';

const SIZE = { width: 400, height: 800 };
const seq = (...vals) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };

test('السقوط: جوهر دائماً، وكرة صحة 25% وكرة طاقة 35%', () => {
  assert.deepEqual(rollDrops(seq(0.99, 0.99)).map((d) => d.kind), ['essence']);
  assert.deepEqual(rollDrops(seq(0.2, 0.3)).map((d) => d.kind), ['essence', 'health', 'mana']);
  assert.deepEqual(rollDrops(seq(0.3, 0.3)).map((d) => d.kind), ['essence', 'mana']);
  assert.deepEqual(rollDrops(seq(0.1, 0.5)).map((d) => d.kind), ['essence', 'health']);
  const drops = rollDrops(seq(0.1, 0.1));
  assert.equal(drops[1].value, HEALTH.value);
  assert.equal(rollDrops(seq(0.9, 0.1))[1].value, MANA.value);
  assert.equal(drops[0].value, ESSENCE_VALUE);
});

test('الجمع بمرور اليد 300ms بأي وضعية، والابتعاد يصفّر التمرير', () => {
  const loot = createLoot({ random: seq(0.99, 0.5, 0.5, 0.5) });
  const born = loot.drop({ nx: 0.5, ny: 0.3 }, 0);
  assert.equal(born.length, 1);
  const it = loot.getItems(0)[0];
  const hx = it.nx * SIZE.width, hy = it.ny * SIZE.height;

  // مرور أقل من 300ms لا يجمع
  assert.deepEqual(loot.update(0, { ...SIZE, hand: { x: hx + 5, y: hy } }), []);
  assert.deepEqual(loot.update(299, { ...SIZE, hand: { x: hx + 5, y: hy } }), []);
  assert.equal(loot.count(), 1);
  // الابتعاد يصفّر
  loot.update(300, { ...SIZE, hand: { x: 0, y: 0 } });
  assert.equal(loot.getItems(300)[0].progress, 0);
  loot.update(400, { ...SIZE, hand: { x: hx, y: hy } });
  assert.deepEqual(loot.update(699, { ...SIZE, hand: { x: hx, y: hy } }), []);
  const picked = loot.update(700, { ...SIZE, hand: { x: hx, y: hy } });
  assert.equal(picked.length, 1);
  assert.equal(picked[0].type, 'loot-pickup');
  assert.equal(picked[0].kind, 'essence');
  assert.equal(picked[0].value, ESSENCE_VALUE);
  assert.equal(loot.count(), 0);
});

test(' الجمع باللمس فوري، والغنائم تختفي بعد 8 ثوانٍ', () => {
  const loot = createLoot({ random: seq(0.2, 0.1) });
  loot.drop({ nx: 0.4, ny: 0.3 }, 1000);
  const items = loot.getItems(1000);
  assert.deepEqual(items.map((i) => i.kind).sort(), ['essence', 'health', 'mana']);
  const target = items[0];
  const touch = { x: target.nx * SIZE.width, y: target.ny * SIZE.height };
  const evs = loot.update(1100, { ...SIZE, touch });
  const picked = evs.filter((e) => e.type === 'loot-pickup');
  assert.ok(picked.length >= 1 && picked.every((e) => e.auto === false));
  assert.equal(loot.count(), 3 - picked.length);
  // الباقي يختفي بعد 8s من السقوط
  const expired = loot.update(1000 + LOOT_TTL_MS, { ...SIZE });
  assert.equal(expired.filter((e) => e.type === 'loot-expire').length, 3 - picked.length);
  assert.equal(loot.count(), 0);
  // لا جمع قبل 300ms
  assert.equal(HOVER_COLLECT_MS, 300);
});

test('بين الغرف تنجذب الغنائم تلقائياً وتُجمع', () => {
  const loot = createLoot({ random: seq(0.99, 0.5, 0.5) });
  loot.drop({ nx: 0.2, ny: 0.25 }, 0);
  const item = loot.getItems(0)[0];
  const startDist = Math.hypot(item.nx * SIZE.width - SIZE.width * 0.5, item.ny * SIZE.height - SIZE.height * 0.8);
  loot.update(100, { ...SIZE, attractAll: true });
  const moved = loot.getItems(100)[0];
  const newDist = Math.hypot(moved.nx * SIZE.width - SIZE.width * 0.5, moved.ny * SIZE.height - SIZE.height * 0.8);
  assert.ok(newDist < startDist);
  let picked = [], t = 100;
  for (let i = 0; i < 100 && picked.length === 0; i++) {
    t += 50;
    picked = loot.update(t, { ...SIZE, attractAll: true }).filter((e) => e.type === 'loot-pickup');
  }
  assert.equal(picked.length, 1);
  assert.equal(picked[0].auto, true);
  assert.equal(loot.count(), 0);
});
