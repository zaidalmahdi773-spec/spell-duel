import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, SEALS_NEEDED, MIN_SITE_GAP, MIN_ITEM_GAP, PITCH_MIN, PITCH_MAX, majorSites, sealsCleared } from '../src/game/world.js';
import { headingQuat, projectHeading, markersFor, enemiesForEntity, facingEnemies } from '../src/game/explore-view.js';
import { edgeArrowAngle } from '../src/ui/radar.js';
import { createExplore, FOCUS_HOLD_MS } from '../src/game/explore.js';
import { slerpQuat } from '../src/input/orientation-sensor.js';
import { loadSave, recordRun, defaultSave } from '../src/game/save.js';
import { angleDelta } from '../src/core/orientation.js';

const W = 390, H = 844;
const WEAK = { ember: 'ice', frost: 'lightning', whirl: 'fire' };
const BOSS_WEAK = { fire: 'ice', ice: 'lightning', lightning: 'fire' };
const seeded = (seed = 1) => {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};
function fakeStorage() {
  const map = new Map();
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
}

test('العالم: البذرة نفسها تعطي العالم نفسه، والأنواع والعدد كما في المتطلبات', () => {
  for (const seed of [1, 2, 7, 99, 2024]) {
    const a = createWorld(seed), b = createWorld(seed);
    assert.deepEqual(a, b);
    const ents = a.entities;
    assert.equal(ents.filter((e) => e.data.seal !== undefined).length, SEALS_NEEDED);
    assert.equal(ents.filter((e) => e.kind === 'chest').length, 2);
    assert.equal(ents.filter((e) => e.kind === 'portal').length, 1);
    const items = ents.filter((e) => e.kind === 'item');
    assert.ok(items.length >= 4 && items.length <= 6, `عدد العناصر ${items.length}`);
    assert.equal(ents.filter((e) => e.kind === 'monster' || e.kind === 'puzzle').length, SEALS_NEEDED);
    for (const e of ents) {
      assert.ok(e.pitch >= PITCH_MIN && e.pitch <= PITCH_MAX);
      assert.ok(e.yaw >= 0 && e.yaw < 360);
    }
    // أول ختم على بعد 60–90° من بداية اللاعب (لا اشتباك فوري عند فتح الوضع).
    const first = ents.find((e) => e.data.seal === 0);
    const off = Math.abs(angleDelta(0, first.yaw));
    assert.ok(off >= 60 && off <= 90, `أول ختم على بعد ${off}°`);
  }
});

test('خطأ 1: الوحش خلف اللاعب front:false فلا يُرسم ولا شريط صحة ولا حجب يد', () => {
  const makeEnc = () => ({ getEnemies: () => [{ id: 1, type: 'ember', nx: 0.5, ny: 0.3, sizeRatio: 0.078, state: 'idle', progress: 0, element: 'fire', hpRatio: 1 }] });
  const behind = enemiesForEntity({ encounter: makeEnc(), entity: { yaw: 180, pitch: 0 }, heading: { yaw: 0, pitch: 0 }, width: W, height: H, minSide: W, time: 0 });
  assert.equal(behind.length, 1);
  assert.equal(behind[0].front, false);
  assert.equal(behind[0].onScreen, false);
  assert.equal(facingEnemies(behind).length, 0);
  const front = enemiesForEntity({ encounter: makeEnc(), entity: { yaw: 0, pitch: 0 }, heading: { yaw: 0, pitch: 0 }, width: W, height: H, minSide: W, time: 0 });
  assert.equal(front[0].front, true);
  assert.equal(facingEnemies(front).length, 1);
});

test('خطأ 2: زاوية سهم الحافة صحيحة رأسياً (atan2(-cos, sin))', () => {
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  assert.ok(near(edgeArrowAngle(0), -Math.PI / 2), 'هدف أعلى → سهم لأعلى');
  assert.ok(near(edgeArrowAngle(90), 0), 'هدف يمين → سهم لليمين');
  assert.ok(near(Math.abs(edgeArrowAngle(-90)), Math.PI), 'هدف يسار → سهم لليسار');
  assert.ok(near(edgeArrowAngle(180), Math.PI / 2), 'هدف أسفل → سهم لأسفل');
});

test('خطأ 3: الوحش يبقى داخل الشاشة أثناء القتال عند طرفي حركته', () => {
  for (const nx of [0.15, 0.5, 0.85]) {
    for (const ny of [0.22, 0.45]) {
      const enc = { getEnemies: () => [{ id: 1, type: 'ember', nx, ny, sizeRatio: 0.078, state: 'idle', progress: 0, element: 'fire', hpRatio: 1 }] };
      const [e] = enemiesForEntity({ encounter: enc, entity: { yaw: 0, pitch: 0 }, heading: { yaw: 0, pitch: 0 }, width: W, height: H, minSide: W, time: 0 });
      assert.ok(e.front && e.onScreen, `nx=${nx} ny=${ny}`);
      assert.ok(e.x > 30 && e.x < W - 30, `x=${e.x} عند nx=${nx}`);
      assert.ok(e.y > 30 && e.y < H - 30, `y=${e.y} عند ny=${ny}`);
    }
  }
});

test('العالم: فصل المواقع الرئيسية ≥50° والعناصر ≥20° والصندوق له عنصر', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const world = createWorld(seed);
    const sites = majorSites(world);
    assert.equal(sites.length, 6);
    for (let i = 0; i < sites.length; i++) {
      for (let j = i + 1; j < sites.length; j++) {
        const d = Math.min(Math.abs(angleDelta(sites[i].yaw, sites[j].yaw)), 360 - Math.abs(angleDelta(sites[i].yaw, sites[j].yaw)));
        assert.ok(d >= MIN_SITE_GAP - 8, `البذرة ${seed}: الفصل ${d}`);
      }
    }
    const items = world.entities.filter((e) => e.kind === 'item');
    for (const it of items) {
      for (const e of world.entities) {
        if (e.id === it.id) continue;
        const dy = Math.abs(angleDelta(e.yaw, it.yaw));
        const dp = Math.abs(e.pitch - it.pitch);
        assert.ok(Math.hypot(dy, dp) >= MIN_ITEM_GAP / 2, `العنصر ${it.id} قريب من ${e.id}`);
        assert.ok(dy >= MIN_ITEM_GAP - 0.01 || Math.hypot(dy, dp) >= MIN_ITEM_GAP, 'فصل العناصر');
      }
    }
    for (const c of world.entities.filter((e) => e.kind === 'chest')) {
      assert.ok(['fire', 'ice', 'lightning'].includes(c.data.element));
    }
  }
});

test('الاتجاه: headingQuat وprojectHeading يضعان الهدف أمام الشاشة، وslerp ينعّم', () => {
  const center = projectHeading({ yaw: 0, pitch: 0 }, 0, 0, W, H);
  assert.ok(center.front && center.onScreen);
  assert.ok(Math.abs(center.x - W / 2) < 1);
  assert.ok(Math.abs(center.y - H / 2) < 1);
  // هدف على يمين النظر يظهر يمين الشاشة، وفوقه يظهر أعلى.
  const right = projectHeading({ yaw: 0, pitch: 0 }, 15, 0, W, H);
  assert.ok(right.front && right.x > W / 2);
  const up = projectHeading({ yaw: 0, pitch: 0 }, 0, 12, W, H);
  assert.ok(up.front && up.y < H / 2);
  // خلف الكاميرا ليس أمامها.
  assert.equal(projectHeading({ yaw: 0, pitch: 0 }, 180, 0, W, H).front, false);

  const q0 = headingQuat(0, 0), q1 = headingQuat(40, 10);
  const mid = slerpQuat(q0, q1, 0.5);
  const len = Math.hypot(mid.x, mid.y, mid.z, mid.w);
  assert.ok(Math.abs(len - 1) < 1e-6);
  const near = slerpQuat(q0, q1, 0.1), far = slerpQuat(q0, q1, 0.9);
  assert.ok(Math.abs(near.y) < Math.abs(far.y));

  const markers = markersFor({
    entities: [{ id: 1, kind: 'chest', yaw: 0, pitch: 0, state: 'idle', data: {} }],
    heading: { yaw: 0, pitch: 0 }, width: W, height: H, time: 0
  });
  assert.equal(markers.length, 1);
  assert.ok(markers[0].x > 0 && markers[0].x < W);
});

test('حالات الاستكشاف: مسح ← اشتباك ← غنائم ← مسح، وحفظ النتيجة', () => {
  const storage = fakeStorage();
  let clock = 1000;
  const ex = createExplore({ seed: 3, storage, random: seeded(77), now: () => clock });
  ex.start();
  assert.equal(ex.getPhase(), 'scanning');
  assert.equal(ex.getEssence(), 0);

  const world = ex.getWorld();
  const first = world.entities.find((e) => e.data.seal === 0);
  ex.setHeading(first.yaw, first.pitch);
  ex.update(clock, { width: W, height: H });
  assert.equal(ex.getPhase(), 'scanning');
  clock += FOCUS_HOLD_MS + 50;
  ex.update(clock, { width: W, height: H });
  assert.ok(ex.getPhase() === 'engaged' || ex.getPhase() === 'puzzle' || ex.getPhase() === 'engaged');
  assert.equal(first.state, 'engaged');

  // الانتقال إلى scanning مرة أخرى بعد إتمام الكائن (اشتباك أو لغز).
  if (first.kind === 'puzzle' || first.kind === 'chest') {
    const pz = ex.getPuzzle();
    let guard = 0;
    while (!pz.solved && guard++ < 10) {
      if (pz.kind === 'braziers') {
        const next = pz.braziers.filter((b) => !b.lit).sort((a, b) => a.dots - b.dots)[0];
        ex.castSpell(next.element, { t: clock });
      } else if (pz.kind === 'runes') ex.castSpell(pz.sequence[pz.index], { t: clock });
      else ex.castSpell(pz.element, { t: clock });
      ex.update(clock, { width: W, height: H });
    }
    assert.ok(pz.solved);
    assert.equal(ex.getPhase(), 'looting');
    for (let i = 0; i < 200 && ex.getPhase() === 'looting'; i++) {
      clock += 100;
      ex.update(clock, { width: W, height: H });
    }
    assert.ok(ex.getPhase() === 'relic' || ex.getPhase() === 'scanning');
    if (ex.getPhase() === 'relic') {
      assert.equal(ex.getRelicChoices().length, 3);
      assert.ok(ex.pickRelic(ex.getRelicChoices()[0].id, clock));
      assert.equal(ex.getPhase(), 'scanning');
    }
    assert.equal(first.state, 'cleared');
    assert.equal(ex.getSeals(), 1);
    assert.ok(ex.getEssence() >= 1);
  }
});

test('رحلة كاملة للفوز بالاكتشاف بلا DOM: ثلاثة أختام ← البوابة ← المارد ← الحفظ', () => {
  const storage = fakeStorage();
  let clock = 5000;
  const ex = createExplore({ seed: 5, storage, random: seeded(1234), now: () => clock });
  ex.start();

  function scanAndEngage() {
    const entities = ex.getEntities();
    const target = entities.find((e) => e.state === 'idle' && e.kind !== 'item' && !(e.kind === 'portal' && e.data.locked));
    if (!target) return false;
    ex.setHeading(target.yaw, target.pitch);
    for (let i = 0; i < 40 && ex.getPhase() === 'scanning'; i++) {
      ex.update(clock, { width: W, height: H });
      if (ex.getPhase() === 'scanning') clock += 60;
    }
    assert.notEqual(ex.getPhase(), 'scanning', 'بدأ الاشتباك');
    return true;
  }

  let steps = 0;
  while (!ex.isOver() && steps++ < 600) {
    const phase = ex.getPhase();
    if (phase === 'scanning') {
      if (!scanAndEngage()) break;
      continue;
    }
    if (phase === 'relic') {
      const choices = ex.getRelicChoices();
      assert.ok(choices.length > 0);
      assert.ok(ex.pickRelic(choices[0].id, clock));
      continue;
    }
    if (phase === 'looting') {
      clock += 120;
      ex.update(clock, { width: W, height: H });
      continue;
    }
    if (phase === 'engaged' && ex.getEngaged() && (ex.getEngaged().kind === 'puzzle' || ex.getEngaged().kind === 'chest')) {
      const pz = ex.getPuzzle();
      if (!pz.solved) {
        if (pz.kind === 'braziers') {
          const next = pz.braziers.filter((b) => !b.lit).sort((a, b) => a.dots - b.dots)[0];
          ex.castSpell(next.element, { t: clock });
        } else if (pz.kind === 'runes') ex.castSpell(pz.sequence[pz.index], { t: clock });
        else ex.castSpell(pz.element, { t: clock });
      }
      clock += 50;
      ex.update(clock, { width: W, height: H });
      continue;
    }
    if (phase === 'engaged' || phase === 'boss') {
      const enc = ex.getEncounter();
      const shots = enc ? enc.getShots() : [];
      const shield = shots.some((s) => s.progress > 0.85);
      const entity = ex.getEngaged();
      const enemies = enemiesForEntity({
        encounter: enc, entity, heading: ex.getHeading(), width: W, height: H, minSide: Math.min(W, H), time: clock
      }).filter((e) => e.onScreen && e.hpRatio > 0 && e.state !== 'dying');
      if (enemies.length > 0) {
        const e = enemies[0];
        const spell = phase === 'boss' ? BOSS_WEAK[enc.getBoss().element] : WEAK[e.type];
        ex.castSpell(spell, { aim: { x: e.x, y: e.y, forward: true }, t: clock });
      }
      clock += 60;
      ex.update(clock, { hand: null, touch: null, shield, width: W, height: H });
      continue;
    }
    break;
  }

  assert.ok(ex.isOver(), `انتهت الرحلة في المرحلة ${ex.getPhase()}`);
  assert.equal(ex.isWon(), true);
  assert.equal(ex.getSeals(), SEALS_NEEDED);
  assert.equal(ex.getKills().marid, 1);
  assert.ok(ex.getEssence() >= 3);
  assert.equal(sealsCleared(ex.getWorld()), SEALS_NEEDED);
  const saved = loadSave(storage);
  assert.equal(saved.seals, 3);
  assert.equal(saved.kills.marid, 1);
  assert.ok(saved.bestTimeMs > 0);
  assert.ok(saved.essence >= 3);
});

test('الحفظ: recordRun يجمع الأختام والجوهر والقتلى وأفضل زمن', () => {
  assert.equal(defaultSave().seals, 0);
  const s1 = recordRun(defaultSave(), { essence: 4, seals: 2, kills: { ember: 1 }, timeMs: 9000, won: true });
  assert.deepEqual(s1, { essence: 4, seals: 2, bestTimeMs: 9000, kills: { ember: 1, frost: 0, whirl: 0, marid: 0 } });
  const s2 = recordRun(s1, { essence: 1, seals: 1, kills: { ember: 2 }, timeMs: 12000, won: true });
  assert.equal(s2.bestTimeMs, 9000);
  const s3 = recordRun(s2, { seals: 3, timeMs: 4000, won: true });
  assert.equal(s3.bestTimeMs, 4000);
  assert.equal(s3.seals, 6);
  assert.equal(s3.kills.ember, 3);
});

test('خسارة الصحة تنهي الرحلة بالخسارة', () => {
  const ex = createExplore({ seed: 2, random: seeded(9), now: () => 0 });
  ex.start();
  const player = ex.getPlayer();
  player.hp = 1;
  // اشتباك مع أول ختم وحشي إن وجد، وإلا أول كائن.
  const target = ex.getEntities().find((e) => e.kind === 'monster') || ex.getEntities().find((e) => e.kind === 'puzzle' || e.kind === 'chest');
  ex.setHeading(target.yaw, target.pitch);
  let t = 0;
  for (let i = 0; i < 40 && ex.getPhase() === 'scanning'; i++) { ex.update(t, { width: W, height: H }); t += 60; }
  assert.notEqual(ex.getPhase(), 'scanning');
  if (ex.getPhase() === 'engaged' && target.kind === 'monster') {
    for (let i = 0; i < 900 && !ex.isOver(); i++) {
      t += 100;
      ex.update(t, { hand: null, touch: null, shield: false, width: W, height: H });
    }
    assert.ok(ex.isOver());
    assert.equal(ex.isWon(), false);
    assert.equal(ex.getPhase(), 'done');
  }
});
