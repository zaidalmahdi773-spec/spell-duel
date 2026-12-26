import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_KEY, defaultSave, loadSave, writeSave, recordKill, recordRun
} from '../src/game/save.js';

function fakeStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); }
  };
}

test('الحفظ الافتراضي وقراءة تخزين فارغ أو تالف', () => {
  assert.deepEqual(defaultSave(), { essence: 0, seals: 0, bestTimeMs: null, kills: { ember: 0, frost: 0, whirl: 0, marid: 0 } });
  const storage = fakeStorage();
  assert.deepEqual(loadSave(storage), defaultSave());
  storage.setItem(SAVE_KEY, '{not json');
  assert.deepEqual(loadSave(storage), defaultSave());
  storage.setItem(SAVE_KEY, JSON.stringify({ essence: 'x', kills: { ember: 2, dragon: 9 } }));
  const loaded = loadSave(storage);
  assert.equal(loaded.essence, 0);
  assert.equal(loaded.kills.ember, 2);
  assert.equal(loaded.kills.frost, 0);
  assert.equal('dragon' in loaded.kills, false);
  // بلا localStorage (Node) لا يرمي
  assert.deepEqual(loadSave(null), defaultSave());
  assert.equal(writeSave(defaultSave(), null), false);
});

test('الكتابة والقراءة يعيدان البنية نفسها', () => {
  const storage = fakeStorage();
  const save = { essence: 12, seals: 2, bestTimeMs: 95000, kills: { ember: 3, frost: 1, whirl: 0, marid: 1 } };
  assert.equal(writeSave(save, storage), true);
  assert.deepEqual(loadSave(storage), save);
  assert.ok(storage.map.has(SAVE_KEY));
});

test('التخزين الذي يرمي أخطاء لا يكسر اللعبة', () => {
  const broken = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('quota'); }
  };
  assert.deepEqual(loadSave(broken), defaultSave());
  assert.equal(writeSave({ essence: 5 }, broken), false);
});

test('تسجيل القتلات ومجموع الجوهر وأفضل زمن', () => {
  let save = defaultSave();
  save = recordKill(save, 'ember');
  save = recordKill(save, 'ember');
  save = recordKill(save, 'marid');
  save = recordKill(save, 'unknown');
  assert.deepEqual(save.kills, { ember: 2, frost: 0, whirl: 0, marid: 1 });

  // خسارة: الجوهر والقتلات تُحفظ، وأفضل زمن لا يتغير
  save = recordRun(save, { essence: 4, kills: { frost: 2 }, timeMs: 30000, won: false });
  assert.equal(save.essence, 4);
  assert.equal(save.kills.frost, 2);
  assert.equal(save.bestTimeMs, null);

  // أول فوز يسجل الزمن
  save = recordRun(save, { essence: 5, kills: { ember: 1, whirl: 3, marid: 1 }, timeMs: 120000, won: true });
  assert.equal(save.essence, 9);
  assert.equal(save.bestTimeMs, 120000);
  assert.deepEqual(save.kills, { ember: 3, frost: 2, whirl: 3, marid: 2 });

  // فوز أبطأ لا يستبدل أفضل زمن، وفوز أسرع يستبدله
  save = recordRun(save, { essence: 1, timeMs: 150000, won: true });
  assert.equal(save.bestTimeMs, 120000);
  save = recordRun(save, { essence: 1, timeMs: 80000, won: true });
  assert.equal(save.bestTimeMs, 80000);
  assert.equal(save.essence, 11);
});
