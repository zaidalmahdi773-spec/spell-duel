// readHand تعيد اسم "وضعية اليد" لا اسم التعويذة.
// مرّر لها worldLandmarks من MediaPipe (ثلاثية الأبعاد) كي تُقرأ السبابة
// حتى حين تشير نحو عمق الشاشة. aimFromPoints تأخذ نقاط الشاشة بالبكسل.
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));

function extended(pts, mcp, pip, tip) {
  const wrist = pts[0];
  return dist(pts[tip], wrist) > dist(pts[pip], wrist) * 1.13 &&
         dist(pts[tip], wrist) > dist(pts[mcp], wrist) * 1.32;
}

// [سبابة, وسطى, بنصر, خنصر] — الإبهام مُهمَل عمداً لأنه أقل الأصابع ثباتاً
const POSES = {
  '1111': 'palm',    // درع
  '0000': 'fist',    // إلغاء
  '1000': 'point',   // إطلاق
  '1100': 'victory',
  '1110': 'three',
  '1001': 'horns',
};

const FINGERS = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]];

export function readHand(pts) {
  const key = FINGERS
    .map(([a, b, c]) => (extended(pts, a, b, c) ? 1 : 0)).join('');
  // القبضة تلغي التعويذة، فتُشترط أصابع منطوية فعلاً لا يد مسترخية أو مقروءة جزئياً
  if (key === '0000' && !FINGERS.every(([, pip, tip]) => dist(pts[tip], pts[0]) < dist(pts[pip], pts[0]))) {
    return { gesture: 'none', fingers: key };
  }
  return { gesture: POSES[key] || 'none', fingers: key };
}

// اتجاه السبابة على الشاشة. forward = الإصبع نحو العمق، فالهدف هو الأمام.
export function aimFromPoints(pts, forwardRatio = 0.45) {
  const base = pts[5], tip = pts[8];
  const palm = Math.hypot(pts[9].x - pts[0].x, pts[9].y - pts[0].y) || 1;
  const dx = tip.x - base.x, dy = tip.y - base.y;
  const len = Math.hypot(dx, dy);
  if (len / palm < forwardRatio) return { x: tip.x, y: tip.y, dx: 0, dy: 0, forward: true };
  return { x: tip.x, y: tip.y, dx: dx / len, dy: dy / len, forward: false };
}

// علامة التصويب فوق الكف: حيث تضع يدك تذهب التعويذة (أثبت من اتجاه إصبع نحو العمق).
export function reticleFromPoints(pts, lift = 1.2) {
  const palm = Math.hypot(pts[9].x - pts[0].x, pts[9].y - pts[0].y) || 1;
  return { x: pts[9].x, y: pts[9].y - palm * lift, ox: pts[9].x, oy: pts[9].y, reticle: true };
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
