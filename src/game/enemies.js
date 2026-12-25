// بيانات كائنات المطاردة. الأزمنة بالمللي ثانية، والمسافات نسبية لعرض الشاشة وارتفاعها.
export const ENEMIES = {
  ember: {
    type: 'ember', name: 'قَبَس', hp: 40,
    attack: 'fire', intervalMs: 3500, windupMs: 900,
    weak: 'ice', resist: 'fire', sizeRatio: 0.078
  },
  frost: {
    type: 'frost', name: 'صَقيع', hp: 60,
    attack: 'ice', intervalMs: 4500, windupMs: 1100,
    weak: 'lightning', resist: 'ice', sizeRatio: 0.082
  },
  whirl: {
    type: 'whirl', name: 'زَوبَعة', hp: 50,
    attack: 'lightning', intervalMs: 4000, windupMs: 700,
    weak: 'fire', resist: 'lightning', sizeRatio: 0.082
  },
  marid: {
    type: 'marid', name: 'المارد', hp: 220, boss: true,
    attack: 'fire', intervalMs: 3200, windupMs: 1000,
    weak: null, resist: null, sizeRatio: 0.125
  }
};

export const WAVES = [
  ['ember'],
  ['ember', 'frost'],
  ['whirl', 'frost'],
  ['marid']
];

// الزعيم: يتبدل عنصره كل 8 ثوانٍ ويأخذ ضعف ومقاومة الكائن صاحب العنصر.
export const BOSS = {
  elementMs: 8000,
  cycle: ['fire', 'ice', 'lightning'],
  owner: { fire: 'ember', ice: 'frost', lightning: 'whirl' },
  enragedAt: 0.5,
  enragedIntervalMs: 2400,
  arcaneEvery: 3,
  arcaneWindupMs: 1800,
  stunMs: 2000,
  stunDamageFactor: 2
};

export const SPAWN_MS = 800;
export const HURT_MS = 300;
export const DYING_MS = 600;
export const WAVE_GAP_MS = 2000;
export const WAVE_HEAL = 25;
export const WEAK_FACTOR = 1.5;
export const RESIST_FACTOR = 0.5;

// حدود حركة الكائن (نسب من الشاشة) وأدنى فصل بين كائنين.
export const X_MIN = 0.15;
export const X_MAX = 0.85;
export const Y_MIN = 0.22;
export const Y_MAX = 0.45;
export const MIN_GAP = 0.16;
