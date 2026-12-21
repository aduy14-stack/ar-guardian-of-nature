// AR Guardian of Nature – Jelajah (gaya "jalan lalu temukan misi")
// Peta + GPS (atau Mode Kelas tanpa GPS), titik misi di sekitar pemain,
// dekati -> temukan (bisa lewat kamera) -> kerjakan tantangan akhlak.
import { LEVELS } from './levels.js';
import { DALIL } from './dalil.js';
import * as PG from './progres.js';
import { JURNAL } from './jurnal.js';
import { drawMap, mapView } from './map2d.js';

// Lapisan 3D (three.js). Bila WebGL tidak ada, game kembali ke tampilan emoji 2D.
let W3 = null, owlStage = null, prevStage = null, prevCanvas = null, mod3d = null;
try {
  mod3d = await import('./world3d.js');
  W3 = mod3d.createWorld(document.getElementById('gl3d'));
  owlStage = mod3d.createStage(document.getElementById('owl3d'), 64, 64, { fov: 30, cam: [0, 1.3, 2.7], look: [0, 1.2, 0] });
  owlStage.set(mod3d.buildOwl());
  document.getElementById('owl3d').classList.remove('hidden');
  document.getElementById('owlSvg').classList.add('hidden');
} catch (e) { console.warn('3D tidak tersedia, pakai tampilan 2D', e); W3 = null; }

const $ = (id) => document.getElementById(id);
const canvas = $('map');
const ctx = canvas.getContext('2d');
const SAVE_KEY = 'agn_jelajah_v1';
const CHAP_IC = ['bird', 'sprout', 'droplets', 'heart-handshake', 'shield-check']; // ikon lencana tiap bab
const ITEMS = [
  { icon: '🥤', name: 'Gelas plastik' }, { icon: '🛍️', name: 'Kantong plastik' },
  { icon: '🥫', name: 'Kaleng bekas' }, { icon: '🍃', name: 'Daun kering' }, { icon: '🧴', name: 'Botol plastik' },
];

// ---------- Simpanan ----------
// level = bab misi yang sedang dikerjakan (indeks LEVELS); xp/plv = level pemain
const defaults = () => ({ ver: 2, voice: true, radius: 30, level: 0, done: {}, points: 0, items: 0, base: null, spawns: {}, intro: {},
  xp: 0, bags: PG.BAG_START, walked: 0, stations: null, seen: {}, plv: 1, visits: 0,
  side: {}, refl: {}, acts: {}, itemsBy: {}, questMin: false });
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
$('btnGPS').addEventListener('click', () => startGame('gps'));
$('btnDemo').addEventListener('click', () => startGame('demo'));

async function startGame(mode) {
  S.mode = mode;
  S.view = 'ar';
  document.body.classList.toggle('demo', mode === 'demo');
  requestOrientation();
  startCam(); // kamera menyala sejak awal (tidak ditunggu)
  $('start').classList.add('hidden');
  $('hud').classList.remove('hidden');
  resize();
  if (mode === 'demo') {
    S.P = { x: 0, y: -R() * 0.15 }; S.hasFix = true; S.acc = 0;
    setGps('Kelas', 3, 'Mode Kelas: putar badan, lalu tahan tombol Maju untuk berjalan.');
    ensureSpawns();
  } else {
    S.hasFix = false;
    setGps('Mencari…', 0, 'Mencari sinyal GPS… tunggu di tempat terbuka.', true);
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
  setGps('Mati', 0, 'GPS tidak tersedia.');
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
    if (accuracy > 40) { setGps(`±${Math.round(accuracy)} m`, 1, `Sinyal GPS masih lemah (±${Math.round(accuracy)} m)… tunggu sebentar.`, true); return; }
    save.base = { lat, lon, t: Date.now() }; save.spawns = {}; save.stations = null; persist();
  } else if (!S.hasFix) {
    // Lanjutkan Pos lama hanya bila masih dekat; jika jauh, buat Pos baru di sini
    const p = toLocal(lat, lon);
    if (Math.hypot(p.x, p.y) > R() * 1.5 && accuracy <= 40) { save.base = { lat, lon, t: Date.now() }; save.spawns = {}; save.stations = null; persist(); }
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
  if (accuracy > 25) setGps(`±${Math.round(accuracy)} m`, 1, `GPS lemah (±${Math.round(accuracy)} m). Cari tempat terbuka.`);
  else setGps(`±${Math.round(accuracy)} m`, accuracy > 12 ? 2 : 3);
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
  if (S.walkXpAcc >= PG.WALK_XP_EVERY) { S.walkXpAcc -= PG.WALK_XP_EVERY; gainXP(PG.XP.walk); }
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
  if (got && !quiet) floatText(`+${got} kantong`, at && at.x, (at && at.y != null ? at.y : H * 0.45) + 34, 'bag');
  return got;
}
function showLevelUp() {
  const lv = S.pendingLevelUp; S.pendingLevelUp = 0;
  if (!lv) return;
  const bags = addBags(PG.BAG_LEVELUP, null, true);
  const opens = PG.CHAPTER_GATE.indexOf(lv);
  const unlock = opens > 0 && save.level === opens && save.level < LEVELS.length;
  const el = document.createElement('div'); el.id = 'levelUp';
  el.innerHTML = `<div class="rays"></div><div class="num">${lv}</div><small>NAIK LEVEL</small><h1>${PG.levelTitle(lv)}</h1>
    <p>Kerja bagus, Penjaga! Terus jelajahi dan jaga alam di sekitarmu.</p>
    <div class="chipRow"><span class="chip bag">${ic('shopping-bag', 'xs')} +${bags} kantong</span>${unlock ? `<span class="chip lock">${ic('lock', 'xs')} Bab ${LEVELS[opens].id} terbuka: ${LEVELS[opens].nameId}</span>` : ''}</div>
    ${unlock ? '<p>Bab baru terbuka! Misi-misinya akan muncul saat kamu menjelajah.</p>' : ''}
    <button class="btn emas" id="luOk">Lanjut</button>`;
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
const ic = (n, cls = '') => `<svg class="ic ${cls}"><use href="#i-${n}"/></svg>`;
const THUMB = (id) => `thumbs/${id}.webp`;
const thumbImgs = {};
const thumbImg = (id) => { if (!thumbImgs[id]) { thumbImgs[id] = new Image(); thumbImgs[id].src = THUMB(id); } return thumbImgs[id]; };
const starsHTML = (n) => `<span class="stars" aria-label="${n} dari 3 bintang">${[0, 1, 2].map(i => ic('star', i < n ? 'on' : '')).join('')}</span>`;
const totalStars = () => Object.values(save.done).reduce((a, d) => a + PG.missionStars(d), 0);
// Status GPS: teks pendek di chip, petunjuk panjang sebentar di bawah kompas
let gpsHintT = 0;
function setGps(short, q, hint, stay = false) {
  $('gpsTxt').textContent = short; $('gpsChip').dataset.q = q;
  if (hint && hint !== S._gpsHint) {
    S._gpsHint = hint; $('gpsInfo').textContent = hint; $('gpsInfo').classList.remove('hidden');
    clearTimeout(gpsHintT); if (!stay) gpsHintT = setTimeout(() => $('gpsInfo').classList.add('hidden'), 6000);
  } else if (!hint) { S._gpsHint = null; if (!stay) { clearTimeout(gpsHintT); gpsHintT = setTimeout(() => $('gpsInfo').classList.add('hidden'), 1500); } }
}
function updateHUD() {
  const L = PG.levelInfo(save.xp);
  $('lvBadge').textContent = L.lv; $('lvNum').textContent = L.lv;
  $('plTitle').textContent = PG.levelTitle(L.lv);
  $('xpRing').style.strokeDashoffset = (119.4 * (1 - L.frac)).toFixed(1);
  $('xpBar').style.width = (L.frac * 100).toFixed(1) + '%';
  $('xpTxt').textContent = L.next ? `${L.have} / ${L.need} XP` : `${save.xp} XP · maks`;
  $('starN').textContent = totalStars();
  $('bagN').textContent = save.bags;
  $('bagChip').classList.toggle('empty', save.bags === 0);
  updateNearby();
}
// Panel misi aktif: bab, tujuan sekarang, siluet 3 submisi (tanpa arah; titik = perkiraan jarak)
function updateNearby() {
  const sp = spawn(), lv = level(), fin = save.level >= LEVELS.length;
  let chap, title, hint, slots = '', walk = null;
  if (fin) { chap = 'Semua bab tamat'; title = 'Penjaga Alam sejati!'; hint = `${save.items} sampah dipungut. Terus jaga lingkunganmu.`; }
  else {
    chap = `Bab ${lv.id} · ${lv.nameId}`;
    if (!chapterOpen()) {
      const need = PG.gateXp(save.level) - save.xp;
      title = `Terkunci sampai Level ${PG.CHAPTER_GATE[save.level]}`;
      hint = `Kumpulkan ${need} XP lagi: pungut sampah, kunjungi Pos Hijau, dan berjalan.`;
      slots = lv.challenges.map(c => `<div class="qs sil"><img src="${THUMB(c.id)}" alt="">${'<span class="tag">' + ic('lock', 'xs') + '</span>'}</div>`).join('');
    } else {
      slots = lv.challenges.map((c, i) => {
        if (save.done[c.id]) return `<div class="qs done" title="${c.name}"><img src="${THUMB(c.id)}" alt="${c.name}"><span class="tag">${ic('check', 'xs')}</span></div>`;
        const m = sp && sp.missions[i];
        if (!m) return '<div class="qs"><span class="q">?</span></div>';
        if (isRevealed(m)) return `<div class="qs seen" title="${c.name}"><img src="${THUMB(c.id)}" alt="${c.name}"><span class="tag">${ic('eye', 'xs')}</span></div>`;
        const d = S.hasFix ? Math.hypot(m.x - S.P.x, m.y - S.P.y) : 99;
        const steps = d < R() * 0.35 ? 1 : d < R() * 0.7 ? 2 : 3;
        return `<div class="qs sil" title="Tersembunyi"><img src="${THUMB(c.id)}" alt=""><span class="steps">${'<i></i>'.repeat(steps)}</span></div>`;
      }).join('');
      const act = activeMission(), nDone = lv.challenges.filter(c => save.done[c.id]).length;
      if (act) {
        const c = challengeById(act.id);
        if (isRevealed(act)) {
          const d = Math.hypot(act.x - S.P.x, act.y - S.P.y);
          title = c.name; hint = d <= reach() ? 'Kamu sudah dekat. Ketuk tombol Bantu.' : `Ada di dekatmu, ±${Math.round(d)} m. Cari dengan kamera.`;
        } else { title = 'Ada yang butuh bantuan'; hint = 'Jelajahi pelan-pelan. Titik emas = perkiraan jarak (1 dekat, 3 jauh).'; }
      } else if (sp && sp.missions.length < 3) {
        const need = needWalk(), have = Math.min(need, sp.walk || 0);
        const wait = Math.max(0, Math.ceil((sp.readyAt - Date.now()) / 1000));
        title = `Submisi ${nDone + 1} dari 3`;
        hint = have < need ? `Jelajahi ${Math.ceil(need - have)} m lagi agar misi muncul.` : wait > 0 ? `Misi muncul dalam ±${wait} detik.` : 'Sebentar lagi…';
        walk = have / need;
      } else { title = 'Bab selesai'; hint = 'Buka Buku Misi untuk lencanamu.'; }
    }
  }
  const html = chap + '|' + title + '|' + hint + '|' + slots + '|' + (walk == null ? '' : walk.toFixed(2));
  if (S._nbHtml === html) return;
  S._nbHtml = html;
  $('questChap').textContent = chap; $('questTitle').textContent = title; $('questHint').textContent = hint;
  $('questSlots').innerHTML = slots;
  $('questWalk').classList.toggle('hidden', walk == null);
  if (walk != null) $('questWalk').firstElementChild.style.width = (walk * 100).toFixed(0) + '%';
  if (S.view === 'map') updateMapLegend();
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
  $('panel').classList.toggle('full', !!opts.full);
  hideAct();
  $('screen').classList.remove('hidden');
  $('screen').classList.toggle('cam', S.camOn && S.view === 'ar');
  $('panel').scrollTop = 0;
}
// Halaman penuh (Buku Misi, Jurnal, Inventori, Laporan): kepala + tab + isi
function showPage(kicker, title, tabs, body, onBack = closePanel) {
  showPanel(`<div class="pgTop"><div class="pgHead"><button class="back" id="pgBack" aria-label="Kembali">${ic('chevron-left')}</button>
      <div class="ttl"><small>${kicker}</small><b>${title}</b></div></div>
    ${tabs ? `<div class="tabs">${tabs}</div>` : ''}</div><div class="pgBody">${body}</div>`, { full: true });
  $('pgBack').onclick = onBack;
}
const tabsHTML = (list, on) => list.map(([k, t]) => `<button data-tab="${k}" class="${k === on ? 'on' : ''}">${t}</button>`).join('');
function bindTabs(fn) { document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => fn(b.dataset.tab)); }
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
  showPanel(`<div class="found"><img class="itm" src="${THUMB(JURNAL[save.level].gambar)}" alt=""></div>
    <h2>Bab ${lv.id}: ${lv.nameId}</h2>
    <div class="chipRow"><span class="chip">${ic('scroll-text', 'xs')} 3 submisi bertahap</span><span class="chip">${ic('footprints', 'xs')} ±${Math.round(PG.walkNeed(R()))} m per misi</span><span class="chip xp">${ic('star', 'xs')} s.d. ${PG.XP.mission + PG.XP.firstTry + PG.XP.calm[2] + PG.XP.discover} XP/misi</span></div>
    <p style="text-align:center"><b>Fokus:</b> ${lv.focus}</p>
    <div class="owlRow"><span class="mini"></span><div><b>Uhu:</b> ${say}</div></div>
    <div class="box aman">${ic('shield-check')}<div>${lv.safety}</div></div>
    <button class="listen" id="lsn">${ic('volume-2', 'sm')} Dengarkan Uhu</button>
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
    <div class="owlRow"><span class="mini"></span><div><b>Uhu:</b> Hewan dan orang yang butuh bantuan perlu didekati dengan tenang. Ketuk <b>saat lingkaran hijau sekecil mungkin</b>.</div></div>
    <div class="row">
      <button class="btn kedua" id="later">Nanti saja</button>
      <button class="btn utama" id="help">${ic('hand-heart')} Dekati dengan tenang</button>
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
    setTimeout(() => showChallenge(c, save.done[c.id] ? 0 : PG.XP.calm[r], r), 900);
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

function showChallenge(c, calmXp = 0, calmR = -1) {
  let tries = 0;
  const opts = shuffle(c.options);
  speak(c.situation);
  showPanel(`<h2>${c.name}</h2>
    <p>${c.situation}</p>
    <button class="listen" id="lsn">${ic('volume-2', 'sm')} Dengarkan</button>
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
        save.done[c.id] = { tries: tries + 1, t: Date.now(), calm: calmR };
        const sp = spawn(); if (sp) { sp.walk = 0; sp.readyAt = Date.now() + PG.MISSION_WAIT; }
        persist();
      } else { save.done[c.id].redo = tries + 1; persist(); }
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      const D = DALIL[c.id];
      const intro = D ? (D.jenis === 'Hadis' ? 'Rasulullah saw. bersabda' : 'Allah swt. berfirman') : '';
      const sayOk = `MasyaAllah, tepat! ${c.lesson}` + (D ? ` ${intro}: ${D.arti} ${D.sumber.replace('QS.', 'Quran surat').replace('HR.', 'Hadis riwayat')}. ${D.jelas}` : '');
      speak(sayOk);
      showPanel(`<div class="found"><img class="itm" src="${THUMB(c.id)}" alt="${c.name}"></div>
        <h2>MasyaAllah, tepat!</h2>
        <div class="chipRow">${starsHTML(PG.missionStars(save.done[c.id]))}</div>
        ${first ? `<div class="chipRow"><span class="chip xp">${ic('star', 'xs')} +${PG.XP.mission} misi</span>${tries === 0 ? `<span class="chip xp">${ic('target', 'xs')} +${PG.XP.firstTry} tepat pertama</span>` : ''}${calmXp ? `<span class="chip xp">${ic('hand-heart', 'xs')} +${calmXp} tenang</span>` : ''}</div>` : ''}
        <div class="box ok">${ic('circle-check')}<div>${o.t}</div></div>
        <p>${c.lesson}</p>
        ${D ? `<div class="dalil"><div class="jenis">${ic('book-open', 'sm')} Dalil · ${D.jenis}</div>
          <div class="arab" lang="ar">${D.arab}</div>
          <div class="arti">“${D.arti}”</div>
          <div class="sumber">(${D.sumber})</div>
          <div class="owlRow"><span class="mini"></span><div><b>Penjelasan Uhu:</b> ${D.jelas}</div></div></div>` : ''}
        <button class="listen" id="lsn2">${ic('volume-2', 'sm')} Dengarkan penjelasan</button>
        <div class="box aman">${ic('shield-check')}<div><b>Tetap aman:</b> ${c.safety}</div></div>
        <div class="box diskusi">${ic('message-circle')}<div><b>Diskusikan:</b> ${c.discuss}</div></div>
        <p class="verif">${ic('info', 'xs')} Dalil tersimpan di Jurnal Belajar. Mohon diperiksa guru PAI.</p>
        <button class="btn utama" id="next">${S.replay ? 'Kembali' : 'Lanjut menjelajah'}</button>`);
      $('lsn2').onclick = () => speak(sayOk, true);
      if (xpGot) setTimeout(() => gainXP(xpGot, { x: W / 2, y: H * 0.3 }), 300);
      $('next').onclick = () => { stopSpeak(); if (S.replay) { const back = S.replay; S.replay = null; back(); } else afterChallenge(); };
    } else {
      tries++;
      btn.classList.add('salah'); btn.disabled = true;
      $('fb').innerHTML = `<div class="box fb">${ic('info')}<div><b>Uhu:</b> ${o.fb} <br><b>Coba pilih lagi.</b></div></div>`;
      speak(o.fb + ' Coba pilih lagi.');
    }
  });
}

function afterChallenge() {
  const lv = level();
  if (lv.challenges.every(c => save.done[c.id])) {
    const bags = addBags(PG.BAG_CHAPTER, null, true);
    showPanel(`<div class="medal" style="border:0;background:none"><div class="em" style="width:96px;height:96px">${ic(CHAP_IC[save.level], 'xl')}</div></div>
      <h2>Lencana baru: ${lv.badge.name}!</h2>
      <p style="text-align:center">Kamu menyelesaikan Bab ${lv.id}: <b>${lv.nameId}</b>.</p>
      <div class="chipRow"><span class="chip xp">${ic('star', 'xs')} +${PG.XP.chapter} XP bab</span><span class="chip bag">${ic('shopping-bag', 'xs')} +${bags} kantong</span></div>
      <div class="box ok">${ic('sprout')}<div><b>Aksi nyata minggu ini:</b> ${lv.action} Centang di Jurnal Belajar setelah kamu melakukannya.</div></div>
      ${(speak(`Hebat! Kamu mendapat lencana ${lv.badge.name}. Aksi nyata minggu ini: ${lv.action}`), '')}
      <button class="btn utama" id="nextLv">${save.level + 1 < LEVELS.length ? 'Lanjut' : 'Lihat hasil akhir'}</button>`);
    setTimeout(() => gainXP(PG.XP.chapter, { x: W / 2, y: H * 0.3 }), 300);
    $('nextLv').onclick = () => {
      save.level++; persist();
      closePanel();
      ensureSpawns(); updateHUD(); maybeLevelIntro();
    };
  } else {
    closePanel();
    toast('Bagus! Terus menjelajah, submisi berikutnya akan muncul.');
  }
}

// Bab berikutnya belum terbuka: jelaskan cara mengumpulkan XP
function showLocked() {
  const lv = level(), need = PG.gateXp(save.level) - save.xp;
  showPanel(`<div class="found"><img class="itm" style="filter:grayscale(1) opacity(.6)" src="${THUMB(JURNAL[save.level].gambar)}" alt=""></div>
    <h2>Bab ${lv.id}: ${lv.nameId}</h2>
    <p style="text-align:center">Bab ini terbuka di <b>Level ${PG.CHAPTER_GATE[save.level]}</b>. Kamu butuh <b>${need} XP</b> lagi.</p>
    <div class="stats">
      <div class="stat"><b>+${PG.XP.pickup}</b><small>${ic('recycle', 'xs')} pungut sampah</small></div>
      <div class="stat"><b>+${PG.XP.station}</b><small>${ic('tent-tree', 'xs')} kunjungi Pos Hijau</small></div>
      <div class="stat"><b>+${PG.XP.walk}</b><small>${ic('footprints', 'xs')} tiap ${PG.WALK_XP_EVERY} m berjalan</small></div>
      <div class="stat"><b>${PG.SIDE_QUESTS.filter(q => !save.side[q.id]).length}</b><small>${ic('scroll-text', 'xs')} misi sampingan</small></div>
    </div>
    <div class="owlRow"><span class="mini"></span><div><b>Uhu:</b> Sambil menunggu, ayo bersihkan area bermain dan selesaikan misi sampingan! Kalau kantongmu habis, isi lagi di Pos Hijau.</div></div>
    <button class="btn utama" id="ok">Ayo jelajah!</button>`);
  $('ok').onclick = closePanel;
}

function showFinal() {
  showPanel(`<div class="medal" style="border:0;background:none"><div class="em" style="width:96px;height:96px">${ic('trophy', 'xl')}</div></div>
    <h2>Kamu Penjaga Alam sejati!</h2>
    <p style="text-align:center">Semua 5 bab dan 15 misi selesai.</p>
    <div class="stats">
      <div class="stat"><b>Lv ${PG.levelInfo(save.xp).lv}</b><small>${save.xp} XP</small></div>
      <div class="stat"><b>${totalStars()}</b><small>bintang dari 45</small></div>
      <div class="stat"><b>${save.items}</b><small>sampah dipungut</small></div>
      <div class="stat"><b>${Math.round(save.walked)} m</b><small>dijelajahi</small></div>
    </div>
    <p>Ingat: akhlak mulia kepada hewan, tumbuhan, air, sesama, dan bumi adalah amal yang terus berlanjut.</p>
    <button class="btn utama" id="keep">Terus menjelajah</button>
    <button class="btn kedua" id="rep">${ic('chart-column')} Lihat Laporan Belajar</button>
    <button class="btn kedua" id="again">Main lagi dari awal</button>`);
  $('keep').onclick = closePanel;
  $('rep').onclick = () => showReport();
  $('again').onclick = () => { if (confirm('Mulai lagi dari awal? Semua progres akan dihapus.')) { resetProgress(); closePanel(); maybeLevelIntro(); } };
}

function showProfile() {
  const L = PG.levelInfo(save.xp);
  showPanel(`<button class="closeX" id="ok" aria-label="Tutup">${ic('x')}</button>
    <div class="prof"><div class="bigLv">${L.lv}</div><div style="flex:1">
      <small class="kicker">Gelar</small>
      <div style="font-weight:700;font-size:19px;color:var(--forest)">${PG.levelTitle(L.lv)}</div>
      <div class="xpbar"><i style="width:${(L.frac * 100).toFixed(1)}%"></i></div>
      <small class="meta">${L.next ? `${L.have} / ${L.need} XP menuju Level ${L.lv + 1}` : 'Level tertinggi!'}</small></div></div>
    <div class="stats">
      <div class="stat"><b>${save.xp}</b><small>total XP</small></div>
      <div class="stat"><b>${totalStars()}/45</b><small>bintang</small></div>
      <div class="stat"><b>${Object.keys(save.done).length}/15</b><small>misi selesai</small></div>
      <div class="stat"><b>${Math.round(save.walked)} m</b><small>dijelajahi</small></div>
    </div>
    <div class="row"><button class="btn kedua" id="pInv">${ic('backpack')} Inventori</button><button class="btn kedua" id="pRep">${ic('chart-column')} Laporan</button></div>`);
  $('ok').onclick = closePanel;
  $('pInv').onclick = () => showInventory('badge', closePanel);
  $('pRep').onclick = () => showReport(closePanel);
}
function showBag() {
  showPanel(`<button class="closeX" id="ok" aria-label="Tutup">${ic('x')}</button><h2>Kantong sampah</h2>
    <div class="stats">
      <div class="stat"><b>${save.bags}/${PG.BAG_MAX}</b><small>kantong</small></div>
      <div class="stat"><b>${save.items}</b><small>sampah dipungut</small></div>
    </div>
    <p>Setiap memungut sampah memakai 1 kantong. Isi lagi di <b>Pos Hijau</b> (+${PG.BAG_STATION}), saat naik level (+${PG.BAG_LEVELUP}), saat menyelesaikan bab (+${PG.BAG_CHAPTER}), atau dari hadiah misi sampingan.</p>
    <button class="btn kedua" id="inv">${ic('backpack')} Lihat benda yang ditemukan</button>`);
  $('ok').onclick = closePanel;
  $('inv').onclick = () => showInventory('item', closePanel);
}
function showMainMenu() {
  const items = [['mmB', 'scroll-text', 'Buku Misi'], ['mmJ', 'book-open', 'Jurnal'], ['mmI', 'backpack', 'Inventori'], ['mmR', 'chart-column', 'Laporan'],
    ['mmP', 'user-round', 'Profil'], ['mmS', 'settings', 'Pengaturan']];
  showPanel(`<button class="closeX" id="ok" aria-label="Tutup">${ic('x')}</button><h2>Menu</h2>
    <div class="menuGrid">${items.map(([id, i, t]) => `<button class="mItem" id="${id}"><span>${ic(i)}</span>${t}</button>`).join('')}</div>`);
  const back = showMainMenu;
  $('mmB').onclick = () => showMissionBook('main', back); $('mmJ').onclick = () => showJournal(save.level >= LEVELS.length ? 0 : save.level, back);
  $('mmI').onclick = () => showInventory('badge', back); $('mmR').onclick = () => showReport(back);
  $('mmP').onclick = showProfile; $('mmS').onclick = showMenu;
  $('ok').onclick = closePanel;
}

// ---------- Buku Misi ----------
function missionState(L, c, i) {
  if (save.done[c.id]) return 'done';
  if (L > save.level || (L === save.level && !chapterOpen())) return 'lock';
  if (L < save.level) return 'done';
  const sp = save.spawns[L], m = sp && sp.missions[i];
  if (!m) return 'wait';
  return isRevealed(m) ? 'near' : 'hidden';
}
const STATE_TXT = { done: ['ok', 'Selesai'], lock: ['', 'Terkunci'], wait: ['', 'Belum muncul'], hidden: ['act', 'Tersembunyi'], near: ['act', 'Di dekatmu'] };
function showMissionBook(tab = 'main', onBack = closePanel, openId = null) {
  const back = () => showMissionBook(tab, onBack);
  let body = '';
  if (tab === 'main') {
    body = LEVELS.map((lv, L) => {
      const n = lv.challenges.filter(c => save.done[c.id]).length, locked = L > save.level || (L === save.level && !chapterOpen());
      const cur = L === save.level, J = JURNAL[L];
      const stars = lv.challenges.reduce((a, c) => a + PG.missionStars(save.done[c.id]), 0);
      return `<div class="kartu" id="ch${L}">
        <div class="mCard"><div class="thumb ${locked ? 'lock' : ''}"><img src="${THUMB(J.gambar)}" alt=""></div>
          <div class="info"><small>Misi utama · Bab ${lv.id}${cur && !locked ? ' · aktif' : ''}</small><b>${lv.nameId}</b>
            <div class="pbar"><i style="width:${n / 3 * 100}%"></i></div>
            <div class="meta">${locked ? `${ic('lock', 'xs')} Terbuka di Level ${PG.CHAPTER_GATE[L]}` : `${n}/3 submisi · ${stars}/9 bintang`}</div></div></div>
        <details class="det" ${openId && lv.challenges.some(c => c.id === openId) || (cur && !openId) ? 'open' : ''}><summary>${ic('chevron-down', 'sm chev')} Detail, tujuan, dan hadiah</summary>
          <h3>${ic('target', 'sm')} Tujuan pembelajaran</h3><ul class="goal">${J.tujuan.map(t => `<li>${t}</li>`).join('')}</ul>
          <h3>${ic('list-checks', 'sm')} Submisi</h3>
          <div class="subList">${lv.challenges.map((c, i) => {
            const st = missionState(L, c, i), [cls, txt] = STATE_TXT[st], show = st === 'done' || st === 'near' || st === 'hidden';
            return `<button class="sub2 ${st === 'wait' || st === 'lock' ? 'wait' : ''}" data-id="${c.id}" data-st="${st}"><img src="${THUMB(c.id)}" alt="">
              <span><b>${show ? c.name : 'Submisi ' + (i + 1)}</b><br>${st === 'done' ? starsHTML(PG.missionStars(save.done[c.id])) : `<small class="meta">${st === 'near' ? 'Ketuk tombol Bantu saat dekat' : st === 'hidden' ? 'Jelajahi area untuk menemukannya' : 'Muncul setelah kamu menjelajah'}</small>`}</span>
              <span class="st ${cls}">${txt}</span></button>`;
          }).join('')}</div>
          <h3>${ic('scroll-text', 'sm')} Instruksi</h3>
          <p style="font-size:13.5px">${lv.mentor}</p>
          <div class="box aman">${ic('shield-check')}<div>${lv.safety}</div></div>
          <h3>${ic('gift', 'sm')} Hadiah</h3>
          <div class="rew"><span class="chip xp">${ic('star', 'xs')} ±${PG.XP.mission + PG.XP.firstTry} XP per submisi</span><span class="chip xp">+${PG.XP.chapter} XP bab</span>
            <span class="chip bag">${ic('shopping-bag', 'xs')} +${PG.BAG_CHAPTER} kantong</span><span class="chip">${ic('award', 'xs')} Lencana ${lv.badge.name}</span></div>
        </details></div>`;
    }).join('');
  } else {
    body = `<p class="meta">Misi sampingan bisa dikerjakan kapan saja. Ketuk <b>Klaim</b> saat sudah selesai.</p>` + PG.SIDE_QUESTS.map(q => {
      const v = Math.min(q.goal, q.stat(save)), ok = v >= q.goal, claimed = save.side[q.id];
      return `<div class="kartu"><div class="mCard"><div class="thumb" style="color:var(--forest)">${ic(q.icon, 'xl')}</div>
        <div class="info"><small>Misi sampingan</small><b>${q.name}</b><div class="meta">${q.desc}</div>
          <div class="pbar gold"><i style="width:${v / q.goal * 100}%"></i></div>
          <div class="meta">${v}/${q.goal}${q.unit ? ' ' + q.unit : ''} · Hadiah ${q.xp} XP${q.bags ? ` + ${q.bags} kantong` : ''}</div></div></div>
        ${claimed ? `<div class="rew"><span class="chip bag">${ic('check', 'xs')} Hadiah sudah diklaim</span></div>` : ok ? `<button class="btn emas kecil" data-claim="${q.id}">${ic('gift', 'sm')} Klaim hadiah</button>` : ''}</div>`;
    }).join('');
  }
  const nSide = PG.SIDE_QUESTS.filter(q => !save.side[q.id] && q.stat(save) >= q.goal).length;
  showPage('Buku Misi', 'Petualangan Penjaga', tabsHTML([['main', 'Misi utama'], ['side', `Sampingan${nSide ? ' (' + nSide + ')' : ''}`]], tab), body, onBack);
  bindTabs((t) => showMissionBook(t, onBack));
  document.querySelectorAll('.sub2').forEach(b => b.onclick = () => {
    const c = challengeById(b.dataset.id), st = b.dataset.st;
    if (st === 'done') { S.replay = back; showChallenge(c); }
    else if (st === 'near') toast('Tutup buku, lalu ketuk tombol Bantu saat kamu sudah dekat.');
    else toast(st === 'lock' ? 'Bab ini belum terbuka.' : 'Submisi ini belum ditemukan. Terus jelajahi area bermain.');
  });
  document.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => {
    const q = PG.SIDE_QUESTS.find(x => x.id === b.dataset.claim);
    if (save.side[q.id] || q.stat(save) < q.goal) return;
    save.side[q.id] = Date.now(); persist();
    if (q.bags) addBags(q.bags, { x: W / 2, y: H * 0.5 });
    gainXP(q.xp, { x: W / 2, y: H * 0.4 });
    toast(`Hadiah "${q.name}" diklaim!`);
    showMissionBook('side', onBack);
  });
  if (openId) { const el = document.querySelector(`[data-id="${openId}"]`); if (el) el.scrollIntoView({ block: 'center' }); }
}

// ---------- Jurnal Belajar PAI ----------
function showJournal(ch = 0, onBack = closePanel) {
  const J = JURNAL[ch], lv = LEVELS[ch];
  const tabs = JURNAL.map((j, i) => [String(i), `${i + 1}. ${j.judul.replace('Akhlak terhadap ', '')}`]);
  const nDone = lv.challenges.filter(c => save.done[c.id]).length;
  const body = `<div class="chapHero"><img src="${THUMB(J.gambar)}" alt=""><div><small>Bab ${ch + 1} · ${lv.tp}</small><b>${J.judul}</b>
      <div style="font-size:12.5px;opacity:.85;margin-top:4px">${nDone}/3 dalil terbuka dari misi ${lv.nameId}</div></div></div>
    <h3>${ic('target', 'sm')} Tujuan</h3><ul class="goal">${J.tujuan.map(t => `<li>${t}</li>`).join('')}</ul>
    <h3>${ic('book-open', 'sm')} Materi singkat</h3>${J.materi.map(p => `<p style="font-size:14.5px">${p}</p>`).join('')}
    <button class="listen" id="jLsn">${ic('volume-2', 'sm')} Dengarkan materi</button>
    <h3>${ic('scroll-text', 'sm')} Dalil</h3>
    <p class="verif">${ic('info', 'xs')} Ayat dan hadis di jurnal ini perlu diperiksa guru PAI sebelum dipakai di kelas.</p>
    ${lv.challenges.map(c => {
      const D = DALIL[c.id];
      if (!D) return '';
      if (!save.done[c.id]) return `<div class="dalil lock">${ic('lock', 'sm')}<div>Selesaikan misi <b>${missionState(ch, c, lv.challenges.indexOf(c)) === 'lock' || missionState(ch, c, lv.challenges.indexOf(c)) === 'wait' ? 'di bab ini' : c.name}</b> untuk membuka dalil ini.</div></div>`;
      return `<div class="dalil"><div class="jenis">${ic('book-open', 'sm')} ${D.jenis} · ${c.name}</div>
        <div class="arab" lang="ar">${D.arab}</div><div class="arti">“${D.arti}”</div><div class="sumber">(${D.sumber})</div>
        <p style="font-size:13.5px;margin:6px 0 0">${D.jelas}</p></div>`;
    }).join('')}
    <h3>${ic('sprout', 'sm')} Aktivitas</h3>
    ${[...J.aktivitas, lv.action].map((a, i) => `<label class="check"><input type="checkbox" data-act="${ch}_${i}" ${save.acts[ch + '_' + i] ? 'checked' : ''}><span>${a}</span></label>`).join('')}
    <h3>${ic('notebook-pen', 'sm')} Refleksi</h3>
    <p style="font-size:14px"><b>${J.refleksi}</b></p>
    <textarea class="refl" id="refl" placeholder="Tulis jawabanmu di sini…">${(save.refl[ch] || '').replace(/</g, '&lt;')}</textarea>
    <div class="saved" id="reflSaved">${save.refl[ch] ? 'Tersimpan di HP ini.' : ''}</div>`;
  showPage('Jurnal Belajar PAI', `Bab ${ch + 1}: ${J.judul}`, tabsHTML(tabs, String(ch)), body, onBack);
  bindTabs((t) => showJournal(+t, onBack));
  $('jLsn').onclick = () => speak(J.judul + '. ' + J.materi.join(' '), true);
  document.querySelectorAll('[data-act]').forEach(cb => cb.onchange = () => { save.acts[cb.dataset.act] = cb.checked ? Date.now() : 0; if (!cb.checked) delete save.acts[cb.dataset.act]; persist(); });
  let rT = 0;
  $('refl').oninput = (e) => { clearTimeout(rT); rT = setTimeout(() => { save.refl[ch] = e.target.value; persist(); $('reflSaved').textContent = 'Tersimpan di HP ini.'; }, 500); };
  document.querySelector('.tabs button.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

// ---------- Inventori & penghargaan ----------
function showInventory(tab = 'badge', onBack = closePanel) {
  const L = PG.levelInfo(save.xp);
  let body = `<div class="stats" style="grid-template-columns:repeat(3,1fr)">
      <div class="stat"><b>${totalStars()}</b><small>${ic('star', 'xs')} bintang</small></div>
      <div class="stat"><b>${LEVELS.filter(l => l.challenges.every(c => save.done[c.id])).length}/5</b><small>lencana</small></div>
      <div class="stat"><b>${save.items}</b><small>benda</small></div></div>`;
  if (tab === 'badge') body += `<div class="grid3">${LEVELS.map((l, i) => {
      const n = l.challenges.filter(c => save.done[c.id]).length;
      return `<div class="medal ${n === 3 ? '' : 'lock'}"><div class="em">${ic(CHAP_IC[i])}</div><b>${l.badge.name}</b><small>${n}/3 · Bab ${l.id}</small></div>`;
    }).join('')}</div>`;
  else if (tab === 'koleksi') body += `<p class="meta">Makhluk dan tempat yang sudah kamu bantu.</p><div class="grid3">${LEVELS.flatMap(l => l.challenges).map(c => {
      const d = save.done[c.id];
      return `<div class="medal ${d ? '' : 'lock'}"><img src="${THUMB(c.id)}" alt=""><b>${d ? c.name : '???'}</b>${d ? starsHTML(PG.missionStars(d)) : '<small>belum</small>'}</div>`;
    }).join('')}</div>`;
  else if (tab === 'item') body += `<p class="meta">Sampah yang kamu pungut dan buang di kantong.</p><div class="grid3">${ITEMS.map((it, k) => {
      const n = save.itemsBy[k] || 0;
      return `<div class="medal ${n ? '' : 'lock'}"><img src="${THUMB('item' + k)}" alt=""><b>${it.name}</b><small>× ${n}</small></div>`;
    }).join('')}</div>${save.items > Object.values(save.itemsBy).reduce((a, b) => a + b, 0) ? '<p class="meta">Sebagian sampah dipungut sebelum jenisnya dicatat.</p>' : ''}`;
  else if (tab === 'capai') body += `<div class="subList">${PG.ACHIEVEMENTS.map(a => {
      const ok = a.ok(save);
      return `<div class="sub2 ${ok ? '' : 'wait'}"><span class="medal ${ok ? '' : 'lock'}" style="padding:0;border:0;background:none"><span class="em" style="width:40px;height:40px;margin:0">${ic(a.icon, 'sm')}</span></span>
        <span><b>${a.name}</b><br><small class="meta">${a.desc}</small></span><span class="st ${ok ? 'ok' : ''}">${ok ? 'Tercapai' : 'Belum'}</span></div>`;
    }).join('')}</div>`;
  else body += `<p class="meta">Gelar naik bersama level pemainmu (sekarang Level ${L.lv}).</p><div class="titleLad">${PG.TITLES.map(([lv, t], i) => {
      const nextLv = PG.TITLES[i + 1] ? PG.TITLES[i + 1][0] : 99, on = L.lv >= lv && L.lv < nextLv;
      return `<div class="${on ? 'on' : L.lv < lv ? 'lock' : ''}">${ic(on ? 'crown' : L.lv < lv ? 'lock' : 'check', 'sm')}<span>${t}</span><small>Level ${lv}</small></div>`;
    }).join('')}</div>`;
  showPage('Inventori', 'Penghargaan Penjaga', tabsHTML([['badge', 'Lencana'], ['koleksi', 'Koleksi'], ['item', 'Benda'], ['capai', 'Pencapaian'], ['gelar', 'Gelar']], tab), body, onBack);
  bindTabs((t) => showInventory(t, onBack));
}

// ---------- Laporan Belajar ----------
function reportData() {
  const all = LEVELS.flatMap((l, L) => l.challenges.map(c => ({ c, L, d: save.done[c.id] })));
  const done = all.filter(x => x.d);
  const mastered = done.filter(x => x.d.tries === 1 || x.d.redo === 1);
  const redo = done.filter(x => !(x.d.tries === 1 || x.d.redo === 1));
  const avg = done.length ? Math.round(done.reduce((a, x) => a + PG.quizScore(x.d.tries), 0) / done.length) : 0;
  return { all, done, mastered, redo, avg };
}
function showReport(onBack = closePanel) {
  const R0 = reportData();
  const calm = R0.done.filter(x => x.d.calm != null && x.d.calm >= 0);
  const calmCnt = [0, 1, 2].map(k => calm.filter(x => x.d.calm === k).length);
  const body = `<div class="stats" style="grid-template-columns:repeat(3,1fr)">
      <div class="stat"><b>${R0.done.length}/15</b><small>misi</small></div>
      <div class="stat"><b>${R0.avg}</b><small>rata-rata kuis</small></div>
      <div class="stat"><b>${totalStars()}/45</b><small>bintang</small></div></div>
    <h3>${ic('chart-column', 'sm')} Progres tiap bab</h3>
    ${LEVELS.map((l, L) => { const n = l.challenges.filter(c => save.done[c.id]).length; return `<div class="repRow"><span class="nm">Bab ${l.id}. ${JURNAL[L].judul}<div class="pbar"><i style="width:${n / 3 * 100}%"></i></div></span><span class="sc">${n}/3</span></div>`; }).join('')}
    <h3>${ic('clipboard-list', 'sm')} Nilai kuis</h3>
    ${R0.done.length ? R0.done.map(x => { const sc = PG.quizScore(x.d.tries); return `<div class="repRow"><span class="nm">${x.c.name}<br><small class="meta">${x.d.tries} kali mencoba${x.d.redo ? ` · ulang: ${x.d.redo}x` : ''}</small></span><span class="sc ${sc < 70 ? 'low' : sc < 100 ? 'mid' : ''}">${sc}</span></div>`; }).join('') : '<p class="empty">Belum ada kuis yang dikerjakan.</p>'}
    <h3>${ic('target', 'sm')} Hasil mini-game</h3>
    <div class="repRow"><span class="nm">Dekati dengan tenang<br><small class="meta">Luar biasa ${calmCnt[2]} · Hebat ${calmCnt[1]} · Baik ${calmCnt[0]}</small></span><span class="sc">${calm.length}</span></div>
    <div class="repRow"><span class="nm">Putar Pos Hijau</span><span class="sc">${save.visits}</span></div>
    <div class="repRow"><span class="nm">Sampah dipungut</span><span class="sc">${save.items}</span></div>
    <div class="repRow"><span class="nm">Jarak jelajah</span><span class="sc">${Math.round(save.walked)} m</span></div>
    <h3>${ic('circle-check', 'sm')} Materi yang sudah dikuasai</h3>
    <div>${R0.mastered.length ? R0.mastered.map(x => `<span class="tagOk">${ic('check', 'xs')} ${x.c.name}</span>`).join('') : '<p class="meta">Belum ada. Jawab benar pada percobaan pertama untuk menguasai materi.</p>'}</div>
    <h3>${ic('rotate-ccw', 'sm')} Materi yang perlu diulang</h3>
    <div>${R0.redo.length ? R0.redo.map(x => `<button class="tagRe" data-redo="${x.c.id}">${ic('rotate-ccw', 'xs')} ${x.c.name}</button>`).join('') + '<p class="meta">Ketuk untuk mengulang kuisnya (tanpa XP). Jika benar pada percobaan pertama, materi pindah ke "dikuasai".</p>' : '<p class="meta">Tidak ada. Bagus!</p>'}</div>
    <h3>${ic('notebook-pen', 'sm')} Refleksi siswa</h3>
    ${JURNAL.map((j, i) => save.refl[i] && save.refl[i].trim() ? `<div class="kartu"><small class="meta">${j.judul}</small><p style="margin:4px 0 0;font-size:14px">${save.refl[i].replace(/</g, '&lt;')}</p></div>` : '').join('') || '<p class="meta">Belum ada refleksi. Tulis di Jurnal Belajar.</p>'}
    <button class="btn utama" id="copyRep">${ic('copy')} Salin laporan untuk guru</button>
    <p class="meta" style="text-align:center">Laporan hanya tersimpan di HP ini.</p>`;
  showPage('Laporan Belajar', 'Perkembangan Penjaga', '', body, onBack);
  document.querySelectorAll('[data-redo]').forEach(b => b.onclick = () => { S.replay = () => showReport(onBack); showChallenge(challengeById(b.dataset.redo)); });
  $('copyRep').onclick = async () => {
    const L = PG.levelInfo(save.xp);
    const txt = [`Laporan Belajar AR Guardian of Nature`, `Level ${L.lv} (${PG.levelTitle(L.lv)}), ${save.xp} XP, ${totalStars()}/45 bintang`,
      `Misi selesai: ${R0.done.length}/15, rata-rata kuis: ${R0.avg}`,
      ...LEVELS.map((l, i) => `Bab ${l.id} ${JURNAL[i].judul}: ${l.challenges.filter(c => save.done[c.id]).length}/3`),
      `Dikuasai: ${R0.mastered.map(x => x.c.name).join(', ') || '-'}`, `Perlu diulang: ${R0.redo.map(x => x.c.name).join(', ') || '-'}`,
      `Sampah dipungut: ${save.items}, Pos Hijau: ${save.visits}, jarak: ${Math.round(save.walked)} m`,
      ...JURNAL.map((j, i) => save.refl[i] ? `Refleksi ${j.judul}: ${save.refl[i]}` : '').filter(Boolean)].join('\n');
    try { await navigator.clipboard.writeText(txt); toast('Laporan disalin. Tempel di WhatsApp atau catatan untuk guru.'); }
    catch (e) { showPanel(`<h2>Salin laporan</h2><textarea class="refl" style="min-height:240px" readonly>${txt.replace(/</g, '&lt;')}</textarea><button class="btn utama" id="ok">Tutup</button>`); $('ok').onclick = () => showReport(onBack); }
  };
}

// Pos Hijau: ketuk/usap piringan untuk memutar → kantong + XP, lalu mengisi ulang
function openStation(st) {
  const used = stationUsed(st);
  const left = Math.ceil((PG.STATION_COOLDOWN - (Date.now() - (st.used || 0))) / 1000);
  showPanel(`<button class="closeX" id="ok" aria-label="Tutup">${ic('x')}</button><h2>Pos Hijau</h2>
    <div class="stDisc ${used ? 'used' : ''}" id="disc">${ic('leaf')}</div>
    <div class="calmMsg" id="stMsg">${used ? `Sedang mengisi ulang… ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Usap atau ketuk piringan untuk memutar!'}</div>
    <p style="text-align:center;font-size:14px">Pos Hijau memberi kantong untuk memungut sampah. Setelah diputar, pos perlu ${(Math.round(PG.STATION_COOLDOWN / 60000 * 10) / 10).toLocaleString('id-ID')} menit untuk terisi lagi.</p>`);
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
      gainXP(PG.XP.station, { x: W / 2, y: H * 0.38 });
    }, 1300);
  };
  disc.addEventListener('pointerdown', spin);
}
function showMenu() {
  showPanel(`<button class="closeX" id="ok" aria-label="Tutup">${ic('x')}</button><h2>Pengaturan</h2>
    <div class="box aman">${ic('shield-check')}<div>Main bersama orang dewasa, berhenti sebelum melihat layar, tetap di dalam Area Aman, jauhi jalan raya, kolam, dan tangga.</div></div>
    <label class="check"><input type="checkbox" id="setVoice" ${save.voice ? 'checked' : ''}><span>Suara penjelasan Uhu</span></label>
    <p class="verif">${ic('info', 'xs')} Kutipan ayat dan hadis sebaiknya diperiksa guru PAI sebelum dipakai di kelas.</p>
    <details class="det" style="font-size:12px;margin:6px 0"><summary>${ic('chevron-down', 'sm chev')} Kredit model 3D dan ikon</summary>
      <p>Bu Siti: dibuat dengan Meshy AI.<br>Tong sampah (GurJas Studios), drum (Jorge Camacho), kantong sampah (Benny Weimer), jeriken & kaleng (Rahul Chaudhary): Poly Haven, lisensi CC0.<br>Dari Sketchfab, lisensi CC BY 4.0 (creativecommons.org/licenses/by/4.0), sudah dirampingkan dan diubah ukurannya: Uhu = "Great Horned Owl" oleh Innovation Studio; Pak Yohanes = "Casual Man -RIGGED-" oleh NABEEL619; kucing = "An Animated Cat" oleh Evil_Katz; burung = "Sparrow" oleh Chenchanchong; ayam = "Realistic Brown Chicken Hen" oleh 3Dima (Hdjusj); ikan = "Koi Fish" oleh SDPM Esare.<br>Ikon: Lucide (lisensi ISC). Huruf: Lexend (SIL Open Font License).<br>Model lain dibuat dengan kode.</p></details>
    <button class="btn utama" id="m1">Lanjut main</button>
    <button class="btn kedua" id="m2">Pindahkan area bermain ke sini</button>
    <button class="btn kedua" id="m3">Ke layar awal</button>
    <button class="btn kedua" id="m4">Hapus semua progres</button>`);
  $('ok').onclick = closePanel;
  $('setVoice').onchange = (e) => { save.voice = e.target.checked; persist(); updateVoiceBtn(); if (!save.voice) stopSpeak(); };
  $('m1').onclick = closePanel;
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
  };
  $('m3').onclick = () => { closePanel(); toStart(); };
  $('m4').onclick = () => {
    if (confirm('Hapus semua progres, poin, dan lencana?')) { resetProgress(); closePanel(); maybeLevelIntro(); }
  };
}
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
$('navMenu').onclick = showMainMenu;
$('plCard').onclick = showProfile;
$('starChip').onclick = () => showInventory('koleksi');
$('bagChip').onclick = showBag;
$('navMisi').onclick = () => showMissionBook('main');
$('navJurnal').onclick = () => showJournal(Math.min(save.level, LEVELS.length - 1));
$('questDetail').onclick = () => { const a = activeMission(); if (save.level >= LEVELS.length) showFinal(); else if (!chapterOpen()) showLocked(); else showMissionBook('main', closePanel, a && a.id); };
$('questHead').onclick = () => { save.questMin = !save.questMin; persist(); $('quest').classList.toggle('min', save.questMin); };
$('quest').classList.toggle('min', !!save.questMin);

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

const view = () => mapView(W, H, R());
const toScreen = (v, p) => ({ sx: v.cx + p.x * v.ppm, sy: v.cy - p.y * v.ppm });

function emoji(ch, x, y, size) {
  ctx.fillStyle = '#000'; // warna solid agar emoji tidak pudar
  ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(ch, x, y);
}

function draw(t) {
  const sp = spawn(), act = activeMission();
  const nearSt = save.bags <= 1 ? (save.stations || []).filter(st => !stationUsed(st)).sort((a, b) => Math.hypot(a.x - S.P.x, a.y - S.P.y) - Math.hypot(b.x - S.P.x, b.y - S.P.y))[0] : null;
  drawMap(ctx, W, H, t, {
    R: R(), P: S.P, hasFix: S.hasFix, mode: S.mode, acc: S.acc, heading: S.hasCompass ? S.yaw : S.heading, walking: S.walking, walkPhase: S.walkPhase,
    reach: reach(), stations: save.stations, stationUsed,
    missions: sp ? sp.missions.map(m => ({ ref: m, c: challengeById(m.id), done: !!save.done[m.id], revealed: isRevealed(m) })) : [],
    items: S.items.filter(i => !i.taken).map(i => ({ ref: i, revealed: isRevealed(i) })),
    guide: act && isRevealed(act) ? act : null, guideSt: nearSt || null, thumb: thumbImg,
  });
}
// Legenda peta + daftar submisi bab ini (termasuk yang belum terbuka)
function updateMapLegend() {
  const lv = level(), fin = save.level >= LEVELS.length;
  let html = '';
  if (!fin) html = lv.challenges.map((c, i) => {
    const st = missionState(save.level, c, i), [, txt] = STATE_TXT[st], show = st === 'done' || st === 'near' || st === 'hidden';
    return `<div class="mm ${st === 'lock' ? 'lock' : st === 'wait' ? 'wait' : ''}"><img src="${THUMB(c.id)}" alt=""><span><b>${show ? c.name : 'Submisi ' + (i + 1)}</b><small>${txt}</small></span></div>`;
  }).join('');
  const nxt = LEVELS[save.level + 1];
  if (nxt) html += `<div class="mm lock"><img src="${THUMB(JURNAL[save.level + 1].gambar)}" alt=""><span><b>Bab ${nxt.id}: ${nxt.nameId}</b><small>${ic('lock', 'xs')} Level ${PG.CHAPTER_GATE[save.level + 1]}</small></span></div>`;
  if ($('mapMissions')._h !== html) { $('mapMissions').innerHTML = html; $('mapMissions')._h = html; }
}

// ---------- Ketuk peta ----------
canvas.addEventListener('pointerdown', (e) => {
  if (S.modal || !S.mode || !S.hasFix) return;
  if (S.view === 'ar') { arTap(e); return; }
  const v = view();
  const p = { x: (e.clientX - v.cx) / v.ppm, y: -(e.clientY - v.cy) / v.ppm };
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
        if (save.done[m.id]) { toast('Misi ini sudah selesai.'); return; }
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
      S.P.x += dx / d * step; S.P.y += dy / d * step; addWalkDemo(step);
      S.heading = Math.atan2(dx, dy); S.walking = true; S.walkPhase += dt * 10;
    } else S.target = null;
  }
  if (S.mode === 'demo' && S.maju && !S.modal) {
    const step = 1.3 * Math.max(1, R() / 20) * dt;
    S.P.x += Math.sin(S.yaw) * step; S.P.y += Math.cos(S.yaw) * step;
    if (Math.hypot(S.P.x, S.P.y) <= R()) addWalkDemo(step);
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
  if (!S._tick || t - S._tick > 1000) { S._tick = t; updateItems(); maybeSpawnMission(); updateNearby(); }

  // Pungut sampah otomatis (butuh kantong)
  if (!out && !S.modal) {
    for (const it of S.items) {
      if (it.taken) continue;
      if (Math.hypot(it.x - S.P.x, it.y - S.P.y) <= reach() * 0.8) collectItem(it, true);
    }
  }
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
  $('compassWrap').classList.toggle('hidden', v !== 'ar');
  $('bagChip').classList.toggle('hidden', v !== 'ar');
  $('mapLegend').classList.toggle('hidden', v !== 'map');
  $('owl').classList.toggle('hidden', v === 'map');
  $('owlBubble').classList.toggle('hidden', v === 'map' || $('owlBubble').classList.contains('hidden'));
  document.body.classList.toggle('mapview', v === 'map');
  $('btnMaju').classList.toggle('hidden', !(v === 'ar' && S.mode === 'demo'));
  $('btnView').innerHTML = v === 'ar' ? `${ic('map')}<span>Peta</span>` : `${ic('camera')}<span>Kamera</span>`;
  $('btnView').classList.toggle('on', v === 'map');
  hideAct();
  if (v === 'map') updateMapLegend();
  if (S.mode === 'demo') setGps('Kelas', 3, v === 'ar' ? 'Mode Kelas: putar badan, lalu tahan tombol Maju untuk berjalan.' : 'Mode Kelas: ketuk peta untuk berjalan.');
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
      toast('Kantongmu habis! Isi lagi di Pos Hijau.', 3500);
      $('bagChip').classList.remove('empty'); void $('bagChip').offsetWidth; $('bagChip').classList.add('empty');
    }
    return;
  }
  it.taken = true; save.items++; save.bags--; save.itemsBy[it.k] = (save.itemsBy[it.k] || 0) + 1; persist(); updateHUD();
  const hit = S.objs.find(o => o.ref === it), sx = hit ? hit.x : W / 2, sy = hit ? hit.y : H / 2, t0 = performance.now();
  gainXP(PG.XP.pickup, { x: sx, y: sy - 30 });
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; S.sparks.push({ x: sx, y: sy, vx: Math.cos(a), vy: Math.sin(a), t0, ch: k % 2 ? '✨' : '⭐' }); }
  if (navigator.vibrate) navigator.vibrate(40);
  toast(`${ITEMS[it.k].name} dipungut! Sisa ${save.bags} kantong.`);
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
  drawCompass(t);
  updateAct();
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
        if (!save.seen[o.id]) { save.seen[o.id] = 1; gainXP(PG.XP.discover, { x: W / 2, y: H * 0.35 }); }
        updateNearby(); showFound(c.name);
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
// Uhu: potret kecil di pojok, dialog bisa dibuka/ditutup. Pesan baru membuka dialog sebentar lalu menutup sendiri.
function owlSay(text, ms = 6000, voice = true) {
  $('owlText').textContent = text;
  S.owlLast = text;
  if (S.view !== 'map' && !S.act) openOwl(ms); else $('owlDot').classList.remove('hidden');
  $('owl').classList.remove('talk'); void $('owl').offsetWidth; $('owl').classList.add('talk');
  if (owlStage && owlStage.model) owlStage.model.userData.talk = performance.now() / 1000 + Math.min(6, 1 + text.length / 18);
  if (voice && !S.modal) speak(text);
}
function openOwl(ms = 0) {
  S.owlManual = !ms;
  $('owlBubble').classList.remove('hidden'); $('owlDot').classList.add('hidden');
  clearTimeout(owlT); if (ms) owlT = setTimeout(closeOwl, ms);
}
function closeOwl() { clearTimeout(owlT); $('owlBubble').classList.add('hidden'); }
$('owlPortrait').addEventListener('click', () => {
  if (!$('owlBubble').classList.contains('hidden')) { closeOwl(); return; }
  if (!S.owlLast) $('owlText').textContent = S.owlLast = 'Halo, aku Uhu! Ayo jelajahi sekitarmu dan temukan misi kebaikan.';
  openOwl(); // dibuka manual: tetap terbuka sampai ditutup
});
$('owlClose').onclick = closeOwl;
$('owlReplay').onclick = () => { if (S.owlLast) speak(S.owlLast, true); if (owlStage && owlStage.model) owlStage.model.userData.talk = performance.now() / 1000 + 4; };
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
function updateVoiceBtn() { $('btnVoice').innerHTML = ic(save.voice ? 'volume-2' : 'volume-x'); $('btnVoice').title = save.voice ? 'Suara nyala' : 'Suara mati'; }
$('btnVoice').onclick = () => {
  save.voice = !save.voice; persist(); updateVoiceBtn();
  if (!save.voice) stopSpeak(); else speak('Suara dinyalakan.');
  toast(save.voice ? 'Suara penjelasan dinyalakan' : 'Suara penjelasan dimatikan');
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
      const name = isS ? (stationUsed(o.ref) ? 'Pos Hijau · isi ulang' : 'Pos Hijau') : isM ? challengeById(o.ref.id).name : ITEMS[o.ref.k].name;
      drawTarget(o, name, d, near, isM, t);
    }
    S.objs.push({ x: o.x, y: o.y, r: o.r, type: o.kind, ref: o.ref });
  }
  S.sparks = S.sparks.filter(p => t - p.t0 < 900);
  for (const p of S.sparks) {
    const k = (t - p.t0) / 900;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = p.ch === '✨' ? '#e3c789' : '#f3ead6';
    ctx.beginPath(); ctx.arc(p.x + p.vx * k * 80, p.y + p.vy * k * 80 - k * 40, 5 * (1 - k) + 2, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawCompass(t);
  updateAct();
}
// Bingkai target emas di sekitar objek: sudut-sudut yang berputar pelan, nama, dan jarak
function drawTarget(o, name, d, near, isM, t) {
  const r = Math.max(30, Math.min(110, o.r * (isM ? 1.15 : 0.95)));
  const col = near ? '#e3c789' : isM ? 'rgba(243,234,214,.9)' : 'rgba(243,234,214,.6)';
  ctx.save(); ctx.translate(o.x, o.y);
  if (isM || near) {
    ctx.rotate(t / 2600);
    const k = r * (1 + Math.sin(t / 380) * 0.04), L = r * 0.32;
    ctx.strokeStyle = col; ctx.lineWidth = near ? 3 : 2; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(-k, -k + L); ctx.lineTo(-k, -k); ctx.lineTo(-k + L, -k); ctx.stroke();
    }
    if (near) { ctx.globalAlpha = 0.35 + Math.sin(t / 250) * 0.15; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, k * 1.12, 0, 7); ctx.stroke(); }
  } else {
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, 7); ctx.stroke();
  }
  ctx.restore();
  // papan nama
  const top = near ? (isM ? 'Bisa dibantu' : 'Dalam jangkauan') : `${Math.round(d)} m`;
  ctx.font = '600 13px Lexend, system-ui'; const w1 = ctx.measureText(name).width;
  ctx.font = '500 11px Lexend, system-ui'; const w2 = ctx.measureText(top).width;
  const w = Math.max(w1, w2) + 22, h = 38;
  const lx = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, o.x)), ly = Math.min(H - 200, o.y + r + 10);
  ctx.fillStyle = 'rgba(13,24,18,.7)'; ctx.strokeStyle = near ? 'rgba(227,199,137,.9)' : 'rgba(243,234,214,.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(lx - w / 2, ly, w, h, 10); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3ead6'; ctx.font = '600 13px Lexend, system-ui'; ctx.fillText(name, lx, ly + 13);
  ctx.fillStyle = near ? '#e3c789' : 'rgba(243,234,214,.7)'; ctx.font = '500 11px Lexend, system-ui'; ctx.fillText(top, lx, ly + 28);
}
// Pita kompas: arah HP di tengah, penanda hanya untuk benda yang sudah terlihat
const cctx = $('compass').getContext('2d');
const DIRS = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
function drawCompass(t) {
  const c = $('compass'), dpr = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth || 300, h = 34;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = h * dpr; }
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0); cctx.clearRect(0, 0, w, h);
  const span = Math.PI * 0.9, ppr = w / span, deg = 180 / Math.PI;
  const xOf = (a) => w / 2 + wrap(a - S.yaw) * ppr;
  cctx.textAlign = 'center'; cctx.textBaseline = 'middle';
  for (let k = 0; k < 360; k += 15) {
    const x = xOf(k / deg); if (x < -10 || x > w + 10) continue;
    const major = k % 45 === 0;
    cctx.strokeStyle = 'rgba(243,234,214,' + (major ? .55 : .25) + ')'; cctx.lineWidth = 1;
    cctx.beginPath(); cctx.moveTo(x, h - (major ? 9 : 6)); cctx.lineTo(x, h - 2); cctx.stroke();
    if (major) { const lab = DIRS[k / 45]; cctx.fillStyle = lab === 'U' ? '#e3c789' : 'rgba(243,234,214,.85)'; cctx.font = (lab.length === 1 ? '600 12px' : '500 10px') + ' Lexend, system-ui'; cctx.fillText(lab, x, 13); }
  }
  const marks = [];
  const sp = spawn();
  if (sp && S.hasFix) for (const m of sp.missions) if (!save.done[m.id] && isRevealed(m)) marks.push([m, '#e3c789', 6]);
  if (S.hasFix) for (const st of save.stations || []) if (Math.hypot(st.x - S.P.x, st.y - S.P.y) < R() * 2) marks.push([st, stationUsed(st) ? '#8d86a0' : '#5fb3a8', 4.5]);
  for (const [o, col, r] of marks) {
    let x = xOf(Math.atan2(o.x - S.P.x, o.y - S.P.y)); x = Math.max(r + 2, Math.min(w - r - 2, x));
    cctx.fillStyle = col; cctx.beginPath(); cctx.moveTo(x, h - 13 - r); cctx.lineTo(x + r, h - 13); cctx.lineTo(x, h - 13 + r); cctx.lineTo(x - r, h - 13); cctx.closePath(); cctx.fill();
  }
  // penunjuk tengah
  cctx.fillStyle = '#e3c789'; cctx.beginPath(); cctx.moveTo(w / 2 - 5, 0); cctx.lineTo(w / 2 + 5, 0); cctx.lineTo(w / 2, 6); cctx.closePath(); cctx.fill();
  const cap = !S.hasCompass ? 'Geser layar untuk menoleh' : !S.absCompass ? 'Kompas tanpa arah utara' : '';
  const capTxt = (S.camOn ? '' : 'Kamera mati · ') + cap;
  if ($('compassCap')._t !== capTxt) { $('compassCap')._t = capTxt; $('compassCap').textContent = capTxt; $('compassCap').style.background = capTxt ? 'rgba(13,24,18,.55)' : 'none'; }
}
// Tombol aksi kontekstual: muncul hanya saat siswa cukup dekat dengan misi, Pos Hijau, atau sampah
function nearestAction() {
  if (!S.hasFix || S.out || S.modal || S.view !== 'ar') return null;
  const sp = spawn(); let best = null;
  const consider = (type, ref, d, lim, pri) => { if (d <= lim && (!best || pri < best.pri || (pri === best.pri && d < best.d))) best = { type, ref, d, pri }; };
  if (sp) for (const m of sp.missions) if (!save.done[m.id] && isRevealed(m)) consider('mission', m, Math.hypot(m.x - S.P.x, m.y - S.P.y), reach(), 0);
  for (const st of save.stations || []) consider('station', st, Math.hypot(st.x - S.P.x, st.y - S.P.y), reach() + 2, 1);
  for (const it of S.items) if (!it.taken && isRevealed(it)) consider('item', it, Math.hypot(it.x - S.P.x, it.y - S.P.y), reach() * 1.6, 2);
  return best;
}
function updateAct() {
  const a = nearestAction(), btn = $('actBtn');
  const key = a ? a.type + objKey(a.ref) + (a.type === 'station' && stationUsed(a.ref) ? 'u' : '') : '';
  if (key === S._actKey) return;
  S._actKey = key; S.act = a;
  if (!a) { btn.classList.add('hidden'); $('btnMaju').classList.toggle('hidden', !(S.view === 'ar' && S.mode === 'demo')); return; }
  const [icn, txt] = a.type === 'mission' ? ['hand-heart', `Bantu ${challengeById(a.ref.id).name}`]
    : a.type === 'station' ? ['leaf', stationUsed(a.ref) ? 'Pos Hijau (isi ulang)' : 'Putar Pos Hijau'] : ['recycle', `Pungut ${ITEMS[a.ref.k].name.toLowerCase()}`];
  btn.innerHTML = `${ic(icn)}<span>${txt}</span>`;
  btn.classList.remove('hidden'); void btn.offsetWidth;
  if (!S.owlManual && !$('owlBubble').classList.contains('hidden')) { closeOwl(); $('owlDot').classList.remove('hidden'); } // jangan tutupi objek
}
function hideAct() { S._actKey = null; S.act = null; $('actBtn').classList.add('hidden'); }
$('actBtn').onclick = () => {
  const a = S.act; if (!a) return;
  if (a.type === 'station') { openStation(a.ref); return; }
  if (a.type === 'item') { collectItem(a.ref); hideAct(); return; }
  if (S.mode === 'gps' && S.speed > 1.2) { toast('Berhenti dulu, baru buka misi.'); return; }
  openEncounter(a.ref);
};
let foundT = 0;
function showFound(name) {
  const el = $('foundBanner'); $('foundName').textContent = name;
  el.classList.add('hidden'); void el.offsetWidth; el.classList.remove('hidden');
  clearTimeout(foundT); foundT = setTimeout(() => el.classList.add('hidden'), 2400);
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
  const c = $('radar'), dpr = Math.min(window.devicePixelRatio || 1, 2), sz = 96;
  if (c.width !== sz * dpr) { c.width = c.height = sz * dpr; }
  rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  rctx.clearRect(0, 0, sz, sz);
  const cx = sz / 2, cy = sz / 2, rad = sz / 2 - 2;
  rctx.save();
  rctx.beginPath(); rctx.arc(cx, cy, rad, 0, 7); rctx.clip();
  rctx.fillStyle = 'rgba(13,24,18,.66)'; rctx.fillRect(0, 0, sz, sz);
  const sc = (rad - 6) / (R() * 1.3);
  const toR = (p) => {
    const dx = p.x - S.P.x, dy = p.y - S.P.y;
    const c0 = Math.cos(S.yaw), s0 = Math.sin(S.yaw);
    return { x: cx + (dx * c0 - dy * s0) * sc, y: cy - (dx * s0 + dy * c0) * sc };
  };
  // area bermain
  const a = toR({ x: 0, y: 0 });
  rctx.fillStyle = 'rgba(243,234,214,.1)'; rctx.beginPath(); rctx.arc(a.x, a.y, R() * sc, 0, 7); rctx.fill();
  rctx.setLineDash([5, 4]); rctx.strokeStyle = '#e3c789'; rctx.lineWidth = 2;
  rctx.beginPath(); rctx.arc(a.x, a.y, R() * sc, 0, 7); rctx.stroke(); rctx.setLineDash([]);
  // sudut pandang kamera
  rctx.fillStyle = 'rgba(255,255,255,.15)'; rctx.beginPath(); rctx.moveTo(cx, cy);
  rctx.arc(cx, cy, rad, -Math.PI / 2 - HFOV / 2, -Math.PI / 2 + HFOV / 2); rctx.fill();
  const sp = spawn();
  if (sp && S.hasFix) {
    for (const st of save.stations || []) { const q = toR(st); rctx.fillStyle = stationUsed(st) ? '#8d86a0' : '#5fb3a8'; rctx.fillRect(q.x - 4, q.y - 4, 8, 8); rctx.strokeStyle = '#fff'; rctx.lineWidth = 1.5; rctx.strokeRect(q.x - 4, q.y - 4, 8, 8); }
    for (const it of S.items) if (!it.taken && isRevealed(it)) { const q = toR(it); rctx.fillStyle = '#a9e0b3'; rctx.beginPath(); rctx.arc(q.x, q.y, 3, 0, 7); rctx.fill(); }
    for (const m of sp.missions) {
      if (!save.done[m.id] && !isRevealed(m)) continue;
      const q = toR(m), done = save.done[m.id];
      rctx.fillStyle = done ? '#5d9a68' : '#e3c789'; rctx.beginPath(); rctx.arc(q.x, q.y, done ? 4 : 6 + Math.sin(t / 300), 0, 7); rctx.fill();
      if (!done) { rctx.fillStyle = '#0f1d15'; rctx.font = 'bold 9px system-ui'; rctx.textAlign = 'center'; rctx.textBaseline = 'middle'; rctx.fillText('!', q.x, q.y + 0.5); }
    }
  }
  rctx.restore();
  // pemain
  rctx.fillStyle = '#fff'; rctx.beginPath(); rctx.moveTo(cx, cy - 9); rctx.lineTo(cx - 6, cy + 6); rctx.lineTo(cx + 6, cy + 6); rctx.fill();
  rctx.strokeStyle = 'rgba(201,164,92,.9)'; rctx.lineWidth = 2; rctx.beginPath(); rctx.arc(cx, cy, rad, 0, 7); rctx.stroke();
  rctx.fillStyle = 'rgba(243,234,214,.8)'; rctx.font = '500 9px Lexend, system-ui'; rctx.textAlign = 'center'; rctx.fillText('PETA', cx, sz - 9);
}

requestAnimationFrame(loop);

if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__AGN = { S, get save() { return save; }, LEVELS, view };
