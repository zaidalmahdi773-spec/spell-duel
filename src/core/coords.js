// تحويل إحداثيات MediaPipe (0..1 داخل الفيديو) إلى بكسلات الشاشة
// مع مراعاة object-fit: cover الذي يقص أطراف الفيديو.
export function createCoverMapper({ videoWidth, videoHeight, viewWidth, viewHeight, mirrored }) {
  const scale = Math.max(viewWidth / videoWidth, viewHeight / videoHeight);
  const offsetX = (viewWidth - videoWidth * scale) / 2;
  const offsetY = (viewHeight - videoHeight * scale) / 2;
  return (p) => {
    const x = p.x * videoWidth * scale + offsetX;
    return {
      x: mirrored ? viewWidth - x : x,
      y: p.y * videoHeight * scale + offsetY,
    };
  };
}
