// رادار الاستكشاف: دائرة أعلاها اتجاه نظرك، أيقونة لكل نوع، وعدّاد الأختام X/3. مخفي افتراضياً.
import { angleDelta } from '../core/orientation.js';
import { SEALS_NEEDED } from '../game/world.js';

const COLORS = {
  monster: '#f87171', chest: '#fbbf24', puzzle: '#c084fc', item: '#67e8f9', portal: '#4ade80'
};

export function createRadar(root) {
  const doc = root.ownerDocument || document;
  const box = doc.createElement('div');
  box.className = 'explore-radar hidden';
  box.setAttribute('dir', 'rtl');
  box.innerHTML = `<canvas class="radar-circle" width="200" height="200" aria-hidden="true"></canvas>
    <div class="radar-seals" aria-label="الأختام">الأختام <b>0/3</b></div>`;
  root.appendChild(box);
  const circle = box.querySelector('.radar-circle');
  const sealsEl = box.querySelector('.radar-seals b');
  const g = circle.getContext('2d');
  let visible = false;
  let lastSeals = -1;

  function setVisible(on) {
    if (visible === on) return;
    visible = on;
    box.classList.toggle('hidden', !on);
  }

  // show: يظهر الرادار فقط عند طول التوقف (يحسبه الاستكشاف)، ولا يظهر بعد النهاية.
  function update({ entities, yaw, seals = 0, over = false, show = false }) {
    setVisible(Boolean(show) && !!entities && !over);
    if (!visible || !entities) return;
    if (lastSeals !== seals) {
      lastSeals = seals;
      sealsEl.textContent = `${Math.min(seals, SEALS_NEEDED)}/${SEALS_NEEDED}`;
    }
    const size = circle.width, c = size / 2, R = c - 12;
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2);
    g.fillStyle = 'rgba(6, 10, 22, 0.72)'; g.fill();
    g.strokeStyle = 'rgba(148, 197, 255, 0.55)'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(148, 197, 255, 0.22)'; g.lineWidth = 2;
    g.beginPath(); g.arc(c, c, R * 0.55, 0, Math.PI * 2); g.stroke();
    // سهم أعلى الرادار = اتجاه النظر
    g.fillStyle = '#93c5fd';
    g.beginPath(); g.moveTo(c, 14); g.lineTo(c - 9, 34); g.lineTo(c + 9, 34); g.closePath(); g.fill();

    for (const e of entities) {
      if (e.state === 'cleared') continue;
      const rel = angleDelta(yaw, e.yaw) * Math.PI / 180;
      const rr = Math.min(1, Math.abs(rel) / Math.PI) * R * 0.9;
      const x = c + Math.sin(rel) * rr, y = c - Math.cos(rel) * rr;
      const color = e.kind === 'portal' && e.data && e.data.locked ? '#64748b' : (COLORS[e.kind] || '#fff');
      g.fillStyle = color;
      if (e.kind === 'portal') {
        g.lineWidth = 4; g.strokeStyle = color;
        g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.stroke();
      } else if (e.kind === 'chest') {
        g.fillRect(x - 9, y - 8, 18, 16);
      } else if (e.kind === 'puzzle') {
        g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 11, y); g.lineTo(x, y + 11); g.lineTo(x - 11, y); g.closePath(); g.fill();
      } else if (e.kind === 'item') {
        g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
      } else {
        g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 11, y + 9); g.lineTo(x - 11, y + 9); g.closePath(); g.fill();
      }
    }
    g.restore();
  }

  return { update, setVisible, element: box };
}
