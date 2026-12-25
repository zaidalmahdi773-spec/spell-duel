// أدوات رسم وتحريك هيكلي مشتركة لكل الكائنات (Canvas 2D نقي).
// بدون shadowBlur وبدون ctx.filter — 60fps على الهواتف.

export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export function pseudoRand(seed) {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return v - Math.floor(v);
}

export function glow(ctx, x, y, r, rgb, alpha) {
  if (r <= 0.5 || alpha <= 0.01) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function poly(ctx, pts, fill, stroke, lw = 1.6) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}

export function drawArm(ctx, shoulderX, shoulderY, elbowX, elbowY, handX, handY, thickness, fill, rim, lw) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rim;
  ctx.lineWidth = thickness + lw * 1.4;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(elbowX, elbowY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  ctx.strokeStyle = fill;
  ctx.lineWidth = thickness;
  ctx.stroke();

  const ang = Math.atan2(handY - elbowY, handX - elbowX);
  ctx.fillStyle = rim;
  for (let c = -1; c <= 1; c++) {
    const ca = ang + c * 0.42;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(handX + Math.cos(ca) * thickness * 1.45, handY + Math.sin(ca) * thickness * 1.45);
    ctx.lineTo(handX + Math.cos(ca + 0.18) * thickness * 0.4, handY + Math.sin(ca + 0.18) * thickness * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawBolt(ctx, x1, y1, x2, y2, segs, jitter, seedBase, alpha) {
  const pts = [{ x: x1, y: y1 }];
  for (let i = 1; i < segs; i++) {
    const f = i / segs;
    pts.push({
      x: x1 + (x2 - x1) * f + (pseudoRand(seedBase + i * 3.7) - 0.5) * jitter,
      y: y1 + (y2 - y1) * f + (pseudoRand(seedBase + i * 7.1) - 0.5) * jitter * 0.45
    });
  }
  pts.push({ x: x2, y: y2 });

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha * 0.45;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.92;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function computePose(state, progress) {
  const p = Math.min(1, Math.max(0, progress));
  const spawn = state === 'spawn' ? easeOut(p) : 1;
  const dying = state === 'dying' ? easeOut(p) : 0;
  const charge = state === 'windup' ? Math.sin(p * Math.PI * 0.5) : 0;
  const hurt = state === 'hurt' ? (1 - p) : 0;
  const alpha = state === 'spawn' ? spawn : state === 'dying' ? (1 - dying * 0.92) : 1;
  const shakeX = hurt * Math.sin(p * 42) * 0.12;
  const recoil = hurt * -0.14;
  return { p, spawn, dying, charge, hurt, alpha, shakeX, recoil };
}
