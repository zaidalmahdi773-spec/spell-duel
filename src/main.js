// الحلقة الرئيسية، التتبع، بناء الإطار، وربط الأحداث. وضعان: تدريب ومبارزة.
import { SPELLS } from './game/spells.js';
import { createState } from './game/state.js';
import { createCombat } from './game/combat.js';
import { createDuelSession } from './game/session.js';
import { MAX_MANA, MAX_SHIELD, setShield } from './game/rules.js';
import { createCamera } from './input/camera.js';
import { trackHand, processHand, getHandLandmarker, abilityController } from './input/tracker.js';
import { createRenderer } from './render/renderer.js';
import { createHud } from './ui/hud.js';
import { unlockAudio, playSFX } from './ui/audio.js';

const LOCAL = new URLSearchParams(location.search).get('local') === '1';
const appEl = document.getElementById('app');
const videoEl = document.getElementById('cam');
const canvas = document.getElementById('fx');
const renderer = createRenderer(canvas);
const hud = createHud(appEl);
const state = createState();
let width = 0, height = 0;
let muted = false, showSkeleton = true;
let lastVideoTime = -1, currentLandmarks = null, currentAim = null;
let status = { text: 'في انتظار البدء', kind: '' };
let mode = 'training'; // 'training' | 'duel'
let wasRoundOver = false;

function setStatus(text, kind) { status = { text, kind }; }

const camera = createCamera({
  video: videoEl,
  state,
  onStatus: setStatus,
  onToast: (msg, ms) => hud.toast(msg, ms)
});

function resize() {
  const rect = appEl.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, 2));
}
window.addEventListener('resize', resize);
resize();

const combat = createCombat({
  state,
  emit: (event) => renderer.emit(event),
  flash: (kind) => hud.flash(kind),
  shake: () => hud.shake(),
  toast: (msg, ms) => hud.toast(msg, ms),
  playSFX: (type) => playSFX(type, muted),
  vibrate: (pattern) => { if (navigator.vibrate) navigator.vibrate(pattern); },
  now: () => performance.now(),
  getSize: () => ({ width, height })
});

const session = createDuelSession({
  state,
  local: LOCAL,
  emit: (event) => { if (event.type === 'clear') renderer.clear(); else renderer.emit(event); },
  flash: (kind) => hud.flash(kind),
  shake: () => hud.shake(),
  toast: (msg, ms) => hud.toast(msg, ms),
  playSFX: (type) => playSFX(type, muted),
  vibrate: (pattern) => { if (navigator.vibrate) navigator.vibrate(pattern); },
  getSize: () => ({ width, height }),
  onConnection: () => {}
});

function inDuel() { return mode === 'duel' && session.isActive(); }
function isRoundOver() { return inDuel() ? session.getDuel().isOver() : combat.isOver(); }
function currentPlayer() {
  const duel = inDuel() ? session.getDuel() : null;
  return duel ? duel.getMe() : combat.getPlayer();
}
function armedAbility() {
  return abilityController.spell || (abilityController.shield ? 'shield' : null);
}

function castSpell(spell, originX, originY, targetX, targetY, miss = false) {
  if (!spell) { hud.toast('اختر تعويذة أولاً', 1400); return; }
  if (inDuel()) {
    session.cast(spell, performance.now());
    return;
  }
  combat.castSpell(spell, originX, originY, targetX, targetY, miss);
}

// هدف الطلقة في التدريب: الدمية إن كان الإصبع نحو العمق (forward) أو انحرف اتجاه السبابة
// عن الخط إلى الدمية 25° أو أقل. وإلا تطير الطلقة على امتداد الاتجاه خارج الشاشة وتخطئ.
const AIM_TOLERANCE_DEG = 25;
function trainingTarget(aim, ox, oy, targetX, targetY) {
  if (!aim || aim.forward) return { x: targetX, y: targetY, miss: false };
  const vx = targetX - ox, vy = targetY - oy;
  const len = Math.hypot(vx, vy);
  const cos = len > 0 ? (aim.dx * vx + aim.dy * vy) / len : 1;
  const angle = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  if (angle <= AIM_TOLERANCE_DEG) return { x: targetX, y: targetY, miss: false };
  const dist = Math.hypot(width, height) * 1.5;
  return { x: ox + aim.dx * dist, y: oy + aim.dy * dist, miss: true };
}

// أحداث وحدة القدرات: التفعيل، الإلغاء، الإطلاق، والدرع.
function handleAbilityEvents(events, t, aim) {
  if (!events || events.length === 0 || isRoundOver()) return;
  for (const ev of events) {
    if (ev.type === 'arm') {
      hud.toast(`تم اختيار: ${SPELLS[ev.spell].icon} ${SPELLS[ev.spell].name}`, 1400);
    } else if (ev.type === 'shield-on') {
      const player = currentPlayer();
      setShield(player, true, t);
      if (player.shieldUp) playSFX('shield', muted);
    } else if (ev.type === 'shield-off') {
      setShield(currentPlayer(), false, t);
    } else if (ev.type === 'cast') {
      if (inDuel()) {
        castSpell(ev.spell);
      } else {
        const a = aim || currentAim;
        const ox = a ? a.x : (state.handDetected ? state.aimPoint.x : width * 0.5);
        const oy = a ? a.y : (state.handDetected ? state.aimPoint.y : height * 0.8);
        const shot = trainingTarget(a, ox, oy, state.target.x * width, state.target.y * height);
        castSpell(ev.spell, ox, oy, shot.x, shot.y, shot.miss);
      }
    }
  }
}

function updateTracking(now) {
  if (!camera.isActive() || !getHandLandmarker() || videoEl.readyState < 2) return;
  if (videoEl.currentTime === lastVideoTime) return;
  lastVideoTime = videoEl.currentTime;
  try {
    const result = getHandLandmarker().detectForVideo(videoEl, now);
    if (result && result.landmarks && result.landmarks.length > 0) {
      const out = trackHand(result.landmarks[0], result.worldLandmarks && result.worldLandmarks[0], now, {
        videoWidth: videoEl.videoWidth,
        videoHeight: videoEl.videoHeight,
        viewWidth: width,
        viewHeight: height,
        mirrored: camera.getFacingMode() === 'user'
      });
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
    }
  } catch (e) {}
}

function buildFrame(tSec) {
  const duel = inDuel() ? session.getDuel() : null;
  const player = duel ? duel.getMe() : combat.getPlayer();
  const enemyHp = duel ? duel.getEnemyHp() : combat.getDummy().hp;
  let hand = null;
  if (state.handDetected && currentLandmarks) {
    hand = { points: currentLandmarks, gesture: abilityController.spell || 'none', charge: state.chargeLevel };
  }
  let shield = null;
  if (player.shieldUp) {
    const palmShield = state.handDetected && state.gesture === 'palm';
    const sx = palmShield ? state.palmCenter.x : width * 0.5;
    const sy = palmShield ? state.palmCenter.y : height * 0.54;
    const sr = Math.min(width, height) * (palmShield ? 0.19 : 0.26);
    shield = { x: sx, y: sy, radius: sr, energy: player.shieldEnergy / MAX_SHIELD };
  }
  const projectiles = duel ? duel.getProjectiles() : [];
  if (!duel) {
    for (const p of state.projectiles) {
      const prog = Math.min(1, p.progress || 0);
      const x = p.startX + (p.targetX - p.startX) * prog;
      const y = p.startY + (p.targetY - p.startY) * prog;
      const r = (p.spellId === 'arcane' ? 38 : 26) * (1 - prog * 0.62);
      projectiles.push({ id: p, spell: p.spellId, direction: 'out', progress: prog, x, y, r });
    }
    for (const inc of state.incoming) {
      const prog = Math.min(1, inc.progress || 0);
      const ease = prog * prog;
      const x = inc.startX + (width * 0.5 - inc.startX) * ease;
      const y = inc.startY + (height * 0.54 - inc.startY) * ease;
      const r = 10 + ease * Math.min(width, height) * 0.22;
      projectiles.push({ id: inc, spell: inc.spellId, direction: 'in', progress: prog, x, y, r });
    }
  }
  const target = (!duel && enemyHp > 0)
    ? { x: state.target.x, y: state.target.y, hit: state.target.hitTimer > 0 }
    : null;
  return { time: tSec, hand, shield, projectiles, armed: armedAbility(), showSkeleton, target };
}

function updateHud() {
  const duel = inDuel() ? session.getDuel() : null;
  const player = duel ? duel.getMe() : combat.getPlayer();
  const enemyHp = duel ? duel.getEnemyHp() : combat.getDummy().hp;
  hud.update({
    playerHp: player.hp,
    enemyHp,
    mana: player.mana / MAX_MANA,
    shieldEnergy: player.shieldEnergy / MAX_SHIELD,
    selectedSpell: abilityController.spell,
    armed: armedAbility(),
    gesture: state.gesture,
    status,
    connection: session.getConnection(),
    muted,
    showSkeleton,
    manualShield: abilityController.shield
  });
}

let prevTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  const tSec = now / 1000;
  updateTracking(now);
  if (inDuel()) session.tick(now, abilityController.shield);
  else combat.update(now, abilityController.shield);
  const player = currentPlayer();
  if (abilityController.shield && !player.shieldUp) abilityController.dropShield();
  const over = isRoundOver();
  if (over !== wasRoundOver) {
    abilityController.reset();
    wasRoundOver = over;
  }
  state.manualShield = abilityController.shield;
  state.selectedSpell = abilityController.spell || 'fire';
  renderer.draw(buildFrame(tSec), dt);
  updateHud();
  requestAnimationFrame(loop);
}

// --- Event Listeners ---
hud.on('host', async () => {
  unlockAudio();
  mode = 'duel';
  wasRoundOver = false;
  abilityController.reset();
  await session.connect('host');
});

hud.on('join', async (code) => {
  unlockAudio();
  mode = 'duel';
  wasRoundOver = false;
  abilityController.reset();
  await session.connect('join', code);
});

hud.on('start-camera', async () => {
  unlockAudio();
  mode = 'training';
  wasRoundOver = false;
  session.close();
  abilityController.reset();
  await camera.startCamera();
});

hud.on('start-demo', () => {
  unlockAudio();
  mode = 'training';
  wasRoundOver = false;
  session.close();
  abilityController.reset();
  setStatus('وضع المحاكاة — اختر تعويذة واضغط على الشاشة', 'live');
  hud.toast('اضغط أي تعويذة بالأسفل، ثم وجّه السبابة نحو الهدف أو المس الشاشة للإطلاق', 2600);
});

hud.on('select-spell', (sp) => {
  unlockAudio();
  if (isRoundOver()) { hud.toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
  const t = performance.now();
  handleAbilityEvents(abilityController.select(sp, t), t);
});

hud.on('shield-toggle', () => {
  unlockAudio();
  if (isRoundOver()) { hud.toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
  const t = performance.now();
  handleAbilityEvents(abilityController.toggleShield(), t);
});

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (isRoundOver()) { hud.toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
  const spell = abilityController.spell;
  if (!spell) { hud.toast('اختر تعويذة أولاً', 1400); return; }
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  castSpell(spell, width * 0.5, height * 0.84, x, y);
});

hud.on('fire', () => {
  unlockAudio();
  if (isRoundOver()) { hud.toast('انتهت الجولة — اضغط "إعادة"', 1400); return; }
  const spell = abilityController.spell;
  if (!spell) { hud.toast('اختر تعويذة أولاً', 1400); return; }
  castSpell(
    spell,
    state.handDetected ? state.aimPoint.x : width * 0.5,
    state.handDetected ? state.aimPoint.y : height * 0.8,
    state.target.x * width,
    state.target.y * height
  );
});

hud.on('incoming', () => {
  unlockAudio();
  if (inDuel()) { hud.toast('وضع المبارزة — انتظر طلقة الخصم', 1400); return; }
  combat.spawnIncomingFireball();
});

hud.on('flip', async () => {
  unlockAudio();
  camera.toggleFacing();
  if (camera.isActive()) {
    await camera.startCamera();
  } else {
    hud.toast(camera.getFacingMode() === 'user' ? 'الكاميرا المختارة: أمامية' : 'الكاميرا المختارة: خلفية');
  }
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
  combat.reset();
  abilityController.reset();
  wasRoundOver = false;
  renderer.clear();
  hud.toast('تمت إعادة الجولة!');
});

updateHud();
requestAnimationFrame(loop);
