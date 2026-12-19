# Happy First Anniversary ♡

Website kenang-kenangan satu tahun: amplop pembuka, polaroid, film strip, piringan hitam yang memutar lagu kita, album 89 foto, dan sepucuk surat.

Situs statis murni (HTML + CSS + JS), tanpa build step.

## Struktur

```
index.html            halaman utama (teks chapter, surat, dll. diubah di sini)
css/style.css         tampilan
js/main.js            interaksi: amplop, musik, galeri, lightbox, kelopak bunga
js/photos.js          daftar foto [id, lebar, tinggi]
assets/photos/full    foto asli (01.jpg - 89.jpg)
assets/photos/thumb   versi kecil untuk galeri (lebih cepat dimuat)
assets/audio          lagu: Until I Found You (Stephen Sanchez)
vercel.json           konfigurasi Vercel (cache + clean URL)
```

## Mengubah isi

- **Teks surat / chapter / caption polaroid**: edit `index.html`. Caption polaroid ada di atribut `data-photos="31:caption,56:caption,..."`.
- **Menambah foto**: simpan sebagai `assets/photos/full/90.jpg` dan `assets/photos/thumb/90.jpg` (lebar ±560px), lalu tambahkan `["90", lebar, tinggi]` di `js/photos.js`.

## Coba di laptop

```bash
npx http-server -p 5173 .
```

Buka http://localhost:5173

## Deploy ke Vercel

1. Masuk ke https://vercel.com → **Add New… → Project**.
2. Pilih repo GitHub `happy-first-anniversary` → **Import**.
3. Framework Preset: **Other**. Build Command & Output Directory dikosongkan.
4. Klik **Deploy**. Selesai.

Atau lewat CLI: `npx vercel --prod`.
