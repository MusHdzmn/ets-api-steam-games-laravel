<div align="center">

# 🎮 Steam Store Games API

REST API dan dashboard web untuk **27.075 game Steam**, lengkap dengan keamanan JWT dan monitoring *Four Golden Signals*.

![Laravel](https://img.shields.io/badge/Laravel-12-FF2D20?logo=laravel&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-8.2+-777BB4?logo=php&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-MariaDB-4479A1?logo=mysql&logoColor=white)
![Postman](https://img.shields.io/badge/Postman-63%20tes%20lulus-FF6C37?logo=postman&logoColor=white)
![Auth](https://img.shields.io/badge/Auth-JWT%20%2B%20API%20Key-2f6bff)

[Fitur](#-fitur) · [Mulai cepat](#-mulai-cepat) · [Endpoint](#-endpoint) · [Keamanan](#-keamanan) · [Monitoring](#-monitoring) · [Postman](#-pengujian-di-postman)

</div>

---

Proyek Pemrograman API (ETS dan UAS) dengan dataset Kaggle
[*Steam Store Games (Clean dataset)*](https://www.kaggle.com/datasets/nikdavis/steam-store-games) oleh nikdavis (data Mei 2019).
Catatan proses belajar ada di [`CATATAN.md`](CATATAN.md).

## ✨ Fitur

| | Fitur | Keterangan |
| --- | --- | --- |
| 📚 | **CRUD game** | Daftar dengan filter dan pagination, cari nama, peringkat, detail, tambah, ubah, hapus |
| 📊 | **Statistik** | Jumlah game, harga, dan rating rata-rata per genre dan per tahun |
| 🔐 | **Keamanan berlapis** | Login JWT, API key untuk menulis data, logout dengan blacklist token |
| 📈 | **Monitoring** | Latency, Traffic, Errors, Saturation: dicatat ke database dan file log |
| 🖥️ | **Dashboard web** | HTML, CSS, dan JavaScript biasa di `/web/`, tanpa perlu Postman |
| ✅ | **Pengujian** | Koleksi Postman: 27 request, 63 tes otomatis |

## 🚀 Mulai cepat

**Yang dibutuhkan:** XAMPP (MySQL) atau MySQL/MariaDB lain, PHP 8.2+, Composer, Git, dan Postman untuk pengujian.
Cek versi: `php -v` dan `composer -V`.

**1. Jalankan MySQL** di XAMPP Control Panel, lalu buat database di phpMyAdmin (tab SQL):

```sql
CREATE DATABASE steam_learn CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

**2. Unduh proyek dan pasang library:**

```
git clone https://github.com/MusHdzmn/ets-api-steam-games-laravel.git
cd ets-api-steam-games-laravel
composer install
```

**3. Siapkan pengaturan:**

```
copy .env.example .env
php artisan key:generate
php artisan jwt:secret
```

> Di Linux atau macOS pakai `cp` sebagai ganti `copy`.

**4. Isi `.env`:**

```
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=steam_learn
DB_USERNAME=root
DB_PASSWORD=

API_KEY=isi_dengan_kunci_acak_buatanmu
```

Membuat API key acak:

```
php -r "echo bin2hex(random_bytes(24));"
```

> ⚠️ **Jangan** mengunggah `.env` ke Git. File itu sudah masuk `.gitignore`.

**5. Buat tabel dan isi data:**

```
php artisan migrate
php artisan games:import
```

Hasil yang benar: `Berhasil mengimpor 27075 game.`

**6. Jalankan server** (biarkan terminal tetap terbuka):

```
php artisan serve
```

| Apa | Alamat |
| --- | --- |
| API | http://127.0.0.1:8000/api |
| Dashboard web | http://127.0.0.1:8000/web/ |

> 💡 Setelah mengubah `.env`, jalankan `php artisan config:clear` lalu mulai ulang `php artisan serve`.

## 🖥️ Dashboard web

Buka http://127.0.0.1:8000/web/ saat server berjalan. Menu di sisi kiri, pencarian dan status login di bilah atas, konten dalam kartu. Tampilan menyesuaikan layar kecil.

| Menu | Isi |
| --- | --- |
| **Daftar** | Cari nama, filter genre dan harga, pagination |
| **Top** | Peringkat game terbaik (5, 10, atau 20) |
| **Statistik** | Tabel per genre dan per tahun |
| **Monitoring** | Empat sinyal dengan grafik dan log request terbaru, diperbarui tiap 5 detik |
| **Akun** | Daftar, login, logout, tambah game, hapus game |

API key tidak tertanam di kode web. Kamu mengetiknya sendiri saat menambah atau menghapus game.
File: `public/web/index.html`, `style.css`, `app.js`.

## 🔌 Endpoint

Alamat dasar: `http://127.0.0.1:8000/api`. Kirim header `Accept: application/json` pada semua request.

<details open>
<summary><b>Akun</b></summary>

| Method | Path | Akses | Keterangan | Status |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | publik | daftar (`name`, `email`, `password`, `password_confirmation`) | 201 / 422 |
| POST | `/auth/login` | publik | masuk (`email`, `password`), mengembalikan `access_token` | 200 / 401 |
| GET | `/auth/me` | token | data akun pemilik token | 200 / 401 |
| POST | `/auth/refresh` | token | tukar token dengan yang baru | 200 / 401 |
| POST | `/auth/logout` | token | cabut token (masuk blacklist) | 200 / 401 |

</details>

<details open>
<summary><b>Game, statistik, dan monitoring</b></summary>

| Method | Path | Akses | Keterangan | Status |
| --- | --- | --- | --- | --- |
| GET | `/games` | publik | daftar. Filter: `genre`, `min_price`, `max_price`. Paging: `page`, `per_page` (1 sampai 100) | 200 |
| GET | `/games/search?q=` | publik | cari nama game | 200 / 422 |
| GET | `/games/top` | publik | peringkat rating. Opsi: `limit`, `min_votes` (bawaan 1000) | 200 |
| GET | `/games/{appid}` | publik | detail satu game | 200 / 404 |
| POST | `/games` | token + API key | tambah game | 201 / 401 / 422 |
| PUT | `/games/{appid}` | token + API key | ubah game | 200 / 401 / 404 / 422 |
| DELETE | `/games/{appid}` | token + API key | hapus game | 200 / 401 / 404 |
| GET | `/stats/genre` | publik | statistik per genre | 200 |
| GET | `/stats/year` | publik | statistik per tahun rilis | 200 |
| GET | `/monitoring?menit=60` | publik | ringkasan empat sinyal dan log terbaru (`menit` 1 sampai 1440) | 200 |

</details>

Contoh alur menambah game:

```
POST /api/auth/login
{ "email": "kamu@mail.com", "password": "rahasia123" }

POST /api/games
Authorization: Bearer <token>
X-API-KEY: <API_KEY dari .env>
```

## 🔐 Keamanan

| Lapisan | Cara kerja |
| --- | --- |
| **JWT** | Login menghasilkan token (berlaku 60 menit). Kirim sebagai `Authorization: Bearer <token>` |
| **API key** | Operasi tulis (`POST`, `PUT`, `DELETE`) juga butuh header `X-API-KEY` yang sama dengan `API_KEY` di `.env` |
| **Logout** | Token masuk blacklist sehingga langsung tidak berlaku |
| **Validasi** | Input yang salah ditolak dengan `422` dan pesan yang jelas |
| **Basis data** | Semua query lewat Eloquent (parameter terikat), aman dari SQL injection |

Tanpa token, endpoint yang dilindungi menjawab `401`. Tanpa API key atau dengan API key salah, penulisan data juga `401`.

## 📈 Monitoring

Setiap request ke API dicatat oleh middleware `MonitorRequests` ke tabel `request_logs` dan ke file `storage/logs/monitoring-TANGGAL.log`.
Level log: `info`, `warning` untuk 4xx, `error` untuk 5xx. Request ke `/api/monitoring` sendiri tidak dicatat.

| Sinyal | Yang diukur |
| --- | --- |
| ⏱️ **Latency** | rata-rata, p95, dan terlama; juga per endpoint |
| 🚦 **Traffic** | jumlah request, request per menit, per method, grafik per menit |
| ❌ **Errors** | jumlah dan persen 4xx dan 5xx, komposisi per status |
| 🧠 **Saturation** | memori PHP terhadap batas, request berjalan, ukuran database, jumlah log |

Contoh: `GET /api/monitoring?menit=60` menghasilkan JSON berisi `latency`, `traffic`, `errors`, `saturation`, dan `log_terbaru`.
Beban CPU hanya tersedia di Linux dan macOS, di Windows bernilai `null`.

## ✅ Pengujian di Postman

1. Klik **Import**, pilih `postman/Steam_Games_API.postman_collection.json`.
2. Buka **Variables** pada koleksi, lalu isi:
   - `base_url` = `http://127.0.0.1:8000/api`
   - `api_key` = nilai `API_KEY` di `.env`
   - `token` dan `new_id` dibiarkan kosong, terisi otomatis oleh skrip.
3. Klik kanan koleksi, pilih **Run collection**, jalankan berurutan.

Hasil yang benar: **27 request, 63 tes, semuanya lulus**.
Folder `Auth - Logout` sengaja paling akhir karena Logout mencabut token yang dipakai folder lain.

## 🧹 Data dan proses cleaning

<details>
<summary><b>Lihat langkah cleaning</b></summary>

Hasil cleaning sudah ada di `database/data/steam_clean.csv`. Skripnya di `cleaning/clean_data.py` (Python + pandas) dengan data mentah `cleaning/data/steam_raw.csv`.
Mengulangnya opsional: `cd cleaning`, lalu `python clean_data.py`.

1. Hapus duplikat berdasarkan `appid`.
2. Rapikan spasi. `developer` dan `publisher` kosong diisi "Unknown".
3. Seragamkan `release_date` ke `YYYY-MM-DD`, tambah `release_year`.
4. Pecah `owners` menjadi `owners_min` dan `owners_max`.
5. Tambah kolom turunan `positive_pct` dan `is_free`.
6. Pilih 15 dari 18 kolom yang relevan.

Mengembalikan data ke kondisi awal (menghapus semua perubahan): `php artisan games:import`.

</details>

## 🗂️ Struktur penting

<details>
<summary><b>Lihat lokasi file</b></summary>

| Lokasi | Isi |
| --- | --- |
| `routes/api.php` | daftar URL API |
| `app/Http/Controllers/` | `GameController`, `StatsController`, `AuthController`, `MonitoringController` |
| `app/Http/Middleware/CheckApiKey.php` | pemeriksa header `X-API-KEY` |
| `app/Http/Middleware/MonitorRequests.php` | pencatat setiap request |
| `app/Models/Game.php` | model tabel `games` |
| `app/Models/RequestLog.php` | model tabel `request_logs` |
| `app/Console/Commands/ImportGames.php` | perintah `games:import` |
| `database/migrations/` | rancangan tabel |
| `public/web/` | dashboard web |
| `postman/` | koleksi Postman |

</details>

## ⚠️ Batasan yang diketahui

- **Rate limit belum diterapkan.** Usulan: middleware `throttle` Laravel yang menjawab `429`.
- Endpoint `/api/monitoring` bersifat publik. Untuk penggunaan nyata sebaiknya dilindungi token.
- Pendaftaran akun terbuka untuk siapa saja dan belum ada peran (admin atau pengguna biasa).
- `php artisan serve` hanya untuk pengembangan: memproses satu request pada satu waktu dan memakai HTTP, bukan HTTPS.

---

<div align="center">

Dibuat untuk tugas Pemrograman API · Laravel 12 · MySQL

</div>