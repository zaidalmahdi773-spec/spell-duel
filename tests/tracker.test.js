import test from 'node:test';
import assert from 'node:assert/strict';
import { processHand, resetTracker, abilityController } from '../src/input/tracker.js';

// يد صناعية بالبكسل: up = [سبابة, وسطى, بنصر, خنصر]
function hand(up, thumbClosed) {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  [5, 9, 13, 17].forEach((mcp, f) => {
    const x = (f - 1) * 20;
    const ys = up[f] ? [-100, -140, -170, -200] : [-100, -130, -110, -80];
    ys.forEach((y, j) => { pts[mcp + j] = { x, y }; });
  });
  pts[4] = thumbClosed ? { x: -30, y: -90 } : { x: -110, y: -90 };
  return pts;
}

function shift(pts, dy) {
  return pts.map((p) => ({ x: p.x, y: p.y + dy }));
}

const FIRE_OPEN = hand([1, 0, 0, 0], false);
const FIRE_CLOSED = hand([1, 0, 0, 0], true);
const types = (events) => events.map((e) => e.type + (e.spell ? ':' + e.spell : ''));

test('إشارة ومضت أقل من 140ms لا تفعّل قدرة، وبعد التثبيت تُفعَّل', () => {
  resetTracker();
  abilityController.reset();
  const r0 = processHand(FIRE_OPEN, 0);
  assert.equal(r0.gesture, 'none');
  assert.deepEqual(r0.events, []);
  const short = processHand(FIRE_CLOSED, 120);
  assert.equal(short.gesture, 'none');
  assert.deepEqual(short.events, []);
  const started = processHand(FIRE_OPEN, 150);
  assert.equal(started.gesture, 'fire');
  assert.deepEqual(started.events, []);
  assert.equal(abilityController.spell, null);
  const armed = processHand(FIRE_OPEN, 400);
  assert.deepEqual(types(armed.events), ['arm:fire']);
  assert.equal(abilityController.spell, 'fire');
});

test('اختفاء اليد يصفّر المثبّت والكاشف ولا يلغي القدرة', () => {
  resetTracker();
  abilityController.reset();
  processHand(FIRE_OPEN, 0);
  processHand(FIRE_OPEN, 150);
  assert.deepEqual(types(processHand(FIRE_OPEN, 400).events), ['arm:fire']);
  assert.equal(abilityController.spell, 'fire');

  const gone = processHand(null, 430);
  assert.equal(gone.gesture, 'none');
  assert.equal(gone.points, null);
  assert.deepEqual(gone.events, []);
  assert.equal(abilityController.spell, 'fire');

  // الظهور من جديد يحتاج تثبيتاً من الصفر، والقدرة تبقى مسلّحة
  assert.equal(processHand(FIRE_OPEN, 440).gesture, 'none');
  const stabilized = processHand(FIRE_OPEN, 600);
  assert.equal(stabilized.gesture, 'fire');
  assert.deepEqual(stabilized.events, []);
  assert.equal(abilityController.spell, 'fire');
});

test('الإطلاق بالرفع السريع بعد التفعيل والرفع البطيء لا يطلق', () => {
  resetTracker();
  abilityController.reset();
  processHand(FIRE_OPEN, 0);
  processHand(FIRE_OPEN, 150);
  assert.deepEqual(types(processHand(FIRE_OPEN, 400).events), ['arm:fire']);

  // رفع بطيء: 4px كل 33ms
  const slow = [];
  for (let i = 1; i <= 6; i++) {
    slow.push(...processHand(shift(FIRE_OPEN, -i * 4), 420 + i * 33).events);
  }
  assert.ok(!slow.some((e) => e.type === 'cast'));

  // فجوة بلا حركة حتى تنقضي مدة الحماية، ثم رفع سريع: 40px كل 33ms
  processHand(FIRE_OPEN, 750);
  const fast = [];
  for (let i = 1; i <= 4; i++) {
    fast.push(...processHand(shift(FIRE_OPEN, -i * 40), 750 + i * 33).events);
  }
  assert.deepEqual(types(fast.filter((e) => e.type === 'cast')), ['cast:fire']);
});
