// عالم الاستكشاف: كيانات ثابتة في اتجاهات حول اللاعب، مشتقة من بذرة. دوال نقية بلا DOM.
// الاصطلاح: yaw من 0 إلى 360 (0 = اتجاه البداية)، pitch من -15 إلى +20 (موجب للأعلى).
import { createRng } from './expedition.js';
import { angleDelta } from '../core/orientation.js';

export const SEALS_NEEDED = 3;
export const MIN_SITE_GAP = 50;     // أدنى فصل زاوي بين المواقع الرئيسية (درجة)
export const MIN_ITEM_GAP = 20;     // أدنى فصل للعناصر المتفرقة
export const START_RANGE = [60, 90]; // أول موقع على بعد 60–90° من البداية
export const PITCH_MIN = -15, PITCH_MAX = 20;
export const ITEM_KINDS = ['essence', 'health', 'mana'];
export const GUARD_TYPES = ['ember', 'frost', 'whirl'];
export const GUARD_PUZZLES = ['runes', 'braziers'];
export const CHEST_ELEMENTS = ['fire', 'ice', 'lightning'];

const norm = (deg) => ((deg % 360) + 360) % 360;
const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (rng, list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
const randRange = (rng, lo, hi) => lo + rng() * (hi - lo);
const yawGap = (a, b) => Math.abs(angleDelta(a, b));

// المسافة الزاوية بين موقعين (تعتبر yaw أساساً وتضيف فرق pitch).
export function siteDistance(a, b) {
  const dy = yawGap(a.yaw, b.yaw), dp = Math.abs(a.pitch - b.pitch);
  return Math.hypot(dy, dp);
}

function shuffled(rng, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ينشئ عالم البذرة: 3 أختام محروسة (وحش أو أحجية)، 2 صندوق، 4–6 عناصر، وبوابة المارد.
export function createWorld(seed = 1) {
  const rng = createRng((Number(seed) >>> 0) || 1);
  const entities = [];
  let nextId = 1;
  const add = (kind, yaw, pitch, data = {}) => {
    const e = { id: nextId++, kind, yaw: norm(yaw), pitch: Math.max(PITCH_MIN, Math.min(PITCH_MAX, pitch)), state: 'idle', data };
    entities.push(e);
    return e;
  };

  // أول ختم على بعد 60–90° من البداية (فلا يبدأ الاشتباك فور فتح الوضع)، والبقية على شبكة 60° حوله مع اهتزاز بسيط.
  const sealDir = rng() < 0.5 ? -1 : 1;
  const seal0Yaw = norm(sealDir * randRange(rng, START_RANGE[0], START_RANGE[1]));
  add('seal', seal0Yaw, randRange(rng, -10, 12), { seal: 0 });
  const slots = shuffled(rng, [60, 120, 180, 240, 300]);
  const majors = [];
  const jitter = () => randRange(rng, -3, 3);
  let s = 2;
  const sealAt = [seal0Yaw, 0, 0];
  // الأدوار: ختمان، ختمـان، وبوابة المارد.
  const kinds = shuffled(rng, ['chest', 'chest', 'seal', 'seal', 'portal']);
  for (const slot of slots) {
    const kind = kinds[slots.indexOf(slot)];
    const yaw = seal0Yaw + slot + jitter();
    const pitch = kind === 'portal' ? randRange(rng, -5, 10) : randRange(rng, -12, 16);
    if (kind === 'seal') {
      const seal = s++;
      sealAt[seal] = yaw;
      add('seal', yaw, pitch, { seal });
    } else if (kind === 'chest') {
      add('chest', yaw, pitch, { element: pick(rng, CHEST_ELEMENTS) });
    } else {
      add('portal', yaw, randRange(rng, -5, 10), { locked: true });
    }
    majors.push({ yaw });
  }

  // حوّل مواقع الأختام إلى كيانات محروسة: وحش أو أحجية.
  for (const sealEnt of entities.filter((e) => e.kind === 'seal')) {
    const seal = sealEnt.data.seal;
    const guard = rng() < 0.5 ? 'monster' : 'puzzle';
    sealEnt.kind = guard;
    sealEnt.data = guard === 'monster'
      ? { seal, type: pick(rng, GUARD_TYPES) }
      : { seal, puzzle: pick(rng, GUARD_PUZZLES) };
  }

  // العناصر المتفرقة (4–6) مع فصل بسيط عن كل ما سبق.
  const itemCount = randInt(rng, 4, 6);
  let placed = 0;
  for (let attempt = 0; attempt < 400 && placed < itemCount; attempt++) {
    const yaw = rng() * 360, pitch = randRange(rng, PITCH_MIN, PITCH_MAX);
    const cand = { yaw, pitch };
    const ok = entities.every((e) => siteDistance(e, cand) >= MIN_ITEM_GAP);
    if (!ok) continue;
    add('item', yaw, pitch, { item: pick(rng, ITEM_KINDS) });
    placed++;
  }
  // احتياط: لو ضاقت المساحة، ضع الباقي في منتصف الفراغات.
  for (let i = 0; placed < itemCount && i < 36; i++) {
    const yaw = i * 10 + 5, pitch = 0;
    if (entities.every((e) => siteDistance(e, { yaw, pitch }) >= MIN_ITEM_GAP / 2)) {
      add('item', yaw, pitch, { item: pick(rng, ITEM_KINDS) });
      placed++;
    }
  }
  return { seed, entities };
}

// المواقع الرئيسية: الأختام والصناديق والبوابة.
export function majorSites(world) {
  return world.entities.filter((e) => e.kind !== 'item');
}

export function sealsCleared(world) {
  return world.entities.filter((e) => e.data && e.data.seal !== undefined && e.state === 'cleared').length;
}
