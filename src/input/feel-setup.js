// تجهيز إعدادات الحساسية (مع حفظها) ولوحة التشخيص عند ?debug=1. يحافظ على main.js مختصراً.
import { loadSettings, saveSettings } from '../core/settings.js';

export function setupFeel({ params, appEl, storage, hud, abilityController }) {
  let debug = null;
  if (params.get('debug') === '1') {
    import('../ui/debug-panel.js').then((m) => { debug = m.createDebugPanel(appEl); });
  }
  let settings = loadSettings(storage);
  abilityController.configure(settings);
  hud.on('settings', (s) => {
    settings = s;
    abilityController.configure(s);
    saveSettings(s, storage);
  });
  return {
    get settings() { return settings; },
    get debug() { return debug; }
  };
}
