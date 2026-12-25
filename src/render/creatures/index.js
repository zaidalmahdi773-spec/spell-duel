// ربط دوال رسم الكائنات حسب type وتمرير element إلى drawMarid.
import { drawEmber } from './ember.js';
import { drawFrost } from './frost.js';
import { drawWhirl } from './whirl.js';
import { drawMarid } from './marid.js';

const CREATURE_DRAWERS = {
  ember: drawEmber,
  frost: drawFrost,
  whirl: drawWhirl,
  marid: drawMarid
};

export function drawCreature(ctx, opts = {}) {
  const fn = CREATURE_DRAWERS[opts.type];
  if (!fn) return;
  if (opts.type === 'marid') {
    fn(ctx, { ...opts, element: opts.element });
  } else {
    fn(ctx, opts);
  }
}
