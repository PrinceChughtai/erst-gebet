// Serie: Gebete und volle Tage in Folge, dazu Meilensteine. Die Licht-Regel bleibt in regel.js.
/* global Regel */
const STUFEN = { gebete: [5, 10, 25, 50, 100], tage: [1, 3, 7, 14, 21, 40, 100] }; // danach alle 100
export const NULL = { reihe: 0, gebete: 0, maxReihe: 0, maxFolge: 0, festGebete: 0, festTage: 0 }; // fest... = zuletzt gefeierter Meilenstein dieser Serie
const max = Math.max;

export function bete(s) {
  const n = Regel.gebet(s); if (n === s) return s; // Ziel schon erreicht
  return { ...n, reihe: s.reihe + 1, gebete: s.gebete + 1, maxReihe: max(s.maxReihe, s.reihe + 1), maxFolge: max(s.maxFolge, n.folge) };
}
// Pause: Licht und beide Serien bleiben stehen. Sonst reisst die Gebets-Serie, wenn am Tagesende ein Gebet offen ist
export const ende = (s, pause) => pause ? { ...s, heute: 0, dhikr: 0 } : { ...Regel.tagEnde(s), ...(s.heute < s.ziel && { reihe: 0, festGebete: 0, festTage: 0 }) };

export const erreicht = (art, zahl) => [...STUFEN[art].filter(x => x <= zahl), ...Array.from({ length: max(0, Math.floor(zahl / 100) - 1) }, (_, i) => (i + 2) * 100)];
export const naechste = (art, zahl) => STUFEN[art].find(x => x > zahl) ?? (Math.floor(zahl / 100) + 1) * 100;
const hoechste = (art, zahl) => zahl >= 100 ? Math.floor(zahl / 100) * 100 : STUFEN[art].filter(x => x <= zahl).pop() ?? 0;
// Was noch zu feiern ist, 0 = nichts. Je Serie kommt jeder Meilenstein 1-mal
export function faellig(s) { const g = hoechste('gebete', s.reihe), t = hoechste('tage', s.folge); return { gebete: g > s.festGebete ? g : 0, tage: t > s.festTage ? t : 0 }; }
export const gefeiert = s => ({ ...s, festGebete: max(s.festGebete, hoechste('gebete', s.reihe)), festTage: max(s.festTage, hoechste('tage', s.folge)) });

// Umzug von Stand 1. Nur was sicher aus den Daten folgt: Jeder volle Tag der Folge hat ziel Gebete, jeder andere gezaehlte Tag mindestens 1
function ausAlt(s) {
  const teil = s.heute < s.ziel ? s.heute : 0, reihe = s.folge * s.ziel + teil, einzeln = max(0, s.tage - s.folge - (teil ? 1 : 0));
  return gefeiert({ ...s, ...NULL, reihe, gebete: reihe + einzeln, maxReihe: reihe, maxFolge: s.folge }); // schon Erreichtes nicht nachtraeglich feiern
}
export function umzugSerie(d) {
  if (!d.gestern) return { ...d, v: 2, riss: false, s: ausAlt(d.s) };
  const g = ausAlt(d.gestern.s), abend = ende(g, d.gestern.pause), reihe = abend.reihe + d.s.heute; // gestern ist genau bekannt, heute kommt dazu
  return { ...d, v: 2, riss: false, gestern: { ...d.gestern, s: g }, s: gefeiert({ ...d.s, ...NULL, reihe, gebete: g.gebete + d.s.heute, maxReihe: max(g.maxReihe, reihe), maxFolge: max(g.maxFolge, d.s.folge) }) };
}
