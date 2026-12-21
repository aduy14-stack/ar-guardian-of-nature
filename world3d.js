// Lapisan 3D transparan di atas kamera langsung.
// Posisi objek berasal dari GPS + kompas (bukan ARCore / pelacakan permukaan).
import * as THREE from './lib/three.module.js';
import { buildMission, buildItem, buildStation, buildOwl, blobShadow, glowRing, grassPatch, exclaim } from './models3d.js';

const EYE = 1.3;            // tinggi mata pemain (m)
const MISSION_SCALE = 1.35; // model misi ±1,3 m (dibesarkan agar mudah terlihat)
const ITEM_SCALE = 0.55;

function makeRenderer(canvas, w, h, dprMax = 1.5) {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMax));
  r.setSize(w, h, false);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.setClearColor(0x000000, 0);
  return r;
}
function lights(scene) {
  const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x6b5a3a, 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.position.set(3, 6, 4); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbfe0ff, 0.6); fill.position.set(-4, 2, -3); scene.add(fill);
  return { hemi, sun, fill };
}
const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

export function createWorld(canvas) {
  const renderer = makeRenderer(canvas, innerWidth, innerHeight);
  const scene = new THREE.Scene();
  const L = lights(scene);
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 200);
  camera.rotation.order = 'YXZ';
  const nodes = new Map(); // key -> {root, model, ring, mark, kind}
  const v = new THREE.Vector3();
  let brightness = 1;

  function makeNode(kind, ref) {
    const root = new THREE.Group();
    const model = kind === 'mission' ? buildMission(ref.id) : kind === 'station' ? buildStation() : buildItem(ref.k);
    const s = kind === 'mission' ? MISSION_SCALE : kind === 'station' ? 1 : ITEM_SCALE;
    model.scale.setScalar(s);
    model.rotation.y = Math.random() * 0.6 - 0.3;
    root.add(blobShadow(kind === 'mission' ? 0.6 : 0.25));
    let ring = null, mark = null;
    if (kind === 'mission') {
      root.add(grassPatch(0.6));
      ring = glowRing(0xffe680, 0.75); root.add(ring);
      mark = exclaim(); mark.position.y = 1.35 * MISSION_SCALE; root.add(mark);
    } else if (kind === 'station') {
      ring = glowRing(0x2bc4a8, 0.6); root.add(ring);
    } else {
      ring = glowRing(0x8fe3ff, 0.3); root.add(ring);
    }
    root.add(model);
    scene.add(root);
    return { root, model, ring, mark, kind, born: -1 };
  }

  function setSize(w, h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

  // objs: [{key, kind, ref, near}] ; returns screen info for each
  function render(t, P, yaw, pitch, hfov, objs) {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    if (Math.abs(camera.aspect - w / h) > 1e-3) setSize(w, h);
    camera.fov = 2 * Math.atan(Math.tan(hfov / 2) / camera.aspect) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    camera.position.set(P.x, EYE, -P.y);
    camera.rotation.set(Math.max(-1.2, Math.min(1.2, pitch)), -yaw, 0);
    camera.updateMatrixWorld();
    // cahaya mengikuti terang kamera
    L.hemi.intensity = 1.1 + brightness * 0.9; L.sun.intensity = 1.2 + brightness * 1.4;

    const keep = new Set(objs.map(o => o.key));
    for (const [k, n] of nodes) if (!keep.has(k)) { scene.remove(n.root); nodes.delete(k); }
    const out = [];
    for (const o of objs) {
      let n = nodes.get(o.key);
      if (!n) { n = makeNode(o.kind, o.ref); nodes.set(o.key, n); }
      if (n.born < 0) n.born = t;
      const age = (t - n.born) / 1000;
      const pop = Math.max(0.001, easeOutBack(Math.min(1, age / 0.7)));
      n.root.position.set(o.ref.x, 0, -o.ref.y);
      n.root.scale.setScalar(pop);
      const ts = t / 1000;
      n.model.userData.anim && n.model.userData.anim(ts + (o.ref.x || 0));
      const bob = n.kind === 'item' ? 0.12 + Math.sin(ts * 2.2 + o.ref.x) * 0.05 : 0;
      n.model.position.y = bob;
      if (n.kind === 'item') n.model.rotation.y = ts * 1.4 + o.ref.x;
      else if (n.model.userData.realistic) { // karakter semi-realistis menoleh ke pemain
        const want = Math.atan2(camera.position.x - o.ref.x, camera.position.z + o.ref.y);
        let d = want - n.model.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
        n.model.rotation.y += d * 0.08;
      }
      n.ring.material.opacity = (o.near ? 0.95 : 0.55) * (0.75 + Math.sin(ts * 4) * 0.25);
      n.ring.scale.setScalar(o.near ? 1.1 + Math.sin(ts * 5) * 0.06 : 1);
      n.ring.material.color.set(o.near ? 0xffd700 : (n.kind === 'mission' ? 0xffe680 : n.kind === 'station' ? (o.used ? 0x8a7ab8 : 0x2bc4a8) : 0x8fe3ff));
      if (n.kind === 'station' && n.model.userData.setUsed) n.model.userData.setUsed(!!o.used);
      if (n.mark) {
        n.mark.position.y = 1.35 * MISSION_SCALE + Math.sin(ts * 3) * 0.06;
        n.mark.lookAt(camera.position.x, n.mark.getWorldPosition(v).y, camera.position.z);
      }
      // titik layar untuk label & ketukan
      const top = n.kind === 'mission' ? 1.1 * MISSION_SCALE : n.kind === 'station' ? 1.8 : 0.4;
      v.set(o.ref.x, top * 0.5 * pop, -o.ref.y).project(camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.3 && Math.abs(v.y) < 1.3;
      const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
      v.set(o.ref.x, 0, -o.ref.y).project(camera); const by = (1 - v.y) / 2 * h;
      v.set(o.ref.x, top * pop, -o.ref.y).project(camera); const ty = (1 - v.y) / 2 * h;
      out.push({ key: o.key, kind: o.kind, ref: o.ref, x: sx, y: sy, base: by, r: Math.max(40, Math.abs(by - ty) * 0.7), vis, pop });
    }
    renderer.render(scene, camera);
    return out;
  }
  function clear() { for (const [, n] of nodes) scene.remove(n.root); nodes.clear(); renderer.clear(); }
  function setBrightness(b) { brightness = Math.max(0.2, Math.min(1.4, b)); }
  return { render, clear, setSize, setBrightness, renderer };
}

// Panggung kecil (Uhu & pratinjau misi)
export function createStage(canvas, w, h, { fov = 30, cam = [0, 0.8, 4], look = [0, 0.7, 0] } = {}) {
  const renderer = makeRenderer(canvas, w, h, 2);
  const scene = new THREE.Scene(); lights(scene);
  const camera = new THREE.PerspectiveCamera(fov, w / h, 0.1, 50);
  camera.position.set(...cam); camera.lookAt(...look);
  let model = null, spin = false;
  return {
    set(m, { spinning = false } = {}) { if (model) scene.remove(model); model = m; spin = spinning; if (m) scene.add(m); },
    get model() { return model; },
    render(t) {
      if (!model) return;
      model.userData.anim && model.userData.anim(t / 1000);
      if (spin) model.rotation.y = Math.sin(t / 1500) * 0.7;
      renderer.render(scene, camera);
    },
    resize(w2, h2) { renderer.setSize(w2, h2, false); camera.aspect = w2 / h2; camera.updateProjectionMatrix(); },
  };
}
export { buildOwl, buildMission, buildItem, GLB_MODELS, emoteMission } from './models3d.js';
