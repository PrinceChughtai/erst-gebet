// Mischpult der Klang-Ebenen. ton.js spielt damit.
export const EBENEN = ['heulen', 'wind', 'grollen', 'summen', 'summenhell']; // nur diese Dateien gibt es in toene/. Reihenfolge = Ladefolge, das Duestere zuerst. Heulen (600 bis 1.100 Hz) hoert man auch am Handy-Lautsprecher
// ---- Klang-Drehbuch: eine Zeile je Helligkeit, dazwischen gleitet es ----
const SPALTEN = ['heulen', 'wind', 'filter', 'grollen', 'wasser', 'voegel', 'summen', 'summenhell'];
const BUCH = [ // hell, Heulen, Wind, Wind bis Hz, Grollen, Wasser, Voegel, Summen, helles Summen
  [5,   .37, .22,  420, .17, 0,   0,   0,   0],
  [20,  .43, .28,  540, .20, .03, 0,   0,   0],
  [35,  .47, .29,  800, .16, .34, 0,   .14, 0],
  [50,  .46, .27, 1200, .11, .62, .20, .42, .08],
  [65,  .40, .24, 1700, .05, .80, .55, .62, .34],
  [80,  .24, .21, 2200, 0,   .95, .85, .74, .68],
  [100, .05, .18, 2800, 0,  1.10, 1.1, .80, 1.05],
];
const RAND = .05; // Ueberhang der Schleifen-Dateien
export function stufe(h) {
  let i = 0; while (i < BUCH.length - 2 && h > BUCH[i + 1][0]) i++;
  const a = BUCH[i], b = BUCH[i + 1], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
  return Object.fromEntries(SPALTEN.map((n, j) => [n, a[j + 1] + (b[j + 1] - a[j + 1]) * t]));
}
export function mischung(k, ziel) {
  const regler = (nach, wert = 0) => { const g = k.createGain(); g.gain.value = wert; g.connect(nach); return g; };
  const bett = regler(ziel, 1), aufgang = regler(bett, 1), klang = {}; let jetzt = stufe(5), vorlesen = 0;
  const e = { heulen: regler(bett, jetzt.heulen), wind: regler(bett, jetzt.wind), grollen: regler(bett, jetzt.grollen), wasser: regler(bett), schwall: regler(bett), summen: regler(aufgang), summenhell: regler(aufgang) };
  const filter = k.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = .4; filter.frequency.value = jetzt.filter; filter.connect(e.wind);
  const wasser = k.createGain(); wasser.connect(e.wasser); wasser.connect(e.schwall);
  const ort = { heulen: e.heulen, wind: filter, grollen: e.grollen, wasserlang1: wasser, wasserlang2: wasser, summen: e.summen, summenhell: e.summenhell };
  return {
    klang, vorlesend: () => k.currentTime < vorlesen,
    lade(n, puffer, t = k.currentTime) { // jede Ebene kommt weich dazu, sobald ihre Datei da ist
      klang[n] = puffer; if (!ort[n]) return;
      const weich = regler(ort[n]); weich.gain.setValueAtTime(0, t); weich.gain.linearRampToValueAtTime(1, t + 2.5);
      const seiten = n === 'wasserlang1' ? [[-.4, 0]] : n === 'wasserlang2' ? [[.4, 0]] : [[-.7, 0], [.7, .43]]; // zweimal dieselbe Datei an anderer Stelle = weiter Raum
      for (const [seite, ab] of seiten) { const q = k.createBufferSource(), p = k.createStereoPanner(); q.buffer = puffer; q.loop = true; q.loopStart = RAND; q.loopEnd = puffer.duration - RAND; p.pan.value = seite; q.connect(p).connect(weich); q.start(t, RAND + ab * (puffer.duration - 2 * RAND)); }
    },
    hell(h, t = k.currentTime, traege = .8) {
      jetzt = stufe(h); for (const n of ['heulen', 'wind', 'grollen', 'wasser', 'summen', 'summenhell']) e[n].gain.setTargetAtTime(jetzt[n], t, traege);
      filter.frequency.setTargetAtTime(jetzt.filter, t, traege);
    },
    schwelle(t = k.currentTime) { const g = e.schwall.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.34, t, .7); g.setTargetAtTime(0, t + 3.4, 1.4); }, // eigener Weg, stoert hell() nicht
    sonne(t = k.currentTime) { const g = aufgang.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1.4, t, 1.6); g.setTargetAtTime(1, t + 8, 3); }, // schoenster Moment: die Stimmen gehen einmal auf
    vogel(t = k.currentTime, tempo = 1, seite = 0) {
      if (!klang.voegel || jetzt.voegel < .02) return;
      const q = k.createBufferSource(), g = regler(bett), p = k.createStereoPanner(), d = klang.voegel.duration / tempo, v = jetzt.voegel; q.buffer = klang.voegel; q.playbackRate.value = tempo; p.pan.value = seite;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .6); g.gain.setValueAtTime(v, t + d - 1); g.gain.linearRampToValueAtTime(0, t + d - .1); q.connect(p).connect(g); q.start(t); q.stop(t + d);
    },
    lies(puffer, t = k.currentTime) { // Rezitation: genau 1-mal, unveraendert, an allen Reglern vorbei. Alles andere wird dabei leiser
      if (t < vorlesen) return; vorlesen = t + 1.2 + puffer.duration;
      const g = bett.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.12, t, .4); g.setTargetAtTime(1, vorlesen, 1.2);
      const q = k.createBufferSource(); q.buffer = puffer; q.connect(ziel); q.start(t + 1.2);
    },
  };
}
