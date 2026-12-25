// «المارد الزعيم» (Marid): أكتاف عريضة وتاج قرون، يتلوّن قلبه وحافته حسب element ('fire'|'ice'|'lightning').
// state: 'spawn' | 'idle' | 'windup' | 'hurt' | 'dying'
import { glow, poly, drawArm, computePose } from './rig.js';

const EL_PAL = {
  fire: { rim: '#ffbe3c', deep: '#ff460a', rgb: '255,115,28', core: '#fff3c4', body: '#1f0c0d' },
  ice: { rim: '#ecfeff', deep: '#67e8f9', rgb: '103,232,249', core: '#ecfeff', body: '#091a28' },
  lightning: { rim: '#fde047', deep: '#38bdf8', rgb: '253,224,71', core: '#fef9c3', body: '#11162c' }
};

export function drawMarid(ctx, { x, y, size, time, state = 'idle', progress = 0, element = 'fire' }) {
  const pose = computePose(state, progress);
  if (pose.alpha <= 0.01) return;

  const pal = EL_PAL[element] || EL_PAL.fire;
  const s = size * (0.72 + 0.28 * pose.spawn) * (1 + pose.charge * 0.1);
  const bob = Math.sin(time * 1.7) * s * 0.036 * (1 - pose.dying);
  const dropY = pose.dying * s * 0.4;
  const rim = pose.hurt > 0.4 ? '#ffffff' : pal.rim;
  const lw = Math.max(1.9, s * 0.04);

  ctx.save();
  ctx.globalAlpha = pose.alpha;
  ctx.translate(x + pose.shakeX * s, y + bob + dropY);
  ctx.rotate(pose.recoil * 0.65 + pose.dying * 0.16);

  glow(ctx, 0, -s * 0.12, s * (1.85 + pose.charge * 0.45), pal.rgb, 0.26 + pose.charge * 0.34);

  const wave = Math.sin(time * 3.1) * s * 0.09;
  ctx.beginPath();
  ctx.moveTo(wave, s * 1.18);
  ctx.bezierCurveTo(-s * 0.28 + wave, s * 0.72, -s * 0.56, s * 0.38, -s * 0.44, -s * 0.02);
  ctx.lineTo(s * 0.44, -s * 0.02);
  ctx.bezierCurveTo(s * 0.56, s * 0.38, s * 0.28 + wave, s * 0.72, wave, s * 1.18);
  ctx.closePath();
  ctx.fillStyle = pal.body;
  ctx.fill();
  ctx.strokeStyle = pal.deep;
  ctx.lineWidth = lw;
  ctx.stroke();

  for (const side of [-1, 1]) {
    const swing = Math.sin(time * 1.7 + side) * s * 0.035;
    const lift = -pose.charge * s * 0.54 + pose.dying * s * 0.36;
    drawArm(ctx,
      side * s * 0.48, -s * 0.42,
      side * s * 0.88, -s * 0.08 + swing + lift * 0.65,
      side * s * 0.78, s * 0.34 + swing + lift,
      s * 0.2, pal.body, rim, lw
    );
    poly(ctx, [
      [side * s * 0.32, -s * 0.62],
      [side * s * 0.88, -s * 0.7],
      [side * s * 0.82, -s * 0.34],
      [side * s * 0.44, -s * 0.26]
    ], pal.body, rim, lw);
  }

  poly(ctx, [
    [-s * 0.52, -s * 0.54], [0, -s * 0.76], [s * 0.52, -s * 0.54],
    [s * 0.36, s * 0.08], [0, s * 0.24], [-s * 0.36, s * 0.08]
  ], pal.body, rim, lw * 1.1);

  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * s * 0.12, -s * 0.74);
    ctx.quadraticCurveTo(side * s * 0.46, -s * 0.96, side * s * 0.58, -s * 1.28);
    ctx.quadraticCurveTo(side * s * 0.26, -s * 0.94, side * s * 0.24, -s * 0.64);
    ctx.closePath();
    ctx.fillStyle = pal.body;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = lw * 0.9;
    ctx.stroke();
  }
  poly(ctx, [[-s * 0.07, -s * 0.78], [0, -s * 1.18], [s * 0.07, -s * 0.78]], pal.body, rim, lw * 0.8);

  ctx.strokeStyle = pal.deep;
  ctx.lineWidth = Math.max(1.4, s * 0.026);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.14); ctx.lineTo(-s * 0.4, -s * 0.42);
  ctx.moveTo(0, -s * 0.14); ctx.lineTo(s * 0.4, -s * 0.42);
  ctx.moveTo(0, -s * 0.14); ctx.lineTo(-s * 0.26, s * 0.18);
  ctx.moveTo(0, -s * 0.14); ctx.lineTo(s * 0.26, s * 0.18);
  ctx.stroke();

  const beat = 1 + Math.sin(time * (4.5 + pose.charge * 18)) * 0.15;
  glow(ctx, 0, -s * 0.14, s * (0.32 + pose.charge * 0.52) * beat, pal.rgb, 0.95);
  poly(ctx, [
    [0, -s * 0.14 - s * 0.16 * beat], [s * 0.12 * beat, -s * 0.14],
    [0, -s * 0.14 + s * 0.16 * beat], [-s * 0.12 * beat, -s * 0.14]
  ], pal.core, pal.deep, 1.2);

  if (pose.charge > 0.05) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(2, s * 0.042);
    ctx.beginPath();
    ctx.arc(0, -s * 0.14, s * (0.36 + pose.charge * 0.62), 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * s * 0.14, -s * 0.58);
    ctx.rotate(-side * 0.28);
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.085, s * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = pal.rim;
  for (let i = 0; i < 8; i++) {
    const life = (time * (0.4 + i * 0.03) + i * 0.125) % 1;
    ctx.globalAlpha = pose.alpha * (1 - life);
    ctx.beginPath();
    ctx.arc(Math.sin(i * 6.5 + time * 1.6) * s * 0.9, s * 0.68 - life * s * 2.0, s * 0.035 * (1 - life * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
