// Simpan file agar bisa dibuka lagi tanpa internet (jaringan dulu, cache cadangan).
const CACHE = 'agn-jelajah-v5';
const FILES = ['./', 'index.html', 'style.css', 'go.js', 'levels.js', 'dalil.js', 'world3d.js', 'models3d.js', 'lib/three.module.js', 'lib/three.core.js', 'manifest.webmanifest', 'icon.svg'];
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
