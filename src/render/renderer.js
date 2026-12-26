// العارض: يرسم الإطار على الـ canvas فقط ولا يغيّر حالة اللعبة.
import { SPELLS } from '../game/spells.js';
import { drawTarget, drawHandSkeleton } from './effects.js';
import { createParticleField } from './particles.js';
import { createPool } from './fx/pool.js';
import { SPRITES, drawSprite } from './fx/sprites.js';
import { createTrails, drawReticle } from './fx/trail.js';
import { drawFire } from './fx/fire.js';
import { drawLightning } from './fx/lightning.js';
import { drawIce } from './fx/ice.js';
import { drawArcane } from './fx/arcane.js';
import { drawShield } from './fx/shield.js';
import { drawAura } from './fx/aura.js';
import { drawImpact, spawnImpactBurst } from './fx/impacts.js';
import { drawCreature, creatureTop } from './creatures/index.js';
import { drawLoot, drawProps } from './items.js';

const SPELL_DRAW = { fire: drawFire, lightning: drawLightning, ice: drawIce, arcane: drawArcane };
const IMPACT_DUR = { hit: 0.42, blocked: 0.42, perfect: 0.55 };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const pool = createPool();
  const floats = createParticleField();
  const impacts = [];
  const trails = createTrails();
  const muzzles = [];
  let width = 0;
  let height = 0;
  let lastTarget = null;
  let shieldSince = -1;
  let rippleSince = -1;
  let ripplePending = false;
  let lastShield = null;
  let shatter = null;

  function resize(w, h, dpr) {
    width = w;
    height = h;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clear() {
    pool.clear();
    floats.clear();
    impacts.length = 0;
    muzzles.length = 0;
    trails.clear();
    shieldSince = -1;
    rippleSince = -1;
    ripplePending = false;
    lastShield = null;
    shatter = null;
  }

  function emit(event) {
    if (!event) return;
    if (event.type === 'cast') {
      const sprite = SPRITES[event.spell] || SPRITES.fire;
      const count = 26;
      muzzles.push({ x: event.x, y: event.y, sprite, t: 0 });
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 260;
        pool.spawn({
          x: event.x, y: event.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          maxLife: 0.3 + Math.random() * 0.25,
          size: event.spell === 'arcane' ? 18 : 14,
          sprite
        });
      }
      return;
    }
    if (event.type === 'impact') {
      const sp = SPELLS[event.spell] || SPELLS.fire;
      const kind = event.result === 'perfect' ? 'perfect' : event.result === 'blocked' ? 'blocked' : 'hit';
      const isIn = event.direction === 'in';
      const tx = (lastTarget ? lastTarget.x : 0.5) * width;
      const ty = (lastTarget ? lastTarget.y : 0.34) * height;
      const x = isIn ? width * 0.5 : tx;
      const y = isIn ? height * 0.53 : ty;
      spawnImpactBurst(pool, kind, x, y);
      impacts.push({ kind, x, y, t: 0, dur: IMPACT_DUR[kind] });
      if (isIn) {
        if (kind === 'blocked') {
          ripplePending = true;
          floats.addFloatText(width * 0.5, height * 0.46, `صد بالدرع! -${event.damage}`, '#7dd3fc');
        } else if (kind === 'perfect') {
          ripplePending = true;
          floats.addFloatText(width * 0.5, height * 0.46, 'صد مثالي!', '#fef08a');
        } else {
          floats.addFloatText(width * 0.5, height * 0.46, `إصابة! -${event.damage}`, '#fca5a5');
        }
        return;
      }
      if (kind === 'hit' && event.damage > 0) {
        const label = event.spell === 'ice' ? `-${event.damage} تبطيء!` : `-${event.damage}`;
        floats.addFloatText(tx, ty - 24, label, sp.colorA);
      }
    }
  }

  // إحداثيات الطلقة: من الإطار إن وُجدت، وإلا من العقد (id, spell, direction, progress) فقط.
  function projectilePos(p) {
    let x = p.x;
    let y = p.y;
    let r = p.r;
    const ease = p.progress * p.progress;
    if (p.direction === 'in') {
      if (x === undefined) {
        x = width * 0.5;
        y = height * 0.28 + (height * 0.54 - height * 0.28) * ease;
        r = 10 + ease * Math.min(width, height) * 0.22;
      }
    } else if (x === undefined) {
      const tx = lastTarget ? lastTarget.x * width : width * 0.5;
      const ty = lastTarget ? lastTarget.y * height : height * 0.34;
      x = width * 0.5 + (tx - width * 0.5) * p.progress;
      y = height * 0.78 + (ty - height * 0.78) * p.progress;
      r = Math.min(width, height) * (p.spell === 'arcane' ? 0.19 : 0.14) * (1 - p.progress * 0.4);
    }
    return { x, y, r: r ?? 26 };
  }

  function drawEnemyHpBar(enemy) {
    if (!enemy || enemy.hpRatio === undefined) return;
    const w = Math.max(28, enemy.size * 1.3);
    const h = 5;
    const x = enemy.x - w / 2;
    const y = enemy.y - creatureTop(enemy) - 8;
    ctx.save();
    ctx.globalAlpha = enemy.state === 'dying' ? Math.max(0, 1 - enemy.progress) : 1;
    ctx.fillStyle = 'rgba(10, 8, 20, 0.65)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    const ratio = Math.max(0, Math.min(1, enemy.hpRatio));
    ctx.fillStyle = ratio > 0.5 ? '#4ade80' : ratio > 0.25 ? '#fbbf24' : '#f87171';
    ctx.fillRect(x, y, w * ratio, h);
    ctx.restore();
  }

  function drawShieldLayer(frame, tSec, dt) {
    const s = frame.shield;
    if (s) {
      if (shieldSince < 0) shieldSince = tSec;
      lastShield = s;
      const elapsed = tSec - shieldSince;
      let state = elapsed < 0.12 ? 'charge' : 'out';
      let phase = state === 'charge' ? Math.min(1, elapsed / 0.12) : 0;
      if (ripplePending) { ripplePending = false; rippleSince = tSec; }
      if (rippleSince >= 0) {
        const rp = (tSec - rippleSince) / 0.35;
        if (rp < 1) { state = 'in'; phase = rp; } else rippleSince = -1;
      }
      drawShield(ctx, { x: s.x, y: s.y, radius: s.radius, time: tSec, phase, state, energy: s.energy ?? 1 });
    } else if (shieldSince >= 0) {
      shatter = { x: lastShield.x, y: lastShield.y, radius: lastShield.radius, t: 0 };
      shieldSince = -1;
      rippleSince = -1;
      ripplePending = false;
    }
    if (shatter) {
      shatter.t += dt;
      const p = Math.min(1, shatter.t / 0.3);
      drawShield(ctx, { x: shatter.x, y: shatter.y, radius: shatter.radius, time: tSec, phase: p, state: 'impact' });
      if (p >= 1) shatter = null;
    }
  }

  function draw(frame, dt) {
    const tSec = frame.time;
    ctx.clearRect(0, 0, width, height);

    if (frame.target) lastTarget = frame.target;
    if (frame.target) drawTarget(ctx, frame.target, width, height, tSec);

    for (const enemy of frame.enemies || []) {
      drawCreature(ctx, enemy, tSec);
      drawEnemyHpBar(enemy);
    }
    drawProps(ctx, frame.props, tSec);

    const hand = frame.hand;
    if (frame.showSkeleton && hand && hand.points) {
      drawHandSkeleton(ctx, hand.points, hand.gesture);
    }

    // هالة القدرة المسلّحة حول الكف، أو أسفل وسط الشاشة إن اختفت اليد
    if (frame.armed && frame.armed !== 'shield' && SPELL_DRAW[frame.armed]) {
      const handPoint = hand && hand.points ? hand.points[9] : null;
      const auraR = Math.min(width, height) * 0.12;
      const x = handPoint ? handPoint.x : width * 0.5;
      const y = handPoint ? handPoint.y : height - auraR - 18;
      drawAura(ctx, { x, y, radius: auraR, time: tSec, spell: frame.armed, alpha: 1, pool });
    }

    drawShieldLayer(frame, tSec, dt);

    trails.prune(frame.projectiles);
    for (const p of frame.projectiles) {
      const pos = projectilePos(p);
      if (p.direction !== 'in') trails.draw(ctx, p, pos);
      const fn = SPELL_DRAW[p.spell] || drawFire;
      fn(ctx, {
        x: pos.x, y: pos.y, radius: pos.r,
        time: tSec, phase: p.progress,
        state: p.direction === 'in' ? 'in' : 'out',
        pool
      });
    }

    drawLoot(ctx, frame.loot, tSec);

    pool.updateAndDraw(ctx, dt);

    for (let i = impacts.length - 1; i >= 0; i--) {
      const im = impacts[i];
      im.t += dt;
      const p = Math.min(1, im.t / im.dur);
      drawImpact(ctx, im.kind, im.x, im.y, p, Math.min(width, height) * 0.26);
      if (im.t >= im.dur) impacts.splice(i, 1);
    }

    for (let i = muzzles.length - 1; i >= 0; i--) {
      const m = muzzles[i];
      m.t += dt;
      const p = m.t / 0.22;
      if (p >= 1) { muzzles.splice(i, 1); continue; }
      drawSprite(ctx, m.sprite, m.x, m.y, Math.min(width, height) * (0.12 + p * 0.22), 1 - p, true);
    }
    if (frame.reticle) drawReticle(ctx, frame.reticle, Math.min(width, height) * 0.055, tSec);

    floats.drawFloaters(ctx, dt);
  }

  return { resize, draw, emit, clear };
}
