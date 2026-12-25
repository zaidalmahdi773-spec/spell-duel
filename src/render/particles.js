// الجسيمات والنصوص الطافية والصواعق. حالة رسم فقط، بلا منطق لعبة.
export function createParticleField() {
  const particles = [];
  const floatTexts = [];
  const bolts = [];

  function spawn(x, y, count, colorA, colorB, speed = 130, size = 5) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.3 + Math.random() * 0.85) * speed;
      particles.push({
        x, y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        life: 1,
        decay: 1.4 + Math.random() * 1.4,
        size: size * (0.5 + Math.random() * 0.8),
        color: Math.random() > 0.45 ? colorA : colorB
      });
    }
  }

  function addFloatText(x, y, text, color) {
    floatTexts.push({ x, y, text, color, life: 1 });
  }

  function addBolt(pts) {
    bolts.push({ pts, life: 1 });
  }

  function clear() {
    particles.length = 0;
    floatTexts.length = 0;
    bolts.length = 0;
  }

  function drawBolts(ctx, dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt * 4.2;
      if (b.life <= 0) { bolts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 8;
      ctx.beginPath();
      b.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawFloaters(ctx, dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= pt.decay * dt;
      if (pt.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.y -= 48 * dt;
      ft.life -= dt * 1.1;
      if (ft.life <= 0) { floatTexts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  return { spawn, addFloatText, addBolt, clear, drawBolts, drawFloaters };
}
