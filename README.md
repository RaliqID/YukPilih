# YukPilih — Sistem Jajak Pendapat & Keputusan Terverifikasi (Modul C)

**Modul C — Lomba Web Development Kelas 11 & 12 PPLG, SMK Bina Mandiri Multimedia**

YukPilih adalah aplikasi web full-stack jajak pendapat real-time yang dirancang untuk memecahkan lima masalah nyata pemungutan suara di lingkungan sekolah, organisasi, dan komunitas:

1. **Anti-Duplikat Berlapis (Anti Vote Stuffing):** Mendukung mode akses `OPEN` (signed HTTP-only cookie + HMAC fingerprint + sliding rate limit), `REGISTERED` (wajib login akun), dan `TOKEN_ONLY` (kode token sekali pakai cetak CSV), dikunci keras di database via `UNIQUE(poll_id, voter_hash)` dalam transaksi atomik `BEGIN IMMEDIATE`.
2. **Audit Integritas Rantai Hash SHA-256 & Struk Anonim:** Setiap suara menerbitkan struk verifikasi anonim (`YP-XXXX-XXXX`) dan terikat rantai kriptografis (`prev_hash -> curr_hash`). Siapa pun dapat menjalankan tombol **Jalankan Audit** untuk mendeteksi manipulasi baris database secara langsung.
3. **Ranked-Choice Voting (Instant-Runoff Voting / IRV):** Mengatasi suara terpecah (*vote splitting*) melalui eliminasi kandidat terendah per ronde dan transfer suara otomatis hingga tercapai mayoritas mutlak (>50%), dilengkapi visualisasi breakdown per ronde.
4. **Bandwagon Bias Guard & K-Anonymity:** Mendukung kebijakan visibilitas hasil (`REALTIME`, `AFTER_VOTE`, `SEALED_UNTIL_CLOSE`) serta perlindungan privasi segmen responden (otomatis menyembunyikan rincian kelompok dengan `< 3` responden).
5. **Mode Proyektor Live (QR Code + 6-Digit PIN + Native SSE):** Layar proyektor kontras tinggi (`/p/:slug/present`) dengan QR Code 100% offline dan pembaruan grafik real-time lewat **Server-Sent Events (`text/event-stream`)** tanpa broker Redis eksternal.

---

## Prasyarat Lokal

- **Node.js `>= 22.13`** (terverifikasi pada **Node `v24.18.0`**; menggunakan modul bawaan `node:sqlite` sehingga **tidak memerlukan instalasi XAMPP/MySQL/Redis**).
- **npm** (terpasang otomatis bersama Node.js).

---

## Petunjuk Menjalankan Secara Lokal

### Cara Tercepat (Windows 1-Klik)
1. **Menyalakan aplikasi:** Double-click **`START-YUKPILIH.bat`** — otomatis memeriksa Node.js, menginstal dependensi & seed data bila belum ada, menjalankan production server di port bebas mulai `4310`, dan membuka browser.
2. **Mematikan server:** Double-click **`STOP-YUKPILIH.bat`** — menghentikan proses server YukPilih secara aman tanpa memengaruhi aplikasi Node.js lain.

### Cara Manual via Terminal

```bash
# 1. Masuk ke direktori proyek
cd yukpilih

# 2. Instal dependensi
npm install

# 3. Isi database SQLite lokal dengan akun & data uji demo
npm run seed:reset

# 4a. Jalankan mode pengembangan (auto-port mulai 4310, otomatis geser bila port terisi)
npm run dev

# 4b. Atau jalankan mode produksi (disarankan untuk demonstrasi juri)
npm run build
npm run start
```

Server otomatis mencari port kosong mulai dari **`http://localhost:4310`** (tidak meng-hardcode port `3000`/`8080`/`5000`). Alamat aktif tercetak di terminal saat dijalankan.

---

## Akun Uji & Data Demo (Siap Demonstrasi)

### Akun Login (`/login`)

| Peran | Email | Kata Sandi | Kegunaan Demo |
|---|---|---|---|
| **Admin Panitia OSIS** | `admin@yukpilih.id` | `Panitia2026!` | Akses semua polling, ubah status, generate token batch, ekspor CSV/JSON |
| **Kreator Kelas** | `creator@yukpilih.id` | `Kreator2026!` | Kelola polling buatan sendiri (Survei Lab & Classmeeting Sealed) |
| **Siswa Pemilih** | `siswa@yukpilih.id` | `Siswa2026!` | Uji mode `REGISTERED` |

### Polling Uji & Kode PIN

| PIN | Slug | Metode | Akses | Visibilitas | Fokus Demo |
|---|---|---|---|---|---|
| **`202-601`** | `pemilihan-ketua-osis-2026` | Ranked-Choice (IRV) | `OPEN` | `REALTIME` | Eliminasi 3 ronde IRV, live SSE proyektor, k-anonymity segmen `Guru` (<3) |
| **`202-602`** | `destinasi-kunjungan-industri-pplg` | Single Choice | `TOKEN_ONLY` | `AFTER_VOTE` | Token sekali pakai + anti bandwagon bias |
| **`202-603`** | `evaluasi-fasilitas-lab-komputer` | Rating (1–5) | `OPEN` | `REALTIME` | Skor rata-rata per aspek + tren velocity |
| **`202-604`** | `cabang-lomba-classmeeting-2026` | Multiple (Maks. 2) | `OPEN` | `SEALED_UNTIL_CLOSE` | Hasil terkunci rapat hingga panitia menutup polling |

### Kode Token Uji Sekali Pakai (untuk PIN `202-602`)
- `TKN-DEMO-0001`
- `TKN-DEMO-0002`
- `TKN-DEMO-0003`
- `TKN-DEMO-0004`
- `TKN-DEMO-0005`

---

## Verifikasi Otomatis & Pengujian

```powershell
# Jalankan seluruh gate verifikasi (Typecheck + ESLint + Unit & SQLite Integration Tests + Seed + Production Build)
powershell -ExecutionPolicy Bypass -File scripts\verify.ps1
```

---

## Berkas Desain, Diagram, & Panduan Bedah Kode

- Arsitektur Sistem: `docs/diagrams/system-architecture.mmd`
- Entity Relationship Diagram (ERD): `docs/diagrams/erd.mmd`
- Sequence Diagram Transaksi Suara & SSE: `docs/diagrams/vote-sequence.mmd`
- State Machine Siklus Hidup Polling: `docs/diagrams/poll-state-machine.mmd`
- **Panduan Lengkap & Bank 15 Pertanyaan Juri (PDF):** `docs/Panduan_Lengkap_YukPilih_Modul_C.pdf`
- Skrip Demo 5 Menit & Peta Bedah Kode Juri (Poin 6.k): `docs/JURY_QA_GUIDE.md`
