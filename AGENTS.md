# AGENTS.md — YukPilih (Modul C: Sistem Jajak Pendapat)

## Identitas Proyek
- **Nama:** YukPilih — Decision & Civic Polling Platform (Modul C, Lomba Web Development SMK PPLG)
- **Lokasi:** `C:\Users\raso8\projects\yukpilih`
- **Stack:** Next.js (App Router, TypeScript) + Node Built-in SQLite (`node:sqlite`) + Tailwind CSS v4 + Lucide Icons + Native SSE (`text/event-stream`) + Zod

## Konvensi Wajib
1. **Anti-Collision Port:** Server lokal memakai default port `4310` melalui `scripts/dev.mjs` / `scripts/start.mjs` dengan auto-hunt fallback (`4310+`) saat `EADDRINUSE`. Dilarang hardcode `3000`/`8080`/`5000`.
2. **Keamanan & Integritas Data:**
   - Password wajib `crypto.scryptSync` dengan salt unik per akun; session token di-sign HMAC-SHA256 dalam cookie `HttpOnly; SameSite=Lax`.
   - Anti-duplikat suara dikunci di level DB dengan `UNIQUE(poll_id, voter_hash)` dalam transaksi atomik bersama pemakaian token sekali pakai dan rantai hash SHA-256 (`prev_hash` -> `curr_hash`).
   - Ownership check wajib pada seluruh endpoint mutasi Creator Studio (anti-IDOR).
3. **Kualitas Kode & UI:**
   - Zero `any`, zero `catch {}` kosong, zero komentar naratif AI.
   - Zero emoji sebagai ikon UI (pakai `lucide-react` SVG).
   - 4 state wajib (Loading, Empty, Error, Populated) di semua layar, responsif 375px–1440px, aksesibilitas keyboard WCAG 2.2 AA, grafik sorted horizontal bar (baseline 0, Okabe-Ito colorblind-safe, toggle tabel data).
4. **Verifikasi Gate:**
   - `powershell -ExecutionPolicy Bypass -File scripts\verify.ps1` wajib exit `0`.
   - `aislop_scan` ≤ 25 dan `uislop_scan` ≤ 25.
