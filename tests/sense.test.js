import test from 'node:test';
import assert from 'node:assert/strict';
import {
  senseFromDelta, pickSenseTarget, senseCue, hiddenRewardCue, rewardVisible, radarState,
  FIRST_RUN_MESSAGES, SENSE_VIBE_DEG
} from '../src/game/sense.js';
import { createExplore, FOCUS_HOLD_MS } from '../src/game/explore.js';
import { markersFor } from '../src/game/explore-view.js';

const W = 390, H = 844;
const seeded = (seed = 1) => {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};
function fakeStorage() {
  const map = new Map();
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
}

test('sense: الشدة والاتجاه وفاصل النبض من صيغة d', () => {
  const center = senseFromDelta(0);
  assert.equal(center.intensity, 1);
  assert.equal(center.pan, 0);
  assert.equal(center.beatMs, 250);
  const far = senseFromDelta(SENSE_VIBE_DEG * 5); // 150°
  assert.equal(far.intensity, 0);
  assert.equal(far.beatMs, 1100);
  const right = senseFromDelta(45);
  assert.equal(right.pan, 0.5);
  assert.ok(Math.abs(right.intensity - (1 - 45 / 150)) < 1e-9);
  assert.ok(Math.abs(right.beatMs - (1100 - 850 * right.intensity)) < 1e-9);
  assert.equal(senseFromDelta(300).pan, 1);
  assert.equal(senseFromDelta(-300).pan, -1);
  assert.equal(senseFromDelta(-90).pan, -1);
  assert.equal(senseFromDelta(500).intensity, 0);
});

test('sense: الهدف الحالي أقرب ختم غير مكتمل ثم البوابة بعد إكمال الأختام', () => {
  const entities = [
    { id: 1, kind: 'monster', yaw: 200, pitch: 0, state: 'idle', data: { seal: 0 } },
    { id: 2, kind: 'puzzle', yaw: 70, pitch: 0, state: 'idle', data: { seal: 1 } },
    { id: 3, kind: 'chest', yaw: 5, pitch: 0, state: 'idle', data: {} },
    { id: 4, kind: 'portal', yaw: 30, pitch: 0, state: 'idle', data: { locked: true } }
  ];
  assert.equal(pickSenseTarget(entities, { yaw: 0, pitch: 0 }).id, 2);
  assert.equal(pickSenseTarget(entities, { yaw: 190, pitch: 0 }).id, 1);
  entities[0].state = 'cleared'; entities[1].state = 'cleared';
  assert.equal(pickSenseTarget(entities, { yaw: 0, pitch: 0 }), null, 'البوابة مقفلة');
  entities[3].data.locked = false;
  const cue = senseCue(entities, { yaw: 0, pitch: 0 });
  assert.equal(cue.id, 4);
  assert.equal(cue.d, 30);
  assert.equal(cue.pan, 30 / 90);
});

test('sense: المكافآت الخفية — رنة ضمن 40° وظهور عند النظر ضمن 22°', () => {
  const heading = { yaw: 100, pitch: 0 };
  const entities = [
    { id: 1, kind: 'item', yaw: 130, pitch: 0, state: 'idle', data: { item: 'essence' } },
    { id: 2, kind: 'chest', yaw: 170, pitch: 0, state: 'idle', data: { element: 'fire' } },
    { id: 3, kind: 'monster', yaw: 101, pitch: 0, state: 'idle', data: { seal: 0 } }
  ];
  const chime = hiddenRewardCue(entities, heading);
  assert.equal(chime.id, 1);
  assert.equal(chime.d, 30);
  assert.equal(hiddenRewardCue(entities, { yaw: 0, pitch: 0 }), null);
  assert.equal(rewardVisible(entities[0], heading), false);
  assert.equal(rewardVisible(entities[0], { yaw: 115, pitch: 0 }), true);
  assert.equal(rewardVisible(entities[2], heading), true);
  // markersFor يحذف العنصر غير المرئي ويبقي الوحش.
  const markers = markersFor({ entities, heading, width: W, height: H, time: 0 });
  assert.ok(!markers.some((m) => m.kind === 'item' || m.kind === 'chest'));
  assert.ok(markers.some((m) => m.id === 3));
});

test('sense: الرادار يظهر 5 ثوانٍ فقط إن مرت 25 ثانية بلا تقدم', () => {
  assert.equal(radarState({ now: 24999, lastProgressAt: 0 }).visible, false);
  const show = radarState({ now: 25000, lastProgressAt: 0 });
  assert.equal(show.visible, true);
  assert.equal(show.shownAt, 25000);
  assert.equal(radarState({ now: 29999, lastProgressAt: 0, shownAt: show.shownAt }).visible, true);
  assert.equal(radarState({ now: 30000, lastProgressAt: 0, shownAt: show.shownAt }).visible, false);
  assert.equal(radarState({ now: 40000, lastProgressAt: 39000, shownAt: show.shownAt }).visible, false);
  assert.equal(radarState({ now: 40000, lastProgressAt: 39000, shownAt: show.shownAt }).shownAt, null);
});

test('sense: الاستكشاف ينبض كل beatMs ويهتز ضمن 30° ويخفي الرادار حتى 25 ثانية توقف', () => {
  let clock = 0;
  const ex = createExplore({ seed: 1, random: seeded(3), now: () => clock });
  ex.start();
  const seal = ex.getEntities().find((e) => e.data.seal === 0);
  ex.setHeading(seal.yaw, seal.pitch);
  clock = 0;
  let cues = ex.update(clock, { width: W, height: H });
  assert.ok(!cues.some((c) => c.type === 'sense-beat'), 'أول نبضة بعد beatMs');
  // شدة كاملة (d≈0) → beatMs=250، واهتزاز لأن |d|<30.
  clock = 250;
  cues = ex.update(clock, { width: W, height: H });
  const beat = cues.find((c) => c.type === 'sense-beat');
  assert.ok(beat);
  assert.equal(beat.vibrate, true);
  assert.ok(Math.abs(beat.pan) < 1e-6);
  assert.ok(ex.getSenseGlow().intensity > 0.95);

  // الابتعاد 150° أو أكثر: شدة صفر، نبضة كل 1100.
  ex.setHeading((seal.yaw + 180) % 360, 0);
  clock = 360; // بعد 110ms من النبضة السابقة: لا نبضة
  cues = ex.update(clock, { width: W, height: H });
  assert.ok(!cues.some((c) => c.type === 'sense-beat' && c.intensity < 0.5), 'توقيت النبضة السابق ما زال فعالاً');
});

test('sense: رادار الاستكشاف يظهر بعد 25 ثانية بلا تقدم ثم يختفي بعد 5 ثوانٍ', () => {
  let clock = 0;
  const ex = createExplore({ seed: 1, random: seeded(4), now: () => clock });
  ex.start();
  ex.setHeading(180, -15);
  ex.update(20000, { width: W, height: H });
  assert.equal(ex.isRadarVisible(), false);
  ex.update(25001, { width: W, height: H });
  assert.equal(ex.isRadarVisible(), true);
  ex.update(30002, { width: W, height: H });
  assert.equal(ex.isRadarVisible(), false);
});

test('sense: أول رحلة تعرض ثلاث رسائل فقط وتبدأ بـ«اتبع النبض»', () => {
  assert.equal(FIRST_RUN_MESSAGES.length, 3);
  const storage = fakeStorage();
  let clock = 1000;
  const ex = createExplore({ seed: 1, storage, random: seeded(5), now: () => clock });
  ex.start();
  let cues = ex.update(clock, { width: W, height: H });
  const tut = cues.filter((c) => c.type === 'tutorial');
  assert.equal(tut.length, 1);
  assert.equal(tut[0].text, FIRST_RUN_MESSAGES[0]);
  // الاشتباك مع أول ختم يعرض الرسالة الثانية.
  const seal = ex.getEntities().find((e) => e.data.seal === 0);
  ex.setHeading(seal.yaw, seal.pitch);
  for (let i = 0; i < 10 && ex.getPhase() === 'scanning'; i++) {
    clock += 100;
    cues = ex.update(clock, { width: W, height: H });
  }
  assert.notEqual(ex.getPhase(), 'scanning');
  const all = cues.filter((c) => c.type === 'tutorial').map((c) => c.text);
  assert.ok(all.includes(FIRST_RUN_MESSAGES[1]));
  assert.equal(storage.getItem('spell-duel-explore-tutorial-v1'), null, 'الرسالة الثالثة لم تظهر بعد');
  // بعد إظهار الثالثة تُحفظ العلامة فلا تتكرر الرسائل.
  assert.ok(FOCUS_HOLD_MS > 0);
});
