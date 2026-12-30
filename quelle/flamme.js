// Die Flamme der Serie: Rauschen steigt auf und formt Feuer. Dieselbe Farbe wie das Licht in der Welt. Klein gerechnet, weich vergroessert.
const N = 64, R = Float32Array.from({ length: N * N }, () => Math.random()), weich = t => t * t * (3 - 2 * t);
function rausch(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = weich(x - i), v = weich(y - j), a = (j & 63) * N, b = (j + 1 & 63) * N, l = i & 63, r = i + 1 & 63;
  return (R[a + l] * (1 - u) + R[a + r] * u) * (1 - v) + (R[b + l] * (1 - u) + R[b + r] * u) * v;
}
const stufe = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return weich(x); };
// 0 Gebete: nur Glut. Danach waechst sie, zuerst schnell, bei 100 ist sie voll
export const kraft = reihe => reihe ? Math.min(1, .42 + .58 * Math.log(reihe) / Math.log(100)) : 0;
export function flamme(leinwand, breit, hoch) {
  leinwand.width = breit; leinwand.height = hoch;
  const c = leinwand.getContext('2d'), bild = c.createImageData(breit, hoch), p = bild.data;
  return (zeit, k) => {
    const h = k ? .34 + .54 * k : .15, dick = k ? .21 + .12 * k : .15, puls = 1 + .04 * Math.sin(zeit * 2.3) + .03 * Math.sin(zeit * 5.1);
    for (let j = 0, o = 0; j < hoch; j++) for (let i = 0; i < breit; i++, o += 4) {
      const y = 1 - (j + .5) / hoch - .03, x = ((i + .5) / breit - .5) * 1.02, t = y / (h * puls); // t = 0 Fuss, 1 Spitze
      if (t <= 0 || t >= 1) { p[o + 3] = 0; continue; }
      const wind = ((rausch(x * 2 + 9, y * 3 - zeit * 1.5) - .5) * .42 + (rausch(x * 6 + 50, y * 7 - zeit * 2.8) - .5) * .16) * t * (k ? 1 : .2), zunge = rausch(x * 9 + 31, y * 5 - zeit * 2.6);
      const e = 1.95 * Math.sqrt(t) * Math.pow(1 - t, .9) * dick - Math.abs(x + wind) - (k ? .2 : .04) * Math.max(0, zunge - .3) * t; // Tropfen, oben in Zungen zerrissen
      const hitze = stufe(-.03, .7 * dick, e) * (k ? 1 : .6 + .12 * Math.sin(zeit * 1.7)), kern = stufe(.55, 1, hitze) * (1 - stufe(.2, .75, t)); // innen fast weiss, aussen warm, am Rand Glut
      p[o] = 255; p[o + 1] = 112 + 92 * stufe(.1, .85, hitze) + 40 * kern; p[o + 2] = 34 + 92 * stufe(.3, 1, hitze) + 92 * kern; p[o + 3] = 255 * stufe(0, .42, hitze);
    }
    c.putImageData(bild, 0, 0);
  };
}
