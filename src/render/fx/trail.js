// ذيل متوهج خلف طلقات اللاعب، وعلامة التصويب فوق الكف. رسم فقط.
import { SPRITES, drawSprite } from './sprites.js';
import { SPELLS } from '../../game/spells.js';

const LENGTH = 14;

export function createTrails() {
  const map = new Map();
  return {
    clear() { map.clear(); },
    prune(projectiles) {
      const alive = new Set(projectiles.map((p) => p.id));
      for (const id of map.keys()) if (!alive.has(id)) map.delete(id);
    },
    draw(ctx, p, pos) {
      let pts = map.get(p.id);
      if (!pts) map.set(p.id, pts = []);
      const last = pts[pts.length - 1] || pos;
      // نقطتان في كل إطار كي يبقى الذيل متصلاً مع السرعة العالية
      pts.push({ x: (last.x + pos.x) / 2, y: (last.y + pos.y) / 2, r: pos.r }, { x: pos.x, y: pos.y, r: pos.r });
      while (pts.length > LENGTH) pts.shift();
      const sprite = SPRITES[p.spell] || SPRITES.fire;
      for (let i = 0; i < pts.length; i++) {
        const k = (i + 1) / pts.length;
        const jitter = (Math.random() - 0.5) * pts[i].r * 0.35;
        drawSprite(ctx, sprite, pts[i].x + jitter, pts[i].y, pts[i].r * (0.45 + k), k * 0.55, true);
      }
    }
  };
}

export function drawReticle(ctx, { x, y, spell, lock }, r, time) {
  const color = (SPELLS[spell] || SPELLS.fire).colorA;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = lock ? 1 : 0.65;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  if (lock) {
    // قوسان دوّاران حول الهدف المقفول
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 2; i++) {
      const a = time * 3 + i * Math.PI;
      ctx.beginPath();
      ctx.arc(lock.x, lock.y, r * 1.7, a, a + Math.PI * 0.55);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(lock.x, lock.y);
    ctx.stroke();
  }
  ctx.restore();
}
