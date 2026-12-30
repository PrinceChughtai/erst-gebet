// Orte der Welt: Blickpunkt, Winkel, Abstand. Die Kamera dreht immer um den Blickpunkt, darum gehen Finger und Zoom an jedem Ort gleich.
export const FEUER = [1.75, 1.3]; // in der echteren Welt kommt er aus formen-klar.js
export const orteBauen = (H, licht) => ({ // ziel, dreh, neig, weit, naeher als `nah` werden Blaetter durchsichtig, Grenzen fuer Neigung und Abstand, tief = Mindesthoehe ueber dem Boden
  wiese:    { name: 'Wiese mit Licht', ziel: [0, licht.y - .1, -.1], dreh: 0, neig: .13, weit: 9.6, nah: 5.4, neigG: [.03, .52], weitG: [6.2, 11.5], tief: .75 },
  see:      { name: 'See', ziel: [.1, .42, 3.6], dreh: .35, neig: .1, weit: 5.6, nah: 1.6, neigG: [.03, .6], weitG: [3.5, 7], tief: .5 },
  baum:     { name: 'Großer Baum', ziel: [-4.6, 2.7, -3.4], dreh: 1.02, neig: -.12, weit: 5.6, nah: 1.6, neigG: [-.25, .45], weitG: [3.2, 7.5], tief: .6 },
  weg:      { name: 'Weg zum Berg', ziel: [.75, 1.0, -9.4], dreh: -.06, neig: .13, weit: 6.2, nah: 1.6, neigG: [.02, .5], weitG: [3, 8], tief: .8 },
  feuer:    { name: 'Lagerfeuer', ziel: [FEUER[0], H(...FEUER) + .3, FEUER[1]], dreh: .55, neig: .3, weit: 2.9, nah: 1.2, neigG: [.08, .8], weitG: [1.7, 5], tief: .4 },
  horizont: { name: 'Horizont', ziel: [1.9, 1.75, -18], dreh: -.1, neig: .02, weit: 5.4, nah: 1.6, neigG: [-.12, .4], weitG: [4, 7], tief: 1.1 },
});
