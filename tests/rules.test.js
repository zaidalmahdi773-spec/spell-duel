import test from 'node:test';
import assert from 'node:assert/strict';
import { SPELLS } from '../src/game/spells.js';
import {
  createDuelist, tick, tryCast, setShield, resolveImpact,
  MAX_HP, MAX_MANA, MAX_SHIELD,
  MANA_REGEN_PER_SEC, CAST_COOLDOWN_MS,
  SHIELD_DRAIN_PER_SEC, SHIELD_REGEN_PER_SEC, SHIELD_RAISE_MIN,
  PERFECT_WINDOW_MS, BLOCK_DAMAGE_FACTOR, ICE_SLOW_MS, ICE_SLOW_FACTOR
} from '../src/game/rules.js';

test('التعاويذ الأربع لها ضرر وكلفة وزمن طيران', () => {
  for (const id of ['fire', 'lightning', 'ice', 'arcane']) {
    const sp = SPELLS[id];
    assert.ok(sp.damage > 0, id);
    assert.ok(sp.cost > 0, id);
    assert.ok(sp.travelMs > 0, id);
  }
  assert.equal(SPELLS.shield.travelMs, 0);
});

test('بداية المبارز: صحة وطاقة ودرع كاملة', () => {
  const d = createDuelist();
  assert.equal(d.hp, MAX_HP);
  assert.equal(d.mana, MAX_MANA);
  assert.equal(d.shieldEnergy, MAX_SHIELD);
  assert.equal(d.shieldUp, false);
});

test('الإصابة بلا درع: الضرر كامل والصحة تنقص ولا تنزل تحت الصفر', () => {
  const d = createDuelist();
  const sp = SPELLS.fire;
  const r = resolveImpact(d, 'fire', 0);
  assert.deepEqual(r, { result: 'hit', damage: sp.damage, hp: MAX_HP - sp.damage });

  const d2 = createDuelist();
  let last;
  for (let i = 0; i < 10; i++) last = resolveImpact(d2, 'arcane', i);
  assert.equal(last.hp, 0);
  assert.equal(d2.hp, 0);
});

test('الطاقة تعود 12 في الثانية ولا تتجاوز الحد', () => {
  const d = createDuelist();
  d.mana = 0;
  tick(d, 0);
  tick(d, 1000);
  assert.equal(d.mana, MANA_REGEN_PER_SEC);
  tick(d, 100000);
  assert.equal(d.mana, MAX_MANA);
});

test('فترة الانتظار العامة: 499ms ترفض و500ms تقبل', () => {
  const d = createDuelist();
  assert.equal(tryCast(d, 'fire', 0), true);
  assert.equal(d.mana, MAX_MANA - SPELLS.fire.cost);
  assert.equal(tryCast(d, 'fire', CAST_COOLDOWN_MS - 1), false);
  assert.equal(d.mana, MAX_MANA - SPELLS.fire.cost);
  assert.equal(tryCast(d, 'fire', CAST_COOLDOWN_MS), true);
});

test('الطاقة تساوي الكلفة تماماً تكفي، وأقل منها لا تكفي', () => {
  const d = createDuelist();
  d.mana = SPELLS.arcane.cost;
  assert.equal(tryCast(d, 'arcane', 0), true);
  assert.equal(d.mana, 0);

  const d2 = createDuelist();
  d2.mana = SPELLS.arcane.cost - 1;
  assert.equal(tryCast(d2, 'arcane', 0), false);
  assert.equal(d2.mana, SPELLS.arcane.cost - 1);
});

test('عند صحة 0 يرفض tryCast', () => {
  const d = createDuelist();
  d.hp = 0;
  assert.equal(tryCast(d, 'fire', 0), false);
  assert.equal(d.mana, MAX_MANA);
});

test('الدرع: ينقص 30/ث مرفوعاً ويعود 20/ث منخفضاً', () => {
  const d = createDuelist();
  setShield(d, true, 0);
  tick(d, 0);
  tick(d, 1000);
  assert.equal(d.shieldEnergy, MAX_SHIELD - SHIELD_DRAIN_PER_SEC);
  assert.equal(d.shieldUp, true);
  setShield(d, false, 1000);
  tick(d, 2000);
  assert.equal(d.shieldEnergy, MAX_SHIELD - SHIELD_DRAIN_PER_SEC + SHIELD_REGEN_PER_SEC);
});

test('الدرع يسقط عند الصفر', () => {
  const d = createDuelist();
  d.shieldEnergy = SHIELD_DRAIN_PER_SEC * 2;
  setShield(d, true, 0);
  tick(d, 0);
  tick(d, 1000);
  assert.equal(d.shieldUp, true);
  assert.equal(d.shieldEnergy, SHIELD_DRAIN_PER_SEC);
  tick(d, 2000);
  assert.equal(d.shieldEnergy, 0);
  assert.equal(d.shieldUp, false);
});

test('الدرع: 29 لا يُرفع و30 يُرفع', () => {
  const d = createDuelist();
  d.shieldEnergy = SHIELD_RAISE_MIN - 1;
  setShield(d, true, 0);
  assert.equal(d.shieldUp, false);
  d.shieldEnergy = SHIELD_RAISE_MIN;
  setShield(d, true, 0);
  assert.equal(d.shieldUp, true);
});

test('الصد المثالي عند 250ms والصد العادي عند 251ms', () => {
  const d1 = createDuelist();
  setShield(d1, true, 0);
  const perfect = resolveImpact(d1, 'fire', PERFECT_WINDOW_MS);
  assert.deepEqual(perfect, { result: 'perfect', damage: 0, hp: MAX_HP });

  const d2 = createDuelist();
  setShield(d2, true, 0);
  const blocked = resolveImpact(d2, 'fire', PERFECT_WINDOW_MS + 1);
  const expected = Math.ceil(SPELLS.fire.damage * BLOCK_DAMAGE_FACTOR);
  assert.deepEqual(blocked, { result: 'blocked', damage: expected, hp: MAX_HP - expected });
});

test('رفع الدرع مرة أخرى وهو مرفوع لا يجدّد نافذة الصد المثالي', () => {
  const d = createDuelist();
  setShield(d, true, 0);
  setShield(d, true, PERFECT_WINDOW_MS - 1);
  const r = resolveImpact(d, 'fire', PERFECT_WINDOW_MS + 1);
  assert.equal(r.result, 'blocked');
});

test('جليد يصيب: عودة الطاقة تنصف 3 ثوان ثم تعود كاملة', () => {
  const d = createDuelist();
  d.mana = 0;
  const r = resolveImpact(d, 'ice', 0);
  assert.equal(r.result, 'hit');
  tick(d, 0);
  tick(d, ICE_SLOW_MS);
  const slowGain = MANA_REGEN_PER_SEC * ICE_SLOW_FACTOR * (ICE_SLOW_MS / 1000);
  assert.ok(Math.abs(d.mana - slowGain) < 1e-9);
  tick(d, ICE_SLOW_MS + 1000);
  assert.ok(Math.abs(d.mana - (slowGain + MANA_REGEN_PER_SEC)) < 1e-9);
});

test('جليد مصدود لا يبطئ الطاقة', () => {
  const d = createDuelist();
  d.mana = 0;
  setShield(d, true, 0);
  const r = resolveImpact(d, 'ice', PERFECT_WINDOW_MS + 1);
  assert.equal(r.result, 'blocked');
  tick(d, PERFECT_WINDOW_MS + 1);
  tick(d, PERFECT_WINDOW_MS + 1001);
  assert.ok(Math.abs(d.mana - MANA_REGEN_PER_SEC) < 1e-9);
});
