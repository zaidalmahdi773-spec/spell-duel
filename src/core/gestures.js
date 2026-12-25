// تصنيف إشارة اليد. المدخل: 21 نقطة بالبكسل (بعد createCoverMapper)،
// وليس بإحداثيات 0..1، لأن نسبة أبعاد الفيديو تشوّه المسافات.
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function extended(pts, mcp, pip, tip) {
  const wrist = pts[0];
  return dist(pts[tip], wrist) > dist(pts[pip], wrist) * 1.13 &&
         dist(pts[tip], wrist) > dist(pts[mcp], wrist) * 1.32;
}

export function readHand(pts) {
  const palmSize = dist(pts[0], pts[9]) || 1;
  const i = extended(pts, 5, 6, 8);
  const m = extended(pts, 9, 10, 12);
  const r = extended(pts, 13, 14, 16);
  const p = extended(pts, 17, 18, 20);

  let gesture = 'none';
  if (i && m && r && p) gesture = 'shield';
  else if (i && !m && !r && !p) gesture = 'fire';
  else if (i && m && !r && !p) gesture = 'lightning';
  else if (i && !m && !r && p) gesture = 'ice';
  else if (!i && !m && !r && !p) gesture = 'arcane';

  return { gesture, palmSize, thumbRatio: dist(pts[4], pts[5]) / palmSize };
}

// لا تتغير الإشارة إلا إذا ثبتت الجديدة مدة holdMs (مستقل عن عدد الإطارات).
export function createStabilizer(holdMs = 140) {
  let stable = 'none', candidate = 'none', since = 0;
  return {
    update(gesture, t) {
      if (gesture !== candidate) { candidate = gesture; since = t; }
      if (t - since >= holdMs) stable = candidate;
      return stable;
    },
    reset() { stable = candidate = 'none'; since = 0; },
  };
}
