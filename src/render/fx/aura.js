// هالة حول كف اللاعب تدل على القدرة المفعّلة مع إبقاء المركز شفافاً لئلا تحجب اليد.
import { SPRITES, drawSprite } from './sprites.js';

function pseudoRand(seed) {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return v - Math.floor(v);
}

function drawFireAura(ctx, x, y, r, time, alpha, pool) {
  const pulse = 1 + Math.sin(time * 7) * 0.035;
  const ringR = r * pulse;

  ctx.save();
  ctx.translate(x, y);

  // حد داكن خفيف للوضوح فوق الخلفيات الفاتحة (المركز شفاف)
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha * 0.42;
  ctx.strokeStyle = 'rgba(20, 8, 4, 0.9)';
  ctx.lineWidth = Math.max(4, r * 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // حلقة النار الخارجية المشبعة
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.85;
  ctx.strokeStyle = '#ff460a';
  ctx.lineWidth = Math.max(3, r * 0.1);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // قوسان داخليان دافئان يتحركان بعكس الاتجاه
  ctx.rotate(time * 1.8);
  ctx.strokeStyle = '#ffbe3c';
  ctx.lineWidth = Math.max(1.8, r * 0.048);
  ctx.setLineDash([ringR * 0.65, ringR * 0.42]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(-time * 3.1);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = Math.max(1.2, r * 0.025);
  ctx.setLineDash([ringR * 0.28, ringR * 0.62]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR * 1.04, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // توهج موضعي خفيف على حافة الحلقة فقط للحفاظ على شفافية المركز
  for (let i = 0; i < 3; i++) {
    const ang = time * 1.5 + (i * Math.PI * 2) / 3;
    const gx = x + Math.cos(ang) * ringR;
    const gy = y + Math.sin(ang) * ringR;
    drawSprite(ctx, SPRITES.fireEmber, gx, gy, Math.max(6, r * 0.28), alpha * 0.52, true);
  }

  // جمرات تصعد حول الحلقة البرتقالية
  if (pool && Math.random() < 0.45 * alpha) {
    const ang = Math.random() * Math.PI * 2;
    const spawnR = ringR * (0.94 + Math.random() * 0.14);
    pool.spawn({
      x: x + Math.cos(ang) * spawnR,
      y: y + Math.sin(ang) * spawnR,
      vx: (Math.random() - 0.5) * 28,
      vy: -(42 + Math.random() * 58),
      maxLife: 0.42 + Math.random() * 0.34,
      size: Math.max(4, r * 0.18),
      sprite: SPRITES.fireEmber,
      gravity: -22
    });
  }
}

function drawLightningArc(ctx, x, y, ringR, startAngle, span, segs, seedBase, alpha) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = startAngle + span * t;
    const jitter = (i === 0 || i === segs)
      ? 0
      : (pseudoRand(seedBase + i * 5.7) - 0.5) * ringR * 0.34;
    const rr = ringR + jitter;
    pts.push({ x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr });
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // طبقة داكنة رفيعة لزيادة التباين فوق الخلفيات الفاتحة
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha * 0.45;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(4.5, ringR * 0.11);
  ctx.beginPath();
  pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  // هالة زرقاء كهربائية
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.88;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(3.2, ringR * 0.08);
  ctx.stroke();

  // طبقة صفراء ساخنة
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = Math.max(2, ringR * 0.045);
  ctx.stroke();

  // قلب أبيض
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1, ringR * 0.02);
  ctx.stroke();
  ctx.restore();

  return pts;
}

function drawLightningAura(ctx, x, y, r, time, alpha, pool) {
  // يتغير شكل الأقواس كل 60ms بالضبط
  const step = Math.floor(time / 0.06);
  const ringR = r * 1.02;

  for (let i = 0; i < 3; i++) {
    const seed = step * 31 + i * 17;
    const baseAngle = (i * Math.PI * 2) / 3 + (pseudoRand(seed) - 0.5) * 0.45;
    const span = 0.72 + pseudoRand(seed + 3.9) * 0.65;
    const arcAlpha = alpha * (0.72 + pseudoRand(seed + 9.2) * 0.28);
    const pts = drawLightningArc(ctx, x, y, ringR, baseAngle, span, 6, seed + 11, arcAlpha);

    // ومضة توهج صغيرة على طرف أحد الأقواس
    const mid = pts[3];
    drawSprite(ctx, SPRITES.lightning, mid.x, mid.y, Math.max(7, r * 0.26), arcAlpha * 0.65, true);
  }

  if (pool && Math.random() < 0.22 * alpha) {
    const ang = Math.random() * Math.PI * 2;
    pool.spawn({
      x: x + Math.cos(ang) * ringR,
      y: y + Math.sin(ang) * ringR,
      vx: Math.cos(ang) * (25 + Math.random() * 35),
      vy: Math.sin(ang) * (25 + Math.random() * 35),
      maxLife: 0.16 + Math.random() * 0.12,
      size: Math.max(4, r * 0.16),
      sprite: SPRITES.lightning
    });
  }
}

function drawIceAura(ctx, x, y, r, time, alpha, pool) {
  const ringR = r * 1.02;

  // حلقة صقيع دقيقة جداً لتحديد المسار دون حجب اليد
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha * 0.35;
  ctx.strokeStyle = '#0e7490';
  ctx.lineWidth = Math.max(2, r * 0.045);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.65;
  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = Math.max(1.2, r * 0.025);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // خمس بلورات حادة تدور ببطء
  const crystalLen = Math.max(10, r * 0.34);
  const crystalW = Math.max(4, r * 0.12);
  for (let i = 0; i < 5; i++) {
    const ang = time * 0.55 + (i * Math.PI * 2) / 5;
    const cx = x + Math.cos(ang) * ringR;
    const cy = y + Math.sin(ang) * ringR;

    drawSprite(ctx, SPRITES.ice, cx, cy, crystalLen * 0.85, alpha * 0.45, true);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang + Math.PI * 0.5);
    ctx.globalAlpha = alpha * 0.92;
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = '#0e7490';

    // الوجه الفاتح
    ctx.fillStyle = 'rgba(236, 254, 255, 0.92)';
    ctx.beginPath();
    ctx.moveTo(0, -crystalLen * 0.62);
    ctx.lineTo(-crystalW, 0);
    ctx.lineTo(0, crystalLen * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // الوجه المشبع
    ctx.fillStyle = 'rgba(103, 232, 249, 0.86)';
    ctx.beginPath();
    ctx.moveTo(0, -crystalLen * 0.62);
    ctx.lineTo(crystalW, 0);
    ctx.lineTo(0, crystalLen * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // خط لمعان أبيض في المنتصف
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -crystalLen * 0.56);
    ctx.lineTo(0, crystalLen * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  // رذاذ صقيع خفيف
  if (pool && Math.random() < 0.28 * alpha) {
    const ang = Math.random() * Math.PI * 2;
    pool.spawn({
      x: x + Math.cos(ang) * (ringR + (Math.random() - 0.5) * r * 0.14),
      y: y + Math.sin(ang) * (ringR + (Math.random() - 0.5) * r * 0.14),
      vx: Math.cos(ang) * 14 + (Math.random() - 0.5) * 18,
      vy: 14 + Math.random() * 24,
      maxLife: 0.48 + Math.random() * 0.34,
      size: Math.max(3, r * 0.16),
      sprite: SPRITES.ice
    });
  }
}

function drawArcaneRuneRing(ctx, x, y, ringR, angle, runeCount, color, alpha, cw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // حد داكن رفيع للوضوح فوق الخلفية الفاتحة
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha * 0.42;
  ctx.strokeStyle = 'rgba(46, 16, 101, 0.9)';
  ctx.lineWidth = Math.max(3.5, ringR * 0.09);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // الحلقة المضيئة
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.88;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.8, ringR * 0.042);
  ctx.setLineDash([ringR * 0.48, ringR * 0.18]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // علامات رونية حادة على محيط الحلقة
  const tick = Math.max(4, ringR * 0.11);
  ctx.lineWidth = Math.max(1.4, ringR * 0.03);
  for (let i = 0; i < runeCount; i++) {
    const a = (i * Math.PI * 2) / runeCount;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    if (i % 2 === 0) {
      ctx.moveTo(ringR - tick * 0.45, 0);
      ctx.lineTo(ringR + tick * 0.45, 0);
      ctx.moveTo(ringR, -tick * 0.35);
      ctx.lineTo(ringR + tick * 0.25, tick * 0.35);
    } else {
      const s = tick * 0.34;
      ctx.moveTo(ringR, -s);
      ctx.lineTo(ringR + s * (cw ? 1 : -1), 0);
      ctx.lineTo(ringR, s);
      ctx.lineTo(ringR - s * (cw ? 1 : -1), 0);
      ctx.closePath();
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawArcaneAura(ctx, x, y, r, time, alpha, pool) {
  // حلقتان رونيتان تدوران متعاكستين حول كف فارغ
  drawArcaneRuneRing(ctx, x, y, r * 0.94, time * 1.1, 8, '#f5d0fe', alpha, true);
  drawArcaneRuneRing(ctx, x, y, r * 1.12, -time * 0.85, 10, '#9333ea', alpha * 0.92, false);

  // ومضة خافتة على نقطتين متقابلتين على الحلقة الخارجية
  for (let i = 0; i < 2; i++) {
    const ang = -time * 0.85 + i * Math.PI;
    drawSprite(
      ctx,
      SPRITES.arcane,
      x + Math.cos(ang) * r * 1.12,
      y + Math.sin(ang) * r * 1.12,
      Math.max(6, r * 0.26),
      alpha * 0.55,
      true
    );
  }

  // جسيمات تنجذب نحو محيط الحلقة (لا تطمس منتصف اليد)
  if (pool && Math.random() < 0.24 * alpha) {
    const ang = Math.random() * Math.PI * 2;
    const outerR = r * 1.38;
    const targetR = r * 1.02;
    pool.spawn({
      x: x + Math.cos(ang) * outerR,
      y: y + Math.sin(ang) * outerR,
      vx: 0,
      vy: 0,
      maxLife: 0.34 + Math.random() * 0.16,
      size: Math.max(3.5, r * 0.15),
      sprite: SPRITES.arcane,
      attractX: x + Math.cos(ang) * targetR,
      attractY: y + Math.sin(ang) * targetR,
      attractForce: 320
    });
  }
}

export function drawAura(ctx, { x, y, radius, time, spell, alpha, pool }) {
  if (!ctx || radius <= 1 || alpha <= 0.01) return;
  const a = Math.min(1, Math.max(0, alpha));

  if (spell === 'fire') {
    drawFireAura(ctx, x, y, radius, time, a, pool);
  } else if (spell === 'lightning') {
    drawLightningAura(ctx, x, y, radius, time, a, pool);
  } else if (spell === 'ice') {
    drawIceAura(ctx, x, y, radius, time, a, pool);
  } else if (spell === 'arcane') {
    drawArcaneAura(ctx, x, y, radius, time, a, pool);
  }
}