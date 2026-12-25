import test from 'node:test';
import assert from 'node:assert/strict';
import { createEncounter, pickTarget } from '../src/game/encounter.js';
import { ENEMIES, WAVES, X_MIN, X_MAX, Y_MIN, Y_MAX, MIN_GAP } from '../src/game/enemies.js';
import { createDuelist, setShield } from '../src/game/rules.js';
import { SPELLS } from '../src/game/spells.js';

function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const WEAK = { ember: 'ice', frost: 'lightning', whirl: 'fire' };

// يقتل كل كائنات الموجة الحالية بضربات الضعف (الزعيم يُترك للمستدعي).
function killWave(enc, t, player) {
  for (const e of enc.getEnemies()) {
    if (e.boss || e.hp <= 0) continue;
    let hp = e.hp;
    while (hp > 0) {
      const ev = enc.hitEnemy(e.id, WEAK[e.type], t);
      hp = ev[0].hp;
    }
  }
  return enc.update(t, player);
}
// يتقدم عبر الموجات 1..3 ويبدأ موجة الزعيم في الوقت المعاد.
function reachBoss() {
  const enc = createEncounter({ random: seeded(7) });
  const player = createDuelist();
  let t = 0;
  enc.start(t);
  for (let w = 0; w < WAVES.length - 1; w++) {
    killWave(enc, t, player);
    t += 2000;
    enc.update(t, player);
  }
  return { enc, player, t };
}

test('بيانات الكائنات والموجات تطابق الجدول', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(ENEMIES).map(([k, d]) => [k, [d.hp, d.attack, d.intervalMs, d.windupMs, d.weak, d.resist]])),
    {
      ember: [40, 'fire', 3500, 900, 'ice', 'fire'],
      frost: [60, 'ice', 4500, 1100, 'lightning', 'ice'],
      whirl: [50, 'lightning', 4000, 700, 'fire', 'lightning'],
      marid: [220, 'fire', 3200, 1000, null, null]
    }
  );
  assert.deepEqual(WAVES, [['ember'], ['ember', 'frost'], ['whirl', 'frost'], ['marid']]);
});

test('تقدم الموجات: spawn 800 ثم idle، وبين الموجات 2000ms واستعادة 25 صحة', () => {
  const enc = createEncounter({ random: seeded(3) });
  const player = createDuelist();
  player.hp = 50;
  const started = enc.start(0);
  assert.equal(started[0].type, 'wave-start');
  assert.deepEqual(enc.getWave(), { current: 1, total: 4 });
  let e = enc.getEnemies()[0];
  assert.equal(e.id, (enc.getEnemies()[0] || {}).id);
  assert.equal(e.state, 'spawn');
  assert.ok(e.nx >= X_MIN && e.nx <= X_MAX && e.ny >= Y_MIN && e.ny <= Y_MAX);
  enc.update(799, player);
  assert.equal(enc.getEnemies()[0].state, 'spawn');
  enc.update(800, player);
  assert.equal(enc.getEnemies()[0].state, 'idle');

  killWave(enc, 900, player);
  assert.equal(player.hp, 75);
  assert.equal(enc.getWave().current, 1);
  assert.equal(enc.getEnemies()[0].state, 'dying');
  enc.update(2899, player);
  assert.equal(enc.getWave().current, 1);
  assert.equal(enc.getEnemies().length, 0);
  enc.update(2900, player);
  assert.equal(enc.getWave().current, 2);
  assert.equal(enc.getEnemies().length, 2);
  assert.deepEqual(enc.getEnemies().map((x) => x.type), ['ember', 'frost']);
});

test('الكائنان يتحركان ببطء داخل الحدود ودون تراكب', () => {
  const enc = createEncounter({ random: seeded(11) });
  const player = createDuelist();
  enc.start(0);
  let t = 0;
  for (let i = 0; i < 400; i++) {
    t += 50;
    enc.update(t, player);
    if (i === 100) killWave(enc, t, player);
  }
  const list = enc.getEnemies();
  for (const e of list) {
    assert.ok(e.nx >= X_MIN - 1e-9 && e.nx <= X_MAX + 1e-9, 'x out of bounds');
    assert.ok(e.ny >= Y_MIN - 1e-9 && e.ny <= Y_MAX + 1e-9, 'y out of bounds');
  }
  assert.ok(list.length >= 2);
  const [a, b] = list;
  assert.ok(Math.hypot(a.nx - b.nx, a.ny - b.ny) > MIN_GAP * 0.8);
});

test('الضعف ×1.5 والمقاومة ×0.5 والعادي ×1', () => {
  const one = (spell) => {
    const enc = createEncounter({ random: seeded(5) });
    enc.start(0);
    return enc.hitEnemy(enc.getEnemies()[0].id, spell, 10)[0];
  };
  const weak = one('ice');
  assert.equal(weak.effect, 'weak');
  assert.equal(weak.damage, Math.round(SPELLS.ice.damage * 1.5));
  const resist = one('fire');
  assert.equal(resist.effect, 'resist');
  assert.equal(resist.damage, Math.round(SPELLS.fire.damage * 0.5));
  const normal = one('lightning');
  assert.equal(normal.effect, 'normal');
  assert.equal(normal.damage, SPELLS.lightning.damage);
  // موت الكائن يصدر enemy-death
  const enc = createEncounter({ random: seeded(5) });
  enc.start(0);
  const id = enc.getEnemies()[0].id;
  const events = [];
  while (enc.getEnemies()[0].hp > 0) events.push(...enc.hitEnemy(id, 'ice', 10));
  assert.ok(events.some((e) => e.type === 'enemy-death' && e.id === id));
  assert.equal(enc.getEnemies()[0].state, 'dying');
});

test('الزعيم: عنصره يتبدل كل 8 ثوانٍ ويأخذ ضعف ومقاومة الكائن صاحب العنصر', () => {
  const { enc, t } = reachBoss();
  const id = enc.getEnemies()[0].id;
  assert.equal(enc.getBoss().element, 'fire');
  // fire → ضعف ice ومقاومة fire (مثل ember)
  assert.equal(enc.hitEnemy(id, 'ice', t)[0].effect, 'weak');
  assert.equal(enc.hitEnemy(id, 'fire', t)[0].effect, 'resist');
  // ice → ضعف lightning ومقاومة ice (مثل frost)
  assert.equal(enc.getBoss(t + 8001).element, 'ice');
  assert.equal(enc.hitEnemy(id, 'lightning', t + 8001)[0].effect, 'weak');
  assert.equal(enc.hitEnemy(id, 'ice', t + 8001)[0].effect, 'resist');
  // lightning → ضعف fire ومقاومة lightning (مثل whirl)
  assert.equal(enc.getBoss(t + 16001).element, 'lightning');
  assert.equal(enc.hitEnemy(id, 'fire', t + 16001)[0].effect, 'weak');
  assert.equal(enc.hitEnemy(id, 'lightning', t + 16001)[0].effect, 'resist');
});

test('الزعيم تحت النصف: الفاصل 2400 وكل ثالث هجمة arcane بتحذير 1800', () => {
  const { enc, player, t } = reachBoss();
  const id = enc.getEnemies()[0].id;
  // أنزل صحته تحت 110 دون قتله
  let guard = 0;
  while (enc.getBoss().hpRatio >= 0.5 && guard++ < 20) enc.hitEnemy(id, 'ice', t);
  assert.ok(enc.getBoss().hpRatio < 0.5);
  enc.update(t + 800, player);
  const attacks = [];
  let time = t + 800, windupStart = -1, lastState = 'idle';
  for (let i = 0; i < 2000 && attacks.length < 4; i++) {
    time += 50;
    const evs = enc.update(time, player);
    const st = enc.getEnemies()[0].state;
    if (st === 'windup' && lastState !== 'windup') windupStart = time;
    lastState = st;
    for (const ev of evs) {
      if (ev.type === 'enemy-attack') attacks.push({ at: time, spell: ev.spell, windup: time - windupStart });
    }
  }
  assert.equal(attacks.length, 4);
  assert.equal(attacks[0].spell, 'fire');
  assert.equal(attacks[0].windup, 1000);
  assert.equal(attacks[1].spell, 'fire');
  assert.equal(attacks[2].spell, 'arcane');
  assert.equal(attacks[2].windup, 1800);
  assert.equal(attacks[3].spell, 'ice');
  assert.ok(attacks[1].at - attacks[0].at <= 2600 && attacks[1].at - attacks[0].at >= 2300);
});

test('الصد المثالي يشل الزعيم 2000ms ويضاعف الضرر عليه', () => {
  const { enc, player, t } = reachBoss();
  const id = enc.getEnemies()[0].id;
  enc.update(t + 800, player);
  let time = t + 800;
  for (let i = 0; i < 400 && enc.getShots().length === 0; i++) { time += 50; enc.update(time, player); }
  assert.ok(enc.getShots().length > 0, 'boss did not attack');
  const shot = enc.getShots()[0];
  const arrival = time + (1 - shot.progress) * SPELLS[shot.spell].travelMs;
  setShield(player, true, arrival - 100);
  const evs = enc.update(arrival + 1, player);
  assert.ok(evs.some((e) => e.type === 'incoming-impact' && e.result === 'perfect'));
  assert.ok(evs.some((e) => e.type === 'boss-stun'));
  const hurt = enc.getEnemies()[0];
  assert.equal(hurt.state, 'hurt');
  // ضرر مضاعف: lightning عادي 20 → 40
  assert.equal(enc.hitEnemy(id, 'lightning', arrival + 2)[0].damage, 40);
  // لا هجمات أثناء الشلل
  let attacksDuringStun = 0;
  for (let i = 0; i < 38; i++) {
    const evs2 = enc.update(arrival + 3 + i * 50, player);
    attacksDuringStun += evs2.filter((e) => e.type === 'enemy-attack').length;
  }
  assert.equal(attacksDuringStun, 0);
});

test('الفوز بعد موت الزعيم والخسارة عند نفاد صحة اللاعب', () => {
  const { enc, player, t } = reachBoss();
  let time = t + 1000;
  enc.update(time, player);
  const id = enc.getEnemies()[0].id;
  let won = false;
  while (!won && time < t + 600000) {
    time += 500;
    enc.hitEnemy(id, 'ice', time);
    won = enc.update(time, player).some((e) => e.type === 'won');
  }
  assert.ok(won);
  assert.equal(enc.isOver(), true);
  assert.equal(enc.isWon(), true);
  assert.equal(enc.getWave(), null);

  const enc2 = createEncounter({ random: seeded(2) });
  const p2 = createDuelist();
  p2.hp = 5;
  enc2.start(0);
  let lost = false, tt = 0;
  for (let i = 0; i < 20000 && !lost; i++) {
    tt += 100;
    lost = enc2.update(tt, p2).some((e) => e.type === 'lost');
  }
  assert.ok(lost);
  assert.equal(enc2.isOver(), true);
  assert.equal(enc2.isWon(), false);
});

test('التصويب: أقرب كائن زاوياً ضمن 25° أو الأقرب أفقياً مع forward وإلا لا هدف', () => {
  const enemies = [
    { id: 1, x: 100, y: 100, hpRatio: 1, state: 'idle' },
    { id: 2, x: 300, y: 140, hpRatio: 1, state: 'idle' },
    { id: 3, x: 500, y: 100, hpRatio: 0, state: 'dying' }
  ];
  const origin = { x: 200, y: 600 };
  // اتجاه إلى الكائن 2 مباشرة
  const to2 = pickTarget(enemies, { x: origin.x, y: origin.y, dx: 100 / Math.hypot(100, -460), dy: -460 / Math.hypot(100, -460) });
  assert.equal(to2.id, 2);
  // اتجاه بعيد عن الاثنين أكثر من 25°
  assert.equal(pickTarget(enemies, { x: origin.x, y: origin.y, dx: 1, dy: 0 }), null);
  // forward: الأقرب أفقياً لموضع الإصبع
  assert.equal(pickTarget(enemies, { x: 110, y: 620, forward: true }).id, 1);
  // الكائن الميت لا يُستهدف
  assert.equal(pickTarget([enemies[2]], { x: 0, y: 0, dx: 1, dy: 0 }), null);
});
