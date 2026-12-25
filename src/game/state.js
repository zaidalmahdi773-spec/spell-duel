// حالة اللعبة. لا تلمس DOM إطلاقاً. قواعد الصحة والطاقة في rules.js.
export function createState() {
  return {
    gesture: 'none',       // stable recognized hand gesture
    selectedSpell: 'fire', // active offensive/defensive spell
    manualShield: false,
    handDetected: false,
    aimPoint: { x: 0, y: 0 },    // بكسلات الشاشة
    palmCenter: { x: 0, y: 0 },  // بكسلات الشاشة
    chargeLevel: 0,
    target: {
      x: 0.5,
      y: 0.34,
      baseY: 0.34,
      phase: 0,
      hitTimer: 0
    },
    projectiles: [],
    incoming: []
  };
}
