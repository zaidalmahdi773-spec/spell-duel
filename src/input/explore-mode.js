// ربط وضع الاستكشاف: الحساس/السحب، الرادار، frame و view، والأحداث. يبقي main.js قصيراً.
import { createExplore } from '../game/explore.js';
import { exploreFrame } from '../game/explore-view.js';
import { createRadar } from '../ui/radar.js';
import { MAX_HP, MAX_MANA, MAX_SHIELD } from '../game/rules.js';
import {
  startOrientation, createDragLook, requestOrientationPermission, hasOrientationSensor
} from './orientation-sensor.js';

export function createExploreMode({
  camera, canvas, appEl, storage, state, abilityController, playSFX, unlockAudio, params, seed = 1, onStatus, onToast, fx
}) {
  let explore = null;
  let radar = null;
  let sensor = null, drag = null;
  let lookMode = 'none';
  let over = false, started = false;
  let currentSeed = seed, simNow = 0, realLast = 0, slowUntil = 0;

  function setupLook() {
    stopLook();
    if (params.get('drag') === '1' || !hasOrientationSensor()) {
      startDrag('drag');
      return;
    }
    // طلب إذن iOS يُستدعى من ضغطة الزر نفسها قبل أي await.
    const perm = requestOrientationPermission();
    Promise.resolve(perm).then((res) => {
      if (res === 'denied') { startDrag('denied'); return; }
      sensor = startOrientation({
        onHeading: (h) => { if (explore) explore.setHeading(h.yaw, h.pitch); },
        onFallback: (reason) => { sensor = null; startDrag(reason); }
      });
    });
  }

  function startDrag(reason) {
    lookMode = 'drag';
    drag = createDragLook(canvas, {
      onHeading: (h) => { if (explore) explore.setHeading(h.yaw, h.pitch); }
    });
    if (onToast) {
      onToast(reason === 'denied'
        ? 'حساس الحركة مرفوض — اسحب بإصبعك للنظر'
        : 'اسحب بإصبعك للنظر — حساس الاتجاه غير متاح', 3200);
    }
  }

  function stopLook() {
    if (sensor) { sensor.stop(); sensor = null; }
    if (drag) { drag.stop(); drag = null; }
    lookMode = 'none';
  }

  function start({ withCamera = true } = {}) {
    unlockAudio();
    stopLook();
    explore = createExplore({ seed: currentSeed, storage, now: () => performance.now() });
    explore.start();
    simNow = 0; realLast = 0; slowUntil = 0;
    if (!radar) radar = createRadar(appEl);
    started = true; over = false;
    setupLook();
    if (onStatus) onStatus('استكشاف — ابحث عن الأختام الثلاثة', 'live');
    const camPromise = withCamera && camera ? camera.startCamera() : Promise.resolve(false);
    return camPromise;
  }

  // «رحلة جديدة»: بذرة جديدة في كل مرة.
  function reset() {
    stopLook();
    currentSeed = Math.floor(Math.random() * 900000) + 1000;
    explore = createExplore({ seed: currentSeed, storage, now: () => performance.now() });
    explore.start();
    simNow = 0; realLast = 0; slowUntil = 0;
    started = true; over = false;
    setupLook();
  }

  function isActive() { return started && !over; }
  function isOver() { return over; }
  function getPlayer() { return explore.getPlayer(); }
  function getExplore() { return explore; }

  function update(now, { hand = null, touch = null, shield = false } = {}) {
    if (!explore) return;
    const rect = appEl.getBoundingClientRect();
    // إبطاء 350ms بعد قتل الوحش: زمن المحاكاة يتقدم أبطأ بينما الزمن الحقيقي مستمر.
    const realDt = realLast === 0 ? 0 : Math.max(0, Math.min(120, now - realLast));
    realLast = now;
    simNow = simNow === 0 ? now : simNow + realDt * (now < slowUntil ? 0.35 : 1);
    const cues = explore.update(simNow, { hand, touch, shield, width: rect.width, height: rect.height }) || [];
    handleCues(cues);
    over = explore.isOver();
    if (over && state) state.sessionOver = true;
    if (radar) {
      radar.update({
        entities: explore.getEntities(), yaw: explore.getHeading().yaw, seals: explore.getSeals(),
        over, show: explore.isRadarVisible()
      });
    }
  }

  // إشارات الاستكشاف: نبضة التوجيه ورنة المكافأة ورسائل أول رحلة.
  function handleCues(cues) {
    for (const cue of cues) {
      if (cue.type === 'sense-beat') {
        if (fx) { fx.playSFX('pulse', cue.pan); if (cue.vibrate) fx.vibrate(18); }
        else playSFX('pulse');
      } else if (cue.type === 'sense-chime') {
        if (fx) fx.playSFX('chime', cue.pan); else playSFX('chime');
      } else if (cue.type === 'tutorial') {
        if (fx) fx.toast(cue.text, 2400); else if (onToast) onToast(cue.text, 2400);
      } else if (cue.type === 'sfx') {
        if (fx) fx.playSFX(cue.name, cue.pan || 0); else playSFX(cue.name);
      } else if (cue.type === 'toast') {
        if (fx) fx.toast(cue.text, cue.ms || 2200);
      } else if (cue.type === 'vibrate') {
        if (fx) fx.vibrate(cue.pattern || 20);
      } else if (cue.type === 'enemy-jump') {
        if (fx) { fx.playSFX('blink', cue.pan || 0); fx.vibrate(30); }
      } else if (cue.type === 'player-hit') {
        if (fx) { fx.flash('hit'); fx.shake(); fx.playSFX('hit'); fx.vibrate(40); }
      } else if (cue.type === 'kill') {
        slowUntil = realLast + 350;
        if (fx) { fx.playSFX('kill'); fx.vibrate([25, 30, 25]); fx.emit({ type: 'kill', enemyType: cue.enemyType }); }
      }
    }
  }

  function shoot(spell, aim) {
    if (!explore || explore.isOver()) return [];
    const events = explore.castSpell(spell, { aim }) || [];
    if (events.some((e) => e.type === 'puzzle-solved')) playSFX('shield');
    else if (explore.isInCombat()) playSFX(spell);
    return events;
  }

  function frame(now, { width, height, armed, equipped, landmarks, aim, showSkeleton }) {
    return exploreFrame({
      explore, heading: explore.getHeading(), width, height, time: now / 1000,
      armed, equipped, hand: null, landmarks, aim, showSkeleton
    });
  }

  function view({ gesture, status, muted, showSkeleton, connection }) {
    const player = explore.getPlayer();
    return {
      playerHp: player.hp,
      enemyHp: explore.getEnemyHp(),
      mana: player.mana / MAX_MANA,
      shieldEnergy: player.shieldEnergy / MAX_SHIELD,
      selectedSpell: abilityController.spell,
      armed: abilityController.spell || (abilityController.shield ? 'shield' : null),
      gesture, status, connection, muted, showSkeleton,
      manualShield: abilityController.shield,
      mode: 'explore',
      wave: null,
      room: null,
      boss: null,
      essence: explore.getEssence(),
      combo: 0,
      seals: explore.getSeals(),
      killsTotal: explore.getKillsTotal(),
      perfectBlocks: explore.getPerfectBlocks(),
      rating: explore.getRating(),
      bestTimeMs: explore.getSave().bestTimeMs,
      bestEssence: explore.getSave().essence,
      relicChoices: explore.getRelicChoices(),
      relicHoverIndex: explore.getRelicHoverIndex(),
      relicProgress: explore.getRelicProgress(),
      huntResult: explore.isOver() ? (explore.isWon() ? 'win' : 'loss') : null,
      won: explore.isOver() ? explore.isWon() : null,
      elapsedMs: explore.getElapsedMs(),
      maxEnemyHp: MAX_HP
    };
  }

  return {
    start, reset, isActive, isOver, getPlayer, getExplore, update, shoot, frame, view,
    pickRelic: (id) => explore && explore.pickRelic(id, performance.now()),
    getLookMode: () => lookMode
  };
}
