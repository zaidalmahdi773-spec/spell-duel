// وضع الاستكشاف: مسح → اشتباك → غنائم → مسح، ثم بوابة المارد → نهاية. دوال بلا DOM، الوقت والعشوائية يُمرَّران.
import { createWorld, SEALS_NEEDED } from './world.js';
import { createEncounter } from './encounter.js';
import { createPuzzle, puzzleHint } from './puzzles.js';
import { createLoot, HOVER_COLLECT_MS, LOOT_RADIUS } from './loot.js';
import { createDuelist, tick, tryCast, setShield, MAX_HP, MAX_MANA } from './rules.js';
import { SPELLS } from './spells.js';
import { shotPath } from './targeting.js';
import { rollRelicChoices, createRelicPicker, applyRelic, RELIC_DEFS, relicCardRects } from './relics.js';
import { loadSave, writeSave, recordRun, KILL_TYPES } from './save.js';
import { projectHeading, angularOffset, enemiesForEntity } from './explore-view.js';
import { buildLoot, buildProjectiles, buildProps } from './explore-views.js';
import {
  senseCue, hiddenRewardCue, radarState, SENSE_VIBE_DEG, CHIME_MS, FIRST_RUN_MESSAGES
} from './sense.js';
import { ENTRANCE_MS, ENTRANCE_NAME_MS, MIN_ATTACK_WARNING_MS, entranceLine } from './entrance.js';
import { createBehavior, stepBehavior, behaviorHit } from './behaviors.js';
import { angleDelta } from '../core/orientation.js';
import { rateRun } from './rating.js';

export const FOCUS_DEG = 25;        // زاوية الاشتباك حول المركز
export const FOCUS_HOLD_MS = 800;   // مدة البقاء قبل بدء الاشتباك
const TUTORIAL_KEY = 'spell-duel-explore-tutorial-v1';
const emptySave = () => ({ essence: 0, seals: 0, bestTimeMs: null, kills: { ember: 0, frost: 0, whirl: 0, marid: 0 } });
const itemRadius = (minSide) => minSide * LOOT_RADIUS;

export function createExplore({ seed = 1, storage = null, random = Math.random, now = () => 0 } = {}) {
  let world, player, mods, owned, essence, kills, seals, phase;
  let encounter, puzzle, loot, shots, picker, choices, focused, focusSince, startedAt, endedAt, over, won, lastT, nextShotId, save, size;
  let lastProgressAt, radarShownAt, radarVisible, nextBeatAt, nextChimeAt, senseGlow, cues, outCues, firstRun, tutorialStep, entrance;
  let behaviors, alerts, behaviorLastT, perfectBlocks, pickupIndex;
  const heading = { yaw: 0, pitch: 0 };
  const hover = new Map();   // id عنصر → بداية تثبيت اليد عليه

  function reset() {
    world = createWorld(seed);
    player = createDuelist(); mods = {}; owned = [];
    essence = 0; seals = 0; kills = Object.fromEntries(KILL_TYPES.map((k) => [k, 0]));
    phase = 'idle'; encounter = null; puzzle = null; loot = createLoot({ random });
    shots = []; picker = null; choices = []; focused = null; focusSince = 0;
    startedAt = 0; endedAt = 0; over = false; won = false; lastT = null; nextShotId = 1;
    lastProgressAt = 0; radarShownAt = null; radarVisible = false; nextBeatAt = 0; nextChimeAt = 0;
    senseGlow = null; cues = []; outCues = []; tutorialStep = 0; entrance = null;
    behaviors = new Map(); alerts = []; behaviorLastT = null; perfectBlocks = 0; pickupIndex = 0;
    firstRun = false;
    try { firstRun = !!storage && storage.getItem(TUTORIAL_KEY) !== '1'; } catch { firstRun = false; }
    hover.clear();
    save = storage ? loadSave(storage) : emptySave();
  }
  reset();

  // تقدم اللعبة: يصفّر عدّاد التوقف ويخفي الرادار حتى تمر 25 ثانية جديدة.
  function markProgress(t) { lastProgressAt = t; radarShownAt = null; }
  function pushTutorial(text) {
    if (!text) return;
    tutorialStep += 1;
    outCues.push({ type: 'tutorial', text });
    if (tutorialStep >= FIRST_RUN_MESSAGES.length) {
      try { if (storage) storage.setItem(TUTORIAL_KEY, '1'); } catch { /* التخزين غير متاح */ }
    }
  }
  function nextTutorial() {
    if (!firstRun || tutorialStep >= FIRST_RUN_MESSAGES.length) return;
    pushTutorial(FIRST_RUN_MESSAGES[tutorialStep]);
  }

  const maxHp = () => MAX_HP + (mods.maxHpBonus || 0);
  const relicDef = (id) => RELIC_DEFS.find((r) => r.id === id) || { id, name: id, desc: '' };
  const inCombatPhase = () => phase === 'engaged' || phase === 'boss';

  function start() {
    reset();
    startedAt = now(); lastT = startedAt;
    lastProgressAt = startedAt;
    phase = 'scanning';
    if (firstRun) {
      tutorialStep = 1;
      cues.push({ type: 'tutorial', text: FIRST_RUN_MESSAGES[0] });
    }
  }

  function finish(didWin) {
    if (over) return;
    over = true; won = didWin; phase = 'done'; endedAt = now(); entrance = null;
    if (storage) {
      save = recordRun(save, { essence, seals, kills, timeMs: endedAt - startedAt, won: didWin });
      writeSave(save, storage);
    }
  }

  function unlockPortal() {
    if (seals < SEALS_NEEDED) return;
    const portal = world.entities.find((e) => e.kind === 'portal');
    if (portal) { portal.data.locked = false; portal.state = 'idle'; }
  }

  // يفتح اختيار أثر بعد إتمام ختم؛ وإن نفدت الآثار يعود للمسح.
  function openRelicChoice(t) {
    choices = rollRelicChoices(random, owned);
    if (choices.length === 0) {
      unlockPortal(); phase = 'scanning'; encounter = null; puzzle = null; focused = null;
      return;
    }
    picker = createRelicPicker(choices, t);
    phase = 'relic';
  }

  function engage(entity, t) {
    focused = entity; focusSince = t; hover.clear();
    if (entity.kind === 'monster' || entity.kind === 'portal') {
      const isBoss = entity.kind === 'portal';
      const type = isBoss ? 'marid' : entity.data.type;
      // دخول 1.8 ثانية: الوحش يرتفع من الدوامة ولا يهاجم قبل انتهائه.
      encounter = createEncounter({
        random, mods, waves: [[type]], spawnMs: ENTRANCE_MS, minWindupMs: MIN_ATTACK_WARNING_MS
      });
      entity.state = 'engaged'; phase = isBoss ? 'boss' : 'engaged';
      behaviors.clear(); alerts = []; behaviorLastT = null;
      const first = encounter.getEnemies(t)[0];
      entrance = { until: t + ENTRANCE_MS, line: entranceLine(type, first ? first.element : null) };
      outCues.push({ type: 'sfx', name: 'roar' });
      if (firstRun && tutorialStep === 1) nextTutorial();
      handleEvents(encounter.start(t), t);
      return;
    }
    if (entity.kind === 'puzzle') puzzle = createPuzzle(entity.data.puzzle, { random });
    else if (entity.kind === 'chest') puzzle = createPuzzle('chest', { random });
    entity.state = 'engaged';
    phase = 'engaged';
    outCues.push({ type: 'toast', text: puzzleHint(puzzle.kind), ms: 4000 });
  }

  // Cast أثناء الاشتباك: الأعداء خارج الشاشة لا يُصابون، لكنهم يهاجمون بعد تحذير.
  function combatCast(spell, aim, t) {
    tick(player, t);
    if (!tryCast(player, spell, t)) return [];
    const { width, height } = size;
    const entity = focused;
    const visible = enemiesForEntity({
      encounter, entity, heading, width, height, minSide: Math.min(width, height), time: t, behaviors
    }).filter((e) => e.onScreen && e.hpRatio > 0 && e.state !== 'dying');
    const path = shotPath(aim, visible, width, height);
    shots.push({
      id: nextShotId++, spell, targetId: path.targetId, miss: path.miss,
      startX: aim ? (aim.ox ?? aim.x) : width * 0.5, startY: aim ? (aim.oy ?? aim.y) : height * 0.8,
      targetX: path.x, targetY: path.y, startAt: t, travelMs: SPELLS[spell].travelMs, progress: 0
    });
    return [];
  }

  function castSpell(spell, { aim = null, t = now() } = {}) {
    if (over || phase === 'idle' || phase === 'relic') return [];
    const id = SPELLS[spell] && spell !== 'shield' ? spell : 'fire';
    if (phase === 'engaged' && focused && (focused.kind === 'puzzle' || focused.kind === 'chest')) {
      let events;
      if (puzzle.kind === 'braziers') {
        const b = puzzle.braziers.find((x) => !x.lit && x.dots === Math.min(...puzzle.braziers.filter((y) => !y.lit).map((y) => y.dots)));
        events = b ? puzzle.cast(id, b.index) : [];
      } else events = puzzle.cast(id);
      if (events.some((e) => e.type === 'puzzle-solved')) {
        essence += 1;
        markProgress(t);
        pickupIndex = 0;
        if (puzzle.kind === 'chest') cues.push({ type: 'sfx', name: 'chest' });
        cues.push({
          type: 'toast',
          text: puzzle.kind === 'chest' ? 'فتحت الصندوق! حصلت على جوهر +1' : 'أنجزت الأحجية! حصلت على جوهر +1',
          ms: 1500
        });
        loot.drop({ nx: 0.5, ny: 0.48 }, t, { spread: 0.14 });
        phase = 'looting';
      }
      return events;
    }
    if (inCombatPhase()) return combatCast(id, aim, t);
    return [];
  }

  // سلوكيات الوحوش: قفز عند 66%/33%، اقتراب قَبَس، انتقال زَوبَعة، ودرع صَقِيع.
  function stepBehaviors(t, out) {
    if (!encounter) return;
    const dtMs = behaviorLastT === null ? 0 : Math.max(0, t - behaviorLastT);
    behaviorLastT = t;
    for (const e of encounter.getEnemies(t)) {
      if (e.hp <= 0 || e.state === 'dying') continue;
      let b = behaviors.get(e.id);
      if (!b) { b = createBehavior(e.type, { random }); behaviors.set(e.id, b); }
      for (const ev of stepBehavior(b, { t, dtMs, hpRatio: e.hpRatio, element: e.element })) {
        if (ev.type === 'enemy-reach') {
          player.hp = Math.max(0, player.hp - ev.damage);
          out.push({ type: 'player-hit', damage: ev.damage });
          if (player.hp <= 0) { finish(false); return; }
        } else if (ev.type === 'enemy-jump') {
          encounter.holdAttack(e.id, ev.until);
          alerts.push({ kind: 'jump', pan: ev.side, until: t + 1000 });
          out.push({ type: 'enemy-jump', side: ev.side, pan: ev.side });
        } else if (ev.type === 'enemy-blink') {
          alerts.push({ kind: 'jump', pan: Math.sign(ev.deg), until: t + 700 });
          out.push({ type: 'sfx', name: 'blink', pan: Math.sign(ev.deg) });
        }
      }
    }
  }

  // تحذير الهجمة من خارج الشاشة: حافة حمراء من جهة الوحش وصوت موجه قبل الإطلاق بثانية على الأقل.
  function warnOffscreen(ev, t) {
    if (!focused || !encounter || !size) return;
    const list = enemiesForEntity({
      encounter, entity: focused, heading, width: size.width, height: size.height,
      minSide: Math.min(size.width, size.height), time: t, behaviors
    });
    const e = list.find((x) => x.id === ev.id);
    if (!e || e.onScreen) return;
    const d = angleDelta(heading.yaw, e.yaw);
    const pan = Math.max(-1, Math.min(1, d / 90));
    alerts.push({ kind: 'attack', pan: d >= 0 ? 1 : -1, until: t + Math.max(ev.ms, MIN_ATTACK_WARNING_MS) + 1200 });
    outCues.push({ type: 'sfx', name: 'warn', pan });
  }

  // يعيد true إن امتص درع صَقِيع الإصابة (فلا تصل إلى العدو).
  function absorbHit(id, spell, t, out) {
    const b = behaviors.get(id);
    if (!b) return false;
    const e = encounter.getEnemies(t).find((x) => x.id === id);
    const res = behaviorHit(b, { spell, element: e ? e.element : null, t });
    if (res.shieldBroke) out.push({ type: 'sfx', name: 'blast' });
    if (!res.absorbed) return false;
    out.push({ type: 'sfx', name: 'absorb' });
    return true;
  }

  function dropLoot(ev) {
    if (!encounter) return;
    const e = encounter.getEnemies().find((x) => x.id === ev.id);
    if (e) loot.drop({ nx: 0.5 + (e.nx - 0.5) * 0.2, ny: 0.48 + (e.ny - 0.35) * 0.2 }, lastT ?? now(), { spread: 0.12 });
  }

  function handleEvents(events, t) {
    for (const ev of events) {
      if (ev.type === 'enemy-death') {
        markProgress(t);
        pickupIndex = 0;
        // إبطاء 350ms + انفجار جسيمات عند القتل.
        outCues.push({ type: 'kill', enemyType: ev.enemyType });
        kills[ev.enemyType] = (kills[ev.enemyType] || 0) + 1;
        if (phase === 'boss' && ev.enemyType === 'marid') { if (focused) focused.state = 'cleared'; finish(true); return; }
        dropLoot(ev);
      } else if (ev.type === 'windup') {
        if (firstRun && tutorialStep === 2) nextTutorial();
        warnOffscreen(ev, t);
      } else if (ev.type === 'incoming-impact') {
        if (ev.result === 'perfect') perfectBlocks += 1;
        if (ev.result === 'perfect' && mods.perfectMana) player.mana = Math.min(MAX_MANA, player.mana + mods.perfectMana);
      } else if (ev.type === 'won') {
        markProgress(t);
        if (phase === 'boss') { if (focused) focused.state = 'cleared'; finish(true); return; }
        phase = 'looting';
        encounter = null;
        if (loot.count() === 0) afterLoot(t);
      } else if (ev.type === 'lost') {
        finish(false); return;
      }
    }
  }

  function afterLoot(t) {
    const entity = focused;
    if (entity) entity.state = 'cleared';
    encounter = null; puzzle = null; entrance = null;
    if (entity && (entity.kind === 'monster' || entity.kind === 'puzzle')) {
      seals += 1;
      openRelicChoice(t);
      return;
    }
    focused = null;
    phase = 'scanning';
  }

  function applyRelicChoice(id, t) {
    if (phase !== 'relic' || !choices.includes(id)) return;
    mods = applyRelic(mods, id);
    owned.push(id);
    if (encounter) encounter.setMods(mods);
    player.manaRegenMul = mods.manaRegenMul || 1;
    player.shieldDrainMul = mods.shieldDrainMul || 1;
    if (id === 'maxHp') player.hp = Math.min(maxHp(), player.hp + 25);
    picker = null; choices = [];
    if (focused) focused.state = 'cleared';
    unlockPortal();
    focused = null; encounter = null; puzzle = null;
    phase = 'scanning';
  }

  function pickRelic(id, t = now()) {
    if (phase !== 'relic') return false;
    applyRelicChoice(id, t);
    return true;
  }

  function collectItem(entity, t) {
    entity.state = 'cleared';
    markProgress(t);
    hover.delete(entity.id);
    if (entity.data.item === 'essence') essence += 1;
    else if (entity.data.item === 'health') player.hp = Math.min(maxHp(), player.hp + 15);
    else if (entity.data.item === 'mana') player.mana = Math.min(MAX_MANA, player.mana + 30);
  }

  // يعيد قائمة الإشارات (نبض/رنة/تعليم) الناتجة عن هذه الخطوة.
  function update(t, input = {}) {
    outCues = cues; cues = [];
    lastT = t;
    if (!size) size = { width: input.width || 390, height: input.height || 844 };
    if (input.width) size = { width: input.width, height: input.height };
    if (over || phase === 'idle') return outCues;
    const { width, height } = size;
    const minSide = Math.min(width, height);
    const hand = input.hand || null, touch = input.touch || null;
    const shieldUp = !!input.shield;
    tick(player, t);
    if (phase !== 'scanning') { senseGlow = null; radarVisible = false; }

    if (phase === 'scanning') {
      // التوجيه بالإحساس: نبضة نحو أقرب ختم غير مكتمل، ورنة خافتة قرب المكافآت الخفية.
      const cue = senseCue(world.entities, heading);
      senseGlow = cue ? { intensity: cue.intensity, pan: cue.pan } : null;
      if (cue) {
        if (t >= nextBeatAt) {
          if (nextBeatAt > 0) {
            outCues.push({ type: 'sense-beat', pan: cue.pan, intensity: cue.intensity, vibrate: Math.abs(cue.d) < SENSE_VIBE_DEG });
          }
          nextBeatAt = t + cue.beatMs;
        }
      } else {
        nextBeatAt = 0;
      }
      const chime = hiddenRewardCue(world.entities, heading);
      if (chime && t >= nextChimeAt) {
        outCues.push({ type: 'sense-chime', pan: chime.pan, intensity: chime.intensity, id: chime.id });
        nextChimeAt = t + CHIME_MS;
      }
      const rs = radarState({ now: t, lastProgressAt, shownAt: radarShownAt });
      radarShownAt = rs.shownAt;
      radarVisible = rs.visible;

      // العناصر: تثبيت اليد 300ms أو لمسة.
      for (const e of world.entities) {
        if (e.kind !== 'item' || e.state === 'cleared') continue;
        const p = projectHeading(heading, e.yaw, e.pitch, width, height);
        if (!p.front || !p.onScreen) { hover.delete(e.id); continue; }
        const r = itemRadius(minSide);
        if (touch && Math.hypot(touch.x - p.x, touch.y - p.y) <= r) { collectItem(e, t); continue; }
        if (hand && Math.hypot(hand.x - p.x, hand.y - p.y) <= r) {
          if (!hover.has(e.id)) hover.set(e.id, t);
          if (t - (hover.get(e.id) ?? t) >= HOVER_COLLECT_MS) collectItem(e, t);
        } else hover.delete(e.id);
      }
      if (phase !== 'scanning') return outCues;
      // الاشتباك: البقاء ضمن 25° من المركز 800ms.
      let best = null, bestOff = FOCUS_DEG;
      for (const e of world.entities) {
        if (e.state !== 'idle' || e.kind === 'item') continue;
        if (e.kind === 'portal' && e.data.locked) continue;
        const off = angularOffset(heading, e.yaw, e.pitch);
        if (off <= bestOff) { bestOff = off; best = e; }
      }
      if (best !== focused) { focused = best; focusSince = t; }
      if (focused && t - focusSince >= FOCUS_HOLD_MS) engage(focused, t);
      return outCues;
    }

    setShield(player, shieldUp && inCombatPhase(), t);

    if (inCombatPhase() && encounter) {
      if (entrance && t >= entrance.until) {
        outCues.push({ type: 'toast', text: entrance.line, ms: ENTRANCE_NAME_MS });
        entrance = null;
      }
      handleEvents(encounter.update(t, player), t);
      if (over || phase !== 'engaged' && phase !== 'boss') return outCues;
      if (!entrance) stepBehaviors(t, outCues);
      if (over) return outCues;
      for (let i = shots.length - 1; i >= 0; i--) {
        const p = shots[i];
        p.progress = Math.min(1, (t - p.startAt) / p.travelMs);
        if (p.progress < 1) continue;
        shots.splice(i, 1);
        if (p.miss) { encounter.miss(); continue; }
        if (absorbHit(p.targetId, p.spell, t, outCues)) continue;
        handleEvents(encounter.hitEnemy(p.targetId, p.spell, t), t);
        if (over || (phase !== 'engaged' && phase !== 'boss')) return outCues;
      }
      alerts = alerts.filter((a) => a.until > t);
    }

    const lootInput = { hand, touch, width, height, mods, attractAll: phase === 'looting', attractDelayMs: 500 };
    for (const ev of loot.update(t, lootInput)) {
      if (ev.type !== 'loot-pickup') continue;
      pickupIndex += 1;
      outCues.push({ type: 'sfx', name: 'loot-' + Math.min(3, pickupIndex), pan: 0 });
      if (ev.kind === 'essence') essence += ev.value;
      else if (ev.kind === 'health') player.hp = Math.min(maxHp(), player.hp + ev.value);
      else if (ev.kind === 'mana') player.mana = Math.min(MAX_MANA, player.mana + ev.value);
    }
    if (phase === 'looting' && loot.count() === 0) afterLoot(t);
    if (phase === 'relic' && picker) {
      const res = picker.update(t, { hand, touch, rects: relicCardRects(width, height) });
      if (res.picked) applyRelicChoice(res.picked, t);
    }
    return outCues;
  }

  return {
    start, update, castSpell, pickRelic,
    setHeading(y, p) { heading.yaw = y; heading.pitch = p; },
    getHeading: () => ({ ...heading }),
    getWorld: () => world,
    getEntities: () => world.entities,
    getEngaged: () => focused,
    getEncounter: () => encounter,
    getPuzzle: () => puzzle,
    getPhase: () => phase,
    isInCombat: inCombatPhase,
    getPlayer: () => player,
    getLoot: () => buildLoot(loot.getItems(lastT ?? 0), size),
    getProjectiles: (w, h) => {
      const origins = {};
      if (focused && encounter && inCombatPhase()) {
        for (const e of enemiesForEntity({
          encounter, entity: focused, heading, width: w, height: h,
          minSide: Math.min(w, h), time: lastT ?? 0, behaviors
        })) origins[e.id] = e;
      }
      return buildProjectiles(shots, encounter, w, h, origins, heading.yaw);
    },
    getProps: (w, h) => buildProps({ phase, picker, choices, puzzle, focused, heading, w, h }),
    getRelicChoices: () => (phase === 'relic' ? choices.map((id) => relicDef(id)) : null),
    getRelicHoverIndex: () => (picker ? picker.getHoverIndex() : -1),
    getRelicProgress: () => (picker ? picker.getProgress() : 0),
    getEssence: () => essence,
    getSeals: () => seals,
    getKillsTotal: () => KILL_TYPES.reduce((s, k) => s + (kills[k] || 0), 0),
    getPerfectBlocks: () => perfectBlocks,
    getRating: () => rateRun({ won, timeMs: (startedAt ? endedAt - startedAt : 0), perfect: perfectBlocks }),
    getSenseGlow: () => senseGlow,
    isRadarVisible: () => radarVisible,
    getBehaviors: () => behaviors,
    getAlerts: (t) => alerts.filter((a) => a.until > t)
      .map((a) => ({ kind: a.kind, pan: a.pan, alpha: Math.min(1, (a.until - t) / 300) })),
    getKills: () => ({ ...kills }),
    getSave: () => save,
    getElapsedMs: () => (startedAt ? (over ? endedAt : (lastT ?? now())) - startedAt : 0),
    getEnemyHp: () => {
      if (over) return won ? 0 : 1;
      if (!encounter) return MAX_HP;
      const boss = encounter.getBoss();
      if (boss) return Math.max(1, boss.hpRatio * MAX_HP);
      const list = encounter.getEnemies();
      const total = list.reduce((s, e) => s + e.hp, 0), max = list.reduce((s, e) => s + e.maxHp, 0);
      return max > 0 ? Math.max(1, (total / max) * MAX_HP) : MAX_HP;
    },
    isOver: () => over,
    isWon: () => won
  };
}
