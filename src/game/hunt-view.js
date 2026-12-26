// تحويل حالة المطاردة إلى عناصر frame و view (بكسل). دوال نقية بلا DOM.
import { MAX_HP } from './rules.js';
import { relicCardRects } from './relics.js';

export const PUZZLE_LAYOUT = { y: 0.34, chest: 0.5, runes: [0.25, 0.5, 0.75], braziers: [0.22, 0.5, 0.78] };

// frame.enemies = [{id,type,x,y,size,state,progress,element,hpRatio}] (بكسل)
export function enemiesFor(encounter, width, height, t) {
  if (!encounter) return [];
  const min = Math.min(width, height);
  return encounter.getEnemies(t).map((e) => ({
    id: e.id, type: e.type, x: e.nx * width, y: e.ny * height,
    size: e.sizeRatio * min, state: e.state, progress: e.progress,
    element: e.element, hpRatio: e.hpRatio
  }));
}

// frame.loot = [{id,kind,x,y,radius,age,progress}]
export function lootFor(loot, width, height, t) {
  const min = Math.min(width, height);
  return loot.getItems(t).map((it) => ({
    id: it.id, kind: it.kind, x: it.nx * width, y: it.ny * height,
    radius: it.radius * min, age: it.age, progress: it.progress
  }));
}

// frame.props = عناصر اللغز الحالي أو بطاقات الآثار.
export function propsFor({ phase, picker, choices, puzzle, width, height }) {
  const min = Math.min(width, height);
  if (phase === 'relic' && picker) {
    const rects = relicCardRects(width, height);
    const hi = picker.getHoverIndex();
    return [{
      kind: 'relic', width, height, hoverIndex: hi,
      cards: choices.map((id, i) => ({ id, ...rects[i], progress: hi === i ? picker.getProgress() : 0 }))
    }];
  }
  if (!puzzle) return [];
  if (puzzle.kind === 'chest') {
    return [{
      kind: 'chest', element: puzzle.element, open: puzzle.open, solved: puzzle.solved,
      x: width * PUZZLE_LAYOUT.chest, y: height * PUZZLE_LAYOUT.y, size: min * 0.13
    }];
  }
  if (puzzle.kind === 'runes') {
    return [{
      kind: 'runes', sequence: [...puzzle.sequence], index: puzzle.index, solved: puzzle.solved,
      stones: puzzle.sequence.map((element, i) => ({
        index: i, element, lit: i < puzzle.index,
        x: width * PUZZLE_LAYOUT.runes[i], y: height * PUZZLE_LAYOUT.y, size: min * 0.085
      }))
    }];
  }
  return [{
    kind: 'braziers',
    braziers: puzzle.braziers.map((b) => ({
      index: b.index, element: b.element, dots: b.dots, lit: b.lit,
      x: width * PUZZLE_LAYOUT.braziers[b.dots - 1], y: height * PUZZLE_LAYOUT.y, size: min * 0.09
    }))
  }];
}

// frame.projectiles: طلقات اللاعب ('out') وهجمات الكائنات ('in').
export function projectilesFor(shots, encounter, width, height) {
  const min = Math.min(width, height);
  const list = shots.map((p) => {
    const prog = Math.min(1, p.progress || 0);
    return {
      id: 'p' + p.id, spell: p.spell, direction: 'out', progress: prog,
      x: p.startX + (p.targetX - p.startX) * prog,
      y: p.startY + (p.targetY - p.startY) * prog,
      r: min * (p.spell === 'arcane' ? 0.19 : 0.14) * (1 - prog * 0.4)
    };
  });
  if (!encounter) return list;
  for (const s of encounter.getShots()) {
    const prog = Math.min(1, s.progress || 0);
    const ease = prog * prog;
    const sx = s.nx * width, sy = s.ny * height;
    list.push({
      id: 'e' + s.id, spell: s.spell, direction: 'in', progress: prog,
      x: sx + (width * 0.5 - sx) * ease, y: sy + (height * 0.54 - sy) * ease,
      r: 10 + ease * min * 0.22
    });
  }
  return list;
}

// نسبة صحة الخصم لشريط الواجهة (0..100)؛ تبقى موجبة أثناء اللعب حتى لا تظهر شاشة النهاية.
export function enemyHpFor({ over, won, encounter }) {
  if (over) return won ? 0 : 1;
  if (!encounter) return MAX_HP;
  const boss = encounter.getBoss();
  if (boss) return Math.max(1, boss.hpRatio * MAX_HP);
  const list = encounter.getEnemies();
  const total = list.reduce((s, e) => s + e.hp, 0);
  const max = list.reduce((s, e) => s + e.maxHp, 0);
  return max > 0 ? Math.max(1, (total / max) * MAX_HP) : MAX_HP;
}
