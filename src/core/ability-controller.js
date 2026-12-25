// الإيماءة تفعّل القدرة ولا تتحكم فيها باستمرار. دوال نقية: الوقت بالمللي ثانية.
// المدخل gesture هو ناتج createStabilizer (أسماء readHand)، لا الإطار الخام.

// المفتاح = وضعية اليد كما يسميها readHand، القيمة = القدرة التي تفعّلها
export const DEFAULT_MAP = {
  fire: 'fire',        // مسدس  ← نار
  ice: 'lightning',    // روك   ← كهرباء
  lightning: 'ice',    // نصر   ← جليد
  arcane: 'arcane',    // قبضة  ← طاقة
};
const PALM = 'shield'; // الكف المفتوحة

export function createAbilityController({
  map = DEFAULT_MAP, armMs = 250, switchMs = 500, palmMs = 350, castGuardMs = 300,
} = {}) {
  let spell = null, shield = false, armedAt = -Infinity;
  let pose = 'none', since = 0, used = false;

  return {
    get spell() { return spell; },
    get shield() { return shield; },

    // يعيد قائمة أحداث: arm | cancel | cast | shield-on | shield-off
    update({ gesture, flick = false, t }) {
      const events = [];
      if (gesture !== pose) { pose = gesture; since = t; used = false; }
      const held = t - since;

      if (!used && pose === PALM && held >= palmMs) {
        used = true;               // كل رفعة كف تنفذ أمراً واحداً
        if (spell) { spell = null; events.push({ type: 'cancel' }); }
        else { shield = !shield; events.push({ type: shield ? 'shield-on' : 'shield-off' }); }
      } else if (!used && Object.hasOwn(map, pose)) {
        const next = map[pose];
        // الاستبدال أبطأ من التفعيل، لأن اليد حرة وقد تمر بوضعيات عابرة
        if (next !== spell && held >= (spell ? switchMs : armMs)) {
          used = true;
          if (shield) { shield = false; events.push({ type: 'shield-off' }); }
          spell = next;
          armedAt = t;
          events.push({ type: 'arm', spell });
        }
      }

      // الإطلاق مستقل عن وضعية اليد. الكف مستثناة كي لا يصير رفعها للإلغاء طلقة
      if (flick && spell && pose !== PALM && t - armedAt >= castGuardMs) {
        events.push({ type: 'cast', spell });
      }
      return events;
    },

    // اختيار من زر التعويذة: يلغي الدرع ويسلّح القدرة فوراً بلا انتظار إشارة
    select(next, t) {
      if (!next) return [];
      const events = [];
      if (shield) { shield = false; events.push({ type: 'shield-off' }); }
      if (next !== spell) {
        spell = next;
        events.push({ type: 'arm', spell: next });
      }
      armedAt = t;
      used = true;               // وضعية اليد الحالية لا تعيد التفعيل فوق اختيار الزر
      return events;
    },

    // زر الدرع: يبدّل الدرع، ويلغي القدرة المسلّحة عند رفعه
    toggleShield() {
      const events = [];
      used = true;
      if (shield) {
        shield = false;
        events.push({ type: 'shield-off' });
      } else {
        if (spell) { spell = null; events.push({ type: 'cancel' }); }
        shield = true;
        events.push({ type: 'shield-on' });
      }
      return events;
    },

    dropShield() { shield = false; },   // حين تنفد طاقة الدرع في rules.js
    reset() { spell = null; shield = false; pose = 'none'; used = false; armedAt = -Infinity; },
  };
}

// حركة رفع سريعة لليد، مقاسة بحجم الكف كي لا تتأثر ببعد اليد
export function createFlickDetector({ palmsPerSec = 5, windowMs = 120, cooldownMs = 350 } = {}) {
  let trail = [], last = -Infinity;
  return {
    reset() { trail = []; },
    update({ palmY, palmSize, t }) {
      trail.push({ t, y: palmY });
      while (t - trail[0].t > windowMs) trail.shift();
      const dt = (t - trail[0].t) / 1000;
      if (dt < 0.06 || t - last < cooldownMs) return false;
      if ((trail[0].y - palmY) / palmSize / dt <= palmsPerSec) return false;
      last = t;
      trail = [];
      return true;
    },
  };
}
