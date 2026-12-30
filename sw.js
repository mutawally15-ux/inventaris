/* sw.js — menyimpan berkas tampilan supaya aplikasi terbuka seketika. Data dari server TIDAK disimpan di sini.
   Setiap rilis: ganti VERSI di sini dan ?v= di index.html (jalankan alat/naik-versi.sh). */
const VERSI = '1.0.0', NAMA = 'inventaris-' + VERSI;
const V = '?v=' + VERSI, ASET = ['./', 'css/app.css' + V, 'js/config.js' + V, 'js/ikon.js' + V, 'js/inti.js' + V, 'js/ui.js' + V, 'js/hal-utama.js' + V, 'js/hal-barang.js' + V, 'js/hal-pinjam.js' + V, 'js/hal-kontrol.js' + V, 'js/hal-admin.js' + V, 'js/pindai.js' + V, 'js/mulai.js' + V, 'js/dok.js' + V, 'fonts/dm-sans.woff2', 'img/ikon-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAMA).then((c) => c.addAll(ASET.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.indexOf('inventaris-') === 0 && x !== NAMA).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(caches.match('./').then((c) => { const j = fetch(e.request).then((r) => { if (r.ok) { const s = r.clone(); caches.open(NAMA).then((x) => x.put('./', s)); } return r; }); return c || j; })); return; }
  e.respondWith(caches.match(e.request).then((c) => { const j = fetch(e.request).then((r) => { if (r.ok) { const s = r.clone(); caches.open(NAMA).then((x) => x.put(e.request, s)); } return r; }).catch(() => c); return c || j; }));
});
