// اتجاه الهاتف → اتجاه الكاميرا الخلفية، وإسقاط نقطة من "العالم" على الشاشة. دوال نقية بلا DOM.
// الاصطلاح: yaw بالدرجات موجب نحو اليمين، pitch موجب نحو الأعلى.
// المدخلات alpha/beta/gamma من حدث deviceorientation، و screenAngle من screen.orientation.angle.
const RAD = Math.PI / 180;

const multiply = (a, b) => ({
  x: a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y,
  y: a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z,
  z: a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
});
const conjugate = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const rotate = (q, v) => {
  const r = multiply(multiply(q, { ...v, w: 0 }), conjugate(q));
  return { x: r.x, y: r.y, z: r.z };
};

export function quatFromDevice(alpha, beta, gamma, screenAngle = 0) {
  const x = beta * RAD / 2, y = alpha * RAD / 2, z = -gamma * RAD / 2;
  const c1 = Math.cos(x), c2 = Math.cos(y), c3 = Math.cos(z);
  const s1 = Math.sin(x), s2 = Math.sin(y), s3 = Math.sin(z);
  const euler = {   // ترتيب YXZ
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 - s1 * s2 * c3,
    w: c1 * c2 * c3 + s1 * s2 * s3
  };
  const back = { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };   // الكاميرا تنظر من ظهر الهاتف
  const half = -screenAngle * RAD / 2;
  const screen = { x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) };
  return multiply(multiply(euler, back), screen);
}

export function headingOf(q) {
  const f = rotate(q, { x: 0, y: 0, z: -1 });
  return {
    yaw: Math.atan2(f.x, -f.z) / RAD,
    pitch: Math.asin(Math.max(-1, Math.min(1, f.y))) / RAD
  };
}

// أقصر فرق زاوي من a إلى b ضمن (-180, 180]
export function angleDelta(a, b) {
  const d = ((b - a) % 360 + 540) % 360 - 180;
  return d === -180 ? 180 : d;
}

// نقطة على اتجاه (yaw, pitch) → بكسل الشاشة. front=false إن كانت خلف الكاميرا.
export function project(q, yaw, pitch, width, height, verticalFovDeg = 62) {
  const cp = Math.cos(pitch * RAD);
  const dir = { x: Math.sin(yaw * RAD) * cp, y: Math.sin(pitch * RAD), z: -Math.cos(yaw * RAD) * cp };
  const c = rotate(conjugate(q), dir);
  if (c.z >= -1e-6) return { x: 0, y: 0, front: false, onScreen: false };
  const focal = (height / 2) / Math.tan(verticalFovDeg * RAD / 2);
  const x = width / 2 + (c.x / -c.z) * focal;
  const y = height / 2 - (c.y / -c.z) * focal;
  return { x, y, front: true, onScreen: x >= 0 && x <= width && y >= 0 && y <= height };
}
