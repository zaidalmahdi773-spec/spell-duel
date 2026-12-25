// الآثار: يختار اللاعب 1 من 3 بعد كل قتال بتثبيت اليد 1.2s أو باللمس. دوال نقية بلا DOM.
export const HOVER_PICK_MS = 1200;
export const CHOICE_COUNT = 3;

// مواضع بطاقات الاختيار الثلاث على الشاشة (بكسل) — مشتركة بين المنطق والرسم.
export function relicCardRects(width, height) {
  const margin = width * 0.04, gap = width * 0.03;
  const w = (width - margin * 2 - gap * 2) / 3;
  const h = Math.min(height * 0.36, w * 1.5);
  const y = height * 0.3;
  return [0, 1, 2].map((i) => ({ x: margin + i * (w + gap), y, w, h }));
}

// الآثار الثمانية: كل أثر يعدّل كائن المضاعفات (mods) المستخدم في القتال والغنائم.
export const RELIC_DEFS = [
  { id: 'fireDamage', name: 'قلب اللهب', desc: 'ضرر النار +25%' },
  { id: 'iceFreeze', name: 'نَفَس الصقيع', desc: 'التجمد أطول 1.5 ثانية' },
  { id: 'lightningChain', name: 'قوس مزدوج', desc: 'البرق يقفز لهدفين' },
  { id: 'maxHp', name: 'درع الحياة', desc: 'الصحة القصوى +25' },
  { id: 'manaReturn', name: 'نبع الطاقة', desc: 'عودة الطاقة +40%' },
  { id: 'perfectMana', name: 'صد الثناء', desc: 'الصد المثالي يعيد 30 طاقة' },
  { id: 'slowDrain', name: 'ترس الرشيد', desc: 'الدرع يستنزف أبطأ 40%' },
  { id: 'magnet', name: 'جذب الغنائم', desc: 'الجمع من مسافة مضاعفة' }
];

// يعيد نسخة جديدة من mods بعد تطبيق الأثر.
export function applyRelic(mods, id) {
  const m = { ...mods };
  if (id === 'fireDamage') m.fireMul = (m.fireMul || 1) + 0.25;
  else if (id === 'iceFreeze') m.freezeExtraMs = (m.freezeExtraMs || 0) + 1500;
  else if (id === 'lightningChain') m.chainExtra = (m.chainExtra || 0) + 1;
  else if (id === 'maxHp') m.maxHpBonus = (m.maxHpBonus || 0) + 25;
  else if (id === 'manaReturn') m.manaRegenMul = ((m.manaRegenMul || 1) * 1.4);
  else if (id === 'perfectMana') m.perfectMana = (m.perfectMana || 0) + 30;
  else if (id === 'slowDrain') m.shieldDrainMul = (m.shieldDrainMul || 1) * 0.6;
  else if (id === 'magnet') m.collectRadiusMul = (m.collectRadiusMul || 1) * 2;
  return m;
}

// ثلاثة آثار عشوائية مختلفة غير مملوكة (أو أقل إن لم يبقَ غيرها).
export function rollRelicChoices(random = Math.random, owned = []) {
  const pool = RELIC_DEFS.map((r) => r.id).filter((id) => !owned.includes(id));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, CHOICE_COUNT);
}

// شاشة الاختيار: تثبيت اليد على بطاقة 1.2s أو لمسها. rects إحداثيات البطاقات بالبكسل.
export function createRelicPicker(choices, t0 = 0) {
  let active = choices.length > 0;
  let picked = null;
  let hoverId = null, hoverSince = t0, progress = 0, hoverIndex = -1;
  const inside = (r, p) => p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  function update(t, { hand = null, touch = null, rects = [] } = {}) {
    if (!active) return { picked: null, progress: 0, hoverIndex: -1 };
    if (touch) {
      const idx = choices.findIndex((_, i) => rects[i] && inside(rects[i], touch));
      if (idx >= 0) return pick(idx);
    }
    if (hand) {
      const idx = choices.findIndex((_, i) => rects[i] && inside(rects[i], hand));
      if (idx >= 0) {
        const id = choices[idx];
        if (id !== hoverId) { hoverId = id; hoverSince = t; }
        hoverIndex = idx;
        progress = Math.min(1, (t - hoverSince) / HOVER_PICK_MS);
        if (t - hoverSince >= HOVER_PICK_MS) return pick(idx);
      } else {
        hoverId = null; hoverIndex = -1; progress = 0;
      }
    } else {
      hoverId = null; hoverIndex = -1; progress = 0;
    }
    return { picked: null, progress, hoverIndex };
  }

  function pick(idx) {
    active = false; picked = choices[idx];
    return { picked, progress: 1, hoverIndex: idx };
  }

  return {
    choices: () => [...choices],
    isActive: () => active,
    getPicked: () => picked,
    getProgress: () => progress,
    getHoverIndex: () => hoverIndex,
    update
  };
}
