// Ablauf: Ankunft, Name, Frage, Vers, Start-Zahl mit Startdatum, dann jeden Tag 1 Knopf. Der Stand liegt nur auf diesem Geraet (speicher.js).
import { bauWelt } from './welt.js';
import { ton } from './ton.js';
import * as S from './speicher.js';
import { installHinweis, offline } from './installieren.js';
import { bete, ende, erreicht, faellig, gefeiert, naechste } from './serie.js';
import { flamme, kraft } from './flamme.js';
import { lesen, tagesweg } from './tagesweg.js';
import { weglicht } from './weglicht.js';

/* global Regel */ // kommt aus regel.js
const $ = id => document.getElementById(id);
const TEST = new URLSearchParams(location.search).get('test') === '1'; // Testleiste und eigener Speicher, echte Daten bleiben unberuehrt
const A = S.ablage(TEST), heute = () => S.tagVon();
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const zahl = x => x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
const neu = () => ({ schritt: 'ankunft', name: '', warum: '', ton: true, ziel: 5 });
const LEER = { tag: '', heute: lesen(), gestern: lesen(), woche: {} };
let Z = neu(), d = null, T = LEER, W, frei = false; // frei erst, wenn die Welt da ist. Z = was gerade zu sehen ist, d = gespeicherter Stand (null = noch nicht eingerichtet), T = Eintraege von heute und gestern, woche = Dhikr seit Montag ohne heute

// ---- Bewegung ueber Zeit, laeuft im Takt der Welt ----
const spuren = new Map();
const weich = t => t * t * (3 - 2 * t);
function gleite(name, ms, fn, dann) { spuren.set(name, { t: 0, ms: Math.max(1, ms), fn, dann }); }
function jedesBild(s) {
  for (const [n, a] of spuren) { a.t = Math.min(1, a.t + s * 1000 / a.ms); a.fn(a.t); if (a.t === 1 && spuren.get(n) === a) { spuren.delete(n); a.dann?.(); } }
  const [x, y] = W.punkt(); $('amlicht').style.transform = `translate(${x.toFixed(1)}px,${(y + 24).toFixed(1)}px)`;
  brenne(s);
}
const heben = (auf, ms = 2600) => { const von = W.z.heben; gleite('heben', ruhig ? 1 : ms, t => W.z.heben = von + (auf - von) * weich(t)); };
let uhren = []; const spaeter = (ms, fn) => uhren.push(setTimeout(fn, ms)), uhrenAus = () => { uhren.forEach(clearTimeout); uhren = []; };

// ---- Speichern: immer den neuesten Stand lesen, aendern, schreiben. Nacheinander, damit nichts verloren geht ----
const lade = async () => { const x = await A.lies('stand'); return x && S.nachrechnen(S.umzug(x), heute()); };
let kette = Promise.resolve();
const reihe = (fn, text) => kette = kette.then(fn).catch(e => { console.warn('Speicher:', e?.message || e); if (text) meldung(text); return false; });
const vomTag = (l, tag) => lesen(l.filter(e => e.tag === tag));
const holeTag = async tag => {
  const mo = S.montag(tag), g = S.vortag(tag), l = await A.vonTag(mo < g ? mo : g, tag), woche = {};
  for (const e of l) if (e.art === 'dhikr' && e.tag >= mo && e.tag < tag) for (const [id, x] of Object.entries(lesen([e]).dhikr)) woche[id] = (woche[id] || 0) + x.n;
  return { tag, heute: vomTag(l, tag), gestern: vomTag(l, g), woche };
};
const setzD = async x => { d = x; if (T.tag !== x.tag) T = await holeTag(x.tag); };
const FEHLT = 'Das ließ sich nicht speichern. Versuch es noch einmal.';
const aendere = fn => reihe(async () => {
  const x = await lade(); if (!x) { location.reload(); return false; } // in einem anderen Fenster geloescht
  const n = fn(x); if (n !== x) await A.schreib('stand', n); await setzD(n); weg?.zeige(); return true;
}, FEHLT);
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const frisch = () => reihe(async () => { // neuer Tag oder Aenderung in einem anderen Fenster
  if (!d || !frei) return; const x = await lade(); if (!x) return location.reload(); const t = await holeTag(x.tag);
  if (!frei) return; const neuT = !gleich(t, T), neuD = !gleich(x, d); d = x; T = t; // !frei: waehrend des Lesens kam ein Gebet dazwischen
  if (neuD) { ruhe(); stand(); zaehle(d.s.licht); rissSatz(); } else if (neuT) weg.zeige();
});
// ---- Orte: Eintraege des Tages. Der Tag ist der des Stands, wie beim Gebet ----
let weg, wegHell; const offen = new Map(); // offen = getippt, aber noch nicht gespeichert
const trage = (art, fn) => reihe(async () => {
  const x = await lade(); if (!x) { location.reload(); return false; }
  const da = (await A.vonTag(x.tag)).find(e => e.art === art)?.wert; await A.eintrag(x.tag, art, fn(da)); d = x; T = await holeTag(x.tag); stand(); return true;
}, FEHLT);
function zaehlen(id, n) { // sofort zeigen, dann speichern. Schnelle Tipps gehen zusammen in 1 Schreiben
  offen.set(id, (offen.get(id) || 0) + n); weg.zeige();
  reihe(async () => {
    const teil = new Map(offen); if (!teil.size) return; const x = await lade(); if (!x) return location.reload();
    const { heute: { dhikr: w }, woche } = await holeTag(x.tag); let s = x.s;
    for (const [i, k] of teil) { const e = x.liste.find(e => e.id === i); if (!e) continue;
      const da = w[i]?.n || 0, basis = { ...w[i], n: da + k, ziel: e.ziel, text: e.text };
      if (e.ziel !== null) { w[i] = basis; if (!x.pause) s = Regel.dhikr(s, k); }
      else if (!da && !(e.takt === 'woechentlich' && woche[i])) { const h = S.hakeAb(s, x.pause); s = h.s; w[i] = { ...basis, n: 1, plus: h.plus, tipp: h.tipp }; } // schon abgehakt, auch in einem anderen Fenster: zaehlt nie doppelt
    }
    const neu = { ...x, s }; await A.beides(neu, { tag: x.tag, art: 'dhikr', wert: w });
    const t = await holeTag(x.tag); for (const [i, k] of teil) { const r = offen.get(i) - k; if (r) offen.set(i, r); else offen.delete(i); }
    d = neu; T = t; stand(); zaehle(d.s.licht);
  }, FEHLT);
}
const zurueck = id => reihe(async () => { // Eintrag auf 0. Woechentlich: an jedem Tag der Woche, an dem etwas steht
  let x = await lade(); if (!x) { location.reload(); return false; }
  const e = x.liste.find(e => e.id === id), l = [];
  for (const t of await A.vonTag(e?.takt === 'woechentlich' ? S.montag(x.tag) : x.tag, x.tag)) if (t.art === 'dhikr') { const { [id]: weg_, ...rest } = lesen([t]).dhikr; if (weg_) { x = S.nimmZurueck(x, t.tag, weg_); l.push({ ...t, wert: rest }); } }
  if (l.length) await A.beides(x, ...l); d = x; T = await holeTag(x.tag); stand(); zaehle(d.s.licht); return true;
}, FEHLT);
const insgesamt = async id => { let summe = 0, tage = 0; for (const e of await A.eintraege()) if (e.art === 'dhikr') { const n = lesen([e]).dhikr[id]?.n; if (n) { summe += n; tage++; } } return { summe, tage }; };
document.addEventListener('visibilitychange', () => { if (!document.hidden) frisch(); });
setInterval(() => { if (d && !document.hidden && heute() !== d.tag) frisch(); }, 30000);

// ---- Anzeige ----
let meldeUhr;
function meldung(text) { for (const n of ['meldung', 'mehr-meldung']) $(n).textContent = text; $('meldung').classList.add('an'); clearTimeout(meldeUhr); meldeUhr = setTimeout(() => $('meldung').classList.remove('an'), 6000); }
function hell(h, anzeige = h) {
  W.z.hell = h; $('prozent').textContent = zahl(anzeige); document.body.classList.toggle('tag', h >= 76 && Z.schritt === 'welt');
  $('regler').value = h; $('reglerwert').textContent = Math.round(h) + ' %'; ton.hell(h);
}
function stand() {
  if (!d) return;
  const { s } = d, fertig = s.heute >= s.ziel;
  $('zaehler').textContent = `Tag ${S.tagZahl(d, heute()).toLocaleString('de-DE')} · ca. ${s.hasanat.toLocaleString('de-DE')} Hasanat`;
  $('flamme-zahl').textContent = s.reihe.toLocaleString('de-DE'); $('flamme').setAttribute('aria-label', `Deine Serie: ${worte('gebete', s.reihe)}, ${worte('tage', s.folge)}. Öffnen`); erfolge(s);
  $('mehr-tage').textContent = `Du zählst seit dem ${d.start.split('-').reverse().join('.')}. Insgesamt: ${s.tage}. In Folge: ${s.folge}. Ein Tag zählt insgesamt, wenn du mindestens 1 Gebet einträgst. In Folge zählt er, wenn du dein Ziel erreichst.`;
  $('heute').textContent = d.pause ? 'Pause. Dein Licht bleibt stehen.' : `${s.heute} von ${s.ziel} heute` + (s.ziel < 5 ? '. Das Ziel sind alle 5.' : '');
  $('gebetet').hidden = fertig || d.pause; $('pause-ende').hidden = !d.pause; $('m-pause').textContent = d.pause ? 'Pause beenden' : 'Pause machen';
  const offen = S.offenGestern(d); $('m-gestern').hidden = !offen; $('m-gestern').textContent = `1 Gebet von gestern nachtragen (${offen} offen)`;
  weg?.zeige();
}
// ---- Serie: Flamme, Meilensteine, Erreichtes ----
const f1 = flamme($('flamme-bild'), 28, 40), f2 = flamme($('feier-bild'), 60, 84); let brennt = 0, gemalt = '';
function brenne(s) { // im Takt der Welt. Bei "Bewegung reduzieren" nur 1 Bild je Serie
  if (!d || $('oben').hidden) return;
  const gross = $('feier').classList.contains('an'), k = kraft(d.s.reihe), jetzt = `${d.s.reihe} ${gross}`;
  if (ruhig) { if (jetzt === gemalt) return; brennt = 2; } else brennt += s;
  gemalt = jetzt; f1(brennt, k); if (gross) f2(brennt + 5, Math.max(.75, k));
}
const EINHEIT = { gebete: ['Gebet in Folge', 'Gebete in Folge'], tage: ['voller Tag', 'volle Tage in Folge'] }, tausend = n => n.toLocaleString('de-DE');
const einheit = (art, n) => EINHEIT[art][+(n !== 1)], worte = (art, n) => `${tausend(n)} ${einheit(art, n)}`;
const bau = (art, klasse, text = '') => { const e = document.createElement(art); e.className = klasse; e.textContent = text; return e; };
let feierUhr, feierDann;
function feiere(neu, dann) { // 1 Pop-up, auch wenn 2 Meilensteine zusammenfallen
  const da = ['gebete', 'tage'].filter(a => neu[a]); if (!da.length) { dann?.(); return; }
  feierDann = dann; $('feier-text').replaceChildren(...da.map(a => { const p = bau('p', ''); p.append(bau('b', '', tausend(neu[a])), ' ' + einheit(a, neu[a])); return p; }));
  $('feier').classList.add('an'); document.body.classList.add('feiert'); clearTimeout(feierUhr); feierUhr = setTimeout(feierEnde, 4300);
}
function feierEnde() { if (!$('feier').classList.contains('an')) return; clearTimeout(feierUhr); $('feier').classList.remove('an'); document.body.classList.remove('feiert'); const f = feierDann; feierDann = null; f?.(); }
$('feier').addEventListener('click', feierEnde);
async function feiereOffenes() { // nach dem Nachtragen, sobald der Dialog zu ist
  let neu = {}; if (!d || !Object.values(faellig(d.s)).some(Boolean)) return;
  if (await aendere(x => { neu = faellig(x.s); return { ...x, s: gefeiert(x.s) }; })) feiere(neu);
}
function erfolge(s) {
  const teil = (art, jetzt, laengste) => {
    const ziel = naechste(art, jetzt), e = bau('div', 'serie'), kopf = bau('p', 'kopf'), balken = bau('div', 'balken'), voll = bau('i', '');
    kopf.append(bau('b', '', tausend(jetzt)), ' ' + einheit(art, jetzt)); voll.style.width = jetzt / ziel * 100 + '%'; balken.append(voll);
    const marken = bau('p', 'marken'); for (const m of erreicht(art, laengste).slice(-9)) marken.append(bau('span', '', tausend(m)));
    e.append(kopf, balken, bau('small', '', `Nächster Meilenstein: ${tausend(ziel)}. Längste Serie: ${tausend(laengste)}.`)); if (marken.childNodes.length) { marken.prepend('Erreicht: '); e.append(marken); }
    return e;
  };
  $('erfolge').replaceChildren(teil('gebete', s.reihe, s.maxReihe), teil('tage', s.folge, s.maxFolge), bau('p', 'gesamt', `Gebete gesamt: ${tausend(s.gebete)}`));
}
function rissSatz() {
  if (!d?.riss) return;
  const n = d.s.gebete; uhrenAus(); $('hinweis').classList.remove('an');
  meldung(`Heute beginnt eine neue Serie, und ${n === 1 ? 'dein 1 Gebet bleibt' : `deine ${tausend(n)} Gebete bleiben`}.`); aendere(x => ({ ...x, riss: false }));
}
function zeige(schritt) {
  Z.schritt = schritt;
  for (const n of ['name', 'warum', 'vers', 'gebete']) $('s-' + n).hidden = n !== schritt;
  const welt = schritt === 'welt', da = schritt !== 'ankunft' && schritt !== 'name';
  $('unten').hidden = $('oben').hidden = $('prozent').hidden = $('leiste').hidden = !welt; if (!welt) $('feld').hidden = true; $('test').hidden = !(welt && TEST); $('amlicht').hidden = !da;
  $('wer').textContent = Z.name || 'dein Licht'; $('worte').textContent = Z.warum ? `Du sagst: „${Z.warum}“` : ''; $('worte').hidden = !Z.warum;
  $('welt').style.pointerEvents = welt ? '' : 'none'; welt ? weg.gehe('wiese', true) : heben(.25); hell(d ? d.s.licht : 5); stand();
  if (schritt === 'name') $('name').focus({ preventScroll: true }); // bei „Warum“ keine Tastatur: 3 Antworten stehen zum Antippen da
  if (schritt === 'gebete') $('start').value = $('start').max = heute();
  if (welt) { spaeter(1800, () => $('hinweis').classList.add('an')); spaeter(8500, () => $('hinweis').classList.remove('an')); }
}
// Zahl laeuft in 0,1er-Schritten, die Welt folgt weich
let nachZahl = null; // was nach der laufenden Zahl kommt. Ein Dhikr-Tipp waehrend des Gebets darf es nicht verschlucken
function zaehle(bis, dann) {
  if (dann) nachZahl = dann; const fertig = () => { const f = nachZahl; nachZahl = null; f?.(); };
  const von = W.z.hell, n = Math.round(Math.abs(bis - von) * 10), v = Math.sign(bis - von);
  if (!n) { spuren.delete('zahl'); hell(bis); fertig(); return; }
  gleite('zahl', Math.min(n * 70, 4000), t => hell(von + (bis - von) * t, t === 1 ? bis : von + v * Math.floor(t * n) / 10), fertig);
}
function ruhe() { uhrenAus(); nachZahl = null; $('weg').classList.remove('an'); $('weg').textContent = ''; $('hinweis').classList.remove('an'); document.body.classList.remove('still'); frei = true; }

function ankunft() {
  ruhe(); spuren.clear(); d = null; T = LEER; offen.clear(); wegHell(0, 0, false); Z = { ...neu(), ton: Z.ton }; $('name').value = $('warum').value = ''; $('s-warum').classList.remove('schreibt');
  W.z.welle = 0; W.ort('wiese', true); zeige('ankunft'); spuren.delete('heben'); W.z.heben = .25; W.z.ankunft = 0;
  gleite('ankunft', ruhig ? 600 : 7000, t => W.z.ankunft = ruhig ? 1 : weich(t), () => { zeige('name'); offline(); });
}
function hinein() { Z = { ...Z, name: d.name, warum: d.warum, ton: d.ton }; $('ton').setAttribute('aria-pressed', Z.ton); zeige('welt'); rissSatz(); }
const einrichten = start => reihe(async () => {
  const da = await lade(); // schon in einem anderen Fenster eingerichtet? Dann nie ueberschreiben
  if (da) d = da; else { const n = S.beginn({ name: Z.name, warum: Z.warum, ton: Z.ton, s: Regel.neu(Z.ziel), start }, heute()); await A.schreib('stand', n); d = n; } T = await holeTag(d.tag);
  if (!TEST) navigator.storage?.persist?.().catch(() => {});
  hinein();
}, 'Das ließ sich nicht speichern. Versuch es noch einmal.');
async function gebetet() {
  if (!frei || !d || d.pause) return;
  frei = false; let neues = false, fest = {}; document.body.classList.add('still'); // sofort sichtbar, dass der Tipp ankam
  await aendere(x => { const n = S.gebet(x, heute()); neues = n.s.heute > x.s.heute; if (!neues) return n; fest = faellig(n.s); return { ...n, s: gefeiert(n.s), riss: false }; }); // erst sicher speichern, dann feiern
  if (!neues || !d) { ruhe(); if (d) { stand(); zaehle(d.s.licht); } return; }
  uhrenAus(); $('hinweis').classList.remove('an'); ton.schwelle();
  if (!ruhig) gleite('welle', 4200, t => W.z.welle = t === 1 ? 0 : 1 - (1 - t) ** 1.6);
  zaehle(d.s.licht, () => { stand(); feiere(fest, () => { $('weg').textContent = 'Leg es weg.'; $('weg').classList.add('an'); spaeter(7000, ruhe); }); });
}
async function setze(fn) { if (!await aendere(fn)) return; ruhe(); spuren.delete('zahl'); stand(); zaehle(d.s.licht); }

// ---- Knoepfe ----
const weiter = (id, feld, fn) => $(id).querySelector('form').addEventListener('submit', e => { e.preventDefault(); ton.an(Z.ton); $(feld).blur(); fn($(feld).value.trim()); });
weiter('s-name', 'name', v => { Z.name = v; zeige('warum'); });
const antwort = v => { Z.warum = v; zeige('vers'); ton.vers(); };
weiter('s-warum', 'warum', antwort);
$('antworten').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') { ton.an(Z.ton); antwort(e.target.textContent); } });
$('warum').addEventListener('focus', () => $('s-warum').classList.add('schreibt')); // beim Schreiben gehen die Antworten weg, sonst liegt das Feld unter der Tastatur
$('warum').addEventListener('blur', () => setTimeout(() => $('s-warum').classList.toggle('schreibt', !!$('warum').value || document.activeElement === $('warum')), 300)); // spaeter, sonst rutscht „Weiter“ unter dem Tipp weg
$('warum').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit(); } });
$('vers-weiter').addEventListener('click', () => zeige('gebete'));
document.querySelector('.zahlen').addEventListener('click', e => { const n = +e.target.textContent; if (e.target.tagName === 'BUTTON' && n && $('start').reportValidity()) { Z.ziel = n; einrichten($('start').value); } }); // Datum leer = heute
$('gebetet').addEventListener('click', gebetet);
// Nach dem Oeffnen darf erst ein Tipp den Ton starten. Auch nach einer Unterbrechung (Diktat, Anruf) holt ihn der naechste Tipp zurueck. 4 Arten, weil nicht jeder Browser jede als Tipp zaehlt
for (const art of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(art, e => { if (art === 'keydown' && e.target.matches?.('input,textarea')) return; if (Z.ton && (d || ton.zustand() !== 'aus')) ton.tipp(); }, true);
$('ton').addEventListener('click', () => { const an = Z.ton = !Z.ton; $('ton').setAttribute('aria-pressed', an); ton.an(an); aendere(x => ({ ...x, ton: an })); });
$('mehr').addEventListener('close', feiereOffenes);
for (const k of ['flamme', 'zaehler']) $(k).addEventListener('click', () => { $('mehr-meldung').textContent = ''; stand(); $('mehr').showModal(); $('mehr').scrollTop = 0; });
$('mehr-zu').addEventListener('click', () => $('mehr').close());
$('welt').addEventListener('pointerdown', () => { $('hinweis').classList.remove('an'); });

// ---- Dialog: nachtragen, Pause, sichern, laden, loeschen ----
function frage(titel, text, ja) {
  $('frage-t').textContent = titel; $('frage-text').textContent = text; $('frage-ja').textContent = ja; $('frage').returnValue = ''; $('frage').showModal();
  return new Promise(gut => $('frage').addEventListener('close', () => gut($('frage').returnValue === 'ja'), { once: true }));
}
$('frage-ja').addEventListener('click', () => $('frage').close('ja')); $('frage-nein').addEventListener('click', () => $('frage').close(''));
$('m-gestern').addEventListener('click', () => setze(x => S.nachtragen(x, heute())));
const pause = an => setze(x => S.pause(x, an, heute()));
$('m-pause').addEventListener('click', () => { pause(!d.pause); $('mehr').close(); }); $('pause-ende').addEventListener('click', () => pause(false));
async function gib(text, name) { // iPhone: Teilen-Fenster, sonst Download
  try {
    const datei = new File([text], name, { type: 'application/json' });
    if (/iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [datei] })) { await navigator.share({ files: [datei] }); return; }
    const a = document.createElement('a'), u = URL.createObjectURL(datei); a.href = u; a.download = datei.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
    meldung('Die Datei liegt bei deinen Downloads.');
  } catch (e) { if (e.name !== 'AbortError') { console.warn('Sichern:', e.message); meldung('Das Sichern hat nicht geklappt.'); } }
}
$('m-sichern').addEventListener('click', async () => { try { await gib(S.packen(await lade(), await A.eintraege()), `erst-gebet-${heute()}.json`); } catch (e) { console.warn('Sichern:', e.message); meldung('Das Sichern hat nicht geklappt.'); } });
$('m-laden').addEventListener('click', () => $('datei').click());
$('datei').addEventListener('change', async () => {
  const f = $('datei').files[0]; if (!f) return; let x;
  try { x = S.auspacken(await f.text()); } catch (e) { console.warn('Laden:', e.message); meldung('Diese Datei passt nicht zur App. Dein Stand ist unverändert.'); return; } finally { $('datei').value = ''; }
  if (!await frage('Diesen Stand laden?', 'Er ersetzt den Stand auf diesem Gerät.', 'Laden')) return;
  await reihe(async () => { await A.ersetze(x.stand, x.eintraege); d = await lade(); T = await holeTag(d.tag); offen.clear(); ruhe(); spuren.delete('zahl'); hinein(); $('mehr').close(); }, 'Das Laden hat nicht geklappt.');
});
$('m-loeschen').addEventListener('click', async () => {
  if (!await frage('Alles löschen?', 'Dein Name, deine Tage, deine Dhikr-Liste und dein Licht sind dann weg. Das geht nicht zurück.', 'Löschen')) return;
  await reihe(async () => { await A.leere(); $('mehr').close(); ankunft(); }, 'Das Löschen hat nicht geklappt.');
});

// ---- Testleiste, nur mit ?test=1 ----
$('t-auf').addEventListener('click', () => { const a = $('testfeld').hidden; $('testfeld').hidden = !a; $('t-auf').setAttribute('aria-expanded', a); tonZeigen(); $('unten').style.bottom = a ? $('testfeld').offsetHeight + 124 + 'px' : ''; }); // erst fuellen, dann messen
$('regler').addEventListener('input', e => { const licht = +e.target.value; ruhe(); spuren.delete('zahl'); hell(licht); aendere(x => ({ ...x, s: { ...x.s, licht } })); });
const vollerTag = s => { if (s.heute >= s.ziel) s = ende(s); while (s.heute < s.ziel) s = bete(s); return ende(s); };
$('t-voll').addEventListener('click', () => setze(x => ({ ...x, s: vollerTag(x.s) }))); $('t-weg').addEventListener('click', () => setze(x => ({ ...x, s: ende({ ...(x.s.heute < x.s.ziel ? x.s : ende(x.s)), heute: 0 }) })));
$('t-neu').addEventListener('click', () => reihe(async () => { await A.leere(); ankunft(); }));
$('t-ton').addEventListener('click', () => ton.test(false)); $('t-ton-immer').addEventListener('click', () => ton.test(true));
let tonUhr = 0, tonZeit = 0;
function tonZeigen() { // Ton-Anzeige: laeuft nur, solange das Testfeld offen ist
  clearTimeout(tonUhr); if ($('testfeld').hidden) return; const a = ton.anzeige(), p = ton.pegel(), laeuft = a.uhr > tonZeit; tonZeit = a.uhr; tonUhr = setTimeout(tonZeigen, 500);
  $('t-stand').textContent = `Ton ${a.an ? 'an' : 'aus'}, Zustand: ${{ running: 'läuft', suspended: 'angehalten', interrupted: 'unterbrochen', closed: 'zu', aus: 'noch nicht gestartet' }[a.lauf] || a.lauf}\nUhr: ${laeuft ? 'läuft' : 'steht'} · Pegel: ${p === null ? '–' : Math.max(-120, Math.round(p)) + ' dB'}\nDateien: ${a.dateien} von ${a.alle} · neu aufgebaut: ${a.neubau}\nSitzung: ${a.sitzung} · ${a.rate} Hz\nLetzter Fehler: ${a.fehler || 'keiner'}`;
}

// ---- Start ----
function halt(text) { offline(); $('warten').textContent = text; const k = document.createElement('button'); k.className = 'knopf'; k.textContent = 'Neu laden'; k.addEventListener('click', () => location.reload()); $('warten').append(document.createElement('br'), k); }
async function start() {
  try { d = await Promise.race([lade().then(async x => { if (x) T = await holeTag(x.tag); return x; }), new Promise((_, schlecht) => setTimeout(() => schlecht(Error('Zeit')), 8000))]) ?? null; } catch (e) { console.error(e); halt('Dein Stand lässt sich gerade nicht lesen. Es wurde nichts gelöscht.'); return; } // nie von vorn anfangen, nie schreiben
  if (d) { Z.ton = d.ton; ton.hell(d.s.licht); } // ein Tipp kann schon kommen, bevor die Welt da ist
  try { W = bauWelt($('welt'), { ruhig }); } catch (e) { console.error(e); halt('Dieser Browser kann die 3D-Welt nicht zeigen.'); return; }
  wegHell = weglicht(W); weg = tagesweg({ welt: () => W, stand: () => d, tag: () => T.tag === d?.tag ? T : LEER, trage, aendere, zaehlen, zurueck, offen: id => offen.get(id) || 0, frage, meldung, gib, insgesamt, heben, gleite, wegHell });
  W.z.ankunft = 0; await W.bereit().catch(e => console.error(e)); frei = true;
  W.proBild(jedesBild); window.Welt = W; if (d) W.z.ankunft = 1; W.zeichne(); document.body.classList.add('da'); W.start();
  if (d) { hinein(); frisch(); setTimeout(offline, 2500); } else ankunft(); // laden im Hintergrund erst nach der Ankunft
  if (!TEST) installHinweis(A);
}
requestAnimationFrame(() => setTimeout(start, 30)); // erst das Wort zeigen, dann bauen
