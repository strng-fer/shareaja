# ShareAja

> Online clipboard instan — bagikan teks, tautan, atau kode antar perangkat tanpa login.

---

## Stack

| Lapisan | Teknologi |
|---|---|
| Runtime | Node.js 20+ |
| Framework | Next.js 16 (App Router) + TypeScript |
| Styling | Tailwind CSS v4 (`@theme` tokens) |
| UI primitives | Radix UI (`switch`, `accordion`, `dialog`) |
| State & sync | React 19 + custom hook (`fetch` + edit-version race guard) |
| Enkripsi | Web Crypto API (AES-GCM 256) |
| QR | `qrcode` → SVG langsung (tanpa canvas) |
| Ikon & favicon | SVG 1-bit pixel + generator PNG/ICO Node (`node:zlib`, tanpa `sharp`) |
| Storage | In-memory + disk fallback, atau Upstash Redis / Vercel KV via REST |

---

## Layout Adaptif

| Lebar | Perilaku |
|---|---|
| `< 416px` | Satu kolom penuh. CTA utama selebar layar, aksi sekunder dibagi rata 3 kolom, tombol hapus baris sendiri. Label tombol jadi `Muat`. |
| `416px – 899px` | Satu kolom. Panel Bagikan & Proteksi jadi dua accordion di bawah editor. |
| `>= 900px` | Split-pane `7fr : 3fr`. Rail kanan memuat tautan, QR, dan proteksi sekaligus. |
| `>= 1280px` | Split jadi `8fr : 3fr`, rail lebih lega. |
| `>= 1536px` | Lebar kontainer naik ke `1280px`. |

Detail lain: font input `16px` di mobile (mencegah zoom iOS), target sentuh `44px` via `@media (pointer: coarse)` untuk semua perangkat sentuh termasuk tablet, `env(safe-area-inset-*)` untuk notch/home indicator, `viewport-fit=cover`, tinggi editor turun ke `9rem` saat ponsel landscape pendek, dan `prefers-reduced-motion` mematikan transisi.

---

## Menjalankan

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # 12 assertion stdlib (tanpa framework)
npm run generate:favicons
npm run build && npm start
```

---

## Deploy

Project Vercel wajib memakai **Framework Preset: Next.js**. Kalau preset masih `Other`, Vercel menyajikan folder `public/` sebagai situs statis dan semua route Next.js jadi 404.

```bash
vercel project update shareaja --framework nextjs
vercel deploy --prod
```

Push ke `main` sudah otomatis memicu deployment production lewat Git integration.


---

## Environment Variables

Semua opsional. Tanpa konfigurasi, aplikasi jalan dengan memori + backup disk.

| Variabel | Keterangan |
|---|---|
| `KV_REST_API_URL` / `UPSTASH_REDIS_REST_URL` | Endpoint REST Redis KV |
| `KV_REST_API_TOKEN` / `UPSTASH_REDIS_REST_TOKEN` | Bearer token Redis KV |

---

## API

Kontrak lama dipertahankan.

### `GET /api/:id`

```json
{ "text": "...", "file": null, "updatedAt": 1700000000000, "burn": false, "readOnly": false, "hasPin": false, "exists": true }
```

- `exists: false` — clip belum ada atau kadaluarsa (beda dari clip yang sengaja dikosongkan).
- `locked: true` — perlu header `x-pin`.
- `burned: true` — pesan 1x baca, sudah dihapus dari server.

### `POST /api/:id`

Body: `{ "text": "...", "file": { "name", "type", "data" }, "burn": false, "readOnly": false, "pin": "1234" }`

Status: `200` ok · `400` PIN/JSON invalid · `403` PIN salah atau read-only · `413` teks >50.000 karakter atau file >5MB.

### `POST /api/:id/verify`

Body: `{ "pin": "1234" }` → `200 { ok: true }` atau `403`. Maksimal 5 percobaan per menit per instance.

---

## Fitur

- Auto-save ter-debounce (600ms) + polling 3 detik, dengan guard anti-timpa berbasis versi edit.
- Auto-backup `localStorage` per clip, dipulihkan saat server kosong.
- Burn after reading, Read-Only, PIN (SHA-256), E2EE (AES-GCM, kunci di hash tautan).
- Lampiran ≤5MB via drag & drop atau paste.
- Shortcut: `Ctrl/Cmd+S` simpan, `Ctrl/Cmd+Shift+C` salin teks, `Esc` batal konfirmasi hapus.
- Tema Dark Charcoal (default) / Warm Paper, tersimpan di `localStorage`, anti-FOUC.

---

## Lisensi

[MIT](./LICENSE)
