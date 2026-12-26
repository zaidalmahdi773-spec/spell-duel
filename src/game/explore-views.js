// تحويل حالة الاستكشاف إلى عناصر الرسم: غنائم، طلقات، وعناصر لغز. دوال نقية بلا DOM.
import { relicCardRects } from './relics.js';
import { projectHeading } from './explore-view.js';

export function buildLoot(items, size) {
  return items.map((it) => ({
    id: it.id, kind: it.kind, x: it.nx * size.width, y: it.ny * size.height,
    radius: it.radius * Math.min(size.width, size.height), age: it.age, progress: it.progress
  }));
}

export function buildProjectiles(shots, encounter, w, h) {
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
    list.push({
      id: 'e' + s.id, spell: s.spell, direction: 'in', progress: prog,
      x: s.nx * w + (w * 0.5 - s.nx * w) * ease, y: s.ny * h + (h * 0.54 - s.ny * h) * ease,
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
