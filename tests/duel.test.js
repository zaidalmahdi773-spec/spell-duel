import test from 'node:test';
import assert from 'node:assert/strict';
import { SPELLS } from '../src/game/spells.js';
import { MAX_HP, BLOCK_DAMAGE_FACTOR, PERFECT_WINDOW_MS } from '../src/game/rules.js';
import { createDuel, CAST_TIMEOUT_MS } from '../src/game/duel.js';
import { makeCast, makeImpact } from '../src/net/protocol.js';
import { makeRoomCode, ROOM_ALPHABET } from '../src/net/transport.js';

// نقل وهمي في الذاكرة: طرفان متصلان مباشرة، مع محاكاة الانقطاع.
function createPair() {
  const mk = () => {
    const t = {
      peer: null,
      closed: false,
      msgFns: [],
      statusFns: [],
      send(msg) {
        if (t.closed || !t.peer || t.peer.closed) return;
        for (const fn of t.peer.msgFns) fn(msg);
      },
      onMessage(fn) { t.msgFns.push(fn); },
      onStatus(fn) { t.statusFns.push(fn); },
      deliver(msg) { for (const fn of t.msgFns) fn(msg); },
      setStatus(st) { for (const fn of t.statusFns) fn(st); },
      close() { t.setStatus({ state: 'disconnected', text: 'انقطع الاتصال' }); }
    };
    return t;
  };
  const a = mk();
  const b = mk();
  a.peer = b;
  b.peer = a;
  return { a, b };
}

function setup() {
  const { a, b } = createPair();
  let clock = 0;
  const now = () => clock;
  const eventsA = [];
  const eventsB = [];
  const A = createDuel({ transport: a, now, onEvent: (e) => eventsA.push(e) });
  const B = createDuel({ transport: b, now, onEvent: (e) => eventsB.push(e) });
  a.setStatus({ state: 'connected', text: 'متصل' });
  b.setStatus({ state: 'connected', text: 'متصل' });
  return {
    a, b, A, B, eventsA, eventsB,
    setClock: (v) => { clock = v; }
  };
}

test('رمز الغرفة 5 أحرف بلا 0 O 1 I', () => {
  for (let i = 0; i < 50; i++) {
    const code = makeRoomCode();
    assert.equal(code.length, 5);
    assert.ok([...code].every((ch) => ROOM_ALPHABET.includes(ch)));
    assert.ok(!/[0O1I]/.test(code));
  }
});

test('مبارزة كاملة: إصابة تنقص صحة الطرفين', () => {
  const { A, B, eventsA, eventsB, setClock } = setup();
  const start = 1000;
  setClock(start);
  assert.equal(A.cast('fire', start), true);
  assert.equal(A.getProjectiles()[0].direction, 'out');

  const travel = SPELLS.fire.travelMs;
  setClock(start + travel);
  B.tick(start + travel, false);

  assert.equal(B.getMe().hp, MAX_HP - SPELLS.fire.damage);
  assert.equal(A.getEnemyHp(), MAX_HP - SPELLS.fire.damage);
  assert.ok(eventsA.some((e) => e.type === 'impact' && e.direction === 'out' && e.result === 'hit'));
  assert.ok(eventsB.some((e) => e.type === 'impact' && e.direction === 'in' && e.result === 'hit'));
  assert.equal(A.getProjectiles().length, 0);
});

test('صد عادي: الضرر المخفف والنتيجة blocked', () => {
  const { A, B, eventsA, setClock } = setup();
  const start = 1000;
  setClock(start);
  A.cast('fire', start);
  const travel = SPELLS.fire.travelMs;
  const impactAt = start + travel;
  setClock(impactAt - PERFECT_WINDOW_MS - 1);
  B.tick(impactAt - PERFECT_WINDOW_MS - 1, true);
  setClock(impactAt);
  B.tick(impactAt, true);

  const expected = Math.ceil(SPELLS.fire.damage * BLOCK_DAMAGE_FACTOR);
  assert.equal(B.getMe().hp, MAX_HP - expected);
  assert.equal(A.getEnemyHp(), MAX_HP - expected);
  const ev = eventsA.find((e) => e.type === 'impact' && e.direction === 'out');
  assert.equal(ev.result, 'blocked');
  assert.equal(ev.damage, expected);
});

test('رسالة معطوبة تُتجاهل', () => {
  const { b, B, setClock } = setup();
  b.deliver({ v: 1, type: 'cast', id: 3, spell: 'nuke' });
  b.deliver({ v: 1, type: 'impact', castId: 1, result: 'hit', damage: 500, hp: 0 });
  b.deliver({ v: 99, type: 'cast', id: 4, spell: 'fire' });
  b.deliver(null);
  assert.equal(B.getProjectiles().length, 0);
  setClock(99999);
  B.tick(99999, false);
  assert.equal(B.getMe().hp, MAX_HP);
});

test('id مكرر يُتجاهل ولا يضر مرتين', () => {
  const { b, B, setClock } = setup();
  setClock(2000);
  b.deliver(makeCast(7, 'fire'));
  b.deliver(makeCast(7, 'fire'));
  const ins = B.getProjectiles().filter((p) => p.direction === 'in');
  assert.equal(ins.length, 1);
  const at = 2000 + SPELLS.fire.travelMs;
  setClock(at);
  B.tick(at, false);
  assert.equal(B.getMe().hp, MAX_HP - SPELLS.fire.damage);
});

test('انقطاع أثناء طيران طلقة يلغيها ولا يعلّق اللعبة', () => {
  const { a, A, eventsA, setClock } = setup();
  const start = 3000;
  setClock(start);
  A.cast('fire', start);
  assert.equal(A.getProjectiles().length, 1);
  a.setStatus({ state: 'disconnected', text: 'انقطع الاتصال' });
  assert.equal(A.getProjectiles().length, 0);
  assert.ok(eventsA.some((e) => e.type === 'cancel'));
  assert.ok(eventsA.some((e) => e.type === 'disconnect'));
  assert.equal(A.getEnemyHp(), MAX_HP);
  assert.equal(A.cast('fire', start + 600), false);
  setClock(start + SPELLS.fire.travelMs);
  A.tick(start + SPELLS.fire.travelMs, false);
});

test('انقطاع المدافع أثناء طيران طلقة قادمة يمسحها', () => {
  const { b, B, eventsB, setClock } = setup();
  setClock(5000);
  b.deliver(makeCast(11, 'fire'));
  assert.equal(B.getProjectiles().length, 1);
  b.setStatus({ state: 'disconnected', text: 'انقطع الاتصال' });
  assert.equal(B.getProjectiles().length, 0);
  assert.ok(eventsB.some((e) => e.type === 'disconnect'));
  setClock(5000 + SPELLS.fire.travelMs);
  B.tick(5000 + SPELLS.fire.travelMs, false);
  assert.equal(B.getMe().hp, MAX_HP);
});

test('مهلة 5 ثوانٍ: طلقة بلا impact تُلغى', () => {
  const { a, b, A, eventsA, setClock } = setup();
  // نقطع وصول الرسائل إلى B فقط: A يرسل ولا يصل رد
  b.closed = true;
  setClock(1000);
  A.cast('fire', 1000);
  setClock(1000 + CAST_TIMEOUT_MS + 1);
  A.tick(1000 + CAST_TIMEOUT_MS + 1, false);
  assert.equal(A.getProjectiles().length, 0);
  assert.ok(eventsA.some((e) => e.type === 'cancel'));
  a.closed = false;
});

test('impact متأخر لطلقة ملغاة يُتجاهل', () => {
  const { b, A, setClock } = setup();
  setClock(1000);
  A.cast('fire', 1000);
  setClock(1000 + CAST_TIMEOUT_MS + 1);
  A.tick(1000 + CAST_TIMEOUT_MS + 1, false);
  b.deliver(makeImpact(1, 'hit', SPELLS.fire.damage, MAX_HP - SPELLS.fire.damage));
  assert.equal(A.getEnemyHp(), MAX_HP);
});

test('نهاية الجولة ثم إعادة عند موافقة الطرفين', () => {
  const { A, B, eventsA, setClock } = setup();
  B.getMe().hp = 5;
  setClock(1000);
  A.cast('fire', 1000);
  const at = 1000 + SPELLS.fire.travelMs;
  setClock(at);
  B.tick(at, false);
  assert.equal(B.isOver(), true);
  assert.equal(A.isOver(), true);
  assert.ok(eventsA.some((e) => e.type === 'gameover' && e.won === true));

  // طرف واحد يطلب: لا تبدأ الجولة
  A.requestRematch();
  assert.equal(A.isOver(), true);
  // الطرف الثاني يوافق: تبدأ جولة جديدة بصحة كاملة
  B.requestRematch();
  assert.equal(A.isOver(), false);
  assert.equal(B.isOver(), false);
  assert.equal(A.getMe().hp, MAX_HP);
  assert.equal(A.getEnemyHp(), MAX_HP);
  assert.equal(B.getMe().hp, MAX_HP);
});

test('صد مثالي عند 250ms: ضرر صفر', () => {
  const { A, B, eventsA, setClock } = setup();
  const start = 1000;
  setClock(start);
  A.cast('fire', start);
  const at = start + SPELLS.fire.travelMs;
  setClock(at - PERFECT_WINDOW_MS);
  B.tick(at - PERFECT_WINDOW_MS, true);
  setClock(at);
  B.tick(at, true);
  assert.equal(B.getMe().hp, MAX_HP);
  const ev = eventsA.find((e) => e.type === 'impact' && e.direction === 'out');
  assert.equal(ev.result, 'perfect');
  assert.equal(ev.damage, 0);
});
