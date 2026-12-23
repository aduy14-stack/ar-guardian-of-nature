// Simpan file agar bisa dibuka lagi tanpa internet (jaringan dulu, cache cadangan).
const CACHE = 'agn-jelajah-v15';
const FILES = ['./', 'index.html', 'style.css', 'awal.css', 'awal.js', 'gambar/menu_awal.webp', 'gambar/menu_awal_kabur.webp', 'gambar/foto_penjaga.webp', 'fonts/lilita-one.woff2', 'go.js', 'progres.js', 'levels.js', 'dalil.js', 'world3d.js', 'models3d.js', 'owl2d.js', 'sfx.js', 'characters.js', 'lib/three.module.js', 'lib/three.core.js', 'lib/addons/loaders/GLTFLoader.js', 'lib/addons/utils/BufferGeometryUtils.js', 'lib/addons/utils/SkeletonUtils.js', 'models/busiti.glb', 'models/props/metal_trash_can.glb', 'models/props/barrel_01.glb', 'models/props/trashbag.glb', 'models/props/can_rusted.glb', 'models/plants/bibit.glb', 'models/plants/pohon.glb', 'models/plants/bunga.glb', 'models/plants/lahan.glb', 'models/props/papan_kapur.glb', 'models/props/botol_sungai.glb', 'models/items/gelas_kopi.glb', 'models/items/daun_kering.glb', 'models/items/botol_penyok.glb', 'models/chars/pak_yohanes.glb', 'models/animals/kucing.glb', 'models/animals/burung_pipit.glb', 'models/animals/ayam.glb', 'models/animals/koi.glb', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
// Hapus cache versi lama (termasuk versi AR lantai) agar tidak tampil lagi.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
