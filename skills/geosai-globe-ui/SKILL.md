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
- Perbarui ukuran render saat viewport berubah; pertahankan proporsi fisik. Batasi zoom bila perlu agar objek utuh, tetap sediakan rotasi, zoom dan reset yang intuitif.

## Kriteria penerimaan

- Pada desktop 1366×650 dan ponsel 390×844, globe utuh terlihat pada tampilan pertama; seluruh kontrol utama desktop terlihat tanpa scroll.
- Uji layar pendek, perubahan orientasi, pembesaran, layer, rotasi, mode gelap, dan reset. Pastikan tidak ada canvas kosong, objek terpotong, atau scroll horizontal.
- Buka PR ringkas ke `main`; laporkan pemeriksaan yang dilakukan dan batasannya. Jangan klaim tampilan sudah tayang sebelum deployment terkonfirmasi.

Referensi perubahan layout: [PR #49](https://github.com/geosai-geospatial/data-repository/pull/49) dan [PR #50](https://github.com/geosai-geospatial/data-repository/pull/50).
