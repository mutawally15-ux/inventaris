/* inti.js — mesin aplikasi: jaringan, penyimpanan lokal, data turunan, router.
   Semua data inti ada di memori HP, jadi pindah menu tidak menunggu jaringan. */
'use strict';
const VERSI = '1.0.0', CFG = window.APP_CONFIG || {};
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

/* ---------- templat aman: semua nilai otomatis menjadi teks biasa (PRD 6.3) ---------- */
class Aman { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isi_ = (x) => x === null || x === undefined || x === false || x === true ? '' : x instanceof Aman ? x.s : Array.isArray(x) ? x.map(isi_).join('') : esc(x);
const h = (t, ...v) => new Aman(t.reduce((a, s, i) => a + s + (i < v.length ? (typeof v[i] === 'boolean' && /aria-[a-z]+="$/.test(s) ? v[i] : isi_(v[i])) : ''), ''));
const ik = (n, k) => new Aman('<svg class="i ' + (k || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>');

/* ---------- format ---------- */
const nf = new Intl.NumberFormat('id-ID'), BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const angka = (n) => nf.format(Number(n) || 0), rp = (n) => 'Rp ' + nf.format(Math.round(Number(n) || 0));
const tgl = (s) => { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? +s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4) : '–'; };
const tglP = (s) => { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? +s.slice(8, 10) + ' ' + BULAN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4) : '–'; };
const Waktu = {                                     // jam server, supaya benar walau jam HP salah
  beda: 7 * 36e5, atur(k) { const t = Date.parse(String(k).replace(' ', 'T') + 'Z'); if (!isNaN(t)) this.beda = t - Date.now(); },
  kini() { return new Date(Date.now() + this.beda).toISOString().slice(0, 19).replace('T', ' '); }, hari() { return this.kini().slice(0, 10); },
  tambah(s, n) { const p = s.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10); }, selisih(a, b) { const f = (t) => Date.parse(String(t).slice(0, 10) + 'T00:00:00Z') / 864e5; return Math.round(f(a) - f(b)); }
};
const lalu = (s) => { if (!s) return ''; const m = Math.round((Date.parse(Waktu.kini().replace(' ', 'T') + 'Z') - Date.parse(String(s).replace(' ', 'T') + (s.length > 10 ? 'Z' : 'T00:00:00Z'))) / 6e4); if (m < 1) return 'Baru saja'; if (m < 60) return m + ' mnt lalu'; const d = Waktu.selisih(Waktu.hari(), s); return d === 0 ? Math.round(m / 60) + ' jam lalu' : d === 1 ? 'Kemarin' : d < 7 ? d + ' hari lalu' : tgl(s); };
const inisial = (n) => { const a = String(n || '?').replace(/\b(Drs|Dra|Dr|Ir|H|Hj|Bu|Ibu|Pak|Bapak|Bpk)\b\.?\s*/gi, '').trim().split(/[\s,]+/).filter(Boolean); return ((a[0] || n || '?')[0] + (a[1] ? a[1][0] : '')).toUpperCase(); };
const jeda = (ms) => new Promise((r) => setTimeout(r, ms)), uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const tunda = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; }, jml = (a, f) => a.reduce((x, y) => x + (Number(f(y)) || 0), 0), urut = (a, f) => a.slice().sort((x, y) => { const p = f(x), q = f(y); return p < q ? -1 : p > q ? 1 : 0; });
const kelompok = (a, f) => { const m = new Map(); a.forEach((x) => { const k = f(x); (m.get(k) || m.set(k, []).get(k)).push(x); }); return m; };

/* ---------- jaringan ---------- */
class ApiError extends Error { constructor(code, message, fields) { super(message || 'Terjadi kesalahan.'); this.code = code || 'SERVER'; this.fields = fields; } }
const API = {
  aktif: 0, ms: 0,
  async kirim(action, payload, o = {}) {
    if (!o.diam) { this.aktif++; $('#muat').classList.add('on'); }
    try {
      const body = JSON.stringify({ action, token: Sesi.token, payload }); let galat;
      for (let coba = 0; coba < 3; coba++) {
        if (coba) await jeda(600 * coba);
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), o.batas || 60000);
        try {
          const r = await fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow', signal: ac.signal });   // text/plain: tanpa preflight CORS
          const teks = await r.text(); let res; try { res = JSON.parse(teks); } catch (e) { throw new ApiError('SERVER', 'Server menjawab tidak semestinya. Periksa alamat server dan akses "Siapa saja".'); }
          this.ms = res.ms; if (res.ok) return res; galat = new ApiError(res.error.code, res.error.message, res.error.fields);
          if (galat.code !== 'SERVER_BUSY') throw galat;
        } catch (e) {
          if (e instanceof ApiError && e.code !== 'SERVER_BUSY') throw e;
          galat = e instanceof ApiError ? e : new ApiError('JARINGAN', navigator.onLine === false ? 'Tidak ada koneksi internet. Data belum tersimpan.' : 'Server tidak terjangkau. Periksa internet, lalu coba lagi.');
          if (o.sekali) throw galat;                 // baca dan tulis aman diulang: setiap tulisan membawa _id unik
        } finally { clearTimeout(t); }
      }
      throw galat;
    } catch (e) { if (e.code === 'AUTH_REQUIRED' && Sesi.token) Sesi.berakhir(e.message); if (e.code === 'GANTI_SANDI' && Sesi.saya) { Sesi.saya.wajibGanti = true; Router.ke('sandi'); } throw e; }
    finally { if (!o.diam && --this.aktif <= 0) $('#muat').classList.remove('on'); }
  }
};
/* baca data tambahan (riwayat lama, rincian cek fisik): tampil dari simpanan dulu, diperbarui di latar */
const Baca = {
  c: new Map(), jalan: new Map(),
  ambil(aksi, p, kunciRev, wajibBaru) { const k = aksi + JSON.stringify(p || {}), a = this.c.get(k); if (a && a.rev === kunciRev) return a.d; this._muat(k, aksi, p, kunciRev); return a && !wajibBaru ? a.d : null; },
  async _muat(k, aksi, p, rev) { if (this.jalan.has(k)) return; this.jalan.set(k, 1); try { const r = await API.kirim(aksi, p || {}, { diam: true }); this.c.set(k, { d: r.data, rev }); Router.segar(); } catch (e) { if (e.code !== 'AUTH_REQUIRED') { this.c.set(k, { d: { galat: e.message }, rev }); Router.segar(); } } finally { this.jalan.delete(k); } }
};

/* ---------- penyimpanan di perangkat (IndexedDB), dihapus saat keluar ---------- */
const Lokal = {
  db: null, buka() { return this.db || (this.db = new Promise((ok) => { try { const r = indexedDB.open('inventaris', 1); r.onupgradeneeded = () => r.result.createObjectStore('t'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } })); },
  async tulis(isi) { const d = await this.buka(); if (!d) return; try { const x = d.transaction('t', 'readwrite'), s = x.objectStore('t'); Object.keys(isi).forEach((k) => isi[k] === null ? s.delete(k) : s.put(isi[k], k)); } catch (e) { } },
  async baca() { const d = await this.buka(); if (!d) return {}; return new Promise((ok) => { const o = {}; try { const c = d.transaction('t').objectStore('t').openCursor(); c.onsuccess = () => { const x = c.result; if (x) { o[x.key] = x.value; x.continue(); } else ok(o); }; c.onerror = () => ok({}); } catch (e) { ok({}); } }); },
  async kosongkan() { const d = await this.buka(); if (d) try { d.transaction('t', 'readwrite').objectStore('t').clear(); } catch (e) { } }
};
const LS = { get(k) { try { return JSON.parse(localStorage.getItem('inv_' + k)); } catch (e) { return null; } }, set(k, v) { try { if (v === null) localStorage.removeItem('inv_' + k); else localStorage.setItem('inv_' + k, JSON.stringify(v)); } catch (e) { } } };

/* ---------- toko data ---------- */
const PK = { Pengaturan: ['Kunci'], SumberDana: ['Kode_Dana'], Lokasi: ['ID_Lokasi'], Pengguna: ['ID_Pengguna'], Siswa: ['NIS'], Barang: ['Kode_Barang'], Perolehan: ['ID_Perolehan'], Unit: ['Kode_Unit'], Saldo: ['Kode_Barang', 'ID_Lokasi', 'Kode_Dana'], Pinjaman: ['No_Pinjam'], PinjamanDetail: ['ID_Detail'], Riwayat: ['ID_Riwayat'], LaporanKerusakan: ['No_Laporan'], CekFisik: ['ID_Cek'], StokHabisPakai: ['ID_Stok'], Usulan: ['No_Usulan'], Dokumen: ['No_Dokumen'], Impor: ['ID_Impor'] };
const Toko = {
  t: {}, ver: {}, rev: 0, total: {}, kotor: new Set(), lingkup: '',
  kosong() { Object.keys(PK).forEach((n) => { this.t[n] = new Map(); }); this.ver = {}; this.total = {}; this.rev++; this.siap = false; },
  terap(paket) {
    Object.keys(paket).forEach((n) => {
      const p = paket[n], pk = PK[n]; if (!pk) return; const m = p.p ? new Map() : this.t[n], k = p.k, ix = pk.map((c) => k.indexOf(c));
      for (const r of p.r) { const o = {}; for (let i = 0; i < k.length; i++) o[k[i]] = r[i]; m.set(ix.length === 1 ? String(r[ix[0]]) : ix.map((i) => r[i]).join('|'), o); }
      (p.x || []).forEach((x) => m.delete(x)); this.t[n] = m; if (p.total !== undefined) this.total[n] = p.total; else if (n === 'Riwayat') this.total[n] = (this.total[n] || 0) + p.r.length; this.kotor.add(n);
    });
    if (Object.keys(paket).length) { this.rev++; this.simpan(); }
  },
  simpan: tunda(() => Toko._simpan(), 700),
  _simpan() { if (!Sesi.saya) return; const o = { meta: { uid: Sesi.saya.id, ver: this.ver, total: this.total, lingkup: this.lingkup, v: VERSI } }; this.kotor.forEach((n) => { o['T_' + n] = Array.from(this.t[n].values()); }); this.kotor.clear(); Lokal.tulis(o); },
  async pulihkan() { const o = await Lokal.baca(), m = o.meta; if (!m || !Sesi.saya || m.uid !== Sesi.saya.id || m.v !== VERSI) return false; Object.keys(PK).forEach((n) => { const a = o['T_' + n] || [], pk = PK[n]; this.t[n] = new Map(a.map((r) => [pk.map((c) => r[c]).join('|'), r])); }); this.ver = m.ver || {}; this.total = m.total || {}; this.lingkup = m.lingkup; this.rev++; this.siap = Object.keys(this.ver).length > 0; return this.siap; },
  semua(n) { return Array.from(this.t[n].values()); }, ambil(n, k) { return this.t[n].get(String(k)); }
};
const lingkup_ = (s) => [s.kode, s.izin, (s.ruangan || []).slice().sort().join()].join('~');

/* ---------- sinkron: hanya mengambil baris yang berubah ---------- */
const Sinkron = {
  akhir: 0, jalan: null,
  terima(d) {
    if (d.kini) Waktu.atur(d.kini); const s = d.saya, l = lingkup_(s), ganti = Toko.lingkup && Toko.lingkup !== l; Sesi.perbarui(s);
    if (ganti) { Toko.kosong(); Toko.lingkup = l; this.akhir = 0; setTimeout(() => this.ambil(true)); return; }                    // hak akses berubah → ambil ulang semua
    Toko.lingkup = l; const ada = Object.keys(d.t).length; Object.assign(Toko.ver, d.v); if (ada) Toko.terap(d.t); Toko.siap = true; this.akhir = Date.now(); return ada;
  },
  /* jawaban tulis sudah membawa baris yang berubah */
  delta(x) { let lanjut = false; if (x.saya && lingkup_(x.saya) !== Toko.lingkup) { this.ambil(true); return; } Object.keys(x.v).forEach((n) => { if (Toko.ver[n] === x.v[n][0]) Toko.ver[n] = x.v[n][1]; else lanjut = true; }); Toko.terap(x.t); Sesi.perbarui(x.saya); if (lanjut) setTimeout(() => this.ambil(true), 50); },
  ambil(diam) {
    if (this.jalan) return this.jalan;
    this.jalan = API.kirim('data.sinkron', { ver: Toko.ver }, { diam, sekali: diam }).then((r) => { this.putus = false; const belum = !Toko.siap; if (this.terima(r.data) || belum) Router.segar(); }).catch((e) => { this.putus = e.code === 'JARINGAN'; if (!Toko.siap) { this.galat = e.message; Router.segar(); } if (!diam) throw e; }).finally(() => { this.jalan = null; });
    return this.jalan;
  },
  mulai() {                                           // cek ringan: 60 detik saat dipakai, 3 menit saat diam, berhenti saat tab tidak terlihat
    let gerak = Date.now(); ['pointerdown', 'keydown'].forEach((e) => addEventListener(e, () => { gerak = Date.now(); }, { passive: true }));
    setInterval(() => { if (document.hidden || !Sesi.token) return; const batas = Date.now() - gerak < 12e4 ? 6e4 : 18e4; if (Date.now() - this.akhir > batas) this.ambil(true); }, 1e4);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Sesi.token && Date.now() - this.akhir > 2e4) this.ambil(true); }); addEventListener('online', () => Sesi.token && this.ambil(true));
  }
};

/* ---------- sesi ---------- */
const Sesi = {
  token: '', saya: null,
  muat() { const s = LS.get('sesi'); if (s && s.token && s.x > Date.now()) { this.token = s.token; this.saya = s.saya; return true; } if (s) this.hapus(); return false; },
  simpan(token, saya, x) { this.token = token; this.saya = saya; this.x = x || (LS.get('sesi') || {}).x || Date.now() + 432e5; LS.set('sesi', { token, saya, x: this.x }); },
  perbarui(s) { if (!s) return; const lama = JSON.stringify(this.saya); this.saya = s; if (JSON.stringify(s) !== lama) { const x = LS.get('sesi'); if (x) { x.saya = s; LS.set('sesi', x); } Kerangka.gambar(); } },
  hapus() { this.token = ''; this.saya = null; LS.set('sesi', null); Toko.kosong(); Toko.lingkup = ''; Baca.c.clear(); Lokal.kosongkan(); Object.keys(HST).forEach((k) => delete HST[k]); },
  berakhir(p) { this.hapus(); Lembar.tutupSemua(); Router.tampil(); if (p) kabar(p, 1); },
  async keluar() { this.hapus(); history.replaceState(null, '', location.pathname); Router.tampil(); }
};
const saya = () => Sesi.saya || {}, peran = (s) => s.indexOf(saya().kode) >= 0, atur = (k) => { const r = Toko.ambil('Pengaturan', k); return r ? r.Nilai : ''; }, tahap = (n) => atur('tahap' + n) !== 'Tidak', bolehProses = () => peran('A') || (peran('P') && saya().izin);
const punyaku = (lok) => peran('A') || (peran('P') && (saya().ruangan || []).indexOf(lok) >= 0);

/* ---------- data turunan (dihitung sekali per perubahan data) ---------- */
const Memo = {}, memo = (k, f) => () => { const m = Memo[k]; if (m && m.rev === Toko.rev) return m.v; const v = f(); Memo[k] = { rev: Toko.rev, v }; return v; };
const KEADAAN = { Tersedia: 'Tersedia', Dipinjam: 'Dipinjam', 'Kurang Baik': 'Kurang_Baik', 'Rusak Berat': 'Rusak_Berat', Hilang: 'Hilang' }, WARNA = { Tersedia: 'hijau', Baik: 'hijau', Dipinjam: 'biru', 'Kurang Baik': 'kuning', 'Rusak Berat': 'merah', Hilang: 'abu', Dihapus: 'abu' }, GRAFIK = { Tersedia: '#1E9E66', Dipinjam: '#3B82E0', 'Kurang Baik': '#B87400', 'Rusak Berat': '#D93A30', Hilang: '#77728F' };
const D = {
  lok: (id) => Toko.ambil('Lokasi', id), namaLok: (id) => { const l = Toko.ambil('Lokasi', id); if (!l) return id || '–'; const i = l.Tingkat === 'Rak' && Toko.ambil('Lokasi', l.ID_Induk); return i ? i.Nama + ', ' + l.Nama : l.Nama; },
  ruang: (id) => { const l = Toko.ambil('Lokasi', id); return l && l.Tingkat === 'Rak' ? l.ID_Induk : id; }, dana: (k) => Toko.ambil('SumberDana', k) || { Kode_Dana: k, Nama: k, Kelompok: 'Lainnya' }, orang: (id) => { const p = Toko.ambil('Pengguna', id); return p ? p.Nama : id === 'SISTEM' ? 'Sistem' : id || '–'; },
  namaDana: (k) => { const d = Toko.ambil('SumberDana', k); return d ? d.Nama.replace(/^Dana\s+/i, '') : k; }, kategori: () => { try { return JSON.parse(atur('kategori')) || []; } catch (e) { return []; } },
  keadaan: (u) => u.Status !== 'Tersedia' ? u.Status : !u.Kondisi || u.Kondisi === 'Baik' ? 'Tersedia' : u.Kondisi, sisa: (d) => (+d.Jumlah || 0) - (+d.Kembali_Baik || 0) - (+d.Kembali_Kurang_Baik || 0) - (+d.Kembali_Rusak_Berat || 0) - (+d.Hilang || 0), aktif: (p) => p.Status === 'Dipinjam' || p.Status === 'Sebagian Kembali',
  detail: memo('detail', () => kelompok(Toko.semua('PinjamanDetail').filter((d) => +d.Jumlah), (d) => d.No_Pinjam)), unitOf: memo('unitOf', () => kelompok(Toko.semua('Unit'), (u) => u.Kode_Barang)), saldoOf: memo('saldoOf', () => kelompok(Toko.semua('Saldo'), (s) => s.Kode_Barang)), perolehanOf: memo('perolehanOf', () => kelompok(Toko.semua('Perolehan'), (p) => p.Kode_Barang)),
  /* siapa memegang apa */
  pegang: memo('pegang', () => { const m = new Map(); Toko.semua('Pinjaman').forEach((p) => { if (!D.aktif(p)) return; (D.detail().get(p.No_Pinjam) || []).forEach((d) => { const s = D.sisa(d); if (!s) return; const k = d.Kode_Unit || [d.Kode_Barang, d.ID_Lokasi_Asal, d.Kode_Dana].join('|'); (m.get(k) || m.set(k, []).get(k)).push({ p, d, sisa: s }); }); }); return m; }),
  /* harga rata-rata pembelian per barang + sumber dana (PRD F15) */
  harga: memo('harga', () => { const m = new Map(); Toko.semua('Perolehan').forEach((p) => { const k = p.Kode_Barang + '|' + p.Kode_Dana, a = m.get(k) || m.set(k, { n: 0, r: 0, th: new Set(), bukti: new Set(), beri: new Set(), kira: false }).get(k); if (p.Harga_Satuan !== '') { a.n += +p.Jumlah; a.r += p.Jumlah * p.Harga_Satuan; } const t = p.Tahun_Anggaran || String(p.Tanggal).slice(0, 4); if (t) a.th.add(t); if (p.No_Bukti) a.bukti.add(p.No_Bukti); if (p.Pemberi_Hibah) a.beri.add(p.Pemberi_Hibah); if (p.Harga_Perkiraan === 'Ya') a.kira = true; }); return m; }),
  sisaStok: memo('sisaStok', () => { const m = new Map(); urut(Toko.semua('StokHabisPakai'), (r) => r.ID_Stok).forEach((r) => m.set(r.Kode_Barang + '|' + r.ID_Lokasi + '|' + r.Kode_Dana, { barang: r.Kode_Barang, lok: r.ID_Lokasi, dana: r.Kode_Dana, sisa: +r.Sisa || 0 })); return Array.from(m.values()); }),
  /* "butir": satuan terkecil untuk pencarian, dashboard, dan laporan */
  butir: memo('butir', () => {
    const a = [], tambah = (b, x) => { const l = x.lok ? D.namaLok(x.lok) : '', dn = Toko.ambil('SumberDana', x.dana); x.b = b; x.ruang = D.ruang(x.lok); x.cari = [b.Nama, b.Kode_Barang, x.unit, x.seri, b.Merek_Tipe, b.Kategori, b.Judul_Pencipta, b.Kode_Resmi, l, x.pemegang, dn ? dn.Nama : ''].join(' ').toLowerCase(); a.push(x); };
    Toko.semua('Unit').forEach((u) => { const kd = D.keadaan(u), b = Toko.ambil('Barang', u.Kode_Barang); if (kd === 'Dihapus' || !b) return; const p = Toko.ambil('Perolehan', u.ID_Perolehan) || {}, g = D.pegang().get(u.Kode_Unit); tambah(b, { unit: u.Kode_Unit, u, lok: u.ID_Lokasi, dana: p.Kode_Dana || 'BLM', kead: kd, n: 1, harga: p.Harga_Satuan === '' ? 0 : +p.Harga_Satuan || 0, th: [p.Tahun_Anggaran || String(p.Tanggal || '').slice(0, 4)].filter(Boolean), pero: p, seri: u.No_Seri, foto: u.ID_Foto || b.ID_Foto, pemegang: g ? g[0].p.Nama_Peminjam : '', pinjam: g && g[0].p }); });
    Toko.semua('Saldo').forEach((s) => { const b = Toko.ambil('Barang', s.Kode_Barang); if (!b) return; const hg = D.harga().get(s.Kode_Barang + '|' + s.Kode_Dana); Object.keys(KEADAAN).forEach((kd) => { const n = +s[KEADAAN[kd]] || 0; if (!n) return; const g = kd === 'Dipinjam' ? D.pegang().get([s.Kode_Barang, s.ID_Lokasi, s.Kode_Dana].join('|')) || [] : []; tambah(b, { unit: '', lok: s.ID_Lokasi, dana: s.Kode_Dana, kead: kd, n, harga: hg && hg.n ? hg.r / hg.n : 0, th: hg ? Array.from(hg.th).sort() : [], foto: b.ID_Foto, pemegang: g.map((x) => x.p.Nama_Peminjam).join(', ') }); }); });
    const st = new Set(); D.sisaStok().forEach((s) => { const b = Toko.ambil('Barang', s.barang); if (!b) return; st.add(s.barang); const hg = D.harga().get(s.barang + '|' + s.dana); tambah(b, { unit: '', habis: 1, lok: s.lok, dana: s.dana, kead: 'Tersedia', n: s.sisa, harga: hg && hg.n ? hg.r / hg.n : 0, th: hg ? Array.from(hg.th) : [], foto: b.ID_Foto, pemegang: '' }); });
    Toko.semua('Barang').forEach((b) => { if (b.Cara_Catat === 'Habis Pakai' && b.Status === 'Aktif' && !st.has(b.Kode_Barang)) tambah(b, { unit: '', habis: 1, lok: '', dana: '', kead: 'Tersedia', n: 0, harga: 0, th: [], foto: b.ID_Foto, pemegang: '' }); });
    return a;
  }),
  saring(f, sumber) {
    const kata = String(f.q || '').toLowerCase().split(/\s+/).filter(Boolean), kel = f.kel;
    return (sumber || D.butir()).filter((x) => (!f.dana || x.dana === f.dana) && (!kel || D.dana(x.dana).Kelompok === kel) && (!f.ruang || x.ruang === f.ruang || x.lok === f.ruang) && (!f.kategori || x.b.Kategori === f.kategori) && (!f.tahun || x.th.indexOf(f.tahun) >= 0) && (!f.kead || x.kead === f.kead) && (!f.barang || x.b.Kode_Barang === f.barang) && (!f.kurang || D.kurangBarang(x)) && (f.habis === undefined || !!x.habis === f.habis) && kata.every((k) => x.cari.indexOf(k) >= 0));
  },
  /* gabungkan butir menjadi baris daftar: satu baris per unit, satu baris per barang jumlah */
  entri(butir) {
    const o = [], m = new Map();
    butir.forEach((x) => { if (x.unit) { o.push({ k: x.unit, b: x.b, unit: x.unit, n: 1, kead: x.kead, lok: x.lok, danas: [x.dana], th: x.th, harga: x.harga, pemegang: x.pemegang, foto: x.foto, x }); return; } let e = m.get(x.b.Kode_Barang); if (!e) { e = { k: x.b.Kode_Barang, b: x.b, unit: '', n: 0, kd: {}, loks: new Set(), dn: new Set(), thn: new Set(), harga: 0, foto: x.foto, habis: x.habis, pg: new Set() }; m.set(x.b.Kode_Barang, e); o.push(e); } e.n += x.n; e.kd[x.kead] = (e.kd[x.kead] || 0) + x.n; if (x.lok) e.loks.add(x.ruang); if (x.dana) e.dn.add(x.dana); x.th.forEach((t) => e.thn.add(t)); e.harga += x.harga * x.n; if (x.pemegang) x.pemegang.split(', ').forEach((p) => e.pg.add(p)); });
    m.forEach((e) => { e.danas = Array.from(e.dn); e.th = Array.from(e.thn).sort(); e.kead = Object.keys(e.kd).length === 1 ? Object.keys(e.kd)[0] : e.kd.Tersedia ? 'Tersedia' : e.kd.Dipinjam ? 'Dipinjam' : Object.keys(e.kd)[0] || 'Tersedia'; e.pemegang = Array.from(e.pg).join(', '); });
    return o;
  },
  /* data pembelian yang belum lengkap menurut sumber dananya (PRD 4.4) */
  kurang(p) { const d = D.dana(p.Kode_Dana), k = d.Kelompok, a = []; if (p.Kode_Dana === 'BLM') return ['sumber dana']; if (k === 'Lainnya') return a; if (k !== 'Hibah' && !p.Tahun_Anggaran) a.push('tahun anggaran'); if (!p.Tanggal) a.push('tanggal'); if (k === 'Hibah' && !p.Pemberi_Hibah) a.push('nama pemberi'); if (p.Harga_Satuan === '') a.push('harga'); if (!p.No_Bukti) a.push('nomor bukti'); return a; },
  belumLengkap: memo('belum', () => peran('AP') ? Toko.semua('Perolehan').filter((p) => (peran('A') || p.Harga_Satuan !== '' || p.No_Bukti !== '' || D.butirBarangku().has(p.Kode_Barang)) && D.kurang(p).length) : []), kurangBarang: (x) => { D._kb = D._kb && D._kb.rev === Toko.rev ? D._kb : { rev: Toko.rev, s: new Set(D.belumLengkap().map((p) => p.Kode_Barang)) }; return D._kb.s.has(x.b.Kode_Barang); }, butirBarangku: memo('barangku', () => new Set(D.butir().filter((x) => punyaku(x.lok)).map((x) => x.b.Kode_Barang))),
  tanggungan: memo('tgg', () => { const m = new Map(), hi = Waktu.hari(); Toko.semua('Pinjaman').forEach((p) => { if (!D.aktif(p) || !p.ID_Peminjam) return; const k = p.Jenis_Peminjam + ':' + p.ID_Peminjam, a = m.get(k) || m.set(k, { k, jenis: p.Jenis_Peminjam, id: p.ID_Peminjam, nama: p.Nama_Peminjam, ket: p.Ket_Peminjam, wa: p.WA, items: [], n: 0, telat: 0, no: new Set() }).get(k); (D.detail().get(p.No_Pinjam) || []).forEach((d) => { const s = D.sisa(d); if (!s) return; const t = p.Tgl_Kembali < hi ? Waktu.selisih(hi, p.Tgl_Kembali) : 0; a.items.push({ p, d, sisa: s, telat: t, b: Toko.ambil('Barang', d.Kode_Barang) || { Nama: d.Kode_Barang } }); a.n += s; if (t) a.telat += s; a.no.add(p.No_Pinjam); }); }); return m; }),
  tanggunganku: () => D.tanggungan().get('Pegawai:' + saya().id) || { items: [], n: 0, telat: 0 }, telat: (p) => D.aktif(p) && p.Tgl_Kembali && p.Tgl_Kembali < Waktu.hari() ? Waktu.selisih(Waktu.hari(), p.Tgl_Kembali) : 0,
  ruangan: memo('ruangan', () => urut(Toko.semua('Lokasi').filter((l) => l.Tingkat === 'Ruangan' && l.Status === 'Aktif'), (l) => l.Nama.toLowerCase().replace(/\d+/g, (x) => x.padStart(4, '0')))), rakOf: (id) => Toko.semua('Lokasi').filter((l) => l.ID_Induk === id && l.Tingkat === 'Rak' && l.Status === 'Aktif'), tempat: () => { const o = []; D.ruangan().forEach((r) => { o.push(r); D.rakOf(r.ID_Lokasi).forEach((k) => o.push(k)); }); return o; },
  danaAktif: () => Toko.semua('SumberDana').filter((d) => d.Status === 'Aktif'), tahun: memo('tahun', () => Array.from(new Set(Toko.semua('Perolehan').map((p) => p.Tahun_Anggaran || String(p.Tanggal).slice(0, 4)).filter(Boolean))).sort().reverse()),
  isiRuang: memo('isiRuang', () => { const m = {}; D.butir().forEach((x) => { if (x.habis) return; const r = m[x.ruang] = m[x.ruang] || { n: 0, cek: 0 }; r.n += x.n; if (x.kead === 'Kurang Baik' || x.kead === 'Rusak Berat') r.cek += x.n; }); return m; }),
  /* pemberitahuan dihitung dari data yang sudah ada */
  kabar: memo('kabar', () => {
    const o = [], t = D.tanggunganku(), hi = Waktu.hari(); if (t.telat) o.push({ ik: 'jam', w: 'kuning', j: t.telat + ' barang Anda terlambat dikembalikan', ke: 'profil' }); else { const d = t.items.filter((x) => Waktu.selisih(x.p.Tgl_Kembali, hi) <= 3).length; if (d) o.push({ ik: 'kalender', w: 'biru', j: d + ' barang Anda jatuh tempo dalam 3 hari', ke: 'profil' }); }
    if (bolehProses()) { const a = Toko.semua('Pinjaman').filter((p) => p.Status === 'Diajukan' && (peran('A') || (D.detail().get(p.No_Pinjam) || []).some((d) => !d.ID_Lokasi_Asal || punyaku(d.ID_Lokasi_Asal)))).length; if (a) o.push({ ik: 'tagihan', w: '', j: a + ' pengajuan pinjaman menunggu diserahkan', ke: 'pinjaman?s=Diajukan' }); const tl = Toko.semua('Pinjaman').filter((p) => D.telat(p)).length; if (tl) o.push({ ik: 'kalenderx', w: 'kuning', j: tl + ' pinjaman terlambat', ke: 'pinjaman?s=Terlambat' }); }
    if (tahap(2) && peran('AP')) { const l = Toko.semua('LaporanKerusakan').filter((r) => r.Status === 'Dilaporkan' && punyaku(r.ID_Lokasi)).length; if (l) o.push({ ik: 'alat', w: 'merah', j: l + ' laporan rusak atau hilang perlu diperiksa', ke: 'laporan-rusak' }); }
    if (tahap(3)) { if (peran('K')) { const u = Toko.semua('Usulan').filter((r) => r.Status === 'Diajukan').length; if (u) o.push({ ik: 'perisai', w: '', j: u + ' usulan menunggu keputusan Anda', ke: 'usulan' }); } if (peran('A')) { const u = Toko.semua('Usulan').filter((r) => r.Status === 'Disetujui').length; if (u) o.push({ ik: 'centangbulat', w: 'hijau', j: u + ' usulan disetujui, siap dilaksanakan', ke: 'usulan?s=Disetujui' }); } if (peran('AP')) { const s = D.stokTipis().length; if (s) o.push({ ik: 'kotak', w: 'kuning', j: s + ' barang habis pakai hampir habis', ke: 'stok' }); } }
    if (peran('A')) { const b = D.belumLengkap().length; if (b) o.push({ ik: 'dompet', w: 'kuning', j: b + ' data pembelian belum lengkap', ke: 'lengkapi' }); }
    return o;
  }),
  stok: memo('stok', () => { const m = new Map(); Toko.semua('Barang').forEach((b) => { if (b.Cara_Catat === 'Habis Pakai' && b.Status === 'Aktif') m.set(b.Kode_Barang, { b, sisa: 0, rinci: [] }); }); D.sisaStok().forEach((s) => { const x = m.get(s.barang); if (x) { x.sisa += s.sisa; if (s.sisa) x.rinci.push(s); } }); return Array.from(m.values()); }), stokTipis: () => D.stok().filter((x) => x.b.Stok_Minimum && x.sisa <= x.b.Stok_Minimum)
};

/* ---------- router ---------- */
const Hal = {}, HST = {}, daftarHal = (id, d) => { Hal[id] = d; };
const Router = {
  kini: null, gulir: {},
  urai() { const a = location.hash.replace(/^#\/?/, '').split('?'), b = a[0].split('/'), q = {}; new URLSearchParams(a[1] || '').forEach((v, k) => { q[k] = v; }); return { id: b[0] || 'beranda', arg: b.slice(1).map(decodeURIComponent).join('/'), q }; },
  ke(x, ganti) { const u = '#/' + x; if (location.hash === u) { this.tampil(); return; } if (ganti) { history.replaceState(null, '', u); this.tampil(); } else location.hash = u; },
  kembali(cadangan) { if (this.dalam > 0) history.back(); else this.ke(cadangan || 'beranda', true); }, dalam: 0,
  tampil(o = {}) {
    const lama = this.kini; if (lama) this.gulir[lama.u] = scrollY; Lembar.tutupSemua(); if (lama && Hal[lama.id] && Hal[lama.id].pergi) Hal[lama.id].pergi(lama);
    if (!Sesi.token) { document.body.classList.remove('masuk-ok'); this.kini = { id: 'masuk', u: 'masuk', q: {}, st: {} }; Kerangka.lepas(); $('#app').innerHTML = String(Hal.masuk.gambar(this.kini)); if (Hal.masuk.siap) Hal.masuk.siap(this.kini); return; }
    let r = this.urai(); if (saya().wajibGanti && r.id !== 'sandi') r = { id: 'sandi', arg: '', q: {} }; let H = Hal[r.id]; if (!H || (H.peran && !peran(H.peran)) || (H.modul && Toko.siap && !tahap(H.modul))) { r = { id: 'beranda', arg: '', q: {} }; H = Hal.beranda; history.replaceState(null, '', '#/beranda'); }
    r.u = r.id + '/' + r.arg; r.st = HST[r.u] = HST[r.u] || {}; if (H.masuk) H.masuk(r); this.kini = r; Kerangka.pasang(); Kerangka.kepala(H, r);
    this.isi(H, r, true); scrollTo(0, o.mundur ? this.gulir[r.u] || 0 : 0);
  },
  isi(H, r, baru) {
    const el = $('#isi'), butuh = !Toko.siap && r.id !== 'sandi'; let s;
    try { s = butuh ? Rangka(Sinkron.galat) : H.gambar(r); } catch (e) { console.error(e); s = h`<div class="kosong"><span class="ubin merah">${ik('galat', 'b')}</span><b>Halaman ini gagal ditampilkan</b><p>${e.message}</p><button class="tbl" data-a="segarkan">Muat ulang data</button></div>`; }
    el.className = 'isi' + (H.sempit ? ' sempit' : '') + (H.kaki ? ' berkaki' : ''); el.innerHTML = '<div class="hal' + (baru ? ' masuk' : '') + '">' + s + '</div>'; if (!butuh && H.siap) H.siap(r, el);
  },
  /* data berubah di latar: gambar ulang tanpa kedip, posisi gulir dan ketikan tetap */
  segar: tunda(() => Router._segar(), 40),
  _segar() { const r = this.kini; if (!r || !Sesi.token || r.id === 'masuk') return; Kerangka.lencana(); const H = Hal[r.id]; if (!H || ((H.form || document.querySelector('dialog[open]')) && $('#isi .hal') && !$('#isi .rangka'))) return; const f = document.activeElement, id = f && $('#isi').contains(f) && f.id, sel = id && f.selectionStart !== undefined && /text|search|^$/.test(f.type || '') ? [f.selectionStart, f.selectionEnd] : null, y = scrollY, geser = $$('#isi .saring, #isi .tabel-w').map((x) => x.scrollLeft); this.isi(H, r); $$('#isi .saring, #isi .tabel-w').forEach((x, i) => { if (geser[i]) x.scrollLeft = geser[i]; }); if (id) { const g = document.getElementById(id); if (g) { g.focus({ preventScroll: true }); if (sel) try { g.setSelectionRange(sel[0], sel[1]); } catch (e) { } } } if (scrollY !== y) scrollTo(0, y); },
  ulang() { const r = this.kini; if (r) { const y = scrollY; this.isi(Hal[r.id], r); if (scrollY !== y) scrollTo(0, y); } }
};
const segar = () => Router.ulang(), ke = (x, g) => Router.ke(x, g);
