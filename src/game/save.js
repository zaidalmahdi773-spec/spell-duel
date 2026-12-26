// الحفظ في localStorage: مجموع الجوهر، أفضل زمن، وعدد ما قتلت من كل كائن. كل الوصول محمي بـ try/catch.
export const SAVE_KEY = 'spell-duel-save-v1';
export const KILL_TYPES = ['ember', 'frost', 'whirl', 'marid'];

export function defaultSave() {
  return { essence: 0, seals: 0, bestTimeMs: null, kills: { ember: 0, frost: 0, whirl: 0, marid: 0 } };
}

function safeStorage() {
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

// يدمج محفوظاً قديماً أو ناقصاً مع القيم الافتراضية دون كسر الأنواع.
function normalize(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  base.essence = Number.isFinite(raw.essence) && raw.essence > 0 ? Math.floor(raw.essence) : 0;
  base.seals = Number.isFinite(raw.seals) && raw.seals > 0 ? Math.floor(raw.seals) : 0;
  base.bestTimeMs = Number.isFinite(raw.bestTimeMs) && raw.bestTimeMs > 0 ? raw.bestTimeMs : null;
  const kills = raw.kills && typeof raw.kills === 'object' ? raw.kills : {};
  for (const type of KILL_TYPES) {
    base.kills[type] = Number.isFinite(kills[type]) && kills[type] > 0 ? Math.floor(kills[type]) : 0;
  }
  return base;
}

export function loadSave(storage = safeStorage()) {
  try {
    if (!storage) return defaultSave();
    const text = storage.getItem(SAVE_KEY);
    if (!text) return defaultSave();
    return normalize(JSON.parse(text));
  } catch {
    return defaultSave();
  }
}

export function writeSave(save, storage = safeStorage()) {
  try {
    if (!storage) return false;
    storage.setItem(SAVE_KEY, JSON.stringify(normalize(save)));
    return true;
  } catch {
    return false;
  }
}

// يضيف قتلة كائن إلى نسخة جديدة من الحفظ.
export function recordKill(save, type) {
  const next = normalize(save);
  if (!KILL_TYPES.includes(type)) return next;
  next.kills[type] += 1;
  return next;
}

// يسجل نتيجة رحلة: الجوهر المكتسب، القتلات، وأفضل زمن عند الفوز فقط.
export function recordRun(save, { essence = 0, seals = 0, kills = {}, timeMs = null, won = false } = {}) {
  const next = normalize(save);
  if (Number.isFinite(essence) && essence > 0) next.essence += Math.floor(essence);
  if (Number.isFinite(seals) && seals > 0) next.seals += Math.floor(seals);
  for (const type of KILL_TYPES) {
    const n = kills && Number.isFinite(kills[type]) ? Math.floor(kills[type]) : 0;
    if (n > 0) next.kills[type] += n;
  }
  if (won && Number.isFinite(timeMs) && timeMs > 0 && (next.bestTimeMs === null || timeMs < next.bestTimeMs)) {
    next.bestTimeMs = timeMs;
  }
  return next;
}
