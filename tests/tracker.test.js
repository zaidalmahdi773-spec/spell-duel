import test from 'node:test';
import assert from 'node:assert/strict';
import { processHand, resetTracker, abilityController } from '../src/input/tracker.js';

// يد صناعية بالبكسل: up = [سبابة, وسطى, بنصر, خنصر]
function hand(up) {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  [5, 9, 13, 17].forEach((mcp, f) => {
    const x = (f - 1) * 20;
    const ys = up[f] ? [-100, -140, -170, -200] : [-100, -130, -110, -80];
    ys.forEach((y, j) => { pts[mcp + j] = { x, y }; });
  });
  pts[4] = { x: -110, y: -90 };
  return pts;
}

// three (سبابة ووسطى وبنصر) تفعّل النار، وpoint تطلق
const THREE = hand([1, 1, 1, 0]);
const POINT = hand([1, 0, 0, 0]);
const types = (events) => events.map((e) => e.type + (e.spell ? ':' + e.spell : ''));

test('إشارة ومضت أقل من 140ms لا تفعّل قدرة، وبعد التثبيت تُفعَّل', () => {
  resetTracker();
  abilityController.reset();
  const r0 = processHand(THREE, null, 0);
  assert.equal(r0.gesture, 'none');
  assert.deepEqual(r0.events, []);
  const short = processHand(POINT, null, 120);
  assert.equal(short.gesture, 'none');
  assert.deepEqual(short.events, []);
  // تعود three من جديد: تحتاج 140ms تثبيتاً ثم 250ms تفعيلاً
  assert.equal(processHand(THREE, null, 300).gesture, 'none');
  const started = processHand(THREE, null, 450);
  assert.equal(started.gesture, 'three');
  assert.deepEqual(started.events, []);
  assert.equal(abilityController.spell, null);
  const armed = processHand(THREE, null, 700);
  assert.deepEqual(types(armed.events), ['arm:fire']);
  assert.equal(abilityController.spell, 'fire');
});

test('اختفاء اليد يصفّر المثبّت والتنعيم ولا يلغي القدرة', () => {
  resetTracker();
  abilityController.reset();
  processHand(THREE, null, 0);
  processHand(THREE, null, 150);
  assert.deepEqual(types(processHand(THREE, null, 400).events), ['arm:fire']);
  assert.equal(abilityController.spell, 'fire');

  const gone = processHand(null, null, 430);
  assert.equal(gone.gesture, 'none');
  assert.equal(gone.points, null);
  assert.equal(gone.aim, null);
  assert.deepEqual(gone.events, []);
  assert.equal(abilityController.spell, 'fire');

  // الظهور من جديد يحتاج تثبيتاً من الصفر، والقدرة تبقى مسلّحة
  assert.equal(processHand(THREE, null, 440).gesture, 'none');
  const stabilized = processHand(THREE, null, 600);
  assert.equal(stabilized.gesture, 'three');
  assert.deepEqual(stabilized.events, []);
  assert.equal(abilityController.spell, 'fire');
});

test('الإشارة بالسبابة تطلق النار وaim يحمل موضع السبابة واتجاهها', () => {
  resetTracker();
  abilityController.reset();
  processHand(THREE, null, 0);
  processHand(THREE, null, 150);
  processHand(THREE, null, 400);

  processHand(POINT, null, 650);
  const pointing = processHand(POINT, null, 800);
  assert.equal(pointing.gesture, 'point');
  const shot = processHand(POINT, null, 900);
  assert.deepEqual(types(shot.events), ['cast:fire']);
  assert.equal(shot.aim.x, POINT[8].x);
  assert.equal(shot.aim.y, POINT[8].y);
  assert.equal(shot.aim.forward, false);
  assert.ok(Math.abs(Math.hypot(shot.aim.dx, shot.aim.dy) - 1) < 1e-9);
});

test('النقاط ثلاثية الأبعاد تُقرأ للسبابة نحو العمق', () => {
  resetTracker();
  abilityController.reset();
  const world = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  [5, 6, 7, 8].forEach((i, j) => { world[i] = { x: 0, y: -0.08, z: -0.03 * j }; });
  [9, 13, 17].forEach((mcp) => {
    [-0.08, -0.11, -0.09, -0.06].forEach((y, j) => { world[mcp + j] = { x: 0.01, y, z: 0 }; });
  });
  assert.equal(processHand(POINT, world, 0).gesture, 'none');
  assert.equal(processHand(POINT, world, 200).gesture, 'point');
});

test('قبضة عند حافة الصورة لا تلغي القدرة', () => {
  resetTracker();
  abilityController.reset();
  abilityController.select('ice', 0);
  const FIST = hand([0, 0, 0, 0]);
  for (let t = 100; t <= 1500; t += 50) processHand(FIST, null, t, { clipped: true });
  assert.equal(abilityController.spell, 'ice');
  for (let t = 1600; t <= 2600; t += 50) processHand(FIST, null, t);
  assert.equal(abilityController.spell, null);
});
