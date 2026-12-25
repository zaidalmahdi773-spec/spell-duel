// «قَبَس» (روح اللهب الناضجة): تحريك هيكلي مباشر، أذرع بمخالب وذيل لهب متموج.
// state: 'spawn' | 'idle' | 'windup' | 'hurt' | 'dying'
import { glow, poly, drawArm, computePose } from './rig.js';

export function drawEmber(ctx, { x, y, size, time, state = 'idle', progress = 0 }) {
  const pose = computePose(state, progress);
  if (pose.alpha <= 0.01) return;

  const s = size * (0.68 + 0.32 * pose.spawn) * (1 + pose.charge * 0.09);
  const bob = Math.sin(time * 2.6) * s * 0.065 * (1 - pose.dying);
  const lean = pose.charge * 0.16 + pose.recoil * 0.9 + pose.dying * 0.42;
  const dropY = pose.dying * s * 0.42;
  const rim = pose.hurt > 0.4 ? '#ffffff' : '#ffbe3c';
  const lw = Math.max(1.5, s * 0.036);

  ctx.save();
  ctx.globalAlpha = pose.alpha;
  ctx.translate(x + pose.shakeX * s, y + bob + dropY);
  ctx.rotate(lean);

  glow(ctx, 0, -s * 0.05, s * (1.5 + pose.charge * 0.45), '255,95,20', 0.25 + pose.charge * 0.32);

  const tSway = (i) => Math.sin(time * 5.2 - i * 0.95) * s * (0.09 + i * 0.045);
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, s * 0.16);
  ctx.bezierCurveTo(-s * 0.3 + tSway(1), s * 0.56, -s * 0.22 + tSway(2), s * 0.92, tSway(3), s * 1.18);
  ctx.bezierCurveTo(s * 0.28 + tSway(2), s * 0.88, s * 0.3 + tSway(1), s * 0.52, s * 0.16, s * 0.16);
  ctx.closePath();
  const tailGrad = ctx.createLinearGradient(0, s * 0.16, 0, s * 1.18);
  tailGrad.addColorStop(0, '#210c0f');
  tailGrad.addColorStop(0.55, '#7c2d12');
  tailGrad.addColorStop(1, '#ff6a1a');
  ctx.fillStyle = tailGrad;
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = lw;
  ctx.stroke();

  const armSwing = Math.sin(time * 2.6) * s * 0.06;
  const leftUp = -pose.charge * s * 0.36 + pose.dying * s * 0.38;
  const rightThrust = pose.charge * s * 0.26;
  drawArm(ctx,
    -s * 0.28, -s * 0.32,
    -s * 0.54 - pose.charge * s * 0.1, -s * 0.06 + armSwing + leftUp * 0.5,
    -s * 0.44 - pose.charge * s * 0.16, s * 0.2 + armSwing + leftUp,
    s * 0.12, '#1f0b0f', rim, lw
  );
  drawArm(ctx,
    s * 0.28, -s * 0.32,
    s * 0.52 + rightThrust * 0.5, -s * 0.08 - armSwing - pose.charge * s * 0.16,
    s * 0.48 + rightThrust, s * 0.18 - armSwing - pose.charge * s * 0.28 + pose.dying * s * 0.3,
    s * 0.12, '#1f0b0f', rim, lw
  );

  poly(ctx, [
    [-s * 0.32, -s * 0.36],
    [s * 0.32, -s * 0.36],
    [s * 0.19, s * 0.22],
    [0, s * 0.32],
    [-s * 0.19, s * 0.22]
  ], '#1a0a0f', rim, lw);

  const beat = 1 + Math.sin(time * (6 + pose.charge * 18)) * 0.14;
  glow(ctx, 0, -s * 0.12, s * (0.25 + pose.charge * 0.42) * beat, '255,210,95', 0.92);
  poly(ctx, [
    [0, -s * 0.24 * beat], [s * 0.08 * beat, -s * 0.12],
    [0, s * 0.01 * beat], [-s * 0.08 * beat, -s * 0.12]
  ], '#fff7d6', '#ff6a1a', 1);

  const fWave = (k) => Math.sin(time * 9 + k * 2.1) * s * 0.06;
  poly(ctx, [
    [-s * 0.2, -s * 0.6],
    [-s * 0.26 + fWave(1), -s * 0.96],
    [-s * 0.08, -s * 0.78],
    [fWave(2), -s * 1.12 - pose.charge * s * 0.1],
    [s * 0.08, -s * 0.78],
    [s * 0.26 + fWave(3), -s * 0.94],
    [s * 0.2, -s * 0.6],
    [0, -s * 0.38]
  ], '#260d0f', rim, lw);

  const eyeOpen = pose.dying > 0.45 ? 0.2 : 1;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * s * 0.09, -s * 0.6);
    ctx.rotate(-side * 0.34);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.065, s * 0.024 * eyeOpen, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (pose.charge > 0.06) {
    ctx.strokeStyle = `rgba(255,190,60,${0.4 + pose.charge * 0.55})`;
    ctx.lineWidth = Math.max(1.8, s * 0.038);
    ctx.beginPath();
    ctx.arc(0, -s * 0.12, s * (0.32 + pose.charge * 0.5), 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < 8; i++) {
    const life = (time * (0.55 + i * 0.04) + i * 0.13) % 1;
    ctx.globalAlpha = pose.alpha * (1 - life);
    ctx.fillStyle = i % 2 === 0 ? '#ffbe3c' : '#ff460a';
    ctx.beginPath();
    ctx.arc(Math.sin(i * 6.4 + time * 2) * s * 0.68, s * 0.7 - life * s * 1.9, s * 0.032 * (1 - life * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
