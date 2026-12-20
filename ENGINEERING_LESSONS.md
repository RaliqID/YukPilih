# ENGINEERING_LESSONS.md — YukPilih

- **Preflight Node 24 (`node:sqlite`):** Terverifikasi `import('node:sqlite')` berjalan native tanpa compile toolchain di Windows (`node v24.18.0`). Tetap wajib uji bundel Next.js (`next build`) agar tidak terhambat resolusi bundler untuk skema `node:sqlite`.
- **Single-Port Safety:** Selalu bungkus perintah dev/start dengan auto-port hunt (`4310+`) sehingga demo tidak pernah tabrakan dengan proyek lain di port 3000/8080/5000.
