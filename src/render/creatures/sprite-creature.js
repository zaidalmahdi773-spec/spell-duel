// يحيي صورة ثابتة شفافة: تموج، تنفس، تحذير، وميض إصابة، وتفتت عند الموت.
// كل ما هو مكلف (التصغير والحافة المضيئة) يُخبز مرة واحدة، ثم تموّج واحد لكل إطار.
// state: 'spawn' | 'idle' | 'windup' | 'hurt' | 'dying'   progress من 0 إلى 1
// size = نصف ارتفاع الصورة على الشاشة بالبكسل.

const SLICES = 24;
const BAKE_HEIGHT = 360;
const cache = new WeakMap();   // image → Map(key → canvas)
let buffer = null;

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function tinted(src, rgb) {
  const c = canvasOf(src.width, src.height);
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = `rgb(${rgb})`;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

// نسخة مصغرة مع حافة ملونة (rgb) أو ظل أبيض للوميض (flash)
function baked(image, rgb, flash) {
  let byKey = cache.get(image);
  if (!byKey) cache.set(image, (byKey = new Map()));
  const key = flash ? 'flash' : rgb;
  if (!byKey.has(key)) {
    const w = Math.round(BAKE_HEIGHT * image.width / image.height), pad = 8;
    const small = canvasOf(w + pad * 2, BAKE_HEIGHT + pad * 2);
    small.getContext('2d').drawImage(image, pad, pad, w, BAKE_HEIGHT);
    let out = small;
    if (flash) out = tinted(small, '255,255,255');
    else {
      out = canvasOf(small.width, small.height);
      const g = out.getContext('2d');
      const edge = tinted(small, rgb);
      g.globalAlpha = 0.5;
      for (let a = 0; a < 8; a++) {
        g.drawImage(edge, Math.cos(a * Math.PI / 4) * 4, Math.sin(a * Math.PI / 4) * 4);
      }
      g.globalAlpha = 1;
      g.drawImage(small, 0, 0);
    }
    byKey.set(key, out);
  }
  return byKey.get(key);
}

// شرائح أفقية بإحداثيات صحيحة: أسفل الكائن يتموج أكثر من أعلاه
function warp(img, time, scatter) {
  const padX = Math.ceil(img.width * 0.5), padY = Math.ceil(img.height * 0.2);
  const w = img.width + padX * 2, h = img.height + padY * 2;
  if (!buffer) buffer = canvasOf(w, h);
  if (buffer.width !== w || buffer.height !== h) { buffer.width = w; buffer.height = h; }
  const g = buffer.getContext('2d');
  g.clearRect(0, 0, w, h);
  const sh = img.height / SLICES;
  for (let i = 0; i < SLICES; i++) {
    const k = i / SLICES, y0 = Math.round(i * sh), y1 = Math.round((i + 1) * sh);
    const sway = Math.sin(time * 3 + k * 7) * img.width * 0.07 * k * k * k;
    const burst = scatter * Math.sin(i * 12.9898) * img.width * 0.45;
    g.drawImage(img, 0, y0, img.width, y1 - y0,
      Math.round(padX + sway + burst), Math.round(padY + y0 - scatter * img.height * 0.18 * (1 - k)),
      img.width, y1 - y0);
  }
  return buffer;
}

export function drawSpriteCreature(ctx, {
  image, x, y, size, time, state = 'idle', progress = 0, rgb = '255,150,40',
}) {
  const alpha = state === 'spawn' ? progress : state === 'dying' ? 1 - progress : 1;
  if (!image || !image.width || alpha <= 0.01) return;

  const charge = state === 'windup' ? progress : 0;
  const hurt = state === 'hurt' ? 1 - progress : 0;
  const scatter = state === 'dying' ? progress * progress : state === 'spawn' ? (1 - progress) ** 2 : 0;
  const bob = Math.sin(time * 2) * size * 0.05;
  const breathe = Math.sin(time * 2.6) * 0.02;
  const body = baked(image, rgb, false);
  const k = (size * 2) / BAKE_HEIGHT;

  ctx.save();
  ctx.globalAlpha = alpha * 0.35;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(x, y + size * 1.08, size * 0.38, size * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x + Math.sin(progress * 45) * hurt * size * 0.1, y + bob - hurt * size * 0.06);

  // التحذير: هالة تتصاعد خلف الكائن
  if (charge > 0) {
    const r = size * (1.1 + charge * 0.4 + Math.sin(time * 24) * 0.05);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    glow.addColorStop(0, `rgba(${rgb},${0.7 * charge})`);
    glow.addColorStop(1, `rgba(${rgb},0)`);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = glow;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }

  ctx.rotate(Math.sin(time * 1.3) * 0.025);
  const s = 1 + charge * charge * 0.16;
  ctx.scale(s * (1 - breathe), s * (1 + breathe));

  const put = (img) => {
    const b = warp(img, time, scatter);
    ctx.drawImage(b, -b.width * k / 2, -b.height * k / 2, b.width * k, b.height * k);
  };
  ctx.globalAlpha = alpha;
  put(body);
  if (hurt > 0) {
    ctx.globalAlpha = hurt * 0.85;
    put(baked(image, rgb, true));
  }

  // ذرات حوله، تُسحب نحو صدره أثناء التحضير
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgb(${rgb})`;
  for (let i = 0; i < 10; i++) {
    const life = (time * (0.35 + charge) + i * 0.1) % 1;
    const ang = i * 2.4 + time * 0.6;
    const rad = size * (charge ? 1.3 * (1 - life) : 0.6 + life * 0.45);
    ctx.globalAlpha = alpha * Math.sin(life * Math.PI);
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * rad * 0.75, Math.sin(ang) * rad, size * 0.025, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
