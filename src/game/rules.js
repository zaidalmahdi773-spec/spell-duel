// قواعد المبارزة: دوال نقية، الوقت بالمللي ثانية. بلا DOM وبلا Date.now.
import { SPELLS } from './spells.js';

export const MAX_HP = 100;
export const MAX_MANA = 100;
export const MAX_SHIELD = 100;
export const MANA_REGEN_PER_SEC = 12;
export const CAST_COOLDOWN_MS = 500;
export const SHIELD_DRAIN_PER_SEC = 30;
export const SHIELD_REGEN_PER_SEC = 20;
export const SHIELD_RAISE_MIN = 30;
export const PERFECT_WINDOW_MS = 250;
export const BLOCK_DAMAGE_FACTOR = 0.2;
export const ICE_SLOW_MS = 3000;
export const ICE_SLOW_FACTOR = 0.5;

export function createDuelist() {
  return {
    hp: MAX_HP,
    mana: MAX_MANA,
    shieldEnergy: MAX_SHIELD,
    shieldUp: false,
    shieldRaisedAt: 0,
    lastCastAt: -Infinity,
    iceSlowUntil: -Infinity,
    lastTick: null
  };
}

// تقدّم الزمن: طاقة الدرع وجوع الطاقة السحرية (مع تباطؤ الجليد).
function advance(d, t) {
  const prev = d.lastTick;
  if (prev === null || t < prev) {
    d.lastTick = t;
    return;
  }
  const dtMs = t - prev;
  d.lastTick = t;
  if (dtMs <= 0) return;

  if (d.shieldUp) {
    const drain = SHIELD_DRAIN_PER_SEC * (d.shieldDrainMul || 1);
    d.shieldEnergy = Math.max(0, d.shieldEnergy - drain * dtMs / 1000);
    if (d.shieldEnergy <= 0) d.shieldUp = false;
  } else {
    d.shieldEnergy = Math.min(MAX_SHIELD, d.shieldEnergy + SHIELD_REGEN_PER_SEC * dtMs / 1000);
  }

  const slowUntil = d.iceSlowUntil;
  let slowMs = 0;
  if (slowUntil > prev) slowMs = Math.max(0, Math.min(t, slowUntil) - prev);
  const normalMs = dtMs - slowMs;
  const regen = MANA_REGEN_PER_SEC * (d.manaRegenMul || 1) * ((normalMs + slowMs * ICE_SLOW_FACTOR) / 1000);
  d.mana = Math.min(MAX_MANA, d.mana + regen);
}

export function tick(d, t) {
  advance(d, t);
  return d;
}

export function tryCast(d, spell, t) {
  const sp = SPELLS[spell];
  if (!sp || sp.cost <= 0 || sp.travelMs <= 0) return false;
  if (d.hp <= 0) return false;
  if (t - d.lastCastAt < CAST_COOLDOWN_MS) return false;
  if (d.mana < sp.cost) return false;
  d.mana -= sp.cost;
  d.lastCastAt = t;
  return true;
}

export function setShield(d, up, t) {
  if (!up) {
    d.shieldUp = false;
    return;
  }
  if (d.shieldUp) return;
  if (d.shieldEnergy < SHIELD_RAISE_MIN) return;
  d.shieldUp = true;
  d.shieldRaisedAt = t;
}

export function resolveImpact(d, spell, t) {
  const sp = SPELLS[spell] || SPELLS.fire;
  let result = 'hit';
  let damage = sp.damage;
  if (d.shieldUp) {
    if (t - d.shieldRaisedAt <= PERFECT_WINDOW_MS) {
      result = 'perfect';
      damage = 0;
    } else {
      result = 'blocked';
      damage = Math.ceil(sp.damage * BLOCK_DAMAGE_FACTOR);
    }
  }
  d.hp = Math.max(0, d.hp - damage);
  if (result === 'hit' && spell === 'ice') d.iceSlowUntil = t + ICE_SLOW_MS;
  return { result, damage, hp: d.hp };
}
