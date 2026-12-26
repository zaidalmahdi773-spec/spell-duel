// علامات عالم الاستكشاف على الشاشة: بوابة، وحوش، صناديق، أحاجي، عناصر. رسم فقط.
const COLORS = {
  monster: '#f87171', chest: '#fbbf24', puzzle: '#c084fc', item: '#67e8f9', portal: '#4ade80', seal: '#93c5fd'
};
const ARABIC_DIGITS = ['٠', '١', '٢', '٣'];

export function drawMarkers(ctx, markers, time) {
  if (!Array.isArray(markers)) return;
  for (const m of markers) {
    if (!m || m.engaged) continue;
    const color = m.kind === 'portal' && m.locked ? '#64748b' : (COLORS[m.kind] || '#fff');
    const r = m.size * 0.5;
    const pulse = 1 + Math.sin(time * 3 + m.id) * 0.06;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(pulse, pulse);
    ctx.globalAlpha = 0.92;
    // هالة خفيفة داكنة ثم الرمز
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.8);
    glow.addColorStop(0, color); glow.addColorStop(0.45, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.95;

    if (m.kind === 'portal') {
      ctx.lineWidth = Math.max(3, r * 0.22);
      ctx.strokeStyle = color;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, r * (1 - i * 0.3), time * 0.8 + i, time * 0.8 + i + Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    } else if (m.kind === 'chest') {
      ctx.fillStyle = '#3b2a12';
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.beginPath(); ctx.rect(-r * 0.8, -r * 0.55, r * 1.6, r * 1.1); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.1); ctx.lineTo(r * 0.8, -r * 0.1); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.16, 0, Math.PI * 2); ctx.fill();
    } else if (m.kind === 'puzzle') {
      ctx.fillStyle = 'rgba(88, 28, 135, 0.75)';
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.fill();
    } else if (m.kind === 'item') {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(r * 0.55, 0); ctx.lineTo(0, r * 0.8); ctx.lineTo(-r * 0.55, 0); ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.6; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.45); ctx.lineTo(r * 0.22, 0); ctx.lineTo(0, r * 0.2); ctx.lineTo(-r * 0.22, 0); ctx.closePath(); ctx.fill();
    } else {
      // وحش/ختم محروس: مثلث تحذير
      ctx.fillStyle = 'rgba(127, 29, 29, 0.65)';
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.95, r * 0.8); ctx.lineTo(-r * 0.95, r * 0.8); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, r * 0.25, r * 0.14, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // شارة رقم الختم فوق الكائنات المحروسة
    if (m.seal !== undefined && m.seal !== null && m.kind !== 'portal') {
      ctx.save();
      ctx.translate(m.x + r * 0.7, m.y - r * 0.9);
      ctx.fillStyle = 'rgba(10, 12, 24, 0.82)';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = COLORS.seal; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = COLORS.seal; ctx.font = `bold ${Math.max(10, r * 0.55)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ARABIC_DIGITS[m.seal] || '', 0, 1);
      ctx.restore();
    }
  }
}
