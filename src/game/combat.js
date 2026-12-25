// منطق القتال (وضع التدريب). كل القواعد من rules.js، والرسم والواجهة عبر callbacks.
import { SPELLS } from './spells.js';
import { createDuelist, tick, tryCast, setShield, resolveImpact } from './rules.js';

export function createCombat({ state, emit, flash, shake, toast, playSFX, vibrate, now, getSize }) {
  let player = createDuelist();
  let dummy = createDuelist();
  let over = false;
  let lastT = null;

  function endRound(won) {
    if (over) return;
    over = true;
    emit({ type: 'gameover', won });
    toast(won ? '🎉 فزت! اضغط "إعادة" لجولة جديدة' : '💥 خسرت! اضغط "إعادة" لجولة جديدة', 3000);
  }

  // miss = true: الطلقة تخطئ الهدف. تستهلك الطاقة ولا تُحسم إصابتها ولا يصدر عنها impact.
  function castSpell(spellId, originX, originY, targetX, targetY, miss = false) {
    if (over) { toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
    const { width, height } = getSize();
    const id = (spellId && spellId !== 'shield') ? spellId : 'fire';
    const sp = SPELLS[id];
    const t = now();
    tick(player, t);
    if (!tryCast(player, id, t)) {
      if (player.mana < sp.cost) toast('لا تكفي الطاقة السحرية', 1400);
      else if (player.hp > 0) toast('انتظر لحظة قبل الإطلاق التالي', 1200);
      return;
    }
    const ox = originX ?? (state.handDetected ? state.aimPoint.x : width * 0.5);
    const oy = originY ?? (state.handDetected ? state.aimPoint.y : height * 0.78);
    const tx = targetX ?? (state.target.x * width);
    const ty = targetY ?? (state.target.y * height);
    playSFX(id);
    vibrate(id === 'arcane' ? 45 : 22);
    emit({ type: 'cast', spell: id, x: ox, y: oy });
    if (id === 'lightning') flash('bolt');
    state.projectiles.push({
      spellId: id, startX: ox, startY: oy, targetX: tx, targetY: ty,
      startAt: t, travelMs: sp.travelMs, progress: 0, miss: !!miss
    });
  }

  function spawnIncomingFireball() {
    if (over) { toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
    const { width, height } = getSize();
    const types = ['fire', 'arcane', 'ice'];
    const spellId = types[Math.floor(Math.random() * types.length)];
    const offsetX = (Math.random() - 0.5) * 0.18;
    state.incoming.push({
      spellId,
      startX: width * (0.5 + offsetX),
      startY: height * 0.28,
      startAt: now(),
      travelMs: SPELLS[spellId].travelMs,
      progress: 0
    });
    playSFX('incoming');
    toast(`${SPELLS[spellId].icon} ${SPELLS[spellId].name} قادمة! ارفع كفك للصد`, 1600);
  }

  function update(t, shieldUp) {
    tick(player, t);
    tick(dummy, t);

    const dt = lastT === null ? 0 : Math.max(0, (t - lastT) / 1000);
    lastT = t;
    // حركة الهدف (مرئية فقط)
    state.target.phase += dt * 1.15;
    state.target.x = 0.5 + Math.sin(state.target.phase) * 0.22;
    state.target.y = state.target.baseY + Math.cos(state.target.phase * 1.7) * 0.04;
    if (state.target.hitTimer > 0) state.target.hitTimer = Math.max(0, state.target.hitTimer - dt);

    if (over) return;
    setShield(player, shieldUp, t);

    // الطلقات الصادرة: الإصابة تُحسم عند انتهاء زمن الطيران
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      p.progress = Math.min(1, (t - p.startAt) / p.travelMs);
      if (p.progress < 1) continue;
      if (p.miss) { state.projectiles.splice(i, 1); continue; }
      const res = resolveImpact(dummy, p.spellId, t);
      emit({ type: 'impact', spell: p.spellId, result: res.result, damage: res.damage, direction: 'out' });
      if (res.result === 'hit') {
        state.target.hitTimer = 0.25;
        playSFX('hit');
        vibrate(28);
      }
      state.projectiles.splice(i, 1);
      if (dummy.hp <= 0) { endRound(true); break; }
    }
    if (over) return;

    // الطلقات القادمة (زر "ضربة قادمة"): نفس مسار الحسم
    for (let i = state.incoming.length - 1; i >= 0; i--) {
      const inc = state.incoming[i];
      inc.progress = Math.min(1, (t - inc.startAt) / inc.travelMs);
      if (inc.progress < 1) continue;
      const res = resolveImpact(player, inc.spellId, t);
      emit({ type: 'impact', spell: inc.spellId, result: res.result, damage: res.damage, direction: 'in' });
      if (res.result === 'hit') {
        flash('hit');
        shake();
        playSFX('hit');
        vibrate([80, 40, 120]);
      } else {
        flash('shield');
        playSFX('shield');
        vibrate(28);
      }
      state.incoming.splice(i, 1);
      if (player.hp <= 0) { endRound(false); break; }
    }
  }

  function reset() {
    player = createDuelist();
    dummy = createDuelist();
    over = false;
    lastT = null;
    state.projectiles = [];
    state.incoming = [];
    state.target.hitTimer = 0;
    state.chargeLevel = 0;
  }

  return {
    castSpell,
    spawnIncomingFireball,
    update,
    reset,
    getPlayer: () => player,
    getDummy: () => dummy,
    isOver: () => over
  };
}
