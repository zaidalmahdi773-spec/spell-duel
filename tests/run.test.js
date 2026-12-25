import test from 'node:test';
import assert from 'node:assert/strict';
import { createHunt } from '../src/game/hunt.js';
import { SPELLS } from '../src/game/spells.js';
import { createExpedition } from '../src/game/expedition.js';
import { buildFrame, buildHudView } from '../src/game/viewmodel.js';
import { createState } from '../src/game/state.js';
import { createCombat } from '../src/game/combat.js';
import { createDuelSession } from '../src/game/session.js';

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
function setup(seed = 2024) {
  let clock = 1000;
  const storage = fakeStorage();
  const events = [];
  const hunt = createHunt({
    emit: (e) => events.push(e), flash() {}, shake() {}, toast() {}, playSFX() {}, vibrate() {},
    now: () => clock, getSize: () => ({ width: W, height: H }), storage, random: seeded(seed + 7)
  });
  return { hunt, storage, events, getClock: () => clock, setClock: (v) => { clock = v; } };
}

// مدخلات آلية: تطلق عنصر الضعف على الكائن، تصدّ الهجمات بالدرع، تحل الألغاز وتختار أثراً.
function autoStep(hunt, clock) {
  const phase = hunt.getPhase();
  if (phase === 'combat') {
    const projectiles = hunt.getProjectiles(W, H);
    const shieldUp = projectiles.some((p) => p.direction === 'in' && p.progress > 0.85);
    const enemies = hunt.getEnemies(W, H).filter((e) => e.hpRatio > 0 && e.state !== 'dying');
    if (enemies.length > 0) {
      const e = enemies[0];
      const spell = e.type === 'marid' ? BOSS_WEAK[e.element] : WEAK[e.type];
      const arenaCost = SPELLS[spell].cost;
      if (hunt.getPlayer().mana >= arenaCost) hunt.castSpell(spell, { x: e.x, y: e.y, forward: true });
    }
    hunt.update(clock, shieldUp, {});
    return;
  }
  if (phase === 'puzzle') {
    const p = hunt.getProps(W, H)[0];
    if (p.kind === 'chest') hunt.castSpell(p.element, null);
    else if (p.kind === 'runes') hunt.castSpell(p.sequence[p.index], null);
    else {
      const next = p.braziers.filter((b) => !b.lit).sort((a, b) => a.dots - b.dots)[0];
      hunt.castSpell(next.element, { x: next.x, y: next.y, forward: true });
    }
    hunt.update(clock, false, {});
    return;
  }
  if (phase === 'relic') {
    const choices = hunt.getRelicChoices();
    assert.ok(choices && choices.length > 0, 'relic phase without choices');
    hunt.pickRelic(choices[0].id, clock);
    hunt.update(clock, false, {});
    return;
  }
  hunt.update(clock, false, {});
}

test('رحلة كاملة آلية ببذرة ثابتة حتى الفوز (كل الغرف والألغاز والآثار والغنائم)', () => {
  const { hunt, storage, events, getClock, setClock } = setup(2024);
  hunt.start({ seed: 77 });
  const phases = new Set();
  const visitedKinds = [];
  let lastRoom = -1;
  let steps = 0;
  while (!hunt.isOver() && steps < 20000) {
    setClock(getClock() + 50);
    const clock = getClock();
    phases.add(hunt.getPhase());
    const room = hunt.getRoom();
    if (room && room.current !== lastRoom) { lastRoom = room.current; visitedKinds.push(room.kind); }
    autoStep(hunt, clock);
    steps++;
  }
  assert.equal(hunt.isOver(), true, 'run did not finish');
  assert.equal(hunt.isWon(), true, 'auto player lost');
  assert.deepEqual(visitedKinds, ['combat', 'combat', 'puzzle', 'combat', 'puzzle', 'combat', 'boss']);
  assert.ok(phases.has('combat') && phases.has('puzzle') && phases.has('relic') && phases.has('collect'));
  assert.ok(hunt.getEssence() > 0, 'no essence collected');
  const kills = hunt.getKills();
  assert.ok(kills.ember >= 1 && kills.frost >= 1 && kills.whirl >= 1, 'missing regular kills');
  assert.equal(kills.marid, 1);
  assert.equal(hunt.getOwnedRelics().length, 6);
  assert.equal(new Set(hunt.getOwnedRelics()).size, 6);
  assert.ok(hunt.getElapsedMs() > 0);
  // الحفظ: الجوهر المتراكم وأفضل زمن وقتلات كل كائن
  const save = hunt.getSave();
  assert.ok(save.essence >= hunt.getEssence());
  assert.ok(save.bestTimeMs > 0);
  assert.deepEqual(save.kills, kills);
  assert.ok(storage.map.size > 0);
  // أحداث العارض صدرت
  assert.ok(events.some((e) => e.type === 'cast'));
  assert.ok(events.some((e) => e.type === 'gameover' && e.won === true));
  assert.ok(events.some((e) => e.type === 'impact'));
});

test('غرف التجربة المباشرة ?room=chest|runes|braziers|boss تعمل منفردة', () => {
  for (const room of ['chest', 'runes', 'braziers', 'boss']) {
    const { hunt, getClock, setClock } = setup(11);
    hunt.start({ room });
    assert.equal(hunt.getRoom().kind, room === 'boss' ? 'boss' : 'puzzle');
    assert.equal(hunt.getRoom().total, 1);
    if (room === 'boss') {
      assert.equal(hunt.getEnemies(W, H)[0].type, 'marid');
      assert.equal(hunt.getBoss().name, 'المارد');
    } else {
      const props = hunt.getProps(W, H);
      assert.equal(props[0].kind, room);
    }
    let steps = 0;
    while (!hunt.isOver() && steps < 6000) {
      setClock(getClock() + 50);
      const clock = getClock();
      if (hunt.getPhase() === 'combat') {
        const e = hunt.getEnemies(W, H).find((x) => x.hpRatio > 0 && x.state !== 'dying');
        if (e) {
          const spell = BOSS_WEAK[e.element];
          if (hunt.getPlayer().mana >= SPELLS[spell].cost) hunt.castSpell(spell, { x: e.x, y: e.y, forward: true });
        }
        hunt.update(clock, true, {});
      } else autoStep(hunt, clock);
      steps++;
    }
    assert.equal(hunt.isOver(), true, `trial room ${room} did not finish`);
    assert.equal(hunt.isWon(), true, `trial room ${room} lost`);
  }
});

test('عقود frame و view للمطاردة: بكسل، أعداء، غنائم، غرف، زعيم، آثار', () => {
  const { hunt, getClock, setClock } = setup(3);
  hunt.start({ seed: 5 });
  setClock(getClock() + 100);
  hunt.update(getClock(), false, {});
  const frame = buildFrame({
    tSec: 1, width: W, height: H, state: createState(), currentLandmarks: null,
    mode: 'hunt', session: null, combat: { getPlayer: () => hunt.getPlayer(), getDummy: () => ({ hp: 100 }) },
    hunt, armed: 'ice', equipped: 'ice', showSkeleton: true
  });
  assert.equal(frame.enemies.length, 1);
  const e = frame.enemies[0];
  assert.ok(e.x >= 0.15 * W && e.x <= 0.85 * W && e.y >= 0.22 * H && e.y <= 0.45 * H);
  assert.ok(e.size > 0 && typeof e.state === 'string' && typeof e.progress === 'number');
  assert.ok(Array.isArray(frame.loot) && Array.isArray(frame.props));
  assert.ok(!('target' in frame) || frame.target === null);
  const view = buildHudView({
    mode: 'hunt', session: { getConnection: () => ({ state: 'offline', text: '' }) },
    combat: { getPlayer: () => hunt.getPlayer(), getDummy: () => ({ hp: 100 }) },
    hunt, abilityController: { spell: 'ice', shield: false }, armed: 'ice',
    gesture: 'none', status: { text: '', kind: '' }, muted: false, showSkeleton: true
  });
  assert.deepEqual(view.room, { current: 1, total: 7, kind: 'combat', puzzle: null });
  assert.equal(view.mode, 'hunt');
  assert.equal(view.boss, null);
  assert.equal(view.essence, 0);
  assert.equal(view.combo, 0);
  assert.equal(view.relicChoices, null);
  assert.equal(view.wave.current, 1);
  // التدريب يبقى عاملاً: الدمية موجودة
  const state = createState();
  const combat = createCombat({
    state, emit() {}, flash() {}, shake() {}, toast() {}, playSFX() {}, vibrate() {},
    now: () => 0, getSize: () => ({ width: W, height: H })
  });
  const trainFrame = buildFrame({
    tSec: 0, width: W, height: H, state, currentLandmarks: null, mode: 'training',
    session: null, combat, hunt, armed: null, equipped: null, showSkeleton: false
  });
  assert.ok(trainFrame.target && trainFrame.target.x > 0);
  assert.equal(trainFrame.enemies.length, 0);
  assert.deepEqual(trainFrame.props, []);
  assert.ok(createExpedition(1).rooms.length === 7 && createDuelSession);
});
