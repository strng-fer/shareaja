# Roadmap & Rencana Fitur ShareAja

Rencana pengembangan fitur ShareAja dengan prinsip biaya Rp 0 (Free Tier), arsitektur minimalis, dan nol dependensi berat.

---

## 1. Mode Kunci / PIN (Read-Only & Password) `[x] DONE`
- **Fungsi:** Pembuat link bisa mengunci clipboard agar pengunjung lain hanya bisa membaca (`read-only`) atau wajib memasukkan PIN 4–6 digit sebelum teks terbuka.
- **Status Implementasi:**
  - [x] **DONE:** Penyimpanan hash SHA-256 PIN & flag `readOnly`. Endpoint `POST /api/:id/verify` untuk validasi PIN dan pemberian token / sesi.
  - [x] **DONE:** Proteksi `GET /api/:id` (mengembalikan `{ locked: true }` tanpa membocorkan konten jika PIN belum diverifikasi) & proteksi `POST /api/:id` (mencegah penimpaan pada catatan read-only atau clip berpangkal PIN).
- **Implementasi Teknis:**
  - Database menyimpan hash PIN (SHA-256) dan flag `readOnly: true`.
  - Endpoint `POST /api/:id/verify` untuk validasi PIN dan otentikasi via header `x-pin`.
- **Biaya:** Rp 0 (masuk ke payload data yang sama di Redis/Map).

---

## 2. Burn After Reading (Hancur Otomatis) `[x] SEBAGIAN DONE`
- **Fungsi:** Teks otomatis terhapus permanen setelah dibaca sekali, atau opsi pilihan masa aktif (1 jam, 24 jam, 7 hari).
- **Status Implementasi:**
  - [x] **DONE:** Mode 1x baca (`burn: true`). Data otomatis di-`DEL` dari Redis/Map saat `GET /api/:id` pertama kali dibaca.
  - [ ] **BELUM:** Opsi pilihan custom TTL (1 jam, 24 jam, 7 hari). Saat ini default 24 jam.
- **Implementasi Teknis:**
  - Parameter `burn` boolean pada payload `POST /api/:id`.
  - Jika dibaca, server menghapus clip dan menandai response `{ burned: true }`.
- **Biaya:** Rp 0 (mengurangi beban storage karena data lebih cepat terhapus).

---

## 3. Enkripsi End-to-End (E2EE) di Browser `[x] DONE`
- **Fungsi:** Server hanya menyimpan teks sandi acak (ciphertext). Server atau pihak Vercel tidak bisa membaca isi teks sama sekali.
- **Status Implementasi:**
  - [x] **DONE:** Enkripsi AES-GCM 256-bit di browser menggunakan Web Crypto API (`crypto.subtle`). Kunci rahasia otomatis dibuat dan disimpan di hash URL (`#key`), tidak pernah dikirim ke server.
  - [x] **DONE:** Link salin & QR Code otomatis menyertakan hash kunci E2EE untuk dekripsi instan di perangkat penerima.
- **Implementasi Teknis:**
  - Menggunakan native browser **Web Crypto API** (`SubtleCrypto` AES-GCM 256-bit).
  - Password / secret key ditempel di URL anchor hash (contoh: `shareaja.vercel.app/catatan#kunciRahasia123`).
  - Bagian `#kunciRahasia123` tidak pernah dikirim ke server oleh browser (spesifikasi standar HTTP). Enkripsi dan dekripsi 100% diproses di browser pengguna.
- **Biaya:** Rp 0 (tanpa library tambahan, komputasi di browser klien).

---

## 4. Kirim File / Gambar Ukuran Kecil (< 5 MB) `[x] DONE`
- **Fungsi:** Drag & drop screenshot/gambar atau file PDF untuk dikirim langsung ke HP via scan QR code.
- **Status Implementasi:**
  - [x] **DONE:** Lampiran file / gambar hingga ~5 MB berbasis Base64 Data URL.
  - [x] **DONE:** Fitur drag-drop file ke textarea, paste langsung screenshot (Ctrl+V), tombol picker 📎 File, thumbnail preview gambar, dan link download.
  - [x] **DONE:** Terintegrasi penuh dengan Burn After Reading (terhapus otomatis), PIN Lock, dan enkripsi E2EE (file payload terenkripsi sebelum kirim).
- **Implementasi Teknis:**
  - Payload Base64 langsung disimpan dalam clip data (Memory / Redis KV), limit stream & payload 7MB (~5MB file biner).
- **Biaya:** Rp 0.

---

## 5. Preview Markdown & Syntax Highlighting `[ ] BELUM`
- **Fungsi:** Tab preview untuk merender teks tebal, miring, tabel, link, serta pewarnaan kode program (JS, Python, JSON, HTML).
- **Implementasi Teknis:**
  - Menggunakan micro-library parser via CDN (misal: `marked.js` ~10KB dan `prism.js`).
  - Toggle tab: `Edit` vs `Preview`.
- **Biaya:** Rp 0.

---

## 6. Dark Mode & PWA (Progressive Web App) `[x] SEBAGIAN DONE`
- **Fungsi:**
  - Tampilan mode gelap otomatis mengikuti preferensi OS/HP atau toggle manual.
  - Pengguna HP bisa klik "Tambahkan ke Layar Utama" (Add to Home Screen) sehingga berfungsi seperti aplikasi bawaan tanpa Play Store.
- **Status Implementasi:**
  - [x] **DONE:** Dark Mode CSS variables, deteksi sistem (`prefers-color-scheme: dark`), dan tombol toggle manual disimpan di `localStorage`.
  - [ ] **BELUM:** PWA (`manifest.json` + `sw.js` Service Worker).
- **Biaya:** Rp 0.

---

## Urutan Eksekusi yang Direkomendasikan
1. [x] **DONE - Fase 1 (Cepat & Berdampak Langsung):** Dark Mode + Burn After Reading (1x baca).
2. [x] **DONE - Fase 2 (Keamanan):** Mode Kunci / PIN & E2EE.
3. [ ] **BELUM - Fase 3 (Tampilan & Konten):** Preview Markdown.
4. [x] **DONE - Fase 4 (Ekspansi Media):** Pengiriman file / gambar (Base64 < 5MB).
