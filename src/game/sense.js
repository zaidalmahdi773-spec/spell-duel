// الإحساس بالتوجيه: نبض نحو الهدف، واتجاه المكافآت الخفية، وظهور الرادار بعد طول توقف. دوال نقية بلا DOM.
import { angleDelta } from '../core/orientation.js';

export const SENSE_RANGE_DEG = 150;      // عرض الإحساس الكامل
export const SENSE_PAN_DEG = 90;         // زاوية الامتلاء الأفقي للصوت
export const SENSE_VIBE_DEG = 30;        // اهتزاز قصير ضمن هذه الزاوية
export const CHIME_DEG = 40;             // رنة المكافأة الخفية الموجهة ضمن هذه الزاوية
export const CHIME_MS = 1100;            // الفاصل بين الرنات
export const REWARD_LOOK_DEG = 22;       // تظهر المكافأة الخفية عند النظر ضمن هذه الزاوية
export const IDLE_RADAR_MS = 25000;      // مدة التوقف قبل إظهار الرادار
export const RADAR_SHOW_MS = 5000;       // مدة ظهور الرادار

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// من فرق الزاوية d (موجب = الهدف يميناً): الشدة، والاتجاه الصوتي، وفاصل النبض.
export function senseFromDelta(d) {
  const intensity = clamp(1 - Math.abs(d) / SENSE_RANGE_DEG, 0, 1);
  const pan = clamp(d / SENSE_PAN_DEG, -1, 1);
  const beatMs = 1100 - 850 * intensity;
  return { intensity, pan, beatMs };
}

// الهدف الحالي الواحد: أقرب ختم غير مكتمل، وإن لم يبق ختم فالبوابة المفتوحة.
export function pickSenseTarget(entities, heading) {
  const seals = (entities || []).filter((e) => e.data && e.data.seal !== undefined && e.state !== 'cleared');
  const pool = seals.length > 0
    ? seals
    : (entities || []).filter((e) => e.kind === 'portal' && e.data && !e.data.locked && e.state !== 'cleared');
  let best = null, bestAbs = Infinity;
  for (const e of pool) {
    const d = angleDelta(heading.yaw, e.yaw);
    if (Math.abs(d) < bestAbs) { bestAbs = Math.abs(d); best = e; }
  }
  return best;
}

// إشارة الإحساس الحالية كاملة: { id, d, intensity, pan, beatMs } أو null.
export function senseCue(entities, heading) {
  const target = pickSenseTarget(entities, heading);
  if (!target) return null;
  const d = angleDelta(heading.yaw, target.yaw);
  return { id: target.id, d, ...senseFromDelta(d) };
}

// أقرب مكافأة خفية (عنصر أو صندوق) ضمن 40°: { id, d, pan, intensity } أو null.
export function hiddenRewardCue(entities, heading) {
  let best = null, bestAbs = Infinity;
  for (const e of entities || []) {
    if (e.state === 'cleared') continue;
    if (e.kind !== 'item' && e.kind !== 'chest') continue;
    const d = angleDelta(heading.yaw, e.yaw);
    if (Math.abs(d) <= CHIME_DEG && Math.abs(d) < bestAbs) { bestAbs = Math.abs(d); best = { id: e.id, d }; }
  }
  if (!best) return null;
  const s = senseFromDelta(best.d);
  return { id: best.id, d: best.d, pan: s.pan, intensity: s.intensity };
}

// المكافأة مخفية حتى تنظر إليها ضمن 22°.
export function rewardVisible(entity, heading) {
  if (entity.kind !== 'item' && entity.kind !== 'chest') return true;
  return Math.abs(angleDelta(heading.yaw, entity.yaw)) <= REWARD_LOOK_DEG;
}

// حالة الرادار: يظهر 5 ثوانٍ فقط إن مرت 25 ثانية بلا تقدم.
export function radarState({ now, lastProgressAt, shownAt = null, idleMs = IDLE_RADAR_MS, showMs = RADAR_SHOW_MS }) {
  if (now - lastProgressAt < idleMs) return { visible: false, shownAt: null };
  const at = shownAt === null ? now : shownAt;
  return { visible: now - at < showMs, shownAt: at };
}

// رسائل أول رحلة: ثلاث فقط.
export const FIRST_RUN_MESSAGES = ['اتبع النبض', 'افتح كفك للإطلاق', 'إشارة الدرع للصد'];
