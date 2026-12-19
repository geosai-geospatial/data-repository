# Proses tingkat tinggi — Globe hipsometri GeoSAI

## Tujuan

Menyediakan halaman globe 3D untuk melihat pola hipsometri global—elevasi daratan dan kedalaman laut—dengan fokus pada visualisasi, bukan analisis spasial berat.

## Sumber data

Halaman menggunakan **ETOPO 2022 Ice Surface** dari NOAA/NCEI melalui layanan raster relief global dalam WGS84.

ETOPO 2022 menggabungkan topografi daratan, batimetri, dan garis pantai dalam satu model global. Karena halaman hanya membutuhkan tampilan, browser memanggil mosaik tile relief siap-render dari layanan peta publik; halaman tidak membawa GeoTIFF global berukuran besar ke repositori.

## Alur kerja manusia

1. Pengguna membuka halaman **Hipsometri Global 3D**.
2. JavaScript meminta satu raster global ETOPO 2022 dari layanan NOAA/ArcGIS.
3. Tile ETOPO dimuat dan disusun menjadi mosaik equirectangular di canvas offscreen.
4. Canvas memproyeksikan mosaik tersebut ke permukaan globe secara ortografis.
5. Pengguna dapat memutar globe, melakukan zoom, menampilkan graticule, mengatur pembesaran tampilan, dan mengaktifkan rotasi otomatis.
6. Informasi sumber dan keterbatasan ditampilkan setelah viewer.

## Prinsip UI

- Globe menjadi elemen utama dan langsung terlihat pada viewport pertama.
- Desktop memakai viewer besar di kiri dan kontrol ringkas di kanan.
- Ponsel menampilkan viewer lebih dahulu, lalu kontrol dan penjelasan.
- Header, navigasi, logo, mode gelap, tombol, dan panel mengikuti pola GeoSAI yang sudah ada.
- Pembesaran relief diberi label sebagai skala visual; tidak boleh dibaca sebagai perubahan tinggi topografi yang baru dihitung.

## Batasan interpretasi

Halaman ini menggunakan raster relief berwarna siap-render. Warna merepresentasikan elevasi/kedalaman dan hillshade ETOPO, sedangkan bentuk globe digunakan untuk konteks tiga dimensi. Ini adalah alat eksplorasi visual, bukan pengganti analisis DEM, navigasi, survei, atau estimasi elevasi titik.

## Verifikasi yang perlu dilakukan

- Globe tidak kosong setelah raster selesai dimuat.
- Globe tetap utuh pada desktop dan ponsel tanpa overflow horizontal.
- Drag, panah, zoom, reset, tampak samping, graticule, dan rotasi bekerja.
- Mode terang/gelap tetap konsisten dengan halaman GeoSAI lain.
- Atribusi NOAA/NCEI dan tautan sumber tetap terlihat.

## Atribusi

NOAA National Centers for Environmental Information. **ETOPO 2022 15 Arc-Second Global Relief Model**. DOI: [10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74). Layanan visual: ETOPO hillshade WGS84 pada ArcGIS Online.
