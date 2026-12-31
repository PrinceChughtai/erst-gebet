// Speicher und echte Tage. Alles bleibt auf diesem Geraet (IndexedDB). Die Licht-Regel selbst steht in regel.js.
/* global Regel */ // kommt aus regel.js
import { bete, ende, NULL, umzugSerie } from './serie.js';
const APP = 'erst-gebet', V = 5; // V = Aufbau des Stands. Bei neuem Aufbau: V + 1 und unten einen Schritt in UMZUG
const umzugOrte = d => ({ ...d, v: 3, liste: [], s: { ...d.s, dhikr: 0 }, gestern: d.gestern && { ...d.gestern, s: { ...d.gestern.s, dhikr: 0 } } });
const umzugWann = d => ({ ...d, v: 4, liste: d.liste.map(e => ({ ...e, takt: 'taeglich', zeit: 'egal' })) });
// Dhikr-Liste ab dem ersten Oeffnen: nur Namen, ohne Zahl. Feste id, denn der Umzug laeuft bei jedem Lesen, bis der Stand neu geschrieben ist
export const vorgabe = () => [['morgenadhkar', 'Morgen-Adhkar', 'morgens'], ['astaghfirullah', 'Astaghfirullah'], ['lailahaillallah', 'La ilaha illAllah'], ['salawat', 'Salawat'], ['abendadhkar', 'Abend-Adhkar', 'abends']].map(([id, text, zeit = 'egal']) => ({ id, text, ziel: null, takt: 'taeglich', zeit }));
const umzugVorgabe = d => ({ ...d, v: 5, liste: d.liste.length ? d.liste : vorgabe(), zielKoran: 12 }); // 12 = das feste Ziel bis Stand 4. Wer neu beginnt, startet bei 1
const UMZUG = { 1: umzugSerie, 2: umzugOrte, 3: umzugWann, 4: umzugVorgabe }; // { 1: … } bringt Stand 1 auf Stand 2. Alte Schritte nie entfernen
export function umzug(d, schritte = UMZUG, ziel = V) {
  while (d.v < ziel) d = schritte[d.v](d);
  if (d.v !== ziel) throw Error('Stand ist neuer als die App');
  return d;
}
export const tagVon = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // Ortszeit
const nr = tag => { const [j, m, t] = tag.split('-').map(Number); return Date.UTC(j, m - 1, t) / 864e5; }; // ganze Tage, Sommerzeit egal

// start = "Ab wann zaehlst du?". Er bewegt nur die Tageszahl. Gebete, Licht und Folge beginnen immer heute, darum gestern: null
export const beginn = ({ name = '', warum = '', ton = true, s, start }, heute) => ({ v: V, name, warum, ton, s: { ...NULL, ...s }, start: start && start < heute ? start : heute, tag: heute, pause: false, gestern: null, riss: false, liste: vorgabe(), zielKoran: 1 }); // zielKoran = Verse am Tag, liste = Dhikr-Liste [{ id, text, ziel, takt, zeit }], ziel null = nur abhaken, riss = Serie gerissen, der Satz dazu steht noch aus
export const vortag = tag => new Date((nr(tag) - 1) * 864e5).toISOString().slice(0, 10);
export const montag = tag => new Date((nr(tag) - (nr(tag) + 3) % 7) * 864e5).toISOString().slice(0, 10); // Woche = Montag bis Sonntag. Tag 0 war ein Donnerstag
export const tagZahl = (d, heute) => Math.max(1, nr(heute) - nr(d.start) + 1);

// Holt alle vergangenen Tage nach. gestern = Stand am Abend des letzten Tages, vor dem Abzug (zum Nachtragen)
export function nachrechnen(d, heute) {
  const n = nr(heute) - nr(d.tag);
  if (n < -1) return { ...d, tag: heute, gestern: null }; // Uhr war falsch gestellt
  if (n <= 0) return d; // gleicher Tag oder Reise nach Westen
  let s = d.s, abend = s;
  for (let i = 0; i < Math.min(n, 5000); i++) { abend = s; s = ende(s, d.pause); }
  return { ...d, s, tag: heute, gestern: { s: abend, pause: d.pause }, riss: d.riss || (d.s.reihe > 0 && !s.reihe) };
}
export const gebet = (d, heute) => { d = nachrechnen(d, heute); return d.pause ? d : { ...d, s: bete(d.s) }; };
export const pause = (d, an, heute) => ({ ...nachrechnen(d, heute), pause: an });
export const offenGestern = d => d.gestern ? d.gestern.s.ziel - d.gestern.s.heute : 0;
export function nachtragen(d, heute) {
  d = nachrechnen(d, heute);
  if (!offenGestern(d)) return d;
  const abend = bete(d.gestern.s);
  let s = ende(abend, d.gestern.pause);
  for (let i = 0; i < d.s.heute; i++) s = bete(s); // die Gebete von heute noch einmal obendrauf
  s = Regel.dhikr(s, d.s.dhikr);
  s = { ...s, festGebete: Math.max(s.festGebete, d.s.festGebete), festTage: Math.max(s.festTage, d.s.festTage) }; // heute Gefeiertes nicht noch einmal
  return { ...d, s, gestern: { ...d.gestern, s: abend }, riss: false };
}

// Haken ohne Zahl: 1 Tipp Licht. plus und tipp merken, was er wirklich gab, damit das Zuruecknehmen genau das wieder nimmt
export function hakeAb(s, pause) { const n = pause ? s : Regel.dhikr(s, 1); return { s: n, plus: Math.round((n.licht - s.licht) * 1e6) / 1e6, tipp: n.dhikr - s.dhikr }; }
export function nimmZurueck(d, tag, { plus, tipp }) { // tag = Tag des Hakens. Auch in der Pause, sonst liesse sich Licht sammeln
  if (!(plus >= 0 && plus <= .1)) return d; // gezaehlte Tipps haben kein plus, dort bleibt das Licht
  const ab = s => ({ ...s, licht: s.licht > 95 ? s.licht : Math.max(5, Math.round((s.licht - plus) * 1e6) / 1e6) }); // ueber 95 kommt nichts vom Dhikr
  const s = ab(d.s); if (tag === d.tag) return { ...d, s: { ...s, dhikr: Math.max(0, s.dhikr - (tipp === 1 ? 1 : 0)) } };
  return { ...d, s, gestern: d.gestern && { ...d.gestern, s: ab(d.gestern.s) } }; // sonst braechte das Nachtragen das Plus zurueck
}

// ---- Sichern und Laden als Datei ----
const istTag = t => /^\d{4}-\d\d-\d\d$/.test(t) && new Date(t + 'T00:00:00Z').toISOString().slice(0, 10) === t;
function pruefeStand(s) {
  const ganz = (x, von, bis) => { if (!Number.isInteger(x) || x < von || x > bis) throw Error('Zahl'); return x; };
  if (!s || !Number.isFinite(s.licht) || s.licht < 5 || s.licht > 100) throw Error('Licht');
  const ziel = ganz(s.ziel, 1, 5);
  return { licht: s.licht, ziel, heute: ganz(s.heute, 0, ziel), folge: ganz(s.folge, 0, 1e6), tage: ganz(s.tage, 0, 1e6), hasanat: ganz(s.hasanat, 0, 1e12), dhikr: ganz(s.dhikr, 0, 20), ...Object.fromEntries(Object.keys(NULL).map(k => [k, ganz(s[k], 0, 1e7)])) };
}
// ---- Dhikr-Liste: eigene Datei, zum Bearbeiten am PC. Alle Texte schreibt der Nutzer ----
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const TAKT = ['taeglich', 'woechentlich'], ZEIT = ['egal', 'morgens', 'abends'];
function pruefeListe(l) {
  if (!Array.isArray(l) || l.length > 500) throw Error('Liste'); const da = new Set();
  return l.map(e => {
    const text = typeof e?.text === 'string' ? e.text.trim() : ''; if (!text || text.length > 2000 || (e.ziel !== null && !(Number.isInteger(e.ziel) && e.ziel >= 1 && e.ziel <= 100000))) throw Error('Dhikr');
    const takt = e.takt ?? 'taeglich', zeit = e.zeit ?? 'egal'; if (!TAKT.includes(takt) || !ZEIT.includes(zeit)) throw Error('Wann'); // alte Dateien haben beides nicht
    const id = typeof e.id === 'string' && /^[a-z0-9]{1,40}$/.test(e.id) && !da.has(e.id) ? e.id : neueId(); da.add(id); return { id, text, ziel: e.ziel, takt, zeit };
  });
}
export const neuerEintrag = (text, ziel, takt, zeit) => pruefeListe([{ text, ziel, takt, zeit }])[0];
export const listePacken = liste => JSON.stringify({ app: APP + '-dhikr', liste }, null, 1);
export function listeAuspacken(text) { const x = JSON.parse(text.replace(/^\uFEFF/, '')); if (x?.app !== APP + '-dhikr') throw Error('Datei'); return pruefeListe(x.liste); }
export function mische(alt, neu) { // Gleiche Eintraege aendern, neue anhaengen, nie einen entfernen
  const l = [...alt];
  for (const n of neu) { const i = l.findIndex(e => e.id === n.id || e.text === n.text); if (i < 0) l.push(n); else l[i] = { ...n, id: l[i].id }; }
  return pruefeListe(l);
}
export function pruefe(d) {
  if (!d || typeof d.name !== 'string' || typeof d.warum !== 'string') throw Error('Text');
  if (!istTag(d.tag) || !istTag(d.start)) throw Error('Tag');
  if (!Number.isInteger(d.zielKoran) || d.zielKoran < 1 || d.zielKoran > 9999) throw Error('Ziel');
  return { v: V, name: d.name.slice(0, 24), warum: d.warum.slice(0, 200), ton: d.ton !== false, s: pruefeStand(d.s), start: d.start < d.tag ? d.start : d.tag, tag: d.tag, pause: d.pause === true, gestern: d.gestern ? { s: pruefeStand(d.gestern.s), pause: d.gestern.pause === true } : null, riss: d.riss === true, liste: pruefeListe(d.liste), zielKoran: d.zielKoran };
}
// eintraege: Liste aus { tag, art, wert }. Je Tag und Art gibt es genau 1 Eintrag, mehrere Werte liegen als Liste in wert
export const packen = (stand, eintraege = []) => JSON.stringify({ app: APP, stand, eintraege }, null, 1);
export function auspacken(text) {
  const x = JSON.parse(text);
  if (x?.app !== APP || !Array.isArray(x.eintraege) || !Number.isInteger(x.stand?.v)) throw Error('Datei');
  return { stand: pruefe(umzug(x.stand)), eintraege: x.eintraege.map(e => { if (!istTag(e?.tag) || typeof e.art !== 'string' || !e.art || e.wert === undefined) throw Error('Eintrag'); return { tag: e.tag, art: e.art, wert: e.wert }; }) };
}

// ---- Ablage. Im Testmodus eine eigene Datenbank im Arbeitsspeicher, nie die echten Daten ----
// Zwei Faecher: daten (stand, hinweis-weg) und eintraege (Schluessel [tag, art]; koran = Zahl, schritte = { handy, dazu } (bis Runde 4 eine Zahl), abend = { satz, minuten }, dhikr = { id: { n, ziel, text } }, bei Haken ohne Zahl dazu plus und tipp).
// Eine neue Art braucht keinen Umbau. Neue Faecher: DB + 1 und in baue() einen Schritt anhaengen. Dort nie etwas loeschen.
// Fehler beim Lesen heisst NICHT leer: dann nie neu anfangen und nie schreiben.
const DB = 1;
function baue(db, von) {
  if (von < 1) { db.createObjectStore('daten'); db.createObjectStore('eintraege', { keyPath: ['tag', 'art'] }).createIndex('art', 'art'); }
}
export function ablage(test) {
  if (test) {
    const m = new Map(), e = new Map(), k = structuredClone;
    return { lies: async s => k(m.get(s)), schreib: async (s, w) => { m.set(s, k(w)); }, eintrag: async (tag, art, wert) => { e.set(tag + art, k({ tag, art, wert })); }, eintraege: async () => k([...e.values()]), vonTag: async (tag, bis = tag) => k([...e.values()].filter(x => x.tag >= tag && x.tag <= bis)), beides: async (stand, ...l) => { m.set('stand', k(stand)); l.forEach(x => e.set(x.tag + x.art, k(x))); },
      ersetze: async (stand, liste) => { m.set('stand', k(stand)); e.clear(); liste.forEach(x => e.set(x.tag + x.art, k(x))); }, leere: async () => { m.clear(); e.clear(); } };
  }
  // Jedes Mal neu oeffnen: iPhones trennen die Verbindung im Hintergrund
  const tu = (art, fn) => new Promise((gut, schlecht) => {
    const o = indexedDB.open(APP, DB);
    o.onupgradeneeded = e => baue(o.result, e.oldVersion);
    o.onerror = () => schlecht(o.error);
    o.onsuccess = () => {
      const db = o.result; let t, r;
      try { t = db.transaction(['daten', 'eintraege'], art); r = fn(t.objectStore('daten'), t.objectStore('eintraege')); } catch (e) { db.close(); schlecht(e); return; }
      t.oncomplete = () => { db.close(); gut(r?.result); };
      t.onabort = () => { db.close(); schlecht(t.error); };
    };
  });
  return {
    lies: k => tu('readonly', d => d.get(k)), schreib: (k, w) => tu('readwrite', d => d.put(w, k)),
    eintrag: (tag, art, wert) => tu('readwrite', (d, e) => e.put({ tag, art, wert })), eintraege: () => tu('readonly', (d, e) => e.getAll()),
    vonTag: (tag, bis = tag) => tu('readonly', (d, e) => e.getAll(IDBKeyRange.bound([tag], [bis, []]))), beides: (stand, ...l) => tu('readwrite', (d, e) => { d.put(stand, 'stand'); l.forEach(x => e.put(x)); }), // Licht und Zaehler zusammen oder gar nicht
    ersetze: (stand, liste) => tu('readwrite', (d, e) => { d.put(stand, 'stand'); e.clear(); liste.forEach(x => e.put(x)); }), // alles oder nichts
    leere: () => tu('readwrite', (d, e) => { d.clear(); e.clear(); }),
  };
}
