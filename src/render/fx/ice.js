// مؤثر الجليد: رمح بلوري بأضلاع حادة يدور ببطء مع رذاذ صقيع. رسم فقط.
import { SPRITES, drawSprite } from './sprites.js';
import { drawImpact } from './impacts.js';

export function drawIce(ctx, { x, y, radius, time, phase, state, pool }) {
  if (state === 'impact') {
    drawImpact(ctx, 'blocked', x, y, phase, radius * 1.3);
    return;
  }
  const s = state === 'charge' ? (0.45 + phase * 0.6)
    : state === 'out' ? (1.0 - phase * 0.65)
    : (0.35 + phase * phase * 1.3);
  const r = radius * s;

  drawSprite(ctx, SPRITES.darkHalo, x, y, r * 1.7, 0.48, false);
  drawSprite(ctx, SPRITES.ice, x, y, r * 1.4, 0.85, true);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.9 + (state === 'out' ? 0 : Math.PI * 0.18));

  const L = r * 1.45;
  const W = r * 0.48;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#0e7490';

  // الضلع الأيسر (فاتح)
  ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.beginPath();
  ctx.moveTo(0, -L);
  ctx.lineTo(-W, 0);
  ctx.lineTo(0, L * 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // الضلع الأيمن (سماوي مشبع)
  ctx.fillStyle = 'rgba(103, 232, 249, 0.86)';
  ctx.beginPath();
  ctx.moveTo(0, -L);
  ctx.lineTo(W, 0);
  ctx.lineTo(0, L * 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // خط أبيض لامع في المنتصف
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -L * 0.95);
  ctx.lineTo(0, L * 0.62);
  ctx.stroke();

  // شظايا صقيع تدور حول الرمح
  for (let i = 0; i < 3; i++) {
    const a = time * 1.6 + (Math.PI * 2 * i) / 3;
    const sx = Math.cos(a) * r * 0.98;
    const sy = Math.sin(a) * r * 0.42;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6);
    ctx.lineTo(sx + 3.5, sy);
    ctx.lineTo(sx, sy + 6);
    ctx.lineTo(sx - 3.5, sy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  if (pool && Math.random() < 0.25) {
    pool.spawn({
      x: x + (Math.random() - 0.5) * r,
      y: y + (Math.random() - 0.5) * r,
      vx: (Math.random() - 0.5) * 30,
      vy: 15 + Math.random() * 25,
      maxLife: 0.45 + Math.random() * 0.3,
      size: Math.max(3, r * 0.22),
      sprite: SPRITES.ice
    });
  }
}
