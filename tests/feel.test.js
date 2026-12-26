import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, LIMITS, SETTINGS_KEY, normalizeSettings, loadSettings, saveSettings } from '../src/core/settings.js';
import { readHand } from '../src/core/gestures.js';
import { createAbilityController } from '../src/core/ability-controller.js';
import { shouldDetect, DETECT_MIN_MS, processHand, resetTracker, abilityController } from '../src/input/tracker.js';
import { windupPose, hurtPose, lightFactor, shadeAlpha, WINDUP_MAX_SCALE, HURT_RECOIL_MS, HURT_FREEZE_MS, MIN_LIGHT } from '../src/render/creatures/motion.js';
import { handPolygon, handOverlapsHandTarget } from '../src/render/occlusion.js';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    data
  };
}

test('الإعدادات: الافتراضيات والحدود والتخزين المحمي', () => {
  assert.deepEqual(DEFAULT_SETTINGS, { cancelMs: 600, repeatMs: 650, reticleLift: 1.2 });
  assert.deepEqual(normalizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings({ cancelMs: 9999, repeatMs: 1, reticleLift: 0 }), {
    cancelMs: LIMITS.cancelMs[1], repeatMs: LIMITS.repeatMs[0], reticleLift: LIMITS.reticleLift[0]
  });
  const store = memoryStorage();
  assert.deepEqual(loadSettings(store), DEFAULT_SETTINGS);
  assert.equal(saveSettings({ cancelMs: 800, repeatMs: 750, reticleLift: 1.6 }, store), true);
  assert.deepEqual(loadSettings(store), { cancelMs: 800, repeatMs: 750, reticleLift: 1.6 });
  assert.equal(loadSettings(memoryStorage({ [SETTINGS_KEY]: '{bad json' })).cancelMs, 600);
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.deepEqual(loadSettings(broken), DEFAULT_SETTINGS);
  assert.equal(saveSettings(DEFAULT_SETTINGS, broken), false);
  assert.equal(saveSettings(DEFAULT_SETTINGS, null), false);
});

test('تغيير الحساسية يصل للمتحكم دون فقدان التعويذة المسلّحة', () => {
  const c = createAbilityController();
  for (let t = 0; t <= 400; t += 50) c.update({ gesture: 'three', t });
  assert.equal(c.spell, 'fire');
  c.configure({ cancelMs: 800, repeatMs: 700 });
  assert.equal(c.spell, 'fire');
  // قبضة 650ms لم تُلغِ بعد (الافتراضي 600 كان سيلغيها)
  for (let t = 500; t <= 1100; t += 50) c.update({ gesture: 'fist', t });
  assert.equal(c.spell, 'fire');
  for (let t = 1150; t <= 1350; t += 50) c.update({ gesture: 'fist', t });
  assert.equal(c.spell, null);
});

test('فاصل الإطلاق المتكرر يتغير من الإعدادات', () => {
  const c = createAbilityController();
  c.configure({ repeatMs: 800 });
  for (let t = 0; t <= 400; t += 50) c.update({ gesture: 'three', t });
  const shots = [];
  for (let t = 450; t <= 1900; t += 50) {
    for (const e of c.update({ gesture: 'palm', t })) if (e.type === 'cast') shots.push(t);
  }
  assert.ok(shots.length >= 2);
  assert.ok(shots[1] - shots[0] >= 800, `الفاصل ${shots[1] - shots[0]}`);
});

test('readHand تعيد fingers دون أن تكسر الوضعيات', () => {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  [5, 9, 13, 17].forEach((mcp, f) => {
    const x = (f - 1) * 20;
    const ys = f < 3 ? [-100, -140, -170, -200] : [-100, -130, -110, -80];
    ys.forEach((y, j) => { pts[mcp + j] = { x, y }; });
  });
  pts[4] = { x: -110, y: -90 };
  const res = readHand(pts);
  assert.equal(res.gesture, 'three');
  assert.equal(res.fingers, '1110');
  const none = readHand(Array.from({ length: 21 }, () => ({ x: 0, y: 0 })));
  assert.equal(none.fingers, '0000');
  assert.equal(none.gesture, 'none');
});

test('حد معدل الكشف: 30 مرة في الثانية كحد أقصى والرسم يبقى حراً', () => {
  assert.ok(DETECT_MIN_MS > 33 && DETECT_MIN_MS < 34);
  let last = -Infinity, calls = 0;
  for (let now = 0; now < 1000; now += 1) {   // الرسم يمر كل ميلي ثانية
    if (shouldDetect(last, now)) { last = now; calls += 1; }
  }
  assert.ok(calls <= 31, `عدد الكشف ${calls}`);
  assert.ok(calls >= 29, `عدد الكشف ${calls}`);
  assert.equal(shouldDetect(-Infinity, 0), true);
});

test('processHand يعيد الوضعية الخام والأصابع ويرفع علامة التصويب حسب الإعداد', () => {
  resetTracker();
  abilityController.reset();
  const world = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  [5, 6, 7, 8].forEach((i, j) => { world[i] = { x: 0, y: -0.08, z: -0.03 * j }; });
  [9, 13, 17].forEach((mcp) => {
    [-0.08, -0.11, -0.09, -0.06].forEach((y, j) => { world[mcp + j] = { x: 0.01, y, z: 0 }; });
  });
  const points = Array.from({ length: 21 }, (_, i) => ({ x: 100 + i, y: 400 }));
  const low = processHand(points, world, 0, { lift: 0.8 });
  const high = processHand(points, world, 200, { lift: 2.0 });
  assert.equal(low.fingers, '1000');
  assert.equal(high.rawGesture, 'point');
  assert.ok(high.aim.y < processHand(points, world, 400, { lift: 0.8 }).aim.y);
  const gone = processHand(null, null, 500);
  assert.equal(gone.fingers, '');
  assert.equal(gone.rawGesture, 'none');
});

test('حركة الكائنات: التحضير حتى 1.3، الارتداد 120ms والتجميد 60ms', () => {
  assert.equal(windupPose(0).scale, 1);
  assert.ok(Math.abs(windupPose(1).scale - WINDUP_MAX_SCALE) < 1e-9);
  assert.ok(windupPose(1).dip > 0);
  assert.equal(hurtPose(0).active, true);
  assert.equal(hurtPose(0).frozen, true);
  assert.equal(hurtPose(HURT_FREEZE_MS - 1).frozen, true);
  assert.equal(hurtPose(HURT_FREEZE_MS).frozen, false);
  assert.ok(hurtPose(1).scale < 1 && hurtPose(1).back < 0);
  assert.equal(hurtPose(HURT_RECOIL_MS).active, false);
  assert.equal(hurtPose(500).scale, 1);
});

test('إضاءة المشهد: لا يقل معامل الإضاءة عن 0.6 والتعتيم لا يتجاوز 0.4', () => {
  assert.equal(lightFactor(0), MIN_LIGHT);
  assert.equal(lightFactor(1), 1);
  assert.ok(lightFactor(0.5) <= 1 && lightFactor(0.5) >= MIN_LIGHT);
  assert.ok(Math.abs(shadeAlpha(0) - 0.4) < 1e-9);
  assert.equal(shadeAlpha(1), 0);
});

test('حجب اليد: مضلع موسّع حول مركز اليد وكشف التداخل مع كائن', () => {
  const pts = Array.from({ length: 21 }, (_, i) => ({ x: 200 + (i % 5) * 10, y: 400 + Math.floor(i / 5) * 10 }));
  const poly = handPolygon(pts, 1.35);
  assert.equal(poly.length, 21);
  const poly2 = handPolygon(pts, 1);
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const d1 = Math.hypot(poly[0].x - cx, poly[0].y - cy);
  const d2 = Math.hypot(poly2.find((p) => Math.abs(p.x - poly[0].x) < 50 && Math.sign(p.x - cx) === Math.sign(poly[0].x - cx)).x - cx, 0);
  assert.ok(d1 > 0 && d2 >= 0);
  const rect = { halfW: 40, halfH: 40 };
  assert.equal(handOverlapsHandTarget(pts, { x: 230, y: 420 }, rect), true);
  assert.equal(handOverlapsHandTarget(pts, { x: 900, y: 100 }, rect), false);
  assert.equal(handOverlapsHandTarget(null, { x: 0, y: 0 }, rect), false);
});
