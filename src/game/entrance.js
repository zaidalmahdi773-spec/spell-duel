// دخول الوحش: مدة الدوامة، وسطر الاسم والضعف. دوال نقية بلا DOM.
import { ENEMIES } from './enemies.js';

export const ENTRANCE_MS = 1800;
export const ENTRANCE_NAME_MS = 2400;
export const MIN_ATTACK_WARNING_MS = 1000;   // أقل من ثانية بين التحذير والإطلاق

const ELEMENT_ARABIC = { fire: 'النار', ice: 'الجليد', lightning: 'البرق' };
const RGB = { fire: '255,150,40', ice: '103,232,249', lightning: '253,224,71', arcane: '192,132,252' };

// لون دوامة الدخول بلون العنصر.
export function elementRgb(element) {
  return RGB[element] || RGB.fire;
}

// سطر واحد بعد الدخول: الاسم ثم الضعف (أو تحوّل عنصر المارد).
export function entranceLine(type, element = null) {
  const def = ENEMIES[type] || { name: type, weak: null };
  if (type === 'marid') return `${def.name} — عنصره يتحول، وكل عنصر يضعفه ضده`;
  if (element && !def.weak) return `${def.name} — عنصر ${ELEMENT_ARABIC[element] || element}`;
  return `${def.name} — يضعفه ${ELEMENT_ARABIC[def.weak] || def.weak}`;
}
