// حساس الاتجاه: deviceorientation → كواتيرنيون منعّم بـ slerp → yaw/pitch نسبيان لاتجاه البدء.
// وإن لم يصل حدث خلال 1.5 ثانية (أو على الحاسوب) ينتقل إلى السحب بالإصبع للنظر.
import { quatFromDevice, headingOf, angleDelta } from '../core/orientation.js';

const RAD = Math.PI / 180;

// slerp بين كواتيرنيونين. t من 0 إلى 1.
export function slerpQuat(a, b, t) {
  let dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  let bx = b.x, by = b.y, bz = b.z, bw = b.w;
  if (dot < 0) { dot = -dot; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  if (dot > 0.9995) {
    const x = a.x + (bx - a.x) * t, y = a.y + (by - a.y) * t, z = a.z + (bz - a.z) * t, w = a.w + (bw - a.w) * t;
    const len = Math.hypot(x, y, z, w) || 1;
    return { x: x / len, y: y / len, z: z / len, w: w / len };
  }
  const theta = Math.acos(dot);
  const sin = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sin, wb = Math.sin(t * theta) / sin;
  return { x: a.x * wa + bx * wb, y: a.y * wa + by * wb, z: a.z * wa + bz * wb, w: a.w * wa + bw * wb };
}

// طلب إذن حساس الحركة على iOS يجب أن يُستدعى من ضغطة الزر مباشرة (قبل أي await).
export function requestOrientationPermission() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      return DeviceOrientationEvent.requestPermission().catch(() => 'denied');
    }
  } catch { /* غير مدعوم */ }
  return Promise.resolve('granted');
}

export function hasOrientationSensor() {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
}

const clampPitch = (p) => Math.max(-35, Math.min(35, p));

// يشغّل الحساس. onHeading({yaw, pitch}) نسبيان إلى اتجاه البدء (yaw=0 عند أول قراءة).
// onFallback(reason) يُستدعى إن لم يصل حدث خلال timeoutMs أو إن مُنع الإذن.
export function startOrientation({ onHeading, onFallback, timeoutMs = 1500 } = {}) {
  let stopped = false, gotEvent = false, timer = null;
  let quat = null, startYaw = 0;

  function onDevice(e) {
    if (stopped) return;
    if (e.alpha === null && e.beta === null && e.gamma === null) return;
    const angle = (typeof screen !== 'undefined' && screen.orientation && screen.orientation.angle) || 0;
    const raw = quatFromDevice(e.alpha || 0, e.beta || 0, e.gamma || 0, angle);
    if (!quat) {
      quat = raw;
      startYaw = headingOf(raw).yaw;
    } else {
      quat = slerpQuat(quat, raw, 0.25);
    }
    if (!gotEvent) {
      gotEvent = true;
      clearTimeout(timer);
    }
    const h = headingOf(quat);
    onHeading({ yaw: ((angleDelta(startYaw, h.yaw) % 360) + 360) % 360, pitch: h.pitch });
  }

  function fallback(reason) {
    if (stopped || gotEvent) return;
    stopped = true;
    clearTimeout(timer);
    if (typeof window !== 'undefined') window.removeEventListener('deviceorientation', onDevice);
    if (onFallback) onFallback(reason);
  }

  if (!hasOrientationSensor()) {
    fallback('unsupported');
  } else {
    window.addEventListener('deviceorientation', onDevice);
    timer = setTimeout(() => fallback('timeout'), timeoutMs);
  }

  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
      if (typeof window !== 'undefined') window.removeEventListener('deviceorientation', onDevice);
    },
    isUsingSensor: () => gotEvent && !stopped
  };
}

// السحب بالإصبع/الماوس للنظر (للحاسوب والأجهزة بلا حساس).
export function createDragLook(element, { onHeading, initialYaw = 0, initialPitch = 0, speed = 0.18 } = {}) {
  let yaw = initialYaw, pitch = initialPitch, active = false, lastX = 0, lastY = 0;
  const emit = () => onHeading({ yaw: ((yaw % 360) + 360) % 360, pitch: clampPitch(pitch) });
  const down = (e) => { active = true; lastX = e.clientX; lastY = e.clientY; };
  const move = (e) => {
    if (!active) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    yaw += dx * speed;          // السحب لليمين يحرّك النظر يميناً
    pitch -= dy * speed;        // السحب للأعلى ينظر للأعلى
    emit();
  };
  const up = () => { active = false; };
  element.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  return {
    stop() {
      element.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    },
    getHeading: () => ({ yaw, pitch }),
    setHeading(y, p) { yaw = y; pitch = p; }
  };
}

export { RAD };
