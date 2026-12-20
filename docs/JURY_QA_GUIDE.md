# Panduan Demonstrasi & Bedah Kode Juri — YukPilih (Modul C)

Dokumen ini disiapkan khusus untuk memenuhi **Ketentuan Lomba 6.j & 6.k**:
- **6.j:** Mendemonstrasikan aplikasi berjalan lokal secara lancar.
- **6.k:** Memahami kode program dan mampu menjelaskan bagian kode yang ditanyakan juri.

---

## 1. Skrip Demo 5 Menit di Depan Juri

| Menit | Layar / URL | Aksi Demo | Poin Teknis yang Disampaikan |
|---|---|---|---|
| **0:00–0:45** | `/` (Beranda) | Jelaskan 4 masalah nyata polling (vote stuffing, bandwagon bias, vote splitting, trust gap). Ketik PIN **`202-601`** di kotak Gabung Cepat. | Sistem tidak bergantung pada link panjang; pemilih bergabung dalam 2 detik lewat PIN atau QR. |
| **0:45–2:00** | `/p/pemilihan-ketua-osis-2026/present` (Mode Proyektor) | Buka Mode Proyektor di 1 tab, lalu buka `/p/pemilihan-ketua-osis-2026` di tab kedua (atau scan QR lewat HP). Urutkan pilihan memakai tombol **Naik/Turun** lalu kirim suara. | Layar proyektor langsung memperbarui grafik **real-time tanpa refresh** via **SSE (`EventSource`)**. Tombol naik/turun memenuhi aksesibilitas WCAG 2.5.7. |
| **2:00–3:00** | `/p/pemilihan-ketua-osis-2026/results` (Analitik & IRV) | Tunjukkan **Simulasi Eliminasi IRV** (klik Ronde 1 -> Ronde 2 -> Ronde 3), lalu scroll ke **Sebaran per Kelompok** (tunjukkan segmen `Guru` disembunyikan otomatis karena responden < 3). | Ranked-Choice mengatasi suara terpecah agar pemenang meraih mayoritas >50%; k-anonymity melindungi privasi kelompok kecil. |
| **3:00–4:00** | Bagian Audit SHA-256 & Struk | Klik **Jalankan Audit** -> status hijau terverifikasi. Tempel kode struk `YP-XXXX-XXXX` dari suara barusan ke kolom **Cek Struk**. | Setiap suara terikat rantai hash SHA-256 (`prev_hash` -> `curr_hash`). Jika satu baris diubah langsung di SQLite, tombol audit langsung mendeteksi baris mana yang rusak. |
| **4:00–5:00** | `/p/destinasi-kunjungan-industri-pplg` & `/dashboard` | Uji polling `TOKEN_ONLY` memakai **`TKN-DEMO-0001`**, lalu coba pakai ulang token yang sama -> sistem menolak dengan HTTP `409 Conflict`. Masuk sebagai Admin (`admin@yukpilih.id`) di Studio Kreator untuk tunjukkan Generate Batch Token CSV & Cetak Laporan PDF. | Anti-duplikat dikunci di level database dalam transaksi atomik (`BEGIN IMMEDIATE`) dan tidak bisa ditembus klik ganda maupun *race condition*. |

---

## 2. Peta Cepat File Kode untuk Pertanyaan Juri (Poin 6.k)

Jika juri meminta melihat bagian kode tertentu, langsung buka file spesifik berikut:

1. **Bagaimana mencegah suara ganda & race condition?**
   - Buka `src/lib/db.ts` (baris `CREATE UNIQUE INDEX uq_votes_poll_voter ON votes(poll_id, voter_hash)` dan `withTransaction` menggunakan `BEGIN IMMEDIATE`).
   - Buka `src/lib/poll-service.ts` fungsi `castVote()` — menunjukkan cek `Idempotency-Key`, conditional `UPDATE invite_tokens ... WHERE used_at IS NULL`, dan penanganan error `UNIQUE` menjadi HTTP `409 Conflict`.
2. **Bagaimana cara kerja Audit Hash SHA-256?**
   - Buka `src/lib/audit-chain.ts` (~75 baris, fungsi murni):
     - `canonicalVotePayload()` menormalkan dan mengurutkan pilihan agar deterministik.
     - `computeVoteHash()` menghasilkan `SHA256(prevHash + pollId + receiptCode + createdAt + choices)`.
     - `verifyAuditChain()` menelusuri seluruh suara dari `GENESIS:<pollId>` hingga suara terakhir; satu byte perubahan langsung mematahkan kecocokan hash.
3. **Bagaimana cara kerja Ranked-Choice Voting (IRV)?**
   - Buka `src/lib/irv-engine.ts` (~110 baris, fungsi murni `computeInstantRunoff`):
     - Tiap ronde menghitung suara pilihan pertama dari kandidat yang masih aktif.
     - Jika pemimpin mencapai `Math.floor(activeBallots / 2) + 1`, langsung dinyatakan pemenang.
     - Jika belum, kandidat terendah dieliminasi (tie-breaker: skor Borda lalu urutan ID deterministik) dan suara pemilihnya ditransfer ke pilihan aktif berikutnya.
4. **Bagaimana Live Projector bekerja tanpa Redis/WebSocket?**
   - Buka `src/lib/sse-hub.ts` (pub/sub in-memory di `globalThis`) dan `src/app/api/v1/polls/[slug]/stream/route.ts` (`ReadableStream` dengan `Content-Type: text/event-stream`, heartbeat 15 detik, dan cleanup pada `req.signal` abort).
   - Buka `src/app/p/[slug]/present/page.tsx` (`new EventSource(...)` mendengarkan event `vote_recorded` dan `status_changed`).
5. **Bagaimana keamanan login & anti-IDOR dijaga?**
   - Buka `src/lib/crypto.ts`: password di-hash dengan `crypto.scryptSync` + salt acak 16 byte dan dibandingkan dengan `crypto.timingSafeEqual`. Cookie sesi ditandatangani HMAC-SHA256 (`HttpOnly; SameSite=Lax`).
   - Buka `src/lib/poll-service.ts` fungsi `updatePoll`, `changePollStatus`, `deletePoll`, `generateInviteTokens`: setiap aksi mutasi memverifikasi `poll.creator_id !== actor.id && actor.role !== "ADMIN"` (menolak akses tidak sah dengan HTTP `403 Forbidden`).
6. **Bagaimana port tidak pernah bentrok di laptop juri?**
   - Buka `scripts/dev.mjs` dan `scripts/start.mjs`: fungsi `findFreePort(4310)` memeriksa ketersediaan port menggunakan `net.createServer()` dan otomatis berpindah ke `4311`, `4312`, dst. bila port default sedang dipakai.
