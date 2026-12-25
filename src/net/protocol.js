// الرسائل المتبادلة بين الهاتفين. لا توقيت مطلق: ساعتا الهاتفين غير متطابقتين.
// المهاجم يرسل cast، والمدافع يحسب النتيجة من لحظة الاستلام ويرد بـ impact.
export const PROTOCOL_VERSION = 1;
export const SPELL_IDS = ['fire', 'lightning', 'ice', 'arcane'];
export const RESULTS = ['hit', 'blocked', 'perfect'];

export const makeCast = (id, spell) => ({ v: PROTOCOL_VERSION, type: 'cast', id, spell });
export const makeImpact = (castId, result, damage, hp) =>
  ({ v: PROTOCOL_VERSION, type: 'impact', castId, result, damage, hp });
export const makeHello = () => ({ v: PROTOCOL_VERSION, type: 'hello' });
export const makeRematch = () => ({ v: PROTOCOL_VERSION, type: 'rematch' });

const isCount = (n) => Number.isInteger(n) && n >= 0;

// يعيد الرسالة إن كانت سليمة، وإلا null. لا يثق بأي شيء قادم من الشبكة.
export function parseMessage(m) {
  if (!m || typeof m !== 'object' || m.v !== PROTOCOL_VERSION) return null;
  if (m.type === 'hello') return makeHello();
  if (m.type === 'rematch') return makeRematch();
  if (m.type === 'cast') {
    return isCount(m.id) && SPELL_IDS.includes(m.spell) ? makeCast(m.id, m.spell) : null;
  }
  if (m.type === 'impact') {
    const ok = isCount(m.castId) && RESULTS.includes(m.result) &&
               isCount(m.damage) && m.damage <= 100 && isCount(m.hp) && m.hp <= 100;
    return ok ? makeImpact(m.castId, m.result, m.damage, m.hp) : null;
  }
  return null;
}
