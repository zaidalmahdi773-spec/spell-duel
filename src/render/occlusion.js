// حجب اليد: إعادة رسم منطقة اليد من الفيديو فوق الكائن حين تتداخل اليد معه.
// يراعي object-fit: cover وعكس الكاميرا الأمامية (video.classList 'mirrored').

// مضلع اليد: نقاط الكف موسّعة قليلاً حول مركزها ومرتبة زاوياً.
export function handPolygon(points, expand = 1.35) {
  if (!points || points.length === 0) return [];
  let cx = 0, cy = 0;
  for (const p of points) { cx += p.x; cy += p.y; }
  cx /= points.length; cy /= points.length;
  return points
    .map((p) => ({ x: cx + (p.x - cx) * expand, y: cy + (p.y - cy) * expand }))
    .sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
}

// هل تتداخل اليد مع مستطيل كائن تقريباً؟ (المسافة بين مركزي اليد والكائن)
export function handOverlapsHandTarget(points, enemy, srcRect) {
  if (!points || !enemy) return false;
  let cx = 0, cy = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    cx += p.x; cy += p.y;
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  cx /= points.length; cy /= points.length;
  const r = Math.max(maxX - minX, maxY - minY) * 0.65;
  const reach = r + Math.max(srcRect.halfW || 0, srcRect.halfH || 0);
  return Math.hypot(cx - enemy.x, cy - enemy.y) <= reach;
}

// يرسم الفيديو داخل مضلع اليد فقط. يعيد false إن لم توجد كاميرا جاهزة.
export function drawHandCutout(ctx, { video, points, width, height }) {
  if (!video || !points || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return false;
  const poly = handPolygon(points);
  if (poly.length < 3) return false;
  const vw = video.videoWidth, vh = video.videoHeight;
  const scale = Math.max(width / vw, height / vh);
  const offsetX = (width - vw * scale) / 2;
  const offsetY = (height - vh * scale) / 2;
  const mirrored = video.classList && video.classList.contains('mirrored');
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(poly[0].x, poly[0].y);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
  ctx.closePath();
  ctx.clip();
  if (mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, offsetX, offsetY, vw * scale, vh * scale);
  ctx.restore();
  return true;
}
