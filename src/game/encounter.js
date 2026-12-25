// منطق المطاردة: موجات وكائنات وهجمات وتصويب. دوال بلا DOM، الوقت بالمللي ثانية والعشوائية تُمرَّر.
import {
  ENEMIES, WAVES, BOSS, SPAWN_MS, HURT_MS, DYING_MS, WAVE_GAP_MS, WAVE_HEAL,
  WEAK_FACTOR, RESIST_FACTOR, X_MIN, X_MAX, Y_MIN, Y_MAX, MIN_GAP
} from './enemies.js';
import { SPELLS } from './spells.js';
import { resolveImpact, MAX_HP } from './rules.js';
import { createCombo, hitModifiers, chainCount, chainTargets, CHAIN_FACTOR } from './combos.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const AIM_TOLERANCE_DEG = 25;

// عنصر الزعيم يتبدل كل 8 ثوانٍ من بداية موجته: fire ← ice ← lightning.
function elementOf(e, t) {
  if (!e.def.boss) return e.def.attack;
  const step = Math.floor(Math.max(0, t - e.bossStartAt) / BOSS.elementMs);
  return BOSS.cycle[step % BOSS.cycle.length];
}
function ownerOf(e, t) {
  return e.def.boss ? ENEMIES[BOSS.owner[elementOf(e, t)]] : e.def;
}
const isEnraged = (e) => !!e.def.boss && e.hp < e.maxHp * BOSS.enragedAt;

// التصويب: الأقرب زاوية لاتجاه السبابة ضمن 25°، أو الأقرب أفقياً لموضع الإصبع إن كان forward.
export function pickTarget(enemies, aim, toleranceDeg = AIM_TOLERANCE_DEG) {
  const alive = (enemies || []).filter((e) => e.hpRatio > 0 && e.state !== 'dying');
  if (alive.length === 0) return null;
  if (!aim || aim.forward) {
    const fx = aim ? aim.x : 0;
    let best = null, bestD = Infinity;
    for (const e of alive) {
      const d = Math.abs(e.x - fx);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }
  let best = null, bestAngle = toleranceDeg + 1e-9;
  for (const e of alive) {
    const vx = e.x - aim.x, vy = e.y - aim.y;
    const len = Math.hypot(vx, vy);
    if (len === 0) return e;
    const cos = (aim.dx * vx + aim.dy * vy) / len;
    const angle = Math.acos(clamp(cos, -1, 1)) * 180 / Math.PI;
    if (angle <= toleranceDeg && angle < bestAngle) { bestAngle = angle; best = e; }
  }
  return best;
}

export function createEncounter({ random = Math.random, mods = {} } = {}) {
  let started = false, finished = false, won = false;
  let wave = -1, gapPending = false, nextWaveAt = 0;
  let enemies = [], shots = [], nextEnemyId = 1, nextShotId = 1;
  let lastT = null, activeMods = { ...mods };
  const combo = createCombo();

  function spawnWave(index, t) {
    wave = index; gapPending = false;
    const types = WAVES[index];
    for (const type of types) {
      const def = ENEMIES[type];
      const dir = random() < 0.5 ? -1 : 1;
      enemies.push({
        id: nextEnemyId++, def, hp: def.hp, maxHp: def.hp,
        nx: X_MIN + random() * (X_MAX - X_MIN),
        ny: Y_MIN + random() * (Y_MAX - Y_MIN),
        vx: dir * (0.015 + random() * 0.02),
        vy: (random() - 0.5) * 0.016,
        state: 'spawn', stateStart: t, stateDur: SPAWN_MS,
        nextAttackAt: t + SPAWN_MS + def.intervalMs,
        attackNo: 0, pendingSpell: null, stunnedUntil: -Infinity,
        frozenUntil: -Infinity, bossStartAt: t
      });
    }
    return { type: 'wave-start', wave: index + 1, total: WAVES.length, types: [...types] };
  }

  function start(t) {
    started = true; finished = false; won = false;
    wave = -1; gapPending = false; enemies = []; shots = [];
    nextEnemyId = 1; nextShotId = 1; lastT = t; combo.reset();
    return [spawnWave(0, t)];
  }

  function reset() {
    started = false; finished = false; won = false;
    wave = -1; gapPending = false; enemies = []; shots = []; lastT = null; combo.reset();
  }
  const setMods = (m) => { activeMods = { ...m }; };
  const miss = () => combo.miss();

  function intervalFor(e) {
    return isEnraged(e) ? BOSS.enragedIntervalMs : e.def.intervalMs;
  }

  function moveEnemies(dtMs, t) {
    const dt = dtMs / 1000;
    for (const e of enemies) {
      if (e.state === 'dying' || t < e.stunnedUntil || t < e.frozenUntil) continue;
      e.nx += e.vx * dt;
      e.ny += e.vy * dt;
      if (e.nx < X_MIN) { e.nx = X_MIN; e.vx = Math.abs(e.vx); }
      if (e.nx > X_MAX) { e.nx = X_MAX; e.vx = -Math.abs(e.vx); }
      if (e.ny < Y_MIN) { e.ny = Y_MIN; e.vy = Math.abs(e.vy); }
      if (e.ny > Y_MAX) { e.ny = Y_MAX; e.vy = -Math.abs(e.vy); }
    }
    // منع التراكب: ادفع كل زوج متقارب أفقياً.
    for (let i = 0; i < enemies.length; i++) {
      for (let j = i + 1; j < enemies.length; j++) {
        const a = enemies[i], b = enemies[j];
        const dx = b.nx - a.nx;
        const gap = Math.hypot(dx, b.ny - a.ny);
        if (gap >= MIN_GAP) continue;
        const push = (MIN_GAP - gap) / 2 + 0.001;
        const dir = dx === 0 ? (a.vx >= 0 ? 1 : -1) : Math.sign(dx);
        a.nx = clamp(a.nx - dir * push, X_MIN, X_MAX);
        b.nx = clamp(b.nx + dir * push, X_MIN, X_MAX);
      }
    }
  }

  const isArcaneNext = (e) => !!e.def.boss && isEnraged(e) && (e.attackNo + 1) % BOSS.arcaneEvery === 0;
  const nextWindup = (e) => (isArcaneNext(e) ? BOSS.arcaneWindupMs : e.def.windupMs);

  function planAttack(e, t) {
    const arcane = isArcaneNext(e);
    e.attackNo += 1;
    if (arcane) return { spell: 'arcane', windup: BOSS.arcaneWindupMs };
    if (e.def.boss) return { spell: elementOf(e, t), windup: e.def.windupMs };
    return { spell: e.def.attack, windup: e.def.windupMs };
  }

  function stepEnemy(e, t, events) {
    if (e.state === 'dying') {
      if (t - e.stateStart >= DYING_MS) e.remove = true;
      return;
    }
    if (t < e.stunnedUntil || t < e.frozenUntil) return;   // مشلول أو مجمّد: لا حركة هجوم ولا تحول حالة
    const elapsed = t - e.stateStart;
    if (e.state === 'spawn') {
      if (elapsed >= SPAWN_MS) { e.state = 'idle'; e.stateStart = t; e.stateDur = intervalFor(e); }
    } else if (e.state === 'hurt') {
      if (elapsed >= e.stateDur) { e.state = 'idle'; e.stateStart = t; e.stateDur = intervalFor(e); }
    } else if (e.state === 'windup') {
      if (elapsed >= e.stateDur) {
        const spell = e.pendingSpell;
        shots.push({
          id: nextShotId++, enemyId: e.id, spell, nx: e.nx, ny: e.ny,
          startAt: t, travelMs: SPELLS[spell].travelMs, progress: 0
        });
        events.push({ type: 'enemy-attack', id: e.id, enemyId: e.id, spell });
        e.pendingSpell = null;
        e.state = 'idle'; e.stateStart = t; e.stateDur = intervalFor(e);
        e.nextAttackAt = t + e.stateDur;
      }
    } else if (e.state === 'idle' && t + nextWindup(e) >= e.nextAttackAt) {
      const plan = planAttack(e, t);
      e.pendingSpell = plan.spell; e.state = 'windup'; e.stateStart = t; e.stateDur = plan.windup;
      events.push({ type: 'windup', id: e.id, enemyId: e.id, spell: plan.spell, ms: plan.windup });
    }
  }

  function stun(e, t) {
    e.stunnedUntil = t + BOSS.stunMs;
    e.state = 'hurt'; e.stateStart = t; e.stateDur = BOSS.stunMs;
    e.pendingSpell = null;
    e.nextAttackAt = Math.max(e.nextAttackAt, e.stunnedUntil + intervalFor(e));
  }

  function kill(e, t, events) {
    e.hp = 0; e.state = 'dying'; e.stateStart = t; e.stateDur = DYING_MS; e.pendingSpell = null;
    e.frozenUntil = -Infinity;
    events.push({ type: 'enemy-death', id: e.id, enemyType: e.def.type });
  }

  // إصابة كائن بطلقة اللاعب. تعيد أحداث enemy-hit / enemy-death / windup-cut / combo.
  function hitEnemy(id, spell, t) {
    const events = [];
    const e = enemies.find((x) => x.id === id);
    if (!e || e.hp <= 0 || !started || finished) return events;
    const def = ownerOf(e, t);
    let effect = 'normal', factor = 1;
    if (def.weak && spell === def.weak) { effect = 'weak'; factor = WEAK_FACTOR; }
    else if (def.resist && spell === def.resist) { effect = 'resist'; factor = RESIST_FACTOR; }
    const stunned = t < e.stunnedUntil;
    const frozen = t < e.frozenUntil;
    const mod = hitModifiers({ spell, stunned, frozen, mods: activeMods, t });
    factor *= mod.mul;
    if (effect === 'weak' && e.state === 'windup') {
      e.pendingSpell = null; e.state = 'hurt'; e.stateStart = t; e.stateDur = HURT_MS;
      e.nextAttackAt = t + intervalFor(e);
      events.push({ type: 'windup-cut', id });
    }
    if (frozen && mod.shatter) e.frozenUntil = -Infinity;
    if (mod.freezeMs) e.frozenUntil = mod.frozenUntil;
    const base = (SPELLS[spell] || SPELLS.fire).damage;
    const damage = Math.max(1, Math.round(base * factor));
    e.hp = Math.max(0, e.hp - damage);
    events.push({ type: 'enemy-hit', id, damage, effect, spell, stunned, frozen, shatter: mod.shatter, hp: e.hp, hpRatio: e.hp / e.maxHp });
    const bonus = combo.hit();
    if (bonus > 0) events.push({ type: 'combo', count: combo.count, mana: bonus });
    if (e.hp <= 0) {
      kill(e, t, events);
    } else if (!stunned && e.state !== 'hurt') {
      if (isEnraged(e)) e.nextAttackAt = Math.min(e.nextAttackAt, t + intervalFor(e));
      if (e.state === 'idle') {
        e.state = 'hurt'; e.stateStart = t; e.stateDur = HURT_MS;
        e.nextAttackAt = Math.max(e.nextAttackAt, t + HURT_MS);
      }
    }
    // قفزة البرق: نصف الضرر لكائن آخر حي (بلا سلسلة جديدة).
    if (spell === 'lightning' && e.hp >= 0) {
      for (const other of chainTargets(enemies, id, chainCount(activeMods))) {
        const chainDamage = Math.max(1, Math.round(damage * CHAIN_FACTOR));
        other.hp = Math.max(0, other.hp - chainDamage);
        events.push({ type: 'enemy-hit', id: other.id, damage: chainDamage, effect: 'normal', spell, chained: true, hp: other.hp, hpRatio: other.hp / other.maxHp });
        if (other.hp <= 0) kill(other, t, events);
      }
    }
    return events;
  }

  function update(t, player = null) {
    const events = [];
    if (!started || finished) { lastT = t; return events; }
    const dtMs = lastT === null ? 0 : Math.max(0, t - lastT);
    lastT = t;
    if (dtMs > 0) moveEnemies(dtMs, t);
    for (const e of enemies) stepEnemy(e, t, events);
    if (!gapPending && enemies.length > 0 && enemies.every((e) => e.hp <= 0)) {
      if (wave === WAVES.length - 1) {
        finished = true; won = true;
        events.push({ type: 'won' });
      } else {
        gapPending = true; nextWaveAt = t + WAVE_GAP_MS;
        if (player) player.hp = Math.min(MAX_HP, player.hp + WAVE_HEAL);
      }
    }
    enemies = enemies.filter((e) => !e.remove);

    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.progress = Math.min(1, (t - s.startAt) / s.travelMs);
      if (s.progress < 1) continue;
      shots.splice(i, 1);
      if (!player) continue;
      const res = resolveImpact(player, s.spell, t);
      events.push({ type: 'incoming-impact', spell: s.spell, result: res.result, damage: res.damage, enemyId: s.enemyId });
      const shooter = enemies.find((e) => e.id === s.enemyId);
      if (res.result === 'perfect' && shooter && shooter.def.boss && shooter.hp > 0) {
        stun(shooter, t);
        events.push({ type: 'boss-stun', id: shooter.id, ms: BOSS.stunMs });
      }
      if (player.hp <= 0) {
        finished = true; won = false; shots = [];
        events.push({ type: 'lost' });
        return events;
      }
    }

    if (finished) return events;
    if (gapPending && t >= nextWaveAt) events.push(spawnWave(wave + 1, t));
    return events;
  }

  const progressOf = (e, t) => {
    if (e.state === 'idle') return clamp(1 - (e.nextAttackAt - t) / Math.max(1, e.stateDur), 0, 1);
    return clamp((t - e.stateStart) / Math.max(1, e.stateDur), 0, 1);
  };

  function getEnemies(t = lastT ?? 0) {
    return enemies.map((e) => ({
      id: e.id, type: e.def.type, nx: e.nx, ny: e.ny, sizeRatio: e.def.sizeRatio,
      state: e.state, progress: progressOf(e, t), element: elementOf(e, t),
      hpRatio: e.hp / e.maxHp, hp: e.hp, maxHp: e.maxHp, boss: !!e.def.boss
    }));
  }

  function getBoss(t = lastT ?? 0) {
    const e = enemies.find((x) => x.def.boss && x.hp > 0);
    if (!e) return null;
    return { id: e.id, name: e.def.name, hpRatio: e.hp / e.maxHp, hp: e.hp, maxHp: e.maxHp, element: elementOf(e, t) };
  }

  return {
    start,
    reset,
    update,
    hitEnemy,
    miss,
    setMods,
    getCombo: () => combo.count,
    getEnemies,
    getBoss,
    getShots: () => shots.map((s) => ({ id: s.id, enemyId: s.enemyId, spell: s.spell, nx: s.nx, ny: s.ny, progress: s.progress })),
    getWave: () => (started && !finished && wave >= 0 ? { current: wave + 1, total: WAVES.length } : null),
    isStarted: () => started,
    isOver: () => finished,
    isWon: () => won
  };
}
