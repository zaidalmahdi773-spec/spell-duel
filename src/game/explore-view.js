// إسقاط عالم الاستكشاف على الشاشة بنفس عناصر frame الحالية (enemies/props/loot/markers). دوال نقية.
import { project, angleDelta } from '../core/orientation.js';
import { rewardVisible } from './sense.js';
import { jumpFade } from './behaviors.js';

const RAD = Math.PI / 180;
const multiply = (a, b) => ({
  x: a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y,
  y: a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z,
  z: a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
});

// كواتيرنيون كاميرا ينظر نحو (yaw, pitch) بالاصطلاح نفسه المستخدم في orientation.project.
export function headingQuat(yaw, pitch) {
  const hy = -yaw * RAD / 2, hp = pitch * RAD / 2;
  const qy = { x: 0, y: Math.sin(hy), z: 0, w: Math.cos(hy) };
  const qx = { x: Math.sin(hp), y: 0, z: 0, w: Math.cos(hp) };
  return multiply(qy, qx);
}

export function projectHeading(heading, yaw, pitch, width, height, fov = 62) {
  return project(headingQuat(heading.yaw, heading.pitch), yaw, pitch, width, height, fov);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// الفرق الزاوي المطلق بين اتجاه النظر وموقع (بالدرجات).
export function angularOffset(heading, yaw, pitch) {
  return Math.hypot(angleDelta(heading.yaw, yaw), pitch - heading.pitch);
}

// حجم الكائن يتبع قربه من مركز الشاشة: أبعد أثناء المسح، أقرب عند الاشتباك.
export function worldSize(baseRatio, minSide, dist, engaged) {
  const closeness = 1 - clamp(dist / (minSide * 0.6), 0, 1);
  return baseRatio * minSide * (engaged ? 1.15 + closeness * 0.85 : 0.7 + closeness * 0.45);
}

// عناصر العالم أثناء المسح: علامات + كائنات + عناصر + غنائم.
export function markersFor({ entities, heading, width, height, time, engagedId = null }) {
  const minSide = Math.min(width, height);
  const out = [];
  for (const e of entities) {
    if (e.state === 'cleared') continue;
    // العناصر والصناديق مكافآت خفية: لا تُرسم إلا عند النظر إليها.
    if (!rewardVisible(e, heading)) continue;
    const p = projectHeading(heading, e.yaw, e.pitch, width, height);
    if (!p.front || !p.onScreen) continue;
    const off = Math.abs(p.x - width / 2) / (width / 2);
    out.push({
      id: e.id, kind: e.kind, x: p.x, y: p.y, yaw: e.yaw, pitch: e.pitch,
      size: minSide * (e.kind === 'portal' ? 0.15 : 0.11) * (1.15 - clamp(off, 0, 1) * 0.35),
      seal: e.data.seal, locked: !!e.data.locked, engaged: e.id === engagedId, time
    });
  }
  return out;
}

// الأعداء القابلون للرسم: من ليس front:false (خلف اللاعب تعيد project له (0,0) فلا يُرسم ولا شريط صحة ولا حجب يد).
export function facingEnemies(enemies) {
  return (enemies || []).filter((e) => e.front !== false);
}

// أعداء الاشتباك من encounter إلى إحداثيات العالم ثم إلى الشاشة. الكائن قد يكون خارج الشاشة.
// معامل yaw/pitch = 24 يبقي الكائن داخل الشاشة أثناء القتال (كان 40 يدفعه للحافة).
export function enemiesForEntity({ encounter, entity, heading, width, height, minSide, time, behaviors = null }) {
  if (!encounter) return [];
  const list = encounter.getEnemies(time);
  const out = [];
  for (const e of list) {
    const b = behaviors ? (typeof behaviors.get === 'function' ? behaviors.get(e.id) : behaviors[e.id]) : null;
    // إزاحة السلوك (قفزة/انتقال) تضاف إلى اتجاه الكيان في العالم.
    const yaw = entity.yaw + (e.nx - 0.5) * 24 + (b ? b.yawOffset : 0);
    const pitch = entity.pitch + (0.5 - e.ny) * 24;
    const p = projectHeading(heading, yaw, pitch, width, height);
    const dist = Math.hypot(p.x - width / 2, p.y - height / 2);
    out.push({
      id: e.id, type: e.type, x: p.x, y: p.y, yaw, pitch,
      size: worldSize(e.sizeRatio, minSide, dist, true) * (b ? b.scale : 1),
      state: e.state, progress: e.progress, element: e.element, hpRatio: e.hpRatio,
      front: p.front, onScreen: p.front && p.onScreen, entrance: true,
      shield: !!(b && b.shieldUp), fade: b ? jumpFade(b, time) : 0
    });
  }
  return out;
}

// عناصر frame للعالم: markers للرادار والرسم، enemies/loose enemies من encounter، loot، وألغاز.
export function exploreFrame({ explore, heading, width, height, time, armed, equipped, hand, landmarks, aim, showSkeleton }) {
  const world = explore.getWorld();
  const phase = explore.getPhase();
  const entity = explore.getEngaged();
  const markers = markersFor({ entities: world.entities, heading, width, height, time, engagedId: entity ? entity.id : null });
  const encounter = explore.getEncounter();
  const inCombat = phase === 'engaged' || phase === 'boss';
  const enemies = inCombat && entity && encounter
    ? enemiesForEntity({
      encounter, entity, heading, width, height, minSide: Math.min(width, height),
      time: time * 1000, behaviors: explore.getBehaviors()
    })
    : [];
  // أثناء المسح تظهر الوحوش غير المشتبكة ككائنات بعيدة.
  if (!inCombat) {
    for (const e of world.entities) {
      if (e.kind !== 'monster' || e.state !== 'idle') continue;
      const m = markers.find((x) => x.id === e.id);
      if (!m) continue;
      enemies.push({
        id: 'w' + e.id, type: e.data.type, x: m.x, y: m.y, size: m.size * 0.62,
        state: 'idle', progress: 0, element: e.data.type, hpRatio: 1, front: true, onScreen: true
      });
    }
  }
  const loot = explore.getLoot();
  const projectiles = explore.getProjectiles(width, height);
  const minSide = Math.min(width, height);
  let reticle = null;
  if (aim && aim.reticle && equipped) {
    reticle = { x: aim.x, y: aim.y, spell: equipped, lock: null };
  }
  let shield = null;
  const player = explore.getPlayer();
  if (player.shieldUp) {
    shield = { x: width * 0.5, y: height * 0.54, radius: minSide * 0.26, energy: player.shieldEnergy / 100 };
  }
  return {
    time, hand: landmarks ? { points: landmarks, gesture: equipped || 'none', charge: 0 } : null,
    shield, projectiles, armed, showSkeleton, target: null,
    enemies, loot: loot.map((it) => ({ ...it })), props: explore.getProps(width, height), markers, reticle,
    senseGlow: explore.getSenseGlow(), alerts: explore.getAlerts(time * 1000)
  };
}
