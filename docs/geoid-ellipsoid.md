# Geoid vs Ellipsoid

## 1. Konsep dan tujuan

Ellipsoid WGS 84 adalah permukaan matematis yang halus dan sedikit pepat di kutub. Geoid adalah permukaan potensial gravitasi konstan yang mendekati muka laut rata-rata. Keduanya tidak berimpit karena distribusi massa Bumi tidak seragam.

Hubungan tinggi:

- **h**: tinggi ellipsoid (misalnya GNSS).
- **N**: undulasi geoid terhadap ellipsoid; positif jika geoid di atas ellipsoid.
- **H**: tinggi ortometrik terhadap geoid.

Rumus: **H ≈ h − N**. Jika h = 100 m dan N = +30 m, H ≈ 70 m. Jika N = −30 m, H ≈ 130 m.

## 2. Data dan pengolahan

| Komponen | Implementasi |
| --- | --- |
| Referensi | WGS 84; jari-jari ekuator 6.378.137 m, kutub 6.356.752,314 m |
| Undulasi | [NGA EGM96 melalui PROJ](https://github.com/OSGeo/PROJ-data/blob/master/us_nga/us_nga_README.txt), grid asli 15 menit busur |
| Grid web | Sampel setiap 2° (91 × 180 = 16.380 titik), kisaran −105,70 sampai +82,39 m |
| Garis pantai | [Natural Earth 1:110m](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-coastline/), 134 garis |

Skrip pembangun membaca GTX, mengambil sampel grid, menyimpan undulasi dalam sentimeter, mengemas garis pantai, dan menghasilkan data JavaScript lokal beserta checksum sumber.

## 3. Cara visualisasi dibuat

1. Bentuk mesh ellipsoid dari lintang dan bujur.
2. Interpolasi bilinear nilai N, kemudian geser titik ellipsoid sepanjang normal permukaan sebesar **N × faktor pembesaran**.
3. Warnai permukaan berdasarkan N asli (biru rendah, merah tinggi); hitung bayangan berdasarkan orientasi permukaan. Proyeksikan garis pantai pada bentuk yang sama.
4. Rotasikan koordinat 3D, proyeksikan ke Canvas 2D, tampilkan grid ellipsoid dan kontrol interaktif.

Faktor 0× menyatukan geometri kedua permukaan; 1× menunjukkan skala fisik; nilai besar memperjelas undulasi tanpa mengubah warna atau jari-jari ellipsoid.

## 4. Batasan dan verifikasi

Ini bukan permukaan topografi atau model survei presisi. Grid 2° dan mesh adaptif menyederhanakan variasi halus; pembesaran visual membuat bentuk tampak lebih ekstrem. Uji data memeriksa ukuran grid, nilai kontrol, sambungan bujur, dan garis pantai. Uji render perlu memastikan layer, zoom, rotasi dan slider bekerja.

## 5. Lokasi kode

- [Halaman](../public/geoid-ellipsoid.html)
- [Renderer](../public/assets/js/geoid.js)
- [Data lokal](../public/assets/js/geoiddata.js)
- [Pembangun data](../scripts/build-geoid-data.js)
- [Pengujian data](../test/geoid-data.test.js)

Referensi visual: [IAG Geodesy Glossary](https://geodesy.science/glossary/geoid/) dan [Geoid Globe](https://github.com/FMazzoni/geoid-globe).
