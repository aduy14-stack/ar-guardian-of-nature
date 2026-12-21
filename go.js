// AR Guardian of Nature – Jelajah (gaya "jalan lalu temukan misi")
// Peta + GPS (atau Mode Kelas tanpa GPS), titik misi di sekitar pemain,
// dekati -> temukan (bisa lewat kamera) -> kerjakan tantangan akhlak.
import { LEVELS } from './levels.js';
import { DALIL } from './dalil.js';
import * as PG from './progres.js';
import * as MD from './medan.js';
import * as PT from './peta.js';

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
// level = bab misi yang sedang dikerjakan (indeks LEVELS); xp/plv = level pemain
const defaults = () => ({ ver: 2, voice: true, radius: 30, level: 0, done: {}, points: 0, items: 0, base: null, spawns: {}, intro: {},
  xp: 0, bags: PG.BAG_START, walked: 0, stations: null, seen: {}, plv: 1, visits: 0,
  realMap: true, safe: [], safeOnly: false });
let save = defaults();
try {
  const old = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
  save = Object.assign(defaults(), old);
  if (old.level != null && old.ver !== 2) { // simpanan versi lama: misi muncul bertahap mulai sekarang
    save.ver = 2; save.spawns = {};
    save.xp = Math.max(PG.gateXp(Math.min(save.level, LEVELS.length - 1)), Object.keys(save.done).length * 300);
    save.plv = PG.levelInfo(save.xp).lv;
  }
} catch (e) {}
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
  items: [], nextItemAt: 0, walkMark: null, walkXpAcc: 0, bagWarn: 0,
  medan: { local: null, grid: null, status: 'off' }, editSafe: false, wallWarn: 0,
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
    if (+b.dataset.r !== save.radius) { save.radius = +b.dataset.r; save.spawns = {}; save.stations = null; save.base = null; persist(); }
  });
}
$('realMap').checked = save.realMap;
$('realMap').addEventListener('change', (e) => { save.realMap = e.target.checked; persist(); });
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
    S.medan = { local: null, grid: null, status: 'off' };
    if (save.base) medanLoad(false); // Mode Kelas memakai peta sekolah yang pernah tersimpan (tanpa GPS/internet)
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
    save.base = { lat, lon, t: Date.now() }; save.spawns = {}; save.stations = null; persist();
  } else if (!S.hasFix) {
    // Lanjutkan Pos lama hanya bila masih dekat; jika jauh, buat Pos baru di sini
    const p = toLocal(lat, lon);
    if (Math.hypot(p.x, p.y) > R() * 1.5 && accuracy <= 40) { save.base = { lat, lon, t: Date.now() }; save.spawns = {}; save.stations = null; persist(); }
  }
  const raw = toLocal(lat, lon);
  const now = performance.now();
  if (!S.hasFix) { S.P = { ...raw }; S.hasFix = true; ensureSpawns(); updateHUD(); medanLoad(); }
  else {
    const k = Math.max(0.2, Math.min(1, 8 / Math.max(accuracy, 1)));
    const nx = S.P.x + (raw.x - S.P.x) * k, ny = S.P.y + (raw.y - S.P.y) * k;
    if (Math.hypot(nx - S.P.x, ny - S.P.y) > 0.3) S.heading = Math.atan2(nx - S.P.x, ny - S.P.y);
    S.P = { x: nx, y: ny };
  }
  trackWalk(Math.max(3, Math.min(accuracy, 20) / 3));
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

// ---------- Medan nyata (OpenStreetMap) & titik aman guru ----------
// Peta nyata hanya diambil bila "Peta nyata" dicentang; yang dikirim ke server hanyalah
// kotak area yang dibulatkan (±220 m), bukan titik tepat pemain. Hasilnya disimpan di HP.
const grid = () => S.medan.grid;
async function medanLoad(allowNet = true) {
  if (!save.base) return;
  const base = save.base, key = `${base.lat},${base.lon},${R()}`;
  if (S.medan.key === key && (S.medan.grid || S.medan.status === 'loading')) return;
  S.medan = { local: null, grid: null, status: 'off', key };
  const c = MD.cached(base, R());
  if (c) { applyMedan(c, 'cache'); return; }
  if (!save.realMap || !allowNet) { S.medan.status = save.realMap ? 'nocache' : 'off'; return; }
  S.medan.status = 'loading';
  $('gpsInfo').dataset.map = '🗺️ memuat peta nyata…';
  try {
    const got = await MD.fetchOSM(base, R());
    if (S.medan.key !== key) return;
    applyMedan(got, 'ok');
  } catch (e) {
    if (S.medan.key !== key) return;
    console.warn('peta nyata gagal', e);
    S.medan.status = 'fail';
    toast('🗺️ Peta nyata gagal dimuat (internet/server). Misi tetap muncul; guru bisa menandai titik aman di Menu → Peta & titik aman.', 7000);
    owlSay('Uhu! Peta sungguhan belum bisa dimuat. Hati-hati ya, tetap di tempat terbuka dan jangan memanjat atau melewati pagar!', 7000);
  }
  delete $('gpsInfo').dataset.map;
}
function applyMedan(c, how) {
  const local = MD.toLocalFeats(c.feats, save.base);
  S.medan.local = local; S.medan.grid = MD.buildGrid(local, R()); S.medan.status = how;
  if (S.mode === 'demo' && !MD.passable(grid(), S.P)) { const o = MD.nearestOpen(grid(), S.P); if (o) S.P = o; }
  relocateAll();
  const n = grid().counts;
  toast(`🗺️ Peta nyata ${how === 'cache' ? '(tersimpan) ' : ''}dimuat: ${n.building} gedung, ${n.road + n.path} jalan/jalur, ${n.barrier} pagar/tembok. Misi hanya muncul di tempat terbuka yang bisa kamu datangi.`, 6000);
}
// Pindahkan benda yang ternyata ada di dalam gedung/air/jalan raya atau di balik tembok
function relocateAll() {
  const g = grid(); if (!g || !S.hasFix) return;
  const from = S.P;
  for (const st of save.stations || []) if (!MD.good(g, st, from)) Object.assign(st, MD.snap(g, st, from));
  const sp = spawn();
  if (sp) for (const m of sp.missions) if (!save.done[m.id] && !MD.good(g, m, from)) Object.assign(m, MD.snap(g, m, from));
  S.items = S.items.filter(it => MD.good(g, it, from, 1));
  persist();
}
// Titik aman guru disimpan dalam lintang/bujur bila ada Pos GPS (tetap benar walau area dipindah)
const safeLocal = () => (save.safe || []).map(p => p.lat != null ? (save.base ? toLocal(p.lat, p.lon) : null) : p)
  .filter(p => p && Math.hypot(p.x, p.y) <= R() + 1);
function safeAdd(p) {
  save.safe.push(save.base ? { lat: save.base.lat + p.y / 110540, lon: save.base.lon + p.x / (111320 * Math.cos(save.base.lat * Math.PI / 180)) } : { x: p.x, y: p.y });
  save.stations = null; ensureStations(); persist();
}
function safeRemoveNear(p, rad) {
  const loc = (save.safe || []).map(q => q.lat != null ? (save.base ? toLocal(q.lat, q.lon) : null) : q);
  let bi = -1, bd = rad;
  loc.forEach((q, i) => { if (q && Math.hypot(q.x - p.x, q.y - p.y) < bd) { bd = Math.hypot(q.x - p.x, q.y - p.y); bi = i; } });
  if (bi >= 0) { save.safe.splice(bi, 1); save.stations = null; ensureStations(); persist(); }
  return bi >= 0;
}
const placingActive = () => !!grid() || (save.safeOnly && safeLocal().length > 0);
// Cari tempat untuk benda permainan. Mengembalikan null bila sistem medan aktif tapi belum ada tempat.
// opt: {minD (dari pemain), minR, maxR (dari Pos), avoid: [{x,y}], sep}
function spot(opt) {
  const safe = safeLocal();
  if (safe.length && (save.safeOnly || !grid())) {
    const ok = safe.filter(p => Math.hypot(p.x - S.P.x, p.y - S.P.y) >= opt.minD && !(opt.avoid || []).some(a => Math.hypot(a.x - p.x, a.y - p.y) < opt.sep));
    if (ok.length) { const p = ok[Math.floor(Math.random() * ok.length)]; return { x: p.x, y: p.y }; }
    if (save.safeOnly) return null;
  }
  if (grid()) return MD.pick(grid(), { ...opt, from: S.P });
  return undefined; // tidak ada data medan: pakai cara lama
}
const activeSpots = () => [...(save.stations || []), ...((spawn() && spawn().missions) || []).filter(m => !save.done[m.id]), ...S.items.filter(i => !i.taken)];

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
// Misi bab ini muncul SATU per SATU: setelah berjalan cukup jauh dan jeda waktu tertentu.
function ensureSpawns() {
  const L = save.level;
  ensureStations();
  if (L >= LEVELS.length) return;
  if (!save.spawns[L] || !Array.isArray(save.spawns[L].missions) || save.spawns[L].walk == null) {
    save.spawns[L] = { missions: [], walk: 0, readyAt: Date.now() + 20000, first: true };
    persist();
  }
}
const level = () => LEVELS[Math.min(save.level, LEVELS.length - 1)];
const spawn = () => save.spawns[save.level];
const challengeById = (id) => LEVELS.flatMap(l => l.challenges).find(c => c.id === id);
const chapterOpen = () => save.level < LEVELS.length && PG.levelInfo(save.xp).lv >= PG.CHAPTER_GATE[save.level];
const needWalk = () => { const sp = spawn(); return sp && sp.first ? PG.walkNeed(R()) * 0.5 : PG.walkNeed(R()); };
function activeMission() { const sp = spawn(); return sp ? sp.missions.find(m => !save.done[m.id]) : null; }

function maybeSpawnMission() {
  const sp = spawn();
  if (!sp || !chapterOpen() || activeMission() || S.out || S.modal) return;
  const lv = level();
  const next = lv.challenges[sp.missions.length];
  if (!next) return;
  if (sp.walk < needWalk() || Date.now() < sp.readyAt) return;
  const r = R();
  let p = null;
  if (placingActive()) { // peta nyata / titik guru: hanya di tempat terbuka yang bisa didatangi
    const o = { minR: r * 0.2, maxR: r * 0.85, avoid: activeSpots(), sep: 4 };
    p = spot({ ...o, minD: Math.max(r * 0.45, revealR() + 3) }) || spot({ ...o, minD: revealR() + 3 }) || spot({ ...o, minD: revealR() + 1, sep: 0 });
    if (!p) return; // belum ada tempat yang layak: coba lagi nanti
  }
  for (let i = 0; i < 400 && !p; i++) {
    const a = rand(0, Math.PI * 2), d = Math.sqrt(rand((r * 0.2) ** 2, (r * 0.85) ** 2));
    const q = { x: Math.cos(a) * d, y: Math.sin(a) * d };
    if (Math.hypot(q.x - S.P.x, q.y - S.P.y) >= Math.max(r * 0.45, revealR() + 3)) p = q;
  }
  if (!p) p = { x: -S.P.x * 0.6, y: -S.P.y * 0.6 };
  sp.missions.push({ id: next.id, x: p.x, y: p.y, t: Date.now() });
  sp.walk = 0; sp.first = false; persist();
  owlSay('Uhu! Aku merasakan ada yang butuh bantuan di suatu tempat di area bermain. Jelajahi pelan-pelan, ia baru terlihat kalau kamu sudah dekat!', 8000);
  if (navigator.vibrate) navigator.vibrate([60, 50, 60]);
  updateHUD();
}

// Pos Hijau: tempat tetap di area bermain untuk mengisi kantong (bisa dipakai lagi setelah jeda)
function ensureStations() {
  if (save.stations && save.stations.length === PG.STATION_COUNT) return;
  const r = R(), rot = rand(0, Math.PI * 2);
  if (placingActive() && S.hasFix) {
    const out = [];
    for (let i = 0; i < PG.STATION_COUNT; i++) {
      const p = spot({ minD: 0, minR: i === 0 ? 0 : r * 0.3, maxR: r * 0.8, avoid: out, sep: r * 0.5 }) || spot({ minD: 0, maxR: r * 0.9, avoid: out, sep: 3 }) || spot({ minD: 0, maxR: r, avoid: [], sep: 0 });
      if (p) out.push({ x: p.x, y: p.y, used: 0 });
    }
    if (out.length === PG.STATION_COUNT) { save.stations = out; persist(); return; }
  }
  save.stations = Array.from({ length: PG.STATION_COUNT }, (_, i) => {
    const a = rot + i * Math.PI * 2 / PG.STATION_COUNT, d = r * (i === 0 ? 0.35 : 0.62);
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, used: 0 };
  });
  persist();
}
const stationUsed = (st) => Date.now() - (st.used || 0) < PG.STATION_COOLDOWN;

// Sampah muncul bergelombang, paling banyak ITEM_MAX, dan hilang sendiri bila lama tidak dipungut
function updateItems() {
  const now = Date.now();
  S.items = S.items.filter(it => !it.taken && now - it.born < PG.ITEM_LIFE);
  if (S.out || !S.nextItemAt) { if (!S.nextItemAt) S.nextItemAt = now + 8000; return; }
  if (now < S.nextItemAt || S.items.length >= PG.ITEM_MAX) return;
  const r = R();
  if (placingActive()) {
    const q = spot({ minD: Math.max(r * 0.25, revealR() + 2), maxR: r * 0.9, avoid: activeSpots(), sep: 3 });
    if (q) S.items.push({ ...q, k: Math.floor(rand(0, ITEMS.length)), taken: false, born: now, uid: 'i' + now });
    S.nextItemAt = now + rand(PG.ITEM_EVERY[0], PG.ITEM_EVERY[1]);
    return;
  }
  for (let i = 0; i < 200; i++) {
    const a = rand(0, Math.PI * 2), d = Math.sqrt(rand(0, (r * 0.9) ** 2));
    const q = { x: Math.cos(a) * d, y: Math.sin(a) * d };
    if (Math.hypot(q.x - S.P.x, q.y - S.P.y) < Math.max(r * 0.25, revealR() + 2)) continue;
    S.items.push({ ...q, k: Math.floor(rand(0, ITEMS.length)), taken: false, born: now, uid: 'i' + now + '_' + i });
    break;
  }
  S.nextItemAt = now + rand(PG.ITEM_EVERY[0], PG.ITEM_EVERY[1]);
}

// Jarak jelajah (untuk XP dan munculnya misi). GPS: hanya dihitung bila pindah melebihi ketelitian.
function trackWalk(minStep = 0) {
  if (!S.hasFix) return;
  if (!S.walkMark) { S.walkMark = { ...S.P }; return; }
  const d = Math.hypot(S.P.x - S.walkMark.x, S.P.y - S.walkMark.y);
  if (d < minStep) return;
  S.walkMark = { ...S.P };
  if (S.tooFast || S.out || d > 40) return; // berlari / lompatan GPS tidak dihitung
  addWalk(d);
}
function addWalk(d) {
  save.walked += d;
  const sp = spawn(); if (sp) sp.walk = (sp.walk || 0) + d;
  S.walkXpAcc += d;
  if (S.walkXpAcc >= PG.WALK_XP_EVERY) { S.walkXpAcc -= PG.WALK_XP_EVERY; gainXP(PG.XP.walk, null, '🚶'); }
  if (!S._walkSave || performance.now() - S._walkSave > 3000) { S._walkSave = performance.now(); persist(); }
}

// ---------- XP & level pemain ----------
function floatText(txt, x, y, cls = '') {
  const el = document.createElement('div'); el.className = 'xpF ' + cls; el.textContent = txt;
  el.style.left = (x ?? W / 2) + 'px'; el.style.top = (y ?? H * 0.45) + 'px';
  $('xpFloats').appendChild(el); setTimeout(() => el.remove(), 1700);
}
function gainXP(n, at, tag = '') {
  if (!n) return;
  const before = PG.levelInfo(save.xp).lv;
  save.xp += n; persist();
  floatText(`${tag ? tag + ' ' : ''}+${n} XP`, at && at.x, at && at.y);
  const now = PG.levelInfo(save.xp).lv;
  if (now > save.plv) { save.plv = now; persist(); S.pendingLevelUp = Math.max(S.pendingLevelUp || 0, now); }
  updateHUD();
  if (S.pendingLevelUp && !S.modal) showLevelUp();
}
function addBags(n, at, quiet = false) {
  const got = Math.max(0, Math.min(PG.BAG_MAX - save.bags, n));
  save.bags += got; persist(); updateHUD();
  if (got && !quiet) floatText(`🛍️ +${got}`, at && at.x, (at && at.y != null ? at.y : H * 0.45) + 34, 'bag');
  return got;
}
function showLevelUp() {
  const lv = S.pendingLevelUp; S.pendingLevelUp = 0;
  if (!lv) return;
  const bags = addBags(PG.BAG_LEVELUP, null, true);
  const opens = PG.CHAPTER_GATE.indexOf(lv);
  const unlock = opens > 0 && save.level === opens && save.level < LEVELS.length;
  const el = document.createElement('div'); el.id = 'levelUp';
  el.innerHTML = `<div class="rays"></div><div class="num">${lv}</div><h1>NAIK LEVEL!</h1>
    <p>Kamu sekarang <b>${PG.levelTitle(lv)}</b>.</p>
    <div class="chipRow"><span class="chip bag">🛍️ +${bags} kantong</span>${unlock ? `<span class="chip lock">🔓 Bab ${LEVELS[opens].id}: ${LEVELS[opens].nameId}</span>` : ''}</div>
    ${unlock ? '<p>Bab baru terbuka! Misi-misinya akan muncul saat kamu menjelajah.</p>' : ''}
    <button class="btn utama" id="luOk">Lanjut</button>`;
  document.body.appendChild(el);
  S.modal = true;
  speak(`Selamat! Kamu naik ke level ${lv}.` + (unlock ? ` Bab ${LEVELS[opens].nameId} sudah terbuka.` : ''));
  if (navigator.vibrate) navigator.vibrate([80, 40, 80, 40, 160]);
  el.querySelector('#luOk').onclick = () => {
    el.remove(); S.modal = false;
    if (unlock) { ensureSpawns(); spawn().readyAt = Date.now() + 15000; persist(); updateHUD(); maybeLevelIntro(); }
  };
}

// ---------- HUD ----------
function updateHUD() {
  const lv = level();
  const fin = save.level >= LEVELS.length;
  $('lvlIcon').textContent = fin ? '🏆' : lv.icon;
  $('lvlName').textContent = fin ? 'Semua bab tamat!' : `Bab ${lv.id}: ${lv.nameId}`;
  if (fin) $('lvlProg').textContent = `♻️ ${save.items} sampah dipungut`;
  else if (!chapterOpen()) $('lvlProg').innerHTML = `🔒 Terbuka di Level ${PG.CHAPTER_GATE[save.level]}`;
  else $('lvlProg').innerHTML = lv.challenges.map(c => `<i class="${save.done[c.id] ? 'on' : ''}"></i>`).join('') + ` ${lv.challenges.filter(c => save.done[c.id]).length}/3`;
  const L = PG.levelInfo(save.xp);
  $('lvBadge').textContent = L.lv;
  $('xpRing').style.strokeDashoffset = (182.2 * (1 - L.frac)).toFixed(1);
  $('bagN').textContent = save.bags;
  $('bagChip').classList.toggle('empty', save.bags === 0);
  updateNearby();
}
// Kotak "Sekitar": siluet misi yang sudah muncul (tanpa arah, hanya jejak kaki = perkiraan jarak)
function updateNearby() {
  const sp = spawn(), lv = level();
  let slots = '', foot = '';
  if (save.level >= LEVELS.length) { foot = 'Semua misi selesai 🏆'; }
  else if (!chapterOpen()) {
    const need = PG.gateXp(save.level) - save.xp;
    slots = lv.challenges.map(() => '<div class="slot"><span class="q">🔒</span></div>').join('');
    foot = `${need} XP lagi untuk membuka`;
  } else {
    slots = lv.challenges.map((c, i) => {
      if (save.done[c.id]) return `<div class="slot done"><span class="e">${c.doneIcon}</span><span class="ft">✅</span></div>`;
      const m = sp && sp.missions[i];
      if (!m) return '<div class="slot"><span class="q">?</span></div>';
      if (isRevealed(m)) return `<div class="slot seen"><span class="e">${c.icon}</span><span class="ft">❗</span></div>`;
      const d = S.hasFix ? Math.hypot(m.x - S.P.x, m.y - S.P.y) : 99;
      const steps = d < R() * 0.35 ? 1 : d < R() * 0.7 ? 2 : 3;
      return `<div class="slot sil"><span class="e">${c.icon}</span><span class="ft">${'👣'.repeat(steps)}</span></div>`;
    }).join('');
    const act = activeMission();
    if (act) foot = isRevealed(act) ? 'Misi ada di dekatmu!' : 'Ada yang butuh bantuan…';
    else if (sp && sp.missions.length < 3) {
      const need = needWalk(), have = Math.min(need, sp.walk || 0);
      const wait = Math.max(0, Math.ceil((sp.readyAt - Date.now()) / 1000));
      foot = have < need ? `🚶 Jelajahi ${Math.ceil(need - have)} m lagi<div class="walkbar"><i style="width:${(have / need * 100).toFixed(0)}%"></i></div>`
        : wait > 0 ? `⏳ Misi muncul ±${wait} dtk` : '🔎 Sebentar lagi…';
    }
  }
  if (S._nbHtml !== slots + foot) { S._nbHtml = slots + foot; $('nbSlots').innerHTML = slots; $('nbFoot').innerHTML = foot; }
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
  S.modal = false; S.prevOn = false; S.calm = null;
  $('screen').classList.add('hidden');
  if (S.pendingLevelUp) showLevelUp();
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
  if (!chapterOpen()) { showLocked(); return; }
  if (save.intro[lv.id]) return;
  const say = `${lv.mentor} Ada tiga misi di bab ini, dan mereka muncul satu per satu. Misi baru muncul setelah kamu cukup jauh menjelajah, dan baru terlihat kalau kamu sudah dekat. Jadi berjalanlah pelan-pelan dan perhatikan sekitarmu.`;
  showPanel(`<div class="found"><span class="itm">${lv.icon}</span></div>
    <h2>Bab ${lv.id}: ${lv.nameId}</h2>
    <div class="chipRow"><span class="chip">❗ 3 misi bertahap</span><span class="chip">🚶 ±${Math.round(PG.walkNeed(R()))} m per misi</span><span class="chip xp">⭐ s.d. ${PG.XP.mission + PG.XP.firstTry + PG.XP.calm[2] + PG.XP.discover} XP/misi</span></div>
    <p><b>Fokus:</b> ${lv.focus}</p>
    <div class="owlRow"><span class="mini">🦉</span><div><b>Uhu:</b> ${say}</div></div>
    <div class="box aman">🛡️ ${lv.safety}</div>
    <button class="listen" id="lsn">🔊 Dengarkan Uhu</button>
    <button class="btn utama" id="go">Ayo jelajah!</button>`);
  speak(say);
  $('lsn').onclick = () => speak(say, true);
  $('go').onclick = () => { save.intro[lv.id] = true; persist(); closePanel(); stopSpeak(); owlSay('Ayo jalan-jalan! Aku akan memberi tahu kalau ada sesuatu di dekatmu.', 6000); };
}

// Temukan misi: dekati dengan tenang (ketuk saat lingkaran mengecil), lalu kerjakan tantangan
function openEncounter(m) {
  const c = challengeById(m.id);
  const say = `Kamu menemukan ${c.name}! Dekati dengan tenang. Ketuk saat lingkaran hijau mengecil.`;
  speak(say);
  showPanel(`<h2>${c.name}</h2>
    <div class="calmWrap" id="calmWrap"><div class="calmTarget"></div><div class="found" id="itmBox"><span class="itm tap" id="itm">${c.icon}</span></div><div class="calmRing" id="calmRing"></div></div>
    <div class="calmMsg" id="calmMsg"></div>
    <div class="owlRow"><span class="mini">🦉</span><div><b>Uhu:</b> Hewan dan orang yang butuh bantuan perlu didekati dengan tenang. Ketuk <b>saat lingkaran hijau sekecil mungkin</b>.</div></div>
    <div class="row">
      <button class="btn kedua" id="later">Nanti saja</button>
      <button class="btn utama" id="help">🤲 Dekati dengan tenang</button>
    </div>`);
  S.calm = { t0: performance.now(), done: false };
  const tryCalm = () => {
    if (!S.calm || S.calm.done) return;
    const k = calmScale();
    const r = k < 0.5 ? 2 : k < 0.68 ? 1 : k < 0.84 ? 0 : -1;
    const msg = $('calmMsg');
    if (r < 0) {
      msg.className = 'calmMsg no'; msg.textContent = 'Terlalu terburu-buru! Tarik napas, coba lagi.';
      if (navigator.vibrate) navigator.vibrate(30);
      return;
    }
    S.calm.done = true;
    msg.className = 'calmMsg ok'; msg.textContent = ['Baik!', 'Hebat!', 'Luar biasa!'][r] + ` +${PG.XP.calm[r]} XP`;
    if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
    setTimeout(() => showChallenge(c, save.done[c.id] ? 0 : PG.XP.calm[r]), 900);
  };
  $('help').onclick = tryCalm;
  $('itm').onclick = tryCalm;
  mountPreview(c.id, tryCalm);
  $('later').onclick = closePanel;
}
// lingkaran mengecil 1 → 0,35 lalu mulai lagi (siklus makin cepat sedikit tiap putaran)
function calmScale() {
  if (!S.calm) return 1;
  const e = (performance.now() - S.calm.t0) / 1000, per = 1.7;
  return 1 - 0.65 * ((e % per) / per);
}
function drawCalm() {
  const ring = $('calmRing'); if (!ring || !S.calm) return;
  const k = calmScale();
  ring.style.transform = `scale(${k.toFixed(3)})`;
  ring.style.borderColor = S.calm.done ? '#ffc928' : k < 0.5 ? '#14c47a' : k < 0.68 ? '#7bd88f' : k < 0.84 ? '#c6e86b' : '#f0a43a';
}

function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function showChallenge(c, calmXp = 0) {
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
      const first = !save.done[c.id];
      const xpGot = first ? PG.XP.mission + (tries === 0 ? PG.XP.firstTry : 0) + calmXp : 0;
      if (first) {
        save.done[c.id] = { tries: tries + 1, t: Date.now() };
        const sp = spawn(); if (sp) { sp.walk = 0; sp.readyAt = Date.now() + PG.MISSION_WAIT; }
        persist();
      }
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      const D = DALIL[c.id];
      const intro = D ? (D.jenis === 'Hadis' ? 'Rasulullah saw. bersabda' : 'Allah swt. berfirman') : '';
      const sayOk = `MasyaAllah, tepat! ${c.lesson}` + (D ? ` ${intro}: ${D.arti} ${D.sumber.replace('QS.', 'Quran surat').replace('HR.', 'Hadis riwayat')}. ${D.jelas}` : '');
      speak(sayOk);
      showPanel(`<div class="found"><span class="itm">${c.doneIcon}</span></div>
        <h2>MasyaAllah, tepat!</h2>
        ${first ? `<div class="chipRow"><span class="chip xp">⭐ +${PG.XP.mission} misi</span>${tries === 0 ? `<span class="chip xp">🎯 +${PG.XP.firstTry} tepat pertama</span>` : ''}${calmXp ? `<span class="chip xp">🤲 +${calmXp} tenang</span>` : ''}</div>` : ''}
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
      if (xpGot) setTimeout(() => gainXP(xpGot, { x: W / 2, y: H * 0.3 }), 300);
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
    const bags = addBags(PG.BAG_CHAPTER, null, true);
    showPanel(`<div class="found"><span class="itm">${lv.badge.icon}</span></div>
      <h2>Lencana baru: ${lv.badge.name}!</h2>
      <p style="text-align:center">Kamu menyelesaikan Bab ${lv.id}: <b>${lv.nameId}</b>.</p>
      <div class="chipRow"><span class="chip xp">⭐ +${PG.XP.chapter} XP bab</span><span class="chip bag">🛍️ +${bags} kantong</span></div>
      <div class="box ok">🌱 <b>Aksi nyata minggu ini:</b> ${lv.action}</div>
      ${(speak(`Hebat! Kamu mendapat lencana ${lv.badge.name}. Aksi nyata minggu ini: ${lv.action}`), '')}
      <button class="btn utama" id="nextLv">${save.level + 1 < LEVELS.length ? 'Lanjut ➜' : 'Lihat hasil akhir'}</button>`);
    setTimeout(() => gainXP(PG.XP.chapter, { x: W / 2, y: H * 0.3 }), 300);
    $('nextLv').onclick = () => {
      save.level++; persist();
      closePanel();
      ensureSpawns(); updateHUD(); maybeLevelIntro();
    };
  } else {
    closePanel();
    toast('Bagus! Terus menjelajah, misi berikutnya akan muncul.');
  }
}

// Bab berikutnya belum terbuka: jelaskan cara mengumpulkan XP
function showLocked() {
  const lv = level(), need = PG.gateXp(save.level) - save.xp;
  showPanel(`<div class="found"><span class="itm" style="filter:grayscale(1)">${lv.icon}</span></div>
    <h2>🔒 Bab ${lv.id}: ${lv.nameId}</h2>
    <p style="text-align:center">Bab ini terbuka di <b>Level ${PG.CHAPTER_GATE[save.level]}</b>. Kamu butuh <b>${need} XP</b> lagi.</p>
    <div class="stats">
      <div class="stat"><b>♻️ +${PG.XP.pickup}</b><small>pungut sampah</small></div>
      <div class="stat"><b>🌿 +${PG.XP.station}</b><small>kunjungi Pos Hijau</small></div>
      <div class="stat"><b>🚶 +${PG.XP.walk}</b><small>tiap ${PG.WALK_XP_EVERY} m berjalan</small></div>
      <div class="stat"><b>🛍️</b><small>kantong untuk memungut sampah</small></div>
    </div>
    <div class="owlRow"><span class="mini">🦉</span><div><b>Uhu:</b> Sambil menunggu, ayo bersihkan area bermain! Sampah muncul sedikit demi sedikit. Kalau kantongmu habis, isi lagi di Pos Hijau.</div></div>
    <button class="btn utama" id="ok">Ayo jelajah!</button>`);
  $('ok').onclick = closePanel;
}

function showFinal() {
  showPanel(`<div class="found"><span class="itm">🏆</span></div>
    <h2>Kamu Penjaga Alam sejati!</h2>
    <p style="text-align:center">Semua 5 bab dan 15 misi selesai.</p>
    <div class="stats">
      <div class="stat"><b>Lv ${PG.levelInfo(save.xp).lv}</b><small>${save.xp} XP</small></div>
      <div class="stat"><b>♻️ ${save.items}</b><small>sampah dipungut</small></div>
      <div class="stat"><b>🚶 ${Math.round(save.walked)} m</b><small>dijelajahi</small></div>
      <div class="stat"><b>🌿 ${save.visits}</b><small>kunjungan Pos Hijau</small></div>
    </div>
    <p>Ingat: akhlak mulia kepada hewan, tumbuhan, air, sesama, dan bumi adalah amal yang terus berlanjut.</p>
    <button class="btn utama" id="keep">Terus menjelajah</button>
    <button class="btn kedua" id="again">Main lagi dari awal</button>`);
  $('keep').onclick = closePanel;
  $('again').onclick = () => { resetProgress(); closePanel(); maybeLevelIntro(); };
}

function showBadges() {
  showPanel(`<h2>🎒 Lencanaku</h2>
    <div class="badges">${LEVELS.map((l, i) => {
      const n = l.challenges.filter(c => save.done[c.id]).length;
      return `<div class="badge ${n === 3 ? '' : 'lock'}"><div class="i">${l.badge.icon}</div><b>${l.badge.name}</b><div>${n}/3 misi</div><small>Bab ${l.id} · Lv ${PG.CHAPTER_GATE[i]}</small></div>`;
    }).join('')}</div>
    <button class="closeX" id="ok" aria-label="Tutup">✕</button>`);
  $('ok').onclick = closePanel;
}
function showProfile() {
  const L = PG.levelInfo(save.xp);
  const avatar = document.querySelector('#avatar .kid').outerHTML.replace('class="kid"', 'class="big"');
  showPanel(`<div class="prof">${avatar}<div style="flex:1">
      <div style="font-weight:900;font-size:22px">Level ${L.lv}</div>
      <div style="font-weight:800;color:#14897a">${PG.levelTitle(L.lv)}</div>
      <div class="xpbar"><i style="width:${(L.frac * 100).toFixed(1)}%"></i></div>
      <small style="font-weight:800;color:#4b6b70">${L.next ? `${L.have} / ${L.need} XP` : 'Level tertinggi!'}</small></div></div>
    <div class="stats">
      <div class="stat"><b>${save.xp}</b><small>total XP</small></div>
      <div class="stat"><b>${Math.round(save.walked)} m</b><small>dijelajahi</small></div>
      <div class="stat"><b>${Object.keys(save.done).length}/15</b><small>misi selesai</small></div>
      <div class="stat"><b>${save.items}</b><small>sampah dipungut</small></div>
    </div>
    <p style="font-size:13px;color:#4b6b70">Bab baru terbuka di Level ${PG.CHAPTER_GATE.slice(1).join(', ')}.</p>
    <button class="closeX" id="ok" aria-label="Tutup">✕</button>`);
  $('ok').onclick = closePanel;
}
function showBag() {
  showPanel(`<h2>🛍️ Tas</h2>
    <div class="stats">
      <div class="stat"><b>${save.bags}/${PG.BAG_MAX}</b><small>kantong sampah</small></div>
      <div class="stat"><b>${save.items}</b><small>sampah dipungut</small></div>
    </div>
    <p>Setiap memungut sampah memakai 1 kantong. Isi lagi di <b>🌿 Pos Hijau</b> (+${PG.BAG_STATION}), saat naik level (+${PG.BAG_LEVELUP}), atau saat menyelesaikan bab (+${PG.BAG_CHAPTER}).</p>
    <button class="closeX" id="ok" aria-label="Tutup">✕</button>`);
  $('ok').onclick = closePanel;
}
function showMainMenu() {
  showPanel(`<div class="menuGrid">
      <button class="mItem" id="mmP"><span>🧒</span>Profil</button>
      <button class="mItem" id="mmB"><span>🏅</span>Lencana</button>
      <button class="mItem" id="mmT"><span>🛍️</span>Tas</button>
      <button class="mItem" id="mmS"><span>⚙️</span>Pengaturan</button>
    </div>
    <button class="closeX" id="ok" aria-label="Tutup">✕</button>`);
  $('mmP').onclick = showProfile; $('mmB').onclick = showBadges; $('mmT').onclick = showBag; $('mmS').onclick = showMenu;
  $('ok').onclick = closePanel;
}
// Pos Hijau: ketuk/usap piringan untuk memutar → kantong + XP, lalu mengisi ulang
function openStation(st) {
  const used = stationUsed(st);
  const left = Math.ceil((PG.STATION_COOLDOWN - (Date.now() - (st.used || 0))) / 1000);
  showPanel(`<h2>🌿 Pos Hijau</h2>
    <div class="stDisc ${used ? 'used' : ''}" id="disc">🌿</div>
    <div class="calmMsg" id="stMsg">${used ? `Sedang mengisi ulang… ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Usap atau ketuk piringan untuk memutar!'}</div>
    <p style="text-align:center;font-size:14px">Pos Hijau memberi kantong untuk memungut sampah. Setelah diputar, pos perlu ${Math.round(PG.STATION_COOLDOWN / 60000 * 10) / 10} menit untuk terisi lagi.</p>
    <button class="closeX" id="ok" aria-label="Tutup">✕</button>`);
  $('ok').onclick = closePanel;
  if (used) return;
  const disc = $('disc');
  const spin = () => {
    if (stationUsed(st)) return;
    st.used = Date.now(); save.visits++; persist();
    disc.classList.add('spin');
    if (navigator.vibrate) navigator.vibrate(30);
    setTimeout(() => {
      disc.classList.add('used');
      const got = addBags(PG.BAG_STATION, { x: W / 2, y: H * 0.45 });
      $('stMsg').textContent = got ? `+${got} kantong!` : 'Tasmu sudah penuh.';
      const tips = ['Membuang sampah pada tempatnya adalah bagian dari iman yang menjaga kebersihan.', 'Pisahkan sampah organik dan anorganik ya!', 'Jangan lupa cuci tangan setelah memungut sampah.'];
      owlSay(tips[save.visits % tips.length], 5000, false);
      gainXP(PG.XP.station, { x: W / 2, y: H * 0.38 }, '🌿');
    }, 1300);
  };
  disc.addEventListener('pointerdown', spin);
}
function showNearbyInfo() {
  if (!chapterOpen()) { showLocked(); return; }
  const sp = spawn(), lv = level();
  showPanel(`<h2>Sekitar</h2>
    <div class="badges">${lv.challenges.map((c, i) => {
      const m = sp && sp.missions[i], done = save.done[c.id];
      const st = done ? 'Selesai ✅' : !m ? 'Belum muncul' : isRevealed(m) ? 'Ada di dekatmu! ❗' : 'Tersembunyi di area';
      return `<div class="badge ${done || (m && isRevealed(m)) ? '' : 'lock'}"><div class="i" style="${m || done ? '' : 'filter:brightness(0) opacity(.4)'}">${done ? c.doneIcon : c.icon}</div><b>${m || done ? c.name : '???'}</b><div>${st}</div></div>`;
    }).join('')}</div>
    <p style="font-size:14px">👣 Jejak kaki menunjukkan perkiraan jarak: 👣 dekat, 👣👣 sedang, 👣👣👣 jauh. Arahnya harus kamu cari sendiri dengan menjelajah!</p>
    <button class="closeX" id="ok" aria-label="Tutup">✕</button>`);
  $('ok').onclick = closePanel;
}
function showMenu() {
  showPanel(`<h2>⚙️ Menu</h2>
    <div class="box aman">🛡️ Main bersama orang dewasa, berhenti sebelum melihat layar, tetap di dalam lingkaran kuning, jauhi jalan raya, kolam, dan tangga.</div>
    <p style="font-size:13px">📖 Kutipan ayat dan hadis sebaiknya diperiksa guru PAI sebelum dipakai di kelas.</p>
    <details style="font-size:12px;margin:6px 0"><summary>🎨 Kredit model 3D</summary>
      <p>Bu Siti: dibuat dengan Meshy AI.<br>Tong sampah (GurJas Studios), drum (Jorge Camacho), kantong sampah (Benny Weimer), jeriken & kaleng (Rahul Chaudhary): Poly Haven, lisensi CC0.<br>Dari Sketchfab, lisensi CC BY 4.0 (creativecommons.org/licenses/by/4.0), sudah dirampingkan dan diubah ukurannya: Uhu = "Great Horned Owl" oleh Innovation Studio; Pak Yohanes = "Casual Man -RIGGED-" oleh NABEEL619; kucing = "An Animated Cat" oleh Evil_Katz; burung = "Sparrow" oleh Chenchanchong; ayam = "Realistic Brown Chicken Hen" oleh 3Dima (Hdjusj); ikan = "Koi Fish" oleh SDPM Esare.<br>Model lain dibuat dengan kode.</p></details>
    <button class="btn utama" id="m1">Lanjut main</button>
    <button class="btn kedua" id="mMap">🗺️ Peta & titik aman (guru)</button>
    <button class="btn kedua" id="m2">Pindahkan area bermain ke sini</button>
    <button class="btn kedua" id="m3">Ke layar awal</button>
    <button class="btn kedua" id="m4">Hapus semua progres</button>`);
  $('m1').onclick = closePanel;
  $('mMap').onclick = showSafeMenu;
  $('m2').onclick = () => {
    if (S.mode === 'gps' && S.hasFix && save.base) { // pindahkan Pos ke posisi sekarang
      const b = save.base, p = S.P;
      save.base = { lat: b.lat + p.y / 110540, lon: b.lon + p.x / (111320 * Math.cos(b.lat * Math.PI / 180)), t: Date.now() };
      S.P = { x: 0, y: 0 }; S.lastRaw = null;
    }
    S.revealed = {}; S.items = []; S.walkMark = null; save.stations = null;
    // misi yang sudah muncul dipindah ke sekitar posisi baru; jarak jelajah tetap tersimpan
    const sp = spawn();
    if (sp) for (const m of sp.missions) if (!save.done[m.id]) { const a = rand(0, Math.PI * 2), d = R() * rand(0.45, 0.85); m.x = Math.cos(a) * d; m.y = Math.sin(a) * d; }
    persist(); ensureSpawns(); closePanel(); toast('Area bermain dipindah ke posisimu sekarang.');
    if (S.mode === 'gps') medanLoad(); else relocateAll();
  };
  $('m3').onclick = () => { closePanel(); toStart(); };
  $('m4').onclick = () => {
    if (confirm('Hapus semua progres, poin, dan lencana?')) { resetProgress(); closePanel(); maybeLevelIntro(); }
  };
}
// ---------- Menu guru: peta nyata & titik aman ----------
function medanText() {
  const st = S.medan.status, n = grid() && grid().counts;
  if (n) return `✅ Peta nyata aktif${st === 'cache' ? ' (tersimpan di HP)' : ''}: ${n.building} gedung, ${n.road + n.path} jalan/jalur, ${n.water} air, ${n.barrier} pagar/tembok di sekitar area.`;
  if (st === 'loading') return '⏳ Sedang memuat peta nyata…';
  if (st === 'fail') return '⚠️ Peta nyata gagal dimuat (tidak ada internet atau server sibuk).';
  if (st === 'nocache') return 'ℹ️ Mode Kelas tidak memakai internet. Peta sekolah muncul bila pernah dimuat saat main dengan GPS di area yang sama.';
  if (!save.realMap) return 'ℹ️ Peta nyata dimatikan. Misi ditaruh acak di dalam lingkaran (atau di titik aman guru).';
  return 'ℹ️ Peta nyata dimuat setelah GPS menemukan Pos.';
}
function showSafeMenu() {
  const n = safeLocal().length;
  showPanel(`<h2>🗺️ Peta & titik aman (guru)</h2>
    <div class="box">${medanText()}</div>
    <label class="optRow"><input type="checkbox" id="sRM" ${save.realMap ? 'checked' : ''}> Pakai peta nyata OpenStreetMap
      <small>Mengirim kotak area perkiraan (±220 m, bukan titik tepatmu) ke server Overpass (overpass-api.de) untuk mengambil bentuk gedung, jalan, pagar, dan air. Hasilnya disimpan di HP.</small></label>
    ${S.mode === 'gps' && save.realMap ? '<button class="btn kedua" id="sRL">🔄 Muat ulang peta nyata</button>' : ''}
    <p style="font-size:14px;margin-top:10px"><b>Titik aman guru: ${n}</b><br>Tandai tempat terbuka yang aman dan bisa dijangkau siswa (lapangan, lorong, taman). Berguna bila peta nyata kurang lengkap atau internet tidak ada.</p>
    ${S.mode === 'gps' && S.hasFix ? '<button class="btn kedua" id="sHere">📍 Tandai tempat saya berdiri</button>' : ''}
    <button class="btn kedua" id="sEdit">✏️ Ketuk peta untuk menandai</button>
    <label class="optRow"><input type="checkbox" id="sOnly" ${save.safeOnly ? 'checked' : ''} ${n ? '' : 'disabled'}> Misi, sampah, dan Pos Hijau hanya muncul di titik guru</label>
    ${n ? '<button class="btn kedua" id="sClr">Hapus semua titik</button>' : ''}
    <p class="attr">Data peta ${MD.ATTR} (ODbL)</p>
    <button class="closeX" id="ok" aria-label="Tutup">✕</button>`);
  $('ok').onclick = closePanel;
  $('sRM').onchange = (e) => {
    save.realMap = e.target.checked; persist();
    if (!save.realMap) { S.medan = { local: null, grid: null, status: 'off' }; save.stations = null; ensureStations(); }
    else medanLoad(S.mode === 'gps');
    showSafeMenu();
  };
  if ($('sRL')) $('sRL').onclick = () => { try { localStorage.removeItem('agn_medan_v1'); } catch (e) {} S.medan = { local: null, grid: null, status: 'off' }; medanLoad(); showSafeMenu(); };
  if ($('sHere')) $('sHere').onclick = () => {
    const g = grid(), k = g ? MD.blockedKind(g, S.P) : 0;
    safeAdd(S.P);
    toast(k & MD.BLOCK ? '📍 Titik ditandai. Catatan: peta menunjukkan gedung/air di sini, mungkin GPS meleset.' : '📍 Titik aman ditandai di tempatmu berdiri.');
    showSafeMenu();
  };
  $('sEdit').onclick = () => { closePanel(); setView('map'); S.editSafe = true; $('editBar').classList.remove('hidden'); };
  $('sOnly').onchange = (e) => { save.safeOnly = e.target.checked; save.stations = null; ensureStations(); persist(); };
  if ($('sClr')) $('sClr').onclick = () => { if (confirm('Hapus semua titik aman guru?')) { save.safe = []; save.safeOnly = false; save.stations = null; ensureStations(); persist(); showSafeMenu(); } };
}
function editSafeTap(p, v) {
  if (safeRemoveNear(p, 18 / v.ppm)) { toast('Titik dihapus.'); return; }
  if (Math.hypot(p.x, p.y) > R()) { toast('Titik harus di dalam lingkaran kuning.'); return; }
  const g = grid(), k = g ? MD.blockedKind(g, p) : 0;
  safeAdd(p);
  toast(k & MD.BLOCK ? '⚠️ Menurut peta, di sini ada gedung/air/pagar. Titik tetap disimpan; pastikan memang aman.' : k & MD.NOSPAWN ? '⚠️ Menurut peta, ini jalan atau parkir kendaraan. Pastikan aman bagi siswa.' : `📍 Titik aman ke-${safeLocal().length} ditandai.`, 3500);
}
$('editDone').onclick = () => { S.editSafe = false; $('editBar').classList.add('hidden'); showSafeMenu(); };

function resetProgress() {
  const r = save.radius, b = save.base, v = save.voice;
  save = defaults(); save.radius = r; save.base = b; save.voice = v; persist();
  S.items = []; S.revealed = {};
  ensureSpawns(); updateHUD();
}
function toStart() {
  stopGPS(); stopCam(); S.mode = null; S.target = null; S.maju = false;
  $('hud').classList.add('hidden'); $('outArea').classList.add('hidden'); $('tooFast').classList.add('hidden');
  $('start').classList.remove('hidden');
}
$('orb').onclick = showMainMenu;
$('avatar').onclick = showProfile;
$('bagChip').onclick = showBag;
$('nearby').onclick = showNearbyInfo;
$('chapChip').onclick = () => chapterOpen() || save.level >= LEVELS.length ? (save.level >= LEVELS.length ? showFinal() : showNearbyInfo()) : showLocked();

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
  const real = S.medan.local;
  // Latar: peta nyata (bila ada) atau rumput bergaya
  PT.drawTerrain(ctx, real, (p) => toScreen(v, p), v.ppm, W, H);
  const span = Math.max(W, H) / v.ppm;
  if (real) PT.dimOutside(ctx, toScreen(v, { x: 0, y: 0 }), R() * v.ppm, W, H);
  else for (const d of deco) {
    const p = { x: d.u * span * 0.6, y: d.v * span * 0.6 };
    const { sx, sy } = toScreen(v, p);
    const inside = Math.hypot(p.x, p.y) < R();
    if (d.k < 0.55) { ctx.fillStyle = 'rgba(40,110,50,.25)'; ctx.beginPath(); ctx.ellipse(sx, sy, 6, 3, 0, 0, 7); ctx.fill(); }
    else if (!inside && d.k > 0.8) emoji(d.k > 0.93 ? '🌲' : '🌳', sx, sy, 30);
    else if (inside && d.k > 0.9) emoji('🌼', sx, sy, 14);
  }
  // Area bermain
  const c0 = toScreen(v, { x: 0, y: 0 });
  ctx.fillStyle = real ? 'rgba(255,255,220,.08)' : 'rgba(255,255,220,.25)';
  ctx.beginPath(); ctx.arc(c0.sx, c0.sy, R() * v.ppm, 0, 7); ctx.fill();
  ctx.setLineDash([14, 10]); ctx.lineWidth = 5; ctx.strokeStyle = '#ffd54a';
  ctx.beginPath(); ctx.arc(c0.sx, c0.sy, R() * v.ppm, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  emoji('⛺', c0.sx, c0.sy, 30);
  ctx.fillStyle = '#1f4d2c'; ctx.font = 'bold 12px system-ui'; ctx.fillText('Pos', c0.sx, c0.sy + 24);

  // Pos Hijau (selalu terlihat)
  for (const st of save.stations || []) {
    const { sx, sy } = toScreen(v, st), u = stationUsed(st);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(sx, sy + 18, 12, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a5232'; ctx.fillRect(sx - 2, sy - 4, 4, 22);
    ctx.save(); ctx.translate(sx, sy - 10); ctx.scale(Math.cos(t / 500), 1);
    ctx.fillStyle = u ? '#8a7ab8' : '#1fb5a0'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    emoji('🌿', sx, sy - 10, 14);
  }
  const sp = spawn();
  if (sp && S.hasFix) {
    // Sampah
    for (const it of S.items) {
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
  // Titik aman guru (hanya tampak saat guru menyunting)
  if (S.editSafe) {
    for (const p of safeLocal()) {
      const { sx, sy } = toScreen(v, p);
      ctx.fillStyle = 'rgba(30,136,229,.25)'; ctx.beginPath(); ctx.arc(sx, sy, 14, 0, 7); ctx.fill();
      ctx.fillStyle = '#1e88e5'; ctx.beginPath(); ctx.arc(sx, sy, 7, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }
  if (real) PT.drawAttribution(ctx, MD.ATTR, W, H);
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
  if (S.editSafe) { editSafeTap(p, v); return; }
  for (const st of save.stations || []) {
    const s2 = toScreen(v, st);
    if (Math.hypot(s2.sx - e.clientX, s2.sy + 10 - e.clientY) < 30) {
      const d = Math.hypot(st.x - S.P.x, st.y - S.P.y);
      if (d <= reach() + 2) { openStation(st); return; }
      toast(`Pos Hijau masih ${Math.round(d)} m lagi.`);
      if (S.mode === 'demo') S.target = { x: st.x, y: st.y };
      return;
    }
  }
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
  if (S.calm) drawCalm();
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
      if (demoMove(dx / d * step, dy / d * step)) { addWalkDemo(step); S.heading = Math.atan2(dx, dy); S.walking = true; S.walkPhase += dt * 10; }
      else { S.target = null; wallSay(); }
    } else S.target = null;
  }
  if (S.mode === 'demo' && S.maju && !S.modal) {
    const step = 1.3 * Math.max(1, R() / 20) * dt;
    if (demoMove(Math.sin(S.yaw) * step, Math.cos(S.yaw) * step)) {
      if (Math.hypot(S.P.x, S.P.y) <= R()) addWalkDemo(step);
      S.heading = S.yaw; S.walking = true; S.walkPhase += dt * 10;
    } else wallSay();
    S.target = null;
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
  if (!S._tick || t - S._tick > 1000) { S._tick = t; updateItems(); maybeSpawnMission(); updateNearby(); }

  // Pungut sampah otomatis (butuh kantong)
  if (!out && !S.modal) {
    for (const it of S.items) {
      if (it.taken) continue;
      if (Math.hypot(it.x - S.P.x, it.y - S.P.y) <= reach() * 0.8) collectItem(it, true);
    }
  }
}
// Mode Kelas di atas peta nyata: tidak bisa menembus gedung, tembok, atau air (meluncur di sepanjang dinding)
function demoMove(dx, dy) {
  const g = grid();
  const ok = (x, y) => !g || MD.passable(g, { x, y }) || !MD.passable(g, S.P);
  if (ok(S.P.x + dx, S.P.y + dy)) { S.P.x += dx; S.P.y += dy; return true; }
  if (Math.abs(dx) > 1e-4 && ok(S.P.x + dx, S.P.y)) { S.P.x += dx; return true; }
  if (Math.abs(dy) > 1e-4 && ok(S.P.x, S.P.y + dy)) { S.P.y += dy; return true; }
  return false;
}
function wallSay() {
  if (performance.now() - S.wallWarn < 4000) return;
  S.wallWarn = performance.now();
  toast('🧱 Ada gedung, tembok, atau air di depan. Cari jalan memutar!');
}
// Mode Kelas: langkah simulasi dihitung langsung (dibulatkan per 0,5 m)
function addWalkDemo(step) {
  S.demoAcc = (S.demoAcc || 0) + step;
  if (S.demoAcc >= 0.5 && !S.out) { addWalk(S.demoAcc); S.demoAcc = 0; }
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
  $('btnView').textContent = v === 'ar' ? '🗺️' : '📷';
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
  if (hit.type === 'station') {
    if (dist <= reach() + 2) openStation(hit.ref); else toast(`Pos Hijau masih ${Math.round(dist)} m lagi.`);
    return;
  }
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

function collectItem(it, auto = false) {
  if (it.taken) return;
  if (save.bags <= 0) {
    if (!auto || performance.now() - S.bagWarn > 10000) {
      S.bagWarn = performance.now();
      toast('🛍️ Kantongmu habis! Isi lagi di 🌿 Pos Hijau.', 3500);
      $('bagChip').classList.remove('empty'); void $('bagChip').offsetWidth; $('bagChip').classList.add('empty');
    }
    return;
  }
  it.taken = true; save.items++; save.bags--; persist(); updateHUD();
  const hit = S.objs.find(o => o.ref === it), sx = hit ? hit.x : W / 2, sy = hit ? hit.y : H / 2, t0 = performance.now();
  gainXP(PG.XP.pickup, { x: sx, y: sy - 30 }, '♻️');
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; S.sparks.push({ x: sx, y: sy, vx: Math.cos(a), vy: Math.sin(a), t0, ch: k % 2 ? '✨' : '⭐' }); }
  if (navigator.vibrate) navigator.vibrate(40);
  toast(`♻️ ${ITEMS[it.k].name} dipungut! (sisa ${save.bags} kantong)`);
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
  for (const it of S.items) if (!it.taken && isRevealed(it)) list.push({ type: 'item', ref: it });
  for (const st of save.stations || []) list.push({ type: 'station', ref: st });
  for (const o of list) {
    o.d = Math.hypot(o.ref.x - S.P.x, o.ref.y - S.P.y);
    o.rel = wrap(Math.atan2(o.ref.x - S.P.x, o.ref.y - S.P.y) - S.yaw);
  }
  list.sort((a, b) => b.d - a.d);
  const tanH = Math.tan(HFOV / 2);
  for (const o of list) {
    const isM = o.type === 'mission';
    if (Math.abs(o.rel) > HFOV / 2 + 0.15) continue;
    if (o.type === 'station') {
      const x = W / 2 + Math.tan(o.rel) / Math.tan(HFOV / 2) * W / 2, y = projY(Math.atan2(0.2, Math.max(o.d, 1.5)));
      const sz = Math.max(30, Math.min(90, 160 / (1 + o.d * 0.15)));
      ctx.fillStyle = stationUsed(o.ref) ? 'rgba(138,122,184,.9)' : 'rgba(31,181,160,.9)';
      ctx.beginPath(); ctx.arc(x, y, sz / 2, 0, 7); ctx.fill(); emoji('🌿', x, y, sz * 0.5);
      S.objs.push({ x, y, r: Math.max(36, sz * 0.6), type: 'station', ref: o.ref });
      continue;
    }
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
const objKey = (r) => r.id || r.uid || `s${r.x.toFixed(2)},${r.y.toFixed(2)}`;
function isRevealed(r) { return !!S.revealed[objKey(r)]; }

// Lacak benda yang sudah dekat (muncul) + petunjuk Uhu tanpa arah
function updateReveal(t) {
  const sp = spawn(); if (!sp || S.out) return;
  const rr = revealR();
  let nearestHidden = Infinity;
  for (const o of [...sp.missions.filter(m => !save.done[m.id]), ...S.items.filter(i => !i.taken)]) {
    const key = objKey(o), d = Math.hypot(o.x - S.P.x, o.y - S.P.y);
    if (!S.revealed[key] && d <= rr) {
      S.revealed[key] = t;
      if (o.id) {
        const c = challengeById(o.id);
        if (!save.seen[o.id]) { save.seen[o.id] = 1; gainXP(PG.XP.discover, { x: W / 2, y: H * 0.35 }, '👀'); }
        updateNearby();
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
    for (const it of S.items) if (!it.taken && isRevealed(it))
      list.push({ key: objKey(it), kind: 'item', ref: it, near: Math.hypot(it.x - S.P.x, it.y - S.P.y) <= reach() * 1.6 });
  }
  if (S.hasFix) (save.stations || []).forEach((st, i) => {
    const d = Math.hypot(st.x - S.P.x, st.y - S.P.y);
    if (d < R() * 2.2) list.push({ key: 'st' + i, kind: 'station', ref: st, near: d <= reach() + 2, used: stationUsed(st) });
  });
  if (!S.modal || !S.w3drawn) { S.w3 = W3.render(t, S.P, S.yaw, S.pitch, HFOV, list); S.w3drawn = true; }
  S.objs = [];
  if (!S.hasFix) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Menunggu sinyal GPS…', W / 2, H / 2);
  }
  for (const o of (S.w3 || []).slice().sort((a, b) => a.y - b.y)) {
    if (!o.vis) continue;
    const isM = o.kind === 'mission', isS = o.kind === 'station';
    const d = Math.hypot(o.ref.x - S.P.x, o.ref.y - S.P.y);
    const near = d <= (isM ? reach() : isS ? reach() + 2 : reach() * 1.6);
    if (o.pop > 0.9) {
      const label = isS ? (stationUsed(o.ref) ? 'Pos Hijau · mengisi ulang' : near ? 'Pos Hijau · ketuk!' : `Pos Hijau · ${Math.round(d)} m`)
        : near ? (isM ? 'Ketuk aku!' : 'Ketuk untuk pungut') : (isM ? `${challengeById(o.ref.id).name} · ${Math.round(d)} m` : `${Math.round(d)} m`);
      ctx.font = `bold ${isM ? 14 : 12}px system-ui`;
      const tw = ctx.measureText(label).width + 16, ly = Math.min(H - 150, o.base + 8);
      const lx = Math.max(tw / 2 + 6, Math.min(W - tw / 2 - 6, o.x));
      ctx.fillStyle = near ? 'rgba(255,215,0,.95)' : 'rgba(0,0,0,.55)';
      ctx.beginPath(); ctx.roundRect(lx - tw / 2, ly, tw, 22, 11); ctx.fill();
      ctx.fillStyle = near ? '#3a2a00' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, lx, ly + 11);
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
  const c = $('radar'), dpr = Math.min(window.devicePixelRatio || 1, 2), sz = 110;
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
  PT.drawRadarTerrain(rctx, S.medan.local, toR, sc);
  rctx.setLineDash([5, 4]); rctx.strokeStyle = '#ffd54a'; rctx.lineWidth = 2;
  rctx.beginPath(); rctx.arc(a.x, a.y, R() * sc, 0, 7); rctx.stroke(); rctx.setLineDash([]);
  // sudut pandang kamera
  rctx.fillStyle = 'rgba(255,255,255,.15)'; rctx.beginPath(); rctx.moveTo(cx, cy);
  rctx.arc(cx, cy, rad, -Math.PI / 2 - HFOV / 2, -Math.PI / 2 + HFOV / 2); rctx.fill();
  const sp = spawn();
  if (sp && S.hasFix) {
    for (const st of save.stations || []) { const q = toR(st); rctx.fillStyle = stationUsed(st) ? '#b7a8e8' : '#3fe0c5'; rctx.fillRect(q.x - 4, q.y - 4, 8, 8); rctx.strokeStyle = '#fff'; rctx.lineWidth = 1.5; rctx.strokeRect(q.x - 4, q.y - 4, 8, 8); }
    for (const it of S.items) if (!it.taken && isRevealed(it)) { const q = toR(it); rctx.fillStyle = '#9fe6ff'; rctx.beginPath(); rctx.arc(q.x, q.y, 3, 0, 7); rctx.fill(); }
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
  rctx.fillStyle = '#fff'; rctx.font = 'bold 10px system-ui'; rctx.textAlign = 'center'; rctx.fillText('peta', cx, sz - 9);
}

requestAnimationFrame(loop);

if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__AGN = { S, get save() { return save; }, LEVELS, view, MD, spot };
