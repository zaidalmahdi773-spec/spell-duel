// رسم الكائنات من صور assets/creatures فقط. تُحمَّل عند فتح الصفحة كي تكون جاهزة قبل المطاردة.
import { drawSpriteCreature } from './sprite-creature.js';

const TYPES = ['ember', 'frost', 'whirl', 'marid'];
const RGB = { ember: '255,150,40', frost: '103,232,249', whirl: '253,224,71' };
const MARID_RGB = { fire: '255,150,40', ice: '103,232,249', lightning: '253,224,71' };
export const IMAGE_SCALE = 2.0;

const images = {};
if (typeof Image !== 'undefined') {
  for (const type of TYPES) {
    images[type] = new Image();
    images[type].src = `./assets/creatures/${type}.webp`;
  }
}

// المسافة من مركز الكائن إلى قمته، لوضع شريط الصحة فوقه
export function creatureTop(enemy) {
  return enemy.size * IMAGE_SCALE * 1.05;
}

export function drawCreature(ctx, enemy, time) {
  if (!ctx || !enemy) return;
  const { type, x, y, size, element } = enemy;
  const image = images[type];
  if (!image || !image.complete || !image.naturalWidth) return;   // لا رسم بديل
  const rgb = type === 'marid' ? (MARID_RGB[element] || MARID_RGB.fire) : RGB[type];
  drawSpriteCreature(ctx, {
    image, x, y, size: size * IMAGE_SCALE, time,
    state: enemy.state || 'idle', progress: enemy.progress || 0, rgb
  });
}
