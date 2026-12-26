// قياس سطوع الفيديو كل 200ms من canvas 16×16. بلا ctx.filter.
export const SAMPLE_MS = 200;
const SIZE = 16;

export function createLightProbe(video) {
  let canvas = null, g = null;
  let lastSampleAt = -Infinity;
  let brightness = 0.5;   // قيمة محافظة قبل أول قياس

  function sample(now) {
    if (!video || video.readyState < 2 || !video.videoWidth) return brightness;
    if (now - lastSampleAt < SAMPLE_MS) return brightness;
    lastSampleAt = now;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE;
      g = canvas.getContext('2d', { willReadFrequently: true });
    }
    try {
      g.drawImage(video, 0, 0, SIZE, SIZE);
      const img = g.getImageData(0, 0, SIZE, SIZE).data;
      let sum = 0;
      for (let i = 0; i < img.length; i += 4) {
        sum += (0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2]) / 255;
      }
      brightness = sum / (SIZE * SIZE);
    } catch {
      // الفيديو غير جاهز للقراءة بعد
    }
    return brightness;
  }

  return { sample, getBrightness: () => brightness };
}
