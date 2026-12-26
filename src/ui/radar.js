// رادار الاستكشاف: دائرة أعلاها اتجاه نظرك، أيقونة لكل نوع، أسهم على حافة الشاشة لما هو خارجها، وعدّاد الأختام X/3.
import { angleDelta } from '../core/orientation.js';
import { SEALS_NEEDED } from '../game/world.js';

const COLORS = {
  monster: '#f87171', chest: '#fbbf24', puzzle: '#c084fc', item: '#67e8f9', portal: '#4ade80'
};
const HALF_FOV = 31;   // نصف مجال الرؤية الأفقي التقريبي للشاشة العمودية

// زاوية سهم الحافة لفرق زاوي deg (موجب = يمين). الاتجاه الصحيح: atan2(-cos, sin).
export function edgeArrowAngle(deg) {
  const rel = deg * Math.PI / 180;
  return Math.atan2(-Math.cos(rel), Math.sin(rel));
}

export function createRadar(root) {
  const doc = root.ownerDocument || document;
  const box = doc.createElement('div');
  box.className = 'explore-radar';
  box.setAttribute('dir', 'rtl');
  box.innerHTML = `<canvas class="radar-circle" width="200" height="200" aria-hidden="true"></canvas>
    <div class="radar-seals" aria-label="الأختام">الأختام <b>0/3</b></div>`;
  root.appendChild(box);
  const arrows = doc.createElement('canvas');
  arrows.className = 'explore-arrows';
  arrows.setAttribute('aria-hidden', 'true');
  root.appendChild(arrows);
  const circle = box.querySelector('.radar-circle');
  const sealsEl = box.querySelector('.radar-seals b');
  const g = circle.getContext('2d');
  const ag = arrows.getContext('2d');
  let visible = false;
  let lastSeals = -1;

  function setVisible(on) {
    if (visible === on) return;
    visible = on;
    box.classList.toggle('hidden', !on);
    arrows.classList.toggle('hidden', !on);
  }

  function update({ entities, yaw, seals = 0, over = false, width, height }) {
    setVisible(!!entities && !over);
    if (!entities || over) return;
    if (lastSeals !== seals) {
      lastSeals = seals;
      sealsEl.textContent = `${Math.min(seals, SEALS_NEEDED)}/${SEALS_NEEDED}`;
    }
    const W = width || window.innerWidth, H = height || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (arrows.width !== Math.floor(W * dpr) || arrows.height !== Math.floor(H * dpr)) {
      arrows.width = Math.floor(W * dpr); arrows.height = Math.floor(H * dpr);
    }
    ag.setTransform(dpr, 0, 0, dpr, 0, 0);
    ag.clearRect(0, 0, W, H);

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

    // الأسهم على حافة الشاشة لما هو خارج مجال الرؤية.
    for (const e of entities) {
      if (e.state === 'cleared') continue;
      const deg = angleDelta(yaw, e.yaw);
      if (Math.abs(deg) <= HALF_FOV) continue;
      const rel = deg * Math.PI / 180;
      const mx = W / 2, my = H / 2;
      const k = Math.min((W / 2 - 34) / Math.max(1e-6, Math.abs(Math.sin(rel))), (H / 2 - 96) / Math.max(1e-6, Math.abs(Math.cos(rel))));
      const x = mx + Math.sin(rel) * k, y = my - Math.cos(rel) * k;
      const ang = edgeArrowAngle(deg);
      ag.save();
      ag.translate(x, y);
      ag.rotate(ang);
      ag.fillStyle = e.kind === 'portal' && e.data && e.data.locked ? 'rgba(148,163,184,0.9)' : (COLORS[e.kind] || '#fff');
      ag.beginPath(); ag.moveTo(16, 0); ag.lineTo(-10, -12); ag.lineTo(-4, 0); ag.lineTo(-10, 12); ag.closePath(); ag.fill();
      ag.restore();
    }
  }

  return { update, setVisible, element: box };
}
