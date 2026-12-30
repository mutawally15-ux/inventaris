/* mulai.js — menyalakan aplikasi. */
'use strict';
(async () => {
  const p = new URLSearchParams(location.search), k = p.get('k');
  if (k) history.replaceState(null, '', location.pathname + '#/buka/' + encodeURIComponent(k));             // datang dari kamera bawaan HP lewat label QR
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !CFG.DEMO) navigator.serviceWorker.register('sw.js').catch(() => { });
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(CFG.GAS_URL || '')) { $('#app').innerHTML = String(h`<div class="isi sempit"><div class="kartu">${kosong('Alamat server belum diisi', h`Buka berkas <b>js/config.js</b>, tempel URL Aplikasi web Apps Script yang berakhiran <b>/exec</b>, lalu unggah ulang.`, '', 'setelan')}</div></div>`); return; }
  Toko.kosong(); let i = 0; history.replaceState({ i: 0 }, '');
  addEventListener('hashchange', () => { const s = history.state, mundur = s && s.i !== undefined && s.i <= i; if (s && s.i !== undefined) i = s.i; else { i++; history.replaceState({ i }, ''); } Router.dalam = i; Router.tampil({ mundur }); });
  const ganti = Router.ke; Router.ke = function (x, g) { if (g) { history.replaceState({ i }, '', '#/' + x); this.tampil(); } else ganti.call(this, x); };
  daftarHal('buka', { judul: 'Memuat', gambar(c) { const r = Scan.urai(c.arg); setTimeout(() => { if (Router.kini.id === 'buka') ke(r ? (r.l ? 'ruangan/' : 'barang/') + r.k : 'beranda', true); if (!r) kabar('Kode "' + c.arg + '" tidak terdaftar di sekolah ini.', 1); }, 0); return Rangka(); } });
  if (Sesi.muat()) { await Toko.pulihkan(); Router.tampil(); Sinkron.ambil(true); } else { Lokal.kosongkan(); Router.tampil(); fetch(CFG.GAS_URL + '?w=1', { mode: 'no-cors' }).catch(() => { }); }
  Sinkron.mulai(); let lebar = innerWidth; addEventListener('resize', tunda(() => { const b = (w) => (w < 768 ? 0 : w < 1024 ? 1 : 2); if (b(innerWidth) !== b(lebar)) Router._segar(); lebar = innerWidth; }, 150));
  const siap = window.requestIdleCallback || ((f) => setTimeout(f, 1500)); siap(() => { if (Sesi.token) ['js/dok.js'].forEach((u) => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u + '?v=' + VERSI; document.head.appendChild(l); }); });
})();
