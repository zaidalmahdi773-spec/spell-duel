// الواجهة: كل لمس للـ DOM هنا. لا تكتب في DOM إلا عند تغير القيمة.
import { SPELLS } from '../game/spells.js';
import { MAX_HP } from '../game/rules.js';

const TUTORIAL_STORAGE_KEY = 'spell-duel-tutorial-done';

const SPELL_SVGS = {
  fire: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" style="color:#ff6a1a"><path d="M12.5 2.5c.8 3.2-.5 5.1-2.2 6.8C8.6 11 8 12.6 8 14.3a4.5 4.5 0 0 0 9 0c0-2.7-1.6-5-3-6.6 1.8.8 4.5 3.1 4.5 7A6.5 6.5 0 0 1 5.5 14.7c0-3.4 1.8-6.4 4.3-8.6 1-.9 2-2.1 2.7-3.6Z" fill="currentColor"/><path d="M12.2 12.2c.6 1.2 1.6 2 1.6 3.3a1.9 1.9 0 0 1-3.8 0c0-1.4 1.1-2.2 2.2-3.3Z" fill="#fff7ed" opacity="0.85"/></svg>',
  lightning: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" style="color:#fde047"><path d="M13.6 2L4.8 13.2h6.1l-1 8.8L19.2 10.6h-6.1l.5-8.6Z" fill="currentColor" stroke="#fffbeb" stroke-width="0.6" stroke-linejoin="round"/></svg>',
  ice: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" style="color:#67e8f9"><path d="M12 2.5l3 5.5-3 13.5L9 8l3-5.5Z" fill="currentColor"/><path d="M12 2.5v19M5.5 9.5l13 5M18.5 9.5l-13 5" fill="none" stroke="#ecfeff" stroke-width="1.4" stroke-linecap="round"/></svg>',
  arcane: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" style="color:#c084fc"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="3.2 2.6"/><path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22" stroke="#f5d0fe" stroke-width="1.6" stroke-linecap="round"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" style="color:#38bdf8"><path d="M12 3l7 3v5.4c0 4.6-3 8.1-7 9.6-4-1.5-7-5-7-9.6V6l7-3Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 6.8v10.2" stroke="#e0f2fe" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/></svg>'
};

const END_SVGS = {
  win: '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0V4Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 13v4M8.5 20h7M9.5 17h5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  loss: '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M12 3l7 3v5.4c0 4.6-3 8.1-7 9.6-4-1.5-7-5-7-9.6V6l7-3Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M10.5 8.5l3 3.2-2.2 2.4 2.2 2.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

const MUTE_SVG_ON = '<path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
const MUTE_SVG_OFF = '<path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>';

const TUTORIAL_STEPS = [
  { id: 'fire', title: 'شكّل إشارة «كرة النار»', hint: 'أشر بالسبابة واجمع بقية الأصابع (كلفة 25)' },
  { id: 'lightning', title: 'شكّل إشارة «صاعقة البرق»', hint: 'ارفع السبابة والوسطى معاً (كلفة 25)' },
  { id: 'ice', title: 'شكّل إشارة «رمح الجليد»', hint: 'ارفع السبابة والخنصر فقط (كلفة 20)' },
  { id: 'arcane', title: 'شكّل إشارة «موجة الطاقة»', hint: 'أغلق قبضة يدك بالكامل (كلفة 45)' },
  { id: 'shield', title: 'شكّل إشارة «الدرع السحري»', hint: 'افتح كفك بالكامل لصد الضربات' }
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

export function createHud(root) {
  const $ = (id) => root.querySelector('#' + id);

  const startOverlay = $('startOverlay');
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

  const enemyLabel = $('enemyLabel');
  const enemyHpText = $('enemyHpText');
  const enemyHpBar = $('enemyHpBar');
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
  const endPlayerHp = $('endPlayerHp');
  const endEnemyHp = $('endEnemyHp');
  const newRoundBtn = $('newRoundBtn');

  const handlers = {};
  const last = {};
  let toastTimer = null;
  let tutorialActive = false;
  let tutorialIndex = 0;
  let tutorialAdvancing = false;
  let tutorialTimer = null;
  let inDuelMode = false;
  let gameStarted = false;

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

  function renderTutorialStep() {
    const step = TUTORIAL_STEPS[tutorialIndex];
    if (!step) return;
    setText(tutorialStepLabel, 'tutStepLabel', `الخطوة ${tutorialIndex + 1} من ${TUTORIAL_STEPS.length}`);
    setHtml(tutorialIcon, 'tutIcon', SPELL_SVGS[step.id]);
    setText(tutorialTitle, 'tutTitle', step.title);
    setText(tutorialHint, 'tutHint', step.hint);
    setText(tutorialState, 'tutState', 'بانتظار تنفيذ الإشارة…');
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

  function updateTutorial(gesture) {
    if (!tutorialActive || tutorialAdvancing) return;
    const step = TUTORIAL_STEPS[tutorialIndex];
    if (!step) return;
    if (gesture === step.id) {
      tutorialAdvancing = true;
      tutorialCard.classList.add('matched');
      setText(tutorialState, 'tutState', 'أحسنت! تم التعرّف على الإشارة');
      tutorialTimer = setTimeout(() => {
        tutorialIndex += 1;
        tutorialAdvancing = false;
        if (tutorialIndex >= TUTORIAL_STEPS.length) {
          stopTutorial(true);
          toast('ممتاز! أكملت تدريب الإشارات الخمس', 2400);
        } else {
          renderTutorialStep();
        }
      }, 650);
    }
  }

  function updateEndScreen(playerHp, enemyHp) {
    const showEnd = gameStarted && (playerHp <= 0 || enemyHp <= 0);
    if (!showEnd) {
      setClass(endOverlay, 'endOverlay', 'overlay hidden');
      return;
    }
    const won = enemyHp <= 0 && playerHp > 0;
    setClass(endOverlay, 'endOverlay', 'overlay');
    setClass(endCard, 'endCard', won ? 'card end-card win' : 'card end-card loss');
    setHtml(endIcon, 'endIcon', won ? END_SVGS.win : END_SVGS.loss);
    setText(endTitle, 'endTitle', won ? 'انتصرت!' : 'خسرت الجولة');
    setText(
      endSubtitle,
      'endSubtitle',
      won ? 'تمكّنت من هزيمة الخصم في هذه الجولة.' : 'نفدت صحتك، استعد وحاول مرة أخرى.'
    );
    setText(endPlayerHp, 'endPlayerHp', `${Math.max(0, Math.round(playerHp))}`);
    setText(endEnemyHp, 'endEnemyHp', `${Math.max(0, Math.round(enemyHp))}`);
  }

  function update(view) {
    const p = Math.max(0, Math.round(view.playerHp));
    const e = Math.max(0, Math.round(view.enemyHp));
    const pct = (v) => `${Math.max(0, Math.min(100, (v / MAX_HP) * 100))}%`;

    setText(enemyLabel, 'enemyLabel', 'الخصم');
    setText(enemyHpText, 'enemyHpText', `${e}`);
    setStyle(enemyHpBar, 'enemyHpBar', 'width', pct(view.enemyHp));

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

    const conn = view.connection || { state: 'offline', text: 'غير متصل' };
    setText(connText, 'connText', conn.text || 'غير متصل');
    setClass(
      connPill,
      'connPill',
      'status-chip' + (conn.state && conn.state !== 'offline' ? ' ' + conn.state : '')
    );

    const duelActive = inDuelMode || conn.state === 'connected' || conn.state === 'waiting';
    setClass(incomingBtn, 'incomingBtn', duelActive ? 'action-btn incoming hidden' : 'action-btn incoming');

    const active = view.manualShield ? 'shield' : (view.gesture || 'none');
    setClass(gesturePill, 'gesturePill', 'status-chip' + (active !== 'none' ? ` ${active}` : ''));
    const gestureLabel = active !== 'none' && SPELLS[active]
      ? `الإشارة: ${SPELLS[active].name}`
      : 'الإشارة: —';
    setText(gestureText, 'gestureText', gestureLabel);

    const current = (view.gesture === 'shield' || view.manualShield) ? 'shield' : view.selectedSpell;
    for (const chip of spellChips) {
      const sp = chip.dataset.spell;
      const cost = SPELLS[sp]?.cost ?? 0;
      const insufficient = sp !== 'shield' && manaValue < cost;
      if (sp === 'shield') {
        const lowEnergy = shieldPct < 30;
        setClass(
          chip,
          'chip:' + sp,
          'spell-chip shield-btn' + (sp === current ? ' active' : '') + (lowEnergy ? ' low-energy' : '')
        );
      } else {
        setClass(
          chip,
          'chip:' + sp,
          'spell-chip ' + sp + (sp === current ? ' active' : '') + (insufficient ? ' insufficient' : '')
        );
      }
    }

    setText(fireBtnText, 'fireBtnText', FIRE_LABELS[current] || FIRE_LABELS.fire);
    setText(muteBtnLabel, 'muteBtnLabel', view.muted ? 'الصوت: مكتوم' : 'الصوت: مفعّل');
    setHtml(muteIcon, 'muteIcon', view.muted ? MUTE_SVG_OFF : MUTE_SVG_ON);
    setText(skelBtnLabel, 'skelBtnLabel', view.showSkeleton ? 'الهيكل: ظاهر' : 'الهيكل: مخفي');
    setClass(skelBtn, 'skelBtn', 'menu-btn' + (view.showSkeleton ? ' active' : ''));

    updateTutorial(view.gesture || 'none');
    updateEndScreen(view.playerHp, view.enemyHp);
  }

  // أزرار شاشة البداية
  startCamBtn.addEventListener('click', () => {
    gameStarted = true;
    inDuelMode = false;
    startOverlay.classList.add('hidden');
    trigger('start-camera');
    startTutorialIfNeeded();
  });

  startDemoBtn.addEventListener('click', () => {
    gameStarted = true;
    inDuelMode = false;
    startOverlay.classList.add('hidden');
    trigger('start-demo');
  });

  hostBtn.addEventListener('click', () => {
    gameStarted = true;
    inDuelMode = true;
    startOverlay.classList.add('hidden');
    stopTutorial(false);
    trigger('host');
  });

  joinBtn.addEventListener('click', () => {
    gameStarted = true;
    inDuelMode = true;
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

  resetBtn.addEventListener('click', () => {
    setSettingsOpen(false);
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

  // شاشة الفوز/الخسارة
  newRoundBtn.addEventListener('click', () => {
    setClass(endOverlay, 'endOverlay', 'overlay hidden');
    trigger('reset');
  });

  return { update, toast, flash, shake, on };
}
