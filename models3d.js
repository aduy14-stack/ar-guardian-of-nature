// Model 3D bergaya "stylized realistic" yang dibuat dengan kode (tanpa unduhan aset).
// Setiap model: THREE.Group, tinggi ±1 unit, alas di y = 0, menghadap +Z.
// group.userData.anim(t) dipanggil tiap frame untuk animasi diam.
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from './lib/addons/utils/SkeletonUtils.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3;
const matCache = new Map();
export function M(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({
      color, roughness: o.r ?? 0.75, metalness: o.m ?? 0, flatShading: !!o.flat,
      transparent: o.a != null, opacity: o.a ?? 1, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1,
      side: o.ds ? THREE.DoubleSide : THREE.FrontSide,
    }));
  }
  return matCache.get(key);
}
function mesh(geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
}
const sphere = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, seg = 18, o) => mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0)), M(c, o), x, y, z, sx, sy, sz);
const cyl = (rt, rb, h, c, x, y, z, seg = 14, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), M(c, o), x, y, z);
const cone = (r, h, c, x, y, z, seg = 12, o) => mesh(new THREE.ConeGeometry(r, h, seg), M(c, o), x, y, z);
const box = (w, h, d, c, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), M(c, o), x, y, z);
const capsule = (r, l, c, x, y, z, o) => mesh(new THREE.CapsuleGeometry(r, l, 6, 14), M(c, o), x, y, z);
function tube(points, r, c, seg = 20, o) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new V3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 8, false), M(c, o));
}
function lathe(pts, c, seg = 20, o) { return new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new V2(...p)), seg), M(c, o)); }
function eyes(g, x, y, z, r = 0.035, spread = 0.07) {
  for (const s of [-1, 1]) {
    g.add(sphere(r, 0x161616, x + s * spread, y, z, 1, 1, 0.7, 12, { r: 0.2 }));
    g.add(sphere(r * 0.35, 0xffffff, x + s * spread + r * 0.3, y + r * 0.35, z + r * 0.55, 1, 1, 1, 8, { r: 0.1, e: 0xffffff, ei: 0.6 }));
  }
}
function leaf(len, wid, c, o) { // daun pipih
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(wid, len * 0.45, 0, len); s.quadraticCurveTo(-wid, len * 0.45, 0, 0);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), M(c, { ds: true, ...o }));
  return m;
}
const sway = (obj, axis, amp, speed, phase = 0) => (t) => { obj.rotation[axis] = Math.sin(t * speed + phase) * amp; };
function group(...anims) { const g = new THREE.Group(); g.userData.anims = anims; g.userData.anim = (t) => g.userData.anims.forEach(f => f(t)); return g; }

// ---------- Hewan ----------
function cat() {
  const g = group();
  const orange = 0xf0a040, light = 0xfbe3c0;
  const body = capsule(0.17, 0.32, orange, 0, 0.32, 0); body.rotation.x = Math.PI / 2; g.add(body);
  g.add(sphere(0.13, light, 0, 0.27, 0.12, 1, 0.8, 1.3));
  for (const [x, z] of [[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.18], [0.1, -0.18]]) g.add(cyl(0.045, 0.05, 0.26, orange, x, 0.13, z));
  const head = new THREE.Group(); head.position.set(0, 0.55, 0.3); g.add(head);
  head.add(sphere(0.17, orange, 0, 0, 0, 1.05, 0.95, 1));
  head.add(sphere(0.08, light, 0, -0.05, 0.12, 1.3, 0.8, 0.8));
  head.add(sphere(0.022, 0xe07a8a, 0, -0.01, 0.17));
  for (const s of [-1, 1]) { const e = cone(0.06, 0.13, orange, s * 0.1, 0.15, -0.01, 4); e.rotation.z = -s * 0.3; head.add(e); head.add(cone(0.035, 0.08, 0xf2a7b5, s * 0.1, 0.14, 0.01, 4)); }
  eyes(head, 0, 0.04, 0.14, 0.03, 0.065);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const w = cyl(0.003, 0.003, 0.16, 0xffffff, s * 0.12, -0.04 + i * 0.02, 0.13, 4); w.rotation.z = Math.PI / 2 + s * (i - 1) * 0.15; head.add(w); }
  [-0.12, 0, 0.12].forEach(z => g.add(sphere(0.165, 0xc9772a, 0, 0.335, z, 1.03, 1.0, 0.12, 16)));
  const tailPivot = new THREE.Group(); tailPivot.position.set(0, 0.35, -0.32); g.add(tailPivot);
  tailPivot.add(tube([[0, 0, 0], [0, 0.15, -0.1], [0.05, 0.35, -0.08], [0.12, 0.45, 0.02]], 0.035, orange));
  g.userData.anims.push(sway(tailPivot, 'z', 0.35, 2.2), (t) => { head.rotation.z = Math.sin(t * 0.9) * 0.12; head.rotation.y = Math.sin(t * 0.5) * 0.25; body.scale.y = 1 + Math.sin(t * 3) * 0.02; });
  return g;
}
function bird() {
  const g = group();
  const blue = 0x3c8de0, belly = 0xf5e2b0;
  const body = new THREE.Group(); body.position.y = 0.32; g.add(body);
  body.add(sphere(0.2, blue, 0, 0, 0, 1, 0.95, 1.25));
  body.add(sphere(0.15, belly, 0, -0.05, 0.1, 1, 0.9, 1));
  body.add(sphere(0.14, blue, 0, 0.2, 0.18));
  const bk = cone(0.04, 0.12, 0xf2b234, 0, 0.18, 0.34, 10); bk.rotation.x = Math.PI / 2; body.add(bk);
  eyes(body, 0, 0.24, 0.29, 0.025, 0.07);
  const tail = cone(0.1, 0.25, 0x2a6cb8, 0, 0.02, -0.3, 4); tail.rotation.x = -Math.PI / 2 - 0.4; body.add(tail);
  const wingL = new THREE.Group(); wingL.position.set(-0.18, 0.05, 0); body.add(wingL);
  wingL.add(sphere(0.12, 0x2a6cb8, -0.05, 0, 0, 0.35, 0.8, 1.3));
  const wingR = new THREE.Group(); wingR.position.set(0.18, -0.02, 0); body.add(wingR);
  wingR.add(sphere(0.12, 0x2a6cb8, 0.06, -0.04, 0, 0.35, 0.8, 1.3)); wingR.rotation.z = -0.7; // sayap terluka
  const band = cyl(0.05, 0.05, 0.06, 0xffffff, 0.07, -0.02, 0, 12); band.rotation.z = Math.PI / 2; wingR.add(band); // perban
  for (const s of [-1, 1]) g.add(cyl(0.012, 0.012, 0.14, 0xe0a030, s * 0.07, 0.07, 0, 6));
  g.userData.anims.push((t) => { wingL.rotation.z = 0.2 + Math.abs(Math.sin(t * 7)) * 0.5 * (Math.sin(t * 0.7) > 0.4 ? 1 : 0.1); body.rotation.x = Math.sin(t * 1.3) * 0.06; body.position.y = 0.32 + Math.max(0, Math.sin(t * 2.4)) * 0.03; });
  return g;
}
function chicken() {
  const g = group();
  const body = new THREE.Group(); body.position.y = 0.36; g.add(body);
  body.add(sphere(0.24, 0xfaf6ee, 0, 0, 0, 1, 0.9, 1.2));
  for (let i = 0; i < 3; i++) { const f = sphere(0.09, 0xece4d4, 0, 0.12 + i * 0.03, -0.26 - i * 0.02, 0.5, 1.3, 0.6); f.rotation.x = -0.6 - i * 0.2; body.add(f); }
  const head = new THREE.Group(); head.position.set(0, 0.25, 0.22); body.add(head);
  head.add(sphere(0.12, 0xfaf6ee));
  for (let i = 0; i < 3; i++) head.add(sphere(0.035, 0xd8322b, 0, 0.12, -0.04 + i * 0.04));
  const beak = cone(0.035, 0.09, 0xf2b234, 0, 0, 0.14, 8); beak.rotation.x = Math.PI / 2; head.add(beak);
  head.add(sphere(0.03, 0xd8322b, 0, -0.07, 0.1, 0.8, 1.4, 0.8));
  eyes(head, 0, 0.03, 0.09, 0.022, 0.07);
  for (const s of [-1, 1]) { body.add(sphere(0.12, 0xefe8da, s * 0.21, 0, 0, 0.3, 0.75, 1.1)); g.add(cyl(0.015, 0.015, 0.22, 0xf2b234, s * 0.08, 0.1, 0, 6)); g.add(box(0.07, 0.01, 0.09, 0xf2b234, s * 0.08, 0.005, 0.03)); }
  g.userData.anims.push((t) => { const p = Math.max(0, Math.sin(t * 1.6)); head.rotation.x = p > 0.85 ? 0.9 : 0; head.position.y = 0.25 - (p > 0.85 ? 0.08 : 0); body.rotation.y = Math.sin(t * 0.6) * 0.3; });
  return g;
}

// ---------- Tumbuhan ----------
function soil(r = 0.32, c = 0x6b4a2b) { const m = sphere(r, c, 0, 0, 0, 1, 0.25, 1, 18, { r: 1 }); return m; }
function seedling(wilted, dead) {
  const g = group();
  g.add(soil(0.28));
  const stemC = dead ? 0x7a6a3a : 0x5e8c35, leafC = dead ? 0x8c6d3b : (wilted ? 0x8aa44a : 0x4caf50);
  const stem = new THREE.Group(); stem.position.y = 0.05; g.add(stem);
  const bend = wilted ? 0.35 : 0.05;
  stem.add(tube([[0, 0, 0], [0, 0.25, 0], [0.06, 0.42, 0], [0.2 * (wilted ? 1 : 0.2), 0.5 - bend * 0.3, 0]], 0.02, stemC, 16));
  const leaves = [];
  for (let i = 0; i < 4; i++) {
    const l = leaf(0.22, 0.09, leafC); const pv = new THREE.Group();
    pv.position.set(0.02, 0.18 + i * 0.08, 0); pv.rotation.y = i * 1.7; pv.add(l);
    l.rotation.z = (i % 2 ? 1 : -1) * (0.9 + bend * 1.5); l.rotation.x = 0.3;
    stem.add(pv); leaves.push(pv);
  }
  if (dead) for (let i = 0; i < 3; i++) { const fl = leaf(0.16, 0.07, 0x9a7a45); fl.rotation.x = -Math.PI / 2; fl.position.set(-0.15 + i * 0.12, 0.08, 0.1 - i * 0.05); fl.rotation.z = i; g.add(fl); }
  g.userData.anims.push((t) => { stem.rotation.z = Math.sin(t * 1.2) * (dead ? 0.02 : 0.06); leaves.forEach((l, i) => l.rotation.x = Math.sin(t * 2 + i) * 0.08); });
  return g;
}
function tree() {
  const g = group();
  g.add(soil(0.35, 0x5d4a2b));
  const trunk = new THREE.Group(); g.add(trunk);
  trunk.add(cyl(0.07, 0.11, 0.7, 0x7a5232, 0, 0.35, 0, 10, { r: 0.95 }));
  const br = cyl(0.03, 0.045, 0.35, 0x7a5232, 0.12, 0.55, 0, 8); br.rotation.z = -0.8; trunk.add(br);
  const crown = new THREE.Group(); crown.position.y = 0.9; trunk.add(crown);
  const greens = [0x3f8f3f, 0x4fa64a, 0x357a35, 0x5bb352];
  [[0, 0, 0, 0.36], [-0.25, -0.08, 0.05, 0.26], [0.26, -0.05, -0.04, 0.27], [0, 0.22, 0, 0.26], [0.05, -0.05, 0.25, 0.24], [-0.05, 0, -0.25, 0.24]]
    .forEach(([x, y, z, r], i) => crown.add(mesh(new THREE.IcosahedronGeometry(r, 1), M(greens[i % 4], { flat: true, r: 0.9 }), x, y, z)));
  for (let i = 0; i < 5; i++) { const a = i * 1.3; crown.add(sphere(0.035, 0xd8322b, Math.cos(a) * 0.3, -0.1 + (i % 3) * 0.1, Math.sin(a) * 0.3)); }
  g.userData.anims.push((t) => { trunk.rotation.z = Math.sin(t * 0.8) * 0.03; crown.rotation.y = Math.sin(t * 0.5) * 0.05; });
  return g;
}
function flowerGarden() {
  const g = group();
  g.add(soil(0.42, 0x6b4a2b));
  const flowers = [], cols = [0xff6fa0, 0xffd84a, 0xffffff, 0xff8a3c, 0xb37cff];
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Group(); const a = i * 2.4, d = 0.08 + (i % 3) * 0.1;
    f.position.set(Math.cos(a) * d, 0.04, Math.sin(a) * d);
    const h = 0.3 + (i % 3) * 0.08;
    f.add(cyl(0.012, 0.014, h, 0x4f8f35, 0, h / 2, 0, 6));
    const l = leaf(0.12, 0.05, 0x5aa83a); l.position.y = h * 0.4; l.rotation.z = 0.9; f.add(l);
    const head = new THREE.Group(); head.position.y = h; f.add(head);
    for (let k = 0; k < 6; k++) { const p = sphere(0.045, cols[i % 5], Math.cos(k) * 0.05, 0, Math.sin(k) * 0.05, 1, 0.35, 1, 10); head.add(p); }
    head.add(sphere(0.03, 0xf5c518, 0, 0.01, 0));
    head.rotation.x = 0.5;
    g.add(f); flowers.push(f);
  }
  for (let i = 0; i < 8; i++) { const w = cone(0.02, 0.18, 0x6ab04c, Math.cos(i) * 0.3, 0.09, Math.sin(i * 1.7) * 0.3, 4); g.add(w); }
  g.userData.anims.push((t) => flowers.forEach((f, i) => { f.rotation.z = Math.sin(t * 1.5 + i) * 0.08; f.rotation.x = Math.cos(t * 1.2 + i) * 0.06; }));
  return g;
}
function plot() { // lahan tanam
  const g = group();
  g.add(box(0.9, 0.1, 0.7, 0x5d3f22, 0, 0.05, 0, { r: 1 }));
  for (let i = 0; i < 3; i++) g.add(box(0.85, 0.06, 0.12, 0x6e4b2a, 0, 0.12, -0.22 + i * 0.22, { r: 1 }));
  const sprouts = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    const s = new THREE.Group(); s.position.set(-0.3 + j * 0.2, 0.15, -0.22 + i * 0.22);
    s.add(cyl(0.008, 0.01, 0.08, 0x5e8c35, 0, 0.04, 0, 5));
    for (const k of [-1, 1]) { const l = leaf(0.07, 0.035, 0x6cc04a); l.position.y = 0.07; l.rotation.z = k * 1.1; s.add(l); }
    g.add(s); sprouts.push(s);
  }
  const hoe = new THREE.Group(); hoe.position.set(0.5, 0, 0.2); hoe.rotation.z = 0.5; g.add(hoe);
  hoe.add(cyl(0.015, 0.015, 0.8, 0xa0703c, 0, 0.4, 0, 6)); hoe.add(box(0.15, 0.08, 0.02, 0x9aa3ad, 0, 0.8, 0.03, { m: 0.7, r: 0.4 }));
  g.userData.anims.push((t) => sprouts.forEach((s, i) => { s.rotation.z = Math.sin(t * 2 + i) * 0.1; s.scale.setScalar(1 + Math.sin(t * 1.5 + i) * 0.05); }));
  return g;
}

// ---------- Air & sampah ----------
function water(r = 0.55) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), M(0x3aa0d8, { r: 0.15, m: 0.1, a: 0.85 }));
  m.position.y = 0.01; return m;
}
const bottleGeo = () => [[0, 0], [0.07, 0], [0.075, 0.02], [0.075, 0.2], [0.05, 0.27], [0.025, 0.3], [0.025, 0.34], [0, 0.34]];
function bottleRiver() {
  const g = group();
  g.add(water(0.6));
  const ripples = [];
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.22, 32).rotateX(-Math.PI / 2), M(0xffffff, { a: 0.5 })); r.position.y = 0.02; g.add(r); ripples.push(r); }
  const b = new THREE.Group(); g.add(b);
  const body = lathe(bottleGeo(), 0x9fd9f5, 18, { r: 0.1, a: 0.7 }); b.add(body);
  b.add(cyl(0.028, 0.028, 0.04, 0x2a7de1, 0, 0.35, 0, 10)); b.add(cyl(0.077, 0.077, 0.08, 0x2fa84f, 0, 0.12, 0, 16));
  b.rotation.z = Math.PI / 2; b.position.set(0.15, 0.08, 0); b.scale.setScalar(1.6);
  const fish = new THREE.Group(); fish.add(sphere(0.06, 0xff9a3c, 0, 0, 0, 1.6, 0.8, 0.6));
  const fin = cone(0.05, 0.08, 0xff9a3c, -0.12, 0, 0, 4); fin.rotation.z = Math.PI / 2; fish.add(fin);
  fish.position.set(-0.25, 0.03, 0.2); g.add(fish);
  // Botol plastik semi-realistis (Sketchfab CC BY, RoutineStudio); botol buatan kode dipakai bila gagal dimuat.
  swapPart(b, { url: './models/props/botol_sungai.glb', h: 0.5, fit: 'len', mat: (m) => { m.transparent = false; m.alphaTest = 0.15; m.depthWrite = true; m.color.multiplyScalar(1.3); }, after: (p) => { p.rotation.z = 0; p.scale.setScalar(1); p.userData.dy = -0.04; } });
  swapPart(fish, { url: './models/animals/koi.glb', h: 0.38, fit: 'len', rotY: Math.PI, idle: 'swim' }); // Sketchfab CC BY, SDPM Esare
  g.userData.anims.push((t) => {
    b.position.y = 0.08 + (b.userData.dy || 0) + Math.sin(t * 2) * 0.02; b.rotation.y = Math.sin(t * 0.7) * 0.4;
    ripples.forEach((r, i) => { const k = ((t * 0.5 + i / 3) % 1); r.scale.setScalar(0.5 + k * 2); r.material.opacity = 0.5 * (1 - k); });
    fish.position.x = Math.sin(t * 0.8) * 0.3; fish.rotation.y = Math.cos(t * 0.8) > 0 ? 0 : Math.PI;
  });
  return g;
}
function bins() {
  const g = group();
  const cols = [[0x2e9e4f, '♻'], [0xf2c033, ''], [0xd2453d, '']];
  const lids = [];
  cols.forEach(([c], i) => {
    const x = (i - 1) * 0.32;
    g.add(cyl(0.12, 0.1, 0.42, c, x, 0.21, 0, 16, { r: 0.5 }));
    const lid = new THREE.Group(); lid.position.set(x, 0.43, -0.12); g.add(lid);
    lid.add(cyl(0.13, 0.13, 0.03, c, 0, 0, 0.12, 16, { r: 0.5 }));
    lids.push(lid);
    g.add(box(0.1, 0.1, 0.01, 0xffffff, x, 0.25, 0.11));
  });
  const bag = mesh(new THREE.IcosahedronGeometry(0.1, 1), M(0xf2f2f2, { flat: true }), 0.1, 0.08, 0.3); g.add(bag);
  g.userData.anims.push((t) => lids.forEach((l, i) => { l.rotation.x = -Math.max(0, Math.sin(t * 1.5 - i * 0.8)) * 0.6; }));
  return g;
}
function wasteDrum() {
  const g = group();
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24).rotateX(-Math.PI / 2), M(0x3d3a1e, { r: 0.2, a: 0.9 })); puddle.position.y = 0.01; puddle.scale.set(1.2, 1, 0.8); g.add(puddle);
  const drum = new THREE.Group(); drum.position.set(-0.05, 0, -0.05); drum.rotation.z = 0.15; g.add(drum);
  drum.add(cyl(0.2, 0.2, 0.55, 0x2f5d8a, 0, 0.28, 0, 18, { m: 0.6, r: 0.45 }));
  for (const y of [0.12, 0.44]) drum.add(cyl(0.205, 0.205, 0.03, 0x24476b, 0, y, 0, 18, { m: 0.7, r: 0.4 }));
  drum.add(box(0.16, 0.12, 0.01, 0xf2c033, 0, 0.3, 0.2));
  const bubbles = [];
  for (let i = 0; i < 6; i++) { const b = sphere(0.025, 0x9a9a40, 0, 0, 0, 1, 1, 1, 8, { a: 0.8 }); g.add(b); bubbles.push(b); }
  g.userData.anims.push((t) => bubbles.forEach((b, i) => { const k = (t * 0.6 + i / 6) % 1; b.position.set(0.15 + Math.cos(i * 2) * 0.2, 0.02 + k * 0.25, 0.1 + Math.sin(i * 2) * 0.15); b.scale.setScalar(1 - k); }));
  return g;
}

// ---------- Orang ----------
function person({ skin = 0xe8b48c, top = 0x3a7bd5, bottom = 0x2e3b55, hijab = null, hair = 0x2b1d12, h = 1, prop = null, waveArm = true, kid = false }) {
  const g = group();
  const s = h;
  const body = new THREE.Group(); g.add(body);
  for (const x of [-0.07, 0.07]) body.add(cyl(0.05 * s, 0.045 * s, 0.4 * s, bottom, x * s, 0.2 * s, 0));
  body.add(cyl(0.12 * s, 0.17 * s, 0.42 * s, top, 0, 0.6 * s, 0, 16));
  if (!kid && hijab) body.add(cyl(0.17 * s, 0.22 * s, 0.35 * s, top, 0, 0.35 * s, 0, 16)); // rok/gamis
  const head = new THREE.Group(); head.position.y = 0.92 * s; body.add(head);
  head.add(sphere(0.12 * s, skin));
  if (hijab) { head.add(sphere(0.135 * s, hijab, 0, 0.01 * s, -0.015 * s, 1, 1.05, 1)); head.add(cone(0.16 * s, 0.22 * s, hijab, 0, -0.13 * s, -0.01 * s, 16)); head.add(sphere(0.1 * s, skin, 0, -0.01 * s, 0.06 * s, 0.95, 1.05, 0.7)); }
  else { head.add(sphere(0.125 * s, hair, 0, 0.04 * s, -0.02 * s, 1, 0.8, 1)); }
  eyes(head, 0, 0.01 * s, 0.11 * s, 0.017 * s, 0.045 * s);
  head.add(box(0.05 * s, 0.01 * s, 0.01 * s, 0xa0524a, 0, -0.05 * s, 0.115 * s));
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sx * 0.16 * s, 0.78 * s, 0); body.add(arm);
    arm.add(cyl(0.04 * s, 0.035 * s, 0.34 * s, top, 0, -0.17 * s, 0)); arm.add(sphere(0.04 * s, skin, 0, -0.36 * s, 0));
    arm.rotation.z = sx * 0.15; arms.push(arm);
  }
  if (prop) { const p = prop(s); arms[0].add(p); }
  g.userData.anims.push((t) => {
    body.position.y = Math.abs(Math.sin(t * 2)) * 0.01;
    head.rotation.y = Math.sin(t * 0.7) * 0.25;
    if (waveArm) arms[1].rotation.z = 2.3 + Math.sin(t * 6) * 0.35; else arms[1].rotation.x = Math.sin(t * 3) * 0.3;
    if (prop) arms[0].rotation.x = Math.sin(t * 3) * 0.35;
  });
  return g;
}
const bagProp = (s) => { const b = new THREE.Group(); b.add(box(0.14 * s, 0.12 * s, 0.06 * s, 0xb0703c, 0, -0.42 * s, 0.03 * s)); return b; };
const broomProp = (s) => { const b = new THREE.Group(); const st = cyl(0.012 * s, 0.012 * s, 0.8 * s, 0xc08850, 0, -0.35 * s, 0.05 * s, 6); b.add(st); b.add(cone(0.1 * s, 0.22 * s, 0xd9b24c, 0, -0.78 * s, 0.05 * s, 10)); return b; };
function kids() {
  const g = group();
  const a = person({ top: 0xe0553a, bottom: 0x2b3a67, h: 0.8, kid: true, waveArm: false }); a.position.x = -0.3; a.rotation.y = 0.6; g.add(a);
  const b = person({ top: 0x3a9a5a, bottom: 0x3b3b3b, h: 0.8, kid: true, waveArm: false, skin: 0xd9a07a }); b.position.x = 0.3; b.rotation.y = -0.6; g.add(b);
  const ball = new THREE.Group(); ball.position.set(0, 0.09, 0.25); g.add(ball);
  ball.add(sphere(0.09, 0xffffff, 0, 0, 0, 1, 1, 1, 16, { flat: true }));
  for (let i = 0; i < 5; i++) ball.add(sphere(0.03, 0x111111, Math.cos(i * 1.26) * 0.075, Math.sin(i * 1.26) * 0.05, 0.04, 1, 1, 0.4, 6));
  g.userData.anims.push((t) => { a.userData.anim(t); b.userData.anim(t + 1); ball.position.y = 0.09 + Math.abs(Math.sin(t * 3)) * 0.12; ball.rotation.x = t * 3; });
  return g;
}
function planBoard() {
  const g = group();
  for (const x of [-0.3, 0.3]) { const leg = cyl(0.02, 0.025, 0.95, 0x8a5a2b, x, 0.46, 0, 6); leg.rotation.x = -0.1; g.add(leg); }
  g.add(box(0.75, 0.5, 0.04, 0x8a5a2b, 0, 0.72, 0.03));
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
  const c = cv.getContext('2d');
  c.fillStyle = '#fbf6e8'; c.fillRect(0, 0, 256, 160);
  c.fillStyle = '#1f6b3a'; c.font = 'bold 26px sans-serif'; c.fillText('Rencana Aksi', 18, 36);
  c.font = '18px sans-serif'; c.fillStyle = '#333';
  ['✔ Apa: tanam pohon', '✔ Di mana: sekolah', '✔ Kapan: Jumat', '✔ Siapa: kelas 6'].forEach((s, i) => c.fillText(s, 20, 70 + i * 24));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.42), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  paper.position.set(0, 0.72, 0.055); g.add(paper);
  const pin = sphere(0.025, 0xd8322b, 0.28, 0.9, 0.07); g.add(pin);
  g.userData.anims.push((t) => { paper.rotation.z = Math.sin(t * 1.5) * 0.01; pin.scale.setScalar(1 + Math.sin(t * 4) * 0.1); });
  return g;
}

// ---------- Sampah kecil ----------
function cup() { const g = group(); g.add(lathe([[0, 0], [0.06, 0], [0.085, 0.22], [0.09, 0.23], [0, 0.23]], 0xdfeef7, 18, { a: 0.8, r: 0.2 })); const s = cyl(0.01, 0.01, 0.3, 0xd8322b, 0.03, 0.25, 0, 6); s.rotation.z = -0.25; g.add(s); return g; }
function plasticBag() { const g = group(); const geo = new THREE.IcosahedronGeometry(0.14, 2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(i * 12.9898) * 0.15; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); } geo.computeVertexNormals(); g.add(mesh(geo, M(0xf4f4f4, { a: 0.9, r: 0.35 }), 0, 0.12, 0)); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 12, Math.PI), M(0xf4f4f4)); h.position.set(s * 0.05, 0.22, 0); g.add(h); } return g; }
function can() { const g = group(); g.add(cyl(0.06, 0.06, 0.2, 0xd2302c, 0, 0.1, 0, 18, { m: 0.8, r: 0.3 })); g.add(cyl(0.055, 0.06, 0.02, 0xc9ced4, 0, 0.21, 0, 18, { m: 0.9, r: 0.25 })); g.add(cyl(0.061, 0.061, 0.05, 0xffffff, 0, 0.12, 0, 18, { m: 0.3, r: 0.4 })); return g; }
function dryLeaf() { const g = group(); for (let i = 0; i < 3; i++) { const l = leaf(0.22, 0.09, [0xb5772f, 0xc98b3a, 0x9a5f22][i]); l.rotation.x = -Math.PI / 2 + 0.3; l.rotation.z = i * 2.1; l.position.y = 0.02 + i * 0.01; g.add(l); } return g; }
function bottle() { const g = group(); const b = lathe(bottleGeo(), 0xa6dcf7, 18, { a: 0.75, r: 0.1 }); g.add(b); g.add(cyl(0.028, 0.028, 0.04, 0x2a7de1, 0, 0.35, 0, 10)); g.add(cyl(0.077, 0.077, 0.08, 0xffb020, 0, 0.12, 0, 16)); return g; }

// ---------- Daftar model ----------
const MISSION = {
  '1a': cat, '1b': bird, '1c': chicken,
  '2a': () => seedling(true, false), '2b': tree, '2c': flowerGarden,
  '3a': bottleRiver, '3b': bins, '3c': wasteDrum,
  '4a': () => person({ hijab: 0x8e5aa8, top: 0x6a8fbf, skin: 0xe2b08a, prop: bagProp }),
  '4b': () => person({ top: 0x2f8a5a, bottom: 0x3a3a3a, hair: 0x1a1a1a, prop: broomProp, waveArm: true }),
  '4c': kids, '5a': plot, '5b': planBoard, '5c': () => seedling(true, true),
};
const ITEM = [cup, plasticBag, can, dryLeaf, bottle];
// ---------- Model semi-realistis (file GLB) ----------
// Model buatan kode tampil dulu, lalu diganti model GLB setelah selesai dimuat.
// Jika file gagal dimuat, model buatan kode tetap dipakai.
// Sumber & lisensi tiap file: lihat KREDIT.md
export const GLB_MODELS = {
  '1a': { url: './models/animals/kucing.glb', h: 0.55, face: true, anim: 'Take 001', rotY: -Math.PI / 2 }, // Sketchfab CC BY, Evil_Katz
  '1b': { url: './models/animals/burung_pipit.glb', h: 0.4, face: true, idle: 'hop', rotY: -Math.PI / 2 },             // Sketchfab CC BY, Chenchanchong
  '1c': { url: './models/animals/ayam.glb', h: 0.6, face: true, idle: 'peck', rotY: -Math.PI / 2 },                       // Sketchfab CC BY, 3Dima (Hdjusj)
  '4a': { url: './models/busiti.glb', h: 1.2, face: true }, // Bu Siti (Meshy AI, dirampingkan ±28 rb segitiga)
  '4b': { url: './models/chars/pak_yohanes.glb', h: 1.25, face: true, rig: true }, // Sketchfab CC BY, NABEEL619
  '3b': { url: './models/props/metal_trash_can.glb', h: 0.7 },  // Poly Haven CC0
  '3c': { url: './models/props/barrel_01.glb', h: 0.75 },       // Poly Haven CC0
  '2a': { url: './models/plants/bibit.glb', h: 0.6, mat: wilt(0.6) },   // Sketchfab CC BY, ryannsoup — bibit layu
  '5c': { url: './models/plants/bibit.glb', h: 0.55, mat: wilt(1), prep: fallen }, // bibit yang sama, mati kering
  '2b': { url: './models/plants/pohon.glb', h: 1.9, mat: (m) => { m.color.multiplyScalar(1.25); } }, // Sketchfab CC BY, Georgeous
  '2c': { url: './models/plants/bunga.glb', h: 0.7 },                     // Sketchfab CC BY, hkhalif
  '5a': { url: './models/plants/lahan.glb', h: 1.4, fit: 'len' },         // Sketchfab CC BY, Vadim_Ti
  '5b': { url: './models/props/papan_kapur.glb', h: 1.1, prep: planSheet }, // Sketchfab CC BY, sdonyxz (tulisan diganti Rencana Aksi)
};
export const GLB_ITEMS = { // indeks ITEM: 1 kantong plastik, 2 kaleng, 4 botol
  1: { url: './models/props/trashbag.glb', h: 0.75 },
  2: { url: './models/props/can_rusted.glb', h: 0.55 },
  4: { url: './models/items/botol_penyok.glb', h: 0.5, fit: 'len', rotX: Math.PI / 2, rotY: 0.6, mat: plasticBlue }, // Sketchfab CC BY, viraj chavan
  0: { url: './models/items/gelas_kopi.glb', h: 0.4 },                  // Sketchfab CC BY, David Zerba
  3: { url: './models/items/daun_kering.glb', h: 0.6, fit: 'len' },      // Sketchfab CC BY, Duznot
};
// Daun layu: warna daun & batang dipucatkan lalu diberi rona kuning (layu) atau cokelat (mati); pot tetap.
function wilt(k) {
  const tint = k >= 1 ? '0.62, 0.45, 0.24' : '0.95, 0.85, 0.42';
  return (m) => {
    if (m.name !== 'blinn1SG' && m.name !== 'pasted__lambert3SG') return; // daun & batang
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float lum_ = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum_ * 1.6) * vec3(${tint}), ${k.toFixed(2)});`);
    };
    m.customProgramCacheKey = () => 'wilt' + k;
  };
}
// Bibit mati: daun kering berguguran di sekitar pot.
function fallen(pivot) {
  for (let i = 0; i < 5; i++) {
    const fl = leaf(0.11, 0.05, [0x8c6d3b, 0x9a7a45, 0x7a5a2e][i % 3]);
    fl.rotation.x = -Math.PI / 2; fl.rotation.z = i * 1.7;
    const a = i * 1.3 + 0.4; fl.position.set(Math.cos(a) * 0.3, 0.01, Math.sin(a) * 0.3); pivot.add(fl);
  }
}
function plasticBlue(m) {
  m.color.set(0xb9e2f7);
  m.transparent = true; m.opacity = 0.82; m.roughness = 0.25; m.metalness = 0;
}
// Kertas "Rencana Aksi" di papan kapur (menutup tulisan kafe bawaan model).
function planSheet(pivot) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 430;
  const c = cv.getContext('2d');
  c.fillStyle = '#20262a'; c.fillRect(0, 0, 256, 430);
  c.fillStyle = '#f4f1e4'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('Rencana', 128, 70); c.fillText('Aksi', 128, 112);
  c.textAlign = 'left'; c.font = 'bold 24px sans-serif';
  [['#9fe08a', 'Apa: tanam pohon'], ['#ffe27a', 'Di mana: sekolah'], ['#8fd3ff', 'Kapan: Jumat'], ['#ffb3c7', 'Siapa: kelas 6']]
    .forEach(([col, t], i) => { c.fillStyle = col; c.fillText('✔ ' + t, 16, 190 + i * 50); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(SHEET.w, SHEET.h), mat);
    p.position.set(0, SHEET.y, s * SHEET.z); p.rotation.x = -s * SHEET.tilt; if (s < 0) p.rotation.y = Math.PI;
    pivot.add(p);
  }
}
const SHEET = { w: 0.47, h: 0.8, y: 0.56, z: 0.13, tilt: 0.21 };
const glbCache = new Map();
export function loadGLB(url) {
  if (!glbCache.has(url)) glbCache.set(url, new GLTFLoader().loadAsync(url).catch(e => { console.warn('Model GLB gagal dimuat:', url, e); return null; }));
  return glbCache.get(url);
}
// Gerak diam untuk karakter berangka tulang tanpa klip animasi: lengan diturunkan dari pose A,
// napas, dan kepala menoleh pelan.
function humanIdle(m, pivot) {
  const b = {}; m.traverse(o => { if (o.isBone) { const k = o.name.replace(/_\d+$/, ''); if (!b[k]) b[k] = o; } });
  if (!b.LeftArm || !b.RightArm) return;
  const base = {}; for (const k in b) base[k] = b[k].rotation.clone();
  pivot.userData.anims.push((t) => {
    const sw = Math.sin(t * 1.3) * 0.04;
    b.LeftArm.rotation.y = base.LeftArm.y + 1.6 + sw;
    b.RightArm.rotation.y = base.RightArm.y - 1.6 + sw;
    if (b.LeftForeArm) b.LeftForeArm.rotation.z = base.LeftForeArm.z + 0.3;
    if (b.RightForeArm) b.RightForeArm.rotation.z = base.RightForeArm.z - 0.3;
    if (b.Spine2) b.Spine2.rotation.x = base.Spine2.x + Math.sin(t * 1.6) * 0.02;
    if (b.Head) { b.Head.rotation.y = base.Head.y + Math.sin(t * 0.6) * 0.25; b.Head.rotation.x = base.Head.x + Math.sin(t * 0.9) * 0.05; }
  });
}
// Salin model GLB (aman untuk model berangka tulang), samakan tingginya, dan putar animasinya bila ada.
// Mengembalikan pivot (THREE.Group) dengan userData.anim(t).
function placeGLB(gltf, spec) {
  const m = cloneSkinned(gltf.scene);
  if (spec.rotY) m.rotation.y = spec.rotY;
  if (spec.rotX) m.rotation.x = spec.rotX;
  if (spec.mat) m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); spec.mat(o.material, o); } }); // warna khusus per misi
  m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new V3()), c = box.getCenter(new V3());
  const k = spec.h / (spec.fit === 'len' ? Math.max(size.x, size.z) : size.y);
  const pivot = group(); const inner = new THREE.Group(); inner.add(m); pivot.add(inner);
  inner.scale.setScalar(k); inner.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  m.traverse(o => {
    if (o.isMesh) {
      if (!o.geometry.attributes.normal) { o.geometry.computeVertexNormals(); o.material.flatShading = false; } // hasil pindai tanpa normal
      o.material.vertexColors = !!o.geometry.attributes.color; o.material.needsUpdate = true; o.frustumCulled = false;
    }
  });
  if (spec.rig) humanIdle(m, pivot);
  if (spec.prep) spec.prep(pivot, m);
  const clip = spec.anim && gltf.animations.find(a => a.name === spec.anim) || (spec.anim && gltf.animations[0]);
  if (clip) {
    const mixer = new THREE.AnimationMixer(m); mixer.clipAction(clip).play();
    let last = null;
    pivot.userData.anims.push((t) => { const dt = last == null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t; mixer.update(dt * (spec.speed || 1)); });
  }
  return pivot;
}
export const realisticOff = { v: /[?&]model=lama/.test(location.search) };
// Gerak sederhana lewat kode untuk model tanpa animasi bawaan.
const pulse = (x, w) => Math.max(0, 1 - Math.abs(x) / w); // puncak 1 di x = 0
const IDLE = {
  peck: (p) => (t) => { // ayam: mematuk tanah tiap ±2,5 detik, lalu menoleh
    const c = t % 2.6, k = pulse(c - 0.35, 0.3) + pulse(c - 0.95, 0.3);
    p.rotation.x = k * 0.55;
    p.rotation.y = Math.sin(t * 0.45) * 0.12 + (c > 1.4 ? Math.sin((c - 1.4) * 4) * 0.35 : 0);
    p.position.z = k * 0.03;
  },
  hop: (p) => (t) => { // burung: meloncat kecil dan menoleh cepat
    const c = t % 2.2, h = c < 0.35 ? Math.sin(c / 0.35 * Math.PI) : 0;
    p.position.y = h * 0.06;
    p.rotation.y = [0, 0.5, -0.4, 0.2][Math.floor(t / 0.55) % 4] + Math.sin(t * 0.45) * 0.1;
    p.rotation.x = Math.sin(t * 7) * 0.03 + h * -0.15;
  },
  swim: (p) => (t) => { // ikan: badan mengibas dan sedikit berguling
    p.rotation.y = Math.sin(t * 6) * 0.22;
    p.rotation.z = Math.sin(t * 3) * 0.08;
    p.position.y = Math.sin(t * 1.5) * 0.01;
  },
};
function withGLB(spec, fallback) {
  if (!spec || realisticOff.v) return fallback;
  const g = group((t) => cur.userData.anim && cur.userData.anim(t));
  let cur = fallback; g.add(fallback);
  loadGLB(spec.url).then((gltf) => {
    if (!gltf) return;
    const pivot = placeGLB(gltf, spec); pivot.userData.realistic = !!spec.face;
    if (spec.face && !spec.anim && !spec.rig) pivot.userData.anims.push((t) => { // napas & ayunan halus (model tanpa rangka tulang)
      pivot.scale.set(1, 1 + Math.sin(t * 1.6) * 0.006, 1);
      pivot.rotation.y = Math.sin(t * 0.45) * 0.12;
    });
    if (spec.idle) pivot.userData.anims.push(IDLE[spec.idle](pivot));
    g.remove(cur); cur = pivot; g.add(pivot); g.userData.realistic = !!spec.face;
  });
  return g;
}
// Ganti satu bagian model buatan kode (mis. ikan di sungai) dengan model GLB; bagian lama tetap dipakai bila gagal.
function swapPart(part, spec) {
  if (realisticOff.v) return;
  loadGLB(spec.url).then((gltf) => {
    if (!gltf) return;
    const pivot = placeGLB(gltf, spec);
    if (spec.idle) pivot.userData.anims.push(IDLE[spec.idle](pivot));
    part.clear(); part.add(pivot);
    if (spec.after) spec.after(part);
    const parent = part.parent;
    if (parent && parent.userData.anims) parent.userData.anims.push((t) => pivot.userData.anim(t));
  });
}
export function buildItem(k) { const i = k % ITEM.length; return withGLB(GLB_ITEMS[i], ITEM[i]()); }
export function buildMission(id) {
  const inner = withGLB(GLB_MODELS[id], (MISSION[id] || tree)());
  const h = GLB_MODELS[id] && !realisticOff.v ? GLB_MODELS[id].h : 1;
  const g = withEmotion(inner, h * 1.1 + 0.06);
  (LIVE[id] || (LIVE[id] = new Set())).add(g);
  return g;
}

// ---------- Emosi karakter ----------
// Semua model misi yang sedang tampil (dunia 3D + pratinjau panel), agar emosi tampil di keduanya.
const LIVE = {};
export function emoteMission(id, kind) {
  for (const g of LIVE[id] || []) { if (g.parent) g.userData.emote(kind); else LIVE[id].delete(g); }
}
const EMO = { kaget: '❗', senang: '😊', sedih: '😢', terimakasih: '💖' };
const emoTex = {};
function emoSprite(kind) {
  if (!emoTex[kind]) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.arc(64, 60, 52, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(50, 104); c.lineTo(64, 126); c.lineTo(78, 104); c.fill();
    c.font = '64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(EMO[kind], 64, 64);
    emoTex[kind] = new THREE.CanvasTexture(cv); emoTex[kind].colorSpace = THREE.SRGBColorSpace;
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoTex[kind], transparent: true, depthTest: false }));
  sp.renderOrder = 10; sp.scale.setScalar(0.3); return sp;
}
// Bungkus model: dunia 3D mengatur posisi/arah bungkus, emosi menggerakkan model di dalamnya.
//  kaget: melompat kecil & membesar sesaat · senang: melompat-lompat & berputar sedikit
//  sedih: menunduk, mengecil, pelan · terimakasih: membungkuk dua kali lalu melompat
function withEmotion(inner, top = 1.2) {
  const g = group();
  Object.defineProperty(g.userData, 'realistic', { get: () => inner.userData.realistic, enumerable: true });
  g.add(inner);
  let emo = null, icon = null, now = 0;
  g.userData.emote = (kind) => {
    if (icon) g.remove(icon);
    icon = emoSprite(kind); icon.position.y = top; g.add(icon);
    emo = { kind, t0: null };
  };
  g.userData.anims.push((t) => {
    now = t;
    inner.userData.anim && inner.userData.anim(t);
    inner.position.y = 0; inner.rotation.set(0, 0, 0); inner.scale.setScalar(1);
    if (!emo) return;
    if (emo.t0 == null) emo.t0 = t;
    const e = t - emo.t0, dur = emo.kind === 'sedih' ? 3 : 2.6;
    if (e > dur) { emo = null; if (icon) { g.remove(icon); icon = null; } return; }
    const fade = Math.min(1, (dur - e) / 0.4);
    if (icon) { icon.position.y = top + Math.min(e, 0.3) * 0.4 + Math.sin(e * 4) * 0.03; icon.material.opacity = fade; icon.scale.setScalar(0.3 * Math.min(1, e / 0.15)); }
    if (emo.kind === 'kaget') { const k = Math.max(0, 1 - e / 0.5); inner.position.y = Math.sin(Math.min(1, e / 0.35) * Math.PI) * 0.12; inner.scale.setScalar(1 + k * 0.12); }
    else if (emo.kind === 'senang') { inner.position.y = Math.abs(Math.sin(e * 7)) * 0.1 * fade; inner.rotation.y = Math.sin(e * 5) * 0.35 * fade; }
    else if (emo.kind === 'sedih') { const k = Math.min(1, e / 0.5) * fade; inner.rotation.x = 0.28 * k; inner.scale.set(1, 1 - 0.07 * k, 1); inner.rotation.z = Math.sin(e * 1.5) * 0.04 * k; }
    else if (emo.kind === 'terimakasih') { const bow = e < 1.6 ? Math.max(0, Math.sin(e / 0.8 * Math.PI)) : 0; inner.rotation.x = bow * 0.35; inner.position.y = e >= 1.6 ? Math.abs(Math.sin((e - 1.6) * 7)) * 0.1 * fade : 0; }
  });
  return g;
}


// ---------- Burung hantu Uhu ----------
function buildOwlProc() {
  const g = group();
  const brown = 0x8a5a2e, dark = 0x6a4322, cream = 0xf2dcae;
  const body = new THREE.Group(); g.add(body);
  body.add(sphere(0.42, brown, 0, 0.5, 0, 1, 1.15, 0.95, 24, { r: 0.85 }));
  body.add(sphere(0.3, cream, 0, 0.42, 0.18, 1, 1.15, 0.7, 20, { r: 0.95 }));
  for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) body.add(sphere(0.045, 0xd9bf8a, j * 0.1 + (i % 2) * 0.05, 0.25 + i * 0.09, 0.38, 1, 0.5, 0.4, 8));
  const head = new THREE.Group(); head.position.y = 0.95; body.add(head);
  head.add(sphere(0.36, brown, 0, 0, 0, 1.12, 0.92, 0.95, 24, { r: 0.85 }));
  head.add(sphere(0.29, 0xc9925a, 0, -0.02, 0.17, 1.25, 0.85, 0.6, 20));
  for (const s of [-1, 1]) { const tuft = cone(0.09, 0.22, dark, s * 0.27, 0.3, -0.02, 8); tuft.rotation.z = -s * 0.45; head.add(tuft); }
  const lids = [];
  for (const s of [-1, 1]) {
    head.add(sphere(0.13, 0xfdfbf2, s * 0.14, 0.02, 0.27, 1, 1, 0.55, 18, { r: 0.3 }));
    head.add(sphere(0.085, 0xf0a020, s * 0.14, 0.02, 0.32, 1, 1, 0.5, 16, { r: 0.25 }));
    head.add(sphere(0.055, 0x111111, s * 0.14, 0.02, 0.35, 1, 1, 0.5, 14, { r: 0.15 }));
    head.add(sphere(0.02, 0xffffff, s * 0.14 + 0.025, 0.05, 0.38, 1, 1, 0.5, 8, { e: 0xffffff, ei: 0.8 }));
    const lid = sphere(0.135, brown, s * 0.14, 0.02, 0.28, 1, 1, 0.6, 16); lid.scale.y = 0.01; head.add(lid); lids.push(lid);
  }
  const beak = cone(0.05, 0.13, 0xf2a33a, 0, -0.1, 0.36, 10); beak.rotation.x = Math.PI / 2 + 0.6; head.add(beak);
  // topi daun penjaga alam
  const hat = new THREE.Group(); hat.position.set(0, 0.3, 0); head.add(hat);
  hat.add(cyl(0.2, 0.26, 0.06, 0x1f6b3a, 0, 0, 0, 20)); hat.add(cyl(0.15, 0.2, 0.12, 0x2a8a4a, 0, 0.08, 0, 20));
  const hl = leaf(0.2, 0.08, 0x8be08b); hl.position.set(0.12, 0.12, 0); hl.rotation.z = -0.9; hat.add(hl);
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 0.38, 0.7, 0); body.add(w);
    const wm = sphere(0.2, dark, s * 0.04, -0.2, -0.02, 0.38, 1.25, 0.85, 16); w.add(wm);
    wings.push(w);
  }
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { const toe = cone(0.025, 0.08, 0xf2a33a, s * 0.13 + k * 0.035, 0.04, 0.3, 6); toe.rotation.x = Math.PI / 2; g.add(toe); }
  const branch = cyl(0.05, 0.05, 1.1, 0x7a5232, 0, 0.0, 0.2, 10); branch.rotation.z = Math.PI / 2; g.add(branch);
  g.userData.talk = 0;
  g.userData.anims.push((t) => {
    body.position.y = Math.sin(t * 2) * 0.02;
    body.rotation.z = Math.sin(t * 1.1) * 0.03;
    const blink = (t % 4.2) > 4.05;
    lids.forEach(l => l.scale.y = blink ? 1 : 0.01);
    head.rotation.z = Math.sin(t * 0.8) * 0.12;
    head.rotation.y = Math.sin(t * 0.45) * 0.35;
    const talking = g.userData.talk > t;
    wings.forEach((w, i) => w.rotation.z = (i ? -1 : 1) * (talking ? 0.2 + Math.abs(Math.sin(t * 9)) * 0.7 : 0.05));
    beak.rotation.x = Math.PI / 2 + 0.6 + (talking ? Math.abs(Math.sin(t * 14)) * 0.2 : 0);
  });
  return g;
}

export const buildOwl = buildOwlProc; // cadangan 3D lama; pemandu kini maskot 2D (owl2d.js)

// ---------- Elemen pendukung ----------
let shadowTex = null;
export function blobShadow(r = 0.5) {
  if (!shadowTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.position.y = 0.005; m.renderOrder = -1;
  return m;
}
export function glowRing(color = 0xffe680, r = 0.6) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.y = 0.01; return m;
}
export function grassPatch(r = 0.55) {
  const g = new THREE.Group();
  const cols = [0x5aa83a, 0x6cbb45, 0x4a9a32];
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996, d = r * (0.55 + (i % 5) / 10);
    const b = cone(0.018, 0.1 + (i % 4) * 0.03, cols[i % 3], Math.cos(a) * d, 0.05, Math.sin(a) * d, 4, { flat: true });
    b.rotation.z = Math.sin(i) * 0.3; g.add(b);
  }
  return g;
}
export function exclaim() { // tanda "!" 3D
  const g = new THREE.Group();
  g.add(sphere(0.14, 0xe53935, 0, 0, 0, 1, 1, 1, 18, { r: 0.35, e: 0x550000 }));
  g.add(capsule(0.025, 0.08, 0xffffff, 0, 0.03, 0.125, { e: 0xffffff, ei: 0.4 }));
  g.add(sphere(0.026, 0xffffff, 0, -0.07, 0.13, 1, 1, 1, 8, { e: 0xffffff, ei: 0.4 }));
  return g;
}

// ---------- Pos Hijau (tempat mengisi kantong, mirip "stop" di game jalan-jalan) ----------
// Tiang kayu + piringan daun yang berputar. userData.setUsed(true) = sedang mengisi ulang (abu-ungu).
export function buildStation() {
  const g = group();
  g.add(cyl(0.05, 0.065, 1.2, 0x7a5232, 0, 0.6, 0, 10, { r: 0.9 }));
  g.add(cyl(0.22, 0.26, 0.06, 0x5b6b4a, 0, 0.03, 0, 18, { r: 0.95 }));
  const head = new THREE.Group(); head.position.y = 1.45; g.add(head);
  const ready = M(0x2bc4a8, { r: 0.35, e: 0x0c6b5a, ei: 0.6 }), used = M(0x8a7ab8, { r: 0.5, e: 0x2c2450, ei: 0.4 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 32).rotateX(Math.PI / 2), ready);
  head.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 10, 40), M(0xffffff, { r: 0.3, e: 0xffffff, ei: 0.25 }));
  head.add(rim);
  for (const s of [-1, 1]) {
    const lf = leaf(0.36, 0.14, 0x9be86b, { e: 0x2a6a10, ei: 0.4 });
    lf.position.set(0, -0.16, s * 0.045); lf.rotation.z = s * 0.15; head.add(lf);
  }
  const orb = sphere(0.09, 0xfff7b0, 0, 0.5, 0, 1, 1, 1, 16, { e: 0xffe066, ei: 0.9 }); head.add(orb);
  g.userData.setUsed = (u) => { disc.material = u ? used : ready; orb.visible = !u; };
  g.userData.anims.push((t) => { head.rotation.y = t * 1.2; orb.position.y = 0.5 + Math.sin(t * 2.5) * 0.05; });
  return g;
}
