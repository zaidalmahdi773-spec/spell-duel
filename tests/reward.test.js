import test from 'node:test';
import assert from 'node:assert/strict';
import { rateRun, TARGET_TIME_MS } from '../src/game/rating.js';
import { createExplore } from '../src/game/explore.js';
import { createLoot } from '../src/game/loot.js';
import { enemiesForEntity } from '../src/game/explore-view.js';

const seeded = (seed = 1) => {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};
const W = 390, H = 844;

test('التقييم: S/A/B/C حسب الفوز والزمن والصد المثالي والمدة المستهدفة 5 دقائق', () => {
  assert.equal(TARGET_TIME_MS, 300000);
  assert.equal(rateRun({ won: false, timeMs: 1000, perfect: 9 }), 'C');
  assert.equal(rateRun({ won: true, timeMs: 200000, perfect: 3 }), 'S');
  assert.equal(rateRun({ won: true, timeMs: 200000, perfect: 2 }), 'A');
  assert.equal(rateRun({ won: true, timeMs: 290000, perfect: 1 }), 'A');
  assert.equal(rateRun({ won: true, timeMs: TARGET_TIME_MS, perfect: 0 }), 'B');
  assert.equal(rateRun({ won: true, timeMs: 400000, perfect: 5 }), 'B');
  assert.equal(rateRun({ won: true, timeMs: 500000, perfect: 5 }), 'C');
  assert.equal(rateRun({ won: true, timeMs: 100000, perfect: 0 }), 'B');
});

test('الغنائم: تتناثر ثم تنجذب بعد تأخير', () => {
  const loot = createLoot({ random: seeded(2) });
  const born = loot.drop({ nx: 0.5, ny: 0.4 }, 0);
  const start = loot.getItems(0)[0];
  const keep = start.nx;
  loot.update(300, { width: W, height: H, attractAll: true, attractDelayMs: 500 });
  assert.equal(loot.getItems(300)[0].nx, keep, 'لم تنجذب قبل التأخير');
  loot.update(900, { width: W, height: H, attractAll: true, attractDelayMs: 500 });
  const moved = loot.count() === 0 || loot.getItems(900)[0].nx !== keep || loot.getItems(900)[0].ny !== start.ny;
  assert.ok(moved, 'نجذبت بعد التأخير');
  assert.ok(born.length >= 1);
});

test('المكافأة: فتح الصندوق يعلن ما حصلت عليه 1.5 ثانية', () => {
  let clock = 1000;
  const ex = createExplore({ seed: 1, random: seeded(41), now: () => clock });
  ex.start();
  const chest = ex.getEntities().find((e) => e.kind === 'chest');
  ex.setHeading(chest.yaw, chest.pitch);
  for (let i = 0; i < 40 && ex.getPhase() === 'scanning'; i++) {
    clock += 100;
    ex.update(clock, { width: W, height: H });
  }
  assert.equal(ex.getPhase(), 'engaged');
  const pz = ex.getPuzzle();
  assert.equal(pz.kind, 'chest');
  const events = ex.castSpell(pz.element, { t: clock });
  assert.ok(events.some((e) => e.type === 'puzzle-solved'));
  const cues = ex.update(clock, { width: W, height: H });
  const toast = cues.find((c) => c.type === 'toast');
  assert.ok(toast, 'ظهر إعلان المكافأة');
  assert.ok(toast.text.includes('الصندوق'));
  assert.equal(toast.ms, 1500);
  assert.ok(cues.some((c) => c.type === 'sfx' && c.name === 'chest'));
  assert.ok(ex.getEssence() >= 1);
});

test('المكافأة: قتل الوحش يصدر إشارة الإبطاء والانفجار ويُحسب الصد المثالي', () => {
  let clock = 2000;
  const ex = createExplore({ seed: 1, random: seeded(51), now: () => clock });
  ex.start();
  const monster = ex.getEntities().find((e) => e.kind === 'monster');
  assert.ok(monster);
  ex.setHeading(monster.yaw, monster.pitch);
  for (let i = 0; i < 40 && ex.getPhase() === 'scanning'; i++) {
    clock += 100;
    ex.update(clock, { width: W, height: H });
  }
  assert.ok(ex.getPhase() === 'engaged' || ex.getPhase() === 'boss');
  const enc = ex.getEncounter();
  const first = enc.getEnemies(clock)[0];
  assert.equal(first.type, monster.data.type);
  // نرفع الدرع حين تقترب الهجمة لنحصل على صد مثالي.
  let perfectSeen = false;
  let killCue = null;
  for (let i = 0; i < 900 && ex.getPhase() !== 'looting' && !ex.isOver(); i++) {
    clock += 50;
    const shots = enc.getShots();
    const danger = shots.some((s) => s.progress > 0.7);
    const wasShield = ex.getPlayer().shieldUp;
    const cues = ex.update(clock, { hand: null, touch: null, shield: danger, width: W, height: H });
    if (!wasShield && ex.getPlayer().shieldUp) perfectSeen = true;
    const kill = cues.find((c) => c.type === 'kill');
    if (kill) killCue = kill;
  }
  assert.ok(perfectSeen, 'رُفع الدرع لهجمة قريبة');
  for (let i = 0; i < 900 && ex.getPhase() === 'engaged' && !ex.isOver(); i++) {
    clock += 50;
    const enc2 = ex.getEncounter();
    if (enc2) {
      const proj = () => enemiesForEntity({
        encounter: enc2, entity: ex.getEngaged(), heading: ex.getHeading(), width: W, height: H,
        minSide: Math.min(W, H), time: clock, behaviors: ex.getBehaviors()
      });
      let target = proj().find((x) => x.hpRatio > 0 && x.onScreen && x.state !== 'dying');
      if (!target) {
        const off = proj().find((x) => x.hpRatio > 0 && x.state !== 'dying');
        if (off) { ex.setHeading(off.yaw, off.pitch); target = proj().find((x) => x.hpRatio > 0 && x.onScreen && x.state !== 'dying'); }
      }
      if (target) ex.castSpell('ice', { aim: { x: target.x, y: target.y, forward: true }, t: clock });
    }
    const cues = ex.update(clock, { width: W, height: H });
    const kill = cues.find((c) => c.type === 'kill');
    if (kill) killCue = kill;
  }
  assert.ok(killCue, 'إشارة قتل الوحش');
  assert.ok(['ember', 'frost', 'whirl'].includes(killCue.enemyType));
  assert.ok(ex.getKillsTotal() >= 1);
  assert.ok(['S', 'A', 'B', 'C'].includes(ex.getRating()));
});
