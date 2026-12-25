// رسم غني للغنائم والصناديق والأحجار والمشاعل وبطاقات الآثار على الـ canvas.
// بنفس التوجه الفني للكائنات في sprite_creature_evolved.js: حدود داكنة واضحة، قلوب متوهجة، قراءة قوية على الفاتح والداكن.
// ممنوع: shadowBlur و ctx.filter والمكتبات الخارجية والـ emoji.
import { RELIC_DEFS } from '../game/relics.js';

const PALETTES = {
  fire:      { rgb: '255,150,40',  hex: '#ff9628', hot: '#fff4cf', deep: '#ff460a', dark: '#2a0f0a' },
  ice:       { rgb: '64,210,255',  hex: '#40d2ff', hot: '#ecfeff', deep: '#0284c7', dark: '#081c2b' },
  lightning: { rgb: '253,224,71',  hex: '#fde047', hot: '#fef9c3', deep: '#38bdf8', dark: '#11162a' },
  forest:    { rgb: '80,235,140',  hex: '#50eb8c', hot: '#dcfce7', deep: '#16a34a', dark: '#072215' },
  shadow:    { rgb: '190,90,255',  hex: '#be5aff', hot: '#f5d0fe', deep: '#7e22ce', dark: '#1b092e' }
};

const LOOT_PALETTES = {
  essence: { rgb: '190,90,255',  hex: '#c084fc', hot: '#f5d0fe', deep: '#7e22ce', dark: '#1b092e' },
  health:  { rgb: '74,222,128',  hex: '#4ade80', hot: '#dcfce7', deep: '#15803d', dark: '#052e16' },
  mana:    { rgb: '64,210,255',  hex: '#38bdf8', hot: '#e0f2fe', deep: '#0369a1', dark: '#082f49' }
};

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function getPal(element) {
  return PALETTES[element] || PALETTES.fire;
}

function glow(ctx, x, y, r, rgb, alpha) {
  if (r <= 0.5 || alpha <= 0.01) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function poly(ctx, pts, fill, stroke, lw = 1.8) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

// نص بحد داكن واضح يُقرأ على الخلفيتين الفاتحة والداكنة
function outlinedText(ctx, text, x, y, fill, stroke = '#0b0e17', lw = 3.5) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// جوهر بلوري يدور للغنائم (essence)
function drawEssenceCrystal(ctx, x, y, r, time, pal) {
  const lw = Math.max(1.6, r * 0.11);
  ctx.save();
  ctx.translate(x, y);

  // حلقات طاقة مائلة تدور حول الجوهر
  for (let ring = 0; ring < 2; ring++) {
    ctx.save();
    ctx.rotate(ring === 0 ? 0.52 : -0.58);
    ctx.scale(1, 0.34);
    ctx.strokeStyle = 'rgba(10,14,24,0.65)';
    ctx.lineWidth = lw * 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.28 + ring * 0.2), 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(time * (ring === 0 ? 2.4 : -2.0));
    ctx.strokeStyle = ring === 0 ? pal.hot : pal.hex;
    ctx.lineWidth = lw * 0.85;
    ctx.setLineDash([r * 0.55, r * 0.35]);
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.28 + ring * 0.2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // جسم البلورة ذو الأضلاع الحادة
  const rot = Math.sin(time * 1.8) * 0.12;
  const spinW = 0.72 + Math.abs(Math.cos(time * 2.1)) * 0.28;
  ctx.rotate(rot);
  poly(ctx, [
    [0, -r * 1.08], [-r * 0.62 * spinW, 0], [0, r * 1.08]
  ], pal.hot, '#0b1220', lw);
  poly(ctx, [
    [0, -r * 1.08], [r * 0.62 * spinW, 0], [0, r * 1.08]
  ], pal.hex, '#0b1220', lw);
  poly(ctx, [
    [0, 0], [r * 0.62 * spinW, 0], [0, r * 1.08], [-r * 0.62 * spinW, 0]
  ], 'rgba(0,0,0,0.22)', null, 0);

  // خط لمعان مركزي
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.94);
  ctx.lineTo(0, r * 0.94);
  ctx.stroke();

  ctx.restore();
}

// كرة صحة أو طاقة نابضة بسائل متحرك وفقاعات ورمز هندسي (بدون emoji)
function drawLootOrb(ctx, x, y, r, time, pal, isHealth, seed) {
  const beat = 1 + Math.sin(time * (isHealth ? 4.0 : 4.8) + seed) * 0.06;
  const rr = r * 0.94 * beat;

  ctx.save();
  ctx.translate(x, y);

  // وعاء زجاجي داكن
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, rr, 0, Math.PI * 2);
  ctx.fill();

  // السائل المتوهج داخل الكرة
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, rr * 0.87, 0, Math.PI * 2);
  ctx.clip();

  const surfaceY = -rr * 0.56;
  const liqGrad = ctx.createLinearGradient(0, surfaceY, 0, rr);
  liqGrad.addColorStop(0, pal.hot);
  liqGrad.addColorStop(0.28, pal.hex);
  liqGrad.addColorStop(1, pal.deep);

  ctx.beginPath();
  ctx.moveTo(-rr, rr);
  ctx.lineTo(-rr, surfaceY);
  const step = Math.max(3, rr * 0.28);
  for (let i = -rr; i <= rr + step; i += step) {
    const wave = Math.sin(time * 4.8 + i * 0.16 + seed) * rr * 0.08;
    ctx.lineTo(i, surfaceY + wave);
  }
  ctx.lineTo(rr, rr);
  ctx.closePath();
  ctx.fillStyle = liqGrad;
  ctx.fill();

  // فقاعات صاعدة
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  for (let i = 0; i < 3; i++) {
    const life = (time * (0.55 + i * 0.11) + i * 0.29 + seed * 0.1) % 1;
    ctx.globalAlpha = (1 - life) * 0.82;
    ctx.beginPath();
    ctx.arc(
      Math.sin(i * 3.8 + time * 2.2 + seed) * rr * 0.45,
      rr * 0.65 - life * rr * 1.15,
      Math.max(1.2, rr * 0.08 * (1 - life * 0.4)),
      0, Math.PI * 2
    );
    ctx.fill();
  }
  ctx.restore();

  // لمعان زجاجي هلالي
  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = Math.max(1.4, r * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, rr * 0.72, -Math.PI * 0.85, -Math.PI * 0.42);
  ctx.stroke();

  // إطار داكن خارجي حاد + حافة مضيئة داخلية
  ctx.strokeStyle = '#0b0e17';
  ctx.lineWidth = Math.max(2.2, r * 0.15);
  ctx.beginPath();
  ctx.arc(0, 0, rr, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = pal.hex;
  ctx.lineWidth = Math.max(1.1, r * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, rr * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  // رمز هندسي في المنتصف
  ctx.fillStyle = '#ffffff';
  if (isHealth) {
    const cw = rr * 0.18;
    const cl = rr * 0.46;
    ctx.fillRect(-cw * 0.5, -cl * 0.5, cw, cl);
    ctx.fillRect(-cl * 0.5, -cw * 0.5, cl, cw);
  } else {
    poly(ctx, [
      [0, -rr * 0.36], [rr * 0.24, 0], [0, rr * 0.36], [-rr * 0.24, 0]
    ], '#ffffff', pal.deep, 1);
  }

  ctx.restore();
}

function LOOT_PALTES_LOOKUP(kind) {
  return LOOT_PALETTES[kind] || LOOT_PALETTES.essence;
}

// الغنائم: جوهر بنفسجي بلوري، كرة صحة خضراء نابضة، كرة طاقة زرقاء نابضة. progress = جمع اليد 0..1.
export function drawLoot(ctx, items, time) {
  for (const it of items || []) {
    const pal = LOOT_PALTES_LOOKUP(it.kind);
    const r = Math.max(10, it.radius || 16);
    const seed = it.id || 0;
    const bob = Math.sin(time * 3 + seed) * r * 0.16;
    const fade = it.age > 6500 ? Math.max(0.25, 1 - (it.age - 6500) / 1500) : 1;

    ctx.save();
    ctx.globalAlpha = fade;

    // هالة ناعمة خلف العنصر
    glow(ctx, it.x, it.y + bob, r * 2.3, pal.rgb, 0.42 + Math.sin(time * 4 + seed) * 0.08);

    if (it.kind === 'essence') {
      drawEssenceCrystal(ctx, it.x, it.y + bob, r, time + seed * 0.3, pal);
    } else {
      drawLootOrb(ctx, it.x, it.y + bob, r, time, pal, it.kind === 'health', seed);
    }

    // حلقة تقدم جمع اليد (بحد داكن لتُقرأ على الفاتح والداكن)
    if (it.progress > 0) {
      const pr = r * 1.48;
      ctx.strokeStyle = 'rgba(11,14,23,0.75)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, pr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * it.progress);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, pr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * it.progress);
      ctx.stroke();
    }

    ctx.restore();
  }
}

// 1) صندوق خشبي مرصع بقفل يتوهج بلون عنصره ويفتح غطاؤه
function drawChest(ctx, p, time) {
  const s = p.size;
  const pal = getPal(p.element);
  const o = typeof p.open === 'number' ? Math.min(1, Math.max(0, p.open)) : (p.open ? 1 : 0);
  const lw = Math.max(2, s * 0.06);
  const outline = '#120d10';

  ctx.save();
  ctx.translate(p.x, p.y);

  // ظل أرضي
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.92, s * 1.15, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // هالة خافتة
  glow(ctx, 0, -s * 0.05, s * (2.0 + o * 0.6), pal.rgb, 0.24 + o * 0.36);

  // أشعة نور متدفقة عند فتح الصندوق
  if (o > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rayGrad = ctx.createLinearGradient(0, -s * 0.08, 0, -s * (1.2 + o * 0.9));
    rayGrad.addColorStop(0, `rgba(${pal.rgb},${0.85 * o})`);
    rayGrad.addColorStop(0.55, `rgba(${pal.rgb},${0.36 * o})`);
    rayGrad.addColorStop(1, `rgba(${pal.rgb},0)`);
    ctx.fillStyle = rayGrad;
    poly(ctx, [
      [-s * 0.86, -s * 0.05],
      [-s * (1.15 + o * 0.35), -s * (1.1 + o * 0.8)],
      [s * (1.15 + o * 0.35), -s * (1.1 + o * 0.8)],
      [s * 0.86, -s * 0.05]
    ], rayGrad, null, 0);
    ctx.restore();
  }

  // جسم الصندوق الخشبي السفلي
  const woodGrad = ctx.createLinearGradient(0, -s * 0.12, 0, s * 0.85);
  woodGrad.addColorStop(0, '#5a321d');
  woodGrad.addColorStop(0.55, '#3b2013');
  woodGrad.addColorStop(1, '#22120b');
  poly(ctx, [
    [-s * 0.98, -s * 0.12], [s * 0.98, -s * 0.12],
    [s * 0.88, s * 0.82], [-s * 0.88, s * 0.82]
  ], woodGrad, outline, lw * 1.15);

  // خطوط ألواح الخشب
  ctx.strokeStyle = 'rgba(18,10,8,0.55)';
  ctx.lineWidth = Math.max(1.4, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(-s * 0.94, s * 0.22); ctx.lineTo(s * 0.94, s * 0.22);
  ctx.moveTo(-s * 0.91, s * 0.52); ctx.lineTo(s * 0.91, s * 0.52);
  ctx.stroke();

  // شرائط معدنية برونزية مرصّعة بمسامير متوهجة
  const trimGrad = ctx.createLinearGradient(-s, 0, s, 0);
  trimGrad.addColorStop(0, '#785a32');
  trimGrad.addColorStop(0.5, '#c49b57');
  trimGrad.addColorStop(1, '#684c28');
  for (const sx of [-0.7, 0.7]) {
    poly(ctx, [
      [s * (sx - 0.12), -s * 0.12], [s * (sx + 0.12), -s * 0.12],
      [s * (sx + 0.11), s * 0.82], [s * (sx - 0.11), s * 0.82]
    ], trimGrad, outline, lw * 0.85);
    for (const ry of [0.06, 0.64]) {
      ctx.fillStyle = pal.hot;
      ctx.beginPath();
      ctx.arc(s * sx, s * ry, Math.max(1.8, s * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // الغطاء العلوي (ينفتح للأعلى بسلاسة)
  const lidLift = o * s * 0.66;
  const lidScaleY = 1 - o * 0.35;
  ctx.save();
  ctx.translate(0, -s * 0.12 - lidLift * 0.45);
  ctx.scale(1, Math.max(0.45, lidScaleY));
  if (o > 0.05) {
    poly(ctx, [
      [-s * 1.02, 0], [s * 1.02, 0], [s * 0.86, -s * 0.64], [-s * 0.86, -s * 0.64]
    ], pal.dark, outline, lw);
  } else {
    const lidGrad = ctx.createLinearGradient(0, -s * 0.68, 0, 0);
    lidGrad.addColorStop(0, '#6e3d22');
    lidGrad.addColorStop(1, '#3b2013');
    poly(ctx, [
      [-s * 1.04, 0], [s * 1.04, 0], [s * 0.86, -s * 0.64], [-s * 0.86, -s * 0.64]
    ], lidGrad, outline, lw * 1.15);
    for (const sx of [-0.68, 0.68]) {
      poly(ctx, [
        [s * (sx - 0.12), 0], [s * (sx + 0.12), 0],
        [s * (sx + 0.1), -s * 0.64], [s * (sx - 0.1), -s * 0.64]
      ], trimGrad, outline, lw * 0.85);
    }
  }
  ctx.restore();

  // القفل السحري المتوهج بلون العنصر
  const beat = 1 + Math.sin(time * 4.5) * 0.08;
  const lockY = -s * 0.06 + o * s * 0.1;
  glow(ctx, 0, lockY, s * (0.48 + o * 0.2) * beat, pal.rgb, 0.9);
  poly(ctx, [
    [-s * 0.22, lockY - s * 0.18], [s * 0.22, lockY - s * 0.18],
    [s * 0.26, lockY + s * 0.1], [0, lockY + s * 0.34], [-s * 0.26, lockY + s * 0.1]
  ], pal.dark, pal.hex, lw * 0.9);
  poly(ctx, [
    [0, lockY - s * 0.11 * beat], [s * 0.1 * beat, lockY + s * 0.04],
    [0, lockY + s * 0.18 * beat], [-s * 0.1 * beat, lockY + s * 0.04]
  ], pal.hot, pal.deep, 1.2);

  // شرارات متصاعدة عند الفتح
  if (o > 0.15) {
    ctx.fillStyle = pal.hot;
    for (let i = 0; i < 6; i++) {
      const life = (time * (0.55 + i * 0.06) + i * 0.17) % 1;
      ctx.globalAlpha = o * (1 - life);
      ctx.beginPath();
      ctx.arc(
        Math.sin(i * 4.9 + time * 2) * s * 0.7,
        -s * 0.1 - life * s * (1.45 + o * 0.6),
        Math.max(1.5, s * 0.055 * (1 - life * 0.5)),
        0, Math.PI * 2
      );
      ctx.fill();
    }
  }

  ctx.restore();
}

// 2) أحجار رموز منقوشة مع أرقام التسلسل
function drawRunes(ctx, p, time) {
  for (const st of p.stones) {
    const s = st.size;
    const pal = getPal(st.element === 'arcane' ? 'shadow' : st.element);
    const idx = st.index || 0;
    const bob = Math.sin(time * 2.1 + idx) * s * 0.06;
    const lw = Math.max(2, s * 0.065);

    ctx.save();
    ctx.translate(st.x, st.y + bob);
    ctx.rotate(Math.sin(time * 0.8 + idx) * 0.045);

    glow(ctx, 0, 0, s * (st.lit ? 2.15 : 1.2), pal.rgb, st.lit ? 0.55 : 0.18);

    // ظل أرضي خفيف
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, s * 1.1 - bob * 0.6, s * 0.58, s * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // جسم الحجر المنحوت
    const stoneGrad = ctx.createLinearGradient(-s * 0.65, -s, s * 0.65, s);
    stoneGrad.addColorStop(0, st.lit ? '#475569' : '#334155');
    stoneGrad.addColorStop(0.5, '#1e293b');
    stoneGrad.addColorStop(1, '#0f172a');
    poly(ctx, [
      [0, -s * 1.04], [s * 0.56, -s * 0.56], [s * 0.66, s * 0.3],
      [s * 0.32, s * 0.88], [-s * 0.32, s * 0.88], [-s * 0.66, s * 0.3], [-s * 0.56, -s * 0.56]
    ], stoneGrad, '#090d16', lw * 1.15);

    // وجه داخلي غائر
    poly(ctx, [
      [0, -s * 0.82], [s * 0.4, -s * 0.44], [s * 0.48, s * 0.24],
      [s * 0.22, s * 0.68], [-s * 0.22, s * 0.68], [-s * 0.48, s * 0.24], [-s * 0.4, -s * 0.44]
    ], '#141c2b', st.lit ? pal.hex : 'rgba(255,255,255,0.14)', st.lit ? 1.8 : 1.2);

    // نقش الرمز السحري
    const pulse = st.lit ? (0.82 + Math.sin(time * 5 + idx) * 0.18) : 0.42;
    ctx.save();
    ctx.strokeStyle = st.lit ? pal.hex : '#64748b';
    ctx.lineWidth = Math.max(2, s * 0.08);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.56);
    ctx.lineTo(0, s * 0.48);
    ctx.moveTo(-s * 0.26, -s * 0.2);
    ctx.lineTo(0, -s * 0.44);
    ctx.lineTo(s * 0.26, -s * 0.2);
    ctx.moveTo(-s * 0.24, s * 0.12);
    ctx.lineTo(s * 0.24, -s * 0.06);
    ctx.moveTo(-s * 0.18, s * 0.3);
    ctx.lineTo(0, s * 0.48);
    ctx.lineTo(s * 0.18, s * 0.3);
    ctx.stroke();

    if (st.lit) {
      ctx.strokeStyle = pal.hot;
      ctx.lineWidth = Math.max(1.2, s * 0.032);
      ctx.stroke();
    }
    ctx.restore();

    // شظيتان جانبيتان طافيتان عند الإضاءة
    if (st.lit) {
      for (const side of [-1, 1]) {
        const fy = Math.sin(time * 2.8 + side + idx) * s * 0.11;
        poly(ctx, [
          [side * s * 0.84, fy - s * 0.16], [side * s * 0.94, fy],
          [side * s * 0.84, fy + s * 0.16], [side * s * 0.74, fy]
        ], '#1e293b', pal.hex, 1.4);
      }
    }

    ctx.restore();
  }

  // ترتيب التسلسل المطلوب فوق الأحجار بحد داكن واضح
  if (p.sequence && p.stones && p.stones.length > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    const fontSize = Math.max(14, Math.round(p.stones[0].size * 0.44));
    ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
    for (let i = 0; i < p.sequence.length; i++) {
      const st = p.stones[i];
      if (!st) continue;
      const done = i < p.index;
      outlinedText(
        ctx,
        ARABIC_DIGITS[i + 1] || String(i + 1),
        st.x,
        st.y - st.size * 1.38,
        done ? '#4ade80' : '#f8fafc',
        '#090d16',
        4
      );
    }
    ctx.restore();
  }
}

// 3) مشاعل بلهب حي ونقاط ترتيب الإشعال
function drawBraziers(ctx, p, time) {
  for (const b of p.braziers) {
    const s = b.size;
    const pal = getPal(b.element);
    const idx = b.index || 0;
    const lw = Math.max(2, s * 0.065);

    ctx.save();
    ctx.translate(b.x, b.y);

    if (b.lit) {
      glow(ctx, 0, -s * 0.48, s * (2.1 + Math.sin(time * 9 + idx) * 0.12), pal.rgb, 0.48);
    }

    // قاعدة وحامل معدني داكن مرصّع
    const bowlGrad = ctx.createLinearGradient(-s * 0.56, 0, s * 0.56, 0);
    bowlGrad.addColorStop(0, '#1e293b');
    bowlGrad.addColorStop(0.5, '#475569');
    bowlGrad.addColorStop(1, '#0f172a');
    poly(ctx, [
      [-s * 0.56, s * 0.05], [s * 0.56, s * 0.05],
      [s * 0.34, s * 0.46], [-s * 0.34, s * 0.46]
    ], bowlGrad, '#0b0e14', lw);

    poly(ctx, [
      [-s * 0.2, s * 0.46], [s * 0.2, s * 0.46],
      [s * 0.36, s * 0.94], [-s * 0.36, s * 0.94]
    ], '#262b36', '#0b0e14', lw);

    // حزام معدني لامع
    ctx.strokeStyle = b.lit ? pal.hex : '#94a3b8';
    ctx.lineWidth = Math.max(1.4, s * 0.04);
    ctx.beginPath();
    ctx.moveTo(-s * 0.46, s * 0.18);
    ctx.lineTo(s * 0.46, s * 0.18);
    ctx.stroke();

    if (b.lit) {
      const sway1 = Math.sin(time * 10 + idx) * s * 0.14;
      const sway2 = Math.cos(time * 13 + idx) * s * 0.1;
      const fh = s * (1.05 + Math.sin(time * 11 + idx) * 0.12);

      // طبقة حد داكن خلف اللهب لوضوح عالٍ فوق الخلفية الفاتحة
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, s * 0.06);
      ctx.quadraticCurveTo(-s * 0.56, -fh * 0.48, sway1, -fh * 1.06);
      ctx.quadraticCurveTo(s * 0.56, -fh * 0.48, s * 0.4, s * 0.06);
      ctx.closePath();
      ctx.fillStyle = pal.dark;
      ctx.globalAlpha = 0.42;
      ctx.fill();
      ctx.globalAlpha = 1;

      // اللسان الخارجي المشبع
      const outerGrad = ctx.createLinearGradient(0, s * 0.06, 0, -fh);
      outerGrad.addColorStop(0, pal.deep);
      outerGrad.addColorStop(0.55, pal.hex);
      outerGrad.addColorStop(1, `rgba(${pal.rgb},0.12)`);
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, s * 0.06);
      ctx.quadraticCurveTo(-s * 0.48, -fh * 0.45, sway1, -fh);
      ctx.quadraticCurveTo(s * 0.48, -fh * 0.45, s * 0.36, s * 0.06);
      ctx.closePath();
      ctx.fillStyle = outerGrad;
      ctx.fill();

      // اللسان الداخلي الساخن
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, s * 0.02);
      ctx.quadraticCurveTo(-s * 0.26, -fh * 0.34, sway2, -fh * 0.68);
      ctx.quadraticCurveTo(s * 0.26, -fh * 0.34, s * 0.2, s * 0.02);
      ctx.closePath();
      ctx.fillStyle = pal.hot;
      ctx.fill();

      // جمرات صاعدة
      ctx.fillStyle = pal.hot;
      for (let i = 0; i < 5; i++) {
        const life = (time * (0.78 + i * 0.09) + i * 0.19 + idx * 0.2) % 1;
        ctx.globalAlpha = 1 - life;
        ctx.beginPath();
        ctx.arc(
          Math.sin(i * 5.2 + time * 4 + idx) * s * 0.34,
          -s * 0.22 - life * s * 1.15,
          Math.max(1.2, s * 0.048 * (1 - life * 0.5)),
          0, Math.PI * 2
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      // حلقة عنصر خافتة تدل على العنصر المطلوب قبل الإشعال
      ctx.save();
      ctx.strokeStyle = '#0b0e14';
      ctx.lineWidth = Math.max(4, s * 0.14);
      ctx.beginPath();
      ctx.arc(0, -s * 0.28, s * 0.26, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = pal.hex;
      ctx.lineWidth = Math.max(2, s * 0.075);
      ctx.beginPath();
      ctx.arc(0, -s * 0.28, s * 0.26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // نقاط ترتيب الإشعال تحت المشعل بحد داكن واضح
    const rr = Math.max(3, s * 0.09);
    const count = b.dots || 0;
    for (let i = 0; i < count; i++) {
      const dx = (i - (count - 1) / 2) * rr * 3.1;
      const dy = s * 1.24;
      ctx.fillStyle = b.lit ? '#4ade80' : '#f8fafc';
      ctx.strokeStyle = '#0b0e14';
      ctx.lineWidth = Math.max(1.6, rr * 0.5);
      ctx.beginPath();
      ctx.arc(dx, dy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

// 4) بطاقات الآثار (Relic Cards) بتصميم مصقول وإطار مزدوج وشريط تقدم
function drawRelicCards(ctx, p, time) {
  const hover = p.hoverIndex;
  ctx.save();

  // تعتيم خلفي ناعم + وميض أرجواني خفيف
  ctx.fillStyle = 'rgba(2,6,23,0.62)';
  ctx.fillRect(0, 0, p.width, p.height);
  const pulseBg = 0.06 + Math.sin(time * 2) * 0.025;
  ctx.fillStyle = `rgba(190,90,255,${pulseBg})`;
  ctx.fillRect(0, 0, p.width, p.height);

  for (let i = 0; i < p.cards.length; i++) {
    const c = p.cards[i];
    const active = hover === i;
    const def = RELIC_DEFS.find((r) => r.id === c.id) || { name: c.id, desc: '' };
    const rad = Math.min(20, c.w * 0.11);

    ctx.save();
    ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
    if (active) {
      const bob = Math.sin(time * 4) * 3;
      ctx.translate(0, bob);
      ctx.scale(1.05, 1.05);
      glow(ctx, 0, 0, Math.max(c.w, c.h) * 0.85, '190,90,255', 0.36);
    }

    // جسم البطاقة المتدرج
    const cardGrad = ctx.createLinearGradient(0, -c.h / 2, 0, c.h / 2);
    if (active) {
      cardGrad.addColorStop(0, '#3b2069');
      cardGrad.addColorStop(1, '#181036');
    } else {
      cardGrad.addColorStop(0, '#1e1b4b');
      cardGrad.addColorStop(1, '#0f1229');
    }
    ctx.fillStyle = cardGrad;
    ctx.beginPath();
    ctx.roundRect(-c.w / 2, -c.h / 2, c.w, c.h, rad);
    ctx.fill();

    // إطار داكن خارجي ثم إطار مضيء داخلي
    ctx.strokeStyle = '#070912';
    ctx.lineWidth = active ? 7 : 5;
    ctx.stroke();

    ctx.strokeStyle = active ? '#f5d0fe' : '#a78bfa';
    ctx.lineWidth = active ? 2.8 : 1.8;
    ctx.stroke();

    ctx.strokeStyle = active ? 'rgba(245,208,254,0.35)' : 'rgba(167,139,250,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-c.w / 2 + 8, -c.h / 2 + 8, c.w - 16, c.h - 16, Math.max(6, rad - 6));
    ctx.stroke();

    // جوهرة زخرفية علوية في المنتصف
    const emY = -c.h * 0.33;
    const emR = Math.min(c.w, c.h) * 0.1;
    glow(ctx, 0, emY, emR * 2.4, active ? '245,208,254' : '167,139,250', active ? 0.5 : 0.25);
    poly(ctx, [
      [0, emY - emR], [emR * 0.72, emY], [0, emY + emR], [-emR * 0.72, emY]
    ], active ? '#f5d0fe' : '#c084fc', '#0b0e17', 2);

    // اسم الأثر
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(Math.min(c.w * 0.13, 22))}px system-ui, sans-serif`;
    outlinedText(ctx, def.name, 0, -c.h * 0.1, active ? '#fff' : '#f5d0fe', '#090d16', 3.5);

    // الوصف الملتف
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `${Math.round(Math.min(c.w * 0.095, 15))}px system-ui, sans-serif`;
    const words = (def.desc || '').split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 16) { lines.push(line.trim()); line = w; }
      else line += ' ' + w;
    }
    if (line.trim()) lines.push(line.trim());
    lines.slice(0, 3).forEach((ln, k) => ctx.fillText(ln, 0, c.h * 0.08 + k * c.h * 0.11));

    // شريط تقدم الاختيار عند التحويم باليد
    if (active && c.progress > 0) {
      const bx = -c.w / 2 + 12;
      const by = c.h / 2 - 20;
      const bw = c.w - 24;
      ctx.fillStyle = 'rgba(11,14,23,0.8)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 10, 5);
      ctx.fill();

      const fillGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
      fillGrad.addColorStop(0, '#4ade80');
      fillGrad.addColorStop(1, '#bbf7d0');
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.roundRect(bx + 1, by + 1, Math.max(8, (bw - 2) * Math.min(1, c.progress)), 8, 4);
      ctx.fill();
    }

    ctx.restore();
  }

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
