// الغنائم: جواهر وصحة وطاقة تسقط عند موت الكائنات. دوال نقية بلا DOM، الوقت بالمللي ثانية.
export const LOOT_TTL_MS = 8000;
export const HOVER_COLLECT_MS = 300;
export const ESSENCE_VALUE = 1;
export const HEALTH = { kind: 'health', chance: 0.25, value: 15 };
export const MANA = { kind: 'mana', chance: 0.35, value: 30 };
export const LOOT_RADIUS = 0.07;        // نصف قطر الجمع نسبةً إلى أصغر بُعد للشاشة
export const ATTRACT_SPEED = 0.9;       // سرعة الانجذاب بين الغرف (نسب/ثانية)

// ما يسقطه كائن ميت: جوهر دائماً، ثم كرة صحة وكرة طاقة باحتمالين مستقلين.
export function rollDrops(random = Math.random) {
  const drops = [{ kind: 'essence', value: ESSENCE_VALUE }];
  if (random() < HEALTH.chance) drops.push({ kind: 'health', value: HEALTH.value });
  if (random() < MANA.chance) drops.push({ kind: 'mana', value: MANA.value });
  return drops;
}

export function createLoot({ random = Math.random } = {}) {
  let items = [];
  let nextId = 1;
  let lastT = 0;

  function reset() { items = []; nextId = 1; lastT = 0; }

  // إسقاط غنائم كائن عند موضعه (nx, ny نسبتان من الشاشة) مع تشتيت بسيط.
  function drop(enemy, t, { spread = 0.05 } = {}) {
    const born = [];
    for (const d of rollDrops(random)) {
      const item = {
        id: nextId++, kind: d.kind, value: d.value,
        nx: Math.min(0.92, Math.max(0.08, enemy.nx + (random() - 0.5) * spread * 2)),
        ny: Math.min(0.6, Math.max(0.12, enemy.ny + (random() - 0.5) * spread)),
        bornAt: t, hoverSince: null, remove: false
      };
      items.push(item);
      born.push({ id: item.id, kind: item.kind, nx: item.nx, ny: item.ny });
    }
    return born;
  }

  const hit = (item, x, y, px, py, radius) =>
    item && Math.hypot(item.nx * px - x, item.ny * py - y) <= radius;

  // update: يقبض { hand, touch, width, height, attractAll, target, mods }
  // hand/touch = {x, y} بالبكسل أو null. يعيد أحداث loot-pickup و loot-expire.
  function update(t, input = {}) {
    const events = [];
    const { hand = null, touch = null, width = 1, height = 1, attractAll = false, attractDelayMs = 0, target = null, mods = {} } = input;
    const minSide = Math.min(width, height);
    const radius = minSide * LOOT_RADIUS * (mods.collectRadiusMul || 1);
    const dt = Math.max(0, (t - lastT) / 1000);
    lastT = t;
    const tx = target ? target.x : width * 0.5;
    const ty = target ? target.y : height * 0.8;

    for (const item of items) {
      if (item.remove) continue;
      if (t - item.bornAt >= LOOT_TTL_MS) {
        item.remove = true;
        events.push({ type: 'loot-expire', id: item.id });
        continue;
      }
      if (attractAll) {
        // تتناثر الغنائم لحظة ثم تنجذب نحو اللاعب وتُجمع
        if (attractDelayMs > 0 && t - item.bornAt < attractDelayMs) continue;
        const dx = tx - item.nx * width, dy = ty - item.ny * height;
        const dist = Math.hypot(dx, dy);
        if (dist <= Math.max(radius, minSide * ATTRACT_SPEED * dt)) {
          item.remove = true;
          events.push({ type: 'loot-pickup', id: item.id, kind: item.kind, value: item.value, auto: true });
        } else {
          const step = minSide * ATTRACT_SPEED * dt;
          item.nx += (dx / dist) * step / width;
          item.ny += (dy / dist) * step / height;
        }
        continue;
      }
      if (touch && hit(item, touch.x, touch.y, width, height, radius)) {
        item.remove = true;
        events.push({ type: 'loot-pickup', id: item.id, kind: item.kind, value: item.value, auto: false });
        continue;
      }
      if (hand && hit(item, hand.x, hand.y, width, height, radius)) {
        if (item.hoverSince === null) item.hoverSince = t;
        if (t - item.hoverSince >= HOVER_COLLECT_MS) {
          item.remove = true;
          events.push({ type: 'loot-pickup', id: item.id, kind: item.kind, value: item.value, auto: false });
        }
      } else {
        item.hoverSince = null;
      }
    }
    items = items.filter((i) => !i.remove);
    return events;
  }

  // عناصر عرض الإطار: {id, kind, nx, ny, age, progress} — progress = نسبة زمن الجمع باليد.
  function getItems(t = lastT) {
    return items.map((i) => ({
      id: i.id, kind: i.kind, nx: i.nx, ny: i.ny,
      age: t - i.bornAt,
      progress: i.hoverSince === null ? 0 : Math.min(1, (t - i.hoverSince) / HOVER_COLLECT_MS),
      radius: LOOT_RADIUS
    }));
  }

  return { reset, drop, update, getItems, count: () => items.length };
}
