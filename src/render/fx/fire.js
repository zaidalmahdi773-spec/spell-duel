// مؤثر النار: كتلة لهب بطبقات، ألسنة خلفها، وجمرات تسقط. رسم فقط.
import { SPRITES, drawSprite } from './sprites.js';
import { drawImpact } from './impacts.js';

export function drawFire(ctx, { x, y, radius, time, phase, state, pool }) {
  if (state === 'impact') {
    drawImpact(ctx, 'hit', x, y, phase, radius * 1.35);
    return;
  }
  const s = state === 'charge' ? (0.45 + phase * 0.6)
    : state === 'out' ? (1.0 - phase * 0.68)
    : (0.32 + phase * phase * 1.35);
  const r = radius * s;

  drawSprite(ctx, SPRITES.darkHalo, x, y, r * 1.85, 0.52, false);

  // ألسنة اللهب الخلفية
  ctx.save();
  ctx.translate(x, y);
  const dirY = state === 'out' ? 1 : -1;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const sway = Math.sin(time * 12 + i * 1.7) * r * 0.28;
    const tailLen = r * (1.2 + i * 0.25);
    const grad = ctx.createLinearGradient(0, 0, sway, dirY * tailLen);
    grad.addColorStop(0, 'rgba(255, 255, 220, 0.85)');
    grad.addColorStop(0.45, 'rgba(255, 190, 60, 0.65)');
    grad.addColorStop(1, 'rgba(255, 70, 10, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-r * (0.42 - i * 0.06), 0);
    ctx.quadraticCurveTo(sway * 0.6, dirY * tailLen * 0.55, sway, dirY * tailLen);
    ctx.quadraticCurveTo(-sway * 0.4, dirY * tailLen * 0.55, r * (0.42 - i * 0.06), 0);
    ctx.fill();
  }
  ctx.restore();

  // قلب متعدد الطبقات
  drawSprite(ctx, SPRITES.fire, x, y, r * 1.55, 0.95, true);
  drawSprite(ctx, SPRITES.fire, x, y, r * 0.72, 1, true);

  // جمرات تسقط
  if (pool && Math.random() < (state === 'in' ? 0.55 : 0.28)) {
    pool.spawn({
      x: x + (Math.random() - 0.5) * r * 0.9,
      y: y + (Math.random() - 0.5) * r * 0.6,
      vx: (Math.random() - 0.5) * 42,
      vy: -18 + Math.random() * 25,
      maxLife: 0.45 + Math.random() * 0.35,
      size: Math.max(4, r * 0.28),
      sprite: SPRITES.fireEmber,
      gravity: 130
    });
  }
}
