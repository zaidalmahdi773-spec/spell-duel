// قواعد عمق القتال: قطع التحضير، التجمد والتحطيم، قفزة البرق، وسلسلة الإصابات.
// دوال نقية بلا DOM، والوقت بالمللي ثانية.
export const ICE_FREEZE_MS = 2500;
export const SHATTER_FACTOR = 2.5;
export const CHAIN_FACTOR = 0.5;
export const COMBO_STEP = 3;
export const COMBO_MANA = 10;

export function createCombo() {
  let count = 0;
  return {
    get count() { return count; },
    hit() { count += 1; return count % COMBO_STEP === 0 ? COMBO_MANA : 0; },
    miss() { count = 0; },
    reset() { count = 0; }
  };
}

// مضاعفات إصابة اللاعب على كائن: الشلل ×2، أثر النار، تحطيم المجمّد ×2.5، ومدة تجمد الجليد.
export function hitModifiers({ spell, stunned, frozen, mods = {}, t }) {
  let mul = 1;
  if (stunned) mul *= 2;
  if (spell === 'fire' && mods.fireMul) mul *= mods.fireMul;
  const shatter = spell === 'fire' && frozen;
  if (shatter) mul *= SHATTER_FACTOR;
  const freezeMs = spell === 'ice' ? ICE_FREEZE_MS + (mods.freezeExtraMs || 0) : 0;
  return { mul, shatter, freezeMs, frozenUntil: freezeMs ? t + freezeMs : -Infinity };
}

// عدد أهداف قفزة البرق (الأول + الزيادة من الأثر).
export function chainCount(mods = {}) {
  return 1 + (mods.chainExtra || 0);
}

// أهداف القفزة: كائنات حية أخرى، بالترتيب.
export function chainTargets(enemies, primaryId, count) {
  return enemies.filter((e) => e.id !== primaryId && e.hp > 0 && e.state !== 'dying').slice(0, count);
}
