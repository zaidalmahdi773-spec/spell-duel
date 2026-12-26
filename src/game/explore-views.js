// تحويل حالة الاستكشاف إلى عناصر الرسم: غنائم، طلقات، وعناصر لغز. دوال نقية بلا DOM.
import { relicCardRects } from './relics.js';
import { projectHeading } from './explore-view.js';
import { angleDelta } from '../core/orientation.js';

export function buildLoot(items, size) {
  return items.map((it) => ({
    id: it.id, kind: it.kind, x: it.nx * size.width, y: it.ny * size.height,
    radius: it.radius * Math.min(size.width, size.height), age: it.age, progress: it.progress
  }));
}

// origins: خريطة enemyId → {x, y, onScreen, yaw} لموضع الوحش في العالم؛ yaw = اتجاه نظر اللاعب.
// مقذوف العدو يبدأ من موضع الوحش إن كان على الشاشة، أو من الحافة من جهته إن كان خارجها.
export function buildProjectiles(shots, encounter, w, h, origins = null, yaw = 0) {
  const min = Math.min(w, h);
  const list = shots.map((p) => {
    const prog = Math.min(1, p.progress || 0);
    return {
      id: 'p' + p.id, spell: p.spell, direction: 'out', progress: prog,
      x: p.startX + (p.targetX - p.startX) * prog, y: p.startY + (p.targetY - p.startY) * prog,
      r: min * (p.spell === 'arcane' ? 0.19 : 0.14) * (1 - prog * 0.4)
    };
  });
  if (!encounter) return list;
  for (const s of encounter.getShots()) {
    const prog = Math.min(1, s.progress || 0), ease = prog * prog;
    const o = origins ? origins[s.enemyId] : null;
    let sx = s.nx * w, sy = s.ny * h;
    if (o && o.onScreen) {
      sx = o.x; sy = o.y;
    } else if (o) {
      // خارج الشاشة: من الحافة في direction الوحش في العالم.
      const side = angleDelta(yaw, o.yaw) >= 0 ? 1 : -1;
      sx = side > 0 ? w + 28 : -28;
      sy = h * (0.3 + (o.pitch >= 0 ? 0.06 : -0.04));
    }
    list.push({
      id: 'e' + s.id, spell: s.spell, direction: 'in', progress: prog,
      x: sx + (w * 0.5 - sx) * ease, y: sy + (h * 0.54 - sy) * ease,
      r: 10 + ease * min * 0.22
    });
  }
  return list;
}

export function buildProps({ phase, picker, choices, puzzle, focused, heading, w, h }) {
  const min = Math.min(w, h);
  if (phase === 'relic' && picker) {
    const rects = relicCardRects(w, h);
    const hi = picker.getHoverIndex();
    return [{ kind: 'relic', width: w, height: h, hoverIndex: hi, cards: choices.map((id, i) => ({ id, ...rects[i], progress: hi === i ? picker.getProgress() : 0 })) }];
  }
  if (phase !== 'engaged' || !puzzle || !focused) return [];
  const p = projectHeading(heading, focused.yaw, focused.pitch, w, h);
  if (!p.front || !p.onScreen) return [];
  const x = p.x, y = p.y;
  if (puzzle.kind === 'chest') {
    return [{ kind: 'chest', element: puzzle.element, open: puzzle.open, solved: puzzle.solved, x, y, size: min * 0.13 }];
  }
  if (puzzle.kind === 'runes') {
    return [{
      kind: 'runes', sequence: [...puzzle.sequence], index: puzzle.index, solved: puzzle.solved,
      stones: puzzle.sequence.map((element, i) => ({ index: i, element, lit: i < puzzle.index, x: x + (i - 1) * min * 0.16, y, size: min * 0.085 }))
    }];
  }
  return [{
    kind: 'braziers',
    braziers: puzzle.braziers.map((b) => ({
      index: b.index, element: b.element, dots: b.dots, lit: b.lit, x: x + (b.dots - 2) * min * 0.16, y, size: min * 0.09
    }))
  }];
}
