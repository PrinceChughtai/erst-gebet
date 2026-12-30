// Klang folgt dem Licht: duesterer Wind -> Wasser -> Voegel und Summen -> angekommen. Pegel stehen in mischung.js. Startet nur nach einem Tipp.
import { EBENEN, mischung } from './mischung.js';
const REZITATION = false; // Platz fuer eine Lesung von 51:56 (toene/rezitation.wav). Aus, solange es keine gibt
const LAUT = .8;
let k, alle, m, ohr, licht = 5, will = false, uhr = 0, stimme, sonneOffen = true;

async function hole(n) { const a = await fetch(new URL(`../toene/${n}.wav`, import.meta.url)); if (!a.ok) throw Error(`${n} ${a.status}`); return k.decodeAudioData(await a.arrayBuffer()); }
function bauen() {
  k = new (window.AudioContext || window.webkitAudioContext)(); alle = k.createGain(); alle.gain.value = 0; alle.connect(k.destination);
  ohr = k.createAnalyser(); ohr.fftSize = 16384; alle.connect(ohr); // nur zum Messen
  m = mischung(k, alle); m.hell(licht);
  if (REZITATION) (stimme = hole('rezitation')).catch(() => {});
  (async () => { for (const n of EBENEN) try { m.lade(n, await hole(n)); } catch (e) { console.warn('Ton:', e.message); } })();
  voegel();
}
function voegel() {
  clearTimeout(uhr); uhr = setTimeout(voegel, 4500 + Math.random() * 7000);
  if (will && !document.hidden) m.vogel(k.currentTime, .94 + Math.random() * .12, Math.random() * 1.4 - .7);
}
const blende = () => { if (!k) return; const an = will && !document.hidden; if (an) k.resume(); alle.gain.cancelScheduledValues(k.currentTime); alle.gain.setTargetAtTime(an ? LAUT : 0, k.currentTime, an ? 1.2 : .15); if (!an) setTimeout(() => { if (!(will && !document.hidden)) k.suspend(); }, 900); };
document.addEventListener('visibilitychange', blende);
const lies = () => { if (will) stimme?.then(p => m.lies(p)).catch(e => console.warn('Ton:', e.message)); };
export const ton = {
  an(ja) { will = ja; if (ja && !k) bauen(); blende(); },
  hell(h) {
    if (h === licht) return; const vorher = licht; licht = h; m?.hell(h);
    if (h < 90) sonneOffen = true; else if (h >= 100 && vorher < 100 && sonneOffen) { sonneOffen = false; m?.sonne(); lies(); } // 1-mal je Sonnenaufgang
  },
  schwelle() { m?.schwelle(); },
  vers() { lies(); },
  pegel() { if (!k) return null; const x = new Float32Array(ohr.fftSize); ohr.getFloatTimeDomainData(x); return +(10 * Math.log10(x.reduce((a, v) => a + v * v, 0) / x.length + 1e-12)).toFixed(1); },
  zustand: () => k ? { lauf: k.state, laut: +alle.gain.value.toFixed(2), licht, dateien: Object.keys(m.klang).length } : 'aus',
};
