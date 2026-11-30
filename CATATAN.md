# Catatan Belajar: REST API Game Steam (Laravel + MySQL)

Proyek latihan ETS Pemrograman API. Dataset: *Steam Store Games (Clean dataset)* dari Kaggle (nikdavis).
Tujuan: memahami fondasinya (HTTP, database, Laravel), bukan hanya membuatnya jadi.

Cara memakai catatan ini: setiap selesai satu langkah, centang daftarnya dan tulis hasilnya. Setelah Git dipakai, tiap langkah di-`git commit` supaya riwayat commit jadi jurnal belajarmu.
Riwayat commit jadi jurnal belajarmu.

## Lingkungan

| Alat | Versi / keterangan |
| --- | --- |
| Sistem | Windows, VS Code |
| XAMPP | MariaDB 10.4.32 (MySQL), Apache |
| PHP | 8.2.12 |
| Composer | 2.10.0 |
| Laravel | 12 (dipilih otomatis oleh Composer karena PHP 8.2) |
| Pengujian | Postman |
| Folder proyek | `C:\Projects\steam_learn` (sengaja di luar OneDrive) |

**Kenapa di luar OneDrive:** path Windows dibatasi sekitar 260 karakter dan folder `vendor` punya path yang dalam; OneDrive juga menyinkronkan puluhan ribu file kecil dan kadang mengunci file saat Composer menulis.

## Langkah 0: cek alat

```
php -v
composer -V
```

- `php -v` menampilkan versi PHP. Laravel 12 butuh PHP 8.2 atau lebih baru.
- `composer -V` menampilkan versi Composer, pengelola paket PHP (seperti `pip` di Python atau `npm` di JavaScript).
- MySQL di XAMPP harus berwarna hijau sebelum lanjut.

## Langkah 1: buat proyek Laravel

```
cd C:\Projects
composer create-project laravel/laravel steam_learn
cd steam_learn
code .
php artisan serve
```

- `create-project laravel/laravel steam_learn` mengunduh kerangka Laravel dan semua library ke folder baru `steam_learn`.
- Kalau nama folder tidak ditulis, Composer memakai nama bawaan `laravel`. Perbaikannya: `ren laravel steam_learn`.
- Composer mengecek versi PHP dan memilih versi Laravel yang cocok (v13 butuh PHP 8.3, jadi dipilih Laravel 12).
- `php artisan serve` menjalankan server pengembangan di `http://127.0.0.1:8000`.

Isi folder yang penting:

| Folder / file | Fungsi |
| --- | --- |
| `routes/` | Daftar URL dan ke mana URL itu diarahkan |
| `app/` | Kode aplikasi: controller (logika) dan model (akses data) |
| `database/` | Migration (rancangan tabel) dan data |
| `.env` | Pengaturan khusus komputer ini (koneksi database), tidak diunggah ke Git |
| `vendor/` | Library hasil unduhan Composer, jangan diedit |
| `artisan` | Alat perintah Laravel (`php artisan ...`) |

Hasil: [x] halaman sambutan Laravel muncul di browser.

## Langkah 2: sambungkan ke MySQL

**2a. Buat database kosong** (phpMyAdmin, tab SQL):

```sql
CREATE DATABASE steam_learn CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

- `utf8mb4` bisa menyimpan semua huruf (termasuk huruf Jepang pada judul game).
- `unicode_ci` membuat pembandingan teks tidak membedakan huruf besar dan kecil.

**2b. Atur `.env`:**

```
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=steam_learn
DB_USERNAME=root
DB_PASSWORD=
```

- `root` tanpa password adalah bawaan XAMPP; hanya cocok untuk belajar di komputer sendiri.
- `.env` berisi pengaturan rahasia dan berbeda tiap komputer, jadi tidak ikut ke Git.

**2c. Jalankan migration:**

```
php artisan migrate
```

- Migration adalah file PHP yang mendefinisikan tabel; `migrate` menjalankannya ke database di `.env`.
- Ini sekaligus tes koneksi: kalau salah, langsung error.
- `php artisan migrate:status` menunjukkan migration mana yang sudah `Ran`. "Nothing to migrate" berarti semuanya sudah dijalankan, bukan error.

Hasil: [x] tiga baris DONE (`users`, `cache`, `jobs`), [x] tabelnya terlihat di phpMyAdmin.

## Langkah 3: aktifkan fitur API

```
php artisan install:api
```

- Laravel punya dua jenis route. `routes/web.php` untuk halaman browser (memakai sesi dan CSRF), `routes/api.php` untuk API (*stateless*, alamat otomatis berawalan `/api`).
- Sejak Laravel 11, `routes/api.php` tidak dibuat bawaan. Perintah ini membuatnya, mendaftarkannya di `bootstrap/app.php`, dan memasang Sanctum (autentikasi token, belum kita pakai).
- Route pertama: `Route::get('/', fn)` yang mengembalikan JSON lewat `response()->json([...])`.
- Alamat `http://127.0.0.1:8000` menampilkan halaman sambutan (route web). Alamat `http://127.0.0.1:8000/api` menampilkan JSON (route API).
- `php artisan route:list --path=api` menampilkan semua route API yang terdaftar.

Hasil: [x] `/api` menampilkan `{"message":"Steam Store Games API"}`.

## Langkah 4: migration tabel `games`

```
php artisan make:migration create_games_table
```

- Migration adalah gambar rancangan tabel dalam kode. Strukturnya tercatat di Git, dan siapa pun bisa membangun tabel yang sama.
- `appid` dipakai sebagai primary key (unik dari Steam), bukan `id()` auto-increment.
- `->index()` dipasang hanya pada kolom yang sering dicari: `name`, `release_year`, `price`.
- `->nullable()` untuk data yang memang bisa kosong (`release_date`, `release_year`, `positive_pct`), lebih jujur daripada mengisi angka palsu.
- `decimal(8,2)` untuk uang (bukan `float`, supaya tidak ada galat pembulatan).
- Tidak ada `timestamps()` karena data dari Kaggle, bukan dibuat aplikasi.

Hasil: [x] `create_games_table ... DONE`, [x] 15 kolom terlihat di phpMyAdmin.

## Langkah 5: model `Game`

```
php artisan make:model Game
```

- Model adalah kelas PHP yang mewakili satu tabel (Eloquent ORM). `Game::where(...)->get()` diterjemahkan jadi SQL.
- Laravel punya asumsi bawaan: kelas `Game` berarti tabel `games`, primary key `id`, auto-increment, ada `created_at`/`updated_at`. Tabel kita menyimpang, jadi diatur: `$primaryKey = 'appid'`, `$incrementing = false`, `$timestamps = false`.
- `$guarded = []` mengizinkan semua kolom diisi lewat `create()`/`update()` (aman karena input divalidasi di controller).
- `casts()`: `price` dan `positive_pct` jadi `float`, `is_free` jadi `boolean`, `release_date` jadi `date:Y-m-d`. Tanpa ini MySQL mengirim desimal sebagai teks.
- `php artisan tinker` adalah terminal interaktif untuk mencoba kode. `App\Models\Game::count();` menghasilkan jumlah baris.

Hasil: [x] `Game::count()` di Tinker menghasilkan angka tanpa error.

## Langkah 6: impor data CSV

```
php artisan make:command ImportGames
php artisan games:import
```

- Mengisi 27.075 baris tidak masuk akal lewat tangan, jadi dibuat perintah artisan sendiri yang bisa diulang.
- `$signature = 'games:import {file=database/data/steam_clean.csv}'`: nama perintah dan argumen opsional.
- `fgetcsv()` membaca satu baris CSV per panggilan (hemat memori). Baris pertama adalah header.
- `array_combine($header, $row)` membuat array berkunci, jadi kode terbaca (`$r['price']`).
- Insert **per 500 baris** (`Game::insert($batch)`): jauh lebih cepat daripada satu-satu, dan aman dari batas parameter MySQL.
- `Game::truncate()` di awal supaya perintah bisa dijalankan berulang tanpa data dobel.
- `mapRow()` menerjemahkan teks CSV ke tipe yang benar: `(int)`, `(float)`, `'True'` jadi boolean, sel kosong jadi `NULL` atau `'Unknown'`.
- Sisa baris terakhir (di luar kelipatan 500) harus dimasukkan setelah loop (`if ($batch)`), kalau tidak hilang.

Hasil: [x] `Berhasil mengimpor 27075 game.` Tinker: `count()` = 27075, `find(10)->name` = Counter-Strike, game gratis = 2560.

## Langkah 7: route dan controller

Pola: **route** hanya menunjuk "URL ini ditangani siapa", **controller** berisi logikanya.

```
php artisan make:controller GameController
php artisan make:controller StatsController
```

| Method | URL | Fungsi | Status |
| --- | --- | --- | --- |
| GET | `/api/games` | daftar + filter + pagination | 200 |
| GET | `/api/games/search?q=` | cari nama | 200 / 422 |
| GET | `/api/games/top` | peringkat rating | 200 |
| GET | `/api/games/{appid}` | satu game | 200 / 404 |
| POST | `/api/games` | tambah game | 201 / 422 |
| PUT | `/api/games/{appid}` | ubah game | 200 / 404 / 422 |
| DELETE | `/api/games/{appid}` | hapus game | 200 / 404 |
| GET | `/api/stats/genre` | statistik per genre | 200 |
| GET | `/api/stats/year` | statistik per tahun | 200 |

Konsep yang dipelajari:

- **Path vs query string:** `/games/10` menunjuk satu sumber; `?genre=RPG&max_price=30` menyaring daftar.
- **REST:** URL menyebut bendanya, method menyebut tindakannya. URL `/games/10` sama, method berbeda: GET (lihat), PUT (ubah), DELETE (hapus).
- **Pagination:** `paginate(20)` agar tidak mengirim 27 ribu baris sekaligus. `per_page` dibatasi 1 sampai 100.
- **Filter opsional:** `$request->filled('x')` melewati syarat kalau parameter tidak dikirim.
- **Genre disimpan sebagai teks gabungan** (`Action;Indie`), jadi pencocokan genre utuh memakai 4 kondisi OR (`= g`, `g;%`, `%;g`, `%;g;%`). `LIKE '%Sport%'` saja akan ikut mencocokkan "Sports".
- **Urutan route penting:** `/games/search` dan `/games/top` harus di atas `/games/{appid}`. `whereNumber('appid')` jadi pengaman kedua.
- **Validasi:** `Validator::make(...)` dengan respons 422 buatan sendiri (selalu JSON, tidak bergantung header `Accept`). `sometimes` pada update berarti "validasi hanya kalau dikirim".
- **Data turunan dihitung server:** `is_free` dari `price`, `release_year` dari `release_date`, `positive_pct` dari jumlah ulasan.
- **`top` memakai `min_votes`** (bawaan 1000) agar game dengan 3 ulasan positif tidak mengalahkan game dengan ratusan ribu ulasan.
- **Agregasi:** statistik tahun dikerjakan MySQL (`GROUP BY`, `COUNT`, `AVG`); statistik genre dikerjakan PHP karena genre tersimpan sebagai teks gabungan (kelemahan desain kolom tunggal).
- **SQL injection:** Eloquent mengirim nilai sebagai parameter terikat, input tidak ditempel mentah ke SQL.
- **Status code:** 200 sukses, 201 dibuat, 404 tidak ada, 422 data tidak valid.

Hasil: [x] semua endpoint bekerja, angka cocok dengan perhitungan dari CSV (Action 11903, Sports 1322, Sport 0, tahun 2018 = 8160 game).

## Langkah 8: Postman

Struktur koleksi `Steam Games API`:

| Folder | Isi | Tujuan |
| --- | --- | --- |
| 1 Info | Root | Apakah server hidup? |
| 2 Games - Baca | daftar, filter, detail, detail tidak ada, cari, cari tanpa q, top | Semua cara membaca data, sukses dan gagal |
| 3 Games - Tulis | tambah, tambah gagal, ubah, ubah gagal, ubah tidak ada, hapus, hapus tidak ada | Menulis data dengan aman |
| 4 Statistik | genre, tahun | Ringkasan data |

- **Variabel koleksi:** `base_url` = `http://127.0.0.1:8000/api` (diketik sendiri); `new_id` terisi otomatis oleh skrip di request Tambah game.
- **Skrip "Before" di koleksi:** `pm.request.headers.upsert({ key: 'Accept', value: 'application/json' });` supaya semua galat berupa JSON.
- **Body POST/PUT:** tab Body, pilih `raw`, ubah `Text` menjadi `JSON`. Tanpa itu Laravel tidak membaca body dan semua kolom wajib dianggap kosong.
- **Skrip "After" (tes otomatis):** `pm.test('nama', () => { ... })` dengan `pm.response.to.have.status(200)` dan `pm.expect(nilai).to.eql(x)`.
- **Urutan di folder 3 penting** karena Runner berjalan dari atas ke bawah: Tambah, Tambah gagal, Ubah, Ubah gagal, Ubah tidak ada, Hapus, Hapus tidak ada. `Ubah` dan `Hapus` memakai `{{new_id}}` dari Tambah.
- **Uji jalur sukses dan jalur gagal.** API yang baik juga menolak input salah dengan jelas (404, 422).

Hasil: [x] Runner: 17 request, **40 tes, 40 lulus, 0 gagal**.

## Langkah 9: keamanan JWT

Sampai Langkah 8 semua endpoint terbuka. Sekarang API dikunci dengan **JWT** (JSON Web Token): setelah login server memberi token, dan token itu dikirim di setiap request yang butuh izin.

```
composer require php-open-source-saver/jwt-auth
php artisan vendor:publish --provider="PHPOpenSourceSaver\JWTAuth\Providers\LaravelServiceProvider"
php artisan jwt:secret
```

- `jwt:secret` membuat kunci penanda tangan token dan menulisnya ke `.env` (`JWT_SECRET`). Kunci ini rahasia, tidak boleh masuk Git.
- Di `config/auth.php` ditambah guard `api` dengan `driver => jwt`. *Guard* = cara Laravel mengenali "siapa yang sedang mengakses".
- Model `User` mengimplementasikan `JWTSubject` (`getJWTIdentifier()` dan `getJWTCustomClaims()`).
- Masa berlaku token **60 menit** (`JWT_TTL`). Setelah itu token ditolak dan harus login lagi atau `refresh`.
- Sanctum (dipasang otomatis oleh `install:api`) tidak kita pakai. Yang dipakai JWT.

Endpoint autentikasi (`AuthController`):

| Method | URL | Fungsi | Status |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | daftar akun | 201 / 422 |
| POST | `/api/auth/login` | masuk, dapat token | 200 / 401 |
| GET | `/api/auth/me` | data akun pemilik token | 200 / 401 |
| POST | `/api/auth/refresh` | tukar token lama dengan yang baru | 200 / 401 |
| POST | `/api/auth/logout` | cabut token | 200 / 401 |

Aturan akses (`routes/api.php`):

- **Publik:** `/`, register, login, semua `GET /games...` dan `GET /stats/...`.
- **Wajib token** (`middleware auth:api`): `me`, `refresh`, `logout`, dan semua penulisan data.
- Tanpa token, jawabannya `401` berbentuk JSON: `{"detail":"Tidak terautentikasi. Sertakan token JWT yang valid."}`. Ini diatur di `bootstrap/app.php` dengan menangkap `AuthenticationException`.
- Login memakai pesan sama untuk email salah dan password salah: `Email atau password salah` (jangan memberi tahu penyerang mana yang benar).

Hasil: [x] login mengembalikan `access_token`, `token_type: bearer`, `expires_in`. [x] `/auth/me` dengan token = 200, tanpa token = 401.

## Langkah 10: API key dan logout

JWT membuktikan **siapa** kamu. Untuk operasi yang mengubah data kita tambah lapisan kedua, **API key**: kunci kiriman header `X-API-KEY`. Jadi menulis data butuh **dua** syarat: token JWT yang sah dan API key yang benar.

```
php artisan make:middleware CheckApiKey
```

- `.env` diberi `API_KEY=...`, dibuat acak: `php -r "echo bin2hex(random_bytes(24));"`.
- `config/services.php` membaca `'api_key' => env('API_KEY')`. Kode tidak boleh memanggil `env()` langsung di luar config, karena setelah `config:cache` nilainya jadi kosong.
- `CheckApiKey` membandingkan header dengan nilai config memakai `hash_equals()` (perbandingan waktu-konstan, tahan serangan timing). Kalau salah: `401` dengan `{"detail":"API key tidak valid. Sertakan header X-API-KEY."}`.
- Middleware didaftarkan sebagai alias `apikey` di `bootstrap/app.php`.
- Route `POST`, `PUT`, `DELETE /games` ada di grup `auth:api` **dan** `apikey`.
- Setelah mengubah `.env`: `php artisan config:clear`, lalu restart `php artisan serve`.

**Logout** mencabut token sebelum masa berlakunya habis. Token dimasukkan ke *blacklist* (`auth('api')->logout()`), sehingga token yang sama langsung ditolak walau belum 60 menit.

- Respons logout: `{"message":"Berhasil logout"}`.
- Setelah logout, `/auth/me` dengan token lama = `401`. Harus login lagi untuk token baru.
- JWT tidak punya "sesi" di server, jadi blacklist adalah satu-satunya cara mencabut token lebih awal.
- Pembatasan percobaan login (`throttle:5,1` = 5 kali per menit) dipasang di route login untuk menahan tebak password. Cek aktif atau tidaknya dengan `php artisan route:list --path=api/auth/login -v`.

Daftar lapisan keamanan:

| Lapisan | Melindungi dari |
| --- | --- |
| JWT (`auth:api`) | akses tanpa identitas |
| API key (`X-API-KEY`) | akun sah yang tidak berwenang menulis data |
| Blacklist saat logout | token yang masih berlaku tapi sudah tidak dipakai |
| Validasi (422) | data tidak masuk akal |
| Parameter terikat Eloquent | SQL injection |
| `hash_equals` | tebakan kunci lewat selisih waktu |
| Throttle login | tebak password berulang |

Hasil: [x] tanpa API key = 401, dengan key salah = 401, dengan token dan key benar = 201. [x] setelah logout token lama = 401.

## Langkah 11: Postman diperbarui (25 request, 55 tes)

Koleksi ditambah folder autentikasi dan tes keamanan.

| Folder | Isi |
| --- | --- |
| 1 Info | Root |
| Auth | Register, Login, Me, Me tanpa token (401) |
| 2 Games - Baca | daftar, filter, detail, detail tidak ada, cari, cari tanpa q, top |
| 3 Games - Tulis | tambah, tambah gagal, ubah, ubah gagal, ubah tidak ada, hapus, hapus tidak ada, plus tes tanpa API key (401) |
| 4 Statistik | genre, tahun |
| Auth - Logout (**paling akhir**) | Logout, Me setelah logout (401), Login ulang |

- **Variabel koleksi:** `base_url`, `token`, `new_id`, `api_key`.
- **Authorization:** di tingkat koleksi dipilih Bearer Token dengan nilai `{{token}}`, request lain memakai *Inherit auth from parent*.
- **Skrip "After response" di Login:** menyimpan token ke variabel koleksi: `pm.collectionVariables.set('token', pm.response.json().access_token);`
- **Skrip "Before request" di folder Games - Tulis:** menambah header `X-API-KEY` dari `{{api_key}}` (`pm.request.headers.upsert(...)`).
- **Runner memakai "No Environment"**, jadi skrip harus memakai `pm.collectionVariables`, bukan `pm.environment`.
- **Urutan folder penting.** Logout mencabut token. Kalau Logout berada di tengah, semua folder sesudahnya gagal 401. Karena itu trio Logout, Me setelah logout, Login ulang ditaruh di folder terakhir.

Hasil: [x] Runner: **25 request, 55 tes, 55 lulus, 0 gagal**, total sekitar 6,0 detik, rata-rata 148 ms (statistik genre paling lambat, sekitar 1,4 detik).

## Langkah 12: halaman web (frontend)

Antarmuka web untuk API, dibuat dengan HTML, CSS, dan JavaScript biasa (tanpa framework), di `public/web/`:

| File | Isi |
| --- | --- |
| `index.html` | kerangka halaman dan empat tab: Daftar, Top, Statistik, Akun |
| `style.css` | tampilan tema gelap |
| `app.js` | logika: memanggil API dengan `fetch`, lalu menampilkan hasilnya |

- Alamat: `http://127.0.0.1:8000/web/` (folder `public/` disajikan langsung oleh server, tidak perlu route). Karena satu alamat dengan API (*same-origin*), tidak perlu mengatur CORS.
- **Daftar:** pencarian nama (`/games/search`), filter genre dan harga (`/games`), pagination 12 kartu per halaman.
- **Top:** peringkat dengan pilihan jumlah (5, 10, 20).
- **Statistik:** dua tabel dari `/stats/genre` dan `/stats/year`.
- **Akun:** register (lalu otomatis login), login, logout, tambah game, dan tombol hapus pada kartu (tampil hanya saat login).
- `async/await` dengan `fetch` menunggu jawaban server tanpa membekukan halaman. Semua panggilan lewat satu fungsi `api()` yang menambah header `Accept: application/json` dan `Authorization: Bearer ...`.
- **Keamanan di sisi web:**
  - Teks dari database dibersihkan dengan fungsi `esc()` sebelum ditampilkan, supaya tidak dibaca sebagai HTML (*XSS*).
  - Token disimpan di `sessionStorage` (hilang saat tab ditutup).
  - **API key tidak ditulis di kode.** Pengguna mengetiknya sendiri saat tambah atau hapus. Kalau ditulis di JavaScript, semua pengunjung bisa membacanya lewat "View source" dan lapisan keamanannya sia-sia.
  - Kotak `prompt()` bawaan browser tidak menyamarkan isinya, jadi jangan menampilkannya saat merekam atau mengambil tangkapan layar.
- Tombol di menu tab bekerja dengan `data-tab`, dan satu pendengar klik di daftar kartu (*event delegation*) melayani semua tombol Hapus.

Hasil uji manual: [x] daftar 27075 game, [x] pencarian "portal" = 17 game, [x] RPG $10 sampai $30 = 1021 game, [x] pencarian tak ada = "Tidak ada hasil.", [x] register email sudah ada ditolak, [x] login salah ditolak, [x] tambah game dengan key salah = 401, key benar = berhasil, [x] hapus game dengan key salah = 401, key benar = berhasil, [x] setelah logout tombol Hapus hilang, [x] total game kembali 27075.

## Langkah 13: mencatat setiap request (tugas monitoring)

Tugas: membuat sistem monitoring API yang memonitor dan mencatat (logging) **Latency, Traffic, Errors, Saturation** (*Four Golden Signals*). Dibangun di atas proyek yang sama, tanpa alat tambahan.

| Sinyal | Artinya | Diukur dari |
| --- | --- | --- |
| Latency | Lama server menjawab | rata-rata, p95, dan terlama per endpoint |
| Traffic | Banyaknya permintaan | request per menit, per endpoint, per method |
| Errors | Permintaan yang gagal | jumlah dan persen 4xx dan 5xx |
| Saturation | Seberapa penuh sumber daya | memori PHP, request berjalan, ukuran database |

Perintah dan file:

```
php artisan make:migration create_request_logs_table
php artisan make:model RequestLog
php artisan make:middleware MonitorRequests
php artisan migrate
```

- `database/migrations/..._create_request_logs_table.php`: tabel `request_logs` (`method`, `path`, `status`, `duration_ms`, `memory_kb`, `ip`, `created_at`).
- `app/Models/RequestLog.php`: model tabel itu (`$timestamps = false`).
- `app/Http/Middleware/MonitorRequests.php`: `handle()` mencatat waktu mulai dan menambah penghitung request berjalan. `terminate()` jalan **setelah jawaban terkirim**, jadi pencatatan tidak memperlambat respons. Selisih waktunya adalah latency.
- `bootstrap/app.php`: `$middleware->api(append: [MonitorRequests::class]);` supaya semua route API tercatat.
- Kolom `path` menyimpan pola route (`api/games/{appid}`), bukan angka aslinya, sehingga semua `/games/1`, `/games/2` dihitung satu endpoint.
- Setiap request juga ditulis ke file `storage/logs/monitoring-TANGGAL.log` dengan level `info` (sukses), `warning` (4xx), atau `error` (5xx).
- Pencatatan dibungkus `try/catch` agar kegagalan monitoring tidak ikut menjatuhkan API. Endpoint `/api/monitoring` sendiri tidak dicatat.

Hasil: [x] migrate berhasil, [x] tiga request uji menghasilkan 3 baris di `request_logs`.

## Langkah 14: endpoint `/api/monitoring`

`MonitoringController` membaca tabel log dan menghitung keempat sinyal untuk N menit terakhir.

```
GET /api/monitoring?menit=60
```

- Parameter `menit` dibatasi 1 sampai 1440, jadi input aneh (`menit=999999`) dipotong ke 1440.
- Waktu memakai `NOW()` milik database supaya sama dengan kolom `created_at` (menghindari selisih zona waktu antara PHP dan MySQL).
- **p95:** urutkan semua durasi, ambil nilai pada posisi 95%. Artinya 95% request lebih cepat dari nilai itu. Rata-rata bisa menyembunyikan request yang lambat, p95 tidak.
- **Saturation di Windows:** `sys_getloadavg()` (beban CPU) tidak tersedia, jadi bernilai `null`. Saturation diukur lewat memori PHP, request berjalan, dan ukuran database (`information_schema`).
- `request_berjalan` hampir selalu 0 atau 1 karena `php artisan serve` melayani satu request sekali jalan.
- Respons juga memuat `log_terbaru` (15 request terakhir).
- Route publik (seperti `/stats`), ditambahkan di `routes/api.php`. Bisa dikunci dengan memindahkannya ke grup `auth:api`.

Temuan dari data: `GET /stats/genre` rata-rata sekitar 1,5 detik, jauh lebih lambat dari endpoint lain (puluhan milidetik). Request pertama setelah server menyala juga lambat (sekitar 3,4 detik) karena masih "dingin".

Hasil: [x] JSON berisi `latency`, `traffic`, `errors`, `saturation`, `log_terbaru`.

## Langkah 15: tab Monitoring di web

Tab kelima di `public/web/` (`index.html`, `app.js`, `style.css`), memanggil `/api/monitoring` lewat fungsi `api()` yang sama. Grafik dibuat sendiri dengan SVG dan CSS (tanpa library), sehingga jalan tanpa internet.

- Empat kartu ringkas (Latency, Traffic, Errors, Saturation) dengan warna status: kuning kalau p95 di atas 500 ms atau ada 4xx, merah kalau ada 5xx.
- Grafik batang traffic per menit (bagian merah = error) dengan garis kuning latency rata-rata.
- Batang horizontal latency per endpoint (garis putih = p95).
- Donat komposisi status (2xx, 4xx, 5xx) dengan persen sukses.
- Bar memori terhadap batas PHP (`memory_limit` = 128M), plus request berjalan, ukuran database, jumlah log.
- Tabel **Log request terbaru** dengan lencana status berwarna.
- Tabel rincian data mentah (dilipat).
- Pilihan jendela waktu (15 menit, 1 jam, 24 jam) dan pembaruan otomatis tiap 5 detik. Pembaruan hanya berjalan selama tab Monitoring terbuka (`setInterval` dihentikan saat pindah tab).
- Semua teks dari server tetap lewat `esc()`.

Hasil: [x] keempat sinyal dan grafik tampil, [x] angka naik saat tab lain dibuka, [x] login salah tercatat sebagai 401.

## Langkah 16: tes monitoring di Postman

Folder baru `Monitoring` (di atas `Auth - Logout`), Authorization **No Auth**:

| Request | Tes |
| --- | --- |
| Monitoring ringkasan (`GET {{base_url}}/monitoring?menit=60`) | status 200, ada empat sinyal, latency punya `rata_ms`, `p95_ms`, `per_endpoint`, traffic minimal 1 request, errors punya persen, saturation punya memori dan ukuran database |
| Monitoring jendela dibatasi (`GET {{base_url}}/monitoring?menit=999999`) | status 200, `jendela_menit` = 1440 |

Hasil: [ ] Runner: 27 request, 62 tes (isi setelah dijalankan).

## Masalah yang pernah muncul

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| XAMPP: "MySQL shutdown unexpectedly" | Tabel sistem `mysql.db` rusak (`Incorrect file format 'db'`), biasanya karena XAMPP dimatikan tanpa Stop | `ren data data_old`, lalu `xcopy backup data /E /I /H` di `C:\xampp\mysql` |
| Cara menemukan penyebabnya | Log XAMPP tidak menulis error | `C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini --standalone --console` |
| `Unknown database 'steam_api'` | Koneksi berhasil tetapi database belum dibuat | Buat database di phpMyAdmin |
| `php artisan db:show` error `performance_schema` | Fitur itu nonaktif di XAMPP | Abaikan, jangan pakai `db:show` |
| Folder proyek bernama `laravel` | Nama folder tidak ditulis di `composer create-project` | `ren laravel steam_learn` |
| `php artisan migrate` "Nothing to migrate" | Semua migration sudah `Ran` | Cek dengan `php artisan migrate:status`; bukan error |
| `SQLSTATE[HY000] [2002] ... actively refused it` | MySQL di XAMPP sedang mati | Start MySQL di XAMPP, ulangi perintah |
| Halaman "Laravel" muncul, bukan JSON | Membuka `/` (route web), bukan `/api` | Buka `http://127.0.0.1:8000/api` |
| POST menghasilkan 422 padahal data sudah diisi | Body bertipe `Text`, bukan `JSON`, sehingga tidak terbaca | Body, raw, ubah ke JSON |
| Postman: kolom Value saja, tidak ada Initial/Current | Postman versi baru menggabungkannya | Isi kolom Value |
| Postman: tidak ada "Pre-request" | Namanya "Before" / "After" di versi baru | Pakai tab Scripts, Before untuk pre-request |
| `git rebase -i` macet menunggu editor | Tab `git-rebase-todo` belum ditutup / tidak muncul | Batalkan (`git rebase --abort`), pakai `git filter-branch --msg-filter` untuk menulis ulang pesan commit |
| Pesan commit tidak enak dibaca | Awalan "Langkah N:" terlalu seragam | `git filter-branch -f --msg-filter "sed -E 's/^Langkah [0-9a-z-]+: //'" -- main`, lalu `git push --force-with-lease origin main` |
| Runner Postman: 14 dari 55 tes gagal setelah menambah Logout | Logout di tengah koleksi mencabut token, folder sesudahnya jadi 401 | Pindahkan Logout, Me setelah logout, Login ulang ke folder terakhir |
| Runner: "Login ulang" gagal | Isi email atau password salah (request dibuat manual) | Buat dengan Duplicate dari request Login |
| Runner: Detail game gagal | URL memakai appid yang tidak ada (`/games/1069466`) | Pakai appid yang pasti ada: `{{base_url}}/games/10` |
| Skrip Postman tidak mengisi token di Runner | Skrip memakai `pm.environment`, padahal Runner "No Environment" | Pakai `pm.collectionVariables` |
| API key terlihat di tangkapan layar atau chat | Nilai asli ditampilkan | Buat key baru, isi `.env`, `php artisan config:clear`, restart server, ganti `api_key` di Postman |
| Web: form login, register, dan akun tampil bersamaan | Aturan CSS `form { display: flex }` mengalahkan atribut `hidden` | Tambah `[hidden] { display: none !important; }` di baris paling akhir `style.css` |
| Web: form register menyamping 4 kolom | `#form-register` belum masuk aturan lebar 420px | Tambahkan `#form-register` ke selektor `max-width` dan `width: 100%` |
| Web: pesan error validasi berbahasa Inggris ("The email has already been taken") | Pesan bawaan Laravel | Bisa diterjemahkan lewat pesan validasi kustom (opsional) |
| Monitoring: p95 dan "Terlama" besar di `GET /games` padahal endpoint sederhana | Request pertama setelah server menyala "dingin" (PHP dan koneksi database belum siap) | Wajar. Kirim beberapa request lagi, rata-rata akan turun |
| Monitoring: `beban_cpu` bernilai `null` | `sys_getloadavg()` tidak ada di Windows | Dibiarkan `null`, saturation memakai memori, request berjalan, dan ukuran database |
| Monitoring: window waktu salah karena beda zona waktu PHP dan MySQL | `created_at` diisi jam MySQL, `now()` Laravel jam PHP (UTC) | Query memakai `NOW()` milik database |

Pencegahan: selalu klik **Stop** pada MySQL dan Apache di XAMPP sebelum menutup XAMPP atau mematikan komputer.

## Istilah

| Istilah | Arti singkat |
| --- | --- |
| Request / response | Permintaan dari client dan jawaban dari server |
| REST | Data dipandang sebagai "benda" (`/games`), method menyatakan tindakannya |
| CRUD | Create (POST), Read (GET), Update (PUT), Delete (DELETE) |
| Endpoint | Kombinasi method dan URL yang melayani satu fungsi |
| Status code | Angka hasil: 200 sukses, 201 dibuat, 404 tidak ada, 422 data tidak valid |
| Path parameter | Nilai di URL yang menunjuk satu item (`/games/10`) |
| Query string | Syarat tambahan setelah `?` untuk menyaring daftar |
| Body | Data yang dikirim bersama request (JSON) |
| Pagination | Membagi hasil panjang jadi halaman-halaman |
| Migration | File yang mendefinisikan struktur tabel |
| Model | Kelas PHP yang mewakili satu tabel (Eloquent) |
| Controller | Kelas yang berisi logika untuk menjawab request |
| Route | Pemetaan URL ke controller |
| Validasi | Memeriksa input sebelum disimpan |
| Agregasi | Merangkum banyak baris jadi sedikit angka (`COUNT`, `AVG`, `GROUP BY`) |
| Index | "Daftar isi" pada kolom agar pencarian cepat |
| Collection / Folder / Variable (Postman) | Wadah request / pengelompokan / nilai yang dipakai ulang |
| Runner | Menjalankan seluruh koleksi sekaligus dan merekap tes |
| JWT | Token bertanda tangan yang dibawa client untuk membuktikan identitasnya |
| Bearer token | Cara mengirim token: header `Authorization: Bearer <token>` |
| Guard | Cara Laravel mengenali pengguna (di sini `api` dengan driver JWT) |
| Middleware | Pemeriksa yang berjalan sebelum controller (`auth:api`, `apikey`) |
| Blacklist | Daftar token yang dicabut sehingga ditolak walau belum kedaluwarsa |
| API key | Kunci rahasia di header `X-API-KEY`, lapisan kedua untuk penulisan data |
| 401 | Tidak terautentikasi: token atau API key tidak ada atau tidak valid |
| Throttle | Pembatas jumlah request per menit |
| `fetch` | Fungsi JavaScript untuk memanggil API dari browser |
| Same-origin | Halaman dan API di alamat yang sama, tidak butuh CORS |
| XSS | Penyusupan skrip lewat teks yang ditampilkan mentah sebagai HTML |
| `sessionStorage` | Penyimpanan browser yang hilang saat tab ditutup |
| Four Golden Signals | Empat ukuran utama kesehatan layanan: Latency, Traffic, Errors, Saturation |
| Latency | Lama server menjawab satu request (ms) |
| p95 | Nilai yang 95% request-nya lebih cepat dari itu; menangkap request lambat yang tersembunyi di rata-rata |
| Traffic | Jumlah request per satuan waktu |
| Saturation | Seberapa penuh sumber daya (memori, request berjalan, penyimpanan) |
| Logging | Mencatat kejadian (di sini ke tabel `request_logs` dan file `.log`) |
| Terminable middleware | Middleware dengan `terminate()` yang jalan setelah respons terkirim |

## Rencana langkah berikutnya

- [x] Langkah 3: aktifkan fitur API (`php artisan install:api`)
- [x] Langkah 4: migration tabel `games`
- [x] Langkah 5: model `Game`
- [x] Langkah 6: impor data dari CSV
- [x] Langkah 7: route dan controller, endpoint demi endpoint
- [x] Langkah 8: tes otomatis dan Runner di Postman
- [x] Langkah 9: keamanan JWT
- [x] Langkah 10: API key dan logout
- [x] Langkah 11: Postman diperbarui (25 request, 55 tes)
- [x] Langkah 12: halaman web (frontend)
- [x] Langkah 13: mencatat setiap request (migration, model, middleware)
- [x] Langkah 14: endpoint `/api/monitoring` (empat sinyal)
- [x] Langkah 15: tab Monitoring di web (grafik dan log)
- [ ] Langkah 16: tes Postman monitoring (27 request, 62 tes)