// جني صقيع (Frost): بطيء وثقيل، شظايا حادة متحركة، وعين واحدة طولية.
// state: 'spawn' | 'idle' | 'windup' | 'hurt' | 'dying'
import { glow, poly, drawArm, computePose } from './rig.js';

export function drawFrost(ctx, { x, y, size, time, state = 'idle', progress = 0 }) {
  const pose = computePose(state, progress);
  if (pose.alpha <= 0.01) return;

  const s = size * (0.72 + 0.28 * pose.spawn) * (1 + pose.charge * 0.08);
  const bob = Math.sin(time * 1.2) * s * 0.038 * (1 - pose.dying);
  const dropY = pose.dying * s * 0.36;
  const spread = pose.charge * s * 0.18 + pose.dying * s * 0.22;
  const rim = pose.hurt > 0.4 ? '#ffffff' : '#ecfeff';
  const lw = Math.max(1.6, s * 0.038);

  ctx.save();
  ctx.globalAlpha = pose.alpha;
  ctx.translate(x + pose.shakeX * s, y + bob + dropY);
  ctx.rotate(pose.recoil * 0.7 + pose.dying * -0.18);

  glow(ctx, 0, -s * 0.08, s * (1.5 + pose.charge * 0.35), '103,232,249', 0.24 + pose.charge * 0.28);

  for (const side of [-1, 1]) {
    const swing = Math.sin(time * 1.2 + side) * s * 0.035;
    const lift = -pose.charge * s * 0.28 + pose.dying * s * 0.32;
    drawArm(ctx,
      side * s * 0.34, -s * 0.28,
      side * (s * 0.62 + spread * 0.6), -s * 0.02 + swing + lift * 0.5,
      side * (s * 0.56 + spread * 0.9), s * 0.34 + swing + lift,
      s * 0.17, '#091f30', '#67e8f9', lw
    );
    const py = -s * 0.54 + Math.sin(time * 1.1 + side * 1.5) * s * 0.03 - pose.charge * s * 0.08;
    poly(ctx, [
      [side * (s * 0.26 + spread), py - s * 0.08],
      [side * (s * 0.78 + spread), py - s * 0.26],
      [side * (s * 0.66 + spread), py + s * 0.2],
      [side * (s * 0.32 + spread), py + s * 0.14]
    ], '#0d2b40', rim, lw);
  }

  poly(ctx, [
    [0, -s * 1.02], [s * 0.22, -s * 0.68], [s * 0.4, -s * 0.32],
    [s * 0.28, s * 0.34], [0, s * 1.08], [-s * 0.28, s * 0.34],
    [-s * 0.4, -s * 0.32], [-s * 0.22, -s * 0.68]
  ], '#081724', rim, lw * 1.1);

  ctx.strokeStyle = 'rgba(103,232,249,0.58)';
  ctx.lineWidth = Math.max(1.2, s * 0.022);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.98); ctx.lineTo(0, s * 1.02);
  ctx.moveTo(-s * 0.38, -s * 0.3); ctx.lineTo(0, -s * 0.08); ctx.lineTo(s * 0.38, -s * 0.3);
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const ang = time * 0.55 + (i * Math.PI * 2) / 6;
    const cx = Math.cos(ang) * s * (0.82 + pose.charge * 0.15);
    const cy = Math.sin(ang) * s * 0.34 + s * 0.08;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    poly(ctx, [[0, -s * 0.1], [s * 0.045, 0], [0, s * 0.1], [-s * 0.045, 0]], '#ecfeff', '#0e7490', 1);
    ctx.restore();
  }

  const beat = 1 + Math.sin(time * (4 + pose.charge * 16)) * 0.12;
  glow(ctx, 0, s * 0.1, s * (0.24 + pose.charge * 0.44) * beat, '236,254,255', 0.92);
  poly(ctx, [
    [0, s * (0.1 - 0.12 * beat)], [s * 0.08 * beat, s * 0.1],
    [0, s * (0.1 + 0.12 * beat)], [-s * 0.08 * beat, s * 0.1]
  ], '#ecfeff', '#0e7490', 1);

  const eyeH = pose.dying > 0.4 ? 0.25 : 1 + pose.charge * 0.25;
  glow(ctx, 0, -s * 0.46, s * 0.26, '103,232,249', 0.85);
  ctx.fillStyle = '#ecfeff';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.46, s * 0.056, s * 0.2 * eyeH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#082f49';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.46, s * 0.018, s * 0.11 * eyeH, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pose.charge > 0.06) {
    ctx.strokeStyle = `rgba(236,254,255,${0.4 + pose.charge * 0.55})`;
    ctx.lineWidth = Math.max(1.8, s * 0.036);
    ctx.beginPath();
    ctx.arc(0, s * 0.1, s * (0.3 + pose.charge * 0.52), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
