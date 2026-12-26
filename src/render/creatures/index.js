// رسم الكائنات من صور assets/creatures فقط. تُحمَّل عند فتح الصفحة كي تكون جاهزة قبل المطاردة.
import { drawSpriteCreature } from './sprite-creature.js';
import { shadeAlpha } from './motion.js';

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

export function creatureRgb(enemy) {
  return enemy.type === 'marid' ? (MARID_RGB[enemy.element] || MARID_RGB.fire) : (RGB[enemy.type] || RGB.ember);
}

// brightness = متوسط سطوع الفيديو (0..1)؛ المتغير يُحسب من motion.js.
export function drawCreature(ctx, enemy, time, { brightness = null, hurtMs = null, alphaMul = 1 } = {}) {
  if (!ctx || !enemy) return;
  const { type, x, y, size } = enemy;
  const image = images[type];
  if (!image || !image.complete || !image.naturalWidth) return;   // لا رسم بديل
  const rgb = creatureRgb(enemy);
  const dark = brightness === null ? 0 : shadeAlpha(brightness);
  drawSpriteCreature(ctx, {
    image, x, y, size: size * IMAGE_SCALE, time,
    state: enemy.state || 'idle', progress: enemy.progress || 0, rgb, dark, hurtMs, alphaMul
  });
}
