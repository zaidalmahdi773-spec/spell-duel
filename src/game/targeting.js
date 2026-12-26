// التصويب في المطاردة: الأقرب زاوية لاتجاه السبابة ضمن 25°، أو الأقرب أفقياً إن كان forward.
export const AIM_TOLERANCE_DEG = 25;

// نصف قطر المساعدة على التصويب حول العلامة، نسبة من أصغر بعد للشاشة.
export const ASSIST_RATIO = 0.24;
export const assistRadius = (width, height) => Math.min(width, height) * ASSIST_RATIO;

// enemies: [{id, x, y, hpRatio, state}] بإحداثيات البكسل. aim: {x, y, dx, dy, forward} أو null.
export function pickTarget(enemies, aim, toleranceDeg = AIM_TOLERANCE_DEG, radius = Infinity) {
  const alive = (enemies || []).filter((e) => e.hpRatio > 0 && e.state !== 'dying');
  if (alive.length === 0) return null;
  if (aim && aim.reticle) {
    let best = null, bestD = radius;
    for (const e of alive) {
      const d = Math.hypot(e.x - aim.x, e.y - aim.y);
      if (d <= bestD) { bestD = d; best = e; }
    }
    return best;
  }
  if (!aim || aim.forward) {
    const fx = aim ? aim.x : 0;
    let best = null, bestD = Infinity;
    for (const e of alive) {
      const d = Math.abs(e.x - fx);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }
  let best = null, bestAngle = toleranceDeg + 1e-9;
  for (const e of alive) {
    const vx = e.x - aim.x, vy = e.y - aim.y;
    const len = Math.hypot(vx, vy);
    if (len === 0) return e;
    const cos = (aim.dx * vx + aim.dy * vy) / len;
    const angle = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
    if (angle <= toleranceDeg && angle < bestAngle) { bestAngle = angle; best = e; }
  }
  return best;
}

// مسار طلقة اللاعب: إلى الهدف المختار أو خارج الشاشة على امتداد الاتجاه (تخطئ).
export function shotPath(aim, enemies, width, height) {
  const target = pickTarget(enemies, aim, AIM_TOLERANCE_DEG, assistRadius(width, height));
  if (target) return { targetId: target.id, x: target.x, y: target.y, miss: false };
  if (aim && aim.reticle) return { targetId: null, x: aim.x, y: aim.y, miss: true };
  const ox = aim ? aim.x : width * 0.5;
  const oy = aim ? aim.y : height * 0.8;
  const dx = aim && !aim.forward ? aim.dx : 0;
  const dy = aim && !aim.forward ? aim.dy : -1;
  const dist = Math.hypot(width, height) * 1.5;
  return { targetId: null, x: ox + dx * dist, y: oy + dy * dist, miss: true };
}

// هدف طلقة التدريب (الدمية): forward أو انحراف 25° أو أقل، وإلا تخطئ خارج الشاشة.
export function trainingTarget(aim, ox, oy, targetX, targetY, width, height) {
  if (!aim || aim.forward) return { x: targetX, y: targetY, miss: false };
  if (aim.reticle) {
    const near = Math.hypot(targetX - aim.x, targetY - aim.y) <= assistRadius(width, height);
    return near ? { x: targetX, y: targetY, miss: false } : { x: aim.x, y: aim.y, miss: true };
  }
  const vx = targetX - ox, vy = targetY - oy;
  const len = Math.hypot(vx, vy);
  const cos = len > 0 ? (aim.dx * vx + aim.dy * vy) / len : 1;
  const angle = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  if (angle <= AIM_TOLERANCE_DEG) return { x: targetX, y: targetY, miss: false };
  const dist = Math.hypot(width, height) * 1.5;
  return { x: ox + aim.dx * dist, y: oy + aim.dy * dist, miss: true };
}
