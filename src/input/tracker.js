// تتبع اليد: تحميل MediaPipe، تنعيم النقاط، تحويلها لبكسلات الشاشة، وتشغيل قدرات اليد.
import { createCoverMapper } from '../core/coords.js';
import { readHand, createStabilizer } from '../core/gestures.js';
import { createAbilityController, createFlickDetector } from '../core/ability-controller.js';

// سرعة رفع اليد اللازمة للإطلاق (طول كف/ثانية). قيمة أولية لم تُجرّب على هاتف.
export const flickPalmsPerSec = 5;

const SMOOTH_ALPHA = 0.45;
const STABLE_HOLD_MS = 140;

let smoothedLandmarks = null;
let handLandmarker = null;
const stabilizer = createStabilizer(STABLE_HOLD_MS);
const flickDetector = createFlickDetector({ palmsPerSec: flickPalmsPerSec });
export const abilityController = createAbilityController();

async function createLandmarker(HandLandmarker, filesetResolver, delegate) {
  return HandLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
      delegate
    },
    runningMode: 'VIDEO',
    numHands: 1
  });
}

export async function initMediaPipe({ onStatus, onToast }) {
  if (handLandmarker) return true;
  onStatus('جاري تحميل نموذج تتبع اليد...', 'loading');
  try {
    const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    const { FilesetResolver, HandLandmarker } = vision;
    const filesetResolver = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );
    try {
      handLandmarker = await createLandmarker(HandLandmarker, filesetResolver, 'GPU');
    } catch (gpuErr) {
      console.warn('MediaPipe GPU delegate failed, retrying CPU:', gpuErr);
      handLandmarker = await createLandmarker(HandLandmarker, filesetResolver, 'CPU');
    }
    return true;
  } catch (err) {
    console.warn('MediaPipe load failed:', err);
    onStatus('تعذّر تحميل نموذج اليد (اللمس متاح)', 'err');
    onToast('تم تفعيل التحكم باللمس كبديل عن تتبع اليد', 3000);
    return false;
  }
}

export function getHandLandmarker() {
  return handLandmarker;
}

// تصفير المثبّت وكاشف الرفع والتنعيم فقط. القدرة المسلّحة تبقى في abilityController.
export function resetTracker() {
  smoothedLandmarks = null;
  stabilizer.reset();
  flickDetector.reset();
}

export function smoothLandmarks(raw) {
  if (!smoothedLandmarks || smoothedLandmarks.length !== raw.length) {
    smoothedLandmarks = raw.map(p => ({ x: p.x, y: p.y, z: p.z || 0 }));
    return smoothedLandmarks;
  }
  for (let i = 0; i < raw.length; i++) {
    smoothedLandmarks[i].x += (raw[i].x - smoothedLandmarks[i].x) * SMOOTH_ALPHA;
    smoothedLandmarks[i].y += (raw[i].y - smoothedLandmarks[i].y) * SMOOTH_ALPHA;
    smoothedLandmarks[i].z += ((raw[i].z || 0) - smoothedLandmarks[i].z) * SMOOTH_ALPHA;
  }
  return smoothedLandmarks;
}

// منطق الإطار الواحد: نقاط اليد بالبكسل → إشارة مثبتة → أحداث القدرة.
// points = null تعني اختفاء اليد، فتُصفَّر حالة المثبّت والتنعيم ولا تُستدعى controller.reset().
export function processHand(points, t) {
  if (!points) {
    resetTracker();
    return { points: null, gesture: 'none', events: [], thumbRatio: 0, palmSize: 0, palmY: 0 };
  }
  const { gesture: rawGesture, thumbRatio, palmSize } = readHand(points);
  const gesture = stabilizer.update(rawGesture, t);
  const flick = flickDetector.update({ palmY: points[9].y, palmSize, t });
  const events = abilityController.update({ gesture, flick, t });
  return { points, gesture, events, thumbRatio, palmSize, palmY: points[9].y };
}

// إطار كامل من نقاط MediaPipe (0..1): تنعيم، ثم تحويل الـ21 نقطة إلى بكسلات الشاشة.
export function trackHand(rawLandmarks, t, dims) {
  const map = createCoverMapper(dims);
  const smoothed = smoothLandmarks(rawLandmarks);
  const points = smoothed.map(map);
  return processHand(points, t);
}
