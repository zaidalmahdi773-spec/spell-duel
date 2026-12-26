// اختيار رسم الكائن: الصورة من assets/creatures إن وُجدت، وإلا الرسم بالكود الخاص بنوعه.
import { drawEmber } from './ember.js';
import { drawFrost } from './frost.js';
import { drawWhirl } from './whirl.js';
import { drawMarid } from './marid.js';
import { drawSpriteCreature } from './sprite-creature.js';

const IMAGE_TYPES = ['ember', 'frost', 'whirl', 'marid'];   // ما ليس له ملف يُرسم بالكود
const FALLBACK = { ember: drawEmber, frost: drawFrost, whirl: drawWhirl, marid: drawMarid };
const RGB = { ember: '255,150,40', frost: '103,232,249', whirl: '253,224,71' };
const MARID_RGB = { fire: '255,150,40', ice: '103,232,249', lightning: '253,224,71' };

// الصور أطول من رسوم الكود وأدق تفاصيل، فتُكبَّر كي تبقى مقروءة على الهاتف
export const IMAGE_SCALE = 2.0;

const images = {};
function imageFor(type) {
  if (!IMAGE_TYPES.includes(type) || typeof Image === 'undefined') return null;
  if (!images[type]) {
    images[type] = new Image();
    images[type].src = `./assets/creatures/${type}.webp`;
  }
  const img = images[type];
  return img.complete && img.naturalWidth ? img : null;
}

// المسافة من مركز الكائن إلى قمته، لوضع شريط الصحة فوقه
export function creatureTop(enemy) {
  return enemy.size * (imageFor(enemy.type) ? IMAGE_SCALE * 1.05 : 1.35);
}

export function drawCreature(ctx, enemy, time) {
  if (!ctx || !enemy) return;
  const { type, x, y, size, element } = enemy;
  const state = enemy.state || 'idle';
  const progress = enemy.progress || 0;
  const image = imageFor(type);
  if (image) {
    const rgb = type === 'marid' ? (MARID_RGB[element] || MARID_RGB.fire) : RGB[type];
    drawSpriteCreature(ctx, { image, x, y, size: size * IMAGE_SCALE, time, state, progress, rgb });
    return;
  }
  (FALLBACK[type] || drawEmber)(ctx, { x, y, size, time, state, progress, element });
}
