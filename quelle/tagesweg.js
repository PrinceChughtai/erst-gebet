// Orte und Tages-Weg: 6 Orte unten in der Leiste, je Ort ein Feld. Rechnen und Anzeigen. Speichern und Licht macht ablauf.js.
import * as S from './speicher.js';
export const ORTE = ['see', 'wiese', 'baum', 'weg', 'feuer', 'horizont'], ZIEL = { schritte: 10000 }, HOECHSTENS = { koran: 9999, schritte: 200000 };
const HEBEN = { wiese: .07, see: .15, baum: .2, weg: .15, feuer: .2, horizont: .1 };
const $ = id => document.getElementById(id), tausend = n => n.toLocaleString('de-DE'), ganz = x => Number.isInteger(x) && x >= 0 ? x : 0, eins = x => Math.min(1, x);
const bau = (art, klasse, text = '') => { const e = document.createElement(art); e.className = klasse; e.textContent = text; return e; };

// Eintraege eines Tages lesen. Unbekanntes gilt als leer, die App stuerzt daran nie ab
export function lesen(liste = []) {
  const w = art => liste.find(e => e.art === art)?.wert, a = w('abend'), d = w('dhikr'), o = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  return { koran: ganz(w('koran')), schritte: ganz(w('schritte')), abend: { satz: typeof o(a).satz === 'string' ? a.satz : '', minuten: Number.isInteger(o(a).minuten) ? a.minuten : null },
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
  const getippt = {}; // je Zahl: schon sichtbar, aber noch nicht gespeichert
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
  function setz(id, wert) { if (document.activeElement !== $(id)) $(id).value = wert; }
  function zeige() {
    if (!h.stand()) return; const d = { ...h.stand(), zielKoran: zahl('ziel') }, g = h.tag().gestern, t = { ...h.tag().heute, koran: zahl('koran') }, a = anteile(d, t, n);
    for (const b of $('leiste').children) {
      const x = a[b.dataset.ort], fertig = x >= 1; b.classList.toggle('fertig', fertig); b.querySelector('u').style.width = Math.floor(x * 100) + '%';
      b.setAttribute('aria-label', b.dataset.ort === 'horizont' ? 'Horizont: Freunde' : `${b.dataset.name}: ${b.textContent.trim()}, ${fertig ? 'geschafft' : Math.floor(x * 100) + ' Prozent'}`);
    }
    h.wegHell(a.weg, a.baum);
    setz('koran', t.koran ? tausend(t.koran) : ''); $('koran-info').textContent = g.koran ? `Gestern ${tausend(g.koran)}` : '';
    setz('ziel', tausend(d.zielKoran)); $('koran-ziel').textContent = `Ziel: ${d.zielKoran === 1 ? '1 Vers' : tausend(d.zielKoran) + ' Verse'}`; $('koran-ziel').setAttribute('aria-expanded', zielAuf); $('ziel-wahl').hidden = !zielAuf;
    for (const b of $('ziele').children) b.setAttribute('aria-pressed', +b.textContent === d.zielKoran);
    setz('schritte', t.schritte ? tausend(t.schritte) : ''); $('schritte-info').textContent = `Heute ${tausend(t.schritte)} von ${tausend(ZIEL.schritte)}.` + (g.schritte ? ` Gestern ${tausend(g.schritte)}.` : '');
    const m = t.abend.minuten; setz('satz', t.abend.satz); setz('std', m === null ? '' : Math.floor(m / 60)); setz('min', m === null ? '' : m % 60);
    $('abend-info').textContent = (m === null ? '' : `Heute ${zeit(m)}. `) + (g.abend.minuten === null ? '' : `Gestern ${zeit(g.abend.minuten)}.`);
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

  // ---- „− Zahl +“: sofort zeigen, dann speichern. Gespeichert wird der Schritt, nicht die Zahl. So geht bei schnellen Tipps nichts verloren ----
  const ZAHL = { koran: { ab: 0, da: () => h.tag().heute.koran, schreib: fn => h.trage('koran', x => fn(ganz(x))) }, ziel: { ab: 1, da: () => h.stand().zielKoran, schreib: fn => h.aendere(x => ({ ...x, zielKoran: fn(x.zielKoran) })) } };
  const klemme = (id, x) => Math.max(ZAHL[id].ab, Math.min(HOECHSTENS.koran, x)); function zahl(id) { return klemme(id, ZAHL[id].da() + (getippt[id] || 0)); }
  function stelle(id, wert) { // false = Grenze erreicht
    const war = zahl(id), plus = klemme(id, wert) - war; if (!plus) return false;
    getippt[id] = (getippt[id] || 0) + plus; zeige(); ZAHL[id].schreib(x => klemme(id, x + plus)).then(() => { getippt[id] -= plus; zeige(); }); return true;
  }
  const feldZu = () => { if (document.activeElement?.matches('#feld input')) document.activeElement.blur(); }; // speichert erst, was im Feld steht
  for (const id of ['koran', 'ziel']) for (const [k, um] of [['weniger', -1], ['mehr', 1]]) { // 1 Tipp = 1. Halten laeuft weiter, nach 15 Schritten in Fuenfern
    const b = $(id + '-' + k); let uhr = 0, lief = 0; const halt = () => clearTimeout(uhr);
    const lauf = () => { if (!lief++) feldZu(); const x = zahl(id); if (!b.offsetParent || !stelle(id, lief < 16 ? x + um : (um > 0 ? Math.floor(x / 5) + 1 : Math.ceil(x / 5) - 1) * 5)) return; uhr = setTimeout(lauf, 110); };
    b.addEventListener('pointerdown', () => { halt(); lief = 0; uhr = setTimeout(lauf, 450); });
    for (const x of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(x, halt);
    b.addEventListener('click', e => { if (lief && e.detail) return; feldZu(); stelle(id, zahl(id) + um); }); // nach dem Halten zaehlt das Loslassen nicht. detail 0 = Tastatur
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  for (const id of ['koran', 'ziel']) $(id).addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $('koran-ziel').addEventListener('click', () => { zielAuf = !zielAuf; zeige(); if (zielAuf) $('ziel-wahl').scrollIntoView({ block: 'nearest' }); });
  $('ziele').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') stelle('ziel', +e.target.textContent); });

  // ---- Eintragen: See, Weg, Feuer. Speichert beim Knopf und beim Verlassen des Felds ----
  function zahlAus(id) { const s = $(id).value.replace(/[.\s]/g, ''); return s === '' ? null : /^\d+$/.test(s) ? +s : NaN; }
  const falsch = (grenze, ab = '') => { h.meldung(`Schreib eine ganze Zahl ${ab}bis ${tausend(grenze)}.`); zeige(); };
  function zahlFeld(art) {
    const x = zahlAus(art) ?? 0; if (!(x <= HOECHSTENS[art])) return falsch(HOECHSTENS[art]);
    if (x !== h.tag().heute[art]) h.trage(art, () => x); else zeige();
  }
  function koranFeld(e) { // leer: 0 Verse, beim Ziel bleibt das alte
    const id = e?.target.id === 'ziel' ? 'ziel' : 'koran', { ab } = ZAHL[id], x = zahlAus(id) ?? (ab ? zahl(id) : 0);
    if (!(x >= ab && x <= HOECHSTENS.koran)) return falsch(HOECHSTENS.koran, ab ? 'von 1 ' : ''); if (!stelle(id, x)) zeige();
  }
  function abend() {
    const satz = $('satz').value.trim(), s = zahlAus('std'), m = zahlAus('min'), minuten = s === null && m === null ? null : (s ?? 0) * 60 + (m ?? 0), alt = h.tag().heute.abend;
    if (minuten !== null && !(minuten <= 1440)) return falsch(24);
    if (satz !== alt.satz || minuten !== alt.minuten) h.trage('abend', () => ({ satz, minuten })); else zeige();
  }
  for (const [id, fn] of [['o-see', koranFeld], ['o-weg', () => zahlFeld('schritte')], ['o-feuer', abend]]) {
    $(id).addEventListener('submit', e => { e.preventDefault(); const war = document.activeElement; if (war?.matches('input,textarea')) war.blur(); fn(); }); $(id).addEventListener('change', fn);
  }
  $('leiste').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.ort !== ort) gehe(b.dataset.ort); });
  const v = window.visualViewport, tastatur = () => $('feld').style.setProperty('--tasten', Math.max(0, innerHeight - v.height - v.offsetTop) + 'px'); // Feld ueber die Handy-Tastatur heben
  if (v) for (const x of ['resize', 'scroll']) v.addEventListener(x, tastatur);
  return { gehe, zeige };
}
