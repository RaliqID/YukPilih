md# REJECTED_APPROACHES.md — YukPilih

1. **WebSocket + Redis Pub/Sub untuk Live Results:** Ditolak untuk tahap lomba lokal karena menambah kewajiban menjalankan layanan Redis lokal di mesin juri, padahal aliran data live result bersifat satu arah (server -> client) yang lebih tepat menggunakan SSE native.
2. **`localStorage` / Cookie-Only Anti-Duplicate:** Ditolak sebagai satu-satunya proteksi karena mudah dibypass lewat Incognito. Diganti dengan arsitektur 3-tier (`OPEN`, `REGISTERED`, `TOKEN_ONLY`) + database constraint `UNIQUE(poll_id, voter_hash)`.
3. **Pie Chart Multi-Slice & 3D Charts:** Ditolak berdasarkan prinsip persepsi Cleveland-McGill & Tufte. Diganti dengan *sorted horizontal bar chart* ber-baseline 0, palet colorblind-safe Okabe-Ito, dan toggle tabel data aksesibel.
4. **Drag-Only Ranking UI pada Ranked-Choice:** Ditolak karena melanggar WCAG 2.5.7 (Dragging Movements) dan menyulitkan pengguna mobile/keyboard. Wajib menyediakan tombol kontrol Naik/Turun (`ArrowUp`/`ArrowDown`) yang dapat diakses keyboard & sentuhan.
