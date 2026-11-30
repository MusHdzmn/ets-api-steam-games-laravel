# Steam Store Games API

REST API dan halaman web untuk dataset Kaggle *Steam Store Games (Clean dataset)* oleh nikdavis
(27.075 game, data Mei 2019). Dibuat dengan Laravel 12 dan MySQL, diuji dengan Postman.

Proyek untuk ETS Pemrograman API. Catatan proses belajarnya ada di [`CATATAN.md`](CATATAN.md).

## Fitur

- CRUD game: daftar dengan filter dan pagination, pencarian nama, peringkat, detail, tambah, ubah, hapus.
- Statistik per genre dan per tahun rilis.
- Keamanan berlapis: login **JWT**, **API key** untuk menulis data, logout dengan blacklist token.
- **Monitoring** *Four Golden Signals* (Latency, Traffic, Errors, Saturation): setiap request dicatat ke database dan file log, ditampilkan sebagai dashboard di web dan endpoint JSON.
- Halaman web (HTML, CSS, JavaScript biasa) di `/web/` untuk memakai API tanpa Postman.
- Koleksi Postman: 27 request, 62 tes otomatis.

## Yang dibutuhkan

- XAMPP (MySQL) atau MySQL/MariaDB lain
- PHP 8.2 atau lebih baru dan Composer
- Git
- Postman (untuk pengujian)

Cek di terminal: `php -v` dan `composer -V`.

## Pemasangan

1. Jalankan **MySQL** di XAMPP Control Panel.
2. Buat database di phpMyAdmin (tab SQL):

   ```sql
   CREATE DATABASE steam_learn CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

3. Unduh proyek dan pasang library:

   ```
   git clone https://github.com/MusHdzmn/ets-api-steam-games-laravel.git
   cd ets-api-steam-games-laravel
   composer install
   ```

4. Siapkan file pengaturan:

   ```
   copy .env.example .env
   php artisan key:generate
   php artisan jwt:secret
   ```

   (Di Linux atau macOS pakai `cp` sebagai ganti `copy`.)

5. Buka `.env`, lalu atur database dan API key:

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

   `JWT_SECRET` sudah terisi otomatis oleh `php artisan jwt:secret`.
   **Jangan** mengunggah `.env` ke Git. File itu sudah masuk `.gitignore`.

6. Buat tabel dan isi data:

   ```
   php artisan migrate
   php artisan games:import
   ```

   Hasil yang benar: `Berhasil mengimpor 27075 game.`

7. Jalankan server (biarkan terminal tetap terbuka):

   ```
   php artisan serve
   ```

   - API: http://127.0.0.1:8000/api
   - Halaman web: http://127.0.0.1:8000/web/

Setelah mengubah `.env`, jalankan `php artisan config:clear` lalu mulai ulang `php artisan serve`.

## Endpoint

Alamat dasar: `http://127.0.0.1:8000/api`. Kirim header `Accept: application/json` pada semua request.

### Akun

| Method | Path | Akses | Keterangan | Status |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | publik | daftar (`name`, `email`, `password`, `password_confirmation`) | 201 / 422 |
| POST | `/auth/login` | publik | masuk (`email`, `password`), mengembalikan `access_token` | 200 / 401 |
| GET | `/auth/me` | token | data akun pemilik token | 200 / 401 |
| POST | `/auth/refresh` | token | tukar token dengan yang baru | 200 / 401 |
| POST | `/auth/logout` | token | cabut token (masuk blacklist) | 200 / 401 |

### Game dan statistik

| Method | Path | Akses | Keterangan | Status |
| --- | --- | --- | --- | --- |
| GET | `/games` | publik | daftar. Filter: `genre`, `min_price`, `max_price`. Paging: `page`, `per_page` (1 sampai 100) | 200 |
| GET | `/games/search?q=` | publik | cari nama game | 200 / 422 |
| GET | `/games/top` | publik | peringkat rating. Opsi: `limit`, `min_votes` (bawaan 1000) | 200 |
| GET | `/games/{appid}` | publik | detail satu game | 200 / 404 |
| POST | `/games` | token + API key | tambah game | 201 / 401 / 422 |
| PUT | `/games/{appid}` | token + API key | ubah game | 200 / 401 / 404 / 422 |
| DELETE | `/games/{appid}` | token + API key | hapus game | 200 / 401 / 404 |
| GET | `/stats/genre` | publik | jumlah game, harga dan rating rata-rata per genre | 200 |
| GET | `/stats/year` | publik | jumlah game, harga dan rating rata-rata per tahun | 200 |
| GET | `/monitoring?menit=60` | publik | ringkasan Latency, Traffic, Errors, Saturation, dan log terbaru (`menit` 1 sampai 1440) | 200 |

## Keamanan

| Lapisan | Cara kerja |
| --- | --- |
| JWT | Login menghasilkan token (berlaku 60 menit). Kirim sebagai header `Authorization: Bearer <token>`. |
| API key | Operasi tulis (`POST`, `PUT`, `DELETE`) juga butuh header `X-API-KEY` yang sama dengan `API_KEY` di `.env`. |
| Logout | Token dimasukkan ke blacklist sehingga langsung tidak berlaku. |
| Validasi | Input yang salah ditolak dengan `422` dan pesan yang jelas. |
| Basis data | Semua query lewat Eloquent (parameter terikat), aman dari SQL injection. |

Tanpa token, endpoint yang dilindungi menjawab `401`. Tanpa atau dengan API key salah, penulisan data juga `401`.

Contoh:

```
POST /api/auth/login
{ "email": "kamu@mail.com", "password": "rahasia123" }

POST /api/games
Authorization: Bearer <token>
X-API-KEY: <API_KEY dari .env>
```

## Halaman web

Buka http://127.0.0.1:8000/web/ (server harus berjalan). Lima tab:

- **Daftar:** cari nama, filter genre dan harga, pagination.
- **Top:** peringkat game terbaik (5, 10, atau 20).
- **Statistik:** tabel per genre dan per tahun.
- **Monitoring:** dashboard empat sinyal dengan grafik dan log request terbaru (lihat bagian Monitoring).
- **Akun:** daftar, login, logout, tambah game, dan hapus game (tombol Hapus tampil setelah login).

API key tidak tertanam di kode web. Kamu mengetiknya sendiri saat menambah atau menghapus game.

File: `public/web/index.html`, `style.css`, `app.js`.

## Monitoring

Setiap request ke API dicatat oleh middleware `MonitorRequests` ke tabel `request_logs` dan ke file `storage/logs/monitoring-TANGGAL.log` (level `info`, `warning` untuk 4xx, `error` untuk 5xx). Request ke `/api/monitoring` sendiri tidak dicatat.

| Sinyal | Yang diukur |
| --- | --- |
| Latency | rata-rata, p95, dan terlama; juga per endpoint |
| Traffic | jumlah request, request per menit, per method, per menit (grafik) |
| Errors | jumlah dan persen 4xx dan 5xx, komposisi per status |
| Saturation | memori PHP terhadap batas, request berjalan, ukuran database, jumlah log |

Contoh: `GET /api/monitoring?menit=60`. Hasilnya JSON berisi `latency`, `traffic`, `errors`, `saturation`, dan `log_terbaru`.
Di web, buka tab **Monitoring** (pembaruan otomatis tiap 5 detik). Beban CPU hanya tersedia di Linux dan macOS, di Windows bernilai `null`.

## Pengujian di Postman

1. Klik **Import**, pilih `postman/Steam_Games_API.postman_collection.json`.
2. Buka **Variables** pada koleksi, lalu isi:
   - `base_url` = `http://127.0.0.1:8000/api`
   - `api_key` = nilai `API_KEY` di `.env`
   - `token` dan `new_id` dibiarkan kosong, terisi otomatis oleh skrip.
3. Klik kanan koleksi, pilih **Run collection**, jalankan berurutan.

Hasil yang benar: **27 request, 62 tes, semuanya lulus**. Folder `Auth - Logout` sengaja berada paling akhir,
karena Logout mencabut token yang dipakai folder lain.

## Data dan proses cleaning

Hasil cleaning sudah ada di `database/data/steam_clean.csv`. Skripnya di `cleaning/clean_data.py`
(Python + pandas) dengan data mentah `cleaning/data/steam_raw.csv`. Mengulangnya opsional:
`cd cleaning`, lalu `python clean_data.py`.

1. Hapus duplikat berdasarkan `appid`.
2. Rapikan spasi. `developer` dan `publisher` kosong diisi "Unknown".
3. Seragamkan `release_date` ke `YYYY-MM-DD`, tambah `release_year`.
4. Pecah `owners` menjadi `owners_min` dan `owners_max`.
5. Tambah kolom turunan `positive_pct` dan `is_free`.
6. Pilih 15 dari 18 kolom yang relevan.

Mengembalikan data ke kondisi awal (menghapus semua perubahan): `php artisan games:import`.

## Struktur penting

| Lokasi | Isi |
| --- | --- |
| `routes/api.php` | daftar URL API |
| `app/Http/Controllers/` | `GameController`, `StatsController`, `AuthController`, `MonitoringController` |
| `app/Http/Middleware/CheckApiKey.php` | pemeriksa header `X-API-KEY` |
| `app/Http/Middleware/MonitorRequests.php` | pencatat setiap request (monitoring) |
| `app/Http/Controllers/MonitoringController.php` | menghitung empat sinyal |
| `app/Models/Game.php` | model tabel `games` |
| `app/Models/RequestLog.php` | model tabel `request_logs` |
| `app/Console/Commands/ImportGames.php` | perintah `games:import` |
| `database/migrations/` | rancangan tabel |
| `public/web/` | halaman web |
| `postman/` | koleksi Postman |