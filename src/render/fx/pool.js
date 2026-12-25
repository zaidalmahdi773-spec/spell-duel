// مخزن جسيمات ثابت: 250 كائناً كحد أقصى يُعاد استعمالها بلا إنشاء كل إطار.
import { SPRITES, drawSprite } from './sprites.js';

export const MAX_PARTICLES = 250;

export function createPool() {
  const pool = new Array(MAX_PARTICLES);
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pool[i] = {
      active: false, x: 0, y: 0, vx: 0, vy: 0,
      life: 0, maxLife: 1, size: 4, sprite: SPRITES.fireEmber,
      gravity: 0, attractX: 0, attractY: 0, attractForce: 0, additive: true
    };
  }
  let cursor = 0;
  let activeCount = 0;

  function spawn(cfg) {
    let p = null;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const idx = (cursor + i) % MAX_PARTICLES;
      if (!pool[idx].active) {
        p = pool[idx];
        cursor = (idx + 1) % MAX_PARTICLES;
        break;
      }
    }
    if (!p) { p = pool[cursor]; cursor = (cursor + 1) % MAX_PARTICLES; }
    p.active = true;
    p.x = cfg.x;
    p.y = cfg.y;
    p.vx = cfg.vx || 0;
    p.vy = cfg.vy || 0;
    p.life = 0;
    p.maxLife = cfg.maxLife || 0.6;
    p.size = cfg.size || 6;
    p.sprite = cfg.sprite || SPRITES.fireEmber;
    p.gravity = cfg.gravity || 0;
    p.attractX = cfg.attractX || 0;
    p.attractY = cfg.attractY || 0;
    p.attractForce = cfg.attractForce || 0;
    p.additive = cfg.additive !== false;
  }

  function updateAndDraw(ctx, dt) {
    activeCount = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) { p.active = false; continue; }
      if (p.attractForce > 0) {
        const dx = p.attractX - p.x;
        const dy = p.attractY - p.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vx += (dx / d) * p.attractForce * dt;
        p.vy += (dy / d) * p.attractForce * dt;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const t = 1 - p.life / p.maxLife;
      drawSprite(ctx, p.sprite, p.x, p.y, p.size * (0.4 + 0.6 * t), t, p.additive);
      activeCount++;
    }
    return activeCount;
  }

  function clear() {
    for (let i = 0; i < MAX_PARTICLES; i++) pool[i].active = false;
    activeCount = 0;
  }

  return { spawn, updateAndDraw, clear, count: () => activeCount };
}
