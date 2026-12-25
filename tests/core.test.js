import test from 'node:test';
import assert from 'node:assert/strict';
import { createCoverMapper } from '../src/core/coords.js';
import { readHand, createStabilizer } from '../src/core/gestures.js';
import { parseMessage, makeCast, makeHello, makeRematch } from '../src/net/protocol.js';

// يد صناعية: up = [سبابة, وسطى, بنصر, خنصر]
function hand(up) {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  pts[9] = { x: 0, y: -100 };
  [5, 9, 13, 17].forEach((mcp, f) => {
    const x = (f - 1) * 20;
    const ys = up[f] ? [-100, -140, -170, -200] : [-100, -130, -110, -80];
    ys.forEach((y, j) => { pts[mcp + j] = { x, y }; });
  });
  pts[4] = { x: -110, y: -90 };
  return pts;
}

test('أسماء وضعيات اليد الست', () => {
  const cases = [[[1,1,1,1], 'palm'], [[0,0,0,0], 'fist'], [[1,0,0,0], 'point'],
                 [[1,1,0,0], 'victory'], [[1,1,1,0], 'three'], [[1,0,0,1], 'horns']];
  for (const [up, name] of cases) assert.equal(readHand(hand(up)).gesture, name);
});

test('cover: مركز الفيديو يبقى في مركز الشاشة والقص محسوب', () => {
  const opts = { videoWidth: 1280, videoHeight: 720, viewWidth: 390, viewHeight: 844 };
  const map = createCoverMapper({ ...opts, mirrored: false });
  assert.deepEqual(map({ x: 0.5, y: 0.5 }), { x: 195, y: 422 });
  assert.ok(map({ x: 0, y: 0 }).x < 0);
  const mirror = createCoverMapper({ ...opts, mirrored: true });
  assert.equal(mirror({ x: 0.25, y: 0 }).x, 390 - map({ x: 0.25, y: 0 }).x);
});

test('المثبّت يتجاهل الومضة القصيرة', () => {
  const s = createStabilizer(140);
  s.update('fire', 0);
  assert.equal(s.update('fire', 150), 'fire');
  assert.equal(s.update('arcane', 180), 'fire');
  assert.equal(s.update('fire', 210), 'fire');
});

test('رسائل الشبكة المعطوبة تُرفض', () => {
  assert.ok(parseMessage(makeCast(1, 'fire')));
  assert.equal(parseMessage({ v: 1, type: 'cast', id: 1, spell: 'nuke' }), null);
  assert.equal(parseMessage({ v: 1, type: 'impact', castId: 1, result: 'hit', damage: 999, hp: 5 }), null);
  assert.equal(parseMessage(null), null);
});

test('رسالتا hello و rematch وصلاحيتهما', () => {
  assert.deepEqual(parseMessage(makeHello()), makeHello());
  assert.deepEqual(parseMessage(makeRematch()), makeRematch());
  assert.equal(parseMessage({ v: 2, type: 'hello' }), null);
  assert.deepEqual(parseMessage({ v: 1, type: 'rematch', v2: 1 }), makeRematch());
  assert.equal(parseMessage({ v: 1, type: 'unknown' }), null);
  assert.equal(parseMessage('hello'), null);
});
