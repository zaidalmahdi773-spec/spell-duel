// المطاردة والرحلة: لاعب وغرف وقتال وغنائم وأثر ولغز. دوال بلا DOM؛ الوقت والعشوائية يُمرَّران.
import { SPELLS } from './spells.js';
import { createDuelist, tick, tryCast, setShield, MAX_MANA, MAX_HP } from './rules.js';
import { createEncounter } from './encounter.js';
import { shotPath } from './targeting.js';
import { createLoot } from './loot.js';
import { createExpedition, ROOM_HEAL } from './expedition.js';
import { createPuzzle } from './puzzles.js';
import { rollRelicChoices, createRelicPicker, applyRelic, RELIC_DEFS, relicCardRects } from './relics.js';
import { loadSave, writeSave, recordRun, KILL_TYPES } from './save.js';
import {
  PUZZLE_LAYOUT, enemiesFor, lootFor, propsFor, projectilesFor, enemyHpFor
} from './hunt-view.js';

export const PUZZLE_NAMES = { chest: 'الصندوق المقفل', runes: 'تسلسل الرموز', braziers: 'المشاعل' };

export function createHunt({ emit, flash, shake, toast, playSFX, vibrate, now, getSize, storage = null, random = Math.random }) {
  let player, mods, owned, rooms, room, roomIndex, rng, phase, encounter, puzzle, loot, shots, picker, choices, trial;
  let essence, kills, startedAt, endedAt, over, won, nextShotId, lastT, save;

  function resetAll() {
    player = createDuelist(); mods = {}; owned = [];
    rooms = []; room = null; roomIndex = -1; rng = random;
    phase = 'idle'; encounter = null; puzzle = null; loot = createLoot({ random });
    shots = []; picker = null; choices = []; trial = false;
    essence = 0; kills = Object.fromEntries(KILL_TYPES.map((k) => [k, 0]));
    startedAt = 0; endedAt = 0; over = false; won = false; nextShotId = 1; lastT = null;
    save = storage ? loadSave(storage) : { essence: 0, bestTimeMs: null, kills: { ember: 0, frost: 0, whirl: 0, marid: 0 } };
  }
  resetAll();

  const maxHp = () => MAX_HP + (mods.maxHpBonus || 0);
  const relicDef = (id) => RELIC_DEFS.find((r) => r.id === id) || { id, name: id, desc: '' };

  function start({ room: trialRoom = null, seed = 1 } = {}) {
    resetAll();
    startedAt = now(); lastT = startedAt;
    const exp = createExpedition(seed);
    rng = trialRoom ? random : exp.rng;
    trial = !!trialRoom;
    rooms = trial
      ? [trialRoom === 'boss' ? { kind: 'boss', enemies: ['marid'] } : { kind: 'puzzle', puzzle: trialRoom }]
      : exp.rooms;
    gotoNextRoom();
  }

  function gotoNextRoom() {
    roomIndex += 1;
    room = rooms[roomIndex];
    shots = []; picker = null; choices = []; puzzle = null; encounter = null;
    emit({ type: 'clear' });
    if (room.kind === 'puzzle') {
      puzzle = createPuzzle(room.puzzle, { random: rng });
      phase = 'puzzle';
      toast(`لغز: ${PUZZLE_NAMES[room.puzzle]}`, 1800);
      return;
    }
    encounter = createEncounter({ random: rng, mods, waves: [room.enemies] });
    phase = 'combat';
    handleEvents(encounter.start(now()));
  }

  function finish(didWin) {
    if (over) return;
    over = true; won = didWin; phase = 'done'; endedAt = now();
    if (storage) {
      save = recordRun(save, { essence, kills, timeMs: endedAt - startedAt, won: didWin });
      writeSave(save, storage);
    }
    emit({ type: 'gameover', won: didWin });
    toast(didWin ? '🎉 انتصرت في المطاردة!' : '💥 خسرت المطاردة!', 3000);
  }

  function openRelicChoice(t) {
    choices = rollRelicChoices(random, owned);
    if (choices.length === 0) { advanceRoom(); return; }
    picker = createRelicPicker(choices, t ?? lastT ?? now());
    phase = 'relic';
    toast('اختر أثراً: ثبّت يدك على البطاقة أو المسها', 2000);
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
    toast(`أثر: ${relicDef(id).name}`, 1600);
    advanceRoom(t);
  }

  function advanceRoom(t) {
    if (roomIndex >= rooms.length - 1) { finish(true); return; }
    player.hp = Math.min(maxHp(), player.hp + ROOM_HEAL);
    loot.reset();
    gotoNextRoom(t);
  }

  function dropLoot(ev) {
    if (!encounter) return;
    const e = encounter.getEnemies().find((x) => x.id === ev.id);
    if (e) loot.drop({ nx: e.nx, ny: e.ny }, lastT ?? now());
  }

  function handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'wave-start') {
        const label = room && room.kind === 'boss' ? 'الزعيم!' : `الموجة ${ev.wave}/${ev.total}`;
        toast(label, 1500);
      } else if (ev.type === 'enemy-attack') {
        const sp = SPELLS[ev.spell];
        playSFX('incoming');
        toast(`${sp.icon} ${sp.name} قادمة! إشارة الدرع (سبابة وخنصر) للصد`, 1500);
      } else if (ev.type === 'enemy-hit') {
        if (!ev.chained) {
          playSFX('hit-' + ev.spell); vibrate(28);
          emit({ type: 'impact', spell: ev.spell, result: 'hit', damage: ev.damage, direction: 'out' });
        }
      } else if (ev.type === 'enemy-death') {
        kills[ev.enemyType] = (kills[ev.enemyType] || 0) + 1;
        dropLoot(ev);
        vibrate([40, 30, 60]);
      } else if (ev.type === 'incoming-impact') {
        emit({ type: 'impact', spell: ev.spell, result: ev.result, damage: ev.damage, direction: 'in' });
        if (ev.result === 'hit') { flash('hit'); shake(); playSFX('hit'); vibrate([80, 40, 120]); }
        else { flash('shield'); playSFX('shield'); vibrate(28); }
        if (ev.result === 'perfect' && mods.perfectMana) {
          player.mana = Math.min(MAX_MANA, player.mana + mods.perfectMana);
        }
      } else if (ev.type === 'combo') {
        player.mana = Math.min(MAX_MANA, player.mana + ev.mana);
        toast(`سلسلة ${ev.count}! +${ev.mana} طاقة`, 1100);
      } else if (ev.type === 'boss-stun') {
        toast('شُلّ الزعيم — ضرر مضاعف!', 1600);
      } else if (ev.type === 'won') {
        if (roomIndex >= rooms.length - 1) finish(true);
        else phase = loot.count() > 0 ? 'collect' : 'collect';
      } else if (ev.type === 'lost') {
        finish(false);
      }
    }
  }

  // اختيار مشعل بالتصويب: الأقرب أفقياً لموضع الإصبع حسب تموضع المشاعل.
  function brazierFor(aim, width) {
    if (!puzzle || !aim) return puzzle ? puzzle.braziers.find((b) => !b.lit) : null;
    let best = null, bestD = Infinity;
    for (const b of puzzle.braziers) {
      const bx = width * PUZZLE_LAYOUT.braziers[b.dots - 1];
      const d = Math.abs(bx - aim.x);
      if (!b.lit && d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  function castPuzzle(spell, aim, width, height) {
    let events = [];
    if (puzzle.kind === 'braziers') {
      const b = brazierFor(aim, width);
      events = b ? puzzle.cast(spell, b.index) : [];
    } else {
      events = puzzle.cast(spell);
    }
    const solved = events.find((e) => e.type === 'puzzle-solved');
    if (solved) {
      essence += solved.essence || 0;
      playSFX('shield'); vibrate(28);
      toast('فُتح اللغز! +جوهر وأثر', 1800);
      if (roomIndex >= rooms.length - 1) finish(true);
      else openRelicChoice(now());
    } else if (events.some((e) => e.accepted)) {
      flash('bolt'); vibrate(18);
    }
    return events;
  }

  function castSpell(spell, aim = null) {
    if (over || phase === 'idle') return [];
    const id = spell && spell !== 'shield' ? spell : 'fire';
    const sp = SPELLS[id];
    const t = now();
    const { width, height } = getSize();
    if (phase === 'relic') { toast('اختر أثراً أولاً', 1200); return []; }
    if (phase === 'puzzle') {
      const ox = aim ? aim.x : width * 0.5, oy = aim ? aim.y : height * 0.8;
      playSFX(id); vibrate(id === 'arcane' ? 45 : 22);
      emit({ type: 'cast', spell: id, x: ox, y: oy });
      if (id === 'lightning') flash('bolt');
      return castPuzzle(id, aim, width, height);
    }
    if (phase !== 'combat') return [];
    tick(player, t);
    if (!tryCast(player, id, t)) {
      if (player.mana < sp.cost) toast('لا تكفي الطاقة السحرية', 1400);
      else if (player.hp > 0) toast('انتظر لحظة قبل الإطلاق التالي', 1200);
      return [];
    }
    const path = shotPath(aim, enemiesFor(encounter, width, height, t), width, height);
    const ox = aim ? (aim.ox ?? aim.x) : width * 0.5, oy = aim ? (aim.oy ?? aim.y) : height * 0.8;
    playSFX(id); vibrate(id === 'arcane' ? 45 : 22);
    emit({ type: 'cast', spell: id, x: ox, y: oy });
    if (id === 'lightning') flash('bolt');
    shots.push({
      id: nextShotId++, spell: id, targetId: path.targetId, miss: path.miss,
      startX: ox, startY: oy, targetX: path.x, targetY: path.y,
      startAt: t, travelMs: sp.travelMs, progress: 0
    });
    return [];
  }

  function pickRelic(id, t = now()) {
    if (phase !== 'relic') return false;
    applyRelicChoice(id, t);
    return true;
  }

  function update(t, shieldUp = false, input = {}) {
    lastT = t;
    if (over || phase === 'idle') return;
    const { width, height } = getSize();
    tick(player, t);
    setShield(player, shieldUp && phase === 'combat', t);
    const hand = input.hand || null, touch = input.touch || null;

    if (phase === 'combat') {
      handleEvents(encounter.update(t, player));
      if (over) return;
      for (let i = shots.length - 1; i >= 0; i--) {
        const p = shots[i];
        p.progress = Math.min(1, (t - p.startAt) / p.travelMs);
        if (p.progress < 1) continue;
        shots.splice(i, 1);
        if (p.miss) { encounter.miss(); continue; }
        handleEvents(encounter.hitEnemy(p.targetId, p.spell, t));
        if (over) return;
      }
      if (encounter.isOver() && !encounter.isWon()) { finish(false); return; }
    }

    const lootInput = {
      hand, touch, width, height, mods,
      attractAll: phase === 'collect'
    };
    for (const ev of loot.update(t, lootInput)) {
      if (ev.type !== 'loot-pickup') continue;
      if (ev.kind === 'essence') essence += ev.value;
      else if (ev.kind === 'health') player.hp = Math.min(maxHp(), player.hp + ev.value);
      else if (ev.kind === 'mana') player.mana = Math.min(MAX_MANA, player.mana + ev.value);
    }

    if (phase === 'collect' && loot.count() === 0) openRelicChoice(t);
    if (phase === 'relic' && picker) {
      const res = picker.update(t, { hand, touch, rects: relicCardRects(width, height) });
      if (res.picked) applyRelicChoice(res.picked, t);
    }
  }

  return {
    start,
    update,
    castSpell,
    pickRelic,
    getPlayer: () => player,
    getEnemies: (w, h) => enemiesFor(encounter, w, h, lastT ?? 0),
    getLoot: (w, h) => lootFor(loot, w, h, lastT ?? 0),
    getProps: (w, h) => propsFor({ phase, picker, choices, puzzle, width: w, height: h }),
    getProjectiles: (w, h) => projectilesFor(shots, encounter, w, h),
    getEnemyHp: () => enemyHpFor({ over, won, encounter }),
    getElapsedMs: () => (startedAt ? (over ? endedAt : (lastT ?? now())) - startedAt : 0),
    getRoom: () => (room ? { current: roomIndex + 1, total: rooms.length, kind: room.kind, puzzle: room.puzzle || null } : null),
    getWave: () => (room ? { current: roomIndex + 1, total: rooms.length } : null),
    getBoss: () => {
      const b = encounter ? encounter.getBoss() : null;
      return b ? { name: b.name, hpRatio: b.hpRatio, hp: b.hp, maxHp: b.maxHp, element: b.element } : null;
    },
    getRelicChoices: () => (phase === 'relic'
      ? choices.map((id, i) => ({ ...relicDef(id), progress: picker && picker.getHoverIndex() === i ? picker.getProgress() : 0 }))
      : null),
    getRelicHoverIndex: () => (picker ? picker.getHoverIndex() : -1),
    getRelicProgress: () => (picker ? picker.getProgress() : 0),
    getEssence: () => essence,
    getCombo: () => (encounter ? encounter.getCombo() : 0),
    getOwnedRelics: () => [...owned],
    getMods: () => ({ ...mods }),
    getKills: () => ({ ...kills }),
    getSave: () => save,
    getPhase: () => phase,
    isStarted: () => phase !== 'idle',
    isOver: () => over,
    isWon: () => won
  };
}
