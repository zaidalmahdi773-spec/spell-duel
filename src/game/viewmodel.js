// بناء frame للعارض و view للواجهة من حالة الوحدات. بلا DOM وبلا رسم.
import { MAX_HP, MAX_MANA, MAX_SHIELD } from './rules.js';
import { pickTarget, assistRadius, AIM_TOLERANCE_DEG } from './targeting.js';

export function buildFrame({ tSec, width, height, state, currentLandmarks, mode, session, combat, hunt, armed, equipped, showSkeleton, aim = null }) {
  const duel = mode === 'duel' && session.isActive() ? session.getDuel() : null;
  const hunting = mode === 'hunt';
  const player = duel ? duel.getMe() : hunting ? hunt.getPlayer() : combat.getPlayer();
  const dummyHp = combat.getDummy().hp;

  let hand = null;
  if (state.handDetected && currentLandmarks) {
    hand = { points: currentLandmarks, gesture: equipped || 'none', charge: state.chargeLevel };
  }
  let shield = null;
  if (player.shieldUp) {
    const palmShield = state.handDetected && state.gesture === 'horns';
    const sx = palmShield ? state.palmCenter.x : width * 0.5;
    const sy = palmShield ? state.palmCenter.y : height * 0.54;
    const sr = Math.min(width, height) * (palmShield ? 0.19 : 0.26);
    shield = { x: sx, y: sy, radius: sr, energy: player.shieldEnergy / MAX_SHIELD };
  }

  let projectiles;
  if (duel) projectiles = duel.getProjectiles();
  else if (hunting) projectiles = hunt.getProjectiles(width, height);
  else {
    projectiles = [];
    for (const p of state.projectiles) {
      const prog = Math.min(1, p.progress || 0);
      projectiles.push({
        id: p, spell: p.spellId, direction: 'out', progress: prog,
        x: p.startX + (p.targetX - p.startX) * prog,
        y: p.startY + (p.targetY - p.startY) * prog,
        r: (p.spellId === 'arcane' ? 38 : 26) * (1 - prog * 0.62)
      });
    }
    for (const inc of state.incoming) {
      const prog = Math.min(1, inc.progress || 0);
      const ease = prog * prog;
      projectiles.push({
        id: inc, spell: inc.spellId, direction: 'in', progress: prog,
        x: inc.startX + (width * 0.5 - inc.startX) * ease,
        y: inc.startY + (height * 0.54 - inc.startY) * ease,
        r: 10 + ease * Math.min(width, height) * 0.22
      });
    }
  }

  const target = (!duel && !hunting && dummyHp > 0)
    ? { x: state.target.x, y: state.target.y, hit: state.target.hitTimer > 0 }
    : null;
  const enemies = hunting ? hunt.getEnemies(width, height) : [];
  const loot = hunting ? hunt.getLoot(width, height) : [];
  const props = hunting ? hunt.getProps(width, height) : [];
  let reticle = null;
  if (aim && aim.reticle && state.handDetected && equipped) {
    const list = hunting ? enemies : target ? [{ id: 0, x: target.x * width, y: target.y * height, hpRatio: 1 }] : [];
    const lock = pickTarget(list, aim, AIM_TOLERANCE_DEG, assistRadius(width, height));
    reticle = { x: aim.x, y: aim.y, spell: equipped, lock: lock ? { x: lock.x, y: lock.y } : null };
  }
  return { reticle, time: tSec, hand, shield, projectiles, armed, showSkeleton, target, enemies, loot, props };
}

export function buildHudView({ mode, session, combat, hunt, abilityController, armed, gesture, status, muted, showSkeleton }) {
  const duel = mode === 'duel' && session.isActive() ? session.getDuel() : null;
  const hunting = mode === 'hunt';
  const player = duel ? duel.getMe() : hunting ? hunt.getPlayer() : combat.getPlayer();
  const enemyHp = duel ? duel.getEnemyHp() : hunting ? hunt.getEnemyHp() : combat.getDummy().hp;
  return {
    playerHp: player.hp,
    enemyHp,
    mana: player.mana / MAX_MANA,
    shieldEnergy: player.shieldEnergy / MAX_SHIELD,
    selectedSpell: abilityController.spell,
    armed,
    gesture,
    status,
    connection: session.getConnection(),
    muted,
    showSkeleton,
    manualShield: abilityController.shield,
    mode,
    wave: hunting ? hunt.getWave() : null,
    room: hunting ? hunt.getRoom() : null,
    boss: hunting ? hunt.getBoss() : null,
    essence: hunting ? hunt.getEssence() : 0,
    combo: hunting ? hunt.getCombo() : 0,
    relicChoices: hunting ? hunt.getRelicChoices() : null,
    relicHoverIndex: hunting ? hunt.getRelicHoverIndex() : -1,
    relicProgress: hunting ? hunt.getRelicProgress() : 0,
    huntResult: hunting && hunt.isOver() ? (hunt.isWon() ? 'win' : 'loss') : null,
    won: hunting && hunt.isOver() ? hunt.isWon() : null,
    elapsedMs: hunting ? hunt.getElapsedMs() : 0,
    maxEnemyHp: MAX_HP
  };
}
