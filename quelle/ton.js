// Klang folgt dem Licht: duesterer Wind -> Wasser -> Voegel und Summen -> angekommen. Pegel stehen in mischung.js. Startet nur nach einem Tipp.
// Das iPhone kann den Ton anhalten (Diktat, Anruf) oder nur so tun, als liefe er. Darum prueft wache() die Uhr des Tons, und der naechste Tipp weckt ihn oder baut ihn neu auf
import { EBENEN, mischung } from './mischung.js';
const REZITATION = { vers: 'rezitation', sonne: 'rezitation-hall' }; // Lesung von 51:56: beim Vers ohne Hall (nah), bei Sonnenaufgang mit Hall (weit). Tauschen: die 2 Namen tauschen
const LAUT = .8;
let k, alle, m, ohr, licht = 5, will = false, uhr = 0, stimme = {}, liest = '', wartet = 0, sonneOffen = true, wacht = 0, steht = 0, fehler = '', neubau = 0, testUhr = 0;
const lager = {}, hoerbar = () => will && !document.hidden; // lager = fertige Klaenge, bleiben beim Neu-Aufbau
const merke = (wo, e) => { fehler = `${wo}: ${e?.message || e?.name || e}`; console.warn('Ton:', fehler); };

const hole = n => lager[n] ??= (async () => { const a = await fetch(new URL(`../toene/${n}.wav`, import.meta.url)); if (!a.ok) throw Error(`${n} ${a.status}`); return k.decodeAudioData(await a.arrayBuffer()); })().catch(e => { delete lager[n]; throw e; });
function bauen() {
  k = new (window.AudioContext || window.webkitAudioContext)(); alle = k.createGain(); alle.gain.value = 0; alle.connect(k.destination);
  ohr = k.createAnalyser(); ohr.fftSize = 16384; alle.connect(ohr); // nur zum Messen
  m = mischung(k, alle); m.hell(licht); steht = 0; const meins = k, pult = m;
  k.onstatechange = () => { if (k === meins && k.state === 'suspended' && hoerbar()) wecke(); }; // Unterbrechung vorbei: gleich weiter. Klappt das nicht, holt ihn der naechste Tipp
  stimme.vers = hole(REZITATION.vers); // zuerst, der Vers kommt bald
  const ebenen = (async () => { for (const n of EBENEN) try { const p = await hole(n).catch(e => { if (k !== meins) throw e; return hole(n); }); if (k !== meins) return; pult.lade(n, p); } catch (e) { if (k === meins) merke('Datei', e); } })();
  stimme.sonne = ebenen.then(() => hole(REZITATION.sonne)); for (const p of Object.values(stimme)) p.catch(() => {});
  voegel();
}
function wecke() { const meins = k; k.resume().catch(e => { if (k === meins) merke('Start', e); }); } // am sichersten mitten in einem Tipp
function wache(tipp) { // laeuft die Uhr des Tons wirklich? steht >= 2: der naechste Tipp baut neu auf
  if (wacht) return; const meins = k, t = k.currentTime;
  wacht = setTimeout(() => { wacht = 0; if (k !== meins || !hoerbar()) return; if (k.currentTime > t) { steht = 0; return; } steht = k.state === 'running' ? 2 : steht + tipp; fehler = `Uhr steht (${k.state})`; }, 1200);
}
function baueNeu() { const alt = k, rest = m.vorlesend() ? liest : ''; clearTimeout(wacht); wacht = 0; neubau++; bauen(); alt.onstatechange = null; alt.close().catch(() => {}); if (rest) lies(rest); } // eine Lesung, die niemand hoerte, beginnt von vorn
function voegel() {
  clearTimeout(uhr); uhr = setTimeout(voegel, 4500 + Math.random() * 7000);
  if (hoerbar()) m.vogel(k.currentTime, .94 + Math.random() * .12, Math.random() * 1.4 - .7);
}
const blende = tipp => { if (!k) return; const an = hoerbar(); if (an) { wecke(); wache(tipp); } alle.gain.cancelScheduledValues(k.currentTime); alle.gain.setTargetAtTime(an ? LAUT : 0, k.currentTime, an ? 1.2 : .15); if (!an) setTimeout(() => { if (!hoerbar()) k.suspend().catch(() => {}); }, 900); };
document.addEventListener('visibilitychange', () => blende(0));
async function lies(ort) { // liest immer zu Ende. Faellt der andere Ort in die laufende Lesung, wartet er, bis sie fertig ist
  if (!will) return;
  try {
    const p = await stimme[ort]; if (!p) return;
    if (!m.vorlesend()) { liest = ort; m.lies(p); return; }
    if (liest !== ort) { clearTimeout(wartet); wartet = setTimeout(() => { if ((ort === 'sonne') === (licht >= 100)) lies(ort); }, 1000); }
  } catch (e) { merke('Lesung', e); }
}
export const ton = {
  an(ja) { will = ja; if (ja && !k) bauen(); blende(1); }, // nur aus einem Tipp heraus aufrufen
  tipp() { const tot = k && steht >= 2; if (tot) baueNeu(); if (tot || !k || !will || k.state !== 'running') this.an(true); else wache(1); }, // bei jedem Tipp, solange Ton an ist
  hell(h) {
    if (h === licht) return; const vorher = licht; licht = h; m?.hell(h);
    if (h < 90) sonneOffen = true; else if (h >= 100 && vorher < 100 && sonneOffen) { sonneOffen = false; m?.sonne(); lies('sonne'); } // 1-mal je Sonnenaufgang
  },
  schwelle() { m?.schwelle(); },
  vers() { lies('vers'); },
  pegel() { if (!k) return null; const x = new Float32Array(ohr.fftSize); ohr.getFloatTimeDomainData(x); return +(10 * Math.log10(x.reduce((a, v) => a + v * v, 0) / x.length + 1e-12)).toFixed(1); },
  zustand: () => k ? { lauf: k.state, laut: +alle.gain.value.toFixed(2), licht, dateien: Object.keys(m.klang).length, liest: m.vorlesend() ? liest : '' } : 'aus',
  anzeige: () => ({ an: will, lauf: k?.state || 'aus', uhr: k?.currentTime || 0, rate: k?.sampleRate || 0, dateien: k ? Object.keys(m.klang).length : 0, alle: EBENEN.length, neubau, fehler, sitzung: navigator.audioSession ? `${navigator.audioSession.type} ${navigator.audioSession.state || ''}`.trim() : 'unbekannt' }), // nur fuer ?test=1
  test(immer) { // Testton, 1 Sekunde, an allen Reglern vorbei. immer = auch bei stummem iPhone, nur waehrend dieses Tons
    const s = navigator.audioSession; if (immer) { if (s) s.type = 'playback'; else fehler = 'Dieses Handy kennt „auch bei stumm“ nicht'; }
    if (!k) bauen(); wecke(); const o = k.createOscillator(), g = k.createGain(), t = k.currentTime + .1; o.frequency.value = 880; g.gain.value = .25; o.connect(g).connect(k.destination); o.start(t); o.stop(t + 1);
    clearTimeout(testUhr); testUhr = setTimeout(() => { if (s) s.type = 'auto'; if (!hoerbar()) k.suspend().catch(() => {}); }, 2200);
  },
};
