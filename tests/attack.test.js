import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProjectiles } from '../src/game/explore-views.js';
import { MIN_ATTACK_WARNING_MS } from '../src/game/entrance.js';
import { createExplore } from '../src/game/explore.js';

const seeded = (seed = 1) => {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};
const W = 390, H = 844;
const shot = (enemyId, progress = 0) => ({ id: 1, enemyId, spell: 'fire', nx: 0.5, ny: 0.3, progress });

test('الهجوم مقروء: المقذوف يبدأ من موضع الوحش على الشاشة', () => {
  const enc = { getShots: () => [shot(1)] };
  const origins = { 1: { id: 1, x: 300, y: 420, onScreen: true, yaw: 0, pitch: 0 } };
  const list = buildProjectiles([], enc, W, H, origins, 0);
  assert.equal(list.length, 1);
  assert.equal(list[0].x, 300);
  assert.equal(list[0].y, 420);
});

test('الهجوم مقروء: وحش خارج الشاشة يطلق من الحافة من جهته', () => {
  const enc = { getShots: () => [shot(1)] };
  const right = buildProjectiles([], enc, W, H, { 1: { x: 0, y: 0, onScreen: false, yaw: 60, pitch: 0 } }, 0);
  assert.ok(right[0].x > W, 'من اليمين');
  const left = buildProjectiles([], enc, W, H, { 1: { x: 0, y: 0, onScreen: false, yaw: 300, pitch: 0 } }, 0);
  assert.ok(left[0].x < 0, 'من اليسار');
  // عند اكتمال المسار يصل إلى مركز الدرع.
  const done = buildProjectiles([], { getShots: () => [shot(1, 1)] }, W, H, { 1: { x: 0, y: 0, onScreen: false, yaw: 60, pitch: 0 } }, 0);
  assert.ok(Math.abs(done[0].x - W * 0.5) < 1e-6);
  assert.ok(Math.abs(done[0].y - H * 0.54) < 1e-6);
});

test('الهجوم مقروء: تحذير حافة حمراء وصوت موجه قبل الإطلاق بثانية على الأقل', () => {
  let clock = 5000;
  const ex = createExplore({ seed: 1, random: seeded(31), now: () => clock });
  ex.start();
  const target = ex.getEntities().find((e) => e.kind === 'monster');
  assert.ok(target, 'البذرة فيها وحش');
  ex.setHeading(target.yaw, target.pitch);
  for (let i = 0; i < 40 && ex.getPhase() === 'scanning'; i++) {
    clock += 100;
    ex.update(clock, { width: W, height: H });
  }
  assert.ok(ex.getPhase() === 'engaged' || ex.getPhase() === 'boss');
  // نستدير بعيداً عن الوحش فيصبح خارج الشاشة.
  ex.setHeading((target.yaw + 100) % 360, 0);
  let warnAt = null, warnCue = null, alertSeen = null;
  let firstShotAt = null;
  const start = clock;
  for (let i = 0; i < 400 && firstShotAt === null; i++) {
    clock += 50;
    const cues = ex.update(clock, { width: W, height: H });
    const warn = cues.find((c) => c.type === 'sfx' && c.name === 'warn');
    if (warn && warnAt === null) { warnAt = clock; warnCue = warn; }
    if (warnAt !== null && alertSeen === null) {
      const alerts = ex.getAlerts(clock);
      alertSeen = alerts.find((a) => a.kind === 'attack') || null;
    }
    if (ex.getEncounter() && ex.getEncounter().getShots().length > 0) firstShotAt = clock;
    if (ex.isOver()) break;
  }
  assert.ok(warnCue, 'صدر تحذير صوتي');
  assert.ok(Math.abs(warnCue.pan) > 0.2, 'الصوت موجه نحو جهة الوحش');
  assert.ok(alertSeen, 'ظهرت حافة حمراء من جهة الوحش');
  assert.ok(firstShotAt !== null, 'أطلق الوحش');
  assert.ok(firstShotAt - warnAt >= MIN_ATTACK_WARNING_MS, `الفارق ${firstShotAt - warnAt}ms`);
  assert.ok(warnAt >= start);
});
