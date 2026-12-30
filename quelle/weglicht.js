// Lichter auf dem Weg zum Berg (40, jedes steht fuer 250 Schritte) und im grossen Baum (24, sie gehen mit dem Dhikr an). Eigene Datei, braucht nur W.szene und W.U, darum passt sie auch zur echteren Welt.
import * as THREE from '../lib/three.module.js';
import { hoehe } from './formen.js';
const WEGE = 40, INSEL = 12, WEG = [[.25, -1.0], [.95, -2.6], [.45, -4.6], [.85, -6.8], [.35, -8.1], [.7, -8.9]]; // gleicher Pfad und gleiche Trittsteine wie in erst-gebet-klar/quelle/formen-klar.js
export function weglicht(W) {
  const weg = lichter(W, wegPunkte(), 'schritte', [.10, .42]), baum = lichter(W, baumPunkte(), 'dhikr', [.07, .24]);
  return (a, b, da = true) => { weg(a, da); baum(b, da); };
}
function baumPunkte() { // rund um die Krone, von unten nach oben
  return Array.from({ length: 24 }, (_, i) => { const w = i * 2.4, h = i / 23, r = 1.75 * Math.sqrt(1 - (h * 1.5 - .6) ** 2 * .9); return [-4.6 + Math.cos(w) * r, hoehe(-4.6, -3.4) + 1.7 + h * 2, -3.4 + Math.sin(w) * r]; });
}
function wegPunkte() {
  const kurve = new THREE.CatmullRomCurve3(WEG.map(([x, z]) => new THREE.Vector3(x, 0, z))), ort = [];
  for (let i = 0; i < WEGE; i++) {
    const j = i - INSEL, p = j < 0 ? kurve.getPoint((i + .5) / INSEL) : { x: .8 + j * .19 + Math.sin(j * 1.9) * .2, z: -9.05 - j };
    ort.push([p.x, Math.max(0, hoehe(p.x, p.z)) + .24, p.z]);
  }
  return ort;
}
function lichter(W, punkte, name, [klein, gross]) {
  const N = punkte.length, ort = punkte.flatMap((p, i) => [...p, i]);
  const g = new THREE.InstancedBufferGeometry(), f = new THREE.PlaneGeometry(2, 2); g.setAttribute('position', f.getAttribute('position')); g.setIndex(f.index); g.setAttribute('ort', new THREE.InstancedBufferAttribute(new Float32Array(ort), 4)); g.instanceCount = N;
  const u = { uZeit: W.U.uZeit, uAnteil: { value: 0 }, uDa: { value: 0 } };
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 ort; uniform float uZeit, uAnteil; varying vec2 vU; varying float vAn; void main(){ vU = position.xy; vAn = clamp(uAnteil * ${N}. - ort.w, 0., 1.); vec4 q = viewMatrix * vec4(ort.xyz, 1.); q.xy += position.xy * mix(${klein.toFixed(2)}, ${gross.toFixed(2)} + .03 * sin(uZeit * 1.4 + ort.w * 2.1), vAn); gl_Position = projectionMatrix * q; }`,
    fragmentShader: `uniform float uDa; varying vec2 vU; varying float vAn; void main(){ float r = length(vU), rand = smoothstep(1., .6, r), kern = smoothstep(.24, .10, r) * vAn; vec3 c = vec3(1., .62, .26) * exp(-r * r * 6.) * mix(.22, .75, vAn) * rand + vec3(1., .86, .58) * kern; gl_FragColor = vec4(c, kern) * uDa; }` }));
  o.frustumCulled = false; o.renderOrder = 7; W.szene.add(o);
  return (anteil, da) => { W.z[name] = u.uAnteil.value = anteil; u.uDa.value = +da; }; // W.z[name]: bei "Bewegung reduzieren" zeichnet die Welt nur, wenn sich z aendert
}
