// الحلقة الرئيسية، التتبع، وربط الأحداث. المنطق في src/game/ والرسم في src/render/.
import { SPELLS } from './game/spells.js';
import { createState } from './game/state.js';
import { createCombat } from './game/combat.js';
import { createHunt } from './game/hunt.js';
import { createDuelSession } from './game/session.js';
import { setShield } from './game/rules.js';
import { trainingTarget } from './game/targeting.js';
import { buildFrame, buildHudView } from './game/viewmodel.js';
import { createCamera } from './input/camera.js';
import { trackHand, processHand, getHandLandmarker, abilityController, shouldDetect } from './input/tracker.js';
import { setupFeel } from './input/feel-setup.js';
import { createExploreMode } from './input/explore-mode.js';
import { createRenderer } from './render/renderer.js';
import { createHud } from './ui/hud.js';
import { unlockAudio, playSFX } from './ui/audio.js';
const params = new URLSearchParams(location.search);
const LOCAL = params.get('local') === '1';
const TRIAL_ROOM = ['chest', 'runes', 'braziers', 'boss'].includes(params.get('room')) ? params.get('room') : null;
const SEED = Number(params.get('seed')) || 1;
const appEl = document.getElementById('app');
const videoEl = document.getElementById('cam');
const canvas = document.getElementById('fx');
const renderer = createRenderer(canvas, { video: videoEl });
const hud = createHud(appEl);
const state = createState();
let width = 0, height = 0;
let muted = false, showSkeleton = true;
let lastVideoTime = -1, currentLandmarks = null, currentAim = null;
let lastDetectAt = -Infinity;
const diag = { fingers: '', raw: 'none', detectMs: 0 };
let status = { text: 'في انتظار البدء', kind: '' };
let mode = 'training'; // 'training' | 'duel' | 'hunt'
let wasRoundOver = false;
let pendingTouch = null;
function setStatus(text, kind) { status = { text, kind }; }
const fx = {
  emit: (event) => { if (event.type === 'clear') renderer.clear(); else renderer.emit(event); },
  flash: (kind) => hud.flash(kind),
  shake: () => hud.shake(),
  toast: (msg, ms) => hud.toast(msg, ms),
  playSFX: (type, pan) => playSFX(type, muted, pan),
  vibrate: (pattern) => { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(pattern); },
  getSize: () => ({ width, height })
};
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const feel = setupFeel({ params, appEl, storage, hud, abilityController });
const camera = createCamera({ video: videoEl, state, onStatus: setStatus, onToast: (msg, ms) => hud.toast(msg, ms) });
function resize() {
  const rect = appEl.getBoundingClientRect();
  width = rect.width; height = rect.height;
  renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, 2));
}
window.addEventListener('resize', resize);
resize();
const combat = createCombat({ state, ...fx, now: () => performance.now() });
const session = createDuelSession({ state, local: LOCAL, ...fx, onConnection: () => {} });
const hunt = createHunt({ ...fx, now: () => performance.now(), storage });
const explore = createExploreMode({
  hud, camera, canvas, appEl, storage, state, abilityController, playSFX, unlockAudio, params, seed: SEED, onStatus: setStatus, fx
});
function inDuel() { return mode === 'duel' && session.isActive(); }
function inHunt() { return mode === 'hunt'; }
function inExplore() { return mode === 'explore'; }
function roundOver() { return inDuel() ? session.getDuel().isOver() : inHunt() ? hunt.isOver() : inExplore() ? explore.isOver() : combat.isOver(); }
function activePlayer() { return inDuel() ? session.getDuel().getMe() : inHunt() ? hunt.getPlayer() : inExplore() ? explore.getPlayer() : combat.getPlayer(); }
function armedAbility() {
  return abilityController.spell || (abilityController.shield ? 'shield' : null);
}
function castSpell(spell, originX, originY, targetX, targetY, miss = false) {
  if (!spell) { hud.toast('اختر تعويذة أولاً', 1400); return; }
  if (inDuel()) { session.cast(spell, performance.now()); return; }
  if (inHunt()) return;
  combat.castSpell(spell, originX, originY, targetX, targetY, miss);
}
// أحداث وحدة القدرات: التفعيل، الإلغاء، الإطلاق، والدرع.
function handleAbilityEvents(events, t, aim) {
  if (!events || events.length === 0 || roundOver()) return;
  for (const ev of events) {
    if (feel.debug) feel.debug.event(ev.type, ev.spell, t);
    if (ev.type === 'arm') {
      hud.toast(`تم اختيار: ${SPELLS[ev.spell].icon} ${SPELLS[ev.spell].name}`, 1400); playSFX('arm', muted);
    } else if (ev.type === 'cancel') {
      hud.toast('أُلغيت التعويذة', 1100); playSFX('cancel', muted);
    } else if (ev.type === 'shield-on') {
      if (inHunt() && hunt.getPhase() !== 'combat') { abilityController.dropShield(); continue; }
      if (inExplore() && !explore.getExplore().isInCombat()) { abilityController.dropShield(); continue; }
      const player = activePlayer();
      setShield(player, true, t);
      if (player.shieldUp) playSFX('shield', muted);
    } else if (ev.type === 'shield-off') {
      setShield(activePlayer(), false, t);
    } else if (ev.type === 'cast') {
      if (inDuel()) castSpell(ev.spell);
      else if (inHunt()) hunt.castSpell(ev.spell, aim || currentAim);
      else if (inExplore()) explore.shoot(ev.spell, aim || currentAim);
      else {
        const a = aim || currentAim;
        const ox = a ? (a.ox ?? a.x) : (state.handDetected ? state.palmCenter.x : width * 0.5);
        const oy = a ? (a.oy ?? a.y) : (state.handDetected ? state.palmCenter.y : height * 0.8);
        const shot = trainingTarget(a, ox, oy, state.target.x * width, state.target.y * height, width, height);
        castSpell(ev.spell, ox, oy, shot.x, shot.y, shot.miss);
      }
    }
  }
}
function updateTracking(now) {
  if (!camera.isActive() || !getHandLandmarker() || videoEl.readyState < 2) return;
  if (videoEl.currentTime === lastVideoTime) return;
  lastVideoTime = videoEl.currentTime;
  if (!shouldDetect(lastDetectAt, now)) return;
  lastDetectAt = now;
  try {
    const t0 = performance.now();
    const result = getHandLandmarker().detectForVideo(videoEl, now);
    diag.detectMs = performance.now() - t0;
    if (result && result.landmarks && result.landmarks.length > 0) {
      const out = trackHand(result.landmarks[0], result.worldLandmarks && result.worldLandmarks[0], now, {
        videoWidth: videoEl.videoWidth, videoHeight: videoEl.videoHeight,
        viewWidth: width, viewHeight: height, mirrored: camera.getFacingMode() === 'user'
      }, { lift: feel.settings.reticleLift });
      diag.fingers = out.fingers; diag.raw = out.rawGesture;
      currentLandmarks = out.points;
      state.handDetected = true;
      state.aimPoint = out.points[8];
      state.palmCenter = out.points[9];
      currentAim = out.aim;
      state.gesture = out.gesture;
      handleAbilityEvents(out.events, now, out.aim);
    } else {
      processHand(null, null, now);
      state.handDetected = false;
      currentLandmarks = null;
      currentAim = null;
      state.gesture = 'none';
      diag.fingers = ''; diag.raw = 'none';
    }
  } catch (e) {}
}
function startHunt({ room = null, seed = SEED } = {}) {
  unlockAudio(); mode = 'hunt'; wasRoundOver = false; session.close(); combat.reset(); abilityController.reset();
  hunt.start({ room, seed }); setStatus('وضع المطاردة — غرفة بعد غرفة', 'live');
}
let prevTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  updateTracking(now);
  const touch = pendingTouch; pendingTouch = null;
  const hand = state.handDetected ? state.palmCenter : null;
  if (inDuel()) session.tick(now, abilityController.shield);
  else if (inHunt()) hunt.update(now, abilityController.shield, { hand, touch });
  else if (inExplore()) explore.update(now, { hand, touch, shield: abilityController.shield });
  else combat.update(now, abilityController.shield);
  const player = activePlayer();
  if (abilityController.shield && !player.shieldUp) abilityController.dropShield();
  const over = roundOver();
  if (over !== wasRoundOver) { abilityController.reset(); wasRoundOver = over; }
  state.manualShield = abilityController.shield;
  state.selectedSpell = abilityController.spell || 'fire';
  const armed = armedAbility();
  const frame = inExplore()
    ? explore.frame(now, { width, height, armed, equipped: abilityController.spell, landmarks: currentLandmarks, aim: currentAim, showSkeleton })
    : buildFrame({
      tSec: now / 1000, width, height, state, currentLandmarks, mode, session, combat, hunt,
      armed, equipped: abilityController.spell, showSkeleton, aim: currentAim
    });
  renderer.draw(frame, dt);
  hud.update(inExplore()
    ? explore.view({ gesture: state.gesture, status, muted, showSkeleton, connection: session.getConnection() })
    : buildHudView({ mode, session, combat, hunt, abilityController, armed, gesture: state.gesture, status, muted, showSkeleton }));
  if (feel.debug) feel.debug.update(now, { fingers: diag.fingers, raw: diag.raw, stable: state.gesture, armed, detectMs: diag.detectMs });
  requestAnimationFrame(loop);
}
// --- Event Listeners ---
hud.on('host', async () => {
  unlockAudio(); mode = 'duel'; wasRoundOver = false; abilityController.reset();
  if (!camera.isActive()) await camera.startCamera();
  await session.connect('host');
});
hud.on('join', async (code) => {
  unlockAudio(); mode = 'duel'; wasRoundOver = false; abilityController.reset();
  if (!camera.isActive()) await camera.startCamera();
  await session.connect('join', code);
});
hud.on('start-camera', async () => {
  unlockAudio(); mode = 'training'; wasRoundOver = false;
  session.close(); abilityController.reset();
  await camera.startCamera();
});
hud.on('start-demo', () => {
  unlockAudio(); mode = 'training'; wasRoundOver = false;
  session.close(); abilityController.reset();
  setStatus('وضع المحاكاة — اختر تعويذة واضغط على الشاشة', 'live');
  hud.toast('اضغط أي تعويذة بالأسفل، ثم افتح كفّك نحو الهدف أو المس الشاشة للإطلاق', 2600);
});
// الكاميرا تُفتح قبل بدء الرحلة كي لا تهاجم الكائنات أثناء طلب الإذن وتحميل النموذج.
hud.on('start-hunt', async () => {
  unlockAudio(); if (!camera.isActive()) await camera.startCamera();
  startHunt();
});
hud.on('start-explore', async () => {
  mode = 'explore'; wasRoundOver = false; session.close(); combat.reset(); abilityController.reset();
  await explore.start({ withCamera: params.get('drag') !== '1' });
});
hud.on('pick-relic', (id) => { if (inExplore()) explore.pickRelic(id); else hunt.pickRelic(id, performance.now()); });
hud.on('select-spell', (sp) => {
  unlockAudio();
  if (roundOver()) { hud.toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
  const t = performance.now(); handleAbilityEvents(abilityController.select(sp, t), t);
});
hud.on('shield-toggle', () => {
  unlockAudio();
  if (roundOver()) { hud.toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
  const t = performance.now(); handleAbilityEvents(abilityController.toggleShield(), t);
});
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (roundOver()) { hud.toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  if (inExplore()) {
    pendingTouch = { x, y };
    if (abilityController.spell) explore.shoot(abilityController.spell, { x, y });
    return;
  }
  if (inHunt()) {
    pendingTouch = { x, y };
    const phase = hunt.getPhase();
    if (phase === 'relic' || phase === 'collect') return;
    const sp = abilityController.spell;
    if (!sp) { hud.toast('اختر تعويذة أولاً', 1400); return; }
    hunt.castSpell(sp, { x, y, forward: true });
    return;
  }
  const spell = abilityController.spell;
  if (!spell) { hud.toast('اختر تعويذة أولاً', 1400); return; }
  castSpell(spell, width * 0.5, height * 0.84, x, y);
});
hud.on('fire', () => {
  unlockAudio();
  if (roundOver()) { hud.toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
  const spell = abilityController.spell;
  if (inExplore()) {
    if (!spell) { hud.toast('اختر تعويذة أولاً', 1400); return; }
    explore.shoot(spell, currentAim || { x: width * 0.5, y: height * 0.5, forward: true });
    return;
  }
  if (inHunt()) {
    const phase = hunt.getPhase();
    if (phase === 'relic' || phase === 'collect') return;
    if (!spell) { hud.toast('اختر تعويذة أولاً', 1400); return; }
    const fallback = { x: width * 0.5, y: height * 0.8, forward: true };
    hunt.castSpell(spell, currentAim || fallback);
    return;
  }
  if (!spell) { hud.toast('اختر تعويذة أولاً', 1400); return; }
  const ax = state.handDetected ? state.aimPoint.x : width * 0.5, ay = state.handDetected ? state.aimPoint.y : height * 0.8;
  castSpell(spell, ax, ay, state.target.x * width, state.target.y * height);
});
hud.on('incoming', () => {
  unlockAudio();
  if (inDuel() || inHunt()) { hud.toast('وضع المطاردة — انتظر هجمة الكائن', 1400); return; }
  combat.spawnIncomingFireball();
});
hud.on('flip', async () => {
  unlockAudio(); camera.toggleFacing();
  if (camera.isActive()) await camera.startCamera();
  else hud.toast(camera.getFacingMode() === 'user' ? 'الكاميرا المختارة: أمامية' : 'الكاميرا المختارة: خلفية');
});
hud.on('skeleton', () => { showSkeleton = !showSkeleton; });
hud.on('mute', () => { muted = !muted; });
hud.on('reset', () => {
  unlockAudio();
  if (inDuel()) {
    session.requestRematch();
    hud.toast('طُلب إعادة الجولة — بانتظار موافقة الخصم', 1800);
    return;
  }
  if (inExplore()) {
    mode = 'explore'; wasRoundOver = false; explore.reset();
    abilityController.reset(); renderer.clear(); hud.toast('بدأ الاستكشاف من جديد'); return;
  }
  if (inHunt()) {
    hunt.start({ room: TRIAL_ROOM, seed: SEED }); abilityController.reset();
    wasRoundOver = false; renderer.clear(); hud.toast('بدأت المطاردة من جديد!'); return;
  }
  combat.reset(); abilityController.reset(); wasRoundOver = false;
  renderer.clear(); hud.toast('تمت إعادة الجولة!');
});
if (TRIAL_ROOM) {
  const overlay = document.getElementById('startOverlay');
  if (overlay) overlay.classList.add('hidden');
  startHunt({ room: TRIAL_ROOM, seed: SEED });
  hud.toast(`تجربة مباشرة: ${TRIAL_ROOM}`, 2200);
}
if (params.get('mode') === 'explore') { const b = document.getElementById('startExploreBtn'); if (b) b.click(); }
requestAnimationFrame(loop);
