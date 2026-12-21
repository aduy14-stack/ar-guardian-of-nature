// AR Guardian of Nature – Jelajah (gaya "jalan lalu temukan misi")
// Peta + GPS (atau Mode Kelas tanpa GPS), titik misi di sekitar pemain,
// dekati -> temukan (bisa lewat kamera) -> kerjakan tantangan akhlak.
import { LEVELS } from './levels.js';
import { DALIL } from './dalil.js';

// Lapisan 3D (three.js). Bila WebGL tidak ada, game kembali ke tampilan emoji 2D.
let W3 = null, owlStage = null, prevStage = null, prevCanvas = null, mod3d = null;
try {
  mod3d = await import('./world3d.js');
  W3 = mod3d.createWorld(document.getElementById('gl3d'));
  owlStage = mod3d.createStage(document.getElementById('owl3d'), 90, 104, { fov: 28, cam: [0, 0.9, 4.4], look: [0, 0.78, 0] });
  owlStage.set(mod3d.buildOwl());
  document.getElementById('owl3d').classList.remove('hidden');
  document.getElementById('owlSvg').classList.add('hidden');
} catch (e) { console.warn('3D tidak tersedia, pakai tampilan 2D', e); W3 = null; }

const $ = (id) => document.getElementById(id);
const canvas = $('map');
const ctx = canvas.getContext('2d');
const SAVE_KEY = 'agn_jelajah_v1';
const ITEMS = [
  { icon: '🥤', name: 'Gelas plastik' }, { icon: '🛍️', name: 'Kantong plastik' },
  { icon: '🥫', name: 'Kaleng bekas' }, { icon: '🍃', name: 'Daun kering' }, { icon: '🧴', name: 'Botol plastik' },
];

// ---------- Simpanan ----------
const defaults = () => ({ voice: true, radius: 30, level: 0, done: {}, points: 0, items: 0, base: null, spawns: {}, intro: {} });
let save = defaults();
try { save = Object.assign(defaults(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

// ---------- State ----------
const S = {
  mode: null,             // 'gps' | 'demo'
  P: { x: 0, y: 0 },      // posisi pemain (meter: x = timur, y = utara) relatif ke Pos
  hasFix: false, acc: 0, speed: 0, fastCount: 0, tooFast: false,
  target: null,           // tujuan jalan (mode kelas)
  heading: 0, watchId: null, lastFixT: 0, lastRaw: null,
  out: false, modal: false, camStream: null,
  pulse: 0, lastSafety: 0, walkPhase: 0,
  view: 'ar',             // 'ar' (kamera) | 'map' (peta penuh)
  camOn: false, yaw: 0, pitch: 0, hasCompass: false, absCompass: false, maju: false, objs: [],
  revealed: {}, lastHint: 0, lastTip: 0, sparks: [],
};
const R = () => save.radius;

// ---------- Layar awal ----------
const pledges = [...document.querySelectorAll('.pledge')];
function checkPledge() {
  const ok = pledges.every(p => p.checked);
  $('btnGPS').disabled = !ok; $('btnDemo').disabled = !ok;
  $('startNote').textContent = ok ? 'Siap! Pilih cara bermain.' : 'Centang ketiga janji di atas untuk mulai.';
}
pledges.forEach(p => p.addEventListener('change', checkPledge));
for (const b of document.querySelectorAll('#areaSeg button')) {
  if (+b.dataset.r === save.radius) { document.querySelectorAll('#areaSeg button').forEach(x => x.classList.remove('on')); b.classList.add('on'); }
  b.addEventListener('click', () => {
    document.querySelectorAll('#areaSeg button').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    if (+b.dataset.r !== save.radius) { save.radius = +b.dataset.r; save.spawns = {}; save.base = null; persist(); }
  });
}
$('btnGPS').addEventListener('click', () => startGame('gps'));
$('btnDemo').addEventListener('click', () => startGame('demo'));

async function startGame(mode) {
  S.mode = mode;
  S.view = 'ar';
  requestOrientation();
  startCam(); // kamera menyala sejak awal (tidak ditunggu)
  $('start').classList.add('hidden');
  $('hud').classList.remove('hidden');
  resize();
  if (mode === 'demo') {
    S.P = { x: 0, y: -R() * 0.15 }; S.hasFix = true; S.acc = 0;
    $('gpsInfo').textContent = '🏫 Mode Kelas: putar badan, tahan tombol Maju';
    ensureSpawns();
  } else {
    S.hasFix = false;
    $('gpsInfo').textContent = '📡 Mencari sinyal GPS… tunggu di tempat terbuka';
    startGPS();
  }
  updateHUD();
  setView('ar');
  maybeLevelIntro();
}

// ---------- GPS ----------
function toLocal(lat, lon) {
  const b = save.base;
  return {
    x: (lon - b.lon) * Math.cos(b.lat * Math.PI / 180) * 111320,
    y: (lat - b.lat) * 110540,
  };
}
function startGPS() {
  if (!('geolocation' in navigator)) { gpsFail('HP/browser ini tidak menyediakan GPS.'); return; }
  S.watchId = navigator.geolocation.watchPosition(onFix, (e) => {
    if (e.code === 1) gpsFail('Izin lokasi ditolak. Izinkan lokasi untuk situs ini di pengaturan Chrome, atau pakai Mode Kelas.');
    else toast('Sinyal GPS belum didapat. Coba di tempat terbuka, jauh dari gedung tinggi.');
  }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
}
function gpsFail(msg) {
  $('gpsInfo').textContent = '⚠️ GPS tidak tersedia';
  showPanel(`<h2>GPS tidak bisa dipakai</h2><p>${msg}</p>
    <button class="btn utama" id="toDemo">🏫 Pakai Mode Kelas</button>
    <button class="btn kedua" id="toStart">Kembali</button>`);
  $('toDemo').onclick = () => { closePanel(); stopGPS(); startGame('demo'); };
  $('toStart').onclick = () => { closePanel(); toStart(); };
}
function stopGPS() { if (S.watchId != null) navigator.geolocation.clearWatch(S.watchId); S.watchId = null; }

function onFix(pos) {
  const { latitude: lat, longitude: lon, accuracy } = pos.coords;
  S.acc = accuracy;
  if (!save.base) {
    if (accuracy > 40) { $('gpsInfo').textContent = `📡 Sinyal GPS masih lemah (±${Math.round(accuracy)} m)… tunggu sebentar`; return; }
    save.base = { lat, lon, t: Date.now() }; save.spawns = {}; persist();
  } else if (!S.hasFix) {
    // Lanjutkan Pos lama hanya bila masih dekat; jika jauh, buat Pos baru di sini
    const p = toLocal(lat, lon);
    if (Math.hypot(p.x, p.y) > R() * 1.5 && accuracy <= 40) { save.base = { lat, lon, t: Date.now() }; save.spawns = {}; persist(); }
  }
  const raw = toLocal(lat, lon);
  const now = performance.now();
  if (!S.hasFix) { S.P = { ...raw }; S.hasFix = true; ensureSpawns(); updateHUD(); }
  else {
    const k = Math.max(0.2, Math.min(1, 8 / Math.max(accuracy, 1)));
    const nx = S.P.x + (raw.x - S.P.x) * k, ny = S.P.y + (raw.y - S.P.y) * k;
    if (Math.hypot(nx - S.P.x, ny - S.P.y) > 0.3) S.heading = Math.atan2(nx - S.P.x, ny - S.P.y);
    S.P = { x: nx, y: ny };
  }
  // Kecepatan
  let sp = pos.coords.speed;
  if ((sp == null || isNaN(sp)) && S.lastRaw) {
    const dt = (now - S.lastFixT) / 1000;
    sp = dt > 0.5 ? Math.hypot(raw.x - S.lastRaw.x, raw.y - S.lastRaw.y) / dt : S.speed;
  }
  S.speed = sp || 0; S.lastRaw = raw; S.lastFixT = now;
  S.fastCount = S.speed > 3 ? S.fastCount + 1 : 0;
  S.tooFast = S.fastCount >= 2;
  $('gpsInfo').textContent = accuracy > 25 ? `📡 GPS lemah (±${Math.round(accuracy)} m) – cari tempat terbuka` : `📍 GPS baik (±${Math.round(accuracy)} m)`;
}
const reach = () => S.mode === 'demo' ? 3.5 : Math.max(8, Math.min(S.acc || 8, 15));
// Ikon baru terlihat bila pemain sudah dekat (tanpa petunjuk arah)
const revealR = () => S.mode === 'demo' ? 7 : reach() + 5;

// ---------- Titik misi & sampah ----------
function rand(a, b) { return a + Math.random() * (b - a); }
function placePoints(n, rMin, rMax, minSep, existing, avoidPlayer) {
  const out = [];
  for (let i = 0, tries = 0; i < n && tries < 2000; tries++) {
    const a = rand(0, Math.PI * 2), d = Math.sqrt(rand(rMin * rMin, rMax * rMax));
    const p = { x: Math.cos(a) * d, y: Math.sin(a) * d };
    if ([...existing, ...out].some(q => Math.hypot(q.x - p.x, q.y - p.y) < minSep)) continue;
    if (avoidPlayer && Math.hypot(p.x - S.P.x, p.y - S.P.y) < R() * 0.3) continue;
    out.push(p); i++;
  }
  while (out.length < n) out.push({ x: rand(-rMax, rMax) * 0.6, y: rand(-rMax, rMax) * 0.6 });
  return out;
}
function ensureSpawns() {
  const L = save.level;
  if (L >= LEVELS.length) return;
  if (!save.spawns[L]) {
    const r = R();
    const ms = placePoints(3, r * 0.3, r * 0.85, r * 0.4, [], true);
    const missions = LEVELS[L].challenges.map((c, i) => ({ id: c.id, ...ms[i] }));
    const its = placePoints(6, r * 0.12, r * 0.9, r * 0.15, ms, false)
      .map((p, i) => ({ ...p, k: (i + L) % ITEMS.length, taken: false }));
    save.spawns[L] = { missions, items: its };
    persist();
  }
}
const level = () => LEVELS[Math.min(save.level, LEVELS.length - 1)];
const spawn = () => save.spawns[save.level];
const challengeById = (id) => LEVELS.flatMap(l => l.challenges).find(c => c.id === id);

// ---------- HUD ----------
function updateHUD() {
  const lv = level();
  const doneN = lv.challenges.filter(c => save.done[c.id]).length;
  $('lvlIcon').textContent = lv.icon;
  $('lvlName').textContent = save.level >= LEVELS.length ? 'Semua level tamat!' : `Level ${lv.id}: ${lv.nameId}`;
  $('lvlProg').textContent = `${doneN}/3 misi · ♻️ ${save.items} sampah`;
  $('pts').textContent = `⭐ ${save.points}`;
}
let toastT = 0;
function toast(msg, ms = 2600) {
  $('toast').textContent = msg; $('toast').classList.remove('hidden');
  clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.add('hidden'), ms);
}

// ---------- Panel ----------
function showPanel(html, opts = {}) {
  S.modal = true; S.prevOn = false;
  $('panel').innerHTML = html;
  $('screen').classList.remove('hidden');
  $('screen').classList.toggle('cam', S.camOn && S.view === 'ar');
  $('panel').scrollTop = 0;
}
function closePanel() {
  S.modal = false; S.prevOn = false;
  $('screen').classList.add('hidden');
}
function stopCam() {
  if (S.camStream) { S.camStream.getTracks().forEach(t => t.stop()); S.camStream = null; }
  S.camOn = false; document.body.classList.add('nocam');
  $('cam').classList.add('hidden');
}
async function startCam() {
  document.body.classList.add('nocam');
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    camFail('Browser ini tidak mengizinkan kamera. Buka lewat Chrome dengan alamat https.');
    return false;
  }
  try {
    try {
      S.camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e1) {
      if (e1 && e1.name === 'NotAllowedError') throw e1;
      S.camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); // kamera apa saja
    }
    const v = $('cam'); v.srcObject = S.camStream;
    v.classList.toggle('hidden', S.view !== 'ar');
    await v.play().catch(() => {});
    S.camOn = true; document.body.classList.remove('nocam');
    S.camStream.getVideoTracks()[0].addEventListener('ended', () => { S.camOn = false; $('cam').classList.add('hidden'); });
    return true;
  } catch (e) {
    stopCam();
    const n = e && e.name;
    camFail(n === 'NotAllowedError' ? 'Izin kamera ditolak. Ketuk ikon gembok di samping alamat situs → Izin → Kamera → Izinkan.'
      : n === 'NotReadableError' ? 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi kamera lain lalu coba lagi.'
      : n === 'NotFoundError' ? 'Kamera tidak ditemukan di perangkat ini.'
      : 'Kamera tidak bisa dibuka (' + (n || e) + ').');
    return false;
  }
}
function camFail(msg) { toast('📷 ' + msg + ' Game tetap jalan dengan latar gambar.', 7000); }

function maybeLevelIntro() {
  if (save.level >= LEVELS.length) { showFinal(); return; }
  const lv = level();
  if (save.intro[lv.id]) return;
  const say = `${lv.mentor} Ada tiga misi yang tersembunyi di area bermain. Misi baru terlihat kalau kamu sudah dekat, jadi berjalanlah pelan-pelan ke mana saja dan perhatikan sekitarmu.`;
  showPanel(`<div class="found"><span class="itm">${lv.icon}</span></div>
    <h2>Level ${lv.id}: ${lv.nameId}</h2>
    <p><b>Fokus:</b> ${lv.focus}</p>
    <div class="owlRow"><span class="mini">🦉</span><div><b>Uhu:</b> ${say}</div></div>
    <div class="box aman">🛡️ ${lv.safety}</div>
    <button class="listen" id="lsn">🔊 Dengarkan Uhu</button>
    <button class="btn utama" id="go">Ayo jelajah!</button>`);
  speak(say);
  $('lsn').onclick = () => speak(say, true);
  $('go').onclick = () => { save.intro[lv.id] = true; persist(); closePanel(); stopSpeak(); owlSay('Ayo jalan-jalan! Aku akan memberi tahu kalau ada sesuatu di dekatmu.', 6000); };
}

// Temukan misi
function openEncounter(m) {
  const c = challengeById(m.id);
  const say = `Kamu menemukan ${c.name}! Ada yang membutuhkan bantuan Penjaga Alam. Berdiri diam dulu, lalu bantu ya.`;
  speak(say);
  showPanel(`<div class="found" id="itmBox"><span class="itm tap" id="itm">${c.icon}</span></div>
    <h2>Kamu menemukan: ${c.name}!</h2>
    <div class="owlRow"><span class="mini">🦉</span><div><b>Uhu:</b> Ada yang membutuhkan bantuan Penjaga Alam di sini. Berdiri diam dulu, lalu bantu ya.</div></div>
    <div class="row">
      <button class="btn kedua" id="later">Nanti saja</button>
      <button class="btn utama" id="help">Bantu sekarang ➜</button>
    </div>`);
  $('help').onclick = () => showChallenge(c);
  $('itm').onclick = () => showChallenge(c);
  mountPreview(c.id, () => showChallenge(c));
  $('later').onclick = closePanel;
}

function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function showChallenge(c) {
  let tries = 0;
  const opts = shuffle(c.options);
  speak(c.situation);
  showPanel(`<h2>${c.icon} ${c.name}</h2>
    <p>${c.situation}</p>
    <button class="listen" id="lsn">🔊 Dengarkan</button>
    <div id="opts">${opts.map((o, i) => `<button class="opt" data-i="${i}">${o.t}</button>`).join('')}</div>
    <div id="fb"></div>`);
  $('lsn').onclick = () => speak(c.situation + ' Pilihannya: ' + opts.map((o, i) => (i + 1) + '. ' + o.t).join(' '), true);
  document.querySelectorAll('.opt').forEach(btn => btn.onclick = () => {
    const o = opts[+btn.dataset.i];
    if (o.ok) {
      btn.classList.add('benar');
      const pts = tries === 0 ? 100 : 50;
      const first = !save.done[c.id];
      if (first) { save.done[c.id] = { tries: tries + 1, t: Date.now() }; save.points += pts; persist(); updateHUD(); }
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      const D = DALIL[c.id];
      const intro = D ? (D.jenis === 'Hadis' ? 'Rasulullah saw. bersabda' : 'Allah swt. berfirman') : '';
      const sayOk = `MasyaAllah, tepat! ${c.lesson}` + (D ? ` ${intro}: ${D.arti} ${D.sumber.replace('QS.', 'Quran surat').replace('HR.', 'Hadis riwayat')}. ${D.jelas}` : '');
      speak(sayOk);
      showPanel(`<div class="found"><span class="itm">${c.doneIcon}</span></div>
        <h2>MasyaAllah, tepat! ${first ? '+' + pts + ' ⭐' : ''}</h2>
        <div class="box ok">✅ ${o.t}</div>
        <p>${c.lesson}</p>
        ${D ? `<div class="dalil"><div class="jenis">📖 Dalil · ${D.jenis}</div>
          <div class="arab" lang="ar">${D.arab}</div>
          <div class="arti">“${D.arti}”</div>
          <div class="sumber">(${D.sumber})</div>
          <div class="owlRow"><span class="mini">🦉</span><div><b>Penjelasan Uhu:</b> ${D.jelas}</div></div></div>` : ''}
        <button class="listen" id="lsn2">🔊 Dengarkan penjelasan</button>
        <div class="box aman">🛡️ <b>Tetap aman:</b> ${c.safety}</div>
        <div class="box diskusi">💬 <b>Diskusikan:</b> ${c.discuss}</div>
        <button class="btn utama" id="next">Lanjut menjelajah</button>`);
      $('lsn2').onclick = () => speak(sayOk, true);
      $('next').onclick = () => { stopSpeak(); afterChallenge(); };
    } else {
      tries++;
      btn.classList.add('salah'); btn.disabled = true;
      $('fb').innerHTML = `<div class="box fb">🦉 <b>Uhu:</b> ${o.fb} <br><b>Coba pilih lagi.</b></div>`;
      speak(o.fb + ' Coba pilih lagi.');
    }
  });
}

function afterChallenge() {
  const lv = level();
  if (lv.challenges.every(c => save.done[c.id])) {
    showPanel(`<div class="found"><span class="itm">${lv.badge.icon}</span></div>
      <h2>Lencana baru: ${lv.badge.name}!</h2>
      <p>Kamu menyelesaikan Level ${lv.id}: <b>${lv.nameId}</b>.</p>
      <div class="box ok">🌱 <b>Aksi nyata minggu ini:</b> ${lv.action}</div>
      ${(speak(`Hebat! Kamu mendapat lencana ${lv.badge.name}. Aksi nyata minggu ini: ${lv.action}`), '')}
      <button class="btn utama" id="nextLv">${save.level + 1 < LEVELS.length ? 'Level berikutnya ➜' : 'Lihat hasil akhir'}</button>`);
    $('nextLv').onclick = () => {
      save.level++; persist();
      closePanel();
      ensureSpawns(); updateHUD(); maybeLevelIntro();
    };
  } else {
    closePanel();
    toast('Bagus! Cari misi ❗ berikutnya di peta.');
  }
}

function showFinal() {
  showPanel(`<div class="found"><span class="itm">🏆</span></div>
    <h2>Kamu Penjaga Alam sejati!</h2>
    <p>Semua 5 level dan 15 misi selesai. Total ⭐ ${save.points} dan ♻️ ${save.items} sampah dipungut.</p>
    <p>Ingat: akhlak mulia kepada hewan, tumbuhan, air, sesama, dan bumi adalah amal yang terus berlanjut.</p>
    <button class="btn kedua" id="again">Main lagi dari awal</button>`);
  $('again').onclick = () => { resetProgress(); closePanel(); maybeLevelIntro(); };
}

function showBadges() {
  showPanel(`<h2>🎒 Lencanaku</h2>
    <div class="badges">${LEVELS.map(l => {
      const n = l.challenges.filter(c => save.done[c.id]).length;
      return `<div class="badge ${n === 3 ? '' : 'lock'}"><div class="i">${l.badge.icon}</div><b>${l.badge.name}</b><div>${n}/3 misi</div></div>`;
    }).join('')}</div>
    <p>⭐ ${save.points} poin · ♻️ ${save.items} sampah dipungut</p>
    <button class="btn utama" id="ok">Tutup</button>`);
  $('ok').onclick = closePanel;
}
function showMenu() {
  showPanel(`<h2>⚙️ Menu</h2>
    <div class="box aman">🛡️ Main bersama orang dewasa, berhenti sebelum melihat layar, tetap di dalam lingkaran kuning, jauhi jalan raya, kolam, dan tangga.</div>
    <p style="font-size:13px">📖 Kutipan ayat dan hadis sebaiknya diperiksa guru PAI sebelum dipakai di kelas.</p>
    <details style="font-size:12px;margin:6px 0"><summary>🎨 Kredit model 3D</summary>
      <p>Bu Siti: dibuat dengan Meshy AI.<br>Tong sampah (GurJas Studios), drum (Jorge Camacho), kantong sampah (Benny Weimer), jeriken & kaleng (Rahul Chaudhary): Poly Haven, lisensi CC0.<br>Dari Sketchfab, lisensi CC BY 4.0 (creativecommons.org/licenses/by/4.0), sudah dirampingkan dan diubah ukurannya: Uhu = "Great Horned Owl" oleh Innovation Studio; Pak Yohanes = "Casual Man -RIGGED-" oleh NABEEL619; kucing = "An Animated Cat" oleh Evil_Katz; burung = "Sparrow" oleh Chenchanchong; ayam = "Realistic Brown Chicken Hen" oleh 3Dima (Hdjusj); ikan = "Koi Fish" oleh SDPM Esare.<br>Model lain dibuat dengan kode.</p></details>
    <button class="btn utama" id="m1">Lanjut main</button>
    <button class="btn kedua" id="m2">Acak ulang posisi misi di sekitarku</button>
    <button class="btn kedua" id="m3">Ke layar awal</button>
    <button class="btn kedua" id="m4">Hapus semua progres</button>`);
  $('m1').onclick = closePanel;
  $('m2').onclick = () => {
    if (S.mode === 'gps' && S.hasFix && save.base) { // pindahkan Pos ke posisi sekarang
      const b = save.base, p = S.P;
      save.base = { lat: b.lat + p.y / 110540, lon: b.lon + p.x / (111320 * Math.cos(b.lat * Math.PI / 180)), t: Date.now() };
      S.P = { x: 0, y: 0 }; S.lastRaw = null;
    }
    S.revealed = {};
    delete save.spawns[save.level]; persist(); ensureSpawns(); closePanel(); toast('Misi baru muncul di sekitarmu!');
  };
  $('m3').onclick = () => { closePanel(); toStart(); };
  $('m4').onclick = () => {
    if (confirm('Hapus semua progres, poin, dan lencana?')) { resetProgress(); closePanel(); maybeLevelIntro(); }
  };
}
function resetProgress() {
  const r = save.radius, b = save.base;
  save = defaults(); save.radius = r; save.base = b; persist();
  ensureSpawns(); updateHUD();
}
function toStart() {
  stopGPS(); stopCam(); S.mode = null; S.target = null; S.maju = false;
  $('hud').classList.add('hidden'); $('outArea').classList.add('hidden'); $('tooFast').classList.add('hidden');
  $('start').classList.remove('hidden');
}
$('btnBadges').onclick = showBadges;
$('btnMenu').onclick = showMenu;

// ---------- Peta ----------
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (W3) W3.setSize(W, H);
}
addEventListener('resize', resize);
resize();

function view() {
  const top = 120, bottom = 80;
  const cx = W / 2, cy = top + (H - top - bottom) / 2;
  const ppm = (Math.min(W, H - top - bottom) / 2 - 14) / (R() * 1.08);
  return { cx, cy, ppm };
}
const toScreen = (v, p) => ({ sx: v.cx + p.x * v.ppm, sy: v.cy - p.y * v.ppm });

// Dekorasi tetap (acak sekali per sesi)
const deco = [];
for (let i = 0; i < 140; i++) deco.push({ u: Math.random() * 2 - 1, v: Math.random() * 2 - 1, k: Math.random() });

function emoji(ch, x, y, size) {
  ctx.fillStyle = '#000'; // warna solid agar emoji tidak pudar
  ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(ch, x, y);
}

function draw(t) {
  const v = view();
  // Latar rumput
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#8fd08f'); g.addColorStop(1, '#6db86f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const span = Math.max(W, H) / v.ppm;
  for (const d of deco) {
    const p = { x: d.u * span * 0.6, y: d.v * span * 0.6 };
    const { sx, sy } = toScreen(v, p);
    const inside = Math.hypot(p.x, p.y) < R();
    if (d.k < 0.55) { ctx.fillStyle = 'rgba(40,110,50,.25)'; ctx.beginPath(); ctx.ellipse(sx, sy, 6, 3, 0, 0, 7); ctx.fill(); }
    else if (!inside && d.k > 0.8) emoji(d.k > 0.93 ? '🌲' : '🌳', sx, sy, 30);
    else if (inside && d.k > 0.9) emoji('🌼', sx, sy, 14);
  }
  // Area bermain
  const c0 = toScreen(v, { x: 0, y: 0 });
  ctx.fillStyle = 'rgba(255,255,220,.25)';
  ctx.beginPath(); ctx.arc(c0.sx, c0.sy, R() * v.ppm, 0, 7); ctx.fill();
  ctx.setLineDash([14, 10]); ctx.lineWidth = 5; ctx.strokeStyle = '#ffd54a';
  ctx.beginPath(); ctx.arc(c0.sx, c0.sy, R() * v.ppm, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  emoji('⛺', c0.sx, c0.sy, 30);
  ctx.fillStyle = '#1f4d2c'; ctx.font = 'bold 12px system-ui'; ctx.fillText('Pos', c0.sx, c0.sy + 24);

  const sp = spawn();
  if (sp && S.hasFix) {
    // Sampah
    for (const it of sp.items) {
      if (it.taken || !isRevealed(it)) continue;
      const { sx, sy } = toScreen(v, it);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(sx, sy + 12, 10, 4, 0, 0, 7); ctx.fill();
      emoji(ITEMS[it.k].icon, sx, sy + Math.sin(t / 400 + it.x) * 2, 22);
    }
    // Misi
    for (const m of sp.missions) {
      const c = challengeById(m.id);
      const { sx, sy } = toScreen(v, m);
      if (save.done[m.id]) {
        emoji(c.doneIcon, sx, sy, 26); emoji('✅', sx + 14, sy - 14, 14);
        continue;
      }
      if (!isRevealed(m)) continue;
      const near = Math.hypot(m.x - S.P.x, m.y - S.P.y) <= reach();
      const pr = 26 + (Math.sin(t / 300) + 1) * 6;
      ctx.strokeStyle = near ? 'rgba(255,215,0,.9)' : 'rgba(255,255,255,.7)'; ctx.lineWidth = near ? 5 : 3;
      ctx.beginPath(); ctx.arc(sx, sy, pr, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(sx, sy + 24, 16, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = near ? '#fff6c8' : '#ffffff';
      ctx.beginPath(); ctx.arc(sx, sy, 22, 0, 7); ctx.fill();
      emoji(c.icon, sx, sy + 1, 26);
      ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(sx + 17, sy - 17, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.fillText('!', sx + 17, sy - 16);
      if (near) { ctx.fillStyle = '#1f4d2c'; ctx.font = 'bold 13px system-ui'; ctx.fillText('Ketuk aku!', sx, sy + 40); }
    }
  }

  // Pemain
  if (S.hasFix) {
    const { sx, sy } = toScreen(v, S.P);
    if (S.mode === 'gps' && S.acc) {
      ctx.fillStyle = 'rgba(66,133,244,.15)'; ctx.beginPath(); ctx.arc(sx, sy, Math.min(S.acc, R() * 2) * v.ppm, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, reach() * v.ppm, 0, 7); ctx.stroke();
    drawGuardian(sx, sy, t);
  } else {
    ctx.fillStyle = '#1f4d2c'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Menunggu sinyal GPS…', W / 2, H / 2 + 60);
  }
}

function drawGuardian(x, y, t) {
  const bob = S.walking ? Math.abs(Math.sin(S.walkPhase)) * 3 : Math.sin(t / 500) * 1;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y + 16, 14, 5, 0, 0, 7); ctx.fill();
  // arah hadap
  ctx.save(); ctx.translate(x, y + 16); ctx.rotate(S.heading);
  ctx.fillStyle = 'rgba(31,107,58,.6)'; ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(-8, -18); ctx.lineTo(8, -18); ctx.fill();
  ctx.restore();
  y -= bob;
  ctx.fillStyle = '#2f9e52'; ctx.beginPath(); ctx.roundRect(x - 11, y - 6, 22, 22, 8); ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(x - 11, y + 6, 22, 3);
  ctx.fillStyle = '#f1c9a0'; ctx.beginPath(); ctx.arc(x, y - 14, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - 4, y - 14, 1.8, 0, 7); ctx.arc(x + 4, y - 14, 1.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#1f6b3a'; ctx.beginPath(); ctx.moveTo(x - 13, y - 19); ctx.lineTo(x + 13, y - 19); ctx.lineTo(x, y - 36); ctx.fill();
  ctx.fillStyle = '#8be08b'; ctx.beginPath(); ctx.ellipse(x + 5, y - 33, 6, 2.5, -0.5, 0, 7); ctx.fill();
}

// ---------- Ketuk peta ----------
canvas.addEventListener('pointerdown', (e) => {
  if (S.modal || !S.mode || !S.hasFix) return;
  if (S.view === 'ar') { arTap(e); return; }
  const v = view();
  const p = { x: (e.clientX - v.cx) / v.ppm, y: -(e.clientY - v.cy) / v.ppm };
  const sp = spawn();
  if (sp) {
    for (const m of sp.missions) {
      const s = toScreen(v, m);
      if (Math.hypot(s.sx - e.clientX, s.sy - e.clientY) < 34 && (save.done[m.id] || isRevealed(m))) {
        if (save.done[m.id]) { toast('Misi ini sudah selesai ✅'); return; }
        const d = Math.hypot(m.x - S.P.x, m.y - S.P.y);
        if (d <= reach()) { if (S.tooFast) { toast('Berhenti dulu, baru buka misi.'); return; } openEncounter(m); return; }
        toast(`Masih ${Math.round(d)} m lagi. ${S.mode === 'gps' ? 'Berjalanlah pelan ke sana.' : 'Guardian berjalan ke sana…'}`);
        if (S.mode === 'demo') S.target = { x: m.x, y: m.y };
        return;
      }
    }
  }
  if (S.mode === 'demo') S.target = p;
});

// ---------- Loop ----------
let lastT = 0;
function loop(t) {
  const dt = lastT ? Math.min((t - lastT) / 1000, 0.1) : 0;
  lastT = t;
  if (S.mode) update(dt, t);
  if (S.mode && S.view === 'ar') { drawAR(t); drawRadar(t); } else draw(t);
  if (owlStage && S.mode) owlStage.render(t);
  if (prevStage && S.prevOn) prevStage.render(t);
  if (W3 && S.camOn && t - (S.lastLum || 0) > 1000) { S.lastLum = t; sampleLight(); }
  requestAnimationFrame(loop);
}
function update(dt, t) {
  S.walking = false;
  // Jalan otomatis di Mode Kelas
  if (S.mode === 'demo' && S.target && !S.modal) {
    const dx = S.target.x - S.P.x, dy = S.target.y - S.P.y, d = Math.hypot(dx, dy);
    const stopAt = 0.3;
    if (d > stopAt) {
      const step = Math.min(d, 1.4 * Math.max(1, R() / 15) * dt);
      S.P.x += dx / d * step; S.P.y += dy / d * step;
      S.heading = Math.atan2(dx, dy); S.walking = true; S.walkPhase += dt * 10;
    } else S.target = null;
  }
  if (S.mode === 'demo' && S.maju && !S.modal) {
    const step = 1.3 * Math.max(1, R() / 20) * dt;
    S.P.x += Math.sin(S.yaw) * step; S.P.y += Math.cos(S.yaw) * step;
    S.heading = S.yaw; S.walking = true; S.walkPhase += dt * 10; S.target = null;
  }
  if (S.mode === 'gps' && S.speed > 0.4) { S.walking = true; S.walkPhase += dt * 8; }
  if (!S.hasFix) return;

  // Keluar area?
  const dist = Math.hypot(S.P.x, S.P.y);
  const out = dist > R() + (S.mode === 'gps' ? Math.min(S.acc || 0, 10) : 0);
  if (out !== S.out) {
    S.out = out;
    $('outArea').classList.toggle('hidden', !out);
    if (out && navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  if (out) $('outDist').textContent = `Kamu ${Math.round(dist - R())} m di luar area.`;
  $('tooFast').classList.toggle('hidden', !S.tooFast || out);

  // Pengingat keamanan saat berjalan
  if (S.walking && S.mode === 'gps' && t - S.lastSafety > 45000) {
    S.lastSafety = t;
    $('safetyBanner').classList.remove('hidden');
    setTimeout(() => $('safetyBanner').classList.add('hidden'), 5000);
  }

  if (!out) updateReveal(t);

  // Pungut sampah otomatis
  const sp = spawn();
  if (sp && !out && !S.modal) {
    for (const it of sp.items) {
      if (it.taken) continue;
      if (Math.hypot(it.x - S.P.x, it.y - S.P.y) <= reach() * 0.8) {
        collectItem(it);
      }
    }
  }
}

// ---------- Arah HP (kompas) ----------
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function requestOrientation() {
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === 'function') DOE.requestPermission().catch(() => {}); // iPhone
  if (S._oriOn) return;
  S._oriOn = true;
  if ('ondeviceorientationabsolute' in window) addEventListener('deviceorientationabsolute', (e) => onOri(e, true));
  addEventListener('deviceorientation', (e) => { if (!S.absCompass) onOri(e, !!e.absolute); });
}
function onOri(e, abs) {
  if (e.alpha == null || e.beta == null || e.gamma == null) return;
  const r = Math.PI / 180, a = e.alpha * r, b = e.beta * r, g = e.gamma * r;
  const cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
  // arah kamera belakang (sumbu -Z perangkat) dalam koordinat bumi (x timur, y utara, z atas)
  const dx = -(cA * sG + cG * sA * sB), dy = -(sA * sG - cA * cG * sB), dz = -cB * cG;
  let yaw = Math.atan2(dx, dy);
  if (typeof e.webkitCompassHeading === 'number' && !abs) { yaw = e.webkitCompassHeading * r; abs = true; }
  const pitch = Math.asin(Math.max(-1, Math.min(1, dz)));
  if (abs) S.absCompass = true;
  if (!S.hasCompass) { S.yaw = yaw; S.pitch = pitch; S.hasCompass = true; }
  S.yaw = wrap(S.yaw + wrap(yaw - S.yaw) * 0.25);
  S.pitch += (pitch - S.pitch) * 0.25;
}

// ---------- Tampilan kamera (AR) ----------
const HFOV = 55 * Math.PI / 180;
function setView(v) {
  S.view = v;
  $('cam').classList.toggle('hidden', !(v === 'ar' && S.camOn));
  $('gl3d').classList.toggle('hidden', v !== 'ar');
  $('radar').classList.toggle('hidden', v !== 'ar');
  $('compassInfo').classList.toggle('hidden', v !== 'ar');
  $('btnMaju').classList.toggle('hidden', !(v === 'ar' && S.mode === 'demo'));
  $('btnView').textContent = v === 'ar' ? '🗺️ Peta' : '📷 Kamera';
  if (S.mode === 'demo') $('gpsInfo').textContent = v === 'ar' ? '🏫 Mode Kelas: putar badan, tahan tombol Maju' : '🏫 Mode Kelas: ketuk peta untuk berjalan';
}
$('btnView').onclick = () => setView(S.view === 'ar' ? 'map' : 'ar');
$('radar').addEventListener('pointerdown', () => setView('map'));
const maju = $('btnMaju');
const majuOn = (e) => { e.preventDefault(); S.maju = true; maju.classList.add('on'); };
const majuOff = () => { S.maju = false; maju.classList.remove('on'); };
maju.addEventListener('pointerdown', majuOn);
maju.addEventListener('pointerup', majuOff); maju.addEventListener('pointercancel', majuOff); maju.addEventListener('pointerleave', majuOff);
maju.addEventListener('contextmenu', (e) => e.preventDefault());

// Geser layar untuk menoleh (bila HP tidak punya kompas, misalnya di laptop)
let drag = null;
function arTap(e) { drag = { x: e.clientX, y: e.clientY, yaw: S.yaw, moved: false }; }
canvas.addEventListener('pointermove', (e) => {
  if (!drag || S.view !== 'ar') return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 8) drag.moved = true;
  if (drag.moved && !S.hasCompass) S.yaw = wrap(drag.yaw - dx / W * HFOV * 1.5);
});
canvas.addEventListener('pointerup', (e) => {
  if (!drag || S.view !== 'ar') { drag = null; return; }
  const d = drag; drag = null;
  if (d.moved) return;
  const hit = S.objs.slice().reverse().find(o => Math.hypot(o.x - e.clientX, o.y - e.clientY) < o.r);
  if (!hit) return;
  const dist = Math.hypot(hit.ref.x - S.P.x, hit.ref.y - S.P.y);
  if (hit.type === 'item') {
    if (dist <= reach() * 1.6) collectItem(hit.ref);
    else toast(`${ITEMS[hit.ref.k].name} masih ${Math.round(dist)} m lagi.`);
    return;
  }
  if (dist > reach()) { toast(`Masih ${Math.round(dist)} m lagi. Berjalanlah pelan ke sana.`); return; }
  if (S.out) return;
  if (S.mode === 'gps' && S.speed > 1.2) { toast('Berhenti dulu, baru buka misi.'); return; }
  openEncounter(hit.ref);
});

function collectItem(it) {
  if (it.taken) return;
  it.taken = true; save.items++; save.points += 10; persist(); updateHUD();
  const hit = S.objs.find(o => o.ref === it), sx = hit ? hit.x : W / 2, sy = hit ? hit.y : H / 2, t0 = performance.now();
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; S.sparks.push({ x: sx, y: sy, vx: Math.cos(a), vy: Math.sin(a), t0, ch: k % 2 ? '✨' : '⭐' }); }
  if (navigator.vibrate) navigator.vibrate(40);
  toast(`♻️ ${ITEMS[it.k].name} dipungut! +10 ⭐`);
}

function drawAR(t) {
  if (W3) { drawAR3D(t); return; }
  ctx.clearRect(0, 0, W, H);
  const vfov = 2 * Math.atan(Math.tan(HFOV / 2) * H / W);
  const projY = (elev) => H / 2 - Math.tan(Math.max(-1.4, Math.min(1.4, elev - S.pitch))) / Math.tan(vfov / 2) * H / 2;
  if (!S.camOn) { // latar cadangan bila kamera tidak ada
    const hy = projY(0);
    const g1 = ctx.createLinearGradient(0, 0, 0, Math.max(1, hy)); g1.addColorStop(0, '#7ec8f0'); g1.addColorStop(1, '#d7f0ff');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, W, Math.max(0, hy));
    const g2 = ctx.createLinearGradient(0, hy, 0, H); g2.addColorStop(0, '#a5d99a'); g2.addColorStop(1, '#5fae62');
    ctx.fillStyle = g2; ctx.fillRect(0, Math.max(0, hy), W, H);
  }
  S.objs = [];
  const sp = spawn();
  if (!sp || !S.hasFix) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(S.hasFix ? '' : 'Menunggu sinyal GPS…', W / 2, H / 2);
    return;
  }
  const list = [];
  for (const m of sp.missions) if (!save.done[m.id] && isRevealed(m)) list.push({ type: 'mission', ref: m });
  for (const it of sp.items) if (!it.taken && isRevealed(it)) list.push({ type: 'item', ref: it });
  for (const o of list) {
    o.d = Math.hypot(o.ref.x - S.P.x, o.ref.y - S.P.y);
    o.rel = wrap(Math.atan2(o.ref.x - S.P.x, o.ref.y - S.P.y) - S.yaw);
  }
  list.sort((a, b) => b.d - a.d);
  const tanH = Math.tan(HFOV / 2);
  for (const o of list) {
    const isM = o.type === 'mission';
    if (Math.abs(o.rel) > HFOV / 2 + 0.15) continue;
    const key = objKey(o.ref);
    const age = (t - (S.revealed[key] || t)) / 1000;
    const pop = easeOutBack(Math.min(1, age / 0.6));
    const x = W / 2 + Math.tan(o.rel) / tanH * W / 2;
    const dd = Math.max(o.d, 1.5);
    const float = Math.sin(t / 450 + o.ref.x) * 0.05;
    const y = projY(Math.atan2(isM ? -0.3 : -0.9, dd) + float);
    const base = Math.max(isM ? 56 : 34, Math.min(isM ? 130 : 80, (isM ? 240 : 140) / (1 + dd * 0.22)));
    const size = base * pop;
    if (size < 2) continue;
    const near = o.d <= (isM ? reach() : reach() * 1.6);
    // cahaya
    const glowR = size * (0.9 + Math.sin(t / 250) * 0.08);
    const gl = ctx.createRadialGradient(x, y, size * 0.1, x, y, glowR);
    gl.addColorStop(0, isM ? 'rgba(255,240,150,.75)' : 'rgba(170,240,255,.6)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, glowR, 0, 7); ctx.fill();
    // bayangan
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y + base * 0.75, size * 0.32 * (1 - float * 3), size * 0.09, 0, 0, 7); ctx.fill();
    if (isM) {
      const pr = size * 0.62 + (Math.sin(t / 300) + 1) * 5;
      ctx.strokeStyle = near ? 'rgba(255,215,0,.95)' : 'rgba(255,255,255,.85)'; ctx.lineWidth = near ? 6 : 3;
      ctx.beginPath(); ctx.arc(x, y, pr, 0, 7); ctx.stroke();
      // bintang berputar
      for (let k = 0; k < 4; k++) {
        const a = t / 700 + k * Math.PI / 2;
        emoji('✨', x + Math.cos(a) * size * 0.75, y + Math.sin(a) * size * 0.35, Math.max(10, size * 0.16));
      }
    }
    ctx.save(); ctx.translate(x, y);
    if (isM) ctx.rotate(Math.sin(t / 380 + o.ref.y) * 0.12);
    else ctx.scale(Math.cos(t / 400 + o.ref.x * 3) * 0.35 + 0.65 * Math.sign(Math.cos(t / 400 + o.ref.x * 3) || 1), 1);
    emoji(isM ? challengeById(o.ref.id).icon : ITEMS[o.ref.k].icon, 0, 0, size);
    ctx.restore();
    if (isM) {
      const bx = x + size * 0.42, by = y - size * 0.42 + Math.sin(t / 200) * 3;
      ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(bx, by, Math.max(10, size * 0.13), 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(13, size * 0.16)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', bx, by + 1);
    }
    const label = near ? (isM ? 'Ketuk aku!' : 'Ketuk untuk pungut') : (isM ? `${challengeById(o.ref.id).name} · ${Math.round(o.d)} m` : `${Math.round(o.d)} m`);
    ctx.font = `bold ${isM ? 14 : 12}px system-ui`;
    const tw = ctx.measureText(label).width + 16;
    ctx.globalAlpha = pop > 0.9 ? 1 : 0;
    ctx.fillStyle = near ? 'rgba(255,215,0,.95)' : 'rgba(0,0,0,.55)';
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y + base * 0.82, tw, 22, 11); ctx.fill();
    ctx.fillStyle = near ? '#3a2a00' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y + base * 0.82 + 11);
    ctx.globalAlpha = 1;
    S.objs.push({ x, y, r: Math.max(36, base * 0.65), type: o.type, ref: o.ref });
  }
  // percikan saat sampah dipungut
  S.sparks = S.sparks.filter(p => t - p.t0 < 900);
  for (const p of S.sparks) {
    const k = (t - p.t0) / 900;
    ctx.globalAlpha = 1 - k;
    emoji(p.ch, p.x + p.vx * k * 80, p.y + p.vy * k * 80 - k * 40, 22);
  }
  ctx.globalAlpha = 1;
  const info = !S.hasCompass ? 'Geser layar untuk menoleh' : (S.absCompass ? '🧭 Kompas aktif' : '🧭 Kompas aktif (tanpa utara)');
  $('compassInfo').textContent = S.camOn ? info : `📷 Kamera mati · ${info}`;
}
const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const objKey = (r) => r.id || `i${r.x.toFixed(2)},${r.y.toFixed(2)}`;
function isRevealed(r) { return !!S.revealed[objKey(r)]; }

// Lacak benda yang sudah dekat (muncul) + petunjuk Uhu tanpa arah
function updateReveal(t) {
  const sp = spawn(); if (!sp || S.out) return;
  const rr = revealR();
  let nearestHidden = Infinity;
  for (const o of [...sp.missions.filter(m => !save.done[m.id]), ...sp.items.filter(i => !i.taken)]) {
    const key = objKey(o), d = Math.hypot(o.x - S.P.x, o.y - S.P.y);
    if (!S.revealed[key] && d <= rr) {
      S.revealed[key] = t;
      if (o.id) {
        const c = challengeById(o.id);
        owlSay(`Uhu! Lihat, ada ${c.name} di dekatmu! Arahkan kamera ke sekeliling untuk menemukannya.`, 7000);
        if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
      }
    } else if (S.revealed[key] && d > rr + 4) delete S.revealed[key];
    if (o.id && !S.revealed[key]) nearestHidden = Math.min(nearestHidden, d);
  }
  if (nearestHidden < rr * 2.2 && t - S.lastHint > 25000 && !S.modal) {
    S.lastHint = t; S.lastTip = t;
    owlSay('Uhu… aku merasakan ada yang butuh bantuan tidak jauh dari sini. Terus berjalan pelan dan perhatikan sekitarmu!', 7000);
  } else if (t - S.lastTip > 70000 && !S.modal) {
    S.lastTip = t;
    owlSay(OWL_TIPS[Math.floor(Math.random() * OWL_TIPS.length)], 6000);
  }
}
const OWL_TIPS = [
  'Berjalanlah ke arah mana saja yang kamu mau. Misi tersembunyi di sekitar sini.',
  'Ingat, berhenti dulu sebelum melihat layar ya!',
  'Sampah plastik juga tersembunyi. Pungut kalau kamu menemukannya!',
  'Tetap di dalam area bermain dan dekat dengan orang dewasa.',
  'Bismillah. Setiap kebaikan kecil untuk alam bernilai pahala.',
];

// ---------- Uhu & suara ----------
let owlT = 0;
function owlSay(text, ms = 6000, voice = true) {
  $('owlText').textContent = text;
  $('owlBubble').classList.remove('hidden');
  $('owl').classList.remove('talk'); void $('owl').offsetWidth; $('owl').classList.add('talk');
  clearTimeout(owlT); owlT = setTimeout(() => $('owlBubble').classList.add('hidden'), ms);
  S.owlLast = text;
  if (owlStage && owlStage.model) owlStage.model.userData.talk = performance.now() / 1000 + Math.min(6, 1 + text.length / 18);
  if (voice && !S.modal) speak(text);
}
$('owl3d').addEventListener('click', () => owlSay(S.owlLast || 'Halo, aku Uhu! Ayo jelajahi sekitarmu dan temukan misi kebaikan.', 6000));
$('owlSvg').addEventListener('click', () => owlSay(S.owlLast || 'Halo, aku Uhu! Ayo jelajahi sekitarmu dan temukan misi kebaikan.', 6000));
let voiceId = null;
function pickVoice() {
  const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  voiceId = vs.find(v => /^id/i.test(v.lang)) || vs.find(v => /indones/i.test(v.name)) || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text, force = false) {
  if (!window.speechSynthesis || (!save.voice && !force)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/saw\./g, 'shallallahu alaihi wasallam').replace(/swt\./g, 'subhanahu wa taala').replace(/[“”]/g, ''));
  u.lang = 'id-ID'; if (voiceId) u.voice = voiceId; u.rate = 0.95; u.pitch = 1.1;
  speechSynthesis.speak(u);
}
function stopSpeak() { if (window.speechSynthesis) speechSynthesis.cancel(); }
function updateVoiceBtn() { $('btnVoice').textContent = save.voice ? '🔊' : '🔇'; $('btnVoice').title = save.voice ? 'Suara nyala' : 'Suara mati'; }
$('btnVoice').onclick = () => {
  save.voice = !save.voice; persist(); updateVoiceBtn();
  if (!save.voice) stopSpeak(); else speak('Suara dinyalakan.');
  toast(save.voice ? '🔊 Suara penjelasan dinyalakan' : '🔇 Suara penjelasan dimatikan');
};
updateVoiceBtn();


// ---------- Tampilan 3D ----------
function drawAR3D(t) {
  ctx.clearRect(0, 0, W, H);
  const sp = spawn();
  const list = [];
  if (sp && S.hasFix) {
    for (const m of sp.missions) if (!save.done[m.id] && isRevealed(m))
      list.push({ key: objKey(m), kind: 'mission', ref: m, near: Math.hypot(m.x - S.P.x, m.y - S.P.y) <= reach() });
    for (const it of sp.items) if (!it.taken && isRevealed(it))
      list.push({ key: objKey(it), kind: 'item', ref: it, near: Math.hypot(it.x - S.P.x, it.y - S.P.y) <= reach() * 1.6 });
  }
  if (!S.modal || !S.w3drawn) { S.w3 = W3.render(t, S.P, S.yaw, S.pitch, HFOV, list); S.w3drawn = true; }
  S.objs = [];
  if (!S.hasFix) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Menunggu sinyal GPS…', W / 2, H / 2);
  }
  for (const o of (S.w3 || []).slice().sort((a, b) => a.y - b.y)) {
    if (!o.vis) continue;
    const isM = o.kind === 'mission';
    const d = Math.hypot(o.ref.x - S.P.x, o.ref.y - S.P.y);
    const near = d <= (isM ? reach() : reach() * 1.6);
    if (o.pop > 0.9) {
      const label = near ? (isM ? 'Ketuk aku!' : 'Ketuk untuk pungut') : (isM ? `${challengeById(o.ref.id).name} · ${Math.round(d)} m` : `${Math.round(d)} m`);
      ctx.font = `bold ${isM ? 14 : 12}px system-ui`;
      const tw = ctx.measureText(label).width + 16, ly = Math.min(H - 150, o.base + 8);
      ctx.fillStyle = near ? 'rgba(255,215,0,.95)' : 'rgba(0,0,0,.55)';
      ctx.beginPath(); ctx.roundRect(o.x - tw / 2, ly, tw, 22, 11); ctx.fill();
      ctx.fillStyle = near ? '#3a2a00' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, o.x, ly + 11);
    }
    S.objs.push({ x: o.x, y: o.y, r: o.r, type: o.kind, ref: o.ref });
  }
  S.sparks = S.sparks.filter(p => t - p.t0 < 900);
  for (const p of S.sparks) {
    const k = (t - p.t0) / 900;
    ctx.globalAlpha = 1 - k;
    emoji(p.ch, p.x + p.vx * k * 80, p.y + p.vy * k * 80 - k * 40, 22);
  }
  ctx.globalAlpha = 1;
  const info = !S.hasCompass ? 'Geser layar untuk menoleh' : (S.absCompass ? '🧭 Kompas aktif' : '🧭 Kompas aktif (tanpa utara)');
  $('compassInfo').textContent = S.camOn ? info : `📷 Kamera mati · ${info}`;
}

// Perkiraan terang lingkungan dari gambar kamera (untuk pencahayaan objek 3D)
const lumCv = document.createElement('canvas'); lumCv.width = 16; lumCv.height = 12;
const lumCtx = lumCv.getContext('2d', { willReadFrequently: true });
function sampleLight() {
  try {
    const v = $('cam'); if (!v.videoWidth) return;
    lumCtx.drawImage(v, 0, 0, 16, 12);
    const d = lumCtx.getImageData(0, 0, 16, 12).data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    W3.setBrightness(sum / (d.length / 4) / 128);
  } catch (e) {}
}

// Pratinjau 3D di panel "Kamu menemukan"
function mountPreview(id, onTap) {
  if (!mod3d) return;
  try {
    if (!prevCanvas) {
      prevCanvas = document.createElement('canvas'); prevCanvas.className = 'prev3d'; prevCanvas.width = 220; prevCanvas.height = 200;
      prevStage = mod3d.createStage(prevCanvas, 220, 200, { fov: 30, cam: [0, 0.9, 2.5], look: [0, 0.45, 0] });
    }
    const pm = mod3d.buildMission(id);
    if (mod3d.GLB_MODELS && mod3d.GLB_MODELS[id]) pm.scale.setScalar(0.96 / mod3d.GLB_MODELS[id].h); // samakan tinggi model GLB
    prevStage.set(pm, { spinning: true });
    const box = $('itmBox'); box.innerHTML = ''; box.appendChild(prevCanvas);
    prevCanvas.onclick = onTap;
    S.prevOn = true;
  } catch (e) { console.warn(e); }
}

// Radar mini (atas = arah HP)
const rctx = $('radar').getContext('2d');
function drawRadar(t) {
  const c = $('radar'), dpr = Math.min(window.devicePixelRatio || 1, 2), sz = 140;
  if (c.width !== sz * dpr) { c.width = c.height = sz * dpr; }
  rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  rctx.clearRect(0, 0, sz, sz);
  const cx = sz / 2, cy = sz / 2, rad = sz / 2 - 2;
  rctx.save();
  rctx.beginPath(); rctx.arc(cx, cy, rad, 0, 7); rctx.clip();
  rctx.fillStyle = 'rgba(30,70,40,.78)'; rctx.fillRect(0, 0, sz, sz);
  const sc = (rad - 6) / (R() * 1.3);
  const toR = (p) => {
    const dx = p.x - S.P.x, dy = p.y - S.P.y;
    const c0 = Math.cos(S.yaw), s0 = Math.sin(S.yaw);
    return { x: cx + (dx * c0 - dy * s0) * sc, y: cy - (dx * s0 + dy * c0) * sc };
  };
  // area bermain
  const a = toR({ x: 0, y: 0 });
  rctx.fillStyle = 'rgba(255,255,200,.12)'; rctx.beginPath(); rctx.arc(a.x, a.y, R() * sc, 0, 7); rctx.fill();
  rctx.setLineDash([5, 4]); rctx.strokeStyle = '#ffd54a'; rctx.lineWidth = 2;
  rctx.beginPath(); rctx.arc(a.x, a.y, R() * sc, 0, 7); rctx.stroke(); rctx.setLineDash([]);
  // sudut pandang kamera
  rctx.fillStyle = 'rgba(255,255,255,.15)'; rctx.beginPath(); rctx.moveTo(cx, cy);
  rctx.arc(cx, cy, rad, -Math.PI / 2 - HFOV / 2, -Math.PI / 2 + HFOV / 2); rctx.fill();
  const sp = spawn();
  if (sp && S.hasFix) {
    for (const it of sp.items) if (!it.taken && isRevealed(it)) { const q = toR(it); rctx.fillStyle = '#9fe6ff'; rctx.beginPath(); rctx.arc(q.x, q.y, 3, 0, 7); rctx.fill(); }
    for (const m of sp.missions) {
      if (!save.done[m.id] && !isRevealed(m)) continue;
      const q = toR(m), done = save.done[m.id];
      rctx.fillStyle = done ? '#7bd88f' : '#e53935'; rctx.beginPath(); rctx.arc(q.x, q.y, done ? 4 : 6 + Math.sin(t / 300), 0, 7); rctx.fill();
      if (!done) { rctx.fillStyle = '#fff'; rctx.font = 'bold 9px system-ui'; rctx.textAlign = 'center'; rctx.textBaseline = 'middle'; rctx.fillText('!', q.x, q.y + 0.5); }
    }
  }
  rctx.restore();
  // pemain
  rctx.fillStyle = '#fff'; rctx.beginPath(); rctx.moveTo(cx, cy - 9); rctx.lineTo(cx - 6, cy + 6); rctx.lineTo(cx + 6, cy + 6); rctx.fill();
  rctx.strokeStyle = 'rgba(255,255,255,.8)'; rctx.lineWidth = 2; rctx.beginPath(); rctx.arc(cx, cy, rad, 0, 7); rctx.stroke();
  rctx.fillStyle = '#fff'; rctx.font = 'bold 10px system-ui'; rctx.textAlign = 'center'; rctx.fillText('ketuk = peta', cx, sz - 10);
}

requestAnimationFrame(loop);

if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__AGN = { S, get save() { return save; }, LEVELS, view };
