// الكاميرا: فتح الفيديو، عكس الاتجاه، وإغلاقه مع تصفير التتبع.
import { initMediaPipe, resetTracker } from './tracker.js';

export function createCamera({ video, state, onStatus, onToast }) {
  let facingMode = 'environment';
  let mediaStream = null;
  let cameraActive = false;

  function stopCamera() {
    if (mediaStream) {
      mediaStream.getTracks().forEach(t => t.stop());
      mediaStream = null;
    }
    video.srcObject = null;
    video.classList.remove('active');
    cameraActive = false;
    state.handDetected = false;
    resetTracker();
  }

  async function startCamera() {
    stopCamera();
    onStatus('جاري فتح الكاميرا...', 'loading');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onStatus('الكاميرا غير متاحة — وضع المحاكاة', 'err');
      onToast('استخدم رابط HTTPS أو أزرار المحاكاة', 3000);
      return false;
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      video.srcObject = mediaStream;
      await video.play();
      video.classList.add('active');
      video.classList.toggle('mirrored', facingMode === 'user');
      cameraActive = true;
      const ok = await initMediaPipe({ onStatus, onToast });
      if (ok) {
        onStatus('تتبع اليد جاهز — جرّب الإشارات الخمس', 'live');
      }
      return true;
    } catch (err) {
      console.warn('Camera error:', err);
      onStatus('تم رفض الكاميرا — وضع المحاكاة', 'err');
      onToast('يمكنك اختيار التعاويذ والإطلاق باللمس', 2800);
      return false;
    }
  }

  return {
    startCamera,
    stopCamera,
    toggleFacing() {
      facingMode = facingMode === 'user' ? 'environment' : 'user';
    },
    getFacingMode: () => facingMode,
    isActive: () => cameraActive
  };
}
