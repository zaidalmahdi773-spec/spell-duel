// وضعية اليد أمر، لا تحكم مستمر. دوال نقية: الوقت بالمللي ثانية.
// المدخل gesture هو ناتج createStabilizer على readHand.
//   victory / horns / three  تفعّل قدرة وتبقى. ما دامت قدرة مسلّحة لا تبدّلها وضعية أخرى
//   fist    تلغي القدرة (الطريق الوحيد لإلغائها بالإيماءة)      palm  ترفع الدرع أو تنزله      point  تطلق

export const DEFAULT_MAP = {
  horns: 'lightning',   // روك
  victory: 'ice',       // نصر
  three: 'fire',        // ثلاثة أصابع
};
// arcane لا إيماءة لها حالياً، وتُختار بالزر.

export function createAbilityController({
  map = DEFAULT_MAP,
  armMs = 250,
  cancelMs = 600,      // طويلة لأن اليد المسترخية تشبه القبضة
  palmMs = 300, releaseMs = 400,
  pointMs = 100, repeatMs = 900, castGuardMs = 300,
} = {}) {
  let spell, shield, armedAt, pose, since, used;
  let palmSeen, palmSince, palmUsed, pointSeen, shotAt, fresh;

  function reset() {
    spell = null; shield = false; armedAt = -Infinity;
    pose = 'none'; since = 0; used = false;
    palmSeen = -Infinity; palmSince = 0; palmUsed = false;
    pointSeen = -Infinity; shotAt = -Infinity; fresh = false;
  }
  reset();

  function lower(events) {
    if (shield) { shield = false; events.push({ type: 'shield-off' }); }
  }

  function arm(next, t, events) {
    lower(events);
    spell = next;
    armedAt = t;
    events.push({ type: 'arm', spell });
  }

  return {
    get spell() { return spell; },
    get shield() { return shield; },

    // يعيد قائمة أحداث: arm | cancel | cast | shield-on | shield-off
    update({ gesture, t }) {
      const events = [];
      if (gesture !== pose) { pose = gesture; since = t; used = false; }
      const held = t - since;

      if (pose === 'palm') {
        // رفعة جديدة فقط بعد غياب الكف releaseMs، كي لا يقلب انقطاعُ التتبع الدرعَ
        if (t - palmSeen > releaseMs) { palmSince = t; palmUsed = false; }
        palmSeen = t;
        if (!palmUsed && t - palmSince >= palmMs) {
          palmUsed = true;
          shield = !shield;
          events.push({ type: shield ? 'shield-on' : 'shield-off' });
        }
      } else if (pose === 'fist') {
        if (!used && spell && held >= cancelMs) {
          used = true;
          spell = null;
          events.push({ type: 'cancel' });
        }
      } else if (Object.hasOwn(map, pose)) {
        if (!used && !spell && held >= armMs) {
          used = true;
          arm(map[pose], t, events);
        }
      } else if (pose === 'point') {
        if (since === t) fresh = t - pointSeen > 250;   // ومضة قصيرة ليست إشارة جديدة
        pointSeen = t;
        if (spell && held >= pointMs && t - armedAt >= castGuardMs &&
            (fresh || t - shotAt >= repeatMs)) {
          fresh = false;
          shotAt = t;
          lower(events);
          events.push({ type: 'cast', spell });
        }
      }
      return events;
    },

    // اختفت اليد: يبدأ توقيت أي وضعية من جديد، والقدرة المسلّحة تبقى كما هي.
    handLost() { pose = 'none'; used = false; },

    // أزرار الشاشة (اللمس اختيار متعمد فيبدّل التعويذة)
    select(next, t) {
      const events = [];
      if (!next) return events;
      used = true;
      if (next !== spell) arm(next, t, events);
      else lower(events);
      return events;
    },
    toggleShield() {
      shield = !shield;
      return [{ type: shield ? 'shield-on' : 'shield-off' }];
    },

    dropShield() { shield = false; },
    reset,
  };
}
