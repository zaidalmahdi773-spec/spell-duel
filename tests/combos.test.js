import test from 'node:test';
import assert from 'node:assert/strict';
import { createEncounter } from '../src/game/encounter.js';
import {
  createCombo, hitModifiers, chainTargets, ICE_FREEZE_MS, SHATTER_FACTOR, COMBO_MANA
} from '../src/game/combos.js';
import { createDuelist } from '../src/game/rules.js';
import { SPELLS } from '../src/game/spells.js';
import { WAVES } from '../src/game/enemies.js';

function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const WEAK = { ember: 'ice', frost: 'lightning', whirl: 'fire' };

// ينشئ لقاء في موجة محددة (0..3) بوقت بدايتها 0.
function atWave(index, seed = 9) {
  const enc = createEncounter({ random: seeded(seed) });
  const player = createDuelist();
  let t = 0;
  enc.start(t);
  for (let w = 0; w < index; w++) {
    for (const e of enc.getEnemies()) {
      if (e.boss) continue;
      let hp = e.hp;
      while (hp > 0) hp = enc.hitEnemy(e.id, WEAK[e.type], t)[0].hp;
    }
    enc.update(t, player);
    t += 2000;
    enc.update(t, player);
  }
  return { enc, player, t };
}

test('إصابة الضعف أثناء windup تقطع الهجوم', () => {
  const { enc, player } = atWave(0);
  enc.update(800, player);
  // أول هجوم: التحذير 900ms
  let t = 800, inWindup = false;
  for (let i = 0; i < 200 && !inWindup; i++) {
    t += 50;
    enc.update(t, player);
    inWindup = enc.getEnemies()[0].state === 'windup';
  }
  assert.ok(inWindup, 'ember did not start windup');
  const id = enc.getEnemies()[0].id;
  const evs = enc.hitEnemy(id, 'ice', t);
  assert.ok(evs.some((e) => e.type === 'windup-cut'));
  assert.equal(enc.getEnemies()[0].state, 'hurt');
  // لا هجوم خلال بقية نافذة التحذير القديمة ولا بعده مباشرة
  let fired = 0;
  for (let i = 0; i < 30; i++) {
    t += 50;
    fired += enc.update(t, player).filter((e) => e.type === 'enemy-attack').length;
  }
  assert.equal(fired, 0);
});

test('الجليد يجمّد 2.5s: لا حركة ولا هجوم ثم يستأنف', () => {
  const { enc, player } = atWave(0);
  enc.update(800, player);
  let t = 800;
  for (let i = 0; i < 200 && enc.getEnemies()[0].state !== 'windup'; i++) { t += 50; enc.update(t, player); }
  assert.equal(enc.getEnemies()[0].state, 'windup');
  const id = enc.getEnemies()[0].id;
  enc.hitEnemy(id, 'ice', t);
  const before = { ...enc.getEnemies()[0] };
  let fired = 0;
  const frozenUntil = t + ICE_FREEZE_MS;
  for (let i = 0; i < 49; i++) {
    t += 50;
    fired += enc.update(t, player).filter((e) => e.type === 'enemy-attack').length;
  }
  assert.equal(fired, 0);
  assert.equal(enc.getEnemies()[0].nx, before.nx);
  // بعد انتهاء التجمد يكمل التحذير ويطلق
  for (let i = 0; i < 40 && !fired; i++) {
    t += 50;
    fired += enc.update(t, player).filter((e) => e.type === 'enemy-attack').length;
  }
  assert.ok(fired > 0);
  assert.ok(t > frozenUntil);
});

test('النار على كائن مجمّد تحطّم ×2.5 وتنهي التجمد', () => {
  const { enc, player, t } = atWave(3);
  enc.update(t + 800, player);
  const id = enc.getEnemies()[0].id;
  enc.hitEnemy(id, 'ice', t + 800);                 // يجمّد (وضعف جليد: 23)
  const fire = enc.hitEnemy(id, 'fire', t + 900)[0]; // مقاومة نار × تحطيم
  assert.equal(fire.shatter, true);
  assert.equal(fire.frozen, true);
  assert.equal(fire.damage, Math.round(SPELLS.fire.damage * 0.5 * SHATTER_FACTOR));
  const after = enc.hitEnemy(id, 'fire', t + 1000)[0];
  assert.equal(after.shatter, false);
  assert.equal(after.damage, Math.round(SPELLS.fire.damage * 0.5));
  const mod = hitModifiers({ spell: 'fire', frozen: true, t: 0 });
  assert.equal(mod.mul, SHATTER_FACTOR);
  assert.equal(hitModifiers({ spell: 'ice', mods: { freezeExtraMs: 1500 }, t: 100 }).freezeMs, ICE_FREEZE_MS + 1500);
});

test('البرق يقفز لكائن ثانٍ بنصف الضرر فقط', () => {
  const { enc, player, t } = atWave(1);
  enc.update(t + 800, player);
  const [a, b] = enc.getEnemies();
  const evs = enc.hitEnemy(a.id, 'lightning', t + 800);
  const primary = evs.find((e) => e.type === 'enemy-hit' && !e.chained);
  const chained = evs.find((e) => e.type === 'enemy-hit' && e.chained);
  assert.equal(primary.damage, SPELLS.lightning.damage);
  assert.ok(chained);
  assert.equal(chained.id, b.id);
  assert.equal(chained.damage, Math.round(primary.damage * 0.5));
  assert.equal(enc.getEnemies().find((e) => e.id === b.id).hp, b.hp - chained.damage);
  // بلا زيادة: هدف واحد؛ مع chainExtra: هدفان
  const three = [{ id: 1, hp: 10 }, { id: 2, hp: 10 }, { id: 3, hp: 10 }];
  assert.equal(chainTargets(three, 1, 1).length, 1);
  assert.equal(chainTargets(three, 1, 2).length, 2);
});

test('ثلاث إصابات متتالية تعيد 10 طاقة والخطأ يصفّر السلسلة', () => {
  const combo = createCombo();
  assert.equal(combo.hit(), 0);
  assert.equal(combo.hit(), 0);
  assert.equal(combo.hit(), COMBO_MANA);
  assert.equal(combo.miss(), undefined);
  assert.equal(combo.count, 0);

  const { enc, player, t } = atWave(3);
  enc.update(t + 800, player);
  enc.miss();
  const id = enc.getEnemies()[0].id;
  const events = [];
  events.push(...enc.hitEnemy(id, 'lightning', t + 800));
  events.push(...enc.hitEnemy(id, 'lightning', t + 900));
  assert.ok(!events.some((e) => e.type === 'combo'));
  events.push(...enc.hitEnemy(id, 'lightning', t + 1000));
  const comboEv = events.find((e) => e.type === 'combo');
  assert.equal(comboEv.mana, COMBO_MANA);
  assert.equal(enc.getCombo(), 3);
  enc.miss();
  assert.equal(enc.getCombo(), 0);
  const afterMiss = enc.hitEnemy(id, 'lightning', t + 1100);
  assert.ok(!afterMiss.some((e) => e.type === 'combo'));
  assert.equal(enc.getCombo(), 1);
});

test('الموجات الأربع تبقى كما هي', () => {
  assert.equal(WAVES.length, 4);
});
