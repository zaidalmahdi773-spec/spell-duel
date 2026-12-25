// يربط قواعد المبارزة بالنقل بين الهاتفين. بلا DOM وبلا Date.now.
import { SPELLS } from './spells.js';
import { createDuelist, tick as tickDuelist, tryCast, setShield, resolveImpact, MAX_HP } from './rules.js';
import { parseMessage, makeCast, makeImpact, makeHello, makeRematch } from '../net/protocol.js';

// إن لم يصل impact خلال هذه المدة تُلغى الطلقة
export const CAST_TIMEOUT_MS = 5000;

export function createDuel({ transport, now = () => performance.now(), onEvent = () => {} }) {
  const me = createDuelist();
  let enemyHp = MAX_HP;
  let over = false;
  let nextId = 1;
  let peerConnected = false;
  let rematchMe = false;
  let rematchPeer = false;
  const pending = new Map(); // castId → { spell, startAt, travelMs, progress }
  const incoming = [];       // { castId, spell, startAt, travelMs, progress }
  const seenCasts = new Set();

  function emit(event) { onEvent(event); }

  function endRound(resultWon) {
    if (over) return;
    over = true;
    pending.clear();
    incoming.length = 0;
    emit({ type: 'gameover', won: resultWon });
  }

  function beginRematch() {
    Object.assign(me, createDuelist());
    enemyHp = MAX_HP;
    over = false;
    nextId = 1;
    pending.clear();
    incoming.length = 0;
    seenCasts.clear();
    rematchMe = false;
    rematchPeer = false;
    emit({ type: 'rematch' });
  }

  transport.onMessage((raw) => {
    const msg = parseMessage(raw);
    if (!msg) return;
    if (msg.type === 'hello') return;
    if (msg.type === 'cast') {
      if (seenCasts.has(msg.id) || over) return;
      seenCasts.add(msg.id);
      incoming.push({
        castId: msg.id,
        spell: msg.spell,
        startAt: now(),
        travelMs: SPELLS[msg.spell].travelMs,
        progress: 0
      });
      emit({ type: 'enemy-cast', spell: msg.spell });
      return;
    }
    if (msg.type === 'impact') {
      const p = pending.get(msg.castId);
      if (!p) return; // طلقة ملغاة أو id مكرر
      pending.delete(msg.castId);
      enemyHp = Math.max(0, Math.min(MAX_HP, msg.hp));
      emit({ type: 'impact', spell: p.spell, result: msg.result, damage: msg.damage, direction: 'out' });
      if (enemyHp <= 0) endRound(true);
      return;
    }
    if (msg.type === 'rematch') {
      rematchPeer = true;
      if (rematchMe) beginRematch();
    }
  });

  transport.onStatus((st) => {
    const was = peerConnected;
    peerConnected = st.state === 'connected';
    if (!was && peerConnected) {
      transport.send(makeHello());
    }
    if (was && !peerConnected) {
      for (const p of pending.values()) emit({ type: 'cancel', spell: p.spell });
      pending.clear();
      incoming.length = 0;
      rematchMe = false;
      rematchPeer = false;
      emit({ type: 'disconnect' });
    }
  });

  function updateIncoming(t) {
    for (let i = incoming.length - 1; i >= 0; i--) {
      const inc = incoming[i];
      inc.progress = Math.min(1, (t - inc.startAt) / inc.travelMs);
      if (inc.progress < 1) continue;
      const res = resolveImpact(me, inc.spell, t);
      transport.send(makeImpact(inc.castId, res.result, res.damage, res.hp));
      incoming.splice(i, 1);
      emit({ type: 'impact', spell: inc.spell, result: res.result, damage: res.damage, direction: 'in' });
      if (me.hp <= 0) { endRound(false); return; }
    }
  }

  function tick(t, shieldUp) {
    tickDuelist(me, t);
    if (over) return;
    setShield(me, shieldUp, t);
    for (const [id, p] of pending) {
      if (t - p.startAt > CAST_TIMEOUT_MS) {
        pending.delete(id);
        emit({ type: 'cancel', spell: p.spell });
      } else {
        p.progress = Math.min(1, (t - p.startAt) / p.travelMs);
      }
    }
    updateIncoming(t);
  }

  function cast(spell, t) {
    if (over || !peerConnected) return false;
    tickDuelist(me, t);
    if (!tryCast(me, spell, t)) return false;
    const id = nextId++;
    const sp = SPELLS[spell];
    pending.set(id, { spell, startAt: t, travelMs: sp.travelMs, progress: 0 });
    transport.send(makeCast(id, spell));
    emit({ type: 'cast', spell });
    return true;
  }

  function requestRematch() {
    if (!over) return;
    rematchMe = true;
    transport.send(makeRematch());
    if (rematchPeer) beginRematch();
  }

  function getProjectiles() {
    const list = [];
    for (const [id, p] of pending) {
      list.push({ id, spell: p.spell, direction: 'out', progress: p.progress });
    }
    for (const inc of incoming) {
      list.push({ id: inc.castId, spell: inc.spell, direction: 'in', progress: inc.progress });
    }
    return list;
  }

  return {
    tick,
    cast,
    requestRematch,
    getProjectiles,
    getMe: () => me,
    getEnemyHp: () => enemyHp,
    isOver: () => over,
    isConnected: () => peerConnected
  };
}
