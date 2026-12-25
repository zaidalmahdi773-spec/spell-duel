// الرحلة: قالب مبني من بذرة. نفس البذرة = نفس الغرف. دوال نقية بلا DOM.
import { createPuzzle } from './puzzles.js';
import { MAX_HP } from './rules.js';

export const ROOM_HEAL = 25;
export const ROOM_KINDS = ['combat', 'combat', 'puzzle', 'combat2', 'puzzle', 'combat', 'boss'];
export const COMBAT_TYPES = ['ember', 'frost', 'whirl'];
export const PUZZLE_TYPES = ['chest', 'runes', 'braziers'];

// مولّد عشوائية ببذرة ثابتة (LCG) — يعطي نفس السلسلة لكل بذرة.
export function createRng(seed) {
  let s = (Number(seed) >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const oneOf = (rng, list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
const pair = (rng, list) => {
  const a = oneOf(rng, list);
  const rest = list.filter((x) => x !== a);
  return [a, oneOf(rng, rest)];
};

// قالب الرحلة: قتال، قتال، صندوق أو لغز، قتال بكائنين، لغز، قتال، الزعيم.
export function buildRooms(rng) {
  let puzzleA = oneOf(rng, PUZZLE_TYPES);
  let puzzleB = oneOf(rng, PUZZLE_TYPES);
  if (puzzleB === puzzleA) puzzleB = PUZZLE_TYPES[(PUZZLE_TYPES.indexOf(puzzleA) + 1) % PUZZLE_TYPES.length];
  return [
    { kind: 'combat', enemies: [oneOf(rng, COMBAT_TYPES)] },
    { kind: 'combat', enemies: [oneOf(rng, COMBAT_TYPES)] },
    { kind: 'puzzle', puzzle: puzzleA },
    { kind: 'combat', enemies: pair(rng, COMBAT_TYPES), two: true },
    { kind: 'puzzle', puzzle: puzzleB },
    { kind: 'combat', enemies: [oneOf(rng, COMBAT_TYPES)] },
    { kind: 'boss', enemies: ['marid'] }
  ];
}

// رحلة كاملة من بذرة: الغرف + التنقل بينها مع استعادة 25 صحة بين كل غرفتين.
export function createExpedition(seed = 1) {
  const rng = createRng(seed);
  const rooms = buildRooms(rng);
  let index = -1;

  function current() {
    return index >= 0 && index < rooms.length ? rooms[index] : null;
  }

  // يبدأ الغرفة الأولى (أو التالية) ويعيد { room, index, healed }؛ healed = 25 بين الغرف.
  function next(player = null) {
    if (index + 1 >= rooms.length) return null;
    index += 1;
    let healed = 0;
    if (index > 0 && player) {
      const maxHp = MAX_HP + (player.maxHpBonus || player._maxHpBonus || 0);
      const before = player.hp;
      player.hp = Math.min(maxHp, player.hp + ROOM_HEAL);
      healed = player.hp - before;
    }
    return { room: rooms[index], index, healed };
  }

  return {
    seed,
    rooms,
    total: rooms.length,
    start: (player) => next(player),
    next,
    current,
    index: () => index,
    isComplete: () => index >= rooms.length - 1,
    createPuzzle: (room) => createPuzzle(room.puzzle, { random: rng }),
    rng
  };
}
