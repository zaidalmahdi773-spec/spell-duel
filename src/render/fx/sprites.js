// طبقات التوهج المخزّنة مسبقاً. بلا shadowBlur وبلا ctx.filter.
function makeGlowSprite(stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export const SPRITES = {
  // هالة داكنة خفيفة ليبقى المؤثر مقروءاً فوق الخلفية الفاتحة
  darkHalo: makeGlowSprite([
    [0, 'rgba(10, 12, 22, 0.55)'],
    [0.5, 'rgba(10, 12, 22, 0.28)'],
    [1, 'rgba(10, 12, 22, 0)']
  ]),
  fire: makeGlowSprite([
    [0, 'rgba(255, 255, 255, 1)'],
    [0.18, 'rgba(255, 232, 160, 0.96)'],
    [0.36, 'rgba(255, 190, 60, 0.85)'],
    [0.64, 'rgba(255, 70, 10, 0.42)'],
    [1, 'rgba(255, 70, 10, 0)']
  ]),
  fireEmber: makeGlowSprite([
    [0, 'rgba(255, 255, 230, 1)'],
    [0.45, 'rgba(255, 150, 30, 0.85)'],
    [1, 'rgba(255, 70, 10, 0)']
  ], 48),
  lightning: makeGlowSprite([
    [0, 'rgba(255, 255, 255, 1)'],
    [0.24, 'rgba(253, 224, 71, 0.9)'],
    [0.55, 'rgba(56, 189, 248, 0.42)'],
    [1, 'rgba(56, 189, 248, 0)']
  ]),
  ice: makeGlowSprite([
    [0, 'rgba(255, 255, 255, 1)'],
    [0.3, 'rgba(165, 243, 252, 0.88)'],
    [0.62, 'rgba(103, 232, 249, 0.36)'],
    [1, 'rgba(103, 232, 249, 0)']
  ]),
  arcane: makeGlowSprite([
    [0, 'rgba(245, 208, 254, 1)'],
    [0.28, 'rgba(192, 132, 252, 0.9)'],
    [0.62, 'rgba(147, 51, 234, 0.48)'],
    [1, 'rgba(88, 28, 135, 0)']
  ]),
  shield: makeGlowSprite([
    [0, 'rgba(224, 242, 254, 0.9)'],
    [0.35, 'rgba(56, 189, 248, 0.45)'],
    [0.75, 'rgba(14, 165, 233, 0.16)'],
    [1, 'rgba(56, 189, 248, 0)']
  ])
};

export function drawSprite(ctx, sprite, x, y, radius, alpha = 1, additive = true) {
  if (radius <= 0.5 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}
