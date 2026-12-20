---
name: geosai-globe-ui
description: Gunakan setiap kali membuat atau mengubah visualisasi globe 3D di GeoSAI, termasuk orbit satelit, geoid, elevasi, dan data spasial global. Samakan UI dengan Orbit Landsat 8 & 9 dan Geoid 3D.
---

# Standar UI globe GeoSAI

## Referensi utama

Baca implementasi terbaru pada `main` sebelum membuat globe baru:

- [Orbit Landsat 8 & 9](../../public/orbit-landsat.html): viewer, toolbar, legenda dan panel informasi.
- [Geoid 3D](../../public/geoid-ellipsoid.html) dan [renderer](../../public/assets/js/geoid.js): viewport, pengaturan, zoom dan batas proyeksi.
- Ikuti [kualitas website](../geosai-web-quality/SKILL.md) dan [alur GitHub](../github-workflow/SKILL.md).

## Layout wajib

- Gunakan header, navigasi, font, warna tema terang/gelap, dan gaya panel GeoSAI yang sudah ada.
- Jadikan globe fokus utama. Letakkan judul ringkas, status data dan tombol tindakan (atur ulang, fokus, tampak samping sesuai kebutuhan) pada toolbar viewer. Hindari judul hero besar atau teks pengantar panjang di atas globe.
- Pada desktop, globe, orbit/permukaan, legenda dan kontrol utama harus terlihat dalam satu layar tanpa scroll halaman. Gunakan viewer di kiri dan panel informasi/pengaturan ringkas di kanan; buat informasi lanjutan dapat dibuka melalui `details` atau panel scroll tersendiri.
- Pada ponsel, tampilkan viewer utuh terlebih dahulu. Letakkan informasi lanjutan di bawah; kontrol utama yang penting untuk interaksi tetap mudah dijangkau. Jangan buat overflow horizontal.
- Tampilkan detail metode, sumber, dan penjelasan edukatif setelah viewer atau di panel yang dapat dibuka. Pertahankan atribusi dan informasi tentang skala visual.

## Ukuran & rendering

- Ukur tinggi header secara aktual (misalnya dengan `ResizeObserver`); gunakan tinggi viewport tersisa dengan `100dvh` dan fallback `100vh`, dikurangi header dan padding.
- Gunakan CSS grid dengan baris `auto minmax(0,1fr) auto` (toolbar, panggung, kontrol/legenda); beri `min-height:0` dan `min-width:0` pada area yang menyusut. Canvas mengisi panggung. Jangan memakai tinggi canvas berdasarkan lebar layar atau tinggi minimum tetap yang mendorong globe keluar viewport.
- Hitung ukuran awal globe dari lebar dan tinggi canvas yang tersedia. Pusatkan dan beri ruang untuk batas orbit, deformasi geoid, marker, serta label. Zoom awal harus memanfaatkan sebagian besar panggung tanpa memotong geometri.
- Perbarui ukuran render saat viewport berubah; pertahankan proporsi fisik. Sediakan rotasi, zoom dan reset yang intuitif; globe harus utuh pada zoom awal, tetapi boleh terpotong saat pengguna memperbesar untuk inspeksi lokal.

## Kontrol zoom wajib

- Setiap globe baru atau yang diperbarui wajib memiliki indikator zoom numerik yang selalu terlihat di antara tombol `−` dan `+`, misalnya `−  1×  +`. Gunakan `1×` sebagai ukuran globe yang pas di viewport, bukan jarak kamera atau skala peta.
- Hitung indikator dari zoom aktual renderer (maksimal dua angka desimal); sinkronkan saat tombol, scroll, pinch, keyboard, fokus, atau reset mengubah zoom. Reset mengembalikan `1×`; nonaktifkan tombol saat mencapai batas. Beri label aksesibel.
- Untuk globe data spasial, gunakan rentang awal `0,5×–16×` (atau lebih luas jika data dan renderer mendukung), dengan langkah tombol sekitar `1,4×`. Untuk orbit/deformasi atau renderer yang memerlukan batas berbeda, sesuaikan rentang dengan stabilitas geometri dan jelaskan alasannya. Jangan membatasi zoom hanya agar seluruh globe terus terlihat.
- Jaga kontrol tetap ringkas dan mudah dijangkau pada desktop, ponsel dan mode gelap. Saat zoom tinggi, sesuaikan sensitivitas pan/rotasi dan render detail data asli secara efisien; jangan menyiratkan resolusi data meningkat karena zoom.
- Referensi implementasi: [globe komoditas pertanian, PR #61](https://github.com/geosai-geospatial/data-repository/pull/61), `public/komoditas.html`, `public/assets/js/crops.js` dan `public/assets/css/crops.css`.

## Kriteria penerimaan

- Pada desktop 1366×650 dan ponsel 390×844, globe utuh terlihat pada tampilan pertama; seluruh kontrol utama desktop terlihat tanpa scroll.
- Uji layar pendek, perubahan orientasi, pembesaran, layer, rotasi, mode gelap, dan reset. Pastikan tidak ada canvas kosong, pemotongan objek yang tidak disengaja, atau scroll horizontal.
- Dalam browser desktop dan mobile, verifikasi indikator `1×` saat awal/reset, perubahan angka sesuai zoom aktual melalui tombol, scroll dan pinch, batas minimum/maksimum, kontrol tetap terlihat, dan inspeksi wilayah pada zoom tinggi.
- Buka PR ringkas ke `main`; laporkan pemeriksaan yang dilakukan dan batasannya. Jangan klaim tampilan sudah tayang sebelum deployment terkonfirmasi.

Referensi perubahan layout: [PR #49](https://github.com/geosai-geospatial/data-repository/pull/49) dan [PR #50](https://github.com/geosai-geospatial/data-repository/pull/50).
