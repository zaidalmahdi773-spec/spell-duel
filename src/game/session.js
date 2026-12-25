// جلسة المبارزة: تختار النقل (محلي أو PeerJS)، وتنشئ المبارزة، وتترجم أحداثها لردود فعل.
import { SPELLS } from './spells.js';
import { createDuel } from './duel.js';
import { createLocalTransport, createPeerTransport } from '../net/transport.js';

export function createDuelSession({ state, local, emit, flash, shake, toast, playSFX, vibrate, getSize, onConnection }) {
  let transport = null;
  let duel = null;
  let connection = { state: 'offline', text: 'غير متصل' };

  function setConnection(st) {
    connection = st;
    onConnection(st);
  }

  function handleEvent(ev) {
    const { width, height } = getSize();
    if (ev.type === 'cast') {
      playSFX(ev.spell);
      vibrate(ev.spell === 'arcane' ? 45 : 22);
      const ox = state.handDetected ? state.aimPoint.x : width * 0.5;
      const oy = state.handDetected ? state.aimPoint.y : height * 0.8;
      emit({ type: 'cast', spell: ev.spell, x: ox, y: oy });
      if (ev.spell === 'lightning') flash('bolt');
      return;
    }
    if (ev.type === 'enemy-cast') {
      playSFX('incoming');
      toast(`${SPELLS[ev.spell].icon} ${SPELLS[ev.spell].name} قادمة! ارفع كفك للصد`, 1600);
      return;
    }
    if (ev.type === 'impact') {
      emit({ type: 'impact', spell: ev.spell, result: ev.result, damage: ev.damage, direction: ev.direction });
      if (ev.direction === 'in') {
        if (ev.result === 'hit') {
          flash('hit'); shake(); playSFX('hit'); vibrate([80, 40, 120]);
        } else {
          flash('shield'); playSFX('shield'); vibrate(28);
        }
      } else if (ev.result === 'hit') {
        playSFX('hit'); vibrate(28);
      }
      return;
    }
    if (ev.type === 'cancel') {
      toast('لم يصل رد الخصم — أُلغيت الطلقة', 1800);
      return;
    }
    if (ev.type === 'gameover') {
      emit({ type: 'gameover', won: ev.won });
      toast(ev.won ? '🎉 فزت! اضغط "إعادة" لجولة جديدة' : '💥 خسرت! اضغط "إعادة" لجولة جديدة', 3000);
      return;
    }
    if (ev.type === 'rematch') {
      emit({ type: 'clear' });
      state.manualShield = false;
      toast('جولة جديدة!', 1600);
      return;
    }
    if (ev.type === 'disconnect') {
      toast('انقطع الاتصال — انتظر الخصم أو ابدأ غرفة جديدة', 3000);
    }
  }

  async function connect(kind, code) {
    const roomCode = String(code || '').trim().toUpperCase();
    if (kind === 'join' && !/^[A-Z0-9]{5}$/.test(roomCode)) {
      setConnection({ state: 'disconnected', text: 'رمز غير صالح' });
      toast('أدخل رمز غرفة من 5 أحرف', 2000);
      return;
    }
    if (transport) transport.close();
    transport = local ? createLocalTransport() : createPeerTransport();
    duel = createDuel({ transport, onEvent: handleEvent });
    transport.onStatus(setConnection);
    try {
      if (kind === 'host') {
        const created = await transport.host();
        toast(`رمز الغرفة: ${created}`, 5000);
      } else {
        await transport.join(roomCode);
      }
    } catch (err) {
      const msg = err && err.message ? err.message : 'فشل الاتصال';
      setConnection({ state: 'disconnected', text: msg });
      toast('تعذّر الاتصال — تحقق من الرمز والشبكة', 3000);
    }
  }

  function close() {
    if (transport) { transport.close(); transport = null; }
    duel = null;
    setConnection({ state: 'offline', text: 'غير متصل' });
  }

  function cast(spell, t) {
    if (!duel) return false;
    if (duel.isOver()) { toast('انتهت الجولة — اطلب إعادة', 1400); return false; }
    if (!duel.isConnected()) { toast('بانتظار اتصال الخصم', 1400); return false; }
    if (!duel.cast(spell, t)) {
      const sp = SPELLS[spell];
      if (duel.getMe().mana < sp.cost) toast('لا تكفي الطاقة السحرية', 1400);
      else toast('انتظر لحظة قبل الإطلاق التالي', 1200);
      return false;
    }
    return true;
  }

  return {
    connect,
    close,
    cast,
    tick: (t, shieldUp) => { if (duel) duel.tick(t, shieldUp); },
    requestRematch: () => { if (duel) duel.requestRematch(); },
    getDuel: () => duel,
    getConnection: () => connection,
    isActive: () => !!duel
  };
}
