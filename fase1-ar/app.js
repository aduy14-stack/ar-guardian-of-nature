// AR Guardian of Nature – Fase 1 (WebXR)
// Kamera AR, deteksi lantai (hit-test), Desa Alam mini yang di-anchor ke lantai,
// Guardian orang ketiga dengan joystick, uji coba memungut sampah.
import * as THREE from './lib/three.module.js';

// ---------- Konstanta dunia (meter) ----------
const R = 0.45;          // jari-jari area main / desa
const G = 0.012;         // tinggi permukaan rumput
const SPEED = 0.16;      // kecepatan Guardian (m/s)
const PICK_DIST = 0.05;  // jarak memungut sampah
const FLOOR_MIN_DROP = 0.5; // permukaan > 0.5 m di bawah HP dianggap lantai

const $ = (id) => document.getElementById(id);
const ui = {
  start: $('start'), hud: $('hud'), status: $('status'), skor: $('skor'), joy: $('joy'), knob: $('knob'),
  btnAR: $('btnAR'), btnPreview: $('btnPreview'), support: $('support'),
  btnPindah: $('btnPindah'), btnKeluar: $('btnKeluar'), debug: $('debug'),
};
const DEBUG = new URLSearchParams(location.search).has('debug');
if (DEBUG) ui.debug.classList.remove('hidden');

// ---------- Renderer & scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 30);

scene.add(new THREE.HemisphereLight(0xffffff, 0x556644, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(0.5, 1, 0.3);
scene.add(sun);

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// ---------- Reticle (penanda lantai) ----------
const reticle = new THREE.Group();
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.11, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  const area = new THREE.Mesh(new THREE.RingGeometry(R - 0.01, R, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x9cffb0, transparent: true, opacity: 0.55 }));
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.015, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x3fa45f }));
  reticle.add(ring, area, dot);
}
reticle.matrixAutoUpdate = false;
reticle.visible = false;
scene.add(reticle);
const reticleArea = reticle.children[1];

// ---------- Desa Alam ----------
const villageRoot = new THREE.Group();   // dipasang ke anchor
villageRoot.matrixAutoUpdate = false;
villageRoot.visible = false;
scene.add(villageRoot);

const obstacles = []; // {x, z, r}

function buildVillage() {
  const v = new THREE.Group();
  // Tanah + rumput
  const tanah = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.97, G, 64), mat(0x8a6a45));
  tanah.position.y = G / 2 - 0.001;
  const rumput = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), mat(0x6cc070));
  rumput.position.y = G;
  // Batas area main
  const batas = new THREE.Mesh(new THREE.RingGeometry(R - 0.012, R, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
  batas.position.y = G + 0.0015;
  v.add(tanah, rumput, batas);

  // Sungai + jembatan
  const sungai = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.003, 0.07), mat(0x4aa8e0));
  sungai.position.set(0, G + 0.0015, 0.08);
  const jembatan = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.1), mat(0xa0703c));
  jembatan.position.set(0.12, G + 0.004, 0.08);
  v.add(sungai, jembatan);

  // Rumah
  const rumah = [[-0.22, -0.2, 0xfff0d0, 0xd2553c], [0.0, -0.29, 0xf5e6c8, 0xc8743a], [0.22, -0.18, 0xfff6e0, 0xb84b4b]];
  for (const [x, z, dinding, atap] of rumah) {
    const g = new THREE.Group();
    const badan = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.08), mat(dinding));
    badan.position.y = 0.0325;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.05, 4), mat(atap));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.065 + 0.025;
    const pintu = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.004), mat(0x6b4226));
    pintu.position.set(0, 0.0175, 0.041);
    const jendela = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.015, 0.004), mat(0x9fd8ff));
    jendela.position.set(0.027, 0.04, 0.041);
    g.add(badan, roof, pintu, jendela);
    g.position.set(x, G, z);
    g.rotation.y = Math.atan2(-x, -z) * 0.3; // sedikit menghadap tengah
    v.add(g);
    obstacles.push({ x, z, r: 0.065 });
  }

  // Pohon
  const pohon = [[-0.34, -0.02], [-0.12, -0.08], [0.13, -0.05], [0.35, 0.0], [-0.27, 0.27], [0.29, 0.27], [-0.05, 0.38], [0.36, -0.2]];
  pohon.forEach(([x, z], i) => {
    const g = new THREE.Group();
    const batang = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.045, 8), mat(0x7a5230));
    batang.position.y = 0.0225;
    let daun;
    if (i % 2) {
      daun = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 10), mat(0x2e8b47));
      daun.position.y = 0.075;
    } else {
      daun = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), mat(0x3f9e4f));
      daun.position.y = 0.065;
    }
    g.add(batang, daun);
    g.position.set(x, G, z);
    const s = 0.85 + ((i * 37) % 10) / 30;
    g.scale.setScalar(s);
    v.add(g);
    obstacles.push({ x, z, r: 0.03 * s });
  });

  // Bunga
  const warnaBunga = [0xffd84a, 0xff7aa8, 0xffffff, 0xff9a3c];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399, d = 0.08 + (i / 26) * (R - 0.12);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(z - 0.08) < 0.05) continue; // jangan di sungai
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), mat(warnaBunga[i % 4]));
    b.position.set(x, G + 0.005, z);
    v.add(b);
  }
  return v;
}
const village = buildVillage();
villageRoot.add(village);

// ---------- Sampah (uji coba) ----------
const trashSpots = [[-0.12, 0.3], [0.18, 0.33], [-0.37, 0.13], [0.37, 0.15], [0.25, -0.34], [-0.25, -0.34]];
const trashGroup = new THREE.Group();
village.add(trashGroup);
let trash = [];
function resetTrash() {
  trashGroup.clear();
  trash = trashSpots.map(([x, z], i) => {
    let m;
    if (i % 3 === 0) { // botol
      m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.03, 10), mat(0x8fd3ff, { transparent: true, opacity: 0.85 }));
      m.rotation.z = Math.PI / 2;
    } else if (i % 3 === 1) { // kaleng
      m = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 12), mat(0xd23c3c));
    } else { // kantong plastik
      m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.012, 0), mat(0xf2f2f2));
    }
    const g = new THREE.Group();
    g.add(m);
    g.position.set(x, G + 0.012, z);
    trashGroup.add(g);
    return { g, x, z, taken: false };
  });
  updateScore();
}
let collected = 0;
function updateScore() {
  collected = trash.filter(t => t.taken).length;
  ui.skor.textContent = `🗑️ ${collected}/${trash.length}`;
}

// ---------- Guardian ----------
const guardian = new THREE.Group();
const legs = [];
const body = new THREE.Group();
{
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(0.007 * sx, 0.018, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.009), mat(0x5a3d22));
    leg.position.y = -0.009;
    hip.add(leg);
    guardian.add(hip);
    legs.push(hip);
  }
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.036, 14), mat(0x2f9e52));
  torso.position.y = 0.036;
  const sabuk = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0168, 0.004, 14), mat(0xf2c14e));
  sabuk.position.y = 0.026;
  const kepala = new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 12), mat(0xf1c9a0));
  kepala.position.y = 0.068;
  const topi = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.022, 14), mat(0x1f6b3a));
  topi.position.y = 0.089;
  const daun = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), mat(0x8be08b));
  daun.scale.set(1, 0.4, 1.8);
  daun.position.set(0.006, 0.1, 0);
  const mataM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const mataL = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 6), mataM);
  const mataR = mataL.clone();
  mataL.position.set(-0.006, 0.07, 0.0145);
  mataR.position.set(0.006, 0.07, 0.0145);
  const syal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.028, 0.003), mat(0xf2c14e));
  syal.position.set(0, 0.04, -0.017);
  body.add(torso, sabuk, kepala, topi, daun, mataL, mataR, syal);
  guardian.add(body);
  const bayangan = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  bayangan.position.y = 0.0012;
  guardian.add(bayangan);
}
village.add(guardian);
const gState = { x: 0, z: 0.25, yaw: Math.PI, walk: 0 };
function resetGuardian() {
  gState.x = 0; gState.z = 0.25; gState.yaw = Math.PI; gState.walk = 0;
}

// ---------- Joystick ----------
const joy = { x: 0, y: 0, id: null };
function joyMove(e) {
  const r = ui.joy.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2 - 10;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const d = Math.hypot(dx, dy);
  if (d > max) { dx *= max / d; dy *= max / d; }
  joy.x = dx / max; joy.y = dy / max;
  ui.knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
function joyEnd() {
  joy.x = joy.y = 0; joy.id = null;
  ui.knob.style.transform = '';
}
ui.joy.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; ui.joy.setPointerCapture(e.pointerId); joyMove(e); e.preventDefault(); });
ui.joy.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) joyMove(e); });
ui.joy.addEventListener('pointerup', joyEnd);
ui.joy.addEventListener('pointercancel', joyEnd);
// Sentuhan pada tombol/joystick tidak boleh dianggap "ketuk lantai" oleh WebXR
for (const el of [ui.joy, ui.btnPindah, ui.btnKeluar]) el.addEventListener('beforexrselect', (e) => e.preventDefault());
// Keyboard untuk mode pratinjau di laptop
const keys = {};
addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

// ---------- Status ----------
let lastStatus = '';
function setStatus(t) { if (t !== lastStatus) { ui.status.textContent = t; lastStatus = t; } }

// ---------- State permainan ----------
// mode: 'menu' | 'ar' | 'preview';  phase: 'scan' | 'place' | 'play'
const S = { mode: 'menu', phase: 'scan', anchor: null, anchorPos: new THREE.Vector3(), villageYaw: 0,
            session: null, hitSource: null, lastHit: null, lastHitPose: null, lostSince: 0, doneShown: false };

function showHUD(play) {
  ui.start.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.joy.classList.toggle('hidden', !play);
  ui.skor.classList.toggle('hidden', !play);
  ui.btnPindah.classList.toggle('hidden', !play || S.mode !== 'ar');
}
function backToMenu() {
  S.mode = 'menu';
  ui.hud.classList.add('hidden');
  ui.start.classList.remove('hidden');
  villageRoot.visible = false; reticle.visible = false;
  renderer.setAnimationLoop(null);
  joyEnd();
}

function startPlaying() {
  S.phase = 'play';
  S.doneShown = false;
  resetGuardian();
  resetTrash();
  showHUD(true);
  setStatus('Gerakkan Guardian dengan joystick. Pungut semua sampah! 🌱');
}

// ---------- Mode AR ----------
async function checkSupport() {
  let ok = false, msg = '';
  if (!window.isSecureContext) {
    msg = 'AR hanya jalan lewat alamat <b>https://</b>. Buka halaman ini dari link https, bukan dari file.';
  } else if (!navigator.xr) {
    msg = 'Browser ini belum mendukung WebXR. Pakai <b>Google Chrome di HP Android</b> yang mendukung ARCore, dan pastikan <b>Google Play Services for AR</b> terpasang.';
  } else {
    try { ok = await navigator.xr.isSessionSupported('immersive-ar'); } catch (e) { ok = false; }
    msg = ok ? '✅ HP ini mendukung AR. Tekan <b>Mulai AR</b>.'
             : 'HP/browser ini belum mendukung AR (immersive-ar). Pakai <b>Chrome di Android</b> dengan <b>Google Play Services for AR</b> terpasang. Kamu tetap bisa mencoba <b>Mode Pratinjau</b>.';
  }
  ui.support.innerHTML = msg;
  ui.support.classList.toggle('bad', !ok);
  ui.btnAR.disabled = !ok;
  ui.btnAR.textContent = ok ? '📷 Mulai AR' : 'AR tidak tersedia di sini';
}

async function startAR() {
  try {
    const session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['anchors', 'dom-overlay', 'light-estimation'],
      domOverlay: { root: $('ui') },
    });
    S.session = session;
    S.mode = 'ar';
    S.phase = 'scan';
    S.anchor = null;
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    const viewer = await session.requestReferenceSpace('viewer');
    S.hitSource = await session.requestHitTestSource({ space: viewer });
    session.addEventListener('select', onSelect);
    session.addEventListener('end', () => {
      if (S.anchor && S.anchor.delete) try { S.anchor.delete(); } catch (e) {}
      S.anchor = null; S.session = null; S.hitSource = null;
      backToMenu();
    });
    if (!session.domOverlayState) {
      // Tanpa dom-overlay UI HTML tidak terlihat; tetap bisa menaruh desa.
      console.warn('dom-overlay tidak tersedia');
    }
    showHUD(false);
    setStatus('Gerakkan HP pelan ke kiri–kanan sambil mengarah ke lantai…');
    lastT = 0;
    renderer.setAnimationLoop(onFrame);
  } catch (e) {
    console.error(e);
    ui.support.innerHTML = 'Gagal memulai AR: ' + (e && e.message ? e.message : e) +
      '<br>Pastikan izin kamera diberikan dan Google Play Services for AR sudah terpasang/terbaru.';
    ui.support.classList.add('bad');
  }
}

function onSelect() {
  if (S.mode !== 'ar') return;
  if (S.phase === 'place' && S.lastHit && S.lastHitPose) placeVillage();
}

const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const camPos = new THREE.Vector3(), camFwd = new THREE.Vector3(), camRight = new THREE.Vector3();

function placeVillage() {
  const hit = S.lastHit;
  _m.fromArray(S.lastHitPose.transform.matrix);
  S.anchorPos.setFromMatrixPosition(_m);
  // Desa menghadap pemain
  S.villageYaw = Math.atan2(camPos.x - S.anchorPos.x, camPos.z - S.anchorPos.z);
  S.anchor = null;
  S.anchorOffset = null;
  if (hit.createAnchor) {
    hit.createAnchor().then((a) => { if (S.phase === 'play') S.anchor = a; else a.delete && a.delete(); })
      .catch((e) => console.warn('Anchor gagal, pakai posisi biasa', e));
  }
  reticle.visible = false;
  villageRoot.visible = true;
  updateVillageMatrix();
  startPlaying();
}

function updateVillageMatrix() {
  _q.setFromAxisAngle(_v.set(0, 1, 0), S.villageYaw);
  villageRoot.matrix.compose(S.anchorPos, _q, _s.set(1, 1, 1));
  villageRoot.matrixWorldNeedsUpdate = true;
}

ui.btnPindah.addEventListener('click', () => {
  if (S.anchor && S.anchor.delete) try { S.anchor.delete(); } catch (e) {}
  S.anchor = null;
  villageRoot.visible = false;
  S.phase = 'scan';
  showHUD(false);
  setStatus('Arahkan ke lantai lalu ketuk untuk menaruh desa lagi.');
});
ui.btnKeluar.addEventListener('click', () => {
  if (S.session) S.session.end(); else backToMenu();
});

let lastT = 0;
function onFrame(time, frame) {
  const dt = lastT ? Math.min((time - lastT) / 1000, 0.05) : 0;
  lastT = time;
  if (frame && S.mode === 'ar') arUpdate(frame);
  if (S.phase === 'play') gameUpdate(dt, time / 1000);
  renderer.render(scene, camera);
}

function trackingMessage(ok) {
  if (ok) { S.lostSince = 0; return null; }
  if (!S.lostSince) S.lostSince = performance.now();
  return 'Pelacakan hilang. Arahkan HP ke lantai yang terang dan bertekstur, gerakkan pelan.';
}

function arUpdate(frame) {
  const ref = renderer.xr.getReferenceSpace();
  const pose = frame.getViewerPose(ref);
  if (!pose) { setStatus(trackingMessage(false)); return; }
  _m.fromArray(pose.transform.matrix);
  camPos.setFromMatrixPosition(_m);
  camFwd.set(-_m.elements[8], -_m.elements[9], -_m.elements[10]);
  camRight.set(_m.elements[0], _m.elements[1], _m.elements[2]);
  const lostMsg = pose.emulatedPosition ? 'Pelacakan lemah. Gerakkan HP pelan dan arahkan ke lantai bertekstur.' : null;

  if (S.phase === 'scan' || S.phase === 'place') {
    const hits = S.hitSource ? frame.getHitTestResults(S.hitSource) : [];
    let good = null, goodPose = null;
    for (const h of hits) {
      const p = h.getPose(ref);
      if (!p) continue;
      _m.fromArray(p.transform.matrix);
      if (_m.elements[5] > 0.85) { good = h; goodPose = p; break; } // permukaan datar menghadap atas
    }
    if (good) {
      S.lastHit = good; S.lastHitPose = goodPose;
      reticle.matrix.fromArray(goodPose.transform.matrix);
      reticle.matrixWorldNeedsUpdate = true;
      reticle.visible = true;
      const drop = camPos.y - goodPose.transform.position.y;
      const isFloor = drop > FLOOR_MIN_DROP;
      reticleArea.material.color.set(isFloor ? 0x9cffb0 : 0xffd27a);
      S.phase = 'place';
      setStatus(lostMsg || (isFloor
        ? 'Lantai ditemukan! Lingkaran hijau = area main. Ketuk layar untuk menaruh Desa Alam.'
        : 'Permukaan ini tinggi (meja?). Untuk room-scale, arahkan ke lantai. Ketuk jika tetap mau di sini.'));
    } else {
      reticle.visible = false;
      S.lastHit = null; S.lastHitPose = null;
      S.phase = 'scan';
      setStatus(lostMsg || 'Gerakkan HP pelan ke kiri–kanan sambil mengarah ke lantai…');
    }
    return;
  }

  // phase play: ikuti anchor
  if (S.anchor) {
    const ap = frame.getPose(S.anchor.anchorSpace, ref);
    if (ap) {
      S.anchorPos.set(ap.transform.position.x, ap.transform.position.y, ap.transform.position.z);
      updateVillageMatrix();
      villageRoot.visible = true;
    }
  }
  if (lostMsg) setStatus(lostMsg);
  else if (lastStatus.startsWith('Pelacakan') || lastStatus.startsWith('Mencari')) setStatus(statusPlay());
}

function statusPlay() {
  return collected >= trash.length ? 'Hebat! Desa Alam bersih kembali 🌳💚' : 'Gerakkan Guardian dengan joystick. Pungut semua sampah! 🌱';
}

// ---------- Logika Guardian ----------
const _inv = new THREE.Matrix4();
function gameUpdate(dt, t) {
  // Input
  let jx = joy.x, jy = joy.y;
  if (keys['arrowleft'] || keys['a']) jx = -1;
  if (keys['arrowright'] || keys['d']) jx = 1;
  if (keys['arrowup'] || keys['w']) jy = -1;
  if (keys['arrowdown'] || keys['s']) jy = 1;
  const mag = Math.min(1, Math.hypot(jx, jy));

  if (S.mode === 'preview') {
    camPos.copy(camera.position);
    camera.getWorldDirection(camFwd);
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
  }
  // Arah kamera dalam koordinat desa
  villageRoot.updateMatrixWorld();
  _inv.copy(villageRoot.matrixWorld).invert();
  const f = camFwd.clone().transformDirection(_inv); f.y = 0;
  const r = camRight.clone().transformDirection(_inv); r.y = 0;
  if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
  f.normalize(); r.normalize();

  let moving = false;
  if (mag > 0.12) {
    const mx = r.x * jx + f.x * -jy, mz = r.z * jx + f.z * -jy;
    const ml = Math.hypot(mx, mz) || 1;
    const step = SPEED * mag * dt;
    let nx = gState.x + (mx / ml) * step, nz = gState.z + (mz / ml) * step;
    // Tabrakan sederhana dengan rumah/pohon
    for (const o of obstacles) {
      const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz), min = o.r + 0.018;
      if (d < min && d > 1e-6) { nx = o.x + (dx / d) * min; nz = o.z + (dz / d) * min; }
    }
    // Tetap di dalam area main
    const d0 = Math.hypot(nx, nz), maxR = R - 0.03;
    if (d0 > maxR) { nx *= maxR / d0; nz *= maxR / d0; }
    gState.x = nx; gState.z = nz;
    const targetYaw = Math.atan2(mx, mz);
    let dy = targetYaw - gState.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    gState.yaw += dy * Math.min(1, dt * 12);
    gState.walk += dt * 14 * mag;
    moving = true;
  }
  guardian.position.set(gState.x, G, gState.z);
  guardian.rotation.y = gState.yaw;
  const swing = moving ? Math.sin(gState.walk) * 0.6 : 0;
  legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
  body.position.y = moving ? Math.abs(Math.sin(gState.walk)) * 0.003 : Math.sin(t * 2) * 0.001;

  // Sampah
  for (const tr of trash) {
    if (tr.taken) continue;
    tr.g.rotation.y = t * 1.5;
    tr.g.position.y = G + 0.012 + Math.sin(t * 3 + tr.x * 10) * 0.003;
    if (Math.hypot(gState.x - tr.x, gState.z - tr.z) < PICK_DIST) {
      tr.taken = true; tr.g.visible = false;
      updateScore();
      if (navigator.vibrate) navigator.vibrate(40);
      if (collected >= trash.length && !S.doneShown) {
        S.doneShown = true;
        setStatus(statusPlay());
      } else {
        setStatus(`Bagus! Sampah dipungut (${collected}/${trash.length}). Ayo cari lagi!`);
      }
    }
  }
  if (DEBUG) ui.debug.textContent = `phase=${S.phase} g=(${gState.x.toFixed(2)},${gState.z.toFixed(2)}) anchor=${!!S.anchor} cam=(${camPos.x.toFixed(2)},${camPos.y.toFixed(2)},${camPos.z.toFixed(2)})`;
}

// ---------- Mode Pratinjau (tanpa AR) ----------
function startPreview() {
  S.mode = 'preview';
  scene.background = new THREE.Color(0xcfe9d6);
  S.anchorPos.set(0, 0, 0); S.villageYaw = 0;
  updateVillageMatrix();
  villageRoot.visible = true;
  camera.position.set(0, 0.55, 0.85);
  camera.lookAt(0, 0.02, 0);
  camera.updateMatrixWorld();
  startPlaying();
  setStatus('Mode Pratinjau (tanpa kamera). Joystick atau tombol panah/WASD untuk bergerak.');
  lastT = 0;
  renderer.setAnimationLoop(onFrame);
}

addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

ui.btnAR.addEventListener('click', () => { scene.background = null; startAR(); });
ui.btnPreview.addEventListener('click', startPreview);
checkSupport();

// Cache offline (service worker) – hanya bila https
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.__AGN = { S, gState, joy, get trash() { return trash; }, startPreview };
