// Every product is modelled here in code. Each one stands on y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);

const gloss = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.18, side: THREE.DoubleSide });
const satin = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5, side: THREE.DoubleSide });
const cloth = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.95, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.5) });
const glow = () => {
  const m = new THREE.MeshPhysicalMaterial({ color: '#fff6e2', roughness: 0.3, clearcoat: 0.6, emissive: '#ffd9a0', emissiveIntensity: 0.22 });
  m.userData.glow = true;
  return m;
};

// Turns [x, y, cornerRadius] points into a smooth outline for a lathe.
function outline(pts) {
  const out = [];
  pts.forEach(([x, y, r], i) => {
    const p = V2(x, y);
    if (!r || i === 0 || i === pts.length - 1) return out.push(p);
    const a = V2(...pts[i - 1]).sub(p), b = V2(...pts[i + 1]).sub(p);
    const s = p.clone().add(a.setLength(Math.min(r, a.length() * 0.499)));
    const e = p.clone().add(b.setLength(Math.min(r, b.length() * 0.499)));
    const curve = new THREE.QuadraticBezierCurve(s, p, e);
    out.push(...curve.getPoints(14));
  });
  return out;
}
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const turn = (pts, m, y = 0) => mesh(new THREE.LatheGeometry(outline(pts), 96), m, 0, y);
const disc = (r, h, m, y, k = 0.5) => turn([[0, 0], [r, 0, h * k], [r, h, h * k], [0, h]], m, y);
const ball = (r, m, x, y, z = 0) => mesh(new THREE.SphereGeometry(r, 64, 48), m, x, y, z);
const tube = (pts, r, m, n = 160) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 24), m);
const box = (w, h, d, r, m, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 10, r), m, x, y, z);

const BUILD = {
  puff(g, c, a) {
    g.add(turn([[0, 0], [0.4, 0, 0.09], [0.4, 0.15, 0.09], [0.13, 0.2, 0.12], [0.11, 0.8], [0, 0.8]], gloss(c)));
    const dome = [];
    for (let i = 0; i <= 48; i++) { const t = i / 48 * Math.PI / 2; dome.push(V2(0.74 * Math.cos(t) ** 0.82, 0.56 * Math.sin(t))); }
    g.add(mesh(new THREE.LatheGeometry([V2(0.67, -0.01), V2(0.7, -0.035), V2(0.73, -0.03), ...dome], 96), gloss(c), 0, 0.72));
    g.add(disc(0.68, 0.05, glow(), 0.69));
    g.add(ball(0.06, gloss(a), 0, 1.3));
  },
  totem(g, c, a) {
    g.add(disc(0.42, 0.24, gloss(c), 0));
    g.add(ball(0.23, gloss(a), 0, 0.44));
    g.add(disc(0.33, 0.17, gloss('#F3EFE6'), 0.63));
    g.add(turn([[0, 0], [0.13, 0, 0.03], [0.27, 0.3, 0.05], [0, 0.3]], gloss(c), 0.79));
    g.add(ball(0.33, glow(), 0, 1.38));
  },
  wiggle(g, c, a) {
    g.add(disc(0.38, 0.12, gloss(c), 0));
    g.add(tube([V3(0, 0.08), V3(0, 0.2), V3(0.24, 0.36), V3(0.02, 0.54), V3(-0.24, 0.7), V3(0, 0.88), V3(0.2, 1.03), V3(0.02, 1.18), V3(0, 1.3)], 0.062, gloss(c), 240));
    g.add(turn([[0, 0], [0.14, 0, 0.03], [0.17, 0.1, 0.03], [0, 0.1]], gloss(a), 1.25));
    g.add(ball(0.26, glow(), 0, 1.54));
  },
  gumdrop(g, c, a) {
    for (let i = 0; i < 3; i++) {
      const leg = turn([[0, 0], [0.1, 0, 0.05], [0.16, 0.62, 0.05], [0, 0.62]], gloss(c));
      const t = i / 3 * Math.PI * 2 + 0.5;
      leg.position.set(Math.sin(t) * 0.42, 0.01, Math.cos(t) * 0.42);
      leg.rotation.set(-Math.cos(t) * 0.16, 0, Math.sin(t) * 0.16);
      g.add(leg);
    }
    g.add(turn([[0, 0], [0.56, 0, 0.13], [0.56, 0.28, 0.17], [0, 0.32]], gloss(c), 0.55));
    g.add(disc(0.09, 0.03, gloss(a), 0.855));
  },
  loaf(g, c, a) {
    const m = cloth(c);
    g.add(box(1.2, 0.34, 1.12, 0.12, m, 0, 0.3, 0));
    g.add(box(1.0, 0.26, 1.0, 0.125, m, 0, 0.54, 0.1));
    const back = box(1.24, 0.86, 0.36, 0.175, m, 0, 0.74, -0.44); back.rotation.x = -0.12; g.add(back);
    for (const s of [-1, 1]) g.add(box(0.36, 0.66, 1.16, 0.175, m, s * 0.64, 0.46, 0.02));
    const cushion = box(0.52, 0.5, 0.22, 0.105, cloth(a), 0.2, 0.88, -0.12); cushion.rotation.set(-0.28, -0.1, 0.12); g.add(cushion);
    for (const x of [-0.6, 0.6]) for (const z of [-0.4, 0.42]) g.add(ball(0.09, satin('#E3B27A'), x, 0.09, z));
  },
  reel(g, c, a) {
    g.add(turn([[0, 0], [0.46, 0, 0.07], [0.46, 0.14, 0.07], [0.17, 0.3, 0.2], [0.17, 0.62, 0.2], [0.58, 0.76, 0.03], [0, 0.76]], gloss(c)));
    g.add(disc(0.6, 0.11, gloss(c), 0.74));
    g.add(turn([[0.16, 0], [0.225, 0, 0.03], [0.225, 0.1, 0.03], [0.16, 0.1]], gloss(a), 0.41));
  },
  toot(g, c, a) {
    g.add(turn([[0, 0], [0.5, 0, 0.12], [0.56, 0.32, 0.26], [0.27, 0.66, 0.12], [0, 0.66]], gloss(c)));
    g.add(turn([[0, 0], [0.27, 0, 0.02], [0.25, 0.06, 0.05], [0, 0.1]], gloss(c), 0.63));
    g.add(ball(0.075, gloss(a), 0, 0.79));
    g.add(tube([V3(0.4, 0.26), V3(0.6, 0.34), V3(0.7, 0.52), V3(0.84, 0.64)], 0.075, gloss(c)));
    const lip = mesh(new THREE.TorusGeometry(0.07, 0.024, 20, 40), gloss(a), 0.845, 0.643); lip.rotation.set(0, Math.PI / 2, 0); lip.rotation.z = 0; lip.rotation.y = 1.0; g.add(lip);
    g.add(tube([V3(-0.38, 0.5), V3(-0.43, 0.84), V3(-0.24, 1.08), V3(0, 1.14), V3(0.24, 1.08), V3(0.43, 0.84), V3(0.38, 0.5)], 0.04, gloss(c)));
    g.add(tube([V3(-0.2, 1.1), V3(0, 1.14), V3(0.2, 1.1)], 0.068, gloss(a), 40));
  },
  mug(g, c, a) {
    g.add(turn([[0, 0], [0.38, 0, 0.12], [0.4, 0.78, 0.04], [0.345, 0.78, 0.04], [0.33, 0.1, 0.08], [0, 0.1]], gloss(c)));
    g.add(mesh(new THREE.CircleGeometry(0.34, 64).rotateX(-Math.PI / 2), gloss('#8A4B24'), 0, 0.66));
    const ear = mesh(new THREE.TorusGeometry(0.25, 0.078, 32, 80), gloss(a), 0.5, 0.4); g.add(ear);
  },
  ring(g, c, a) {
    const m = gloss(c);
    g.add(turn([[0, 0], [0.26, 0, 0.04], [0.18, 0.14, 0.05], [0, 0.14]], m));
    g.add(mesh(new THREE.TorusGeometry(0.39, 0.19, 48, 128), m, 0, 0.64));
    g.add(turn([[0.1, -0.06], [0.1, 0.16, 0.05], [0.17, 0.24, 0.02], [0.14, 0.245, 0.01], [0.07, 0.15, 0.05], [0.07, -0.06]], m, 1.17));
    flower(g, a, V3(0, 1.1), V3(0.16, 1.92, 0.06), 0.13);
  },
  bump(g, c, a) {
    const p = [V2(0, 0), V2(0.22, 0)];
    for (let i = 0; i <= 150; i++) { const t = i / 150; p.push(V2(0.17 + (0.2 - t * 0.075) * Math.abs(Math.sin(t * Math.PI * 3)) ** 0.75, 0.01 + t * 1.12)); }
    p.push(V2(0.13, 1.2), V2(0.15, 1.27), V2(0.17, 1.29), V2(0.14, 1.295), V2(0.11, 1.25), V2(0.1, 1.1));
    g.add(mesh(new THREE.LatheGeometry(p, 96), gloss(c)));
    for (const [x, y, z, r] of [[-0.24, 1.86, 0, 0.11], [0.12, 2.04, 0.04, 0.12], [0.34, 1.72, -0.04, 0.095]]) {
      g.add(tube([V3(x * 0.1, 1.1, z), V3(x * 0.4, 1.45, z), V3(x, y, z)], 0.014, satin('#3E8F5C'), 40));
      g.add(ball(r, satin(a), x, y, z));
    }
  },
  noon(g, c, a) {
    const shell = turn([[0, 0], [0.56, 0, 0.11], [0.56, 0.3, 0.09], [0.47, 0.3, 0.02], [0.45, 0.26]], gloss(c));
    const face = new THREE.Group(); face.add(shell);
    face.add(mesh(new THREE.CircleGeometry(0.47, 96).rotateX(-Math.PI / 2), satin('#F8F5EC'), 0, 0.262));
    for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; face.add(disc(i % 3 ? 0.018 : 0.034, 0.012, satin('#12372A'), 0.262).translateX(Math.sin(t) * 0.385).translateZ(-Math.cos(t) * 0.385)); }
    const hand = (len, w, t, y, col) => { const h = new THREE.Group(); h.add(box(w, 0.02, len, 0.0098, satin(col), 0, y, -len / 2 + 0.05)); h.rotation.y = -t; face.add(h); };
    hand(0.28, 0.06, Math.PI * 2 * (10 / 12) + 0.08, 0.285, '#12372A'); hand(0.4, 0.045, Math.PI * 2 * (10 / 60), 0.3, '#12372A');
    face.add(disc(0.045, 0.03, gloss(a), 0.29));
    face.rotation.x = Math.PI / 2; face.position.set(0, 0.66, -0.15); g.add(face);
    for (const s of [-1, 1]) g.add(ball(0.1, gloss(a), s * 0.32, 0.1, 0));
    const handle = mesh(new THREE.TorusGeometry(0.17, 0.045, 24, 48, Math.PI), gloss(a), 0, 1.2, 0); g.add(handle);
  },
  hum(g, c, a) {
    g.add(box(0.84, 1.2, 0.6, 0.17, gloss(c), 0, 0.67, 0));
    const driver = (r, y) => {
      const d = new THREE.Group();
      d.add(turn([[r * 0.8, 0], [r, 0, 0.02], [r, 0.05, 0.025], [r * 0.8, 0.05, 0.02], [r * 0.74, 0.01]], gloss(a)));
      d.add(turn([[0, -0.03], [r * 0.3, -0.03], [r * 0.8, 0.03]], satin('#22372F')));
      d.add(mesh(new THREE.SphereGeometry(r * 0.3, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), satin('#F3EFE6'), 0, -0.02));
      d.rotation.x = Math.PI / 2; d.position.set(0, y, 0.33); g.add(d);
    };
    driver(0.29, 0.48); driver(0.16, 0.98);
    g.add(disc(0.12, 0.1, gloss(a), 1.265, 0.25));
    for (const x of [-0.27, 0.27]) for (const z of [-0.17, 0.17]) g.add(disc(0.07, 0.09, satin('#F3EFE6'), 0).translateX(x).translateZ(z));
  },
};

function flower(g, col, from, to, r) {
  const mid = from.clone().lerp(to, 0.5); mid.x -= 0.07;
  g.add(tube([from, mid, to], 0.018, satin('#3E8F5C'), 40));
  const head = new THREE.Group();
  for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; const p = ball(r * 0.62, satin(col), Math.cos(t) * r, Math.sin(t) * r); p.scale.z = 0.5; head.add(p); }
  head.add(ball(r * 0.5, satin('#F9C22E'), 0, 0, r * 0.22));
  head.position.copy(to); head.rotation.set(-0.15, 0.25, 0); g.add(head);
}

export function buildModel(id, colour, accent) {
  const g = new THREE.Group();
  BUILD[id](g, colour, accent);
  return g;
}

// Which way each product looks best facing.
export const POSE = { puff: 0, loaf: -0.5, ring: -0.3, toot: -0.35, reel: 0, wiggle: -0.35, hum: -0.5, gumdrop: 0.2, mug: -0.45, noon: -0.4, totem: 0, bump: 0 };
