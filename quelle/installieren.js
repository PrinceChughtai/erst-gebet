// Hinweis zum Installieren: nur im Browser, kurz, ausblendbar. Dazu Service Worker fuer offline.
const $ = id => document.getElementById(id);
const installiert = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const apfel = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const inApp = /Instagram|FBAN|FBAV/.test(navigator.userAgent); // eingebaute Browser koennen nicht installieren

export async function installHinweis(ablage) {
  if (installiert() || await ablage.lies('hinweis-weg').catch(() => 0)) return;
  const zu = () => { $('installieren').hidden = true; };
  const zeig = () => {
    if (inApp) $('install-text').textContent = `Öffne den Link in ${apfel ? 'Safari' : 'Chrome'}. Dort kannst du die App installieren.`;
    else if (apfel) $('install-text').textContent = 'Als App, am besten vor dem Start: „Teilen“ → „Zum Home-Bildschirm“.';
    else if (window.installFrage) { $('install-text').textContent = 'Leg dir die App aufs Handy.'; $('install-ja').hidden = false; }
    else return;
    $('installieren').hidden = false;
  };
  $('install-zu').addEventListener('click', () => { zu(); ablage.schreib('hinweis-weg', true).catch(() => {}); });
  $('install-ja').addEventListener('click', async () => { const f = window.installFrage; if (!f) return; window.installFrage = null; zu(); await f.prompt(); });
  addEventListener('installfrage', zeig); addEventListener('appinstalled', zu);
  zeig();
}

let laedt = false;
export function offline() { // 1-mal, auch wenn die Ankunft noch einmal kommt
  if (laedt || !navigator.serviceWorker) return; laedt = true;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(e => console.warn('Offline:', e.message));
}
