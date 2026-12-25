// اختيار رسم الكائن: إن وُجد assets/creatures/{type}.png فارسمه بـ drawSpriteCreature، وإلا drawEmber.
import { drawEmber } from './ember.js';
import { drawSpriteCreature } from './sprite_creature_evolved.js';

const RGB = {
  ember: '255,150,40',
  frost: '103,232,249',
  whirl: '253,224,71',
  marid: '255,150,40'
};
const MARID_RGB = { fire: '255,150,40', ice: '103,232,249', lightning: '253,224,71' };

// صور PNG اختيارية لكل نوع: 'loading' | 'ready' | 'missing'
const images = {};
function imageFor(type) {
  if (images[type]) return images[type];
  const entry = { status: 'missing', img: null };
  images[type] = entry;
  if (typeof Image === 'undefined') return entry;
  const img = new Image();
  entry.img = img;
  entry.status = 'loading';
  img.onload = () => { entry.status = 'ready'; };
  img.onerror = () => { entry.status = 'missing'; };
  img.src = `./assets/creatures/${type}.png`;
  return entry;
}

export function drawCreature(ctx, enemy, time) {
  if (!ctx || !enemy) return;
  const type = enemy.type;
  const entry = imageFor(type);
  const rgb = type === 'marid' ? (MARID_RGB[enemy.element] || RGB.marid) : (RGB[type] || RGB.ember);
  if (entry.status === 'ready') {
    drawSpriteCreature(ctx, {
      image: entry.img, x: enemy.x, y: enemy.y, size: enemy.size,
      time, state: enemy.state || 'idle', progress: enemy.progress || 0, rgb
    });
    return;
  }
  drawEmber(ctx, {
    x: enemy.x, y: enemy.y, size: enemy.size, time,
    state: enemy.state || 'idle', progress: enemy.progress || 0
  });
}
