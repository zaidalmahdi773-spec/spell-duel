// الصناديق والألغاز: لا تستهلك طاقة ولا تعاقب على الفشل. دوال نقية بلا DOM، العشوائية تُمرَّر.
export const ELEMENTS = ['fire', 'ice', 'lightning'];
export const PUZZLE_KINDS = ['chest', 'runes', 'braziers'];
export const PUZZLE_REWARD = { essence: 1, relic: true };
export const PUZZLE_HINTS = {
  chest: 'أطلق على الصندوق التعويذة بلون قفله',
  runes: 'أطلق التعويذات بترتيب الأحجار المضيئة',
  braziers: 'أشعل المواقد بترتيب النقاط، بعنصر لون كل حلقة'
};

// سطر تعليمات واحد لكل أحجية أو صندوق يظهر عند الاشتباك.
export function puzzleHint(kind) {
  return PUZZLE_HINTS[kind] || '';
}

const pick = (random, list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

// ينشئ لغزاً من نوع محدد بحالة كاملة قابلة للرسم والاختبار.
export function createPuzzle(kind, { random = Math.random } = {}) {
  if (kind === 'chest') {
    const element = pick(random, ELEMENTS);
    return {
      kind, solved: false, element, open: false, reward: PUZZLE_REWARD,
      // الصندوق يُفتح بإصابته بالعنصر الظاهر عليه.
      cast(spell) {
        if (this.solved) return [];
        if (spell !== this.element) return [{ type: 'puzzle-cast', kind, accepted: false }];
        this.open = true; this.solved = true;
        return [{ type: 'puzzle-cast', kind, accepted: true }, { type: 'puzzle-solved', kind, ...PUZZLE_REWARD }];
      }
    };
  }
  if (kind === 'runes') {
    const sequence = [pick(random, ELEMENTS), pick(random, ELEMENTS), pick(random, ELEMENTS)];
    return {
      kind, solved: false, sequence, index: 0, reward: PUZZLE_REWARD,
      // 3 أحجار تضيء بالترتيب؛ الخطأ يعيد التسلسل من البداية بلا عقوبة.
      cast(spell) {
        if (this.solved) return [];
        if (spell === this.sequence[this.index]) {
          this.index += 1;
          const events = [{ type: 'puzzle-cast', kind, accepted: true, index: this.index }];
          if (this.index >= this.sequence.length) {
            this.solved = true;
            events.push({ type: 'puzzle-solved', kind, ...PUZZLE_REWARD });
          }
          return events;
        }
        const hadProgress = this.index > 0;
        this.index = 0;
        return [{ type: 'puzzle-cast', kind, accepted: false, reset: hadProgress }];
      }
    };
  }
  if (kind === 'braziers') {
    const elements = [pick(random, ELEMENTS), pick(random, ELEMENTS), pick(random, ELEMENTS)];
    // ترتيب الإشعال يدل عليه عدد النقاط تحت كل مشعل (1 ثم 2 ثم 3).
    const braziers = [0, 1, 2]
      .map((i) => ({ index: i, dots: i + 1, element: elements[i], lit: false }))
      .sort(() => random() - 0.5)
      .map((b, pos) => ({ ...b, pos }));
    return {
      kind, solved: false, braziers, reward: PUZZLE_REWARD,
      // يُشعل المشعل التالي في ترتيب النقاط بعنصره فقط.
      cast(spell, brazierIndex) {
        if (this.solved) return [];
        const target = this.braziers.find((b) => b.index === brazierIndex);
        const next = this.braziers.find((b) => !b.lit && b.dots === Math.min(...this.braziers.filter((x) => !x.lit).map((x) => x.dots)));
        if (!target || target.lit || !next || target.index !== next.index || spell !== target.element) {
          return [{ type: 'puzzle-cast', kind, accepted: false }];
        }
        target.lit = true;
        const events = [{ type: 'puzzle-cast', kind, accepted: true, index: brazierIndex }];
        if (this.braziers.every((b) => b.lit)) {
          this.solved = true;
          events.push({ type: 'puzzle-solved', kind, ...PUZZLE_REWARD });
        }
        return events;
      }
    };
  }
  throw new Error(`نوع لغز غير معروف: ${kind}`);
}
