// مؤثر البرق: صاعقة متفرعة يتغير شكلها كل 50ms، ووميض قصير. رسم فقط.
import { SPRITES, drawSprite } from './sprites.js';
import { drawImpact } from './impacts.js';

function pseudoRand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawBoltPolyline(ctx, x1, y1, x2, y2, segs, jitter, seedBase, alpha) {
  const pts = [{ x: x1, y: y1 }];
  for (let i = 1; i < segs; i++) {
    const f = i / segs;
    const r1 = pseudoRand(seedBase + i * 3.1) - 0.5;
    const r2 = pseudoRand(seedBase + i * 7.3) - 0.5;
    pts.push({
      x: x1 + (x2 - x1) * f + r1 * jitter,
      y: y1 + (y2 - y1) * f + r2 * jitter * 0.45
    });
  }
  pts.push({ x: x2, y: y2 });

  const stroke = (color, lw, a) => {
    ctx.globalAlpha = a;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // حافة داكنة للتباين فوق الخلفية الفاتحة
  ctx.globalCompositeOperation = 'source-over';
  stroke('#0f172a', 7, alpha * 0.45);
  // هالة سماوية ثم طبقة صفراء ثم قلب أبيض
  ctx.globalCompositeOperation = 'lighter';
  stroke('#38bdf8', 5.5, alpha * 0.9);
  stroke('#fde047', 3, alpha * 0.9);
  stroke('#ffffff', 1.4, alpha * 0.9);
  ctx.restore();
  return pts;
}

export function drawLightning(ctx, { x, y, radius, time, phase, state, pool }) {
  if (state === 'impact') {
    drawImpact(ctx, 'perfect', x, y, phase, radius * 1.25);
    return;
  }
  const seed = Math.floor(time / 0.05); // شكل جديد كل 50ms
  const flash = pseudoRand(seed) > 0.72 ? 1 : 0.85;
  const s = state === 'charge' ? (0.5 + phase * 0.55)
    : state === 'out' ? (1.0 - phase * 0.65)
    : (0.38 + phase * phase * 1.25);
  const r = radius * s;

  drawSprite(ctx, SPRITES.darkHalo, x, y, r * 1.6, 0.5, false);
  drawSprite(ctx, SPRITES.lightning, x, y, r * 1.35, flash, true);

  const len = r * (state === 'charge' ? 1.55 : 2.15);
  const baseSeed = seed * 19 + Math.floor(x);
  const mainPts = drawBoltPolyline(ctx, x, y - len * 0.55, x, y + len * 0.55, 7, r * 0.78, baseSeed, flash);

  // 2-3 أفرع
  for (let b = 0; b < 3; b++) {
    const anchor = mainPts[Math.min(mainPts.length - 2, 1 + b * 2)];
    const dir = (b % 2 === 0 ? 1 : -1) * (0.7 + pseudoRand(baseSeed + b * 11) * 0.6);
    drawBoltPolyline(
      ctx, anchor.x, anchor.y,
      anchor.x + dir * r * 0.95,
      anchor.y + r * (0.45 + b * 0.12),
      4, r * 0.35, baseSeed + 50 + b * 17, flash * 0.78
    );
  }

  if (pool && Math.random() < 0.3) {
    pool.spawn({
      x: x + (Math.random() - 0.5) * r,
      y: y + (Math.random() - 0.5) * r,
      vx: (Math.random() - 0.5) * 70,
      vy: (Math.random() - 0.5) * 70,
      maxLife: 0.18 + Math.random() * 0.16,
      size: Math.max(3, r * 0.2),
      sprite: SPRITES.lightning
    });
  }
}
