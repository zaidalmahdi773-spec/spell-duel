import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombat } from '../src/game/combat.js';
import { SPELLS } from '../src/game/spells.js';
import { MAX_HP, MAX_MANA } from '../src/game/rules.js';

function setup() {
  const state = {
    handDetected: false,
    aimPoint: { x: 0, y: 0 },
    target: { x: 0.5, y: 0.34, baseY: 0.34, phase: 0, hitTimer: 0 },
    projectiles: [],
    incoming: [],
    chargeLevel: 0
  };
  const emitted = [];
  let t = 0;
  const combat = createCombat({
    state,
    emit: (e) => emitted.push(e),
    flash() {}, shake() {}, toast() {}, playSFX() {}, vibrate() {},
    now: () => t,
    getSize: () => ({ width: 390, height: 844 })
  });
  return { state, emitted, combat, setTime: (v) => { t = v; } };
}

test('الطلقة المخطئة تستهلك الطاقة ولا تصيب ولا تصدر impact', () => {
  const { state, emitted, combat, setTime } = setup();
  combat.castSpell('fire', 100, 100, 200, 100, true);
  assert.equal(combat.getPlayer().mana, MAX_MANA - SPELLS.fire.cost);

  setTime(SPELLS.fire.travelMs + 1);
  combat.update(SPELLS.fire.travelMs + 1, false);
  assert.equal(state.projectiles.length, 0);
  assert.equal(combat.getDummy().hp, MAX_HP);
  assert.ok(!emitted.some((e) => e.type === 'impact'));
});

test('الطلقة غير المخطئة تصيب وتصدر impact', () => {
  const { state, emitted, combat, setTime } = setup();
  combat.castSpell('fire', 100, 100, 200, 100, false);

  setTime(SPELLS.fire.travelMs + 1);
  combat.update(SPELLS.fire.travelMs + 1, false);
  assert.equal(state.projectiles.length, 0);
  assert.equal(combat.getDummy().hp, MAX_HP - SPELLS.fire.damage);
  assert.ok(emitted.some((e) => e.type === 'impact' && e.result === 'hit'));
});
