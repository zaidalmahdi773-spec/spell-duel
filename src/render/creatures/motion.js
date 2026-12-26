// دوال حركة الكائنات النقية: تحضير الهجمة، الارتداد عند الإصابة، وتعتيم المكان المظلم. بلا DOM.
export const WINDUP_MAX_SCALE = 1.3;
export const WINDUP_DIP = 0.12;      // هبوط الكائن أثناء الاندفاع (نسبة إلى حجمه)
export const HURT_RECOIL_MS = 120;
export const HURT_FREEZE_MS = 60;
export const MIN_LIGHT = 0.6;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// التحضير: يكبر تدريجياً حتى 1.3 ويهبط قليلاً كأنه يندفع (نسب إلى الحجم).
export function windupPose(charge) {
  const c = clamp01(charge);
  const k = c * c;
  return { scale: 1 + (WINDUP_MAX_SCALE - 1) * k, dip: WINDUP_DIP * k };
}

// الإصابة: ارتداد للخلف خلال 120ms (تصغير 18% وإزاحة للخلف)، وتجميد الحركة أول 60ms.
export function hurtPose(elapsedMs) {
  const ms = Math.max(0, elapsedMs);
  if (ms >= HURT_RECOIL_MS) return { active: false, frozen: false, scale: 1, back: 0 };
  const k = 1 - ms / HURT_RECOIL_MS;
  return { active: true, frozen: ms < HURT_FREEZE_MS, scale: 1 - 0.18 * k, back: -0.22 * k };
}

// سطوع الفيديو (0..1) → معامل إضاءة الكائن، لا يقل عن 0.6 مهما كان المكان مظلماً.
export function lightFactor(brightness) {
  const b = clamp01(brightness);
  return Math.max(MIN_LIGHT, Math.min(1, MIN_LIGHT + (b / 0.3) * (1 - MIN_LIGHT)));
}

export function shadeAlpha(brightness) {
  return 1 - lightFactor(brightness);
}
