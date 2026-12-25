// دوال رسم أساسية على الـ canvas فقط: الكرة، الدرع، الهدف، وهيكل اليد.
import { SPELLS } from '../game/spells.js';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

export function drawSpellOrb(ctx, x, y, radius, time, spellId) {
  const sp = SPELLS[spellId] || SPELLS.fire;
  const grad = ctx.createRadialGradient(x, y, radius * 0.08, x, y, radius * 2.15);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, sp.colorA);
  grad.addColorStop(0.62, sp.colorB);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * (spellId === 'arcane' ? -3.5 : 5));
  ctx.strokeStyle = sp.colorA;
  ctx.lineWidth = Math.max(1.5, radius * 0.11);

  if (spellId === 'ice') {
    // Frost diamond crystal ring
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i;
      const px = Math.cos(a) * radius * 1.25;
      const py = Math.sin(a) * radius * 1.25;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.setLineDash([radius * 0.55, radius * 0.4]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawShield(ctx, x, y, radius, time) {
  ctx.save();
  ctx.translate(x, y);
  const grad = ctx.createRadialGradient(0, 0, radius * 0.25, 0, 0, radius);
  grad.addColorStop(0, 'rgba(56,189,248,0.08)');
  grad.addColorStop(0.78, 'rgba(56,189,248,0.26)');
  grad.addColorStop(1, 'rgba(186,230,253,0.65)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(125,211,252,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(time * 1.5);
  ctx.strokeStyle = 'rgba(224,242,254,0.82)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    const px = Math.cos(a) * radius * 0.78;
    const py = Math.sin(a) * radius * 0.78;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function drawTarget(ctx, target, width, height, time) {
  const tx = target.x * width;
  const ty = target.y * height;
  const r = Math.min(width, height) * 0.085;
  const hitScale = target.hit ? 1.18 : 1;
  const slowed = target.slowed;

  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(hitScale, hitScale);
  const pulse = 1 + Math.sin(time * (slowed ? 2 : 4)) * 0.06;
  ctx.strokeStyle = target.hit
    ? '#ffd166'
    : slowed ? 'rgba(103,232,249,0.95)' : 'rgba(248,113,113,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-r * 1.25, 0); ctx.lineTo(-r * 0.7, 0);
  ctx.moveTo(r * 0.7, 0); ctx.lineTo(r * 1.25, 0);
  ctx.moveTo(0, -r * 1.25); ctx.lineTo(0, -r * 0.7);
  ctx.moveTo(0, r * 0.7); ctx.lineTo(0, r * 1.25);
  ctx.stroke();

  ctx.fillStyle = slowed ? '#67e8f9' : 'rgba(239,68,68,0.8)';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// points: 21 نقطة بالبكسل جاهزة للرسم.
export function drawHandSkeleton(ctx, points, gesture) {
  const sp = SPELLS[gesture];
  ctx.save();
  ctx.strokeStyle = sp ? sp.colorB : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.beginPath();
    ctx.moveTo(points[a].x, points[a].y);
    ctx.lineTo(points[b].x, points[b].y);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
