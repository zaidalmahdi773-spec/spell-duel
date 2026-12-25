// مؤثر الدرع: قبة شبكة سداسية. تظهر خلال 120ms، تتموج عند الصد، وتخفت مع energy.
import { SPRITES, drawSprite } from './sprites.js';

function drawHex(ctx, cx, cy, hr, stroke, lw) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    const px = cx + Math.cos(a) * hr;
    const py = cy + Math.sin(a) * hr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
}

// state: 'charge' (ظهور 120ms) | 'out' (ثبات) | 'in' (تموج صد) | 'impact' (انهيار)
export function drawShield(ctx, { x, y, radius, time, phase, state, energy = 1 }) {
  let e = energy;
  let alpha = 1;
  let rScale = 1;

  if (state === 'charge') {
    const appear = Math.min(1, phase / 0.12);
    rScale = 0.25 + 0.75 * (1 - Math.pow(1 - appear, 3));
    alpha = appear;
  } else if (state === 'out') {
    rScale = 1 + Math.sin(time * 3) * 0.03;
  } else if (state === 'in') {
    const ripple = Math.sin(phase * Math.PI * 4) * (1 - phase);
    rScale = 1 + Math.abs(ripple) * 0.08;
    e = Math.min(e, 0.78);
  } else {
    e = Math.max(0, 1 - phase);
    alpha = e;
    rScale = 1 + phase * 0.22;
  }

  const r = radius * 1.15 * rScale;
  drawSprite(ctx, SPRITES.darkHalo, x, y, r * 1.35, 0.42 * alpha, false);
  drawSprite(ctx, SPRITES.shield, x, y, r * 1.25, 0.75 * alpha * (0.4 + 0.6 * e), true);

  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha * (0.35 + 0.65 * e);

  const cellR = r * 0.3;
  const spread = state === 'impact' ? phase * r * 0.55 : 0;
  const hexOffsets = [
    [0, 0],
    [0, -cellR * 1.72],
    [cellR * 1.5, -cellR * 0.86],
    [cellR * 1.5, cellR * 0.86],
    [0, cellR * 1.72],
    [-cellR * 1.5, cellR * 0.86],
    [-cellR * 1.5, -cellR * 0.86]
  ];
  hexOffsets.forEach(([ox, oy], idx) => {
    const d = Math.hypot(ox, oy) || 1;
    const sx = ox + (ox / d) * spread;
    const sy = oy + (oy / d) * spread;
    drawHex(ctx, sx, sy, cellR * 0.94, 'rgba(3, 105, 161, 0.55)', 2.8);
    drawHex(ctx, sx, sy, cellR * 0.94, idx === 0 ? '#e0f2fe' : '#38bdf8', 1.4);
  });

  if (state === 'in') {
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha * (1 - phase);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.2 + phase * 0.9), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
