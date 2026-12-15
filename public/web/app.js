// ---------- Pengaturan dasar ----------
const API = '/api';
let token = sessionStorage.getItem('token') || '';
let sudahLogin = !!token;
let halaman = 1;
let lastPage = 1;

const $ = (id) => document.getElementById(id);

// Mencegah teks dari database dibaca sebagai HTML (XSS)
const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

// Pembungkus fetch: menambah header, token, dan membaca JSON
async function api(path, opsi = {}) {
    const headers = { Accept: 'application/json', ...(opsi.headers || {}) };
    if (opsi.body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;

    const res = await fetch(API + path, { ...opsi, headers });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
}

// Respons bisa berupa array langsung atau { data: [...] }
const baris = (j) => (Array.isArray(j) ? j : j.data || []);

// Ambil pesan error dari respons (detail, message, atau daftar errors validasi)
function pesanError(data, cadangan) {
    const errors = data.errors ? Object.values(data.errors).flat().join(' ') : '';
    const teks = ((data.detail || data.message || '') + ' ' + errors).trim();
    return teks || cadangan;
}

// Warna avatar dari nama (selalu sama untuk nama yang sama)
function warnaAvatar(nama) {
    let h = 0;
    for (const c of String(nama)) h = (h * 31 + c.codePointAt(0)) % 360;
    return `background:hsl(${h} 80% 93%);color:hsl(${h} 55% 38%)`;
}

// Kelas warna untuk persen ulasan positif
function kelasRating(persen) {
    const n = Number(persen);
    if (n >= 80) return 'tinggi';
    if (n >= 60) return 'sedang';
    return 'rendah';
}

// ---------- Tab ----------
document.querySelectorAll('nav button').forEach((btn) => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('nav button').forEach((b) =>
            b.classList.toggle('active', b === btn));
        document.querySelectorAll('.tab').forEach((t) =>
            t.classList.toggle('active', t.id === btn.dataset.tab));

        $('judul-halaman').textContent = btn.dataset.judul || btn.textContent.trim();

        if (btn.dataset.tab === 'top') muatTop();
        if (btn.dataset.tab === 'statistik') muatStatistik();
        if (btn.dataset.tab === 'monitoring') muatMonitoring();
        if (btn.dataset.tab === 'akun') muatAkun();

        // Pembaruan otomatis hanya berjalan selama tab Monitoring terbuka
        aturMonitor(btn.dataset.tab === 'monitoring');
    });
});

// Kolom cari di bilah atas: pindah ke tab Daftar lalu cari
$('form-atas').addEventListener('submit', (e) => {
    e.preventDefault();
    $('q').value = $('q-atas').value.trim();
    halaman = 1;
    document.querySelector('nav button[data-tab="daftar"]').click();
    muatDaftar();
});

// ---------- Tab Daftar ----------
function kartu(g) {
    const gratis = g.is_free === true || g.is_free === 1 || Number(g.price) === 0;
    const harga = gratis ? 'Gratis' : '$' + Number(g.price).toFixed(2);
    const tags = String(g.genres || '').split(';').filter(Boolean).slice(0, 3)
        .map((t) => `<span class="tag">${esc(t)}</span>`).join('');
    const inisial = Array.from(String(g.name || '?'))[0].toUpperCase();

    // Tombol hapus hanya muncul kalau sudah login
    const tombolHapus = token
        ? `<button class="hapus" data-appid="${esc(g.appid)}"
                   data-nama="${esc(g.name)}">Hapus</button>`
        : '';

    return `
        <article class="kartu">
            <div class="kartu-atas">
                <div class="avatar" style="${warnaAvatar(g.name)}">${esc(inisial)}</div>
                <div>
                    <h3>${esc(g.name)}</h3>
                    <p class="meta">${esc(g.developer)} · ${esc(g.release_year)}</p>
                </div>
            </div>
            <div class="tags">${tags}</div>
            <div class="kartu-bawah">
                <span class="harga">${esc(harga)}</span>
                <span class="rating-pill ${kelasRating(g.positive_pct)}">${esc(g.positive_pct)}% positif</span>
            </div>
            ${tombolHapus}
        </article>`;
}

async function muatDaftar() {
    const q = $('q').value.trim();
    const p = new URLSearchParams({ page: halaman, per_page: 12 });
    let path;

    if (q) {
        p.set('q', q);
        path = '/games/search?' + p;
    } else {
        if ($('genre').value.trim()) p.set('genre', $('genre').value.trim());
        if ($('min').value !== '') p.set('min_price', $('min').value);
        if ($('max').value !== '') p.set('max_price', $('max').value);
        path = '/games?' + p;
    }

    $('info').textContent = 'Memuat...';
    const r = await api(path);

    if (!r.ok) {
        $('info').textContent = 'Gagal: ' + (r.data.detail || 'status ' + r.status);
        $('hasil').innerHTML = '';
        return;
    }

    const j = r.data;
    lastPage = j.last_page || 1;

    // Kalau halaman sekarang melewati halaman terakhir (mis. setelah hapus), mundur
    if (halaman > lastPage) {
        halaman = lastPage;
        return muatDaftar();
    }

    $('info').textContent = `${angka(j.total)} game ditemukan`;
    $('hasil').innerHTML = baris(j).map(kartu).join('') || '<p class="kosong">Tidak ada hasil.</p>';
    $('halaman').textContent = `Halaman ${j.current_page} dari ${lastPage}`;
    $('prev').disabled = halaman <= 1;
    $('next').disabled = halaman >= lastPage;
}

$('form-cari').addEventListener('submit', (e) => {
    e.preventDefault();
    halaman = 1;
    muatDaftar();
});
$('prev').addEventListener('click', () => { halaman--; muatDaftar(); });
$('next').addEventListener('click', () => { halaman++; muatDaftar(); });

// Hapus game (satu listener untuk semua tombol, lewat event delegation)
$('hasil').addEventListener('click', async (e) => {
    const tombol = e.target.closest('.hapus');
    if (!tombol) return;

    const appid = tombol.dataset.appid;
    const nama = tombol.dataset.nama;

    if (!confirm(`Hapus game "${nama}" (appid ${appid})?`)) return;

    const key = prompt('Masukkan API key:');
    if (!key) return;

    const r = await api('/games/' + encodeURIComponent(appid), {
        method: 'DELETE',
        headers: { 'X-API-KEY': key },
    });

    if (!r.ok) {
        alert(`Gagal menghapus (${r.status}): ${pesanError(r.data, 'terjadi kesalahan.')}`);
        return;
    }

    await muatDaftar();
    $('info').textContent += ` · "${nama}" berhasil dihapus`;
});

// ---------- Tab Top ----------
async function muatTop() {
    const r = await api('/games/top?limit=' + $('limit').value);
    if (!r.ok) {
        $('hasil-top').innerHTML = '<li class="kosong">Gagal memuat data.</li>';
        return;
    }
    $('hasil-top').innerHTML = baris(r.data).map((g, i) => {
        const persen = Number(g.positive_pct) || 0;
        return `
        <li class="top-item">
            <span class="rank">${i + 1}</span>
            <div class="top-info">
                <strong>${esc(g.name)}</strong>
                <span class="meta">${Number(g.positive_ratings).toLocaleString('id-ID')} ulasan positif</span>
                <div class="trek"><div class="isi" style="width:${persen}%"></div></div>
            </div>
            <span class="rating-pill ${kelasRating(persen)}">${esc(g.positive_pct)}%</span>
        </li>`;
    }).join('');
}
$('limit').addEventListener('change', muatTop);

// ---------- Tab Statistik ----------
function tabel(el, judulKolom, kolom, data) {
    const kepala = judulKolom.map((j) => `<th>${j}</th>`).join('');
    const isi = data.map((d) =>
        '<tr>' + kolom.map((k) => `<td>${esc(d[k])}</td>`).join('') + '</tr>'
    ).join('');
    el.innerHTML = `<tr>${kepala}</tr>${isi}`;
}

async function muatStatistik() {
    const [g, t] = await Promise.all([api('/stats/genre'), api('/stats/year')]);

    tabel($('tabel-genre'),
        ['Genre', 'Jumlah game', 'Harga rata-rata', 'Rata-rata positif (%)'],
        ['genre', 'total_games', 'avg_price', 'avg_positive_pct'],
        baris(g.data));

    tabel($('tabel-tahun'),
        ['Tahun', 'Jumlah game', 'Harga rata-rata', 'Rata-rata positif (%)'],
        ['release_year', 'total_games', 'avg_price', 'avg_positive_pct'],
        baris(t.data));
}

// ---------- Tab Monitoring (Four Golden Signals) ----------
let timerMonitor = null;

const angka = (n) => Number(n).toLocaleString('id-ID');
const ms = (n) => angka(n) + ' ms';
const KOSONG = '<p class="kosong">Belum ada data. Coba buka tab lain dulu.</p>';

// Satu kartu sinyal: judul, angka utama, beberapa baris rincian, dan warna status
function isiPanel(judul, utama, rincian, nada = '') {
    const daftar = rincian
        .map(([label, nilai]) => `<li><span>${esc(label)}</span><strong>${esc(nilai)}</strong></li>`)
        .join('');
    return `
        <h3>${esc(judul)}</h3>
        <div class="angka ${nada}">${esc(utama)}</div>
        <ul>${daftar}</ul>`;
}

// Kartu besar di atas: status kesehatan server secara ringkas
function isiHero(lat, err) {
    const p95 = Number(lat.p95_ms);
    const alasan = [];
    if (p95 > 500) alasan.push('ada halaman yang lambat');
    if (err.error_4xx > 0) alasan.push('ada permintaan yang ditolak');

    let status = 'Sehat';
    let nada = 'ok';
    let kalimat = 'Semua ukuran masih dalam batas wajar.';

    if (err.error_5xx > 0) {
        status = 'Bermasalah';
        nada = 'bahaya';
        kalimat = 'Ada kesalahan dari sisi server.';
    } else if (alasan.length) {
        status = 'Perlu perhatian';
        nada = 'waspada';
        kalimat = alasan.join(' dan ').replace(/^./, (c) => c.toUpperCase()) + '.';
    }

    const posisi = Math.min((p95 / 1000) * 100, 100);

    return `
        <div class="hero-kiri">
            <span class="hero-label">Kesehatan server</span>
            <div class="hero-status ${nada}">${status}</div>
            <p>${esc(kalimat)}</p>
        </div>
        <div class="hero-kanan">
            <div class="meter-judul"><span>Waktu terlambat (p95)</span><strong>${ms(p95)}</strong></div>
            <div class="meter"><i style="left:${posisi}%"></i></div>
            <div class="meter-skala"><span>Cepat</span><span>Lambat</span></div>
        </div>`;
}

// Grafik batang traffic per menit (SVG). Bagian merah = request yang error.
// Garis kuning = rata-rata latency per menit (skala sendiri).
function grafikTraffic(data) {
    if (!data.length) return KOSONG;

    const W = 600, H = 200, kiri = 34, atas = 10, bawah = 24;
    const tinggi = H - atas - bawah;
    const slot = (W - kiri - 6) / data.length;
    const lebar = Math.min(slot * 0.7, 36);
    const maks = Math.max(...data.map((d) => Number(d.jumlah)), 1);
    const langkah = Math.ceil(data.length / 10);

    let isi = '';

    // Garis bantu dan angka sumbu Y
    [0, 0.5, 1].forEach((f) => {
        const y = atas + tinggi - f * tinggi;
        isi += `<line class="gr" x1="${kiri}" x2="${W - 6}" y1="${y}" y2="${y}"/>`
             + `<text class="sb" x="${kiri - 6}" y="${y + 4}" text-anchor="end">${Math.round(maks * f)}</text>`;
    });

    // Batang request dan error
    data.forEach((d, i) => {
        const x = kiri + slot * i + (slot - lebar) / 2;
        const h = (Number(d.jumlah) / maks) * tinggi;
        const he = (Number(d.error) / maks) * tinggi;

        isi += `<g><title>${esc(d.menit)} - ${esc(d.jumlah)} request, ${esc(d.error)} error, rata-rata ${esc(d.rata_ms)} ms</title>`
             + `<rect class="bar" x="${x}" y="${atas + tinggi - h}" width="${lebar}" height="${h}" rx="3"/>`
             + (he > 0 ? `<rect class="bar-err" x="${x}" y="${atas + tinggi - he}" width="${lebar}" height="${he}" rx="3"/>` : '')
             + '</g>';

        if (i % langkah === 0) {
            isi += `<text class="sb" x="${x + lebar / 2}" y="${H - 6}" text-anchor="middle">${esc(d.menit)}</text>`;
        }
    });

    // Garis latency rata-rata per menit
    const maksMs = Math.max(...data.map((d) => Number(d.rata_ms)), 1);
    const titik = data.map((d, i) => {
        const x = kiri + slot * i + slot / 2;
        const y = atas + tinggi - (Number(d.rata_ms) / maksMs) * tinggi;
        return `${x},${y}`;
    });
    isi += `<polyline class="garis-ms" points="${titik.join(' ')}"/>`;
    data.forEach((d, i) => {
        const [x, y] = titik[i].split(',');
        isi += `<circle class="titik-ms" cx="${x}" cy="${y}" r="3.5"><title>${esc(d.menit)} - rata-rata ${esc(d.rata_ms)} ms</title></circle>`;
    });

    return `<svg viewBox="0 0 ${W} ${H}" class="svg" role="img" aria-label="Grafik traffic per menit">${isi}</svg>
        <p class="legenda"><i class="k biru"></i> Request <i class="k merah"></i> Error
            <i class="k kuning"></i> Latency rata-rata (puncak ${ms(maksMs)})</p>`;
}

// Batang horizontal: panjang = rata-rata, garis tegak = p95
function grafikLatency(data) {
    if (!data.length) return KOSONG;

    const maks = Math.max(...data.map((d) => Number(d.p95_ms)), 1);

    const baris = data.map((d) => {
        const rata = Number(d.rata_ms);
        const p95 = Number(d.p95_ms);
        const nada = p95 > 500 ? 'bahaya' : (p95 > 200 ? 'waspada' : '');
        const nama = String(d.endpoint).replace('api/', '');

        return `<div class="hbar" title="${esc(d.endpoint)} - p95 ${esc(p95)} ms">
            <div class="hl">${esc(nama)}</div>
            <div class="trek">
                <div class="isi ${nada}" style="width:${(rata / maks) * 100}%"></div>
                <div class="p95" style="left:${(p95 / maks) * 100}%"></div>
            </div>
            <div class="hv">${ms(rata)}</div>
        </div>`;
    }).join('');

    return baris + `<p class="legenda"><i class="k hijau"></i> Rata-rata <i class="k garis"></i> p95</p>`;
}

// Donat komposisi status HTTP (2xx, 3xx, 4xx, 5xx)
function grafikStatus(perStatus) {
    const kel = { 2: 0, 3: 0, 4: 0, 5: 0 };
    Object.entries(perStatus).forEach(([s, n]) => {
        const k = Math.floor(Number(s) / 100);
        kel[k] = (kel[k] || 0) + Number(n);
    });

    const total = Object.values(kel).reduce((a, b) => a + b, 0);
    if (!total) return KOSONG;

    const warna = { 2: '#12b76a', 3: '#2f6bff', 4: '#f79009', 5: '#f04438' };
    const nama = { 2: '2xx berhasil', 3: '3xx alihan', 4: '4xx salah klien', 5: '5xx salah server' };

    let dari = 0;
    const potong = [];
    const legenda = [];

    [2, 3, 4, 5].forEach((k) => {
        if (!kel[k]) return;
        const sampai = dari + (kel[k] / total) * 100;
        potong.push(`${warna[k]} ${dari}% ${sampai}%`);
        dari = sampai;
        legenda.push(`<li><i class="k" style="background:${warna[k]}"></i> ${nama[k]} <strong>${angka(kel[k])}</strong></li>`);
    });

    const sukses = Math.round((kel[2] / total) * 1000) / 10;

    return `<div class="donat-wrap">
        <div class="donat" style="background:conic-gradient(${potong.join(',')})">
            <span>${angka(sukses)}%<small>sukses</small></span>
        </div>
        <ul class="lg">${legenda.join('')}</ul>
    </div>`;
}

// Bar memori terhadap batas PHP, plus angka request berjalan dan ukuran database
function grafikSaturation(sat) {
    const batas = /^(\d+)M$/i.test(sat.batas_memori_php) ? parseInt(sat.batas_memori_php) : null;

    const bar = (label, mb) => {
        const persen = batas ? (mb / batas) * 100 : 0;
        const nada = persen > 70 ? 'bahaya' : (persen > 40 ? 'waspada' : '');
        const teks = batas ? `${angka(mb)} MB dari ${batas} MB (${angka(Math.round(persen))}%)` : `${angka(mb)} MB`;
        return `<div class="prog">
            <div class="pl"><span>${label}</span><strong>${teks}</strong></div>
            <div class="trek"><div class="isi ${nada}" style="width:${Math.min(persen, 100)}%"></div></div>
        </div>`;
    };

    return bar('Memori puncak per request', sat.memori_maks_mb)
        + bar('Memori rata-rata per request', sat.memori_rata_mb)
        + bar('Memori proses PHP', sat.memori_proses_mb)
        + `<div class="chip-baris">
            <span class="chip">Request berjalan <strong>${angka(sat.request_berjalan)}</strong></span>
            <span class="chip">Database <strong>${angka(sat.ukuran_database_mb)} MB</strong></span>
            <span class="chip">Log tersimpan <strong>${angka(sat.baris_log_tersimpan)}</strong></span>
            <span class="chip">CPU <strong>${sat.beban_cpu ? sat.beban_cpu.join(' / ') : 'tidak tersedia (Windows)'}</strong></span>
        </div>`;
}

async function muatMonitoring() {
    const r = await api('/monitoring?menit=' + $('m-menit').value);

    if (!r.ok) {
        $('m-pesan').textContent = 'Gagal memuat monitoring (status ' + r.status + ').';
        return;
    }
    $('m-pesan').textContent = '';

    const d = r.data;
    const lat = d.latency;
    const tra = d.traffic;
    const err = d.errors;
    const sat = d.saturation;

    $('m-waktu').textContent = 'Diperbarui ' + new Date().toLocaleTimeString('id-ID');

    // Kartu besar status kesehatan
    $('m-hero').innerHTML = isiHero(lat, err);

    // Kartu ringkas. Latency kuning kalau p95 > 500 ms
    $('m-latency').innerHTML = isiPanel(
        'Latency', ms(lat.rata_ms) + ' rata-rata',
        [['p95', ms(lat.p95_ms)], ['Terlama', ms(lat.maks_ms)]],
        lat.p95_ms > 500 ? 'waspada' : '');

    const metode = Object.entries(tra.per_method).map(([m, n]) => `${m} ${n}`).join(', ') || '-';
    $('m-traffic').innerHTML = isiPanel(
        'Traffic', angka(tra.total_request) + ' request',
        [['Per menit', angka(tra.request_per_menit)], ['Method', metode]]);

    $('m-errors').innerHTML = isiPanel(
        'Errors', angka(err.persen_error) + '% error',
        [['4xx (salah klien)', angka(err.error_4xx)], ['5xx (salah server)', angka(err.error_5xx)]],
        err.error_5xx > 0 ? 'bahaya' : (err.error_4xx > 0 ? 'waspada' : ''));

    const batas = /^(\d+)M$/i.test(sat.batas_memori_php) ? parseInt(sat.batas_memori_php) : null;
    const persenMemori = batas ? (sat.memori_maks_mb / batas) * 100 : 0;
    $('m-saturation').innerHTML = isiPanel(
        'Saturation', angka(sat.memori_maks_mb) + ' MB memori',
        [['Batas PHP', sat.batas_memori_php], ['Sedang berjalan', angka(sat.request_berjalan)]],
        persenMemori > 70 ? 'waspada' : '');

    // Grafik
    $('c-traffic').innerHTML = grafikTraffic(tra.per_menit);
    $('c-latency').innerHTML = grafikLatency(tra.total_request ? lat.per_endpoint : []);
    $('c-status').innerHTML = grafikStatus(err.per_status);
    $('c-saturation').innerHTML = grafikSaturation(sat);

    // Log request terbaru (diambil dari tabel request_logs)
    $('m-tabel-log').innerHTML =
        '<tr><th>Waktu</th><th>Method</th><th>Endpoint</th><th>Status</th><th>Durasi</th></tr>'
        + (d.log_terbaru || []).map((l) => `
            <tr>
                <td>${esc(String(l.created_at).slice(11))}</td>
                <td>${esc(l.method)}</td>
                <td>${esc(l.path)}</td>
                <td><span class="st s${Math.floor(l.status / 100)}">${esc(l.status)}</span></td>
                <td>${ms(l.duration_ms)}</td>
            </tr>`).join('');

    // Tabel rincian (dilipat)
    tabel($('m-tabel-endpoint'),
        ['Endpoint', 'Jumlah', 'Rata-rata (ms)', 'p95 (ms)', 'Terlama (ms)', 'Error'],
        ['endpoint', 'jumlah', 'rata_ms', 'p95_ms', 'maks_ms', 'error'],
        tra.total_request ? lat.per_endpoint : []);

    tabel($('m-tabel-menit'),
        ['Menit', 'Request', 'Rata-rata (ms)', 'Error'],
        ['menit', 'jumlah', 'rata_ms', 'error'],
        tra.per_menit);

    tabel($('m-tabel-status'),
        ['Status', 'Jumlah'],
        ['status', 'jumlah'],
        Object.entries(err.per_status).map(([status, jumlah]) => ({ status, jumlah })));

    tabel($('m-tabel-saturation'),
        ['Ukuran', 'Nilai'],
        ['nama', 'nilai'],
        [
            { nama: 'Memori rata-rata per request', nilai: sat.memori_rata_mb + ' MB' },
            { nama: 'Memori puncak per request', nilai: sat.memori_maks_mb + ' MB' },
            { nama: 'Memori proses PHP', nilai: sat.memori_proses_mb + ' MB' },
            { nama: 'Batas memori PHP', nilai: sat.batas_memori_php },
            { nama: 'Request sedang berjalan', nilai: sat.request_berjalan },
            { nama: 'Ukuran database', nilai: sat.ukuran_database_mb + ' MB' },
            { nama: 'Baris log tersimpan', nilai: angka(sat.baris_log_tersimpan) },
            { nama: 'Beban CPU', nilai: sat.beban_cpu ? sat.beban_cpu.join(' / ') : 'tidak tersedia (Windows)' },
        ]);
}

// Nyalakan atau matikan pembaruan otomatis
function aturMonitor(aktif) {
    clearInterval(timerMonitor);
    timerMonitor = null;
    if (aktif && $('m-auto').checked) {
        timerMonitor = setInterval(muatMonitoring, 5000);
    }
}

$('m-muat').addEventListener('click', muatMonitoring);
$('m-menit').addEventListener('change', muatMonitoring);
$('m-auto').addEventListener('change', () => aturMonitor(true));

// ---------- Tab Akun ----------
// user = null  -> tampilkan form login (atau register kalau sedang dipilih)
// user = objek -> tampilkan kotak akun
function tampilAkun(user) {
    $('box-user').hidden = !user;
    if (user) {
        $('form-login').hidden = true;
        $('form-register').hidden = true;
        $('nama-user').textContent = user.name;
    } else {
        gantiForm('login');
    }

    // Lencana status login di bilah atas
    $('status-user').textContent = user ? user.name : 'Belum login';
    $('status-user').classList.toggle('aktif', !!user);

    // Status login berubah -> muat ulang daftar supaya tombol Hapus muncul/hilang
    if (!!user !== sudahLogin) {
        sudahLogin = !!user;
        muatDaftar();
    }
}

function gantiForm(mana) {
    $('form-login').hidden = mana !== 'login';
    $('form-register').hidden = mana !== 'register';
}

$('ke-register').addEventListener('click', (e) => {
    e.preventDefault();
    $('pesan-login').textContent = '';
    gantiForm('register');
});
$('ke-login').addEventListener('click', (e) => {
    e.preventDefault();
    $('pesan-register').textContent = '';
    gantiForm('login');
});

async function muatAkun() {
    if (!token) { tampilAkun(null); return; }
    const r = await api('/auth/me');
    if (!r.ok) {
        token = '';
        sessionStorage.removeItem('token');
        tampilAkun(null);
        return;
    }
    tampilAkun(r.data);
}

// Login dipakai bersama oleh form login dan register (login otomatis)
async function prosesLogin(email, password) {
    const r = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    });
    if (!r.ok) return r;

    token = r.data.access_token;
    sessionStorage.setItem('token', token);
    await muatAkun();
    return r;
}

$('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await prosesLogin($('email').value, $('password').value);

    if (!r.ok) {
        $('pesan-login').textContent = pesanError(r.data, 'Login gagal.');
        return;
    }
    $('password').value = '';
    $('pesan-login').textContent = '';
});

$('form-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pesan = $('pesan-register');
    pesan.className = 'pesan';

    if ($('r-password').value !== $('r-konfirmasi').value) {
        pesan.textContent = 'Konfirmasi password tidak sama.';
        return;
    }

    const email = $('r-email').value;
    const password = $('r-password').value;

    const r = await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
            name: $('r-nama').value,
            email,
            password,
            password_confirmation: $('r-konfirmasi').value,
        }),
    });

    if (!r.ok) {
        pesan.textContent = pesanError(r.data, 'Pendaftaran gagal.');
        return;
    }

    // Berhasil daftar -> langsung login
    const l = await prosesLogin(email, password);
    if (!l.ok) {
        pesan.className = 'pesan ok';
        pesan.textContent = 'Akun dibuat. Silakan login.';
        gantiForm('login');
        return;
    }
    $('form-register').reset();
    pesan.textContent = '';
});

$('btn-logout').addEventListener('click', async () => {
    await api('/auth/logout', { method: 'POST' });
    token = '';
    sessionStorage.removeItem('token');
    tampilAkun(null);
});

$('form-tambah').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api('/games', {
        method: 'POST',
        headers: { 'X-API-KEY': $('t-key').value },
        body: JSON.stringify({
            name: $('t-name').value,
            genres: $('t-genres').value,
            price: Number($('t-price').value),
            release_date: $('t-date').value,
            positive_ratings: Number($('t-pos').value),
            negative_ratings: Number($('t-neg').value),
        }),
    });

    const pesan = $('pesan-tambah');
    if (r.status === 201) {
        pesan.className = 'pesan ok';
        pesan.textContent = 'Berhasil disimpan dengan appid ' + r.data.appid;
        $('form-tambah').reset();
        muatDaftar();
        return;
    }

    pesan.className = 'pesan';
    pesan.textContent = `Gagal (${r.status}): ${pesanError(r.data, '')}`;
});

// ---------- Mulai ----------
muatDaftar();
if (token) muatAkun();
