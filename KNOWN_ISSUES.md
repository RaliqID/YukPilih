# KNOWN_ISSUES.md — YukPilih

- **Spesifikasi Halaman 11–13 PDF Lomba:** Dokumen rinci khusus Modul C belum disertakan saat awal perencanaan. Arsitektur disiapkan modular agar penambahan field/role/diagram dari lembar detail dapat dilakukan cepat tanpa membongkar fondasi.
- **SSE Hub In-Memory:** Dirancang untuk single-process localhost/VPS. Bila di-scale ke multi-node serverless di produksi publik, `src/lib/sse-hub.ts` perlu dihubungkan ke message broker eksternal (misal Redis/Postgres LISTEN).
- **Mode `OPEN` di Jaringan NAT Sekolah:** Di Wi-Fi sekolah yang berbagi satu IP publik, pemilih tetap dibedakan oleh signed cookie `yp_vid` + HMAC fingerprint, namun untuk pemilihan resmi sekolah tetap direkomendasikan memakai mode `TOKEN_ONLY` atau `REGISTERED`.
