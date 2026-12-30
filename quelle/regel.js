// Licht-Regel. Rein rechnen, kein Bild, kein Speichern.
const Regel = (() => {
  const BODEN = 5, OHNE_SONNE = 95, GEBET = 14.5, OFFEN = 5, TAGE_BIS_SONNE = 7, DHIKR = .1, DHIKR_TAG = 20; // 2,9 * 5 und 1 * 5, geteilt durch das Ziel
  const rund = x => Math.round(x * 1e6) / 1e6;
  const neu = ziel => ({ licht: BODEN, ziel, heute: 0, folge: 0, tage: 0, hasanat: 0, dhikr: 0 }); // dhikr = Tipps von heute, die Licht gegeben haben
  function gebet(s) {
    if (s.heute >= s.ziel) return s;
    const n = { ...s, heute: s.heute + 1 };
    if (n.heute === 1) n.tage++;
    if (n.heute === n.ziel) n.folge++;
    n.licht = rund(Math.max(s.licht, Math.min(OHNE_SONNE, s.licht + GEBET / n.ziel)));
    // Das letzte Stueck gibt es nur als Ganzes: 7 volle Tage in Folge, dann geht die Sonne auf
    if (n.heute === n.ziel && n.folge >= TAGE_BIS_SONNE && n.licht >= OHNE_SONNE) n.licht = 100;
    return n;
  }
  function tagEnde(s) {
    const offen = s.ziel - s.heute;
    return { ...s, heute: 0, dhikr: 0, folge: offen ? 0 : s.folge, licht: rund(Math.max(BODEN, s.licht - offen * OFFEN / s.ziel)) };
  }
  function dhikr(s, tipps) { // +0,1 % je Tipp, hoechstens 2 % am Tag, nie das letzte Stueck
    const n = Math.min(tipps, DHIKR_TAG - s.dhikr); if (n <= 0) return s;
    return { ...s, dhikr: s.dhikr + n, licht: rund(Math.max(s.licht, Math.min(OHNE_SONNE, s.licht + n * DHIKR))) };
  }
  function vollerTag(s) {
    if (s.heute >= s.ziel) s = tagEnde(s);
    while (s.heute < s.ziel) s = gebet(s);
    return tagEnde(s);
  }
  function vergessen(s) {
    if (s.heute >= s.ziel) s = tagEnde(s);
    return tagEnde({ ...s, heute: 0 });
  }
  return { neu, gebet, dhikr, tagEnde, vollerTag, vergessen };
})();
if (typeof module !== 'undefined') module.exports = Regel;
