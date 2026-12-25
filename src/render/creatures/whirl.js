// «زوبعة» (Whirl): دوامة رمل وبرق ضيقة من أسفل لا تتوقف عن الدوران.
// state: 'spawn' | 'idle' | 'windup' | 'hurt' | 'dying'
import { pseudoRand, glow, poly, drawArm, drawBolt, computePose } from './rig.js';

export function drawWhirl(ctx, { x, y, size, time, state = 'idle', progress = 0 }) {
  const pose = computePose(state, progress);
  if (pose.alpha <= 0.01) return;

  const s = size * (0.7 + 0.3 * pose.spawn) * (1 + pose.charge * 0.08);
  const spin = time * (5.5 + pose.charge * 7.5 + pose.dying * 3.5);
  const boltStep = Math.floor(time / 0.06);
  const rim = pose.hurt > 0.4 ? '#ffffff' : '#38bdf8';
  const lw = Math.max(1.6, s * 0.036);

  ctx.save();
  ctx.globalAlpha = pose.alpha;
  ctx.translate(x + pose.shakeX * s, y + pose.dying * s * 0.32);
  ctx.scale(1 + pose.dying * 0.45, 1 - pose.dying * 0.35);

  glow(ctx, 0, -s * 0.25, s * (1.5 + pose.charge * 0.4), '56,189,248', 0.24 + pose.charge * 0.28);

  for (let i = 0; i < 8; i++) {
    const f = i / 7;
    const ry = s * (1.02 - f * 1.15);
    const rx = s * (0.1 + Math.pow(f, 1.35) * 0.56);
    const sway = Math.sin(spin * 0.8 + i * 1.1) * s * 0.065;
    ctx.save();
    ctx.translate(sway, ry);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(38,29,18,0.86)' : 'rgba(20,28,44,0.84)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, rx * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = i % 2 === 0 ? '#fde047' : '#38bdf8';
    ctx.lineWidth = Math.max(1.3, s * 0.032);
    ctx.setLineDash([rx * 0.8, rx * 0.42]);
    ctx.lineDashOffset = -spin * rx * 0.45 * (i % 2 === 0 ? 1 : -1.2);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, rx * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < 10; i++) {
    const h = (i / 10 + time * 0.2) % 1;
    const ang = spin * (1.05 + (i % 3) * 0.25) + i * 1.9;
    const rOrb = s * (0.18 + Math.pow(h, 1.1) * 0.68);
    const px = Math.cos(ang) * rOrb;
    const py = s * (0.98 - h * 1.55) + Math.sin(ang) * rOrb * 0.16;
    poly(ctx, [
      [px, py - s * 0.048], [px + s * 0.04, py], [px, py + s * 0.04], [px - s * 0.032, py]
    ], i % 3 === 0 ? '#fde047' : '#d6b47c', '#1c1917', 1);
  }

  const bob = Math.sin(time * 3.4) * s * 0.04;
  ctx.save();
  ctx.translate(0, -s * 0.34 + bob);
  ctx.rotate(Math.sin(spin * 0.45) * 0.05 + pose.recoil * 0.8);

  for (const side of [-1, 1]) {
    const raise = -pose.charge * s * 0.28 + Math.sin(time * 4 + side) * s * 0.05;
    drawArm(ctx,
      side * s * 0.28, -s * 0.14,
      side * s * 0.56, -s * 0.06 + raise * 0.6,
      side * s * 0.48, -s * 0.28 + raise,
      s * 0.115, '#111827', rim, lw
    );
  }

  poly(ctx, [
    [-s * 0.32, -s * 0.2], [s * 0.32, -s * 0.2], [s * 0.18, s * 0.22], [-s * 0.18, s * 0.22]
  ], '#111827', rim, lw);

  poly(ctx, [
    [-s * 0.18, -s * 0.46], [-s * 0.26, -s * 0.72], [-s * 0.08, -s * 0.56],
    [0, -s * 0.68], [s * 0.08, -s * 0.56], [s * 0.26, -s * 0.72], [s * 0.18, -s * 0.46], [0, -s * 0.26]
  ], '#0f172a', rim, lw);

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * s * 0.085, -s * 0.44);
    ctx.rotate(-side * 0.35);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.062, s * 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const boltCount = pose.charge > 0.05 ? 4 : 2;
  for (let b = 0; b < boltCount; b++) {
    const seed = boltStep * 29 + b * 17;
    const side = b % 2 === 0 ? -1 : 1;
    drawBolt(
      ctx,
      side * s * (0.14 + pseudoRand(seed) * 0.15), s * (0.7 - pseudoRand(seed + 3) * 0.5),
      side * s * (0.44 + pseudoRand(seed + 5) * 0.28), -s * (0.3 + pseudoRand(seed + 7) * 0.5),
      5, s * 0.22, seed + 11, 0.76 + pose.charge * 0.24
    );
  }

  if (pose.charge > 0.06) {
    ctx.strokeStyle = `rgba(253,224,71,${0.45 + pose.charge * 0.5})`;
    ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.beginPath();
    ctx.arc(0, -s * 0.42, s * (0.32 + pose.charge * 0.55), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
