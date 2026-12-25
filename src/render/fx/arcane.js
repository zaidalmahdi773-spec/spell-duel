// مؤثر الطاقة: كرة ثقيلة بحلقتين رونيتين مائلتين، والجسيمات تنجذب إليها. رسم فقط.
import { SPRITES, drawSprite } from './sprites.js';
import { drawImpact } from './impacts.js';

export function drawArcane(ctx, { x, y, radius, time, phase, state, pool }) {
  if (state === 'impact') {
    drawImpact(ctx, 'hit', x, y, phase, radius * 1.35);
    ctx.save();
    ctx.strokeStyle = '#9333ea';
    ctx.globalAlpha = 1 - phase;
    ctx.lineWidth = 4 * (1 - phase);
    ctx.beginPath();
    ctx.arc(x, y, radius * (0.4 + phase * 1.5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const s = state === 'charge' ? (0.45 + phase * 0.62)
    : state === 'out' ? (1.0 - phase * 0.62)
    : (0.38 + phase * phase * 1.35);
  const r = radius * s;

  drawSprite(ctx, SPRITES.darkHalo, x, y, r * 1.9, 0.62, false);
  drawSprite(ctx, SPRITES.arcane, x, y, r * 1.5, 0.95, true);

  // حلقتان رونيتان مائلتان تدوران
  for (let ring = 0; ring < 2; ring++) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((ring === 0 ? 0.5 : -0.65) + Math.sin(time * 0.6 + ring) * 0.12);
    ctx.scale(1, ring === 0 ? 0.38 : 0.44);
    ctx.rotate(time * (ring === 0 ? 2.1 : -1.7));

    ctx.strokeStyle = 'rgba(59, 7, 100, 0.75)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.18 + ring * 0.18), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ring === 0 ? '#f5d0fe' : '#c084fc';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([r * 0.32, r * 0.22]);
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.18 + ring * 0.18), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // قلب كثيف أبيض-لافندر
  drawSprite(ctx, SPRITES.arcane, x, y, r * 0.58, 1, true);

  // جسيمات تنجذب نحو مركز الكرة
  if (pool && Math.random() < 0.32) {
    const a = Math.random() * Math.PI * 2;
    const dist = r * 1.65;
    pool.spawn({
      x: x + Math.cos(a) * dist,
      y: y + Math.sin(a) * dist,
      vx: 0, vy: 0,
      maxLife: 0.42,
      size: Math.max(3.5, r * 0.22),
      sprite: SPRITES.arcane,
      attractX: x,
      attractY: y,
      attractForce: 540
    });
  }
}
