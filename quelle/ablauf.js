// Ablauf: Ankunft, Name, Frage, Vers, Start-Zahl, Startdatum, dann jeden Tag 1 Knopf. Der Stand liegt nur auf diesem Geraet (speicher.js).
import { bauWelt } from './welt.js';
import { ton } from './ton.js';
import * as S from './speicher.js';
import { installHinweis, offline } from './installieren.js';

/* global Regel */ // kommt aus regel.js
const $ = id => document.getElementById(id);
const TEST = new URLSearchParams(location.search).get('test') === '1'; // Testleiste und eigener Speicher, echte Daten bleiben unberuehrt
const A = S.ablage(TEST), heute = () => S.tagVon();
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const zahl = x => x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
const neu = () => ({ schritt: 'ankunft', name: '', warum: '', ton: true, ziel: 5 });
let Z = neu(), d = null, W, frei = true; // Z = was gerade zu sehen ist, d = gespeicherter Stand (null = noch nicht eingerichtet)

// ---- Bewegung ueber Zeit, laeuft im Takt der Welt ----
const spuren = new Map();
const weich = t => t * t * (3 - 2 * t);
function gleite(name, ms, fn, dann) { spuren.set(name, { t: 0, ms: Math.max(1, ms), fn, dann }); }
function jedesBild(s) {
  for (const [n, a] of spuren) { a.t = Math.min(1, a.t + s * 1000 / a.ms); a.fn(a.t); if (a.t === 1 && spuren.get(n) === a) { spuren.delete(n); a.dann?.(); } }
  const [x, y] = W.punkt(); $('amlicht').style.transform = `translate(${x.toFixed(1)}px,${(y + 24).toFixed(1)}px)`;
}
const heben = (auf, ms = 2600) => { const von = W.z.heben; gleite('heben', ruhig ? 1 : ms, t => W.z.heben = von + (auf - von) * weich(t)); };
let uhren = []; const spaeter = (ms, fn) => uhren.push(setTimeout(fn, ms)), uhrenAus = () => { uhren.forEach(clearTimeout); uhren = []; };

// ---- Speichern: immer den neuesten Stand lesen, aendern, schreiben. Nacheinander, damit nichts verloren geht ----
const lade = async () => { const x = await A.lies('stand'); return x && S.nachrechnen(S.umzug(x), heute()); };
let kette = Promise.resolve();
const reihe = (fn, text) => kette = kette.then(fn).catch(e => { console.warn('Speicher:', e?.message || e); if (text) meldung(text); return false; });
const aendere = fn => reihe(async () => {
  const x = await lade(); if (!x) { location.reload(); return false; } // in einem anderen Fenster geloescht
  const n = fn(x); if (n !== x) await A.schreib('stand', n); d = n; return true;
}, 'Das ließ sich nicht speichern. Versuch es noch einmal.');
const frisch = () => reihe(async () => { // neuer Tag oder Aenderung in einem anderen Fenster
  if (!d || !frei) return; const x = await lade(); if (!x) return location.reload();
  if (!frei || JSON.stringify(x) === JSON.stringify(d)) return; d = x; // !frei: waehrend des Lesens kam ein Gebet dazwischen
  ruhe(); stand(); zaehle(d.s.licht);
});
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
  $('mehr-tage').textContent = `Du zählst seit dem ${d.start.split('-').reverse().join('.')}. Insgesamt: ${s.tage}. In Folge: ${s.folge}. Ein Tag zählt insgesamt, wenn du mindestens 1 Gebet einträgst. In Folge zählt er, wenn du dein Ziel erreichst.`;
  $('heute').textContent = d.pause ? 'Pause. Dein Licht bleibt stehen.' : `${s.heute} von ${s.ziel} heute` + (s.ziel < 5 ? '. Das Ziel sind alle 5.' : '');
  $('gebetet').hidden = fertig || d.pause; $('pause-ende').hidden = !d.pause; $('m-pause').textContent = d.pause ? 'Pause beenden' : 'Pause machen';
  const offen = S.offenGestern(d); $('m-gestern').hidden = !offen; $('m-gestern').textContent = `1 Gebet von gestern nachtragen (${offen} offen)`;
}
function zeige(schritt) {
  Z.schritt = schritt;
  for (const n of ['name', 'warum', 'vers', 'gebete', 'start']) $('s-' + n).hidden = n !== schritt;
  const welt = schritt === 'welt', da = schritt !== 'ankunft' && schritt !== 'name';
  $('unten').hidden = $('oben').hidden = $('prozent').hidden = !welt; $('test').hidden = !(welt && TEST); $('amlicht').hidden = !da;
  $('wer').textContent = Z.name || 'dein Licht'; $('worte').textContent = Z.warum ? `Du sagst: „${Z.warum}“` : ''; $('worte').hidden = !Z.warum;
  $('welt').style.pointerEvents = welt ? '' : 'none'; heben(welt ? .07 : .25); hell(d ? d.s.licht : 5); stand();
  if (schritt === 'name' || schritt === 'warum') $(schritt).focus({ preventScroll: true });
  if (schritt === 'start') $('start').value = $('start').max = heute();
  if (welt) { spaeter(1800, () => $('hinweis').classList.add('an')); spaeter(8500, () => $('hinweis').classList.remove('an')); }
}
// Zahl laeuft in 0,1er-Schritten, die Welt folgt weich
function zaehle(bis, dann) {
  const von = W.z.hell, n = Math.round(Math.abs(bis - von) * 10), v = Math.sign(bis - von);
  if (!n) { hell(bis); dann?.(); return; }
  gleite('zahl', Math.min(n * 70, 4000), t => hell(von + (bis - von) * t, t === 1 ? bis : von + v * Math.floor(t * n) / 10), dann);
}
function ruhe() { uhrenAus(); $('weg').classList.remove('an'); $('weg').textContent = ''; $('hinweis').classList.remove('an'); document.body.classList.remove('still'); frei = true; }

function ankunft() {
  ruhe(); spuren.clear(); d = null; Z = { ...neu(), ton: Z.ton }; $('name').value = $('warum').value = '';
  W.z.welle = 0; W.z.dreh = W.wirk.dreh = 0; W.z.neig = W.wirk.neig = .13; W.z.weit = W.wirk.weit = 9.6; zeige('ankunft'); spuren.delete('heben'); W.z.heben = .25; W.z.ankunft = 0;
  gleite('ankunft', ruhig ? 600 : 7000, t => W.z.ankunft = ruhig ? 1 : weich(t), () => zeige('name'));
}
function hinein() { Z = { ...Z, name: d.name, warum: d.warum, ton: d.ton }; $('ton').setAttribute('aria-pressed', Z.ton); zeige('welt'); }
const einrichten = start => reihe(async () => {
  const da = await lade(); // schon in einem anderen Fenster eingerichtet? Dann nie ueberschreiben
  if (da) d = da; else { const n = S.beginn({ name: Z.name, warum: Z.warum, ton: Z.ton, s: Regel.neu(Z.ziel), start }, heute()); await A.schreib('stand', n); d = n; }
  if (!TEST) navigator.storage?.persist?.().catch(() => {});
  hinein();
}, 'Das ließ sich nicht speichern. Versuch es noch einmal.');
async function gebetet() {
  if (!frei || !d || d.pause) return;
  frei = false; let neues = false; document.body.classList.add('still'); // sofort sichtbar, dass der Tipp ankam
  await aendere(x => { const n = S.gebet(x, heute()); neues = n.s.heute > x.s.heute; return n; }); // erst sicher speichern, dann feiern
  if (!neues || !d) { ruhe(); if (d) { stand(); zaehle(d.s.licht); } return; }
  uhrenAus(); $('hinweis').classList.remove('an'); ton.schwelle();
  if (!ruhig) gleite('welle', 4200, t => W.z.welle = t === 1 ? 0 : 1 - (1 - t) ** 1.6);
  zaehle(d.s.licht, () => { stand(); $('weg').textContent = 'Leg es weg.'; $('weg').classList.add('an'); spaeter(7000, ruhe); });
}
async function setze(fn) { if (!await aendere(fn)) return; ruhe(); spuren.delete('zahl'); stand(); zaehle(d.s.licht); }

// ---- Knoepfe ----
const weiter = (id, feld, fn) => $(id).querySelector('form').addEventListener('submit', e => { e.preventDefault(); ton.an(Z.ton); $(feld).blur(); fn($(feld).value.trim()); });
weiter('s-name', 'name', v => { Z.name = v; zeige('warum'); });
weiter('s-warum', 'warum', v => { Z.warum = v; zeige('vers'); ton.vers(); });
weiter('s-start', 'start', einrichten);
$('warum').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit(); } });
$('vers-weiter').addEventListener('click', () => zeige('gebete'));
document.querySelector('.zahlen').addEventListener('click', e => { const n = +e.target.textContent; if (e.target.tagName === 'BUTTON' && n) { Z.ziel = n; zeige('start'); } });
$('gebetet').addEventListener('click', gebetet);
// Nach dem Oeffnen darf erst ein Tipp den Ton starten. Auch nach einer Unterbrechung (Anruf) holt ihn der naechste Tipp zurueck
addEventListener('pointerup', () => { if (d && Z.ton && ton.zustand().lauf !== 'running') ton.an(true); }, true);
$('ton').addEventListener('click', () => { const an = Z.ton = !Z.ton; $('ton').setAttribute('aria-pressed', an); ton.an(an); aendere(x => ({ ...x, ton: an })); });
$('zaehler').addEventListener('click', () => { $('mehr-meldung').textContent = ''; stand(); $('mehr').showModal(); $('mehr').scrollTop = 0; }); $('mehr-zu').addEventListener('click', () => $('mehr').close());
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
$('m-sichern').addEventListener('click', async () => {
  try {
    const datei = new File([S.packen(await lade(), await A.eintraege())], `erst-gebet-${heute()}.json`, { type: 'application/json' });
    if (/iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [datei] })) { await navigator.share({ files: [datei] }); return; }
    const a = document.createElement('a'), u = URL.createObjectURL(datei); a.href = u; a.download = datei.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
    meldung('Die Datei liegt bei deinen Downloads.');
  } catch (e) { if (e.name !== 'AbortError') { console.warn('Sichern:', e.message); meldung('Das Sichern hat nicht geklappt.'); } }
});
$('m-laden').addEventListener('click', () => $('datei').click());
$('datei').addEventListener('change', async () => {
  const f = $('datei').files[0]; if (!f) return; let x;
  try { x = S.auspacken(await f.text()); } catch (e) { console.warn('Laden:', e.message); meldung('Diese Datei passt nicht zur App. Dein Stand ist unverändert.'); return; } finally { $('datei').value = ''; }
  if (!await frage('Diesen Stand laden?', 'Er ersetzt den Stand auf diesem Gerät.', 'Laden')) return;
  await reihe(async () => { await A.ersetze(x.stand, x.eintraege); d = await lade(); ruhe(); spuren.delete('zahl'); hinein(); $('mehr').close(); }, 'Das Laden hat nicht geklappt.');
});
$('m-loeschen').addEventListener('click', async () => {
  if (!await frage('Alles löschen?', 'Dein Name, deine Tage und dein Licht sind dann weg. Das geht nicht zurück.', 'Löschen')) return;
  await reihe(async () => { await A.leere(); $('mehr').close(); ankunft(); }, 'Das Löschen hat nicht geklappt.');
});

// ---- Testleiste, nur mit ?test=1 ----
$('t-auf').addEventListener('click', () => { const a = $('testfeld').hidden; $('testfeld').hidden = !a; $('t-auf').setAttribute('aria-expanded', a); $('unten').style.bottom = a ? '196px' : ''; });
$('regler').addEventListener('input', e => { const licht = +e.target.value; ruhe(); spuren.delete('zahl'); hell(licht); aendere(x => ({ ...x, s: { ...x.s, licht } })); });
$('t-voll').addEventListener('click', () => setze(x => ({ ...x, s: Regel.vollerTag(x.s) }))); $('t-weg').addEventListener('click', () => setze(x => ({ ...x, s: Regel.vergessen(x.s) })));
$('t-neu').addEventListener('click', () => reihe(async () => { await A.leere(); ankunft(); }));

// ---- Start ----
function halt(text) { $('warten').textContent = text; const k = document.createElement('button'); k.className = 'knopf'; k.textContent = 'Neu laden'; k.addEventListener('click', () => location.reload()); $('warten').append(document.createElement('br'), k); }
async function start() {
  offline();
  try { d = await Promise.race([lade(), new Promise((_, schlecht) => setTimeout(() => schlecht(Error('Zeit')), 8000))]) ?? null; } catch (e) { console.error(e); halt('Dein Stand lässt sich gerade nicht lesen. Es wurde nichts gelöscht.'); return; } // nie von vorn anfangen, nie schreiben
  try { W = bauWelt($('welt'), { ruhig }); } catch (e) { console.error(e); halt('Dieser Browser kann die 3D-Welt nicht zeigen.'); return; }
  W.proBild(jedesBild); window.Welt = W; W.z.ankunft = 0; if (d) W.z.ankunft = 1; W.zeichne(); document.body.classList.add('da'); W.start();
  if (d) hinein(); else ankunft();
  if (!TEST) installHinweis(A);
}
requestAnimationFrame(() => setTimeout(start, 30)); // erst das Wort zeigen, dann bauen
