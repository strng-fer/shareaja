# Rencana Perbaikan: Pencegahan Teks Hilang (Idle & Reopen)

Dokumen rencana perbaikan untuk mengatasi masalah hilangnya catatan/teks pada clipboard ShareAja saat didiamkan beberapa waktu (idle) atau saat tautan dibuka kembali (reopen).

---

## 1. Masalah & Gejala
- **Gejala A (Saat Idle):** Pengguna mengetik teks di halaman clipboard, berhenti mengetik beberapa saat, lalu tiba-tiba teks di textarea terhapus secara otomatis dan status berubah menjadi *"Diperbarui perangkat lain"*.
- **Gejala B (Saat Reopen):** Pengguna menyimpan catatan, menutup tab atau membukanya kembali beberapa jam/hari kemudian, namun halaman terbuka dalam keadaan kosong melompong.

---

## 2. Analisis Akar Masalah (Root Cause Analysis)

1. **State Serverless Bersifat Ephemeral (Hilang di Memori)**
   - Saat di-deploy di Vercel tanpa Redis KV eksternal (`memClips = new Map()`), serverless function otomatis *spin-down* saat idle dan berganti container pada request berikutnya.
   - Endpoint `GET /api/:id` mengembalikan `{ text: '', updatedAt: Date.now() }` jika ID tidak ada di memori container tersebut. Respons ini tidak dapat dibedakan dari clipboard yang sengaja dikosongkan.

2. **Auto-Polling Klien Menimpa Textarea Secara Agresif**
   - Polling berjalan otomatis setiap 3 detik (`load(true)`).
   - Saat server mengembalikan `text: ''` (akibat cold-start atau restart server), klien mengevaluasi `loadedText !== txtArea.value && !isEditing` menjadi `true`.
   - Akibatnya, textarea lokal yang berisi ketikan pengguna langsung ditimpa menjadi string kosong (`''`).

3. **Ketiadaan Versioning & Race Condition (`save` vs `load`)**
   - Tidak ada penanda versi ketikan (`editVersion`).
   - Sesaat setelah `save()` selesai, flag `isEditing` diubah menjadi `false`, sehingga polling berikutnya langsung menimpa UI sebelum perubahan lain sempat tersinkronisasi.

4. **Ketiadaan Cadangan di Sisi Klien (`localStorage`)**
   - Klien tidak menyimpan cache draft lokal per ID clip. Jika server mati atau jaringan terputus sesaat, data langsung hilang permanen dari browser.

5. **Masa Aktif (TTL) Terlalu Singkat**
   - Nilai default TTL hanya 24 jam (`86400` detik), sehingga catatan otomatis terhapus jika tidak diedit dalam sehari.

---

## 3. Rencana & Strategi Perbaikan

### Fase 1: Sisi Server — Status Keberadaan Data & Sliding TTL
- [x] **Flag `exists` pada Respons API:**
  - Jika ID tidak ditemukan di cache/database, kembalikan `{ text: '', updatedAt: 0, exists: false }`.
  - Jika ID ditemukan dan valid, sertakan flag `exists: true`.
- [x] **Sliding TTL (Perpanjangan Otomatis):**
  - Ubah masa simpan dasar dari 24 jam menjadi 7 hari (`7 * 86400` detik).
  - Setiap kali clip non-burn dibaca (`GET`), perbarui timestamp `updatedAt` agar clip aktif tidak kadaluarsa selama masih diakses.

### Fase 2: Sisi Server — Persistensi Disk Fallback
- [x] **File Fallback Storage:**
  - Tambahkan sinkronisasi otomatis `memClips` ke file sistem lokal (`shareaja-clips.json` di direktori temporer OS/data).
  - Menjaga data tetap utuh saat proses server Node.js lokal di-restart atau saat warm container serverless berjalan ulang.

### Fase 3: Sisi Klien — Cadangan Lokal (`localStorage`)
- [x] **Auto-Backup Per Clip ID:**
  - Simpan teks, lampiran file, dan opsi ke `localStorage.getItem('clip_backup:' + id)` setiap kali ada input (`oninput`) dan setiap kali proses `save()`.
- [x] **Pemulihan Otomatis (Auto-Restore):**
  - Saat membuka halaman (`load`), jika server mengembalikan `exists: false` tetapi `localStorage` memiliki cadangan lokal, pulihkan teks ke textarea dan segera kirim (`save()`) kembali ke server.
- [x] **Pembersihan Bersih:**
  - Hapus cadangan `localStorage` hanya jika tombol **Kosongkan** ditekan atau pesan 1x baca (*burn*) selesai dibuka.

### Fase 4: Sisi Klien — Proteksi Timpa & Race Condition Guard
- [x] **Guard Timpa Teks Kosong:**
  - Pada background poll (`load(true)`), jika server mengembalikan string kosong sementara textarea lokal memiliki isi teks, **larang penimpaan**. Alih-alih menghapus, picu `save()` untuk mengembalikan isi teks ke server.
- [x] **Sinkronisasi Versi (`editVersion` & `isSaving`):**
  - Tambahkan counter `editVersion` setiap ada ketikan baru.
  - Snapshot `loadVersion` saat request fetch dikirim; jika pengguna mulai mengetik saat request sedang berjalan (`loadVersion !== editVersion`), batalkan pembaruan DOM.
  - Kunci `isSaving` agar proses simpan dan polling tidak saling tumpang tindih.

### Fase 5: Pengujian & Validasi
- [x] **Self-Test Bawaan (`npm test`):**
  - Tambahkan unit assertion untuk validasi flag `exists: false` pada clip yang belum ada.
  - Verifikasi seluruh skenario fungsionalitas (12 skenario pengujian) berhasil dilewati tanpa error.

---

## 4. Hasil Verifikasi
- Pengujian otomatis dijalankan dengan perintah `npm test`.
- Output: `Self-test passed: all 12 checks OK.`
- Textarea kini terlindungi dari reset serverless, reboot proses, maupun hilangnya data saat idle.
