// AR Guardian of Nature – Jelajah (gaya "jalan lalu temukan misi")
// Peta + GPS (atau Mode Kelas tanpa GPS), titik misi di sekitar pemain,
// dekati -> temukan (bisa lewat kamera) -> kerjakan tantangan akhlak.
import { LEVELS } from './levels.js';

const $ = (id) => document.getElementById(id);
const canvas = $('map');
const ctx = canvas.getContext('2d');
const SAVE_KEY = 'agn_jelajah_v1';
const ITEMS = [
  { icon: '🥤', name: 'Gelas plastik' }, { icon: '🛍️', name: 'Kantong plastik' },
  { icon: '🥫', name: 'Kaleng bekas' }, { icon: '🍃', name: 'Daun kering' }, { icon: '🧴', name: 'Botol plastik' },
];

// ---------- Simpanan ----------
const defaults = () => ({ radius: 30, level: 0, done: {}, points: 0, items: 0, base: null, spawns: {}, intro: {} });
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

function startGame(mode) {
  S.mode = mode;
  $('start').classList.add('hidden');
  $('hud').classList.remove('hidden');
  resize();
  if (mode === 'demo') {
    S.P = { x: 0, y: -R() * 0.15 }; S.hasFix = true; S.acc = 0;
    $('gpsInfo').textContent = '🏫 Mode Kelas: ketuk peta untuk berjalan';
    ensureSpawns();
  } else {
    S.hasFix = false;
    $('gpsInfo').textContent = '📡 Mencari sinyal GPS… tunggu di tempat terbuka';
    startGPS();
  }
  updateHUD();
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
  S.modal = true;
  $('panel').innerHTML = html;
  $('screen').classList.remove('hidden');
  $('screen').classList.toggle('cam', !!opts.cam);
  $('panel').scrollTop = 0;
}
function closePanel() {
  S.modal = false;
  $('screen').classList.add('hidden');
  stopCam();
}
function stopCam() {
  if (S.camStream) { S.camStream.getTracks().forEach(t => t.stop()); S.camStream = null; }
  $('cam').classList.add('hidden');
  $('screen').classList.remove('cam');
}
async function startCam() {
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
    v.classList.remove('hidden');
    await v.play().catch(() => {});
    $('screen').classList.add('cam');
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
function camFail(msg) { toast('📷 ' + msg + ' Misi tetap bisa dikerjakan tanpa kamera.', 6000); }

function maybeLevelIntro() {
  if (save.level >= LEVELS.length) { showFinal(); return; }
  const lv = level();
  if (save.intro[lv.id]) return;
  showPanel(`<div class="found"><span class="itm">${lv.icon}</span></div>
    <h2>Level ${lv.id}: ${lv.nameId}</h2>
    <p><b>Fokus:</b> ${lv.focus}</p>
    <p>${lv.mentor}</p>
    <p>Jelajahi area bermain. Ada <b>3 misi</b> ❗ dan beberapa sampah ♻️ yang bisa kamu pungut.</p>
    <div class="box aman">🛡️ ${lv.safety}</div>
    <button class="btn utama" id="go">Ayo jelajah!</button>`);
  $('go').onclick = () => { save.intro[lv.id] = true; persist(); closePanel(); };
}

// Temukan misi
function openEncounter(m) {
  const c = challengeById(m.id);
  const render = (cam) => {
    showPanel(`${cam ? '<div class="camhint">Ketuk ' + c.icon + ' untuk membantu!</div>' : ''}
      <div class="found"><span class="itm tap" id="itm">${c.icon}</span></div>
      <h2>Kamu menemukan: ${c.name}!</h2>
      <p>Ada yang membutuhkan bantuan Penjaga Alam di sini.</p>
      <div class="row">
        <button class="btn kedua" id="camBtn">${cam ? '🗺️ Tutup kamera' : '📷 Lihat dengan kamera'}</button>
        <button class="btn utama" id="help">Bantu sekarang ➜</button>
      </div>
      <button class="btn kedua" id="later">Nanti saja</button>`, { cam });
    $('help').onclick = () => { stopCam(); showChallenge(c); };
    $('itm').onclick = () => { stopCam(); showChallenge(c); };
    $('later').onclick = closePanel;
    $('camBtn').onclick = async () => {
      if (cam) { stopCam(); render(false); }
      else if (await startCam()) render(true);
    };
  };
  render(false);
}

function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function showChallenge(c) {
  let tries = 0;
  const opts = shuffle(c.options);
  showPanel(`<h2>${c.icon} ${c.name}</h2>
    <p>${c.situation}</p>
    <div id="opts">${opts.map((o, i) => `<button class="opt" data-i="${i}">${o.t}</button>`).join('')}</div>
    <div id="fb"></div>`);
  document.querySelectorAll('.opt').forEach(btn => btn.onclick = () => {
    const o = opts[+btn.dataset.i];
    if (o.ok) {
      btn.classList.add('benar');
      const pts = tries === 0 ? 100 : 50;
      const first = !save.done[c.id];
      if (first) { save.done[c.id] = { tries: tries + 1, t: Date.now() }; save.points += pts; persist(); updateHUD(); }
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      showPanel(`<div class="found"><span class="itm">${c.doneIcon}</span></div>
        <h2>MasyaAllah, tepat! ${first ? '+' + pts + ' ⭐' : ''}</h2>
        <div class="box ok">✅ ${o.t}</div>
        <p>${c.lesson}</p>
        <div class="box aman">🛡️ <b>Tetap aman:</b> ${c.safety}</div>
        <div class="box diskusi">💬 <b>Diskusikan:</b> ${c.discuss}</div>
        <button class="btn utama" id="next">Lanjut menjelajah</button>`);
      $('next').onclick = afterChallenge;
    } else {
      tries++;
      btn.classList.add('salah'); btn.disabled = true;
      $('fb').innerHTML = `<div class="box fb">🤔 ${o.fb} <br><b>Coba pilih lagi.</b></div>`;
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
  stopGPS(); S.mode = null; S.target = null;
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
      if (it.taken) continue;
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
  const v = view();
  const p = { x: (e.clientX - v.cx) / v.ppm, y: -(e.clientY - v.cy) / v.ppm };
  const sp = spawn();
  if (sp) {
    for (const m of sp.missions) {
      const s = toScreen(v, m);
      if (Math.hypot(s.sx - e.clientX, s.sy - e.clientY) < 34) {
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
  draw(t);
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

  // Pungut sampah otomatis
  const sp = spawn();
  if (sp && !out && !S.modal) {
    for (const it of sp.items) {
      if (it.taken) continue;
      if (Math.hypot(it.x - S.P.x, it.y - S.P.y) <= reach() * 0.8) {
        it.taken = true; save.items++; save.points += 10; persist(); updateHUD();
        if (navigator.vibrate) navigator.vibrate(40);
        toast(`♻️ ${ITEMS[it.k].name} dipungut! +10 ⭐`);
      }
    }
  }
}
requestAnimationFrame(loop);

if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__AGN = { S, get save() { return save; }, LEVELS, view };
