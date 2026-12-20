# DECISION_LOG.md — YukPilih

## ADR-001: Node Built-in SQLite (`node:sqlite`) sebagai Database Utama
- **Status:** Accepted (2026-12-20)
- **Konteks:** Aplikasi wajib berjalan 100% lokal di laptop peserta dan juri tanpa instalasi server DB terpisah maupun masalah kompilasi C++ `node-gyp` pada Windows.
- **Keputusan:** Gunakan `node:sqlite` (`DatabaseSync`) bawaan Node.js v24 dengan mode WAL, `PRAGMA foreign_keys = ON`, dan prepared statements terparameterisasi.
- **Konsekuensi:** Instalasi 1 perintah (`npm install && npm run seed && npm run dev`), transaksi atomik ACID penuh, 0 dependensi biner native. Memerlukan Node.js >= 22.13 (terverifikasi v24.18.0).

## ADR-002: Native Server-Sent Events (SSE) untuk Live Projector Mode
- **Status:** Accepted (2026-12-20)
- **Konteks:** Layar proyektor perlu pembaruan hasil real-time tanpa refresh saat pemilih mengirim suara lewat QR/PIN, tanpa memerlukan Redis/WebSocket broker eksternal.
- **Keputusan:** Gunakan `GET /api/v1/polls/:slug/stream` dengan `text/event-stream`, in-memory `EventHub` pada `globalThis`, dan heartbeat 15 detik.
- **Konsekuensi:** Jalan 100% offline/localhost dengan auto-reconnect native browser `EventSource`. Untuk skala multi-instance produksi di masa depan, hub dapat diganti dengan Redis Pub/Sub tanpa mengubah kontrak API.

## ADR-003: Rantai Hash SHA-256 + Struk Anonim (`receipt_code`)
- **Status:** Accepted (2026-12-20)
- **Konteks:** Polling konvensional tidak memberikan bukti bahwa suara masuk dan tidak dimanipulasi langsung di database.
- **Keputusan:** Setiap vote menghasilkan `receipt_code` acak (`YP-XXXX-XXXX`) dan `curr_hash = SHA256(canonical(prev_hash, poll_id, receipt_code, choices, created_at))` secara atomik dalam transaksi.
- **Konsekuensi:** Manipulasi satu baris saja di SQLite langsung terdeteksi oleh endpoint `/verify-integrity`, sementara privasi pemilih tetap terjaga karena `voter_hash` menggunakan HMAC berkonteks `poll_id`.

## ADR-004: Arah Visual "Obsidian, Warm Alabaster, Deep Forest & Burnished Ochre"
- **Status:** Accepted (2026-12-20)
- **Konteks:** User menolak tema biru generik, kartu teks penjelasan statis, dan emoji. Aplikasi perlu terasa elegan, editorial, interaktif, dan bebas AI slop.
- **Keputusan:** Terapkan sistem warna hangat terukur (`#F6F4EF` Warm Alabaster, `#FFFDF9` Ivory, `#141413` Obsidian, `#1B4D3E` Deep Forest, `#B86B29` Burnished Ochre), tipografi serif editorial + sans + mono tabular, palet chart editorial colorblind-safe, serta ganti blok teks statis beranda dengan `InteractiveShowcase` 3-tab interaktif (Live Standings, IRV Round Simulator, SHA-256 Chain Verifier) yang terhubung ke API nyata.
- **Konsekuensi:** Seluruh 7 halaman dan mode proyektor gelap (`#131311`) memiliki identitas visual kohesif dengan `uislop_scan` = 15 (≤ 25) dan `aislop_scan` = 88/100 (0 error, 0 ai-slop).
