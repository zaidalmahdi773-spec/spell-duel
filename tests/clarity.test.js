import test from 'node:test';
import assert from 'node:assert/strict';
import { puzzleHint, createPuzzle } from '../src/game/puzzles.js';
import { FIRST_RUN_MESSAGES } from '../src/game/sense.js';
import { createExplore } from '../src/game/explore.js';

const seeded = (seed = 1) => {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
};
const W = 390, H = 844;
function fakeStorage() {
  const map = new Map();
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
}

test('الوضوح: سطر تعليمات واحد لكل أحجية وصندوق', () => {
  assert.equal(puzzleHint('chest'), 'أطلق على الصندوق التعويذة بلون قفله');
  assert.equal(puzzleHint('runes'), 'أطلق التعويذات بترتيب الأحجار المضيئة');
  assert.equal(puzzleHint('braziers'), 'أشعل المواقد بترتيب النقاط، بعنصر لون كل حلقة');
  for (const kind of ['chest', 'runes', 'braziers']) {
    assert.ok(puzzleHint(kind).length > 5);
    assert.ok(createPuzzle(kind, { random: seeded(1) }));
  }
});

test('الوضوح: اشتباك الأحجية أو الصندوق يعرض سطر التعليمات', () => {
  let clock = 1000;
  const ex = createExplore({ seed: 1, random: seeded(7), now: () => clock });
  ex.start();
  const puzzle = ex.getEntities().find((e) => e.kind === 'puzzle');
  ex.setHeading(puzzle.yaw, puzzle.pitch);
  let cues = [];
  for (let i = 0; i < 40 && ex.getPhase() === 'scanning'; i++) {
    clock += 100;
    cues.push(...ex.update(clock, { width: W, height: H }));
  }
  assert.equal(ex.getPhase(), 'engaged');
  const hint = cues.find((c) => c.type === 'toast' && c.ms === 4000);
  assert.ok(hint, 'ظهر سطر التعليمات عند الاشتباك');
  assert.equal(hint.text, puzzleHint(ex.getPuzzle().kind));
});

test('الوضوح: أول رحلة ثلاث رسائل فقط ثم لا تتكرر', () => {
  // نبحث عن بذرة أول ختم فيها وحش كي تمر الرسائل الثلاث بالترتيب.
  let seed = null;
  for (let s = 1; s < 40 && seed === null; s++) {
    const w = createExplore({ seed: s, random: seeded(s), now: () => 0 }).getEntities();
    if (w.find((e) => e.data.seal === 0).kind === 'monster') seed = s;
  }
  assert.ok(seed !== null, 'وُجدت بذرة أول ختم فيها وحش');
  const storage = fakeStorage();
  let clock = 1000;
  const ex = createExplore({ seed, storage, random: seeded(13), now: () => clock });
  ex.start();
  const seen = [];
  const collect = (cues) => {
    for (const c of cues) if (c.type === 'tutorial') seen.push(c.text);
  };
  collect(ex.update(clock, { width: W, height: H }));
  const seal = ex.getEntities().find((e) => e.data.seal === 0);
  ex.setHeading(seal.yaw, seal.pitch);
  for (let i = 0; i < 40 && ex.getPhase() === 'scanning'; i++) {
    clock += 100;
    collect(ex.update(clock, { width: W, height: H }));
  }
  assert.ok(ex.getPhase() === 'engaged' || ex.getPhase() === 'boss');
  // ننتظر أول تحضير لهجمة كي تظهر الرسالة الثالثة.
  for (let i = 0; i < 200 && seen.length < 3 && !ex.isOver(); i++) {
    clock += 100;
    collect(ex.update(clock, { width: W, height: H }));
  }
  assert.deepEqual(seen, FIRST_RUN_MESSAGES);
  assert.equal(storage.getItem('spell-duel-explore-tutorial-v1'), '1', 'حُفظت علامة إتمام الرسائل');

  // رحلة ثانية: لا رسائل.
  let clock2 = 5000;
  const ex2 = createExplore({ seed, storage, random: seeded(13), now: () => clock2 });
  ex2.start();
  const cues = ex2.update(clock2, { width: W, height: H });
  assert.equal(cues.filter((c) => c.type === 'tutorial').length, 0);
});
