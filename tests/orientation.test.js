import test from 'node:test';
import assert from 'node:assert/strict';
import { quatFromDevice, headingOf, angleDelta, project } from '../src/core/orientation.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('الهاتف قائم: أمام، ثم يمين ويسار وأعلى', () => {
  const ahead = headingOf(quatFromDevice(0, 90, 0));
  near(ahead.yaw, 0); near(ahead.pitch, 0);
  near(headingOf(quatFromDevice(270, 90, 0)).yaw, 90);
  near(headingOf(quatFromDevice(90, 90, 0)).yaw, -90);
  near(headingOf(quatFromDevice(0, 120, 0)).pitch, 30);
});

test('الإسقاط: المركز، اليمين، الأعلى، الخلف', () => {
  const q = quatFromDevice(0, 90, 0);
  const c = project(q, 0, 0, 390, 844);
  near(c.x, 195); near(c.y, 422); assert.ok(c.onScreen);
  assert.ok(project(q, 10, 0, 390, 844).x > 195);
  assert.ok(project(q, 0, 10, 390, 844).y < 422);
  assert.equal(project(q, 180, 0, 390, 844).front, false);
  assert.equal(project(q, 60, 0, 390, 844).onScreen, false);
});

test('من يستدير نحو الشيء يراه في المنتصف', () => {
  const p = project(quatFromDevice(270, 90, 0), 90, 0, 390, 844);
  near(p.x, 195); near(p.y, 422);
});

test('الوضع الأفقي: محاور الشاشة تبقى صحيحة', () => {
  const q = quatFromDevice(90, 0, -90, 90);
  const h = headingOf(q);
  near(h.yaw, 0); near(h.pitch, 0);
  assert.ok(project(q, 0, 10, 844, 390).y < 195);
  assert.ok(project(q, 10, 0, 844, 390).x > 422);
});

test('أقصر فرق زاوي', () => {
  near(angleDelta(350, 10), 20);
  near(angleDelta(10, 350), -20);
  near(angleDelta(0, 180), 180);
});
