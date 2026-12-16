<div align="center">

<img src="public/icon-192.png" alt="ShareAja" width="96" height="96" />

# ShareAja

**Online clipboard instan — bagikan teks, tautan, atau kode antar perangkat tanpa login.**

Pilih **Share your text**, tempel teks atau gambar, lalu bagikan tautan atau kode QR.

[![Live](https://img.shields.io/badge/live-shareaja.vercel.app-121211?style=for-the-badge&logo=vercel&logoColor=white)](https://shareaja.vercel.app)
[![License](https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge)](./LICENSE)
[![Version](https://img.shields.io/badge/version-1.1.0-blue?style=for-the-badge)](./package.json)

[![Next.js](https://img.shields.io/badge/Next.js%2016-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React%2019-087EA4?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind](https://img.shields.io/badge/Tailwind%20v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Radix UI](https://img.shields.io/badge/Radix%20UI-161618?style=flat-square&logo=radixui&logoColor=white)](https://www.radix-ui.com)
[![Node.js](https://img.shields.io/badge/Node.js%2020%2B-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com)
[![Upstash](https://img.shields.io/badge/Upstash%20Redis-00E9A3?style=flat-square&logo=upstash&logoColor=black)](https://upstash.com)
[![Web Crypto](https://img.shields.io/badge/Web%20Crypto-AES--GCM%20256-6E4AFF?style=flat-square&logo=letsencrypt&logoColor=white)](#-enkripsi-e2ee)

**[Coba Sekarang →](https://shareaja.vercel.app)**

</div>

---

## Daftar Isi

- [Fitur](#fitur)
- [Stack](#stack)
- [Cara Pakai](#cara-pakai)
- [Mulai Cepat](#mulai-cepat)
  - [Clone](#clone)
  - [Fork](#fork)
  - [Tanpa Install](#tanpa-install)
- [Menjalankan Lokal](#menjalankan-lokal)
- [Environment Variables](#environment-variables)
- [API](#api)
- [Arsitektur & Struktur Folder](#arsitektur--struktur-folder)
- [Layout Adaptif](#layout-adaptif)
- [Test](#test)
- [Deploy](#deploy)
- [Batasan](#batasan)
- [Berkontribusi](#berkontribusi)
- [Lisensi](#lisensi)

---

## Fitur

| Fitur | Keterangan |
|---|---|
| Tanpa login | Beranda `/` menunggu pilihan pengguna. **Share your text** dan `/new` membuka clipboard baru. |
| Slug custom | Ganti `/:id` jadi nama yang mudah diingat (3–32 karakter, `a-z A-Z 0-9 _ -`). |
| Auto-save | Debounce 600ms setelah berhenti mengetik. |
| Auto-sync | Pemeriksaan tiap 3 detik saat tab aktif. Jika versi sama, respons HTTP 304 melewatkan pengiriman ulang isi dan gambar. |
| Anti-timpa | Guard versi edit — polling tidak menimpa ketikan yang belum tersimpan. |
| Backup lokal | Draf biasa dipulihkan dari `localStorage` bila server kosong. Tekan **Simpan** untuk membagikannya kembali. Mode sekali baca, PIN, dan enkripsi menghindari cadangan isi terbuka. |
| Burn after reading | Pesan dihapus dari server setelah dibaca sekali. |
| Read-Only | Clip terkunci untuk pengunjung tanpa PIN. |
| PIN | 4–6 digit, disimpan sebagai hash SHA-256, dikirim via header `x-pin`. |
| E2EE | AES-GCM 256-bit di browser. Kunci ada di `#hash` URL, tidak pernah dikirim ke server. |
| Lampiran | File/gambar ≤5MB via drag & drop, paste screenshot, atau picker. |
| QR Code | Digenerate sebagai SVG langsung, tanpa canvas. |
| Tema | Dark Charcoal (default) / Warm Paper, tersimpan di `localStorage`, anti-FOUC. |
| PWA | `manifest.webmanifest` + ikon 192/512 + apple-touch-icon. |
| Shortcut | `Ctrl/Cmd+S` simpan · `Ctrl/Cmd+Shift+C` salin · `Esc` batal konfirmasi hapus. |

---

## Stack

| Lapisan | Teknologi |
|---|---|
| Runtime | Node.js 20+ |
| Framework | Next.js 16 (App Router) + React 19 + TypeScript (strict) |
| Styling | Tailwind CSS v4 (`@theme` tokens, tanpa `tailwind.config`) |
| UI primitives | Radix UI (`switch`, `accordion`, `dialog`) |
| Font | `next/font/google` — Inter + JetBrains Mono |
| Enkripsi | Web Crypto API (AES-GCM 256, key dari SHA-256 secret) |
| QR | `qrcode` → string SVG |
| Ikon & favicon | SVG 1-bit pixel + generator PNG/ICO Node (`node:zlib`, tanpa `sharp`) |
| Storage | In-memory + disk fallback (`os.tmpdir()`), atau Redis KV via REST |
| Test | `node:assert/strict` — tanpa framework |
| Hosting | Vercel |

<p>
  <img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,nodejs,vercel" alt="Next.js, React, TypeScript, Tailwind CSS, Node.js, Vercel" height="48" />
</p>

Total dependensi runtime: 7. Tanpa state library, tanpa ORM, tanpa CSS-in-JS.

---

## Mulai Cepat

Aplikasi produksi jalan di **[shareaja.vercel.app](https://shareaja.vercel.app)** — tidak perlu install apa pun untuk memakainya.

### Clone

Salin repo untuk dipakai atau dimodifikasi sendiri:

```bash
git clone https://github.com/strng-fer/shareaja.git
cd shareaja
npm install
npm run dev
```

Buka <http://localhost:3000>.

<details>
<summary>Tanpa <code>git</code>?</summary>

```bash
npx degit strng-fer/shareaja shareaja
cd shareaja && npm install && npm run dev
```

Atau unduh ZIP dari **Code → Download ZIP** di halaman repo.

</details>

### Fork

Ingin mengubah lalu menyimpan versi sendiri di GitHub?

1. Klik **Fork** di kanan atas <https://github.com/strng-fer/shareaja>.
2. Clone fork-mu:

   ```bash
   git clone https://github.com/<username>/shareaja.git
   cd shareaja
   npm install
   ```

3. Tambahkan upstream supaya bisa menarik update dari repo asli:

   ```bash
   git remote add upstream https://github.com/strng-fer/shareaja.git
   git fetch upstream
   git merge upstream/main
   ```

4. Push perubahan ke fork-mu, lalu deploy: import repo fork di [vercel.com/new](https://vercel.com/new), set **Framework Preset: Next.js**, tambahkan env KV bila perlu.

### Tanpa Install

| Cara | Langkah |
|---|---|
| Pakai langsung | Buka <https://shareaja.vercel.app> |
| Deploy sendiri | [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/strng-fer/shareaja) |
| Gitpod / Codespaces | Buka repo di GitHub → **Code** → **Codespaces** → `npm install && npm run dev` |

> Setelah deploy, pastikan **Framework Preset** di project settings adalah `Next.js`. Kalau masih `Other`, Vercel menyajikan folder `public/` sebagai situs statis dan semua route Next.js jadi 404.

---

## Cara Pakai

### 1. Buat clipboard

Buka beranda lalu pilih **Share your text**. Tautan baru dibuat saat tombol ditekan. Ketik atau tempel isi di editor untuk menyimpannya otomatis. Jika sudah punya kode, masukkan di **Buka kode clipboard**. Tautan langsung dan kode QR tetap membuka editor.

Saat menerima teks dari menu Bagikan di HP, tinjau teks di beranda sebelum menekan **Share your text** atau pilih **Batalkan**. Teks yang diteruskan ke editor tidak ikut dalam tautan baru.

### 2. Bagikan

Di HP, ketuk **Salin tautan** di atas editor. Panel **Bagikan & QR** berisi tautan siap salin dan QR code. Scan QR dari HP, atau kirim tautannya lewat chat.

### 3. Buka di perangkat lain

Perangkat tujuan membuka tautan yang sama. Isi clip muncul; perubahan di kedua sisi tersinkron tiap 3 detik.

### 4. Kunci (opsional)

Panel **Proteksi**:

- **1x Baca** — data dihapus dari server begitu dibuka sekali.
- **Read-Only** — pengunjung lain hanya bisa membaca, tidak bisa menimpa.
- **PIN** — wajib 4–6 digit untuk membuka. Verifikasi maksimal 5 percobaan per menit.
- **E2EE** — aktifkan, lalu bagikan tautan **beserta bagian `#kunci`**. Tanpa hash itu isi tidak bisa didekripsi, termasuk oleh server.

### 5. Lampiran

Drag & drop file ke editor, paste screenshot dengan `Ctrl/Cmd+V`, atau klik tombol file. Maksimal ~5MB.

Ketuk thumbnail untuk memperbesar gambar. Pilih **Unduh gambar** untuk menyimpan berkas asli atau **Salin gambar** untuk menempelkan gambar PNG ke aplikasi lain. Penyalinan membutuhkan HTTPS atau localhost dan izin dari browser. Untuk GIF animasi, salin hanya mengambil satu bingkai. Dalam mode sekali baca, ambil gambar sebelum menutup atau memuat ulang halaman.

### Enkripsi E2EE

Aktifkan **E2EE** di panel Proteksi. Aplikasi membuat secret acak dan menaruhnya di `#hash` URL:

```
https://shareaja.vercel.app/a1b2c3d4#9f2c41ab07e5
```

Bagian setelah `#` **tidak pernah dikirim ke server** (spesifikasi HTTP). Enkripsi AES-GCM 256-bit berjalan di browser; server hanya menyimpan ciphertext berawalan `e2ee:`. Tautan tanpa hash tidak bisa didekripsi — simpan tautan lengkapnya.

---

## Menjalankan Lokal

```bash
git clone https://github.com/strng-fer/shareaja.git
cd shareaja
npm install
npm run dev            # http://localhost:3000
```

Script lain:

```bash
npm test                    # 14 pemeriksaan stdlib, tanpa framework
npm run build && npm start  # build production
npm run generate:favicons   # regenerate PNG/ICO dari public/favicon.svg
```

Tanpa `.env`, aplikasi langsung jalan memakai memori proses + backup JSON di `os.tmpdir()`. Cocok untuk development; jangan diandalkan untuk produksi multi-instance.

---

## Environment Variables

Semua opsional. Isi keduanya untuk mengaktifkan Redis KV (Upstash / Vercel KV):

| Variabel | Keterangan |
|---|---|
| `KV_REST_API_URL` atau `UPSTASH_REDIS_REST_URL` | Endpoint REST Redis KV |
| `KV_REST_API_TOKEN` atau `UPSTASH_REDIS_REST_TOKEN` | Bearer token Redis KV |

Status storage yang aktif ditampilkan di footer aplikasi (`Redis KV` atau `Memory + Local Backup`).

```bash
# contoh .env.local
KV_REST_API_URL="https://xxx.upstash.io"
KV_REST_API_TOKEN="AXxx..."
```

`.env*` sudah masuk `.gitignore`.

---

## API

Kontrak lama dipertahankan. Semua respons `Cache-Control: no-store`.

### `GET /api/:id`

Header opsional: `x-pin: 1234`.

```json
{
  "text": "isi clipboard",
  "file": null,
  "updatedAt": 1700000000000,
  "burn": false,
  "readOnly": false,
  "hasPin": false,
  "exists": true
}
```

Kondisi khusus:

| Field | Arti |
|---|---|
| `exists: false` | Clip belum ada atau sudah kadaluarsa — beda dari clip yang sengaja dikosongkan. |
| `locked: true` | Perlu header `x-pin`. `text` tidak dikirim. |
| `burned: true` | Pesan 1x baca; sudah dihapus dari server, isi tetap dikembalikan sekali. |

### `POST /api/:id`

```json
{
  "text": "isi clipboard",
  "file": { "name": "catatan.txt", "type": "text/plain", "data": "data:text/plain;base64,..." },
  "burn": false,
  "readOnly": false,
  "pin": "1234"
}
```

`pin` dikosongkan (`""`) untuk melepas PIN. Field yang tidak dikirim mempertahankan nilai lama.

| Status | Alasan |
|---|---|
| `200` | Tersimpan |
| `400` | JSON invalid, ID invalid, atau format PIN bukan 4–6 digit |
| `403` | PIN salah, PIN diperlukan, atau clip Read-Only |
| `413` | Teks >50.000 karakter atau file >5MB (~7.000.000 karakter base64) |
| `429` | Terlalu banyak percobaan PIN (khusus `/verify`) |

### `POST /api/:id/verify`

```json
{ "pin": "1234" }
```

`200 { "ok": true }` atau `403 { "ok": false, "error": "PIN salah" }`. Maksimal 5 percobaan per menit per instance, lalu `429`.

### TTL

Clip berlaku 7 hari sejak update terakhir (sliding — `GET` non-burn memperpanjang `updatedAt`). Lewat dari itu, clip dihapus dan `exists: false`.

---

## Arsitektur & Struktur Folder

```
app/
  layout.tsx              font, metadata, viewport, script anti-FOUC tema
  page.tsx                / → beranda, konfirmasi teks dari menu Bagikan
  new/page.tsx            /new → redirect ke slug acak
  [id]/page.tsx           halaman clipboard (server component)
  api/[id]/route.ts       GET + POST clip
  api/[id]/verify/route.ts POST verifikasi PIN
  manifest.ts             manifest PWA
  globals.css             token @theme + reset + utilitas
components/
  TopBar.tsx              identitas, tema dan navigasi
  OpenCode.tsx            buka kode clipboard
  Attachment.tsx          pratinjau, salin dan unduh lampiran
  ClipboardShell.tsx      kerangka halaman, editor, accordion mobile
  ActionBar.tsx           simpan / muat / salin / hapus / baris baru
  ShareRail.tsx           tautan + slug custom + QR
  SecurityPanel.tsx       burn, read-only, PIN, E2EE
  EditorNotice.tsx        pesan error/info
  SyncBadge.tsx           indikator status sinkronisasi
  QrFrame.tsx             render QR SVG
  BrandMark.tsx / Icon.tsx
hooks/
  useClipboardSync.ts     seluruh state klien: fetch, debounce, versi edit, backup, enkripsi
lib/
  store.ts               satu-satunya tempat aturan data: limit, PIN, read-only, TTL, storage
scripts/
  self-test.mjs          14 pemeriksaan tanpa framework
  browser-test.py        regresi antarmuka dengan Playwright
  browser-server.mjs     server lokal untuk pengujian browser
  generate-favicons.mjs  PNG/ICO generator pakai node:zlib
docs/plan.md             analisis hilangnya teks saat idle/reopen
ROADMAP.md               rencana fitur & status
```

Prinsip: route tetap tipis, semua aturan simpan/validasi tinggal di `lib/store.ts` sehingga bisa diuji tanpa HTTP.

---

## Layout Adaptif

| Lebar | Perilaku |
|---|---|
| `< 416px` | Satu kolom penuh. CTA utama selebar layar, aksi sekunder 3 kolom, tombol hapus baris sendiri. Label tombol jadi `Muat`. |
| `416px – 899px` | Satu kolom. Panel Bagikan & Proteksi jadi dua accordion di bawah editor. |
| `>= 900px` | Split-pane `7fr : 3fr`. Rail kanan memuat tautan, QR, dan proteksi sekaligus. |
| `>= 1280px` | Split jadi `8fr : 3fr`, rail lebih lega. |
| `>= 1536px` | Lebar kontainer naik ke `1280px`. |

Detail lain: font input `16px` di mobile (mencegah zoom iOS), target sentuh `44px` via `@media (pointer: coarse)` untuk semua perangkat sentuh termasuk tablet, `env(safe-area-inset-*)` untuk notch/home indicator, `viewport-fit=cover`, tinggi editor turun ke `9rem` saat ponsel landscape pendek, dan `prefers-reduced-motion` mematikan transisi.

---

## Test

```bash
npm test
```

14 pemeriksaan `node:assert/strict`, tanpa framework, tanpa HTTP. Cakupan: generator & validator ID, clip kosong (`exists: false`), round-trip simpan/baca, slug custom, limit 50.000 karakter, burn after reading, PIN (lock, salah, verify, unlock), format PIN, read-only, lampiran file + batas ukuran, round-trip AES-GCM, versi untuk sinkronisasi, gambar sekali baca dengan PIN, dan `pinHash` yang tidak pernah keluar dari server.

### Uji browser lokal

Pasang Playwright dengan `python -m pip install playwright` lalu `python -m playwright install chromium`. Jalankan `npm run build` dan `node scripts/browser-server.mjs`. Server uji memakai port 3471, direktori sementara tersendiri, serta menonaktifkan Redis. Dari terminal kedua, jalankan `python scripts/browser-test.py`. Hentikan server dengan Ctrl+C setelah selesai.

---

## Deploy

### Produksi saat ini

**[https://shareaja.vercel.app](https://shareaja.vercel.app)** — deploy otomatis dari branch `main` lewat Git integration Vercel.

### Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/strng-fer/shareaja)

Project **wajib** memakai Framework Preset `Next.js`. Kalau preset masih `Other`, Vercel menyajikan folder `public/` sebagai situs statis dan semua route Next.js jadi 404.

```bash
vercel project update shareaja --framework nextjs
vercel deploy --prod
```

Push ke `main` sudah otomatis memicu deployment production lewat Git integration.

Tambahkan `KV_REST_API_URL` + `KV_REST_API_TOKEN` di project settings sebelum dipakai serius. Tanpa itu, serverless function yang spin-down akan kehilangan isi memori (lihat `docs/plan.md`).

### Self-host

```bash
npm ci && npm run build && npm start   # port 3000
```

Butuh proses yang hidup terus (bukan serverless) kalau mengandalkan fallback memori/disk.

---

## Batasan

- Tanpa Redis KV, data hilang saat container serverless berganti. Backup `localStorage` di klien menyelamatkan draft, tapi bukan pengganti storage.
- E2EE hanya untuk teks; kunci ada di URL, jadi siapa pun yang memegang tautan penuh bisa membuka.
- Rate limit PIN per instance, bukan global.
- Belum ada: preview Markdown, syntax highlighting, custom TTL (lihat `ROADMAP.md`).

---

## Berkontribusi

```bash
gh repo fork strng-fer/shareaja --clone
cd shareaja && npm install
# buat branch, commit, push, lalu buka PR
```

- Bug / ide fitur: [buka issue](https://github.com/strng-fer/shareaja/issues).
- Sebelum PR: `npm test` harus lolos dan `npm run build` harus bersih.
- Gaya kode: route tipis, aturan data di `lib/store.ts`, tanpa dependensi baru kalau stdlib cukup.

---

## Lisensi

[MIT](./LICENSE) © 2026 [strng-fer](https://github.com/strng-fer)

<div align="center">

**[shareaja.vercel.app](https://shareaja.vercel.app)** · dibuat karena kirim teks ke HP sendiri tidak harus lewat chat

</div>
