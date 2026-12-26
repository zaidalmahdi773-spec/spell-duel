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
import { drawCreature, creatureTop, creatureRgb, IMAGE_SCALE } from './creatures/index.js';
import { drawLoot, drawProps } from './items.js';
import { drawMarkers } from './explore-markers.js';
import { facingEnemies } from '../game/explore-view.js';
import { createLightProbe } from './light.js';
import { drawHandCutout, handOverlapsHandTarget } from './occlusion.js';

const SPELL_DRAW = { fire: drawFire, lightning: drawLightning, ice: drawIce, arcane: drawArcane };
const IMPACT_DUR = { hit: 0.42, blocked: 0.42, perfect: 0.55 };

export function createRenderer(canvas, { video = null } = {}) {
  const ctx = canvas.getContext('2d');
  const light = createLightProbe(video);
  const presence = new Map();     // id → { state, hurtAt, x, y } لحالة الإصابة والعرض
  const reticle = { x: 0, y: 0, lx: 0, ly: 0, has: false };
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
  let lastEnemyPos = { x: 0, y: 0 };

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
    presence.clear();
    reticle.has = false;
  }

  // حركة الإصابة: وقت بدايتها لتوقيت الارتداد 120ms وتجميد الموضع 60ms (رسم فقط).
  function trackEnemy(enemy, tSec) {
    let p = presence.get(enemy.id);
    if (!p) { p = { state: null, hurtAt: -1, x: enemy.x, y: enemy.y }; presence.set(enemy.id, p); }
    if (enemy.state === 'hurt' && p.state !== 'hurt') { p.hurtAt = tSec; p.x = enemy.x; p.y = enemy.y; }
    p.state = enemy.state;
    const hurtMs = enemy.state === 'hurt' && p.hurtAt >= 0 ? (tSec - p.hurtAt) * 1000 : null;
    const shown = hurtMs !== null && hurtMs < 60 ? { ...enemy, x: p.x, y: p.y } : enemy;
    return { enemy: shown, hurtMs };
  }

  // استيفاء علامة التصويب بين نتيجتي كشف (في طبقة الرسم فقط).
  function smoothReticle(frame, dt) {
    const r = frame.reticle;
    if (!r) return null;
    if (!reticle.has || Math.hypot(r.x - reticle.x, r.y - reticle.y) > Math.min(width, height) * 0.35) {
      reticle.x = r.x; reticle.y = r.y;
      reticle.lx = r.lock ? r.lock.x : r.x;
      reticle.ly = r.lock ? r.lock.y : r.y;
      reticle.has = true;
    } else {
      const a = 1 - Math.exp(-Math.max(0, dt) * 18);
      reticle.x += (r.x - reticle.x) * a;
      reticle.y += (r.y - reticle.y) * a;
      if (r.lock) {
        reticle.lx += (r.lock.x - reticle.lx) * a;
        reticle.ly += (r.lock.y - reticle.ly) * a;
      }
    }
    return { ...r, x: reticle.x, y: reticle.y, lock: r.lock ? { x: reticle.lx, y: reticle.ly } : null };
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
    if (event.type === 'kill') {
      // انفجار جسيمات بلون عنصر الوحش عند موضعه.
      const colors = { ember: ['#ffd166', '#ff6a1a'], frost: ['#ecfeff', '#67e8f9'], whirl: ['#fef08a', '#38bdf8'], marid: ['#f5d0fe', '#9333ea'] };
      const [a, b] = colors[event.enemyType] || colors.ember;
      floats.spawn(lastEnemyPos.x, lastEnemyPos.y, 44, a, b, 300, 6);
      spawnImpactBurst(pool, 'perfect', lastEnemyPos.x, lastEnemyPos.y);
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

  // توهج ناعم على حافة الشاشة من جهة الهدف (نبض التوجيه).
  function drawSenseGlow(sense, tSec) {
    if (!sense || sense.intensity <= 0.01) return;
    const right = sense.pan >= 0;
    const k = Math.max(0.25, Math.abs(sense.pan));
    const pulse = 0.85 + 0.15 * Math.sin(tSec * 4);
    const alpha = Math.min(1, sense.intensity) * 0.4 * k * pulse;
    const cx = right ? width : 0;
    const cy = height * 0.5;
    const r = Math.max(width * 0.55, height * 0.3);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(253, 230, 138, ${alpha.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(147, 197, 253, ${(alpha * 0.4).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // تعتيم الخلفية أثناء دخول الوحش (1.8 ثانية).
  function drawEntranceDark(enemy) {
    const p = Math.max(0, Math.min(1, enemy.progress || 0));
    const a = Math.min(1, p * 2) * 0.62;
    const g = ctx.createRadialGradient(width * 0.5, height * 0.4, Math.min(width, height) * 0.1, width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
    g.addColorStop(0, `rgba(2,4,10,${(a * 0.5).toFixed(3)})`);
    g.addColorStop(1, `rgba(2,4,10,${a.toFixed(3)})`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // دوامة بلون العنصر يخرج منها الوحش.
  function drawEntranceSwirl(enemy, p, tSec) {
    const rgb = creatureRgb(enemy);
    const r = enemy.size * (0.55 + p * 0.85);
    const x = enemy.x, y = enemy.y + enemy.size * 0.95;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (0.8 - i * 0.22) * (0.6 + 0.4 * Math.sin(tSec * 6 - i));
      ctx.strokeStyle = `rgba(${rgb},${Math.max(0, a).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, enemy.size * (0.1 - i * 0.02));
      const rot = tSec * (2.2 + i * 0.9) + i * 2.1;
      ctx.beginPath();
      ctx.ellipse(x, y, r * (1 - i * 0.2), r * (0.38 - i * 0.07), 0, rot, rot + Math.PI * 1.25);
      ctx.stroke();
    }
    ctx.restore();
  }

  // توهج حافة من جهة حدث (قفز وحش أو هجمة من خارج الشاشة).
  function drawAlerts(alerts, tSec) {
    if (!Array.isArray(alerts)) return;
    for (const a of alerts) {
      if (!a || !(a.alpha > 0.01)) continue;
      const right = a.pan >= 0;
      const rgb = a.kind === 'attack' ? '239,68,68' : '147,197,253';
      const pulse = a.kind === 'attack' ? 0.8 + 0.2 * Math.sin(tSec * 12) : 1;
      const alpha = Math.min(1, a.alpha) * 0.55 * pulse;
      const cx = right ? width : 0;
      const r = Math.max(width * 0.6, height * 0.32);
      const g = ctx.createRadialGradient(cx, height * 0.45, 0, cx, height * 0.45, r);
      g.addColorStop(0, `rgba(${rgb},${alpha.toFixed(3)})`);
      g.addColorStop(0.6, `rgba(${rgb},${(alpha * 0.3).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  // درع صَقِيع الجليدي حول الوحش.
  function drawEnemyShield(enemy, tSec) {
    const r = enemy.size * 1.25 * IMAGE_SCALE * 0.62;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    const g = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    g.addColorStop(0, 'rgba(103,232,249,0.05)');
    g.addColorStop(0.8, 'rgba(103,232,249,0.22)');
    g.addColorStop(1, 'rgba(224,242,254,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i + Math.PI / 6;
      const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.95;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(165,243,252,${(0.7 + 0.25 * Math.sin(tSec * 4)).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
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

    const brightness = video ? light.sample(tSec * 1000) : null;
    const enemies = facingEnemies(frame.enemies);
    const aliveIds = new Set(enemies.map((e) => e.id));
    for (const id of presence.keys()) if (!aliveIds.has(id)) presence.delete(id);
    const entranceEnemy = enemies.find((e) => e.entrance && e.state === 'spawn') || null;
    if (entranceEnemy) drawEntranceDark(entranceEnemy);
    const drawnEnemies = [];
    for (const enemy of enemies) {
      const { enemy: shown, hurtMs } = trackEnemy(enemy, tSec);
      drawnEnemies.push(shown);
      if (enemy.entrance && enemy.state === 'spawn') {
        // يرتفع من الدوامة ويكبر حتى الحجم الكامل.
        const p = Math.max(0, Math.min(1, enemy.progress || 0));
        drawEntranceSwirl(enemy, p, tSec);
        drawCreature(ctx, { ...shown, y: shown.y + (1 - p) * shown.size * 1.15, size: shown.size * (0.35 + 0.65 * p) }, tSec, { brightness, hurtMs });
      } else {
        lastEnemyPos = { x: enemy.x, y: enemy.y };
        drawCreature(ctx, shown, tSec, { brightness, hurtMs, alphaMul: 1 - (shown.fade || 0) });
        if (enemy.shield) drawEnemyShield(enemy, tSec);
        drawEnemyHpBar(enemy);
      }
    }
    drawProps(ctx, frame.props, tSec);
    if (frame.markers) drawMarkers(ctx, frame.markers, tSec);

    const hand = frame.hand;
    // حجب اليد: إن تداخلت اليد مع كائن، تُعاد منطقة اليد من الفيديو فوقه.
    if (video && hand && hand.points) {
      const overlaps = drawnEnemies.some((e) => {
        const half = e.size * IMAGE_SCALE * 0.9;
        return handOverlapsHandTarget(hand.points, e, { halfW: half, halfH: half });
      });
      if (overlaps) drawHandCutout(ctx, { video, points: hand.points, width, height });
    }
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
    drawSenseGlow(frame.senseGlow, tSec);
    drawAlerts(frame.alerts, tSec);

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
    const shownReticle = smoothReticle(frame, dt);
    if (shownReticle) drawReticle(ctx, shownReticle, Math.min(width, height) * 0.055, tSec);

    floats.drawFloaters(ctx, dt);
  }

  return { resize, draw, emit, clear };
}
