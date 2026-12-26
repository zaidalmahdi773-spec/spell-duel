// لوحة تشخيص التعرف (?debug=1). تُحمَّل فقط عند وجود المعامل، ولا تعرض صوراً ولا نقاط يد.
const EVENT_LABELS = {
  arm: 'تفعيل', cast: 'إطلاق', cancel: 'إلغاء',
  'shield-on': 'درع', 'shield-off': 'درع'
};
const MAX_EVENTS = 20;

export function createDebugPanel(root) {
  const doc = root.ownerDocument || document;
  const box = doc.createElement('section');
  box.className = 'debug-panel';
  box.setAttribute('dir', 'rtl');
  box.setAttribute('aria-label', 'لوحة تشخيص التعرف');
  box.innerHTML = `
    <div class="debug-head"><span>تشخيص التعرف</span><button class="debug-copy" type="button">نسخ التقرير</button></div>
    <div class="debug-grid">
      <span>الأصابع</span><b data-k="fingers">—</b>
      <span>خام</span><b data-k="raw">—</b>
      <span>مثبّت</span><b data-k="stable">—</b>
      <span>مسلّح</span><b data-k="armed">—</b>
      <span>إطارات/ث</span><b data-k="fps">—</b>
      <span>الكشف ms</span><b data-k="detectMs">—</b>
    </div>
    <div class="debug-events" data-k="events"></div>
  `;
  root.appendChild(box);
  const cells = {};
  for (const el of box.querySelectorAll('[data-k]')) cells[el.dataset.k] = el;
  const copyBtn = box.querySelector('.debug-copy');

  const counts = { arm: 0, cast: 0, cancel: 0, shield: 0 };
  const events = [];
  let lastUi = -Infinity;
  let frames = 0, fpsFrom = -Infinity, fps = 0;
  let latest = { fingers: '', raw: 'none', stable: 'none', armed: null, detectMs: 0 };

  function report() {
    const detect = latest.detectMs;
    return JSON.stringify({
      time: new Date().toISOString(),
      ua: navigator.userAgent,
      counts: { ...counts },
      events: events.map((e) => ({ ...e })),
      timings: { detectMs: Number(detect.toFixed ? detect.toFixed(2) : detect), fps: Math.round(fps) },
      latest: { ...latest }
    }, null, 2);
  }

  function renderEvents() {
    cells.events.innerHTML = events
      .slice(-MAX_EVENTS)
      .reverse()
      .map((e) => `<div><span>${EVENT_LABELS[e.type] || e.type}</span><span>${e.spell || ''}</span><span>${Math.round(e.t)}ms</span></div>`)
      .join('');
  }

  function event(type, spell, t) {
    const kind = type === 'shield-on' || type === 'shield-off' ? 'shield' : type;
    if (!Object.hasOwn(counts, kind)) return;
    counts[kind] += 1;
    events.push({ type, spell: spell || null, t: t ?? performance.now() });
    if (events.length > MAX_EVENTS) events.shift();
    renderEvents();
  }

  function update(now, data) {
    latest = { ...latest, ...data };
    frames += 1;
    if (now - fpsFrom >= 500) {
      fps = (frames * 1000) / (now - fpsFrom);
      frames = 0; fpsFrom = now;
    }
    if (now - lastUi < 150) return;
    lastUi = now;
    cells.fingers.textContent = latest.fingers || '—';
    cells.raw.textContent = latest.raw || 'none';
    cells.stable.textContent = latest.stable || 'none';
    cells.armed.textContent = latest.armed || '—';
    cells.fps.textContent = `${Math.round(fps)}`;
    cells.detectMs.textContent = `${(latest.detectMs || 0).toFixed(1)}`;
  }

  copyBtn.addEventListener('click', async () => {
    const text = report();
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = 'تم النسخ';
    } catch {
      copyBtn.textContent = 'تعذّر النسخ';
    }
    setTimeout(() => { copyBtn.textContent = 'نسخ التقرير'; }, 1400);
  });

  return { update, event, report, element: box };
}
