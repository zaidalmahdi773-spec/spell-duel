import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createExpedition, createRng, buildRooms, ROOM_HEAL, COMBAT_TYPES, PUZZLE_TYPES
} from '../src/game/expedition.js';
import { createDuelist, MAX_HP } from '../src/game/rules.js';

test('قالب الرحلة: قتال، قتال، لغز، قتال بكائنين، لغز، قتال، الزعيم', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const exp = createExpedition(seed);
    assert.equal(exp.rooms.length, 7);
    assert.deepEqual(exp.rooms.map((r) => r.kind), ['combat', 'combat', 'puzzle', 'combat', 'puzzle', 'combat', 'boss']);
    assert.equal(exp.rooms[3].enemies.length, 2);
    assert.equal(exp.rooms[3].two, true);
    assert.deepEqual(exp.rooms[6].enemies, ['marid']);
    for (const r of exp.rooms) {
      if (r.enemies) {
        assert.ok(r.enemies.length >= 1 && r.enemies.length <= 2, 'more than two enemies in a room');
        assert.ok(r.enemies.every((e) => COMBAT_TYPES.includes(e) || e === 'marid'));
      } else {
        assert.ok(PUZZLE_TYPES.includes(r.puzzle));
      }
    }
    assert.notEqual(exp.rooms[2].puzzle, exp.rooms[4].puzzle);
  }
});

test('نفس البذرة = نفس الرحلة، والبذور المختلفة تعطي غرفاً مختلفة', () => {
  for (const seed of [1, 77, 12345]) {
    const a = createExpedition(seed), b = createExpedition(seed);
    assert.deepEqual(a.rooms, b.rooms);
    assert.deepEqual(
      a.rooms.map((r) => r.enemies || r.puzzle),
      b.rooms.map((r) => r.enemies || r.puzzle)
    );
  }
  // مولّد البذرة ثابت
  const r1 = createRng(9), r2 = createRng(9);
  for (let i = 0; i < 5; i++) assert.equal(r1(), r2());
  const signatures = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    signatures.add(JSON.stringify(createExpedition(seed).rooms));
  }
  assert.ok(signatures.size > 10, 'seeds produce too few room layouts');
});

test('التنقل بين الغرف يستعيد 25 صحة بين كل غرفتين', () => {
  const exp = createExpedition(5);
  const player = createDuelist();
  player.hp = 40;
  const first = exp.start(player);
  assert.equal(first.index, 0);
  assert.equal(first.healed, 0);
  assert.equal(player.hp, 40);
  player.hp = 40;
  const second = exp.next(player);
  assert.equal(second.index, 1);
  assert.equal(second.healed, ROOM_HEAL);
  assert.equal(player.hp, 65);
  // لا يتجاوز الحد الأقصى
  player.hp = MAX_HP - 5;
  exp.next(player);
  assert.equal(player.hp, MAX_HP);
  // حتى النهاية ثم null
  let last = second;
  while (last) last = exp.next(player);
  assert.equal(exp.isComplete(), true);
  assert.equal(exp.current().kind, 'boss');
  assert.equal(exp.next(player), null);
});

test('ألغاز الرحلة تُنشأ من مولّد البذرة نفسه', () => {
  const exp = createExpedition(11);
  const room = exp.rooms[2];
  const p1 = exp.createPuzzle(room);
  const exp2 = createExpedition(11);
  const p2 = exp2.createPuzzle(exp2.rooms[2]);
  assert.equal(p1.kind, room.puzzle);
  assert.deepEqual(
    { ...p1, cast: undefined },
    { ...p2, cast: undefined }
  );
  assert.equal(buildRooms(createRng(3)).length, 7);
});
