// تعريفات التعاويذ. بيانات فقط، بلا DOM وبلا منطق.
export const SPELLS = {
  fire: {
    id: 'fire',
    name: 'كرة النار',
    icon: '🔥',
    damage: 25,
    cost: 25,
    travelMs: 1100,
    colorA: '#ffd166',
    colorB: '#ff6a1a',
    btnText: '🔥 إطلاق نار'
  },
  lightning: {
    id: 'lightning',
    name: 'صاعقة البرق',
    icon: '⚡',
    damage: 20,
    cost: 25,
    travelMs: 600,
    colorA: '#fef08a',
    colorB: '#38bdf8',
    btnText: '⚡ إطلاق برق'
  },
  ice: {
    id: 'ice',
    name: 'رمح الجليد',
    icon: '❄️',
    damage: 15,
    cost: 20,
    travelMs: 950,
    colorA: '#ecfeff',
    colorB: '#22d3ee',
    btnText: '❄️ إطلاق جليد'
  },
  arcane: {
    id: 'arcane',
    name: 'موجة الطاقة',
    icon: '🟣',
    damage: 35,
    cost: 45,
    travelMs: 1600,
    colorA: '#f5d0fe',
    colorB: '#9333ea',
    btnText: '🟣 إطلاق طاقة'
  },
  shield: {
    id: 'shield',
    name: 'الدرع السحري',
    icon: '🛡️',
    damage: 0,
    cost: 0,
    travelMs: 0,
    colorA: '#bae6fd',
    colorB: '#0ea5e9',
    btnText: '🛡️ درع نشط'
  }
};
