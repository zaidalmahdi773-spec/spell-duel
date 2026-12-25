# قواعد المشروع (اقرأها كاملة قبل أي مهمة)

لعبة مبارزة تعويذات بالواقع المختلط على متصفح الهاتف. الكاميرا الخلفية ترى الخصم، ويد اللاعب أمامها تلقي التعويذة، والهاتفان يتبادلان رسائل صغيرة فقط.

المرجع السلوكي الأولي: `legacy/2.html` (لا يُعدَّل أبداً).

## التقنية
- HTML وCSS وES Modules فقط. بلا إطار عمل، بلا خطوة بناء، بلا TypeScript.
- لا حزم npm في كود اللعبة. المكتبات الخارجية من CDN برقم إصدار ثابت.
- الاختبارات: `npm test` (أي `node --test`) بلا تبعيات.
- النشر: GitHub Pages من جذر الفرع `main`، لذا كل المسارات نسبية (`./src/...`).
- واجهة المستخدم والتعليقات بالعربية، وأسماء الملفات والمتغيرات بالإنجليزية.

## ملكية الملفات (لا تعدّل ملفاً ليس ضمن ملكيتك أو ضمن مهمتك)
| المسار | المالك |
|---|---|
| `src/core/` `src/game/` `src/net/` `src/input/` `src/main.js` `tests/` | DeepSeek |
| `src/render/` `src/ui/` `styles.css` `index.html` | Gemini |

استثناء: المهمتان T1 وT2 (DeepSeek) تنشئان النسخة الأولى من الملفات كلها.

### ملفات Gemini
- الملفات الجديدة التي تملكها Gemini (في `src/render/` و`src/ui/`) تُنشأ في Google AI Studio، وDeepSeek يربطها بالمشروع (الاستيراد والمسارات والعقود).
- تعديل أي ملف قائم من ملفات Gemini يتم في Antigravity.

## العقود بين الطرفين (لا تُغيَّر دون موافقة المهندس)
معرّفات التعاويذ: `fire` `lightning` `ice` `arcane`، وإشارة الدرع `shield`.
(النموذج الأولي يسمي التعاويذ gun / victory / horns / fist.)

وضعيات اليد من `readHand` في `src/core/gestures.js` (أسماء وضعيات لا أسماء تعاويذ):
`palm` (كف مفتوحة) `fist` (قبضة) `point` (سبابة ممدودة) `victory` (سبابة ووسطى) `three` (ثلاثة أصابع) `horns` (سبابة وخنصر) و`none`.
في `frame.hand.gesture` تمرّر القدرة المسلّحة (`abilityController.spell || 'none'`)، أما `view.gesture` فيحمل اسم الوضعية.

```js
// src/render/renderer.js
createRenderer(canvas) => {
  resize(width, height, dpr),
  draw(frame, dt),      // يرسم فقط، لا يغيّر حالة اللعبة
  emit(event)           // يبدأ مؤثراً لمرة واحدة
}
frame = {
  time,                                  // ثوانٍ
  hand: null | { points: [{x,y}×21], gesture, charge },   // charge من 0 إلى 1
  shield: null | { x, y, radius, energy },                // energy من 0 إلى 1
  projectiles: [{ id, spell, direction: 'out'|'in', progress }],  // progress من 0 إلى 1
  armed: null | 'fire' | 'lightning' | 'ice' | 'arcane' | 'shield',  // القدرة المسلّحة
  showSkeleton
}
event = { type: 'cast', spell, x, y }
      | { type: 'impact', spell, result: 'hit'|'blocked'|'perfect', damage, direction: 'out'|'in' }
      | { type: 'gameover', won }

// src/ui/hud.js
createHud(root) => {
  update(view),   // لا تكتب في DOM إلا عند تغير القيمة
  toast(text),
  on(action, handler)   // 'start-camera' 'start-demo' 'flip' 'mute' 'skeleton' 'reset' 'select-spell' 'fire' 'shield-toggle' 'host' 'join'
}
view = { playerHp, enemyHp, mana, shieldEnergy, selectedSpell, armed, gesture, status: {text, kind}, connection, muted, showSkeleton }
// armed: اسم القدرة المسلّحة ('fire'|'lightning'|'ice'|'arcane'|'shield') أو null
```
كل الإحداثيات بكسلات CSS على الشاشة.

## قواعد العمل
1. مهمة واحدة = فرع واحد = Pull Request واحد.
2. ممنوع: `TODO`، دوال فارغة، عبارات مثل "باقي الكود كما هو"، أو حذف ميزة لم تطلب المهمة حذفها.
3. لا تعد تنسيق ملفات لم تلمسها.
4. إن كان في المهمة تعارض أو نقص، اسأل قبل أن تخمّن.
5. إن لم يكن لديك وصول للمستودع، اطلب لصق الملفات، وأعد كل ملف معدَّل **كاملاً**.

## تقرير التسليم (إلزامي في آخر كل مهمة)
- قائمة الملفات المنشأة والمعدلة.
- مخرجات `npm test` كما هي.
- كل بند من "معايير القبول": تحقق / لم يتحقق / لم أستطع فحصه (مع السبب). لا تدّعِ فحصاً لم تجره.
