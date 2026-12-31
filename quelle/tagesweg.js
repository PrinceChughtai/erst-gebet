// Orte und Tages-Weg: 6 Orte unten in der Leiste, je Ort ein Feld. Rechnen und Anzeigen. Speichern und Licht macht ablauf.js.
import * as S from './speicher.js';
export const ORTE = ['see', 'wiese', 'baum', 'weg', 'feuer', 'horizont'], ZIEL = { schritte: 10000 }, HOECHSTENS = { koran: 9999, ziel: 9999, schritte: 100000, minuten: 1440 };
const HEBEN = { wiese: .07, see: .15, baum: .2, weg: .15, feuer: .2, horizont: .1 };
const $ = id => document.getElementById(id), tausend = n => n.toLocaleString('de-DE'), ganz = x => Number.isInteger(x) && x >= 0 ? x : 0, eins = x => Math.min(1, x);
const bau = (art, klasse, text = '') => { const e = document.createElement(art); e.className = klasse; e.textContent = text; return e; };

const leseAbend = a => ({ satz: typeof a?.satz === 'string' ? a.satz : '', minuten: Number.isInteger(a?.minuten) ? a.minuten : null });
const leseSchritte = x => Number.isInteger(x) ? { handy: ganz(x) || null, dazu: 0 } : { handy: Number.isInteger(x?.handy) && x.handy >= 0 ? x.handy : null, dazu: ganz(x?.dazu) }; // bis Runde 4 eine Zahl: gilt als „vom Handy“, sonst zaehlt der Tag des Updates nach dem Holen doppelt
// Text aus der Zwischenablage: genau 1 ganze Zahl bis 100.000, Tausender-Punkte erlaubt. So fallen Text, 6-stellige SMS-Codes und fuehrende Nullen durch. Sonst null
export function handyZahl(text) { const s = String(text).trim(), n = /^(0|[1-9]\d*|[1-9]\d{0,2}([., \u00a0\u202f'’]\d{3})+)$/.test(s) ? +s.replace(/\D/g, '') : NaN; return n <= HOECHSTENS.schritte ? n : null; }
// Eintraege eines Tages lesen. Unbekanntes gilt als leer, die App stuerzt daran nie ab
export function lesen(liste = []) {
  const w = art => liste.find(e => e.art === art)?.wert, a = w('abend'), d = w('dhikr'), { handy, dazu } = leseSchritte(w('schritte')), o = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  return { koran: ganz(w('koran')), schritte: (handy ?? 0) + dazu, handy, dazu, abend: leseAbend(a),
    dhikr: Object.fromEntries(Object.entries(o(d)).filter(([, x]) => Number.isInteger(x?.n) && x.n >= 0)) };
}
const soll = e => e.ziel ?? 1, woechentlich = e => e.takt === 'woechentlich', wann = e => [woechentlich(e) && 'jede Woche', e.zeit !== 'egal' && e.zeit].filter(Boolean).join(', '); // ziel null = nur abhaken
export function anteile(d, t, n = e => t.dhikr[e.id]?.n || 0) { // 0 bis 1 je Ort
  const l = d.liste;
  return { see: eins(t.koran / d.zielKoran), wiese: eins(d.s.heute / d.s.ziel), baum: l.length ? l.reduce((s, e) => s + eins(n(e) / soll(e)), 0) / l.length : 0, weg: eins(t.schritte / ZIEL.schritte), feuer: (t.abend.satz ? .5 : 0) + (t.abend.minuten !== null ? .5 : 0), horizont: 0 };
}
const zeit = m => `${Math.floor(m / 60)} Std ${m % 60} Min`;

// h: { welt(), stand() -> d, tag() -> { heute, gestern, woche }, trage(art, fn), aendere(fn), zaehlen(id, n), zurueck(id), offen(id), frage, meldung, gib(text, name), insgesamt(id), heben, gleite }
export function tagesweg(h) {
  const getippt = {}, wartet = {}; let satzOffen = null; // schon sichtbar, aber noch nicht gespeichert
  let ort = 'wiese', aendern = false, zielAuf = false, gebaut = '', reihen = new Map(), wahl = null;
  const n = e => (h.tag().heute.dhikr[e.id]?.n || 0) + (woechentlich(e) && h.tag().woche[e.id] || 0) + h.offen(e.id);

  function gehe(wohin, sofort = false) {
    if (document.activeElement?.closest?.('#feld')) document.activeElement.blur(); // speichert, was noch im Feld steht
    const war = ort; ort = wohin; document.body.dataset.ort = ort; aendern = zielAuf = false; h.welt().ort(ort, sofort);
    if (ort !== 'wiese') document.body.classList.add('fern'); // Name und Prozent haengen am Licht. Sie kommen erst nach dem Flug zurueck
    h.gleite('flug', sofort || (war === ort && ort === 'wiese') ? 1 : 2200, () => {}, () => { if (ort === 'wiese') document.body.classList.remove('fern'); });
    h.heben(HEBEN[ort], sofort ? 1 : 2200); $('feld').hidden = ort === 'wiese'; $('feld').scrollTop = 0; for (const o of ORTE) if (o !== 'wiese') $('o-' + o).hidden = o !== ort;
    for (const b of $('leiste').children) b.dataset.ort === ort ? b.setAttribute('aria-current', 'location') : b.removeAttribute('aria-current');
    zeige();
  }
  const eigen = satz => !!satz && ![...$('tagwort').children].some(b => b.textContent === satz);
  function setz(id, wert) { if (document.activeElement !== $(id)) $(id).value = wert; }
  function zeige() {
    if (!h.stand()) return; const d = { ...h.stand(), zielKoran: zahl('ziel') }, g = h.tag().gestern, w = h.tag().heute, t = { ...w, koran: zahl('koran'), schritte: (w.handy ?? 0) + zahl('schritte'), abend: { satz: satzOffen ?? w.abend.satz, minuten: ZAHL.minuten.leer() && !getippt.minuten ? null : zahl('minuten') } }, a = anteile(d, t, n);
    for (const b of $('leiste').children) {
      const x = a[b.dataset.ort], fertig = x >= 1; b.classList.toggle('fertig', fertig); b.querySelector('u').style.width = Math.floor(x * 100) + '%';
      b.setAttribute('aria-label', b.dataset.ort === 'horizont' ? 'Horizont: Freunde' : `${b.dataset.name}: ${b.textContent.trim()}, ${fertig ? 'geschafft' : Math.floor(x * 100) + ' Prozent'}`);
    }
    h.wegHell(a.weg, a.baum);
    setz('koran', t.koran ? tausend(t.koran) : ''); $('koran-info').textContent = g.koran ? `Gestern ${tausend(g.koran)}` : '';
    setz('ziel', tausend(d.zielKoran)); $('koran-ziel').textContent = `Ziel: ${d.zielKoran === 1 ? '1 Vers' : tausend(d.zielKoran) + ' Verse'}`; $('koran-ziel').setAttribute('aria-expanded', zielAuf); $('ziel-wahl').hidden = !zielAuf;
    for (const b of $('ziele').children) b.setAttribute('aria-pressed', +b.textContent === d.zielKoran);
    const dazu = zahl('schritte'); setz('schritte', dazu ? tausend(dazu) : ''); $('schritte-summe').textContent = tausend(t.schritte); $('handy').textContent = w.handy === null ? '–' : tausend(w.handy); $('handy-weg').hidden = w.handy === null; $('schritte-info').textContent = `von ${tausend(ZIEL.schritte)}` + (g.schritte ? ` · Gestern ${tausend(g.schritte)}` : '');
    const m = t.abend.minuten; setz('satz', eigen(t.abend.satz) ? t.abend.satz : ''); setz('std', m === null ? '' : Math.floor(m / 60)); setz('min', m === null ? '' : m % 60);
    $('abend-info').textContent = g.abend.minuten === null ? '' : `Gestern ${zeit(g.abend.minuten)}`;
    $('satz').rows = 1 + ($('tagwort').hidden = eigen(t.abend.satz)); // ein eigener Satz wird nie von einem Tipp ersetzt
    for (const [i, x] of [['tagwort', t.abend.satz], ['wege', tausend(dazu)], ['stunden', m === null ? '' : m / 60 + ' Std']]) for (const b of $(i).children) b.setAttribute('aria-pressed', b.textContent === x);
    $('baum-licht').textContent = d.pause ? 'Pause' : 'Dein Licht: ' + d.s.licht.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
    baum(d);
  }

  // ---- Baum: Liste. Zeilen bleiben beim Zaehlen stehen, sonst geht ein schneller Tipp verloren ----
  function baum(d) {
    const l = d.liste, leer = !l.length; if (leer) aendern = false;
    const bild = JSON.stringify([aendern, l]);
    if (bild !== gebaut) {
      gebaut = bild; reihen = new Map(); $('dhikr').classList.toggle('aendern', aendern);
      $('dhikr').replaceChildren(...l.map((e, i) => {
        const z = bau('div', 'zeile'), haupt = bau('button', 'haupt'), text = bau('span', 'text', e.text), zahl = bau('span', 'zahl'), balken = bau('div', 'balken'), voll = bau('i', ''); text.dir = 'auto'; balken.append(voll); haupt.append(text, zahl); if (wann(e)) haupt.append(bau('small', 'wann', wann(e))); if (e.ziel !== null) haupt.append(balken); z.append(haupt);
        const k = (zeichen, name, fn) => { const b = bau('button', 'klein', zeichen); b.setAttribute('aria-label', `${name}: ${e.text.slice(0, 40)}`); b.addEventListener('click', fn); z.append(b); return b; };
        if (aendern) { haupt.addEventListener('click', () => oeffne(e)); k('↑', 'Nach oben', () => schiebe(e.id, -1)).disabled = !i; k('↓', 'Nach unten', () => schiebe(e.id, 1)).disabled = i === l.length - 1; reihen.set(e.id, { zahl, voll }); }
        else { haupt.addEventListener('click', () => e.ziel === null ? haken(e) : h.zaehlen(e.id, 1)); reihen.set(e.id, { zahl, voll, haken: k('✓', 'Abhaken', () => haken(e)) }); }
        return z;
      }));
      $('baum-leer').hidden = !leer; $('b-aendern').hidden = leer; $('b-aendern').textContent = aendern ? 'Fertig' : 'Bearbeiten'; $('baum-knoepfe').hidden = !leer && !aendern; $('b-sichern').hidden = leer;
    }
    for (const e of l) { const r = reihen.get(e.id), x = n(e), fertig = x >= soll(e); r.zahl.textContent = e.ziel === null ? (aendern ? 'Abhaken' : '') : aendern ? `Ziel ${tausend(e.ziel)}` : `${tausend(x)} von ${tausend(e.ziel)}`; r.voll.style.width = eins(x / soll(e)) * 100 + '%'; r.haken?.classList.toggle('an', fertig); r.haken?.setAttribute('aria-pressed', fertig); }
  }
  async function haken(e) { // offen: auf das Ziel setzen. Fertig: zurueck auf 0, mit Rueckfrage, wenn Gezaehltes verloren geht
    const x = n(e); if (x < soll(e)) { h.zaehlen(e.id, soll(e) - x); return; }
    if ((e.ziel === null && x === 1) || await h.frage('Wieder auf 0 setzen?', `Der Zähler ${woechentlich(e) ? 'dieser Woche' : 'von heute'} beginnt dann neu.`, 'Auf 0 setzen')) h.zurueck(e.id);
  }
  const schiebe = (id, um) => h.aendere(x => { const l = [...x.liste], i = l.findIndex(e => e.id === id), j = i + um; if (i < 0 || j < 0 || j >= l.length) return x; [l[i], l[j]] = [l[j], l[i]]; return { ...x, liste: l }; });
  async function oeffne(e) {
    wahl = e; $('eintrag-t').textContent = e ? 'Eintrag ändern' : 'Neuer Eintrag'; $('e-text').value = e?.text ?? ''; $('e-ziel').value = e?.ziel ?? ''; $('e-takt').value = e?.takt ?? 'taeglich'; $('e-zeit').value = e?.zeit ?? 'egal'; $('e-weg').hidden = !e; $('e-info').textContent = ''; $('eintrag').showModal();
    if (e) { const { summe, tage } = await h.insgesamt(e.id); if (wahl === e && summe) $('e-info').textContent = `Insgesamt ${tausend(summe)}-mal an ${tage === 1 ? '1 Tag' : tausend(tage) + ' Tagen'}.`; }
  }
  $('eintrag-form').addEventListener('submit', async ev => {
    ev.preventDefault(); let neu; try { neu = S.neuerEintrag($('e-text').value, zahlAus('e-ziel'), $('e-takt').value, $('e-zeit').value); } catch { $('e-info').textContent = 'Schreib einen Text. Die Zahl ist leer oder ab 1.'; return; }
    const alt = wahl; if (await h.aendere(x => ({ ...x, liste: alt ? x.liste.map(e => e.id === alt.id ? { ...neu, id: alt.id } : e) : [...x.liste, neu] }))) $('eintrag').close();
  });
  $('e-zu').addEventListener('click', () => $('eintrag').close());
  $('e-weg').addEventListener('click', async () => { const e = wahl; if (await h.frage('Eintrag löschen?', `„${e.text.slice(0, 80)}“ kommt aus deiner Liste. Was du schon gezählt hast, bleibt im Verlauf.`, 'Löschen') && await h.aendere(x => ({ ...x, liste: x.liste.filter(y => y.id !== e.id) }))) $('eintrag').close(); });
  $('b-neu').addEventListener('click', () => oeffne(null)); $('b-aendern').addEventListener('click', () => { aendern = !aendern; zeige(); });
  $('b-sichern').addEventListener('click', () => h.gib(S.listePacken(h.stand().liste), 'dhikr-liste.json'));
  $('b-laden').addEventListener('click', () => $('liste-datei').click());
  $('liste-datei').addEventListener('change', async () => {
    const f = $('liste-datei').files[0]; if (!f) return; let neu;
    try { neu = S.listeAuspacken(await f.text()); } catch (e) { console.warn('Liste:', e.message); h.meldung('Diese Datei ist keine Dhikr-Liste. Deine Liste ist unverändert.'); return; } finally { $('liste-datei').value = ''; }
    if (await h.aendere(x => ({ ...x, liste: S.mische(x.liste, neu) }))) h.meldung(`Geladen: ${neu.length === 1 ? '1 Eintrag' : neu.length + ' Einträge'}.`);
  });

  // ---- „− Zahl +“: sofort zeigen, dann speichern. Gespeichert wird der Schritt, nicht die Zahl. So geht bei schnellen Tipps nichts verloren. Was sich beim Halten staut, geht zusammen in 1 Schreiben ----
  const ZAHL = { // um = 1 Tipp, weit = beim langen Halten, beides auf runde Zahlen
    koran: { ab: 0, um: 1, weit: 5, da: () => h.tag().heute.koran, schreib: fn => h.trage('koran', x => fn(ganz(x))) },
    ziel: { ab: 1, um: 1, weit: 5, da: () => h.stand().zielKoran, schreib: fn => h.aendere(x => ({ ...x, zielKoran: fn(x.zielKoran) })) },
    schritte: { ab: 0, um: 500, weit: 1000, da: () => h.tag().heute.dazu, schreib: fn => h.trage('schritte', x => { const s = leseSchritte(x); return { ...s, dazu: fn(s.dazu) }; }) }, // das Feld ist nur „Dazu“, die Handy-Zahl kommt vom Holen
    minuten: { ab: 0, um: 15, weit: 60, leer: () => h.tag().heute.abend.minuten === null, da: () => h.tag().heute.abend.minuten ?? 0, schreib: fn => h.trage('abend', x => { const a = leseAbend(x); return { ...a, minuten: fn(a.minuten ?? 0) }; }) } }; // leer = noch nichts eingetragen, 0 Minuten ist ein Eintrag
  const klemme = (id, x) => Math.max(ZAHL[id].ab, Math.min(HOECHSTENS[id], x)); function zahl(id) { return klemme(id, ZAHL[id].da() + (getippt[id] || 0)); }
  function stelle(id, wert) { // false = Grenze erreicht
    const war = zahl(id), plus = klemme(id, wert) - war; if (!plus && !ZAHL[id].leer?.()) return false;
    getippt[id] = (getippt[id] || 0) + plus; zeige(); if (wartet[id]) return true; wartet[id] = true; let teil = null;
    const nimm = () => { wartet[id] = false; return teil = getippt[id]; };
    ZAHL[id].schreib(x => klemme(id, x + nimm())).then(() => { getippt[id] -= teil ?? nimm(); zeige(); }); return true; // teil null: Speichern ging nicht, dann zeigt das Feld wieder den alten Wert
  }
  const feldZu = () => { if (document.activeElement?.matches('#feld input')) document.activeElement.blur(); }; // speichert erst, was im Feld steht
  const naechste = (x, hin, w) => (hin > 0 ? Math.floor(x / w) + 1 : Math.ceil(x / w) - 1) * w; // naechste runde Zahl
  for (const id in ZAHL) for (const [k, hin] of [['weniger', -1], ['mehr', 1]]) { // Halten laeuft weiter, nach 15 Schritten in grossen Spruengen
    const b = $(id + '-' + k); let uhr = 0, lief = 0; const halt = () => clearTimeout(uhr);
    const lauf = () => { if (!lief++) feldZu(); const x = zahl(id); if (!b.offsetParent || !stelle(id, naechste(x, hin, lief < 16 ? ZAHL[id].um : ZAHL[id].weit))) return; uhr = setTimeout(lauf, 110); };
    b.addEventListener('pointerdown', () => { halt(); lief = 0; uhr = setTimeout(lauf, 450); });
    for (const x of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(x, halt);
    b.addEventListener('click', e => { if (lief && e.detail) return; feldZu(); stelle(id, naechste(zahl(id), hin, ZAHL[id].um)); }); // nach dem Halten zaehlt das Loslassen nicht. detail 0 = Tastatur
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  for (const e of document.querySelectorAll('.stufe input')) { e.addEventListener('keydown', x => { if (x.key === 'Enter') e.blur(); }); e.addEventListener('focus', () => e.select()); } // antippen und gleich neu schreiben
  $('koran-ziel').addEventListener('click', () => { zielAuf = !zielAuf; zeige(); if (zielAuf) $('ziel-wahl').scrollIntoView({ block: 'nearest' }); });
  $('ziele').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') stelle('ziel', +e.target.textContent); });

  for (const [i, id, mal] of [['wege', 'schritte', 1], ['stunden', 'minuten', 60]]) $(i).addEventListener('click', e => { if (e.target.tagName === 'BUTTON') stelle(id, parseInt(e.target.textContent.replace('.', '')) * mal); });
  // ---- Handy-Schritte: ein Kurzbefehl legt die Zahl in die Zwischenablage. Holen ersetzt „vom Handy“, addiert nie, „Dazu“ bleibt. iOS fragt vor dem Lesen mit „Einfügen“ ----
  const handySchritte = handy => h.trage('schritte', x => ({ ...leseSchritte(x), handy })); let holt = 0;
  $('handy-holen').hidden = !navigator.clipboard?.readText;
  $('handy-holen').addEventListener('click', async () => {
    feldZu(); const mein = ++holt; let text; try { text = await navigator.clipboard.readText(); } catch { text = null; }
    if (mein !== holt) return; // 2-mal getippt: nur der letzte Tipp zaehlt
    if (text === null) return h.meldung('Nicht geholt. Tippe auf „Holen“ und dann auf „Einfügen“.');
    const n = handyZahl(text); if (n === null) return h.meldung('Keine Schrittzahl gefunden. Starte zuerst den Kurzbefehl.');
    if (n && n === h.tag().gestern.handy) return h.meldung('Das ist die Zahl von gestern. Starte zuerst den Kurzbefehl.');
    if (await handySchritte(n)) h.meldung(`Geholt: ${tausend(n)} Schritte.`);
  });
  $('handy-weg').addEventListener('click', async () => { if (await h.frage('Handy-Schritte entfernen?', 'Deine eigenen Schritte bleiben.', 'Entfernen')) handySchritte(null); });
  const satzNeu = satz => { satzOffen = satz; zeige(); h.trage('abend', x => ({ ...leseAbend(x), satz })).then(() => { if (satzOffen === satz) satzOffen = null; zeige(); }); };
  $('tagwort').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') satzNeu(e.target.getAttribute('aria-pressed') === 'true' ? '' : e.target.textContent); });

  // ---- Schreiben geht weiter: See, Weg, Feuer. Speichert beim Verlassen des Felds ----
  function zahlAus(id) { const s = $(id).value.replace(/[.\s]/g, ''); return s === '' ? null : /^\d+$/.test(s) ? +s : NaN; }
  const falsch = (grenze, ab = '') => { h.meldung(`Schreib eine ganze Zahl ${ab}bis ${tausend(grenze)}.`); zeige(); };
  function zahlFeld(id) { // leer: 0, beim Ziel bleibt das alte
    const { ab } = ZAHL[id], x = zahlAus(id) ?? (ab ? zahl(id) : 0);
    if (!(x >= ab && x <= HOECHSTENS[id])) return falsch(HOECHSTENS[id], ab ? 'von 1 ' : ''); if (!stelle(id, x)) zeige();
  }
  function abend() {
    const satz = $('satz').value.trim(), s = zahlAus('std'), m = zahlAus('min'), leer = s === null && m === null, minuten = (s ?? 0) * 60 + (m ?? 0);
    const war = satzOffen ?? h.tag().heute.abend.satz; if (satz ? satz !== war : eigen(war)) satzNeu(satz);
    if (!leer && !(minuten <= 1440)) return falsch(24);
    if (!leer) { if (minuten !== zahl('minuten') || ZAHL.minuten.leer()) stelle('minuten', minuten); } else if (!ZAHL.minuten.leer()) h.trage('abend', x => ({ ...leseAbend(x), minuten: null }));
    zeige();
  }
  for (const [id, fn] of [['o-see', e => zahlFeld(e?.target.id === 'ziel' ? 'ziel' : 'koran')], ['o-weg', () => zahlFeld('schritte')], ['o-feuer', abend]]) {
    $(id).addEventListener('submit', e => { e.preventDefault(); const war = document.activeElement; if (war?.matches('input,textarea')) war.blur(); fn(); }); $(id).addEventListener('change', fn);
  }
  $('leiste').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.ort !== ort) gehe(b.dataset.ort); });
  const v = window.visualViewport, tastatur = () => $('feld').style.setProperty('--tasten', Math.max(0, innerHeight - v.height - v.offsetTop) + 'px'); // Feld ueber die Handy-Tastatur heben
  if (v) for (const x of ['resize', 'scroll']) v.addEventListener(x, tastatur);
  return { gehe, zeige };
}
