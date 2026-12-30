// Die 3D-Welt: Alles ist von Anfang an da. Nur das Licht aendert sich.
// Nach aussen: bauWelt(canvas, {ruhig}) -> { z, zeichne, start, stopp, punkt, drehe, zoome, messung, ort(name), orte, szene }
//   z.hell 5..100 = Helligkeit, z.ankunft 0..1 = Licht sinkt herab, z.welle 0..1 = Lichtring nach einem Gebet, z.heben = Bild nach oben schieben
import * as THREE from '../lib/three.module.js';
import * as F from './formen.js';
import { FEUER, orteBauen } from './orte.js';

const LICHT_ORT = new THREE.Vector3(0, 0, -.1); LICHT_ORT.y = F.hoehe(0, -.1) + 1.55;
const SONNE_WINKEL = -Math.PI / 2 + .13; // Azimut des Tals

// ---- Farb-Drehbuch: jede Zeile ist ein Moment auf dem Weg von dunkel zu hell ----
const f = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
const BUCH = [ // hell, Reichweite, Kraft, Himmelslicht oben, unten, Zenit, Horizont, Glut am Tal, Sonnenlicht, Sterne, Sonne ueber dem Horizont, Wolken hell, Wolken dunkel
  [5,   .62,  .95, f('#020407'),     f('#000000'),     f('#000001'), f('#010204'), f('#000000'), f('#000000'),       0,   -.12, f('#010203'), f('#000001')],
  [8,   1.2,  1.45, f('#03060c'),     f('#000101'),     f('#000102'), f('#010307'), f('#000000'), f('#000000'),       0,   -.12, f('#02040a'), f('#010203')],
  [20,  2.0,  1.7,  f('#060d18'),     f('#020305'),     f('#010308'), f('#030710'), f('#000000'), f('#000000'),       .1,  -.12, f('#050a14'), f('#020409')],
  [35,  3.4,  2.0,  f('#0f1d33'),     f('#060a10'),     f('#030918'), f('#08142a'), f('#02060c'), f('#000000'),       .45, -.12, f('#0c1830'), f('#050b1a')],
  [50,  6.2,  2.1,  f('#223b60'),     f('#0c1522'),     f('#071536'), f('#1a3560'), f('#0c1c30'), f('#05080f'),       1,   -.1,  f('#213d68'), f('#0d1c3a')],
  [65,  9.5,  2.0,  f('#3d5f8c'),     f('#1a2839'),     f('#122d5c'), f('#4a6a96'), f('#3a3048'), f('#141826'),       .8,  -.08, f('#5a78a4'), f('#24406c')],
  [80,  12,   1.8,  f('#6885a8'),     f('#33414a'),     f('#2f5a90'), f('#a8a4b0'), f('#a8604c'), f('#5a3c40'),       .25, -.05, f('#d8a8a4'), f('#5c7098')],
  [95,  14,   1.5,  f('#93a9bf'),     f('#5c6258'),     f('#4f86bb'), f('#efc4a0'), f('#ec8a4c'), f('#c07a58', 1.1),  0,   -.015, f('#ffd9b8'), f('#93a0bc')],
  [100, 14,   .6,  f('#9db9d2', .82), f('#66694c'),   f('#4c96d4'), f('#ffe2b0'), f('#ffb458', .9), f('#ffd49a', 2.0), 0, .125, f('#fff6e4', 1.1), f('#a9b8d0')],
];
const NAMEN = ['reich', 'kraft', 'oben', 'unten', 'zenit', 'horizont', 'glut', 'sonnenlicht', 'sterne', 'sonne', 'wolkeH', 'wolkeD'];

const KOPF = /* glsl */`
precision highp float;
uniform float uZeit, uReich, uKraft, uSterne, uSonne, uWelle, uSpiegel, uSchatten;
uniform vec3 uLicht, uSonnenDir, uOben, uUnten, uZenit, uHorizont, uGlut, uSonnenlicht, uWolkeH, uWolkeD;
uniform sampler2D uRausch, uKarte;
const vec3 WARM = vec3(1., .66, .32);
float hoehe(vec4 k){ return k.a * ${F.H_WEITE.toFixed(2)} + ${F.H_MIN.toFixed(2)}; }
vec4 karte(vec2 p){ return texture2D(uKarte, p / ${F.KARTE.toFixed(1)} + .5); }`;
const MALEN = /* glsl */`
vec3 himmel(vec3 d){
  float y = max(d.y, 0.), nah = max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(uSonnenDir.x, 0., uSonnenDir.z))), 0.);
  vec3 c = mix(mix(mix(uHorizont, uZenit, .62), uHorizont, smoothstep(-.2, .9, dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(uSonnenDir.x, 0., uSonnenDir.z))))), uZenit, 1. - exp(-y * 4.6));
  c = mix(c, uGlut, pow(nah, 5.) * exp(-y * 6.5) * .85);
  return c;
}
// Dein Licht ist eine echte Lichtquelle: Richtung, Entfernung und Schatten zaehlen
vec3 beleuchte(vec3 alb, vec3 N, vec3 P, float weich, vec3 karte){
  vec3 L = uLicht - P; float d = length(L); L /= d;
  float r = d / uReich, a = uKraft / (1. + r * r * 1.6) * exp(-r * r * .22) * smoothstep(5., .8, r);
  float n = texture2D(uRausch, P.xz * .09).r; a *= mix(.72, 1.25, n);
  float w = clamp((dot(N, L) + weich) / (1. + weich), 0., 1.);
  float ring = uWelle * 30.; a += (1. - uWelle) * step(.001, uWelle) * 1.5 * exp(-pow((d - ring) / (1.2 + ring * .12), 2.));
  vec3 e = WARM * a * w * mix(1., karte.r, uSchatten);
  e += uSonnenlicht * clamp((dot(N, uSonnenDir) + weich) / (1. + weich), 0., 1.) * mix(.18, 1., karte.g);
  e += mix(uUnten, uOben, N.y * .5 + .5) * karte.b;
  return alb * e;
}
vec3 dunst(vec3 c, vec3 P){
  vec3 v = P - cameraPosition; float d = length(v); v /= d;
  float t = 1. - exp(-pow(d * .0085, 1.45)); t = max(t, (1. - exp(-d * .02)) * .8 * smoothstep(5., -1., P.y) * smoothstep(20., 55., d));
  return mix(c, himmel(vec3(v.x, .02, v.z)), clamp(t, 0., .93));
}
vec4 fertig(vec3 c, float a){ // weiche Belichtung, dazu feines Korn gegen Streifen im Dunkeln
  c = 1. - exp(-c * 1.55); c = pow(c, vec3(1. / 2.2));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.;
  return vec4(c, a);
}`;
const FEST_V = /* glsl */`
varying vec3 vP, vN; varying vec4 vF;
#ifdef TIER
attribute vec3 farbe; attribute float biege; uniform float uBeuge; uniform vec2 uGelenk;
#endif
#ifdef INSTANZ
attribute vec3 iTon;
#endif
void main(){
  vec3 p = position, n = normal; vF = vec4(1.);
  #ifdef TIER
    vF = vec4(farbe, 1.); float w = uBeuge * biege, c = cos(w), s = sin(w); vec2 q = p.xy - uGelenk; p.xy = uGelenk + vec2(q.x * c + q.y * s, -q.x * s + q.y * c); n.xy = vec2(n.x * c + n.y * s, -n.x * s + n.y * c);
  #endif
  vec4 P = vec4(p, 1.);
  #ifdef INSTANZ
    P = instanceMatrix * P; n = mat3(instanceMatrix) * n; vF.rgb = iTon;
  #endif
  P = modelMatrix * P; vP = P.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * P;
}`;
const FEST_F = /* glsl */`
varying vec3 vP, vN; varying vec4 vF;
void main(){
  if (uSpiegel > .5 && vP.y < 0.) discard;
  vec3 N = normalize(vN), k = vec3(1.), alb; float weich = .35;
  vec4 r = texture2D(uRausch, vP.xz * .13), r2 = texture2D(uRausch, vP.xz * .031 + .3), st = texture2D(uRausch, vP.zx * .3);
  #ifdef BODEN
    k = karte(vP.xz).rgb;
    alb = mix(vec3(.050, .135, .040), vec3(.20, .33, .070), r.r); alb = mix(alb, vec3(.33, .36, .10), smoothstep(.55, .9, r2.g) * .55); alb *= .82 + .4 * st.a;
    alb = mix(alb, vec3(.12, .075, .035) * (.7 + .7 * r.b), smoothstep(.62, .85, r.g * (.6 + .5 * r2.r)) * .5);
    vec3 sand = mix(vec3(.36, .27, .16), vec3(.52, .42, .27), r.g) * (.85 + .3 * st.b);
    alb = mix(sand, alb, smoothstep(.05, .30, vP.y + (r.r - .5) * .22)); alb = mix(alb, vec3(.05, .13, .12), smoothstep(.0, -.7, vP.y)); weich = .5;
  #endif
  #ifdef BERG
    float h = vP.y + (r2.r - .5) * 5., steil = 1. - N.y;
    alb = mix(vec3(.055, .13, .06), vec3(.12, .20, .07), r2.g) * (.75 + .5 * r.r); alb = mix(alb, mix(vec3(.16, .15, .17), vec3(.29, .26, .25), st.a), smoothstep(.22, .52, steil + h * .012));
    alb = mix(alb, vec3(.86, .88, .95), smoothstep(10.5, 14., h + (N.y - .6) * 9.)); weich = .25; k.g = 1.;
  #endif
  #ifdef STEIN
    alb = mix(vec3(.13, .125, .13), vec3(.30, .28, .26), st.a * .6 + r.r * .4); alb = mix(alb, vec3(.12, .20, .05), smoothstep(.45, .8, N.y + (r.g - .5) * .6)); alb *= vF.rgb; k = vec3(1., .8, smoothstep(-.1, .5, N.y + .35));
  #endif
  #ifdef RINDE
    alb = mix(vec3(.10, .062, .036), vec3(.22, .14, .08), texture2D(uRausch, vec2(vP.x + vP.z, vP.y * .25) * .9).a); k = vec3(1., .75, .8);
  #endif
  #ifdef TIER
    alb = vF.rgb * (.9 + .2 * st.a); weich = .55; k = vec3(1., 1., .75 + .25 * smoothstep(-.8, .2, N.y));
  #endif
  vec3 c = beleuchte(alb, N, vP, weich, k);
  #ifndef BERG
    vec3 V = normalize(cameraPosition - vP); c += uSonnenlicht * alb * pow(clamp(1. - dot(N, V), 0., 1.), 3.) * max(dot(-V, uSonnenDir), 0.) * .9; // Lichtkante gegen die Sonne
  #endif
  #ifdef BODEN
    c *= mix(1., .55, smoothstep(.0, -.5, vP.y));
  #endif
  gl_FragColor = fertig(dunst(c, vP), 1.);
}`;
const LAUB_V = /* glsl */`
attribute vec3 ecke; attribute vec4 art; varying vec3 vP, vN; varying vec4 vA; varying vec2 vU;
void main(){
  vec3 p = position; float w = texture2D(uRausch, p.xz * .02 + uZeit * .012).g - .5; p.x += w * .22 * art.z; p.y += w * .06;
  float a = ecke.z + w * (art.w > .5 ? .25 : .9), c = cos(a), s = sin(a); vec2 e = vec2(ecke.x * c - ecke.y * s, ecke.x * s + ecke.y * c) * art.x;
  vec4 m = modelMatrix * vec4(p, 1.); vP = m.xyz; vec4 q = viewMatrix * m; q.xy += e * vec2(1., uSpiegel > .5 ? -1. : 1.); q.z += art.x * .35;
  vN = normal; vA = art; vU = vec2((ecke.x * .5 + .5) * .5 + (art.w > .5 ? .5 : 0.), ecke.y * .5 + .5); gl_Position = projectionMatrix * q;
}`;
const LAUB_F = /* glsl */`
uniform sampler2D uLaub; uniform float uNah; varying vec3 vP, vN; varying vec4 vA; varying vec2 vU;
void main(){
  vec4 t = texture2D(uLaub, vU); float nah = distance(cameraPosition, vP); if (uSpiegel < .5 && nah < uNah * .7 + uNah * .3 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard; if (t.a < .45 || (uSpiegel > .5 && vP.y < 0.)) discard;
  float h = t.r; vec3 N = normalize(vN + (h - .6) * .5);
  vec3 dunkel = vA.w > .5 ? vec3(.016, .062, .042) : vec3(.034, .095, .026), hell = vA.w > .5 ? vec3(.085, .20, .085) : mix(vec3(.17, .32, .06), vec3(.36, .36, .06), smoothstep(.35, 1., vA.y));
  vec3 alb = mix(dunkel, hell, clamp(h * .75 + vA.z * .45 - .28 + (vA.y - .5) * .15, 0., 1.));
  vec3 k = vec3(mix(.55, 1., vA.z), mix(.35, 1., vA.z), mix(.45, 1.05, vA.z)), c = beleuchte(alb, N, vP, .45, k);
  vec3 V = normalize(vP - cameraPosition); c += uSonnenlicht * hell * pow(max(dot(V, uSonnenDir), 0.), 4.) * (.25 + .5 * h) * k.g; // Sonne scheint durch die Blaetter
  vec3 L = uLicht - vP; c += WARM * uKraft * hell * .35 * max(dot(V, normalize(L)), 0.) * exp(-dot(L, L) / (uReich * uReich));
  gl_FragColor = fertig(dunst(c, vP), 1.);
}`;
const GRAS_V = /* glsl */`
attribute vec4 ort; attribute vec4 zz; uniform float uBreit; varying vec3 vP; varying vec4 vK; varying float vH, vT;
void main(){
  float h = position.y; vec3 b = ort.xyz; vec2 rnd = zz.xy; vT = zz.z; vH = h; vK = karte(b.xz);
  float c = cos(ort.w), s = sin(ort.w), wind = texture2D(uRausch, b.xz * .035 + vec2(uZeit * .035, uZeit * .012)).r - .42, bg = zz.w * (.25 + rnd.x * .5) + wind * .75;
  vec2 q = vec2(c, s) * position.x * uBreit; vec3 p = b + vec3(q.x, 0., q.y); p.y += h * zz.w * (1. - .22 * bg * bg);
  p.xz += vec2(-s, c) * h * h * zz.w * (rnd.x - .3) * .8 + vec2(.8, .45) * wind * h * h * zz.w * .9;
  vP = p; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
}`;
const GRAS_F = /* glsl */`
uniform float uSchilf; varying vec3 vP; varying vec4 vK; varying float vH, vT;
void main(){
  if (uSpiegel > .5 && vP.y < 0.) discard;
  vec4 r = texture2D(uRausch, vP.xz * .13), r2 = texture2D(uRausch, vP.xz * .031 + .3);
  vec3 tief = mix(vec3(.040, .115, .034), vec3(.14, .25, .055), r.r), spitze = mix(vec3(.15, .33, .065), vec3(.42, .47, .13), clamp(r2.g * .7 + vT * .45, 0., 1.));
  if (uSchilf > .5) { tief = vec3(.05, .11, .04); spitze = mix(vec3(.24, .30, .09), vec3(.42, .36, .15), vT); }
  vec3 alb = mix(tief, spitze, vH * vH * .85 + .12), k = vK.rgb; k.b *= mix(.6, 1.1, vH);
  vec3 c = beleuchte(alb, vec3(0., 1., 0.), vP, .6, k), V = normalize(vP - cameraPosition);
  c += uSonnenlicht * spitze * pow(max(dot(V, uSonnenDir), 0.), 3.) * vH * .8 * k.g;
  gl_FragColor = fertig(dunst(c, vP), 1.);
}`;
const BLUME_V = /* glsl */`
attribute vec4 ort; attribute vec3 ton; varying vec3 vP, vT; varying vec2 vU; varying vec4 vK;
void main(){ vU = position.xy; vT = ton; vK = karte(ort.xz); float w = texture2D(uRausch, ort.xz * .035 + vec2(uZeit * .035, uZeit * .012)).r - .42; vec3 p = ort.xyz; p.xz += vec2(.8, .45) * w * .16; vP = p;
  vec4 q = viewMatrix * vec4(p, 1.); q.xy += position.xy * ort.w * vec2(1., .72); q.z += .05; gl_Position = projectionMatrix * q; }`;
const BLUME_F = /* glsl */`
varying vec3 vP, vT; varying vec2 vU; varying vec4 vK;
void main(){ float r = length(vU), a = atan(vU.y, vU.x) + vT.r * 9., bl = .62 + .36 * abs(cos(a * 2.5)); if (r > bl || uSpiegel > .5) discard;
  vec3 alb = mix(vT, vec3(.75, .42, .05), step(r, .27)) * (.72 + .4 * r); gl_FragColor = fertig(dunst(beleuchte(alb, vec3(0., .8, .6), vP, .8, vK.rgb), vP), 1.); }`;
const WASSER_F = /* glsl */`
uniform sampler2D uBild; uniform vec2 uGroesse; varying vec3 vP;
void main(){
  vec2 p = vP.xz; vec3 v = cameraPosition - vP; float d = length(v); vec3 V = v / d; float t = uZeit;
  float innen = step(max(abs(p.x), abs(p.y)), 17.5), tiefe = mix(1.4, -hoehe(karte(p)), innen);
  vec2 a = texture2D(uRausch, p * vec2(.10, .17) + vec2(t * .008, t * .013)).rg - .5, b = texture2D(uRausch, p.yx * .31 + vec2(-t * .017, t * .011)).rg - .5;
  vec2 n = (a * .6 + b * .4) * mix(1., .35, smoothstep(12., 60., d)); vec3 N = normalize(vec3(n.x * .16, 1., n.y * .16));
  vec2 uv = gl_FragCoord.xy / uGroesse + vec2(n.x * .03, n.y * .036) * smoothstep(0., .35, tiefe); vec3 bild = pow(texture2D(uBild, uv).rgb, vec3(2.2)); bild = min(-log(max(1. - bild, .004)) / 1.55, mix(vec3(1.5, 1.35, 1.15), vec3(.80, .58, .36), smoothstep(9., 17., d)));
  float fres = mix(.10, 1., pow(clamp(1. - dot(N, V), 0., 1.), 2.6));
  vec3 grund = beleuchte(mix(vec3(.10, .30, .27), vec3(.012, .085, .11), smoothstep(.0, .9, tiefe)), vec3(0., 1., 0.), vP, .5, vec3(1., .7, 1.));
  vec3 c = mix(grund, bild, clamp(fres * .92 + .06, 0., 1.));
  vec3 L = normalize(uLicht - vP); float ld = length(uLicht - vP); c += WARM * uKraft * pow(max(dot(N, normalize(L + V)), 0.), 420.) * 1.1 / (1. + ld * ld / (uReich * uReich * 6.));
  c += uSonnenlicht * pow(max(dot(normalize(vec3(n.x * .3, 1., n.y * .3)), normalize(uSonnenDir + V)), 0.), 700.) * .55;
  float ring = uWelle * 30.; c += WARM * (1. - uWelle) * step(.001, uWelle) * .5 * exp(-pow((ld - ring) / (.5 + ring * .05), 2.));
  float saum = smoothstep(.10, .02, abs(tiefe - .05 - .025 * sin(t * .7 + a.x * 14.))) * innen; c += beleuchte(vec3(.8), vec3(0., 1., 0.), vP, .5, vec3(1., .8, 1.)) * saum * .28;
  gl_FragColor = fertig(dunst(c, vP), smoothstep(-.01, .16, tiefe));
}`;
const HIMMEL_F = /* glsl */`
varying vec3 vD;
void main(){
  vec3 d = normalize(vD), c = himmel(d); float s = dot(d, uSonnenDir);
  c += uSonnenlicht * (smoothstep(.99915, .9995, s) * 6. + pow(max(s, 0.), 380.) * .55 + pow(max(s, 0.), 26.) * .16) * smoothstep(-.03, .03, uSonne);
  vec2 q = vec2(atan(d.z, d.x) * 26., d.y * 34.), z = floor(q), g = fract(q) - .5; float r = fract(sin(dot(z, vec2(41.3, 289.1))) * 4758.5), r2 = fract(r * 91.7);
  c += uSterne * smoothstep(.80, .99, r) * smoothstep(.06 + .05 * r2, .0, length(g - (vec2(r2, fract(r * 37.)) - .5) * .7)) * vec3(.75, .85, 1.) * (.75 + .25 * sin(uZeit * (.4 + r2) + r * 40.)) * smoothstep(.02, .3, d.y);
  float zi = texture2D(uRausch, vec2(d.x, d.z) / (d.y + .25) * .16 + uZeit * .0006).r; c = mix(c, uWolkeH, smoothstep(.55, .95, zi) * .28 * smoothstep(.08, .4, d.y));
  gl_FragColor = fertig(c, 1.);
}`;
const WOLKE_V = /* glsl */`
attribute vec4 wo; attribute vec3 wg; varying vec2 vU; varying vec3 vD;
void main(){ float w = wo.x + uZeit * wo.w * .0011; vec3 m = vec3(cos(w), 0., sin(w)), r = vec3(-m.z, 0., m.x); vec3 p = m * wo.z + r * position.x * wg.x + vec3(0., wo.y + position.y * wg.y, 0.); vD = p; vU = vec2(position.x * .5 * sign(fract(wo.x * 7.) - .5) + .5, (position.y * .5 + .5) * .5 + wg.z * .5); gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(cameraPosition.x, 0., cameraPosition.z), 1.); }`;
const WOLKE_F = /* glsl */`
uniform sampler2D uWolke; varying vec2 vU; varying vec3 vD;
void main(){ vec2 w = texture2D(uRausch, vU * vec2(2.2, 3.4)).rg - .5; vec4 t = texture2D(uWolke, vU + w * vec2(.022, .02)); vec3 d = normalize(vD); float nah = max(dot(d, uSonnenDir), 0.); vec3 c = mix(uWolkeD, uWolkeH, smoothstep(.22, .85, t.r)); c = mix(c, himmel(d), .22); c += uGlut * pow(nah, 6.) * (1. - t.a) * .7 + uGlut * pow(nah, 5.) * .16;
  gl_FragColor = fertig(c, smoothstep(.02, .9, t.a) * .94); }`;
const SCHEIN_V = /* glsl */`uniform float uGross; varying vec2 vU; void main(){ vU = position.xy; vec4 q = viewMatrix * vec4(uLicht, 1.); q.xy += position.xy * uGross; gl_Position = projectionMatrix * q; }`;
const SCHEIN_F = /* glsl */`uniform float uGross, uStark; varying vec2 vU;
void main(){ if (uSpiegel > .5 && uLicht.y < 0.) discard; float r = length(vU) * uGross; float kern = smoothstep(.17, .05, r), hof = exp(-r * 5.5) * .85 + exp(-r * r * .9 ) * .10 * uStark; hof *= smoothstep(1., .55, length(vU));
  float at = .94 + .06 * sin(uZeit * 1.1); vec3 c = vec3(1., .93, .78) * kern * 1.2 + vec3(1., .62, .27) * hof * at; c = 1. - exp(-c * 1.5); gl_FragColor = vec4(pow(c, vec3(1. / 1.7)) * (1. + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.5) - .5) * .05), 1.); }`;
const FUNKEN_V = /* glsl */`attribute vec4 fu; uniform float uPunkt; varying float vA; void main(){ float t = fract(fu.w + uZeit * (.018 + .02 * fu.y)), w = fu.x * 6.283 + uZeit * .13 * (fu.y - .5); float r = (.35 + fu.z * 1.0) * min(uReich, 7.) * .75; vec3 p = vec3(uLicht.x + cos(w) * r, .55 + t * (1.4 + fu.y * 2.2), uLicht.z + sin(w) * r);
  vA = smoothstep(0., .2, t) * smoothstep(1., .6, t) * (.35 + .65 * sin(uZeit * 1.3 + fu.x * 60.) * .5 + .3) * pow(uSchatten, 4.); vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = uPunkt * (.5 + fu.y) / -q.z; }`;
const FUNKEN_F = /* glsl */`varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .72, .38) * exp(-r * r * 5.) * vA * .7, 1.); }`;
const VOGEL_V = /* glsl */`attribute vec4 vo; varying vec3 vP; void main(){ float w = vo.x + uZeit * .05 * vo.w, sch = sin(uZeit * 5.2 + vo.x * 50.) * smoothstep(-.2, .5, sin(uZeit * .55 + vo.x * 9.)); vec3 p = position; p.y += abs(p.x) * sch * .55; float c = cos(w), s = sin(w); vec3 q = vec3(p.x * c - p.z * s * sign(vo.w), p.y, p.x * s + p.z * c * sign(vo.w)) * .62; vP = q + vec3(c * vo.z, vo.y + sin(uZeit * .3 + vo.x * 7.) * .5, s * vo.z - 14.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const VOGEL_F = /* glsl */`varying vec3 vP; void main(){ gl_FragColor = fertig(dunst(beleuchte(vec3(.32, .33, .37), vec3(0., .4, 0.), vP, .9, vec3(1., .5, 1.)), vP), 1.); }`;

const FLAMME_V = /* glsl */`uniform vec3 uOrt; varying vec2 vU; void main(){ vU = position.xy; vec3 v = normalize(vec3(cameraPosition.x - uOrt.x, 0., cameraPosition.z - uOrt.z)), p = uOrt + vec3(v.z, 0., -v.x) * position.x * .5 + vec3(0., position.y * .5 + .28, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const FLAMME_F = /* glsl */`varying vec2 vU; void main(){ vec2 q = vec2(vU.x * 2.1, vU.y * .8 + .25); float y = q.y + .1, n = texture2D(uRausch, vec2(q.x * .16, y * .16 - uZeit * .16)).r - .5, n2 = texture2D(uRausch, vec2(q.x * .33 + .4, y * .3 - uZeit * .29)).b - .5, x = q.x + (n * 1.1 + n2 * .5) * y, br = .62 * pow(clamp(1. - y, 0., 1.), .75) * smoothstep(-.05, .16, y), f = smoothstep(br, br * .25, abs(x)) * smoothstep(1., .55, y + n * .7);
  vec3 c = mix(vec3(1., .20, .03), vec3(1., .66, .22), smoothstep(.25, .95, f * (1.15 - y * .7))) * f * .85 + vec3(1., .36, .10) * .11 * exp(-dot(vU, vU) * 4.5) * smoothstep(1., .7, length(vU)); gl_FragColor = vec4(sqrt(1. - exp(-c * 1.5)) * min(1., .4 + uReich * .07) * uSchatten * (uSpiegel > .5 ? .3 : 1.), 1.); }`;

export function bauWelt(canvas, { ruhig = false } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); gl.autoClear = true; gl.setClearColor(0x000000, 1); gl.outputColorSpace = THREE.LinearSRGBColorSpace;
  const szene = new THREE.Scene(), kam = new THREE.PerspectiveCamera(58, 1, .1, 400), spk = new THREE.PerspectiveCamera(); spk.matrixAutoUpdate = spk.matrixWorldAutoUpdate = false; szene.matrixWorldAutoUpdate = true;
  const orte = orteBauen(F.hoehe, LICHT_ORT), blick = o => ({ dreh: o.dreh, neig: o.neig, weit: o.weit, zx: o.ziel[0], zy: o.ziel[1], zz: o.ziel[2], nah: o.nah, tief: o.tief });
  const z = { hell: 5, ankunft: 1, welle: 0, heben: 0, ...blick(orte.wiese) }, wirk = { ...blick(orte.wiese) }, WEGE = Object.keys(wirk); let hier = 'wiese', flug = null;
  const zu = F.zufall(11), wald = F.wald(), sDir = new THREE.Vector3(Math.cos(SONNE_WINKEL), .5, Math.sin(SONNE_WINKEL));
  const U = { uZeit: { value: 0 }, uWelle: { value: 0 }, uSpiegel: { value: 0 }, uSchatten: { value: 1 }, uLicht: { value: LICHT_ORT.clone() }, uSonnenDir: { value: new THREE.Vector3() }, uReich: { value: 1 }, uKraft: { value: 1 }, uSterne: { value: 0 }, uSonne: { value: 0 }, uNah: { value: 5.4 },
    uRausch: { value: F.rauschTextur() }, uKarte: { value: F.schattenKarte(LICHT_ORT, sDir, wald.kugeln, wald.staemme) } };
  for (const n of ['uOben', 'uUnten', 'uZenit', 'uHorizont', 'uGlut', 'uSonnenlicht', 'uWolkeH', 'uWolkeD']) U[n] = { value: new THREE.Color() };
  const stoff = (vs, fs, mehr = {}, opt = {}) => new THREE.ShaderMaterial({ vertexShader: KOPF + vs, fragmentShader: KOPF + MALEN + fs, uniforms: { ...U, ...mehr }, side: THREE.DoubleSide, ...opt });
  const dazu = (g, m, ebene = 0, reihe = 0) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.layers.set(ebene); o.renderOrder = reihe; szene.add(o); return o; }; // Ebene 1 = nicht im Spiegelbild
  const fest = (art, mehr, inst) => stoff(FEST_V, FEST_F, mehr, { defines: { [art]: 1, ...(inst ? { INSTANZ: 1 } : {}) } });
  const inst = (basis, n, attr) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', basis.getAttribute('position')); g.setIndex(basis.index); for (const k in attr) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attr[k][0]), attr[k][1])); g.instanceCount = n; return g; };

  // Himmel und Wolken
  dazu(new THREE.SphereGeometry(200, 32, 20), stoff('varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }', HIMMEL_F, {}, { depthWrite: false, depthTest: false }), 0, -10);
  { const wo = [], wg = [], n = 15; for (let i = 0; i < n; i++) { const g = 24 + 26 * zu(); wo.push(i / n * 6.283 + zu() * .3 + .25, 42 + 36 * zu(), 150 - i * 2, .6 + zu()); wg.push(g, g * .44, i % 2); }
    dazu(inst(new THREE.PlaneGeometry(2, 2), n, { wo: [wo, 4], wg: [wg, 3] }), stoff(WOLKE_V, WOLKE_F, { uWolke: { value: F.wolkenTextur() } }, { transparent: true, depthWrite: false, depthTest: false }), 0, -9); }
  // Land
  dazu(F.berge(), fest('BERG')); dazu(F.gelaende(), fest('BODEN'));
  dazu(wald.stamm, fest('RINDE')); dazu(wald.laub, stoff(LAUB_V, LAUB_F, { uLaub: { value: F.laubTextur() } }));
  { const orte = [[-2.0, 2.0, .34], [-2.6, 2.3, .2], [3.9, 2.6, .42], [4.5, 3.1, .24], [-4.8, 5.6, .46], [5.4, 6.4, .3], [-1.6, 9.0, .3], [2.3, 8.9, .5], [-5.6, -1.9, .5], [9.8, -3.6, .6], [-11, -2, .7], [1.6, -10.8, .55], [-1.9, 5.2, .26], [6.2, -1.0, .3]], m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
    for (let s = 0; s < 2; s++) { const l = orte.filter((_, i) => i % 2 === s), g = F.stein(s + 1), o = new THREE.InstancedMesh(g, fest('STEIN', {}, true), l.length), t = []; l.forEach(([x, zz, r], i) => { e.set(zu() * .3, zu() * 6, zu() * .3); m.compose(new THREE.Vector3(x, F.hoehe(x, zz) + r * .22, zz), q.setFromEuler(e), new THREE.Vector3(r * (1 + zu() * .4), r, r)); o.setMatrixAt(i, m); const h = .85 + zu() * .3; t.push(h, h, h); }); g.setAttribute('iTon', new THREE.InstancedBufferAttribute(new Float32Array(t), 3)); o.frustumCulled = false; szene.add(o); } }
  // Gras, Schilf, Blumen, Seerosen
  const halm = new THREE.BufferGeometry(); halm.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.72, .5, 0, .72, .5, 0, 0, 1, 0], 3)); halm.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  { const ort = [], zz = [], n = 34000; for (let v = 0; v < n * 4 && ort.length < n * 4; v++) { const w = zu() * 6.283, r = Math.pow(zu(), .62) * 13.5, x = Math.cos(w) * r, y = Math.sin(w) * r, h = F.hoehe(x, y); if (h < .13) continue; const d = F.fbm(x * .45 + 20, y * .45 + 20, 2); if (zu() > .35 + d * 1.1) continue; ort.push(x, h - .02, y, zu() * 6.283); zz.push(zu(), zu(), zu(), (.15 + .3 * zu() * d * 1.6) * (.6 + .4 * F.weich(.1, .4, h))); }
    dazu(inst(halm, ort.length / 4, { ort: [ort, 4], zz: [zz, 4] }), stoff(GRAS_V, GRAS_F, { uSchilf: { value: 0 }, uBreit: { value: .021 } }), 1); }
  { const ort = [], zz = []; for (const [cx, cy, n, s] of [[-3.7, 3.1, 60, .7], [4.6, 4.9, 60, .7], [-3.3, 8.0, 50, .6], [3.2, 8.2, 40, .55], [-4.7, 4.6, 40, .5], [10.6, 5, 50, .8], [-11.4, -5, 50, .8]]) for (let i = 0; i < n * 3; i++) { const w = zu() * 6.283, r = Math.sqrt(zu()) * s * 1.6, x = cx + Math.cos(w) * r, y = cy + Math.sin(w) * r, h = F.hoehe(x, y); if (h > .22 || h < -.42) continue; ort.push(x, h - .05, y, zu() * 6.283); zz.push(zu(), zu(), zu(), .75 + .75 * zu()); }
    dazu(inst(halm, ort.length / 4, { ort: [ort, 4], zz: [zz, 4] }), stoff(GRAS_V, GRAS_F, { uSchilf: { value: 1 }, uBreit: { value: .024 } })); }
  { const ort = [], ton = [], T = ['#fbf6ea', '#fbf6ea', '#f3cf62', '#b9a4e0', '#f0a58c'].map(h => new THREE.Color(h)); for (let i = 0; i < 900; i++) { const w = zu() * 6.283, r = 1 + Math.pow(zu(), .7) * 11, x = Math.cos(w) * r, y = Math.sin(w) * r, h = F.hoehe(x, y), d = F.fbm(x * .5 + 60, y * .5 + 60, 2); if (h < .25 || d < .5) continue; const c = T[(F.fbm(x * .3 + 5, y * .3, 2) * 9 | 0) % 5]; ort.push(x, h + .17 + .16 * zu(), y, .045 + .03 * zu()); ton.push(c.r, c.g, c.b); }
    dazu(inst(new THREE.PlaneGeometry(2, 2), ort.length / 4, { ort: [ort, 4], ton: [ton, 3] }), stoff(BLUME_V, BLUME_F), 1); }
  { const o = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20, .3, 5.75).rotateX(-Math.PI / 2), fest('STEIN', {}, true), 13), m = new THREE.Matrix4(), t = [], q = new THREE.Quaternion(), A = new THREE.Vector3(0, 1, 0); for (let i = 0; i < 13; i++) { const l = i < 7, r = .13 + .13 * zu(); m.compose(new THREE.Vector3((l ? -2.7 : 3.2) + (zu() - .5) * 1.7, .012 + i * .0005, (l ? 5.0 : 5.6) + (zu() - .5) * 1.8), q.setFromAxisAngle(A, zu() * 6), new THREE.Vector3(r, 1, r)); o.setMatrixAt(i, m); t.push(.7, 1.5, .8); } o.geometry.setAttribute('iTon', new THREE.InstancedBufferAttribute(new Float32Array(t), 3)); o.frustumCulled = false; o.renderOrder = 6; o.layers.set(1); szene.add(o); }
  // Tiere: Rehe, Schwaene, Voegel
  const tier = (g, x, y, zz, w, s, gelenk) => { const u = { uBeuge: { value: 0 }, uGelenk: { value: new THREE.Vector2(...gelenk) } }, o = dazu(g, fest('TIER', u)); o.position.set(x, y, zz); o.rotation.y = w; o.scale.setScalar(s); return { o, u }; };
  const rg = F.reh(), sg = F.schwan(), rehe = [[2.0, -3.5, 2.85, 1, 0], [-2.0, -5.2, .35, .92, 3], [1.35, -4.3, 2.3, .62, 5.2]].map(([x, zz, w, s, ph]) => ({ ...tier(rg, x, F.hoehe(x, zz) - .02, zz, w, s, [.3, .92]), ph })), schwaene = [[0, .95], [.55, .8]].map(([ph, s]) => ({ ...tier(sg, 0, 0, 0, 0, s, [0, 0]), ph }));
  { const vo = []; for (let i = 0; i < 9; i++) vo.push(-1.6 + i * .11 + zu() * .1, 9 + 4 * zu() + i * .3, 22 + 6 * zu(), i % 4 === 3 ? 1.1 : 1); dazu(inst(F.vogel(), 9, { vo: [vo, 4] }), stoff(VOGEL_V, VOGEL_F)); }
  // Wasser mit echtem Spiegelbild
  const bild = new THREE.WebGLRenderTarget(4, 4, { samples: 2 }), gr = new THREE.Vector2();
  dazu(new THREE.CircleGeometry(105, 48).rotateX(-Math.PI / 2), stoff('varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', WASSER_F, { uBild: { value: bild.texture }, uGroesse: { value: gr } }, { transparent: true, depthWrite: true }), 1, 5);
  // Dein Licht
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, sch = { uGross: { value: 2 }, uStark: { value: 0 } }, pu = { uPunkt: { value: 20 } };
  dazu(new THREE.PlaneGeometry(2, 2), stoff(SCHEIN_V, SCHEIN_F, sch, add), 0, 8);
  { const g = new THREE.BufferGeometry(), a = []; for (let i = 0; i < 34; i++) a.push(zu(), zu(), zu(), zu()); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(34 * 3), 3)); g.setAttribute('fu', new THREE.Float32BufferAttribute(a, 4)); const o = new THREE.Points(g, stoff(FUNKEN_V, FUNKEN_F, pu, add)); o.frustumCulled = false; o.layers.set(1); o.renderOrder = 7; szene.add(o); }
  { const zf = F.zufall(5), [fx, fz] = FEUER, m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), P = new THREE.Vector3(), G = new THREE.Vector3(), o = new THREE.InstancedMesh(F.stein(3), fest('STEIN', {}, true), 15), t = []; // Lagerfeuer: 10 Steine, 5 Scheite
    for (let i = 0; i < 15; i++) { const holz = i > 9, w = holz ? i * 1.257 : i * .6283, r = holz ? .12 : .36, x = fx + Math.cos(w) * r, y = fz + Math.sin(w) * r, h = .8 + zf() * .3; e.set(0, -w, holz ? -.75 : zf() * 3); m.compose(P.set(x, F.hoehe(x, y) + (holz ? .12 : .03), y), q.setFromEuler(e), holz ? G.set(.2, .035, .035) : G.setScalar(.085 + .03 * zf())); o.setMatrixAt(i, m); t.push(...(holz ? [.5, .3, .18] : [h, h, h])); }
    o.geometry.setAttribute('iTon', new THREE.InstancedBufferAttribute(new Float32Array(t), 3)); o.frustumCulled = false; szene.add(o); dazu(new THREE.PlaneGeometry(2, 2), stoff(FLAMME_V, FLAMME_F, { uOrt: { value: new THREE.Vector3(fx, F.hoehe(fx, fz) + .03, fz) } }, add), 0, 7); }
  kam.layers.enable(1);

  // ---- Farben aus dem Drehbuch ----
  function farben() {
    const h = z.hell; let i = 0; while (i < BUCH.length - 2 && h > BUCH[i + 1][0]) i++;
    const A = BUCH[i], B = BUCH[i + 1], t = Math.min(1, Math.max(0, (h - A[0]) / (B[0] - A[0]))), an = z.ankunft;
    NAMEN.forEach((n, k) => { const u = U['u' + n[0].toUpperCase() + n.slice(1)], a = A[k + 1], b = B[k + 1]; if (a.isColor) u.value.copy(a).lerp(b, t).multiplyScalar(an); // vor der Ankunft ist es ganz schwarz
       else u.value = a + (b - a) * t; });
    const e = U.uSonne.value; U.uSonnenDir.value.set(Math.cos(SONNE_WINKEL), e, Math.sin(SONNE_WINKEL)).normalize();
    U.uWelle.value = z.welle; U.uSchatten.value = an; U.uKraft.value *= .35 + .65 * an;
    const s = 1 - Math.pow(1 - an, 2.2); U.uLicht.value.copy(LICHT_ORT); U.uLicht.value.y += (1 - s) * 7.5 + Math.sin(U.uZeit.value * .8) * .05;
    sch.uStark.value = .5 + 1.1 * Math.min(1, U.uReich.value / 9) * (1 - Math.max(0, h - 80) / 28); sch.uGross.value = 2.4 + Math.min(2.2, U.uReich.value * .22);
  }
  function tiere(t) {
    for (const { o, u, ph } of rehe) { const c = Math.sin(t * .16 + ph * 1.7), k = F.weich(-.15, .3, c); u.uBeuge.value = -.12 * Math.sin(t * .5 + ph) * (1 - k) + 1.45 * k + .05 * Math.sin(t * 2.4) * k; o.scale.y = o.scale.x * (1 + .006 * Math.sin(t * 1.5 + ph)); }
    for (const { o, ph } of schwaene) { const w = t * .035 + ph + 2.6, x = .45 + Math.cos(w) * 1.7, y = 4.5 + Math.sin(w) * 1.15; o.position.set(x, -.015 + .008 * Math.sin(t * 1.1 + ph * 5), y); o.rotation.y = Math.atan2(-Math.cos(w) * 1.15, -Math.sin(w) * 1.7); }
  }
  // ---- Kamera: um den Blickpunkt drehen, nie unter die Insel ----
  function kamera() {
    const r = wirk.weit, x = wirk.zx + Math.sin(wirk.dreh) * Math.cos(wirk.neig) * r, zz = wirk.zz + Math.cos(wirk.dreh) * Math.cos(wirk.neig) * r, y = Math.max(wirk.zy - .15 * F.weich(4, 9, r) + Math.sin(wirk.neig) * r, Math.max(0, F.hoehe(x, zz)) + wirk.tief);
    kam.position.set(x, y, zz); kam.lookAt(wirk.zx, wirk.zy, wirk.zz); U.uNah.value = wirk.nah;
    const b = canvas.width, h = canvas.height; kam.setViewOffset(b, h, 0, h * z.heben, b, h); kam.updateMatrixWorld();
    spk.projectionMatrix.copy(kam.projectionMatrix); spk.projectionMatrixInverse.copy(kam.projectionMatrixInverse); spk.matrixWorldInverse.copy(kam.matrixWorldInverse).multiply(SPIEGEL); spk.matrixWorld.copy(spk.matrixWorldInverse).invert();
  }
  function ort(name, sofort = false) { const o = orte[name]; if (!o) return; hier = name; const b = blick(o); b.dreh += Math.round((wirk.dreh - b.dreh) / 6.283185) * 6.283185; Object.assign(z, b); flug = null; if (sofort || ruhig) Object.assign(wirk, b); else flug = { t: 0, von: { ...wirk } }; }
  const SPIEGEL = new THREE.Matrix4().makeScale(1, -1, 1);
  let dicht = Math.min(2, window.devicePixelRatio || 1), bb = 0, hh = 0;
  function mass() { const b = canvas.clientWidth, h = canvas.clientHeight; if (!b || !h) return; if (b !== bb || h !== hh || gl.getPixelRatio() !== dicht) { bb = b; hh = h; gl.setPixelRatio(dicht); gl.setSize(b, h, false); gl.getDrawingBufferSize(gr); bild.setSize(gr.x >> 1, gr.y >> 1); kam.aspect = b / h; kam.fov = b < h ? 58 : 46; kam.updateProjectionMatrix(); pu.uPunkt.value = gr.y * .11; } }
  function zeichne() {
    mass(); farben(); tiere(U.uZeit.value); kamera();
    U.uSpiegel.value = 1; gl.setRenderTarget(bild); gl.render(szene, spk); U.uSpiegel.value = 0; gl.setRenderTarget(null); gl.render(szene, kam);
  }
  // ---- Lauf: hoechstens 30 Bilder/s, Pause im Hintergrund, bei "Bewegung reduzieren" nur bei Aenderung ----
  let lauf = 0, letzte = 0, alt = '', bilder = [], langsam = 0, proBild = null;
  function takt(jetzt) {
    lauf = requestAnimationFrame(takt); const d = jetzt - letzte; if (d < 31) return; letzte = jetzt; const s = Math.min(.1, d / 1000);
    if (proBild) proBild(Math.min(.5, d / 1000));
    if (flug) { flug.t = Math.min(1, flug.t + s / 2.2); const e = F.weich(0, 1, flug.t); for (const n of WEGE) wirk[n] = flug.von[n] + (z[n] - flug.von[n]) * e; if (flug.t === 1) flug = null; }
    else { const k = ruhig ? 1 : 1 - Math.exp(-s * 7); for (const n of WEGE) wirk[n] += (z[n] - wirk[n]) * k; }
    if (ruhig) { const j = JSON.stringify(z) + canvas.clientWidth + canvas.clientHeight; if (j === alt) return; alt = j; } else U.uZeit.value += s;
    const a = performance.now(); zeichne(); bilder.push([jetzt, performance.now() - a]); if (bilder.length > 120) bilder.shift();
    if (d > 45 && d < 400) { if (++langsam > 40 && dicht > 1) { dicht = Math.max(1, dicht - .5); langsam = 0; } } else langsam = Math.max(0, langsam - .5); // schwaches Handy: weniger Pixel
  }
  const start = () => { if (!lauf) { letzte = performance.now(); lauf = requestAnimationFrame(takt); } }, stopp = () => { cancelAnimationFrame(lauf); lauf = 0; };
  document.addEventListener('visibilitychange', () => document.hidden ? stopp() : start());
  // ---- Finger: drehen und leicht zoomen ----
  const finger = new Map(); let abstand = 0; const eng = (x, g) => Math.min(g[1], Math.max(g[0], x));
  const drehe = (dx, dy) => { z.dreh -= dx * .0052; z.neig = eng(z.neig + dy * .0035, orte[hier].neigG); }, zoome = k => { z.weit = eng(z.weit * k, orte[hier].weitG); };
  canvas.addEventListener('pointerdown', e => { finger.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { } abstand = 0; });
  canvas.addEventListener('pointermove', e => { const a = finger.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; finger.set(e.pointerId, [e.clientX, e.clientY]); if (finger.size === 1) drehe(dx, dy); else { const [p, q] = [...finger.values()], n = Math.hypot(p[0] - q[0], p[1] - q[1]); if (abstand) zoome(abstand / n); abstand = n; } });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { finger.delete(e.pointerId); abstand = 0; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoome(Math.exp(e.deltaY * .001)); }, { passive: false });
  const v = new THREE.Vector3();
  return { z, zeichne, start, stopp, drehe, zoome, wirk, U, gl, ort, orte, szene, proBild: fn => proBild = fn,
    punkt: () => { v.copy(U.uLicht.value).project(kam); return [(v.x * .5 + .5) * canvas.clientWidth, (.5 - v.y * .5) * canvas.clientHeight]; },
    messung: () => { const n = bilder.length; return n < 2 ? null : { bilderProSekunde: +((n - 1) / (bilder[n - 1][0] - bilder[0][0]) * 1000).toFixed(1), msProBild: +(bilder.reduce((s, b) => s + b[1], 0) / n).toFixed(1), pixeldichte: dicht, dreiecke: gl.info.render.triangles }; } };
}
