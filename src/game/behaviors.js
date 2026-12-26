// سلوكيات وحوش الاستكشاف: القفز عند 66%/33%، اقتراب قَبَس، درع صَقيع، انتقال زَوبَعة، والمارد يجمعها حسب عنصره.
// منطق نقي بلا DOM؛ الحالة كائن عادي والعشوائية تُمرَّر. لا يمس وضع المطاردة.
export const JUMP_THRESHOLDS = [0.66, 0.33];
export const JUMP_DEG = [45, 80];
export const JUMP_LOCK_MS = 1200;
export const EMBER = { growMs: 6000, maxScale: 1.6, hitDamage: 20, retreatStep: 0.3 };
export const FROST = { weakHits: 2, otherHits: 3 };
export const WHIRL = { periodMs: 4000, jumpDeg: [15, 30] };
export const WEAK_OF = { ember: 'ice', frost: 'lightning', whirl: 'fire' };
const MARID_KIND = { fire: 'ember', ice: 'frost', lightning: 'whirl' };
const wrapDeg = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

// نوع السلوك الفعلي: المارد يأخذ سلوك عنصره الحالي.
export function behaviorKind(type, element = null) {
  if (type === 'marid') return MARID_KIND[element] || 'ember';
  return type;
}

export function createBehavior(type, { random = Math.random } = {}) {
  const kind = behaviorKind(type);
  return {
    type, kind, random,
    scale: 1, walk: 0, yawOffset: 0,
    nextWhirlAt: null,
    shieldUp: kind === 'frost', shieldWeakHits: 0, shieldOtherHits: 0,
    jumped: JUMP_THRESHOLDS.map(() => false),
    lockUntil: -Infinity, jumpAt: -Infinity, jumpSide: 0
  };
}

function syncKind(b, element, t) {
  const kind = behaviorKind(b.type, element);
  if (kind === b.kind) return;
  b.kind = kind;
  b.shieldUp = kind === 'frost';
  b.shieldWeakHits = 0; b.shieldOtherHits = 0;
  b.nextWhirlAt = kind === 'whirl' ? t + WHIRL.periodMs : null;
}

// خطوة زمنية: تعيد أحداث enemy-jump وenemy-reach وenemy-blink وتحدّث الحجم والإزاحة.
export function stepBehavior(b, { t, dtMs = 0, hpRatio = 1, element = null } = {}) {
  const events = [];
  syncKind(b, element, t);
  const dt = Math.max(0, dtMs);

  // القفز عند 66% ثم 33% من الصحة: يتلاشى ويظهر 45–80° يميناً أو يساراً.
  for (let i = 0; i < JUMP_THRESHOLDS.length; i++) {
    if (b.jumped[i] || hpRatio > JUMP_THRESHOLDS[i]) continue;
    b.jumped[i] = true;
    const side = b.random() < 0.5 ? -1 : 1;
    const angle = JUMP_DEG[0] + b.random() * (JUMP_DEG[1] - JUMP_DEG[0]);
    b.yawOffset = wrapDeg(b.yawOffset + side * angle);
    b.lockUntil = t + JUMP_LOCK_MS;
    b.jumpAt = t; b.jumpSide = side;
    events.push({ type: 'enemy-jump', side, angle, index: i, yawOffset: b.yawOffset, until: b.lockUntil });
    break;
  }

  const locked = t < b.lockUntil;
  if (b.kind === 'ember' && !locked) {
    // يقترب تدريجياً حتى الحجم 1.6 خلال 6 ثوانٍ، وعند الوصول يضرب 20 ثم يتراجع.
    b.walk += dt / EMBER.growMs;
    b.scale = 1 + (EMBER.maxScale - 1) * Math.min(1, b.walk);
    if (b.walk >= 1) {
      b.walk = Math.max(0, b.walk - EMBER.retreatStep);
      b.scale = 1 + (EMBER.maxScale - 1) * Math.min(1, b.walk);
      events.push({ type: 'enemy-reach', damage: EMBER.hitDamage });
    }
  }
  if (b.kind === 'whirl' && !locked) {
    if (b.nextWhirlAt === null) b.nextWhirlAt = t + WHIRL.periodMs;
    if (t >= b.nextWhirlAt) {
      const sign = b.random() < 0.5 ? -1 : 1;
      const deg = WHIRL.jumpDeg[0] + b.random() * (WHIRL.jumpDeg[1] - WHIRL.jumpDeg[0]);
      b.yawOffset = wrapDeg(b.yawOffset + sign * deg);
      b.nextWhirlAt = t + WHIRL.periodMs;
      events.push({ type: 'enemy-blink', deg: sign * deg, yawOffset: b.yawOffset });
    }
  }
  return events;
}

// هل يمنع درع صَقيع الإصابة؟ الضعيف يمر وينقص الدرع، وغيره يُمتص وينقص الدرع.
// يعيد { absorbed, shieldBroke, kind }.
export function behaviorHit(b, { spell = 'fire', element = null, t = 0 } = {}) {
  syncKind(b, element, t);
  if (b.kind === 'ember') {
    // إصابة قَبَس تعيده خطوة إلى الخلف.
    b.walk = Math.max(0, b.walk - EMBER.retreatStep);
    b.scale = 1 + (EMBER.maxScale - 1) * Math.min(1, b.walk);
    return { absorbed: false, shieldBroke: false, kind: b.kind };
  }
  if (b.kind !== 'frost' || !b.shieldUp) return { absorbed: false, shieldBroke: false, kind: b.kind };
  const weak = WEAK_OF.frost;
  if (spell === weak) {
    b.shieldWeakHits += 1;
    const broke = b.shieldWeakHits >= FROST.weakHits;
    if (broke) b.shieldUp = false;
    return { absorbed: false, shieldBroke: broke, kind: b.kind };
  }
  b.shieldOtherHits += 1;
  const broke = b.shieldOtherHits >= FROST.otherHits;
  if (broke) b.shieldUp = false;
  return { absorbed: true, shieldBroke: broke, kind: b.kind };
}

// هل يستطيع الوحش الهجوم الآن؟ (لا هجوم أثناء توقف الظهور بعد القفز)
export function attackAllowed(b, t) {
  return t >= b.lockUntil;
}

// شفافية التلاشي بعد القفز: 1 مخفي تماماً، 0 ظاهر. الوقت بالمللي ثانية.
export function jumpFade(b, t) {
  const age = t - b.jumpAt;
  if (!Number.isFinite(age) || age < 0 || age >= 460) return 0;
  return age < 200 ? 1 - age / 200 : (age - 200) / 260;
}
