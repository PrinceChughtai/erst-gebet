// Service Worker: Die App laeuft offline. Eine neue Version laedt im Hintergrund und gilt ab dem naechsten Oeffnen.
const NAME = 'erst-gebet-', V = NAME + '99867a39b14b';
const DATEIEN = ["icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","./","lib/three.core.js","lib/three.module.js","manifest.webmanifest","quelle/ablauf.js","quelle/flamme.js","quelle/formen.js","quelle/frueh.js","quelle/installieren.js","quelle/mischung.js","quelle/orte.js","quelle/regel.js","quelle/serie.js","quelle/speicher.js","quelle/tagesweg.js","quelle/ton.js","quelle/weglicht.js","quelle/welt.js","toene/grollen.wav","toene/heulen.wav","toene/rezitation-hall.wav","toene/rezitation.wav","toene/summen.wav","toene/summenhell.wav","toene/wind.wav"];
// Andere Apps auf derselben Adresse koennen Speicher leeren. Darum prueft jedes Oeffnen, ob etwas fehlt.
async function fuelle() {
  const c = await caches.open(V), da = new Set((await c.keys()).map(r => r.url));
  await Promise.all(DATEIEN.filter(d => !da.has(new URL(d, location).href)).map(async d => {
    const a = await fetch(d + '?v=99867a39b14b', { cache: 'reload' }); // ?v: nie eine alte Kopie aus dem Zwischenspeicher des Servers mischen
    if (!a.ok) throw Error(d + ' ' + a.status);
    await c.put(d, a);
  }));
}
self.addEventListener('install', e => e.waitUntil(fuelle().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(NAME) && k !== V) await caches.delete(k); // nur eigene
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const seite = r.mode === 'navigate';
  if (seite) e.waitUntil(fuelle().catch(() => {}));
  e.respondWith(caches.open(V).then(c => c.match(seite ? './' : r, { ignoreSearch: true })).then(a => a || fetch(r)));
});
