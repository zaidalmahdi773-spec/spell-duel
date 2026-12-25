// الارتطامات: ثلاثة أشكال متمايزة (hit / blocked / perfect) وانفجار جسيماتها.
import { SPRITES, drawSprite } from './sprites.js';

export function spawnImpactBurst(pool, kind, x, y) {
  if (!pool) return;
  const count = kind === 'perfect' ? 28 : kind === 'blocked' ? 18 : 24;
  const sprite = kind === 'hit' ? SPRITES.fireEmber : SPRITES.shield;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
    const spd = (kind === 'perfect' ? 160 : 120) * (0.5 + Math.random() * 0.9);
    pool.spawn({
      x, y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      maxLife: 0.35 + Math.random() * 0.25,
      size: kind === 'perfect' ? 12 : 9,
      sprite,
      gravity: kind === 'hit' ? 180 : 0
    });
  }
}

export function drawImpact(ctx, kind, x, y, progress, radius) {
  const inv = 1 - progress;
  if (inv <= 0.01) return;
  drawSprite(ctx, SPRITES.darkHalo, x, y, radius * (1.2 + progress * 0.9), inv * 0.65, false);
  ctx.save();
  ctx.translate(x, y);

  if (kind === 'hit') {
    // شرارات حارة + حلقة صدمة تتوسع
    drawSprite(ctx, SPRITES.fire, 0, 0, radius * (1.4 - progress * 0.5), inv, true);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = inv;
    ctx.strokeStyle = '#ffbe3c';
    ctx.lineWidth = Math.max(1.5, 6 * inv);
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.3 + progress * 1.15), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, 2.5 * inv);
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + 0.2;
      const r1 = radius * (0.25 + progress * 0.4);
      const r2 = radius * (0.65 + progress * 0.95);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
  } else if (kind === 'blocked') {
    // قوس انحراف سماوي + تموج
    drawSprite(ctx, SPRITES.shield, 0, 0, radius * (1.1 + progress * 0.6), inv * 0.9, true);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = inv;
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 4 * inv + 1;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.45 + progress * 0.95), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5 * inv;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.4 + progress * 0.92), -0.9, 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.4 + progress * 0.92), Math.PI - 0.9, Math.PI + 0.9);
    ctx.stroke();
  } else {
    // صد مثالي: نجمة سداسية ذهبية-سماوية مزدوجة
    drawSprite(ctx, SPRITES.lightning, 0, 0, radius * (1.5 - progress * 0.3), inv, true);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = inv;
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 5 * inv;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.35 + progress * 1.25), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.rotate(progress * 1.8);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * inv;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const px = Math.cos(a) * radius * (0.4 + progress * 1.15);
      const py = Math.sin(a) * radius * (0.4 + progress * 1.15);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}
