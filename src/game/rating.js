// تقييم رحلة الاستكشاف: S/A/B/C حسب الفوز والزمن والصد المثالي. المدة المستهدفة 5 دقائق. دالة نقية.
export const TARGET_TIME_MS = 5 * 60 * 1000;
export const RATINGS = ['S', 'A', 'B', 'C'];

// won: هل فاز؛ timeMs: زمن الرحلة؛ perfect: عدد الصد المثالي.
export function rateRun({ won = false, timeMs = 0, perfect = 0 } = {}) {
  if (!won) return 'C';
  const t = Math.max(0, timeMs || 0);
  if (t <= TARGET_TIME_MS * 0.9 && perfect >= 3) return 'S';
  if (t <= TARGET_TIME_MS && perfect >= 1) return 'A';
  if (t <= TARGET_TIME_MS * 1.4) return 'B';
  return 'C';
}

export function ratingLabel(rating) {
  if (rating === 'S') return 'رحلة مثالية';
  if (rating === 'A') return 'رحلة ممتازة';
  if (rating === 'B') return 'رحلة جيدة';
  return 'أكمل الرحلة';
}
