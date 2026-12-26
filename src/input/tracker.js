// تتبع اليد: تحميل MediaPipe، تنعيم النقاط، تحويلها لبكسلات الشاشة، وتشغيل قدرات اليد.
import { createCoverMapper } from '../core/coords.js';
import { readHand, reticleFromPoints, createStabilizer } from '../core/gestures.js';
import { createAbilityController } from '../core/ability-controller.js';

const SMOOTH_ALPHA = 0.45;
const STABLE_HOLD_MS = 100;
// الكشف بحد أقصى 30 مرة في الثانية؛ الرسم يبقى على معدل الشاشة.
export const DETECT_MIN_MS = 1000 / 30;

export function shouldDetect(lastAt, now, minMs = DETECT_MIN_MS) {
  return !(now - lastAt < minMs - 0.5);
}

let smoothedLandmarks = null;
let handLandmarker = null;
const stabilizer = createStabilizer(STABLE_HOLD_MS);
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

// تصفير المثبّت والتنعيم فقط. القدرة المسلّحة تبقى في abilityController.
export function resetTracker() {
  smoothedLandmarks = null;
  stabilizer.reset();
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

// منطق الإطار الواحد: نقاط اليد بالبكسل + النقاط ثلاثية الأبعاد → إشارة مثبتة → أحداث القدرة.
// readHand تقرأ worldLandmarks كي تُعرف السبابة نحو العمق، وreticleFromPoints تقرأ نقاط الشاشة.
// points = null تعني اختفاء اليد، فتُصفَّر حالة المثبّت والتنعيم ولا تُستدعى controller.reset().
export function processHand(points, worldLandmarks, t, { clipped = false, lift = 1.2 } = {}) {
  if (!points) {
    resetTracker();
    abilityController.handLost();
    return { points: null, gesture: 'none', rawGesture: 'none', fingers: '', events: [], aim: null };
  }
  const raw = readHand(worldLandmarks || points);
  // يد خارجة من حافة الصورة تُقرأ أصابعها منطوية؛ لا تُحسب قبضة
  const pose = clipped && raw.gesture === 'fist' ? 'none' : raw.gesture;
  const gesture = stabilizer.update(pose, t);
  const aim = reticleFromPoints(points, lift);
  const events = abilityController.update({ gesture, t });
  return { points, gesture, rawGesture: pose, fingers: raw.fingers || '', events, aim };
}

// إطار كامل من نقاط MediaPipe (0..1): تنعيم نقاط الشاشة ثم تحويلها إلى بكسلات،
// وworldLandmarks تُمرَّر كما هي إلى readHand.
// مفاصل الأصابع وأطرافها (دون الرسغ، فالذراع تدخل عادة من أسفل الصورة)
const FINGER_POINTS = [5, 8, 9, 12, 13, 16, 17, 20];
const EDGE = 0.03;
export function isClipped(raw) {
  return FINGER_POINTS.some((i) => raw[i].x < EDGE || raw[i].x > 1 - EDGE || raw[i].y < EDGE || raw[i].y > 1 - EDGE);
}

export function trackHand(rawLandmarks, worldLandmarks, t, dims, { lift = 1.2 } = {}) {
  const map = createCoverMapper(dims);
  const smoothed = smoothLandmarks(rawLandmarks);
  const points = smoothed.map(map);
  return processHand(points, worldLandmarks, t, { clipped: isClipped(rawLandmarks), lift });
}
