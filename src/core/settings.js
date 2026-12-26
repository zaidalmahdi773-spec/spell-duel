// إعدادات الحساسية: قيم افتراضية، حدود، قراءة وكتابة محمية بـ try/catch. دوال نقية بلا DOM.
export const SETTINGS_KEY = 'spell-duel-settings-v1';

export const LIMITS = {
  cancelMs: [400, 1200],     // مدة القبضة للإلغاء
  repeatMs: [500, 900],      // فاصل الإطلاق المتكرر
  reticleLift: [0.6, 2.0]    // ارتفاع علامة التصويب فوق الكف (نسبة إلى الكف)
};

export const DEFAULT_SETTINGS = { cancelMs: 600, repeatMs: 650, reticleLift: 1.2 };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// يدمج قيماً ناقصة أو خارج الحدود مع الافتراضية.
export function normalizeSettings(raw) {
  const out = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(LIMITS)) {
      const v = Number(raw[key]);
      if (Number.isFinite(v)) out[key] = clamp(v, LIMITS[key][0], LIMITS[key][1]);
    }
  }
  return out;
}

export function loadSettings(storage) {
  try {
    if (!storage) return { ...DEFAULT_SETTINGS };
    const text = storage.getItem(SETTINGS_KEY);
    if (!text) return { ...DEFAULT_SETTINGS };
    return normalizeSettings(JSON.parse(text));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings, storage) {
  try {
    if (!storage) return false;
    storage.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
    return true;
  } catch {
    return false;
  }
}
