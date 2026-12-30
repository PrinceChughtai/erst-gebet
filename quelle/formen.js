// Formen der Welt, alles per Code: Gelaende, Berge, Baeume, Tiere, Pinsel-Texturen. Kein Licht, keine Bewegung.
import * as THREE from '../lib/three.module.js';

// ---- Zufall und Rauschen (immer gleich, damit die Welt immer dieselbe ist) ----
export function zufall(saat) {
  return () => { saat |= 0; saat = saat + 0x6D2B79F5 | 0; let t = Math.imul(saat ^ saat >>> 15, 1 | saat); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const weich = (a, b, x) => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const misch = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function rausch(x, y, per = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const p = per ? n => ((n % per) + per) % per : n => n;
  return misch(misch(hash(p(xi), p(yi)), hash(p(xi + 1), p(yi)), u), misch(hash(p(xi), p(yi + 1)), hash(p(xi + 1), p(yi + 1)), u), v);
}
export function fbm(x, y, n = 4, per = 0) {
  let s = 0, a = .5, f = 1, g = 0;
  for (let i = 0; i < n; i++) { s += a * rausch(x * f + i * 17, y * f + i * 31, per * f); g += a; a *= .5; f *= 2; }
  return s / g;
}

// ---- Insel ----
// Vorn ein stiller See, dahinter die Wiese mit dem Licht bei (0,0), hinten Wald, ringsum Wasser
export function hoehe(x, z) {
  const r = Math.hypot(x, z), w = Math.atan2(z, x);
  const rand = 13 + 1.7 * Math.sin(w * 2 + 1) + 1.1 * Math.sin(w * 3.0 + 4) + 1.4 * (fbm(x * .35 + 9, z * .35 + 9, 3) - .5);
  let h = -1.6 + 2.15 * weich(rand + .6, rand - 4.2, r);
  h += weich(rand - 1, rand - 6, r) * (.5 * (fbm(x * .22 + 40, z * .22 + 40, 3) - .42)
    + 1.5 * Math.exp(-((x + 7.5) ** 2 + (z + 4.5) ** 2) / 14) + 1.2 * Math.exp(-((x - 7.8) ** 2 + (z + 3) ** 2) / 11));
  const k = Math.hypot((x - .2) / 4.9, (z - 5.3) / 3.5) + .22 * (fbm(x * .5 + 70, z * .5 + 70, 2) - .5);
  return misch(-.85, h, weich(.72, 1.22, k));
}

export function gelaende() {
  const n = 170, g = new THREE.PlaneGeometry(36, 36, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), e = .12; p.setY(i, hoehe(x, z));
    v.set(hoehe(x - e, z) - hoehe(x + e, z), 2 * e, hoehe(x, z - e) - hoehe(x, z + e)).normalize(); N.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv'); return g;
}

// ---- Berge: ein Ring um den grossen See, mit einem offenen Tal, in dem die Sonne aufgeht (Richtung -z) ----
export function berge() {
  const nw = 420, nr = 34, pos = [], nor = [], idx = [];
  const H = (w, r) => {
    const x = Math.cos(w) * r, z = Math.sin(w) * r, tal = Math.abs(((w + Math.PI / 2 - .13 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const grat = 1 - Math.abs(2 * fbm(x * .035 + 5, z * .035 + 5, 5) - 1), fern = weich(46, 92, r);
    const h = (4 + 26 * fern) * Math.pow(grat, 2.3) * (.45 + .9 * fbm(x * .013 + 3, z * .013 + 3, 2)) * misch(.26, 1, weich(.06, .62, tal));
    return -1.2 + weich(44, 56, r) * (1.6 + h);
  };
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= nw; i++) {
    const w = i / nw * Math.PI * 2, r = 43 + 62 * Math.pow(j / nr, 1.15), e = .5, x = Math.cos(w) * r, z = Math.sin(w) * r;
    pos.push(x, H(w, r), z);
    const dr = (H(w, r + e) - H(w, r - e)) / (2 * e), dw = (H(w + e / r, r) - H(w - e / r, r)) / (2 * e), c = Math.cos(w), s = Math.sin(w);
    const nx = -(dr * c - dw * s), nz = -(dr * s + dw * c), l = Math.hypot(nx, 1, nz); nor.push(nx / l, 1 / l, nz / l);
    if (j < nr && i < nw) { const a = j * (nw + 1) + i, b = a + nw + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  return geo(pos, nor, idx);
}
function geo(pos, nor, idx, mehr = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  for (const k in mehr) g.setAttribute(k, new THREE.Float32BufferAttribute(mehr[k][0], mehr[k][1])); if (idx) g.setIndex(idx); return g;
}

// ---- Baeume: Kronen aus vielen Blatt-Tupfen, Normalen wie eine weiche Kugel ----
export const BAEUME = [ // x, z, Groesse, Art (0 Laub, 1 Nadel), Farbton
  [-4.6, -3.4, 1.25, 0, .1], [-7.4, -1.6, 1.05, 0, .6], [-6.4, -6.2, 1.2, 1, .2], [-8.8, -4.6, 1.35, 1, .5], [-3.2, -8.2, 1.0, 1, .8], [-9.6, 1.2, .95, 0, .9],
  [5.2, -4.4, 1.2, 1, .4], [6.9, -2.6, 1.45, 1, .1], [7.6, -5.4, 1.15, 0, .3], [5.2, -8.6, .9, 1, .7], [8.9, -.6, 1.0, 1, .6], [9.6, 2.6, 1.05, 0, .5],
  [-8.4, 6.6, 1.0, 0, .2], [7.6, 8.4, .95, 1, .3], [-4.6, 10.2, .8, 0, .7], [3.0, -9.4, .72, 0, .4],
];
export function wald() {
  const z = zufall(7), b = { pos: [], nor: [], ecke: [], art: [], idx: [] }, st = { pos: [], nor: [], idx: [] }, kugeln = [], staemme = [];
  const karte = (x, y, zz, nx, ny, nz, gr, ton, tiefe, form) => {
    const i = b.pos.length / 3, d = z() * 6.283;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.pos.push(x, y, zz); b.nor.push(nx, ny, nz); b.ecke.push(u, v, form ? (z() - .5) * .5 * 0 + (d - 3.14) * .12 : d); b.art.push(gr, ton, tiefe, form); }
    b.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const rohr = (pkt, r0, r1) => { // gebogenes, spitz zulaufendes Rohr
    const k = new THREE.CatmullRomCurve3(pkt.map(p => new THREE.Vector3(...p))), n = 7, m = 7, fr = k.computeFrenetFrames(n), o = st.pos.length / 3;
    for (let i = 0; i <= n; i++) { const c = k.getPoint(i / n), r = misch(r0, r1, i / n) * (i === 0 ? 1.45 : 1);
      for (let j = 0; j <= m; j++) { const a = j / m * 6.2832, d = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); st.pos.push(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); st.nor.push(d.x, d.y, d.z);
        if (i < n && j < m) { const q = o + i * (m + 1) + j; st.idx.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); } } }
  };
  const blob = (x, y, zz, r, ton, n, mitte, hoch) => {
    kugeln.push([x, y, zz, r]);
    for (let i = 0; i < n; i++) {
      const u = 1 - 2 * (i + .5) / n, w = i * 2.39996 + z(), s = Math.sqrt(1 - u * u), dx = s * Math.cos(w), dy = u, dz = s * Math.sin(w), q = r * (.72 + .3 * z());
      const px = x + dx * q, py = y + dy * q * .82, pz = zz + dz * q;
      let nx = dx + (px - mitte[0]) / hoch, ny = dy + (py - mitte[1]) / hoch + .25, nz = dz + (pz - mitte[2]) / hoch; const l = Math.hypot(nx, ny, nz);
      karte(px, py, pz, nx / l, ny / l, nz / l, r * (.5 + .16 * z()), ton + (z() - .5) * .35, klemm((py - (mitte[1] - hoch * .8)) / (hoch * 1.7)), 0);
    }
  };
  for (const [x, zz, g, art, ton] of BAEUME) {
    const y = hoehe(x, zz) - .06;
    if (art === 0) {
      const H = 2.0 * g, m = [x, y + H + .75 * g, zz], bx = (z() - .5) * .5, bz = (z() - .5) * .5;
      rohr([[x, y, zz], [x + bx * .5, y + H * .5, zz + bz * .5], [x + bx * .2, y + H * 1.15, zz + bz * .2]], .15 * g, .07 * g); staemme.push([x, zz, y + H, .16 * g]);
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + z(), r = .85 * g; rohr([[x + bx * .4, y + H * .55, zz + bz * .4], [x + Math.cos(a) * r * .5, y + H * .85, zz + Math.sin(a) * r * .5], [x + Math.cos(a) * r, y + H * 1.1, zz + Math.sin(a) * r]], .06 * g, .025 * g); }
      blob(m[0], m[1] + .45 * g, m[2], .95 * g, ton, 34, m, 1.6 * g);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + z() * .7, r = (.85 + .25 * z()) * g; blob(m[0] + Math.cos(a) * r, m[1] - (.1 + .4 * z()) * g, m[2] + Math.sin(a) * r, (.6 + .2 * z()) * g, ton, 22, m, 1.6 * g); }
    } else {
      const H = 4.3 * g; rohr([[x, y, zz], [x + .03, y + H * .5, zz], [x, y + H * .95, zz]], .12 * g, .015 * g); staemme.push([x, zz, y + H * .8, .13 * g]);
      const lagen = 15;
      for (let l = 0; l < lagen; l++) { const t = l / (lagen - 1), r = (1.12 * (1 - t) ** .9 + .06) * g * (l % 2 ? .86 : 1.04), yy = y + H * (.17 + .81 * t), n = Math.round(5 + 13 * (1 - t));
        if (l % 2 === 0) kugeln.push([x, yy, zz, r * .8]);
        for (let i = 0; i < n; i++) { const a = i / n * 6.283 + l * .9 + z() * .4, q = r * (.55 + .3 * z()), c = Math.cos(a), s = Math.sin(a); karte(x + c * q, yy - q * .22 + (z() - .5) * .1, zz + s * q, c * .82, .5, s * .82, (.32 * (1 - t) + .24) * g * (.9 + .3 * z()), ton + (z() - .5) * .3, .25 + .6 * t + .15 * z(), 1); } }
    }
  }
  // Buesche
  for (const [x, zz, r] of [[-3.5, -1.6, .42], [-2.9, -2.1, .3], [3.7, -2.3, .45], [4.3, -1.7, .32], [-5.2, 3.4, .4], [5.6, 4.0, .42], [-1.6, -6.8, .5], [2.6, -6.4, .4], [-6.5, 8.6, .45], [3.1, 10.2, .4], [-9.4, -1.4, .5]]) {
    const y = hoehe(x, zz); blob(x, y + r * .55, zz, r, z(), 20, [x, y + r * .4, zz], r * 1.3); blob(x + r * .8, y + r * .35, zz + .1, r * .7, z(), 14, [x, y + r * .4, zz], r * 1.3); }
  return { laub: geo(b.pos, b.nor, b.idx, { ecke: [b.ecke, 3], art: [b.art, 4] }), stamm: geo(st.pos, st.nor, st.idx), kugeln, staemme };
}

// ---- Weiche Koerper aus Kapseln (Oberflaechen-Netz), fuer Tiere und Steine ----
const kapsel = (a, b, r0, r1) => (x, y, z) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], t = klemm(((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz + 1e-9));
  return Math.hypot(x - a[0] - bx * t, y - a[1] - by * t, z - a[2] - bz * t) - misch(r0, r1, t);
};
const vereint = (teile, k) => (x, y, z) => { let d = 9; for (const f of teile) { const e = f(x, y, z), h = klemm(.5 + .5 * (e - d) / k); d = misch(e, d, h) - k * h * (1 - h); } return d; };
function netz(f, lo, hi, s) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), I = (i, j, k) => i + n[0] * (j + n[1] * k), W = new Float32Array(n[0] * n[1] * n[2]), V = new Int32Array(W.length).fill(-1), pos = [], nor = [], idx = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) W[I(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const K = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    for (const e of K) { const a = W[I(i + e[0], j + e[1], k + e[2])], b = W[I(i + e[3], j + e[4], k + e[5])]; if (a < 0 !== b < 0) { const t = a / (a - b); x += misch(e[0], e[3], t); y += misch(e[1], e[4], t); z += misch(e[2], e[5], t); c++; } }
    if (!c) continue;
    const px = lo[0] + (i + x / c) * s, py = lo[1] + (j + y / c) * s, pz = lo[2] + (k + z / c) * s, e = s * .5; V[I(i, j, k)] = pos.length / 3; pos.push(px, py, pz);
    const nx = f(px + e, py, pz) - f(px - e, py, pz), ny = f(px, py + e, pz) - f(px, py - e, pz), nz = f(px, py, pz + e) - f(px, py, pz - e), l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l);
  }
  const vier = (a, b, c, d, um) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; um ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = W[I(i, j, k)] < 0;
    if (a !== W[I(i + 1, j, k)] < 0) vier(V[I(i, j - 1, k - 1)], V[I(i, j, k - 1)], V[I(i, j, k)], V[I(i, j - 1, k)], !a);
    if (a !== W[I(i, j + 1, k)] < 0) vier(V[I(i - 1, j, k - 1)], V[I(i - 1, j, k)], V[I(i, j, k)], V[I(i, j, k - 1)], !a);
    if (a !== W[I(i, j, k + 1)] < 0) vier(V[I(i - 1, j - 1, k)], V[I(i, j - 1, k)], V[I(i, j, k)], V[I(i - 1, j, k)], !a);
  }
  return { pos, nor, idx };
}
const farbe = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mfarbe = (a, b, t) => a.map((v, i) => misch(v, b[i], klemm(t)));
function bemalt(m, malen, biege) { const f = [], w = []; for (let i = 0; i < m.pos.length; i += 3) { f.push(...malen(m.pos[i], m.pos[i + 1], m.pos[i + 2], m.nor[i + 1])); w.push(biege ? biege(m.pos[i], m.pos[i + 1], m.pos[i + 2]) : 0); } return geo(m.pos, m.nor, m.idx, { farbe: [f, 3], biege: [w, 1] }); }

export function reh() {
  const T = [kapsel([-.36, .87, 0], [.28, .85, 0], .165, .17), kapsel([-.1, .82, 0], [.2, .8, 0], .15, .16), kapsel([.3, .92, 0], [.55, 1.28, 0], .125, .062), kapsel([.55, 1.33, 0], [.66, 1.3, 0], .082, .066), kapsel([.66, 1.3, 0], [.82, 1.23, 0], .052, .034), kapsel([-.5, .95, 0], [-.58, .84, 0], .045, .03)];
  for (const s of [-1, 1]) T.push(kapsel([.26, .78, s * .08], [.27, .46, s * .085], .085, .036), kapsel([.27, .46, s * .085], [.265, .02, s * .085], .034, .024), kapsel([-.36, .82, s * .09], [-.4, .52, s * .095], .13, .045), kapsel([-.4, .52, s * .095], [-.47, .38, s * .095], .04, .03), kapsel([-.47, .38, s * .095], [-.42, .02, s * .095], .03, .024), kapsel([.52, 1.4, s * .05], [.45, 1.5, s * .15], .03, .02));
  const m = netz(vereint(T, .055), [-.7, -.02, -.3], [.92, 1.6, .3], .032), O = farbe('#a86a38'), D = farbe('#7c4a26'), B = farbe('#ecd9b4'), S = farbe('#2c1d15');
  return bemalt(m, (x, y, z, ny) => {
    let c = mfarbe(O, D, weich(.85, 1.02, y) * weich(.5, .2, x) * .8); c = mfarbe(c, B, weich(-.2, -.85, ny) * weich(.55, .7, y) * .9); c = mfarbe(c, D, weich(.4, .05, y) * .5);
    if (x < -.5 && y > .75) c = mfarbe(c, B, .9); c = mfarbe(c, S, weich(.79, .83, x)); if (y < .06) c = S;
    if (Math.hypot(x - .63, y - 1.35, Math.abs(z) - .06) < .026) c = S.map(v => v * .4);
    const f = Math.sin(x * 38 + 2) * Math.sin(y * 34) * Math.sin(z * 30 + 1.5 * Math.sign(z)); if (x < .15 && x > -.45 && y > .84 && f > .5) c = mfarbe(c, B, .75); return c;
  }, (x, y) => weich(.0, .55, (x - .3) * .57 + (y - .92) * .82) * (x > .2 ? 1 : 0));
}
export function schwan() {
  const T = [kapsel([-.26, .13, 0], [.14, .12, 0], .13, .15), kapsel([-.22, .2, .07], [.08, .2, .09], .09, .12), kapsel([-.22, .2, -.07], [.08, .2, -.09], .09, .12), kapsel([-.36, .2, 0], [-.5, .29, 0], .08, .02),
    kapsel([.22, .17, 0], [.33, .34, 0], .085, .055), kapsel([.33, .34, 0], [.27, .53, 0], .05, .04), kapsel([.27, .53, 0], [.32, .68, 0], .038, .038), kapsel([.32, .68, 0], [.41, .69, 0], .046, .042), kapsel([.43, .685, 0], [.54, .65, 0], .026, .014)];
  const m = netz(vereint(T, .04), [-.62, -.08, -.3], [.62, .82, .3], .027), W = farbe('#f4f1e8'), G = farbe('#c9cfd6'), O = farbe('#e08a3c'), S = farbe('#1d1a1c');
  return bemalt(m, (x, y, z, ny) => { let c = mfarbe(W, G, weich(.2, -.6, ny) * .6 + .25 * weich(.3, .8, Math.sin(x * 40 + Math.abs(z) * 30)) * weich(.05, -.2, x)); if (x > .455 && y > .55) c = O; if (Math.hypot(x - .44, y - .7, Math.abs(z) - .03) < .024) c = S; return c; });
}
export function stein(saat) {
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, v = new THREE.Vector3(), pos = [], nor = [];
  const R = d => 1 + .55 * (fbm(d.x * 1.3 + saat * 7 + d.z, d.y * 1.4 + saat * 3 - d.z, 3) - .5) + .1 * (fbm(d.x * 5 + saat, d.y * 5 + d.z * 5, 2) - .5);
  const P = d => d.clone().multiplyScalar(R(d));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const a = new THREE.Vector3(v.y, v.z, -v.x).cross(v).normalize(), b = v.clone().cross(a), e = .05, m = P(v);
    const n = P(v.clone().addScaledVector(a, e).normalize()).sub(m).cross(P(v.clone().addScaledVector(b, e).normalize()).sub(m)).normalize(); if (n.dot(v) < 0) n.negate(); pos.push(m.x, m.y * .62, m.z); nor.push(n.x, n.y, n.z);
  }
  return geo(pos, nor, null);
}
export function vogel() { // zwei Fluegel mit Knick, x = Spannweite
  const p = [], k = [[0, 0, -.2], [0, 0, .28], [.45, .06, -.16], [.45, .06, .12], [1.05, 0, .16]];
  for (const s of [-1, 1]) for (const d of [[0, 1, 2], [2, 1, 3], [2, 3, 4]]) for (const i of d) p.push(k[i][0] * s, k[i][1], k[i][2]);
  p.push(-.07, 0, 0, .07, 0, 0, 0, 0, -.42, -.07, 0, 0, .07, 0, 0, 0, 0, .4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g;
}

// ---- Texturen ----
export function rauschTextur() { // R grob, G anders grob, B fein, A Pinselstriche; kachelt
  const n = 256, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, i = (y * n + x) * 4;
    d[i] = 255 * weich(.2, .8, fbm(u * 8, v * 8, 4, 8)); d[i + 1] = 255 * weich(.2, .8, fbm(u * 8 + .5, v * 8, 4, 8) * .5 + fbm(v * 6, u * 6, 3, 6) * .5); d[i + 2] = 255 * fbm(u * 32, v * 32, 2, 32); d[i + 3] = 255 * weich(.25, .75, fbm(u * 40, v * 8, 2, 8)); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function leinwand(w, h, malen) { const c = document.createElement('canvas'); c.width = w; c.height = h; malen(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.premultiplyAlpha = false; return t; }
export function laubTextur() { // links Laub, rechts Nadelzweig; R = Helligkeit des Tupfens
  return leinwand(512, 256, c => { const z = zufall(3);
    for (let i = 0; i < 95; i++) { const w = z() * 6.283, r = Math.sqrt(z()) * 92, g = 110 + 145 * (i / 95) * (.6 + .4 * z()) | 0; c.save(); c.translate(128 + Math.cos(w) * r, 128 + Math.sin(w) * r); c.rotate(w + (z() - .5) * 1.6); c.fillStyle = `rgb(${g},${g},${g})`; c.beginPath(); c.moveTo(-17, 0); c.quadraticCurveTo(0, -12 - 5 * z(), 21, 0); c.quadraticCurveTo(0, 12 + 5 * z(), -17, 0); c.fill(); c.restore(); }
    for (let i = 0; i < 150; i++) { const t = i / 150, x = 384 + (z() - .5) * 210, k = 1 - Math.abs(x - 384) / 112, y = 60 + t * 75 + (1 - k) * 46, l = (48 + 45 * z()) * (.45 + .55 * k), g = 235 - 120 * t + 40 * z() | 0; c.strokeStyle = `rgb(${g},${g},${g})`; c.lineWidth = 7 + 5 * z(); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (x - 384) * .12, y + l * .5, x + (x - 384) * .22, y + l); c.stroke(); } });
}
export function wolkenTextur() { // R = Licht von oben, A = Dichte; 2 Wolken untereinander
  return leinwand(1024, 1024, c => { const z = zufall(21);
    for (const o of [0, 512]) { const T = [];
      for (let i = 0; i < 260; i++) { const u = (z() + z() + z()) / 3 * 2 - 1, k = Math.max(0, 1 - Math.abs(u) ** 1.7); T.push([512 + u * 640 * .62, o + 350 - Math.pow(z(), 1.4) * 205 * k, (16 + 62 * z() * z()) * (.35 + .65 * k)]); }
      T.sort((a, b) => a[1] - b[1]);
      for (const [x, y, r] of T) { const g = c.createRadialGradient(x - r * .15, y - r * .35, r * .1, x, y, r), h = klemm(1 - (y - o - 120) / 300), a = 150 + 105 * h | 0, d = 60 + 110 * h | 0; g.addColorStop(0, `rgba(${a},${a},${a},.85)`); g.addColorStop(.6, `rgba(${(a + d) >> 1},${(a + d) >> 1},${(a + d) >> 1},.55)`); g.addColorStop(1, `rgba(${d},${d},${d},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      c.globalCompositeOperation = 'destination-out'; const g = c.createLinearGradient(0, o + 330, 0, o + 440); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(0, o + 330, 1024, 182); c.globalCompositeOperation = 'source-over'; } });
}

// ---- Schatten-Karte der Insel: R Schatten deines Lichts, G Schatten der Sonne, B Dunkel unter Kronen, A Hoehe ----
export const KARTE = 36, H_MIN = -1.7, H_WEITE = 4.6;
export function schattenKarte(licht, sonne, kugeln, staemme) {
  const n = 256, d = new Uint8Array(n * n * 4), S = sonne.clone().normalize();
  const nahe = (p, r, max, k) => { const vx = k[0] - p[0], vy = k[1] - p[1], vz = k[2] - p[2], t = klemm(vx * r.x + vy * r.y + vz * r.z, 0, max); return Math.hypot(vx - r.x * t, vy - r.y * t, vz - r.z * t); };
  const L = new THREE.Vector3();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + .5) / n - .5) * KARTE, z = ((j + .5) / n - .5) * KARTE, y = hoehe(x, z), p = [x, y + .03, z], o = (j * n + i) * 4; let a = 1, b = 1, c = 1;
    L.set(licht.x - x, licht.y - y, licht.z - z); const l = L.length(); L.divideScalar(l);
    if (Math.hypot(x, z) < 17) {
      for (const k of kugeln) { const r = k[3]; a *= weich(r * .5, r * 1.15, nahe(p, L, l, k)); b *= weich(r * .4, r * 1.25, nahe(p, S, 40, k)); c *= 1 - .3 * weich(r * 1.5, r * .3, Math.hypot(x - k[0], z - k[2])) * weich(2.6, .3, k[1] - y); }
      for (const [sx, sz, oben, r] of staemme) { const q = Math.hypot(L.x, L.z), t = klemm(((sx - x) * L.x + (sz - z) * L.z) / (q * q), 0, l); if (y + L.y * t < oben) a *= weich(r * .5, r * 1.5, Math.hypot(sx - x - L.x * t, sz - z - L.z * t)); }
    }
    d[o] = 255 * a; d[o + 1] = 255 * b; d[o + 2] = 255 * klemm(c, .3); d[o + 3] = 255 * klemm((y - H_MIN) / H_WEITE);
  }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
