# ShareAja 📋🚀

> **Online Clipboard Instan & Minimalis** — Bagikan teks, tautan, atau kode antar perangkat (PC ke HP atau sebaliknya) dalam hitungan detik tanpa login dan tanpa dependensi eksternal (*Zero npm dependencies*).

---

## ✨ Fitur Utama

- **Zero Dependencies:** 100% menggunakan native module Node.js (`node:http`, `node:crypto`, `node:assert`). Ringan, cepat, dan aman dari kerentanan dependency chain.
- **Auto-Sync & Auto-Save:** Perubahan teks tersimpan otomatis dan tersinkronisasi antar tab/perangkat secara polling berkala.
- **Burn After Reading (1x Baca):** Opsi pesan rahasia yang langsung musnah/terhapus permanen dari server setelah dibaca sekali oleh penerima.
- **QR Code Terintegrasi:** Buka link di HP dengan memindai QR code SVG bawaan tanpa library pihak ketiga.
- **Custom Link / Slug:** Buat tautan sesuai kebutuhan (contoh: `/catatan-rapat`, `/kode-token`).
- **Dark Mode:** Deteksi otomatis preferensi sistem (`prefers-color-scheme`) dan tombol switch manual tersimpan di `localStorage`.
- **Hybrid Storage:**
  - Standalone: Memori lokal (`Map`) dengan TTL 24 jam.
  - Serverless / Multi-Instance: Terintegrasi dengan Upstash Redis atau Vercel KV melalui REST API.
- **Batas Aman:** Mendukung hingga 50.000 karakter per clip dengan proteksi payload limit (HTTP 413).

---

## 🚀 Memulai (Local Setup)

### Prasyarat
- Node.js versi 18.0.0 ke atas.

### Menjalankan Server
```bash
# Clone repository
git clone https://github.com/strng-fer/shareaja.git
cd shareaja

# Jalankan server
npm start
```
Server berjalan di `http://localhost:3000`. Buka alamat tersebut di browser untuk langsung menggunakan URL acak baru.

### Menjalankan Self-Test
Proyek ini dilengkapi tes otomatis bawaan tanpa framework pengujian eksternal:
```bash
npm test
```

---

## ⚙️ Variabel Lingkungan (Environment Variables)

ShareAja dapat langsung berjalan tanpa konfigurasi apa pun (menggunakan in-memory storage). Untuk deployment persistent atau serverless, gunakan variabel berikut:

| Variabel | Keterangan | Wajib? |
|---|---|---|
| `PORT` | Port server HTTP lokal (default: `3000`) | Opsional |
| `UPSTASH_REDIS_REST_URL` / `KV_REST_API_URL` | URL REST endpoint Upstash Redis / Vercel KV | Opsional |
| `UPSTASH_REDIS_REST_TOKEN` / `KV_REST_API_TOKEN` | Bearer Token REST Upstash / Vercel KV | Opsional |

---

## 🌐 Panduan Deployment

### 1. Vercel (Rekomendasi Serverless)
Konfigurasi `vercel.json` sudah tersedia di repository.
1. Push repository ke GitHub.
2. Import project di dashboard [Vercel](https://vercel.com).
3. (Opsional) Pasang integrasi Upstash KV / Vercel KV dan hubungkan environment variables.
4. Klik **Deploy**.

### 2. Render / Railway / Fly.io / VPS
ShareAja berjalan sebagai server Node.js standar.
- **Build Command:** *(kosongkan)*
- **Start Command:** `npm start`
- Port otomatis dibaca dari `process.env.PORT`.

---

## 📡 Dokumentasi API

### 1. Mengambil Teks Clip
- **Endpoint:** `GET /api/:id`
- **Response `200 OK`:**
```json
{
  "text": "Isi teks catatan...",
  "updatedAt": 1700000000000,
  "burn": false
}
```
*Catatan:* Jika clip memiliki flag `burn: true`, teks akan dikembalikan bersama flag `"burned": true`, dan data di server langsung dihapus.

### 2. Menyimpan / Memperbarui Clip
- **Endpoint:** `POST /api/:id`
- **Headers:** `Content-Type: application/json`
- **Request Body:**
```json
{
  "text": "Teks yang ingin dibagikan",
  "burn": false
}
```
- **Response `200 OK`:**
```json
{
  "ok": true,
  "updatedAt": 1700000000000,
  "burn": false
}
```

---

## 🗺️ Roadmap Fitur
Rencana pengembangan selanjutnya dapat dilihat pada [ROADMAP.md](./ROADMAP.md):
- [ ] Mode Kunci / PIN proteksi.
- [ ] End-to-End Encryption (E2EE) via Web Crypto API.
- [ ] Preview Markdown & Syntax Highlighting.
- [ ] Pengiriman file/gambar ringkas (<5 MB).
- [ ] PWA (Progressive Web App) dengan Service Worker.

---

## 📄 Lisensi
[MIT License](./LICENSE)
