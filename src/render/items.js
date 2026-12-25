// رسم مبسط للغنائم والصناديق والأحجار والمشاعل وبطاقات الآثار على الـ canvas.
import { RELIC_DEFS } from '../game/relics.js';

const LOOT_COLORS = {
  essence: { core: '#e9d5ff', glow: '192,132,252' },
  health: { core: '#bbf7d0', glow: '74,222,128' },
  mana: { core: '#bfdbfe', glow: '96,165,250' }
};
const ELEMENT_COLORS = {
  fire: '#ff8a3c',
  ice: '#7dd3fc',
  lightning: '#fde047'
};
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤'];

function glow(ctx, x, y, r, rgb, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// الغنائم: جوهر بنفسجي، كرة صحة خضراء، كرة طاقة زرقاء. progress = جمع اليد 0..1.
export function drawLoot(ctx, items, time) {
  for (const it of items || []) {
    const c = LOOT_COLORS[it.kind] || LOOT_COLORS.essence;
    const r = Math.max(8, it.radius || 14);
    const bob = Math.sin(time * 3 + it.id) * r * 0.14;
    const fade = it.age > 6500 ? Math.max(0.25, 1 - (it.age - 6500) / 1500) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    glow(ctx, it.x, it.y + bob, r * 2.1, c.glow, 0.4);
    if (it.kind === 'essence') {
      ctx.fillStyle = c.core;
      ctx.beginPath();
      ctx.moveTo(it.x, it.y + bob - r);
      ctx.lineTo(it.x + r * 0.72, it.y + bob);
      ctx.lineTo(it.x, it.y + bob + r);
      ctx.lineTo(it.x - r * 0.72, it.y + bob);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = c.core;
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (it.progress > 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(it.x, it.y, r * 1.35, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * it.progress);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawChest(ctx, p, time) {
  const s = p.size;
  const pulse = 0.7 + Math.sin(time * 4) * 0.3;
  glow(ctx, p.x, p.y, s * 2.1, '251,191,36', p.open ? 0.2 : 0.32 * pulse);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = '#3b2414';
  ctx.strokeStyle = '#f2b84b';
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.beginPath();
  ctx.rect(-s, -s * 0.15, s * 2, s * 1.05);
  ctx.fill();
  ctx.stroke();
  if (p.open) {
    ctx.save();
    ctx.translate(-s, -s * 0.15);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#4a2d18';
    ctx.beginPath();
    ctx.rect(0, -s * 0.62, s * 2, s * 0.62);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle = '#4a2d18';
    ctx.beginPath();
    ctx.rect(-s, -s * 0.78, s * 2, s * 0.66);
    ctx.fill();
    ctx.stroke();
  }
  const el = ELEMENT_COLORS[p.element] || '#ffd166';
  ctx.fillStyle = el;
  ctx.beginPath();
  ctx.arc(0, s * 0.28, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawRunes(ctx, p, time) {
  for (const st of p.stones) {
    const s = st.size;
    const el = ELEMENT_COLORS[st.element] || '#cbd5e1';
    glow(ctx, st.x, st.y, s * (st.lit ? 2.2 : 1.3), st.lit ? '251,191,36' : '148,163,184', st.lit ? 0.5 : 0.2);
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(Math.sin(time * 0.8 + st.index) * 0.05);
    ctx.fillStyle = st.lit ? el : '#1e293b';
    ctx.strokeStyle = st.lit ? '#ffffff' : '#94a3b8';
    ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.8, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // ترتيب التسلسل المطلوب فوق الأحجار
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(p.stones[0].size * 0.32)}px system-ui, sans-serif`;
  for (let i = 0; i < p.sequence.length; i++) {
    const st = p.stones[i];
    ctx.fillStyle = i < p.index ? '#4ade80' : '#e2e8f0';
    ctx.fillText(ARABIC_DIGITS[i + 1], st.x, st.y - st.size * 1.5);
  }
  ctx.restore();
}

function drawBraziers(ctx, p, time) {
  for (const b of p.braziers) {
    const s = b.size;
    const el = ELEMENT_COLORS[b.element] || '#ffd166';
    if (b.lit) glow(ctx, b.x, b.y - s * 0.5, s * 2.2, '251,146,60', 0.45 + Math.sin(time * 9 + b.index) * 0.12);
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath();
    ctx.moveTo(b.x - s * 0.55, b.y + s * 0.1);
    ctx.lineTo(b.x + s * 0.55, b.y + s * 0.1);
    ctx.lineTo(b.x + s * 0.32, b.y + s * 0.9);
    ctx.lineTo(b.x - s * 0.32, b.y + s * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (b.lit) {
      const fh = s * (0.9 + Math.sin(time * 11 + b.index) * 0.12);
      ctx.fillStyle = el;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + s * 0.1);
      ctx.quadraticCurveTo(b.x - s * 0.42, b.y - fh * 0.35, b.x, b.y - fh);
      ctx.quadraticCurveTo(b.x + s * 0.42, b.y - fh * 0.35, b.x, b.y + s * 0.1);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = el;
      ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.beginPath();
      ctx.arc(b.x, b.y - s * 0.25, s * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // عدد النقاط تحت المشعل يدل على ترتيب الإشعال
    ctx.fillStyle = b.lit ? '#4ade80' : '#f8fafc';
    const rr = Math.max(2.5, s * 0.075);
    for (let i = 0; i < b.dots; i++) {
      ctx.beginPath();
      ctx.arc(b.x + (i - (b.dots - 1) / 2) * rr * 3.2, b.y + s * 1.25, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawRelicCards(ctx, p, time) {
  const hover = p.hoverIndex;
  ctx.save();
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.fillRect(0, 0, p.width, p.height);
  for (let i = 0; i < p.cards.length; i++) {
    const c = p.cards[i];
    const active = hover === i;
    const def = RELIC_DEFS.find((r) => r.id === c.id) || { name: c.id, desc: '' };
    ctx.save();
    ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
    if (active) ctx.scale(1.04, 1.04);
    ctx.fillStyle = active ? '#312e81' : '#1e1b4b';
    ctx.strokeStyle = active ? '#f5d0fe' : '#a78bfa';
    ctx.lineWidth = active ? 4 : 2;
    ctx.beginPath();
    ctx.roundRect(-c.w / 2, -c.h / 2, c.w, c.h, Math.min(18, c.w * 0.12));
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5d0fe';
    ctx.font = `bold ${Math.round(Math.min(c.w * 0.14, 22))}px system-ui, sans-serif`;
    ctx.fillText(def.name, 0, -c.h * 0.18);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `${Math.round(Math.min(c.w * 0.11, 16))}px system-ui, sans-serif`;
    const words = def.desc.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 14) { lines.push(line.trim()); line = w; }
      else line += ' ' + w;
    }
    if (line.trim()) lines.push(line.trim());
    lines.slice(0, 3).forEach((ln, k) => ctx.fillText(ln, 0, c.h * 0.04 + k * c.h * 0.12));
    if (active && c.progress > 0) {
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(-c.w / 2 + 6, -c.h / 2 + 6, (c.w - 12) * c.progress, 8, 4);
      ctx.stroke();
    }
    ctx.restore();
  }
  // وميض خفيف خلف البطاقات
  const a = 0.12 + Math.sin(time * 2) * 0.04;
  ctx.fillStyle = `rgba(167,139,250,${a})`;
  ctx.fillRect(0, 0, p.width, p.height);
  ctx.restore();
}

// props: عناصر من frame.props (chest | runes | braziers | relic).
export function drawProps(ctx, props, time) {
  for (const p of props || []) {
    if (!p) continue;
    if (p.kind === 'chest') drawChest(ctx, p, time);
    else if (p.kind === 'runes') drawRunes(ctx, p, time);
    else if (p.kind === 'braziers') drawBraziers(ctx, p, time);
    else if (p.kind === 'relic') drawRelicCards(ctx, p, time);
  }
}
