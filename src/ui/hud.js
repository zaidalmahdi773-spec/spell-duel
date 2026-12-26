// الواجهة: كل لمس للـ DOM هنا. لا تكتب في DOM إلا عند تغير القيمة.
import { SPELLS } from '../game/spells.js';
import { MAX_HP } from '../game/rules.js';
import { loadSettings, saveSettings, normalizeSettings } from '../core/settings.js';

const TUTORIAL_STORAGE_KEY = 'spell-duel-tutorial-v2-done';

// أيقونات التعاويذ لشارة القدرة المفعّلة
const SPELL_SVGS = {
  fire: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="color:#ff6a1a"><path d="M12.5 2.5c.8 3.2-.5 5.1-2.2 6.8C8.6 11 8 12.6 8 14.3a4.5 4.5 0 0 0 9 0c0-2.7-1.6-5-3-6.6 1.8.8 4.5 3.1 4.5 7A6.5 6.5 0 0 1 5.5 14.7c0-3.4 1.8-6.4 4.3-8.6 1-.9 2-2.1 2.7-3.6Z" fill="currentColor"/></svg>',
  lightning: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="color:#fde047"><path d="M13.6 2L4.8 13.2h6.1l-1 8.8L19.2 10.6h-6.1l.5-8.6Z" fill="currentColor"/></svg>',
  ice: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="color:#67e8f9"><path d="M12 2.5l3 5.5-3 13.5L9 8l3-5.5Z" fill="currentColor"/><path d="M5.5 9.5l13 5M18.5 9.5l-13 5" fill="none" stroke="#ecfeff" stroke-width="1.3" stroke-linecap="round"/></svg>',
  arcane: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="color:#c084fc"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="3.2 2.6"/></svg>'
};

// أيقونات SVG لليد لكل وضعية من وضعيات readHand
const HAND_POSE_SVGS = {
  horns: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" style="color:#fde047">'
    + '<rect x="13" y="8" width="5.5" height="18" rx="2.75" fill="currentColor"/>'
    + '<rect x="30" y="11" width="5" height="15" rx="2.5" fill="currentColor"/>'
    + '<rect x="19" y="21" width="5.3" height="8" rx="2.6" fill="currentColor" opacity="0.45"/>'
    + '<rect x="24.5" y="21.5" width="5.2" height="7.5" rx="2.6" fill="currentColor" opacity="0.45"/>'
    + '<path d="M12.5 24c0-2 1.8-3 3.8-3H32c2.2 0 3.5 1.4 3.5 3.6v6.8C35.5 37.8 30.8 42 24 42s-11.5-4.2-11.5-10.6V24Z" fill="currentColor" fill-opacity="0.9"/>'
    + '<rect x="16" y="24" width="12.5" height="5" rx="2.5" fill="#0f172a" fill-opacity="0.45"/>'
    + '</svg>',
  point: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" style="color:#fb923c">'
    + '<rect x="14.5" y="6" width="5.8" height="20" rx="2.9" fill="currentColor"/>'
    + '<rect x="21" y="20" width="4.9" height="8.5" rx="2.4" fill="currentColor" opacity="0.45"/>'
    + '<rect x="26.2" y="20.5" width="4.8" height="8" rx="2.4" fill="currentColor" opacity="0.45"/>'
    + '<rect x="31.2" y="22" width="4.4" height="7" rx="2.2" fill="currentColor" opacity="0.45"/>'
    + '<path d="M13 24.5c0-2 1.6-3.2 3.8-3.2h15.6c2.1 0 3.6 1.5 3.6 3.7v6.6C36 37.8 31.2 42 24.5 42S13 37.8 13 31.6v-7.1Z" fill="currentColor" fill-opacity="0.92"/>'
    + '<rect x="17.5" y="24.5" width="12" height="5" rx="2.5" fill="#0f172a" fill-opacity="0.42"/>'
    + '</svg>',
  fist: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" style="color:#f87171">'
    + '<rect x="12.5" y="16" width="5.6" height="10" rx="2.8" fill="currentColor"/>'
    + '<rect x="18.6" y="14.5" width="5.8" height="11.5" rx="2.9" fill="currentColor"/>'
    + '<rect x="24.9" y="15" width="5.8" height="11" rx="2.9" fill="currentColor"/>'
    + '<rect x="31.1" y="17" width="5" height="9.5" rx="2.5" fill="currentColor"/>'
    + '<path d="M12 24.5c0-2.1 1.7-3.5 3.8-3.5h16.8c2.2 0 3.9 1.6 3.9 3.8v6.2C36.5 37.5 31.5 42 24.2 42S12 37.5 12 31v-6.5Z" fill="currentColor" fill-opacity="0.92"/>'
    + '<path d="M13 24.5c0-2 1.8-3.2 4-3.2h10.5c1.8 0 3.2 1.2 3.2 2.8s-1.4 2.8-3.2 2.8H17c-2.2 0-4-1-4-2.4Z" fill="#0f172a" fill-opacity="0.45"/>'
    + '</svg>',
  victory: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" style="color:#67e8f9">'
    + '<rect x="15" y="6.5" width="5.4" height="19.5" rx="2.7" transform="rotate(-12 17.7 16.2)" fill="currentColor"/>'
    + '<rect x="23" y="6.2" width="5.4" height="20" rx="2.7" transform="rotate(11 25.7 16.2)" fill="currentColor"/>'
    + '<rect x="29" y="21.5" width="4.8" height="8" rx="2.4" fill="currentColor" opacity="0.45"/>'
    + '<rect x="33.5" y="23" width="4.4" height="7" rx="2.2" fill="currentColor" opacity="0.45"/>'
    + '<path d="M13 24.5c0-2 1.8-3.2 4-3.2h15c2.2 0 4 1.5 4 3.7v6.4C36 37.6 31.2 42 24.5 42S13 37.6 13 31.4v-6.9Z" fill="currentColor" fill-opacity="0.92"/>'
    + '<rect x="21" y="25" width="11" height="4.8" rx="2.4" fill="#0f172a" fill-opacity="0.42"/>'
    + '</svg>',
  three: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" style="color:#ff6a1a">'
    + '<rect x="13" y="8.5" width="5.2" height="18" rx="2.6" transform="rotate(-8 15.6 17.5)" fill="currentColor"/>'
    + '<rect x="20.4" y="6" width="5.4" height="20.5" rx="2.7" fill="currentColor"/>'
    + '<rect x="27.8" y="8.5" width="5.2" height="18" rx="2.6" transform="rotate(8 30.4 17.5)" fill="currentColor"/>'
    + '<rect x="33.4" y="22" width="4.5" height="7.5" rx="2.25" fill="currentColor" opacity="0.45"/>'
    + '<path d="M12.5 24.5c0-2 1.7-3.2 3.8-3.2h15.5c2.2 0 4 1.5 4 3.7v6.4C35.8 37.6 31 42 24.2 42S12.5 37.6 12.5 31.4v-6.9Z" fill="currentColor" fill-opacity="0.92"/>'
    + '<rect x="24.5" y="25.2" width="9" height="4.6" rx="2.3" fill="#0f172a" fill-opacity="0.42"/>'
    + '</svg>',
  palm: '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" style="color:#38bdf8">'
    + '<rect x="7.5" y="19" width="5.2" height="13" rx="2.6" transform="rotate(-32 10.1 25.5)" fill="currentColor"/>'
    + '<rect x="14" y="8.5" width="5.2" height="17" rx="2.6" fill="currentColor"/>'
    + '<rect x="20.4" y="5.5" width="5.3" height="19.5" rx="2.65" fill="currentColor"/>'
    + '<rect x="26.9" y="7.5" width="5.2" height="17.8" rx="2.6" fill="currentColor"/>'
    + '<rect x="33.2" y="12" width="4.8" height="14.5" rx="2.4" fill="currentColor"/>'
    + '<path d="M13 24.5c0-1.8 1.5-3 3.4-3h16.8c2.1 0 3.8 1.5 3.8 3.6v6.5C37 37.8 31.8 42 24.8 42S13 37.8 13 31.6v-7.1Z" fill="currentColor" fill-opacity="0.92"/>'
    + '</svg>'
};

const POSE_LABELS = {
  palm: 'كف مفتوحة',
  fist: 'قبضة',
  point: 'سبابة',
  victory: 'نصر',
  three: 'ثلاثة أصابع',
  horns: 'قرون',
  none: '—'
};

const END_SVGS = {
  win: '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0V4Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 13v4M8.5 20h7M9.5 17h5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  loss: '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M12 3l7 3v5.4c0 4.6-3 8.1-7 9.6-4-1.5-7-5-7-9.6V6l7-3Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M10.5 8.5l3 3.2-2.2 2.4 2.2 2.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

const MUTE_SVG_ON = '<path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
const MUTE_SVG_OFF = '<path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>';

const TUTORIAL_STEPS = [
  { id: 'point', title: 'فعّل الكهرباء', hint: 'ارفع السبابة وحدها نحو الأعلى' },
  { id: 'palm', title: 'أطلق', hint: 'افتح كفّك بالكامل وضع العلامة على الهدف' },
  { id: 'fist', title: 'ألغِ التعويذة', hint: 'أغلق قبضتك وثبّتها لحظة' },
  { id: 'victory', title: 'فعّل الجليد', hint: 'ارفع السبابة والوسطى معاً' },
  { id: 'three', title: 'فعّل النار', hint: 'ارفع السبابة والوسطى والبنصر' },
  { id: 'horns', title: 'ارفع الدرع', hint: 'ارفع السبابة والخنصر لرفع الدرع أو خفضه' }
];

const FIRE_LABELS = {
  fire: 'إطلاق نار',
  lightning: 'إطلاق برق',
  ice: 'إطلاق جليد',
  arcane: 'إطلاق طاقة',
  shield: 'درع نشط'
};

function isTutorialDone() {
  try {
    return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markTutorialDone() {
  try {
    window.localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
  } catch {
    // التخزين غير متاح في بعض أوضاع التصفح الخاص
  }
}

const HUNT_BEST_KEY = 'spell-duel-hunt-best';

const ROOM_KIND_LABELS = {
  combat: 'قتال',
  boss: 'زعيم',
  puzzle: 'لغز'
};

function readHuntBest() {
  try {
    const raw = window.localStorage.getItem(HUNT_BEST_KEY);
    if (!raw) return { essence: 0, timeMs: null };
    const parsed = JSON.parse(raw);
    return {
      essence: Number.isFinite(parsed?.essence) ? parsed.essence : 0,
      timeMs: Number.isFinite(parsed?.timeMs) ? parsed.timeMs : null
    };
  } catch {
    return { essence: 0, timeMs: null };
  }
}

function saveHuntBest(best) {
  try {
    window.localStorage.setItem(HUNT_BEST_KEY, JSON.stringify(best));
  } catch {
    // التخزين غير متاح
  }
}

const WEAKNESS_MAP = {
  fire: 'ice',
  ice: 'lightning',
  lightning: 'fire'
};

const ELEMENT_NAMES = {
  fire: 'نار',
  ice: 'جليد',
  lightning: 'برق'
};

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function createHud(root) {
  const $ = (id) => root.querySelector('#' + id);

  const startOverlay = $('startOverlay');
  const startExploreBtn = $('startExploreBtn');
  const startHuntBtn = $('startHuntBtn');
  const startCamBtn = $('startCamBtn');
  const startDemoBtn = $('startDemoBtn');
  const hostBtn = $('hostBtn');
  const joinBtn = $('joinBtn');
  const roomCodeInput = $('roomCodeInput');

  const settingsBtn = $('settingsBtn');
  const settingsBackdrop = $('settingsBackdrop');
  const settingsCloseBtn = $('settingsCloseBtn');
  const flipCamBtn = $('flipCamBtn');
  const skelBtn = $('skelBtn');
  const skelBtnLabel = $('skelBtnLabel');
  const muteBtn = $('muteBtn');
  const muteBtnLabel = $('muteBtnLabel');
  const muteIcon = $('muteIcon');
  const resetBtn = $('resetBtn');
  const cancelRange = $('cancelMsRange');
  const cancelVal = $('cancelMsVal');
  const repeatRange = $('repeatMsRange');
  const repeatVal = $('repeatMsVal');
  const liftRange = $('reticleLiftRange');
  const liftVal = $('reticleLiftVal');

  const enemyHpWrap = $('enemyHpWrap');
  const enemyLabel = $('enemyLabel');
  const enemyHpText = $('enemyHpText');
  const enemyHpBar = $('enemyHpBar');
  const bossBarWrap = $('bossBarWrap');
  const bossName = $('bossName');
  const bossWeakLabel = $('bossWeakLabel');
  const bossWeakIcon = $('bossWeakIcon');
  const bossHpText = $('bossHpText');
  const bossHpBar = $('bossHpBar');
  const wavePill = $('wavePill');
  const waveText = $('waveText');
  const roomProgressWrap = $('roomProgressWrap');
  const roomProgressLabel = $('roomProgressLabel');
  const roomDots = $('roomDots');
  const essencePill = $('essencePill');
  const essenceText = $('essenceText');
  const comboPill = $('comboPill');
  const comboText = $('comboText');
  const relicOverlay = $('relicOverlay');
  const relicCards = Array.from(root.querySelectorAll('.relic-card'));
  const playerHpText = $('playerHpText');
  const playerHpBar = $('playerHpBar');
  const manaText = $('manaText');
  const manaBar = $('manaBar');
  const shieldArc = $('shieldArc');
  const shieldEnergyText = $('shieldEnergyText');

  const trackDot = $('trackDot');
  const trackStatus = $('trackStatus');
  const gesturePill = $('gesturePill');
  const gestureText = $('gestureText');
  const connPill = $('connPill');
  const connText = $('connText');

  const armedBadge = $('armedBadge');
  const armedIcon = $('armedIcon');
  const armedName = $('armedName');

  const fireBtn = $('fireBtn');
  const fireBtnText = $('fireBtnText');
  const incomingBtn = $('incomingBtn');
  const spellChips = Array.from(root.querySelectorAll('.spell-chip'));

  const hitFlash = $('hitFlash');
  const shieldFlash = $('shieldFlash');
  const boltFlash = $('boltFlash');
  const toastEl = $('toast');

  const tutorialOverlay = $('tutorialOverlay');
  const tutorialCard = tutorialOverlay.querySelector('.tutorial-card');
  const tutorialStepLabel = $('tutorialStepLabel');
  const tutorialDots = Array.from($('tutorialDots').querySelectorAll('.t-dot'));
  const tutorialIcon = $('tutorialIcon');
  const tutorialTitle = $('tutorialTitle');
  const tutorialHint = $('tutorialHint');
  const tutorialState = $('tutorialState');
  const tutorialSkipBtn = $('tutorialSkipBtn');

  const endOverlay = $('endOverlay');
  const endCard = $('endCard');
  const endIcon = $('endIcon');
  const endTitle = $('endTitle');
  const endSubtitle = $('endSubtitle');
  const endStats = $('endStats');
  const endPlayerHpBox = $('endPlayerHpBox');
  const endEnemyHpBox = $('endEnemyHpBox');
  const endPlayerHp = $('endPlayerHp');
  const endEnemyHp = $('endEnemyHp');
  const endTimeBox = $('endTimeBox');
  const endRoundTime = $('endRoundTime');
  const endEssenceBox = $('endEssenceBox');
  const endEssence = $('endEssence');
  const endKillsBox = $('endKillsBox');
  const endKills = $('endKills');
  const endPerfectBox = $('endPerfectBox');
  const endPerfect = $('endPerfect');
  const endRatingBox = $('endRatingBox');
  const endRating = $('endRating');
  const endBestBox = $('endBestBox');
  const endBest = $('endBest');
  const newRoundBtn = $('newRoundBtn');

  const handlers = {};
  const last = {};
  let toastTimer = null;
  let tutorialActive = false;
  let tutorialIndex = 0;
  let tutorialAdvancing = false;
  let tutorialTimer = null;
  let inDuelMode = false;
  let inHuntMode = false;
  let inExploreMode = false;
  let gameStarted = false;
  let huntStartedAt = null;
  let huntEndedAt = null;
  let currentRelicChoices = [];
  let recordedBestForRound = false;

  function trigger(action, arg) {
    if (handlers[action]) handlers[action](arg);
  }

  function on(action, handler) {
    handlers[action] = handler;
  }

  function toast(msg, ms = 2200) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  const flashTimers = { hit: [hitFlash, 240], shield: [shieldFlash, 220], bolt: [boltFlash, 110] };
  function flash(kind) {
    const entry = flashTimers[kind];
    if (!entry) return;
    const [el, ms] = entry;
    el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), ms);
  }

  function shake() {
    root.classList.remove('shake');
    void root.offsetWidth;
    root.classList.add('shake');
  }

  function setText(el, key, value) {
    if (last[key] !== value) {
      last[key] = value;
      el.textContent = value;
    }
  }

  function setClass(el, key, value) {
    if (last[key] !== value) {
      last[key] = value;
      el.className = value;
    }
  }

  function setStyle(el, key, prop, value) {
    if (last[key] !== value) {
      last[key] = value;
      el.style[prop] = value;
    }
  }

  function setAttr(el, key, name, value) {
    if (last[key] !== value) {
      last[key] = value;
      el.setAttribute(name, value);
    }
  }

  function setHtml(el, key, value) {
    if (last[key] !== value) {
      last[key] = value;
      el.innerHTML = value;
    }
  }

  function setSettingsOpen(open) {
    settingsBackdrop.classList.toggle('hidden', !open);
    settingsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  // إعدادات الحساسية: تُقرأ من localStorage مرة عند الإنشاء، وتُحفظ عند كل تغيير.
  function settingsStorage() {
    try { return window.localStorage; } catch { return null; }
  }
  function readSensitivity() {
    return {
      cancelMs: Number(cancelRange.value), repeatMs: Number(repeatRange.value), reticleLift: Number(liftRange.value)
    };
  }
  function showSensitivity(s) {
    cancelVal.textContent = `${s.cancelMs}ms`;
    repeatVal.textContent = `${s.repeatMs}ms`;
    liftVal.textContent = `${s.reticleLift.toFixed(1)}`;
  }
  function initSensitivity() {
    const s = loadSettings(settingsStorage());
    cancelRange.value = `${s.cancelMs}`;
    repeatRange.value = `${s.repeatMs}`;
    liftRange.value = `${s.reticleLift}`;
    showSensitivity(s);
    return s;
  }
  function onSensitivityInput() {
    const s = normalizeSettings(readSensitivity());
    showSensitivity(s);
    saveSettings(s, settingsStorage());
    trigger('settings', s);
  }

  function renderTutorialStep() {
    const step = TUTORIAL_STEPS[tutorialIndex];
    if (!step) return;
    setText(tutorialStepLabel, 'tutStepLabel', `الخطوة ${tutorialIndex + 1} من ${TUTORIAL_STEPS.length}`);
    setHtml(tutorialIcon, 'tutIcon', HAND_POSE_SVGS[step.id]);
    setText(tutorialTitle, 'tutTitle', step.title);
    setText(tutorialHint, 'tutHint', step.hint);
    setText(tutorialState, 'tutState', 'بانتظار تنفيذ وضعية اليد…');
    tutorialCard.classList.remove('matched');
    for (let i = 0; i < tutorialDots.length; i++) {
      const cls = i < tutorialIndex ? 't-dot done' : (i === tutorialIndex ? 't-dot active' : 't-dot');
      setClass(tutorialDots[i], 'tutDot:' + i, cls);
    }
  }

  function startTutorialIfNeeded() {
    if (isTutorialDone()) return;
    tutorialActive = true;
    tutorialIndex = 0;
    tutorialAdvancing = false;
    clearTimeout(tutorialTimer);
    renderTutorialStep();
    tutorialOverlay.classList.remove('hidden');
  }

  function stopTutorial(saveCompleted) {
    tutorialActive = false;
    tutorialAdvancing = false;
    clearTimeout(tutorialTimer);
    tutorialOverlay.classList.add('hidden');
    if (saveCompleted) markTutorialDone();
  }

  function updateTutorial(pose) {
    if (!tutorialActive || tutorialAdvancing) return;
    const step = TUTORIAL_STEPS[tutorialIndex];
    if (!step) return;
    if (pose === step.id) {
      tutorialAdvancing = true;
      tutorialCard.classList.add('matched');
      setText(tutorialState, 'tutState', 'أحسنت! تم التعرّف على الوضعية');
      tutorialTimer = setTimeout(() => {
        tutorialIndex += 1;
        tutorialAdvancing = false;
        if (tutorialIndex >= TUTORIAL_STEPS.length) {
          stopTutorial(true);
          toast('ممتاز! أكملت تدريب وضعيات اليد الست', 2400);
        } else {
          renderTutorialStep();
        }
      }, 650);
    }
  }

  function updateRelicCards(choices, view) {
    if (!Array.isArray(choices) || choices.length === 0) {
      currentRelicChoices = [];
      setClass(relicOverlay, 'relicOverlay', 'relic-overlay hidden');
      return false;
    }
    currentRelicChoices = choices;
    setClass(relicOverlay, 'relicOverlay', 'relic-overlay');
    for (let i = 0; i < relicCards.length; i++) {
      const cardEl = relicCards[i];
      const item = choices[i];
      if (!item) {
        setClass(cardEl, 'relicCard:' + i, 'relic-card hidden');
        continue;
      }
      const prog = Math.max(0, Math.min(1, item.progress ?? (view.relicHoverIndex === i ? (view.relicProgress ?? 0) : 0)));
      const ringEl = cardEl.querySelector('.relic-ring-fill');
      const nameEl = cardEl.querySelector('.relic-name');
      const descEl = cardEl.querySelector('.relic-desc');
      setClass(cardEl, 'relicCard:' + i, prog > 0 ? 'relic-card hovered' : 'relic-card');
      setAttr(ringEl, 'relicRing:' + i, 'stroke-dashoffset', `${((1 - prog) * 100).toFixed(1)}`);
      setText(nameEl, 'relicName:' + i, item.name || item.id);
      setText(descEl, 'relicDesc:' + i, item.desc || '');
    }
    return true;
  }

  function updateEndScreen(playerHp, enemyHp, view, huntActive) {
    const exploreMode = view.mode === 'explore';
    const hasExplicitResult = (huntActive || exploreMode) && (view.huntResult === 'win' || view.huntResult === 'loss' || typeof view.won === 'boolean');
    const showEnd = gameStarted && (hasExplicitResult || playerHp <= 0 || enemyHp <= 0);
    if (!showEnd) {
      huntEndedAt = null;
      recordedBestForRound = false;
      setClass(endOverlay, 'endOverlay', 'overlay hidden');
      return;
    }
    if (huntActive && huntEndedAt === null) {
      huntEndedAt = performance.now();
    }
    const won = hasExplicitResult
      ? (view.huntResult === 'win' || view.won === true)
      : (enemyHp <= 0 && playerHp > 0);
    setClass(endOverlay, 'endOverlay', 'overlay');
    setClass(endCard, 'endCard', won ? 'card end-card win' : 'card end-card loss');
    setHtml(endIcon, 'endIcon', won ? END_SVGS.win : END_SVGS.loss);
    setText(endTitle, 'endTitle', won
      ? (exploreMode ? 'انتصرت في الاستكشاف!' : huntActive ? 'انتصرت في المطاردة!' : 'انتصرت!')
      : (exploreMode ? 'انتهت رحلة الاستكشاف' : huntActive ? 'انتهت المطاردة' : 'خسرت الجولة'));
    setText(
      endSubtitle,
      'endSubtitle',
      exploreMode
        ? (won ? 'جمعت الأختام الثلاثة وهزمت المارد!' : 'نفدت صحتك في الاستكشاف، حاول مرة أخرى.')
        : huntActive
          ? (won ? 'قضيت على جميع الغرف وهزمت الزعيم!' : 'تغلّبت عليك الغرف، أعد المحاولة.')
          : (won ? 'تمكّنت من هزيمة الخصم في هذه الجولة.' : 'نفدت صحتك، استعد وحاول مرة أخرى.')
    );
    setText(endPlayerHp, 'endPlayerHp', `${Math.max(0, Math.round(playerHp))}`);
    setText(endEnemyHp, 'endEnemyHp', `${Math.max(0, Math.round(enemyHp))}`);

    if (huntActive) {
      const elapsedMs = view.elapsedMs ?? view.durationMs ?? view.timeMs ?? (huntStartedAt !== null ? huntEndedAt - huntStartedAt : 0);
      const essenceVal = Math.max(0, Math.round(view.essence ?? 0));
      const best = readHuntBest();
      if (!recordedBestForRound) {
        recordedBestForRound = true;
        let updated = false;
        if (essenceVal > best.essence) { best.essence = essenceVal; updated = true; }
        if (won && (best.timeMs === null || elapsedMs < best.timeMs)) { best.timeMs = elapsedMs; updated = true; }
        if (updated) saveHuntBest(best);
      }
      setClass(endPlayerHpBox, 'endPlayerHpBox', 'stat-box hidden');
      setClass(endEnemyHpBox, 'endEnemyHpBox', 'stat-box hidden');
      setClass(endStats, 'endStats', 'end-stats has-time');
      if (exploreMode) {
        // شاشة نهاية الاستكشاف: الزمن، القتلى، الصد المثالي، التقييم، وأفضل نتيجة.
        setClass(endTimeBox, 'endTimeBox', 'stat-box');
        setClass(endEssenceBox, 'endEssenceBox', 'stat-box hidden');
        setClass(endKillsBox, 'endKillsBox', 'stat-box');
        setClass(endPerfectBox, 'endPerfectBox', 'stat-box');
        setClass(endRatingBox, 'endRatingBox', 'stat-box');
        setClass(endBestBox, 'endBestBox', 'stat-box');
        setText(endRoundTime, 'endRoundTime', formatDuration(elapsedMs));
        setText(endKills, 'endKills', `${Math.max(0, Math.round(view.killsTotal ?? 0))}`);
        setText(endPerfect, 'endPerfect', `${Math.max(0, Math.round(view.perfectBlocks ?? 0))}`);
        setText(endRating, 'endRating', `${view.rating || 'C'}`);
        setText(endBest, 'endBest', view.bestTimeMs ? formatDuration(view.bestTimeMs) : '—');
        setText(newRoundBtn, 'newRoundBtn', 'رحلة جديدة');
      } else {
        setClass(endTimeBox, 'endTimeBox', 'stat-box');
        setClass(endEssenceBox, 'endEssenceBox', 'stat-box');
        setClass(endKillsBox, 'endKillsBox', 'stat-box hidden');
        setClass(endPerfectBox, 'endPerfectBox', 'stat-box hidden');
        setClass(endRatingBox, 'endRatingBox', 'stat-box hidden');
        setClass(endBestBox, 'endBestBox', 'stat-box');
        setText(endRoundTime, 'endRoundTime', formatDuration(elapsedMs));
        setText(endEssence, 'endEssence', `${essenceVal}`);
        setText(endBest, 'endBest', best.timeMs !== null ? `${best.essence} • ${formatDuration(best.timeMs)}` : `${best.essence}`);
        setText(newRoundBtn, 'newRoundBtn', 'حاول ثانية');
      }
    } else {
      setClass(endPlayerHpBox, 'endPlayerHpBox', 'stat-box');
      setClass(endEnemyHpBox, 'endEnemyHpBox', 'stat-box');
      setClass(endStats, 'endStats', 'end-stats');
      setClass(endTimeBox, 'endTimeBox', 'stat-box hidden');
      setClass(endEssenceBox, 'endEssenceBox', 'stat-box hidden');
      setClass(endKillsBox, 'endKillsBox', 'stat-box hidden');
      setClass(endPerfectBox, 'endPerfectBox', 'stat-box hidden');
      setClass(endRatingBox, 'endRatingBox', 'stat-box hidden');
      setClass(endBestBox, 'endBestBox', 'stat-box hidden');
      setText(newRoundBtn, 'newRoundBtn', 'جولة جديدة');
    }
  }

  function update(view) {
    const p = Math.max(0, Math.round(view.playerHp));
    const e = Math.max(0, Math.round(view.enemyHp));
    const pct = (v) => `${Math.max(0, Math.min(100, (v / MAX_HP) * 100))}%`;

    const conn = view.connection || { state: 'offline', text: 'غير متصل' };
    const duelActive = view.mode === 'duel' || inDuelMode || conn.state === 'connected' || conn.state === 'waiting';
    const exploreActive = view.mode === 'explore' || inExploreMode;
    const huntActive = view.mode === 'hunt' || inHuntMode || exploreActive || Boolean(view.wave) || Boolean(view.room) || Boolean(view.boss);
    const trainingOnly = !duelActive && !huntActive;

    // شريط تقدم الغرف (من view.room)
    if (view.room) {
      const rCur = Math.max(1, view.room.current ?? 1);
      const rTot = Math.max(1, view.room.total ?? 1);
      const kindLabel = ROOM_KIND_LABELS[view.room.kind] || '';
      setClass(roomProgressWrap, 'roomProgressWrap', 'room-progress');
      setText(roomProgressLabel, 'roomProgressLabel', kindLabel ? `الغرفة ${rCur} من ${rTot} • ${kindLabel}` : `الغرفة ${rCur} من ${rTot}`);
      let dotsHtml = '';
      for (let i = 1; i <= rTot; i++) {
        const cls = i < rCur ? 'room-dot done' : (i === rCur ? 'room-dot active' : 'room-dot');
        const bossCls = i === rTot ? ' boss' : '';
        dotsHtml += `<span class="${cls}${bossCls}"></span>`;
      }
      setHtml(roomDots, 'roomDots', dotsHtml);
    } else {
      setClass(roomProgressWrap, 'roomProgressWrap', 'room-progress hidden');
    }

    // عداد الجوهر والتركيبة (في المطاردة)
    if (huntActive) {
      const ess = Math.max(0, Math.round(view.essence ?? 0));
      setClass(essencePill, 'essencePill', 'status-chip essence-chip');
      setText(essenceText, 'essenceText', `${ess}`);
      const cmb = Math.max(0, Math.round(view.combo ?? 0));
      if (cmb > 1) {
        setClass(comboPill, 'comboPill', 'status-chip combo-chip');
        setText(comboText, 'comboText', `×${cmb}`);
      } else {
        setClass(comboPill, 'comboPill', 'status-chip combo-chip hidden');
      }
    } else {
      setClass(essencePill, 'essencePill', 'status-chip essence-chip hidden');
      setClass(comboPill, 'comboPill', 'status-chip combo-chip hidden');
    }

    // عداد الموجة (من view.wave)
    if (view.wave) {
      const cur = view.wave.current ?? view.wave.index ?? view.wave.number ?? view.wave.wave ?? 1;
      const tot = view.wave.total ?? view.wave.max ?? view.wave.count ?? 4;
      setClass(wavePill, 'wavePill', 'status-chip wave-chip');
      setText(waveText, 'waveText', `الموجة ${cur} من ${tot}`);
    } else {
      setClass(wavePill, 'wavePill', 'status-chip wave-chip hidden');
    }

    // شريط صحة الزعيم (من view.boss) أو الخصم العادي (يُخفى شريط الخصم في وضع المطاردة)
    const boss = view.boss;
    if (boss) {
      const el = Object.hasOwn(WEAKNESS_MAP, boss.element) ? boss.element : 'fire';
      const weakEl = WEAKNESS_MAP[el];
      const maxHp = boss.maxHp > 0 ? boss.maxHp : MAX_HP;
      const bHp = Math.max(0, boss.hp ?? 0);
      const bPct = Number.isFinite(boss.hpRatio)
        ? `${Math.max(0, Math.min(100, boss.hpRatio * 100))}%`
        : `${Math.max(0, Math.min(100, (bHp / maxHp) * 100))}%`;
      setClass(enemyHpWrap, 'enemyHpWrap', 'enemy-hp-wrap hidden');
      setClass(bossBarWrap, 'bossBarWrap', `boss-bar-wrap ${el}`);
      setText(bossName, 'bossName', boss.name || 'الزعيم');
      setText(bossWeakLabel, 'bossWeakLabel', `يضعفه: ${ELEMENT_NAMES[weakEl]}`);
      setHtml(bossWeakIcon, 'bossWeakIcon', SPELL_SVGS[weakEl]);
      setText(bossHpText, 'bossHpText', `${Math.round(bHp)}`);
      setStyle(bossHpBar, 'bossHpBar', 'width', bPct);
    } else if (huntActive) {
      setClass(bossBarWrap, 'bossBarWrap', 'boss-bar-wrap hidden');
      setClass(enemyHpWrap, 'enemyHpWrap', 'enemy-hp-wrap hidden');
    } else {
      setClass(bossBarWrap, 'bossBarWrap', 'boss-bar-wrap hidden');
      setClass(enemyHpWrap, 'enemyHpWrap', 'enemy-hp-wrap');
      setText(enemyLabel, 'enemyLabel', 'الخصم');
      setText(enemyHpText, 'enemyHpText', `${e}`);
      setStyle(enemyHpBar, 'enemyHpBar', 'width', pct(view.enemyHp));
    }

    setText(playerHpText, 'playerHpText', `${p}`);
    setStyle(playerHpBar, 'playerHpBar', 'width', pct(view.playerHp));

    const manaRatio = Math.max(0, Math.min(1, view.mana ?? 0));
    const manaValue = manaRatio * 100;
    setText(manaText, 'manaText', `${Math.round(manaValue)}%`);
    setStyle(manaBar, 'manaBar', 'width', `${manaValue}%`);

    const shieldRatio = Math.max(0, Math.min(1, view.shieldEnergy ?? 0));
    const shieldPct = Math.round(shieldRatio * 100);
    setText(shieldEnergyText, 'shieldEnergyText', `${shieldPct}%`);
    setAttr(shieldArc, 'shieldArcOffset', 'stroke-dashoffset', `${(100 - shieldRatio * 100).toFixed(1)}`);

    const status = view.status || { text: '', kind: '' };
    setText(trackStatus, 'trackStatus', status.text);
    setClass(trackDot, 'trackDot', 'dot' + (status.kind ? ' ' + status.kind : ''));

    setText(connText, 'connText', conn.text || 'غير متصل');
    setClass(
      connPill,
      'connPill',
      huntActive
        ? 'status-chip hidden'
        : 'status-chip' + (conn.state && conn.state !== 'offline' ? ' ' + conn.state : '')
    );

    // "ضربة قادمة" تظهر في التدريب فقط
    setClass(incomingBtn, 'incomingBtn', trainingOnly ? 'action-btn incoming' : 'action-btn incoming hidden');

    // عرض وضعية اليد فقط دون أي ربط باسم تعويذة (تُخفى في وضع المطاردة)
    const pose = view.gesture && Object.hasOwn(POSE_LABELS, view.gesture) ? view.gesture : 'none';
    setClass(gesturePill, 'gesturePill', huntActive ? 'status-chip hidden' : 'status-chip');
    setText(gestureText, 'gestureText', `الوضعية: ${POSE_LABELS[pose]}`);

    // القدرة المفعّلة تأتي من view.selectedSpell فقط (أو null)
    const armedSpell = view.selectedSpell && SPELLS[view.selectedSpell] && view.selectedSpell !== 'shield'
      ? view.selectedSpell
      : null;
    const shieldUp = Boolean(view.manualShield);

    // شارة القدرة المفعّلة + نص "اقبض يدك للإلغاء"
    if (armedSpell) {
      setClass(armedBadge, 'armedBadge', `armed-badge ${armedSpell}`);
      setHtml(armedIcon, 'armedIcon', SPELL_SVGS[armedSpell]);
      setText(armedName, 'armedName', SPELLS[armedSpell].name);
    } else {
      setClass(armedBadge, 'armedBadge', 'armed-badge hidden');
    }

    const pickingRelic = updateRelicCards(view.relicChoices, view);

    for (const chip of spellChips) {
      const sp = chip.dataset.spell;
      const cost = SPELLS[sp]?.cost ?? 0;
      const insufficient = sp !== 'shield' && manaValue < cost;
      if (sp === 'shield') {
        const lowEnergy = shieldPct < 30;
        setClass(
          chip,
          'chip:' + sp,
          'spell-chip shield-btn'
            + (shieldUp ? ' active' : '')
            + (lowEnergy ? ' low-energy' : '')
            + (pickingRelic ? ' disabled' : '')
        );
      } else {
        setClass(
          chip,
          'chip:' + sp,
          'spell-chip ' + sp + (sp === armedSpell ? ' active' : '') + (insufficient ? ' insufficient' : '')
        );
      }
    }

    const fireLabel = shieldUp && !armedSpell
      ? FIRE_LABELS.shield
      : (armedSpell ? FIRE_LABELS[armedSpell] : 'اختر تعويذة');
    setText(fireBtnText, 'fireBtnText', fireLabel);
    setText(muteBtnLabel, 'muteBtnLabel', view.muted ? 'الصوت: مكتوم' : 'الصوت: مفعّل');
    setHtml(muteIcon, 'muteIcon', view.muted ? MUTE_SVG_OFF : MUTE_SVG_ON);
    setText(skelBtnLabel, 'skelBtnLabel', view.showSkeleton ? 'الهيكل: ظاهر' : 'الهيكل: مخفي');
    setClass(skelBtn, 'skelBtn', 'menu-btn' + (view.showSkeleton ? ' active' : ''));

    updateTutorial(pose);
    updateEndScreen(view.playerHp, view.enemyHp, view, huntActive);
  }

  // أزرار شاشة البداية
  startExploreBtn.addEventListener('click', () => {
    gameStarted = true; inDuelMode = false; inHuntMode = false; inExploreMode = true;
    huntStartedAt = performance.now(); huntEndedAt = null;
    startOverlay.classList.add('hidden');
    stopTutorial(false);
    trigger('start-explore');
  });

  startHuntBtn.addEventListener('click', () => {
    gameStarted = true; inDuelMode = false; inHuntMode = true; inExploreMode = false;
    huntStartedAt = performance.now(); huntEndedAt = null;
    startOverlay.classList.add('hidden');
    stopTutorial(false);
    trigger('start-hunt');
  });

  startCamBtn.addEventListener('click', () => {
    gameStarted = true;
    inDuelMode = false;
    inHuntMode = false;
    startOverlay.classList.add('hidden');
    trigger('start-camera');
    startTutorialIfNeeded();
  });

  startDemoBtn.addEventListener('click', () => {
    gameStarted = true;
    inDuelMode = false;
    inHuntMode = false;
    startOverlay.classList.add('hidden');
    trigger('start-demo');
  });

  hostBtn.addEventListener('click', () => {
    gameStarted = true;
    inDuelMode = true;
    inHuntMode = false;
    startOverlay.classList.add('hidden');
    stopTutorial(false);
    trigger('host');
  });

  joinBtn.addEventListener('click', () => {
    gameStarted = true;
    inDuelMode = true;
    inHuntMode = false;
    startOverlay.classList.add('hidden');
    stopTutorial(false);
    trigger('join', roomCodeInput.value.trim().toUpperCase());
  });

  // قائمة الإعدادات
  settingsBtn.addEventListener('click', () => {
    const isOpen = !settingsBackdrop.classList.contains('hidden');
    setSettingsOpen(!isOpen);
  });

  settingsCloseBtn.addEventListener('click', () => setSettingsOpen(false));

  settingsBackdrop.addEventListener('click', (e) => {
    if (e.target === settingsBackdrop) setSettingsOpen(false);
  });

  flipCamBtn.addEventListener('click', () => {
    setSettingsOpen(false);
    trigger('flip');
  });

  skelBtn.addEventListener('click', () => trigger('skeleton'));
  muteBtn.addEventListener('click', () => trigger('mute'));

  for (const range of [cancelRange, repeatRange, liftRange]) {
    range.addEventListener('input', onSensitivityInput);
  }

  resetBtn.addEventListener('click', () => {
    setSettingsOpen(false);
    if (inHuntMode || inExploreMode) {
      huntStartedAt = performance.now();
      huntEndedAt = null;
    }
    trigger('reset');
  });

  // أزرار التعاويذ والإجراءات
  for (const chip of spellChips) {
    chip.addEventListener('click', () => {
      const sp = chip.dataset.spell;
      if (sp === 'shield') trigger('shield-toggle');
      else trigger('select-spell', sp);
    });
  }

  fireBtn.addEventListener('click', () => trigger('fire'));
  incomingBtn.addEventListener('click', () => trigger('incoming'));

  // تدريب أول مرة
  tutorialSkipBtn.addEventListener('click', () => {
    stopTutorial(true);
    toast('تم تخطي التدريب');
  });

  // اختيار بطاقة أثر باللمس
  for (let i = 0; i < relicCards.length; i++) {
    relicCards[i].addEventListener('click', () => {
      const item = currentRelicChoices[i];
      if (item && item.id) trigger('pick-relic', item.id);
    });
  }

  // شاشة الفوز/الخسارة
  newRoundBtn.addEventListener('click', () => {
    if (inHuntMode || inExploreMode) {
      huntStartedAt = performance.now();
      huntEndedAt = null;
    }
    setClass(endOverlay, 'endOverlay', 'overlay hidden');
    trigger('reset');
  });

  initSensitivity();
  return { update, toast, flash, shake, on, getSettings: () => readSensitivity() };
}
