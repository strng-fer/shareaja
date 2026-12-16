# Rencana perbaikan ShareAja

Status 16 Desember 2026. Keempat fase sudah diterapkan di ruang kerja lokal. Belum ada deploy.

## Hasil verifikasi lokal

- **Lulus** · Build produksi dan 14 pengujian logika, termasuk versi sinkronisasi dan gambar sekali baca dengan PIN.
- **Lulus** · Chromium menampilkan beranda tanpa permintaan editor. Tema, aktivasi lewat Enter, validasi kode, impor teks dari parameter Bagikan, dan pembatalan berfungsi.
- **Lulus** · PNG dapat diunduh dengan isi biner yang sama. Hasil salin PNG, JPEG, dan WebP tersedia sebagai PNG di clipboard Chromium. Uji tambahan mencakup nama file panjang, PDF, batas ukuran, dan gambar rusak.
- **Lulus** · Tampilan 320–1280 piksel, fokus setelah Escape, dan akses QR di HP sudah diperiksa. Uji layar sentuh simulasi di Firefox dan WebKit mencakup pratinjau, unduhan asli, dan umpan balik hasil penyalinan.
- **Lulus** · Kode QR berubah saat enkripsi diaktifkan. Gambar terenkripsi terbuka setelah kunci dilengkapi. Pembaca tanpa izin edit tetap bisa menyalin dan mengunduh lampiran.
- **Lulus** · Respons 304 saat versi sama, penggantian gambar lintas sesi, dan peringatan saat cadangan gagal sudah diuji.
- **Batas pengujian** · Belum diuji pada perangkat Android atau iOS fisik, pemindai QR kamera, atau menu Bagikan sistem operasi. Daftar di bawah tetap menjadi acuan untuk uji penerimaan lengkap.

## Rencana awal

**Target rilis pertama** adalah memberi pengguna kendali atas kapan tautan dibuat dan memudahkan penerima mengambil gambar dari clipboard. Tautan lama, kode QR, dan tombol **Baru** tetap berfungsi.

## P0 · Beranda sebelum membuat tautan

Saat ini `app/page.tsx` selalu memanggil `randomId()` dan mengalihkan pengunjung. Rute `/new` sudah menyediakan fungsi itu. Membuka beranda cukup menampilkan halaman biasa, tanpa membuat ID, memuat editor, atau memulai sinkronisasi.

### Tampilan yang diusulkan

Gunakan logo, tipografi, warna terakota, dan pilihan tema editor agar pengguna mengenali ShareAja saat berpindah halaman. Pertahankan satu kolom dengan ruang yang cukup antara judul, keterangan, dan tombol. Di HP, tampilkan tombol selebar area konten dalam layar pertama.

| Elemen | Isi dan perilaku |
| --- | --- |
| Header | Logo ShareAja dan pengalih tema. Pilihan tema bertahan saat masuk ke editor. |
| Judul | **Bagikan teks dan gambar antarperangkat** |
| Keterangan | Tempel teks atau gambar di editor, lalu kirim tautannya atau pindai kode QR. Tanpa login. |
| Tombol utama | **Share your text** membuka `/new`. Gunakan tautan biasa tanpa pemuatan awal agar ID baru dibuat saat diaktifkan. |
| Petunjuk akses | Siapa pun yang punya tautan bisa membuka isinya. Aktifkan PIN di editor untuk membatasi akses. |

### Perilaku setiap jalur masuk

| Jalur | Hasil yang diharapkan |
| --- | --- |
| `/`, muat ulang, atau buka aplikasi terpasang | Tetap di beranda. Tidak ada permintaan ke `/new` atau `/api/:id`. |
| **Share your text** atau **Baru** | Satu aktivasi menghasilkan satu ID baru dan membuka editor kosong. |
| Tautan lama, nama khusus, atau QR | Langsung ke editor yang dituju. Pertahankan bagian `#kunci` bila ada. |
| Logo ShareAja di editor | Kembali ke beranda. Peringatkan pengguna jika ada perubahan yang belum tersimpan. |
| `/?text=...` dari menu Bagikan | Usulan khusus untuk aplikasi terpasang. Tampilkan pesan “Teks siap dibagikan” dan opsi **Batalkan**. Buat tautan hanya setelah **Share your text** ditekan. |

Untuk alur Bagikan, baca teks satu kali di browser, bersihkan parameter dari bilah alamat, lalu simpan sementara di tab yang sama. Teruskan ke editor baru hanya pada aktivasi tombol, tanpa menyalin teks ke URL berikutnya. Hapus data sementara saat digunakan atau dibatalkan. Jika penyimpanan sementara gagal, pertahankan teks di beranda dan tawarkan salin manual. Jangan mengisi editor dari tautan lain. Pertahankan dukungan tautan editor lama yang sudah memuat parameter teks.

## P0 · Unduh dan salin gambar

`components/ClipboardShell.tsx` sudah menampilkan thumbnail dan tautan **Unduh lampiran**. Untuk gambar, tampilkan nama file bersama dua tindakan yang jelas di bawah pratinjau. Di layar sempit, biarkan tombol berpindah baris. Pisahkan **Hapus** dari tindakan mengambil gambar.

- **Unduh gambar** menyimpan berkas asli dengan nama dan format semula. Untuk file lain, pertahankan **Unduh lampiran**.
- **Salin gambar** menyalin gambar yang bisa langsung ditempel ke dokumen atau chat. Gunakan PNG untuk clipboard. Konversi JPEG dan WebP secara lokal tanpa mengubah berkas unduhan. Untuk GIF animasi, utamakan unduhan asli dan jelaskan jika opsi salin hanya mengambil satu bingkai.
- Selama proses, tampilkan **Menyalin…** dan cegah klik berulang. Tampilkan **Gambar tersalin** setelah berhasil. Jika browser tidak mendukung, izin ditolak, atau gambar gagal diproses, tampilkan alasan singkat dan biarkan **Unduh gambar** tersedia. Umumkan hasil ke pembaca layar.
- Jika hanya ada gambar, nonaktifkan **Salin Teks** agar clipboard perangkat tidak tertimpa teks kosong. Untuk isi campuran, pisahkan tindakan salin teks dan gambar.

Gunakan [Clipboard.write()](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/write) melalui HTTPS dari tindakan pengguna. Periksa dukungan API di perangkat. Batasi pemrosesan pada data gambar yang valid dan sudah terbuka.

### Perbaikan yang dibutuhkan sebelum rilis

1. **Sekali baca.** `getClip()` menghapus data server pada pembacaan pertama. Saat ini `useClipboardSync` meminta ulang data awal yang sudah dikonsumsi dan membuang file pada cabang `data.burned`. Proses respons pertama secara langsung, termasuk setelah verifikasi PIN. Pertahankan gambar di memori selama sesi baca itu, hentikan sinkronisasi dan penyimpanan ulang, serta jangan pulihkan dari cadangan lokal. Bedakan status pengirim yang menunggu pembaca dari penerima yang sudah membuka isi.
2. **Gambar terenkripsi.** Periksa juga `initial.file.data` ketika teks kosong. Dekripsi sebelum menampilkan pratinjau, unduh, atau salin. Bila kunci salah atau hilang, tampilkan pesan dan cegah perubahan yang bisa menimpa isi.
3. **Hak akses.** Saat terkunci, sembunyikan isi dan tindakan lampiran. Dalam mode hanya-baca, izinkan salin dan unduh setelah isi terbuka. Cegah unggah, tempel, seret, hapus, dan kosongkan untuk pembaca.

## Perbaikan fase 4

| Prioritas | Usulan | Kriteria keberhasilan |
| --- | --- | --- |
| P1 | Perbarui QR ketika enkripsi diaktifkan atau dimatikan. Saat ini URL untuk QR hanya dibaca saat panel pertama tampil. | Hasil pindai selalu sama dengan tautan yang disalin, termasuk kunci terkini. |
| P1 | Perbesar gambar saat thumbnail diketuk agar teks pada tangkapan layar terbaca. | Pratinjau bisa ditutup dengan tombol atau Escape. Fokus kembali ke thumbnail. |
| P1 | Tampilkan **Salin tautan** langsung di editor HP. Panel **Bagikan & QR** saat ini harus dibuka lebih dulu. | Pengguna bisa menyalin tautan dalam satu ketukan dan tahu bila penyimpanan belum selesai. |
| P1 | Bedakan kegagalan sinkronisasi dan kegagalan cadangan lokal. Saat ini kegagalan penyimpanan lokal diabaikan. | Jika ruang browser penuh, aplikasi tidak menjanjikan bahwa draf sudah aman. Isi tetap bisa disalin atau diunduh. |
| P2 | Hindari mengirim ulang seluruh gambar setiap pemeriksaan sinkronisasi tiga detik. Gunakan versi konten yang berubah hanya saat isi diperbarui. | Pada dua perangkat, gambar yang sama tidak diunduh berulang. Gambar pengganti tetap muncul setelah sinkronisasi. |
| P2 | Tambahkan kolom sekunder **Buka kode** untuk penerima yang mengetik kode secara manual. | Kode valid membuka alamat yang diminta tanpa membuat ID acak. Kode tidak valid mendapat penjelasan di dekat kolom. |

## Urutan pengerjaan dan kriteria uji

**Tahap 1** mencakup beranda, navigasi, dan alur Bagikan. **Tahap 2** mencakup perbaikan status lampiran dan kedua tombol gambar. **Tahap 3** mencakup pengujian lintas perangkat dan pembaruan panduan penggunaan. Fase 4 mencakup P1 dan P2.

- [ ] Buka `/`, tunggu minimal dua siklus sinkronisasi, muat ulang, dan gunakan tombol Kembali. URL tetap di beranda tanpa pembuatan ID. Periksa permintaan jaringan.
- [ ] Aktifkan tombol dengan klik, sentuhan, dan Enter. Pastikan satu ID per aktivasi. Buka tautan lama dan QR dari perangkat kedua.
- [ ] Bagikan teks dari HP berisi baris baru, karakter Indonesia, emoji, dan simbol `&`. Uji lanjut, batal, dan buka tautan lain. Teks hanya masuk ke editor yang dimaksud, satu kali.
- [ ] Unggah PNG transparan, JPEG, dan WebP melalui pemilih file, tempel, dan seret. Di perangkat penerima, tempel hasil salin ke aplikasi lain. Bandingkan nama dan isi biner unduhan dengan sumber. Uji juga PDF dan file melebihi batas.
- [ ] Uji gambar tanpa teks dan bersama teks, izin clipboard ditolak, browser tanpa dukungan, serta gambar rusak. Pastikan pesan sesuai dan unduhan asli tetap tersedia saat penyalinan gagal.
- [ ] Uji PIN benar dan salah, mode hanya-baca, enkripsi dengan dan tanpa kunci, serta sekali baca dengan dan tanpa PIN. Gambar sekali baca tetap tersedia di sesi pertama setelah enam detik dan tidak muncul lagi saat dibuka ulang.
- [ ] Periksa Chrome desktop dan Android, Safari iOS, serta Firefox. Uji kedua tema, lebar 320 px hingga desktop, nama file panjang, fokus keyboard, dan target sentuh minimal 44 px.
- [x] Jalankan `npm test` dan `npm run build`. Perbarui bagian fitur, cara pakai, dan rute pada README. Tambahkan pengujian regresi gambar sekali baca dan alur browser untuk beranda serta clipboard.

**Kondisi awal** · Seluruh 12 pengujian lokal yang ada lulus dengan penyimpanan terisolasi. Pengujian tersebut belum mencakup navigasi browser, perilaku clipboard perangkat, atau tampilan halaman baru.
