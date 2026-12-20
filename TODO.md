# TODO — YukPilih (Modul C: Sistem Jajak Pendapat) · update terakhir: 2026-12-20 22:09 oleh orchestrator

## Goal
Membangun aplikasi web full-stack **YukPilih** (Modul C) yang siap demo 100% lokal (auto-port `4310+`), desain editorial elegan bebas biru generik & bebas emoji dengan aset visual bespoke serta arena simulasi interaktif, anti-duplikat berlapis, audit hash SHA-256, Ranked-Choice Voting (IRV), Live Projector Mode SSE + QR/PIN, dokumentasi diagram lomba, dan lolos seluruh gate verifikasi.

## Task Board
| ID | Task | Owner Agent | Status | Bukti / Verifikasi |
|----|------|------------|--------|--------------------|
| T1 | Inisialisasi repo adapter (`TODO.md`, `AGENTS.md`, quartet memori) & scaffold Next.js + TS + Tailwind + auto-port launcher | orchestrator | ✅ Done | `package.json`, `next.config.ts`, `scripts/dev.mjs`, `scripts/start.mjs`, `npm install` exit 0 |
| T2 | Skema SQLite (`node:sqlite`), constraint `UNIQUE`, index FK, crypto/auth, & seeder data uji lomba | @fixer (seq) | ✅ Done | `src/lib/db.ts`, `scripts/seed.ts`: `npm run seed:reset` exit 0 (4 polling, 3 akun, 5 token uji) |
| T3 | Engine murni (`irv-engine`, `audit-chain`, `state-machine`, `rate-limit`, `sse-hub`) + Unit & Integration Tests | @fixer (seq) | ✅ Done | `npm test`: 12/12 passed (4 suites, 307ms, 0 failed) |
| T4 | REST API `/api/v1/*` lengkap (Auth, CRUD Poll, Atomic Vote, Results, SSE Stream, Audit, Receipt, Tokens, Export) | @fixer (seq) | ✅ Done | 16 route handlers under `src/app/api/v1/**`, live mutation verified via direct SQLite `SELECT` |
| T5 | UI/UX Editorial Obsidian/Alabaster/Forest/Ochre + 4 aset SVG bespoke (`public/assets/*.svg`) + Arena Simulasi Interaktif + Web Audio + Canvas Celebration | @designer (seq) | ✅ Done | 7 halaman + 11 komponen UI + 4 aset SVG bespoke; 0 emoji, 0 biru generik |
| T6 | Quality Gates: `scripts/verify.ps1`, `aislop_scan`, `uislop_scan` ≤ 25 | @reviewer (seq) | ✅ Done | `verify.ps1` exit 0; `aislop_scan`: 89/100 (0 error, 0 ai-slop); `uislop_scan`: 15/100 (≤ 25 PASS) |
| T7 | Verifikasi runtime nyata via Playwright (375/768/1440px, 0 console error, E2E vote + live SSE + audit SHA-256 + DB `SELECT`) | @qa-verifier (seq) | ✅ Done | 1440/768/375px `overflowX: false`, Console `0 errors / 0 warnings`, vote `YP-UBUU-2EDB` verified in SQLite (`cnt: 25`), DB di-reset bersih |
| T8 | Berkas lomba (`README.md`, `docs/diagrams/*.mmd`, `docs/JURY_QA_GUIDE.md`) | @doc-writer (seq) | ✅ Done | `README.md`, 4 diagram `.mmd` di `docs/diagrams/`, `docs/JURY_QA_GUIDE.md` |

## Blokir & Risiko
- Lembar soal detail Modul C (halaman 11–13 PDF) belum pernah diunggah; seluruh fitur inti sudah terimplementasi modular dan siap ditambah field khusus bila ada syarat tambahan dari lembar detail.

## Ringkasan
Progress 8/8 done · Lane aktif: 0 · Blocked: 0
