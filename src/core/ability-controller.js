// وضعية اليد أمر، لا تحكم مستمر. دوال نقية: الوقت بالمللي ثانية.
// المدخل gesture هو ناتج createStabilizer على readHand.
//   point / victory / three  تفعّل تعويذة وتبقى (برق / جليد / نار)
//   palm   تطلق التعويذة المسلّحة        fist  تلغيها        horns  ترفع الدرع أو تنزله
// الإطلاق (كف مفتوحة) والإلغاء (قبضة) أبعد وضعيتين عن بعضهما، فلا يختلطان.

export const DEFAULT_MAP = {
  point: 'lightning',   // سبابة للأعلى
  victory: 'ice',       // نصر
  three: 'fire',        // ثلاثة أصابع
};
// arcane لا إيماءة لها حالياً، وتُختار بالزر.

export function createAbilityController({
  map = DEFAULT_MAP,
  armMs = 250,
  cancelMs = 600,      // طويلة لأن اليد المسترخية تشبه القبضة
  shieldMs = 250, releaseMs = 400,
  repeatMs = 650, castGuardMs = 250,
} = {}) {
  let spell, shield, armedAt, pose, since, used;
  let hornsSeen, hornsSince, hornsUsed, palmSeen, shotAt, fresh;

  function reset() {
    spell = null; shield = false; armedAt = -Infinity;
    pose = 'none'; since = 0; used = false;
    hornsSeen = -Infinity; hornsSince = 0; hornsUsed = false;
    palmSeen = -Infinity; shotAt = -Infinity; fresh = false;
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

      if (pose === 'horns') {
        // رفعة جديدة فقط بعد غياب الإشارة releaseMs، كي لا يقلب انقطاعُ التتبع الدرعَ
        if (t - hornsSeen > releaseMs) { hornsSince = t; hornsUsed = false; }
        hornsSeen = t;
        if (!hornsUsed && t - hornsSince >= shieldMs) {
          hornsUsed = true;
          shield = !shield;
          events.push({ type: shield ? 'shield-on' : 'shield-off' });
        }
      } else if (pose === 'fist') {
        if (!used && spell && held >= cancelMs) {
          used = true;
          spell = null;
          events.push({ type: 'cancel' });
        }
      } else if (pose === 'palm') {
        if (since === t) fresh = t - palmSeen > 200;   // ومضة قصيرة ليست إشارة جديدة
        palmSeen = t;
        if (spell && t - armedAt >= castGuardMs && (fresh || t - shotAt >= repeatMs)) {
          fresh = false;
          shotAt = t;
          lower(events);
          events.push({ type: 'cast', spell });
        }
      } else if (Object.hasOwn(map, pose)) {
        if (!used && !spell && held >= armMs) {
          used = true;
          arm(map[pose], t, events);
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
    // تعديل الحساسية من الإعدادات دون فقدان التعويذة المسلّحة أو الدرع.
    configure({ cancelMs: nextCancel, repeatMs: nextRepeat } = {}) {
      if (Number.isFinite(nextCancel) && nextCancel > 0) cancelMs = nextCancel;
      if (Number.isFinite(nextRepeat) && nextRepeat > 0) repeatMs = nextRepeat;
    },
    reset,
  };
}
