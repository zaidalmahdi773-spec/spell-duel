// يستخرج صور الكائنات المضمّنة (base64) من ملف JS إلى assets/creatures/.
// الاستعمال: node tools/extract-sprites.mjs <ملف.js> [مفتاح ...]   مثال: ... new.js fire shadow whirl
// بلا مفاتيح: كل ما في الملف. لا ينفّذ الملف، يقرأ نصه فقط.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const NAMES = { fire: 'ember', ember: 'ember', frost: 'frost', forest: 'forest',
  shadow: 'marid', marid: 'marid', whirl: 'whirl', wind: 'whirl', storm: 'whirl' };
const [file, ...only] = process.argv.slice(2);
if (!file) { console.error('حدد ملف JS'); process.exit(1); }
const text = readFileSync(file, 'utf8');
const re = /\b(\w+)\s*:\s*\{[^{}]*?data:image\/webp;base64,([A-Za-z0-9+/=]+)/g;
mkdirSync('assets/creatures', { recursive: true });
let count = 0;
for (const [, key, data] of text.matchAll(re)) {
  if (only.length && !only.includes(key)) continue;
  const name = NAMES[key];
  if (!name) { console.warn(`مفتاح غير معروف: ${key} (لم يُستخرج)`); continue; }
  const out = `assets/creatures/${name}.webp`;
  writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(`${key} -> ${out}`);
  count++;
}
if (!count) { console.error('لم أجد أي صورة بالصيغة المتوقعة'); process.exit(1); }
