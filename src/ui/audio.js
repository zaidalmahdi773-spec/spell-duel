// الصوت المولّد عبر Web Audio. بلا ملفات صوتية.
let audioCtx = null;

// جدول الأصوات: [نوع الموجة، التردد الأول، التردد الثاني، الذروة، المدة بالثواني]
const SOUNDS = {
  // إطلاق كل عنصر
  fire: ['sawtooth', 240, 55, 0.15, 0.3],
  lightning: ['square', 980, 140, 0.11, 0.18],
  ice: ['triangle', 1180, 640, 0.14, 0.26],
  arcane: ['sawtooth', 110, 34, 0.22, 0.45],
  // إصابة كل عنصر (أخفض وأقصر من الإطلاق)
  'hit-fire': ['sawtooth', 150, 40, 0.2, 0.16],
  'hit-lightning': ['square', 720, 90, 0.13, 0.1],
  'hit-ice': ['triangle', 1760, 520, 0.16, 0.2],
  'hit-arcane': ['sawtooth', 180, 28, 0.24, 0.34],
  // تفعيل وإلغاء قصيران
  arm: ['sine', 440, 660, 0.12, 0.09],
  cancel: ['triangle', 330, 150, 0.12, 0.11],
  // أخرى
  shield: ['sine', 520, 880, 0.14, 0.22],
  hit: ['triangle', 150, 38, 0.22, 0.32],
  incoming: ['sine', 320, 160, 0.11, 0.26],
  // الاستكشاف: نبضة التوجيه منخفضة، رنة المكافأة، هدير الدخول، انتقال الوحش، تحذير الهجمة، والغنائم المتصاعدة
  pulse: ['sine', 120, 70, 0.16, 0.24],
  chime: ['sine', 1320, 1560, 0.06, 0.32],
  roar: ['sawtooth', 90, 38, 0.24, 1.1],
  blink: ['triangle', 620, 240, 0.16, 0.3],
  warn: ['square', 240, 180, 0.12, 0.4],
  kill: ['sawtooth', 200, 48, 0.22, 0.5],
  chest: ['sine', 660, 1320, 0.14, 0.35],
  'loot-1': ['sine', 660, 880, 0.12, 0.16],
  'loot-2': ['sine', 880, 1180, 0.12, 0.16],
  'loot-3': ['sine', 1180, 1560, 0.12, 0.16],
  absorb: ['triangle', 900, 500, 0.1, 0.14],
  blast: ['sawtooth', 520, 110, 0.16, 0.3]
};

export function unlockAudio() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) {}
}

// pan من -1 إلى 1 يوجه الصوت يميناً/يساراً عبر StereoPanner إن توفر.
export function playSFX(type, muted = false, pan = 0) {
  if (muted || !audioCtx) return;
  const def = SOUNDS[type];
  if (!def) return;
  const [wave, f0, f1, peak, dur] = def;
  const now = audioCtx.currentTime;
  const gain = audioCtx.createGain();
  let out = gain;
  if (pan && typeof audioCtx.createStereoPanner === 'function') {
    const panner = audioCtx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
    gain.connect(panner);
    panner.connect(audioCtx.destination);
  } else {
    gain.connect(audioCtx.destination);
  }
  const osc = audioCtx.createOscillator();
  osc.connect(out);
  osc.type = wave;
  osc.frequency.setValueAtTime(f0, now);
  osc.frequency.exponentialRampToValueAtTime(f1, now + dur * 0.9);
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.start(now);
  osc.stop(now + dur);
}
