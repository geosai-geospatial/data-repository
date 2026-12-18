# Orbit Landsat 9

## 1. Konsep dan tujuan

Memvisualisasikan hubungan antara lintasan satelit, rotasi Bumi, jejak permukaan (ground track), dan bagian Bumi yang mengalami siang atau malam. Globe menggunakan ellipsoid WGS 84; lintang dan bujur ditampilkan sebagai koordinat geografis.

## 2. Data dan teknologi

| Komponen | Implementasi |
| --- | --- |
| Satelit | [Landsat 9 (USGS)](https://www.usgs.gov/landsat-missions/landsat-9), NORAD ID 49260 |
| Elemen orbit | [CelesTrak TLE](https://celestrak.org/NORAD/elements/gp.php?CATNR=49260&FORMAT=TLE) |
| Perhitungan | [satellite.js](https://github.com/shashwatak/satellite-js) v6.0.1 (SGP4), dimuat dari CDN |
| Basemap | [Natural Earth](https://www.naturalearthdata.com/) poligon daratan 1:110m, tertanam dalam halaman |
| Posisi Matahari | [Pendekatan NOAA](https://gml.noaa.gov/grad/solcalc/solareqns.PDF), waktu UTC |

TLE adalah dua baris parameter orbit beserta epoch (waktu referensi). SGP4 menghitung posisi taksiran pada waktu tertentu berdasarkan parameter tersebut.

## 3. Cara visualisasi dibuat

1. Ambil TLE, cek identitas satelit dan umur epoch. Simpan data valid di browser; coba pembaruan setiap dua jam.
2. Propagasi TLE dengan SGP4 pada waktu UTC. Ubah posisi dalam kerangka inersial (ECI/TEME) ke kerangka yang berotasi bersama Bumi (ECF) menggunakan waktu sideris Greenwich.
3. Hitung titik tepat di bawah satelit pada ellipsoid WGS 84, ketinggian, cincin orbit dan jejak satu putaran terakhir. Posisi Matahari menentukan batas siang/malam.
4. Proyeksikan globe dan semua objek ke Canvas 2D; tampilkan koordinat dan waktu, serta kontrol rotasi pandangan, jeda, grid dan jejak.

## 4. Dua mode operasi

| Mode | Cara kerja |
| --- | --- |
| Waktu nyata | SGP4 + TLE; waktu mengikuti jam perangkat. Rotasi Bumi sudah diperhitungkan dalam transformasi koordinat, sehingga kontrol rotasi tambahan dinonaktifkan. |
| Simulasi | Orbit melingkar ilustratif: ketinggian 705 km, inklinasi 98,2°, periode 99 menit. Kecepatan dapat dipercepat hingga 600× dan rotasi dapat dikontrol. |

## 5. Batasan dan verifikasi

Posisi waktu nyata merupakan prediksi orbit, bukan telemetri langsung. TLE dengan epoch lebih dari tujuh hari dari waktu perangkat ditolak; jika data baru tidak tersedia, cache atau salinan bawaan hanya digunakan selama masih valid. Tanpa data valid atau pustaka SGP4, posisi tidak ditampilkan. Ikon satelit diperbesar; jejak adalah titik bawah satelit, bukan lebar area citra. Perhitungan siang/malam berlaku di permukaan, bukan kondisi pencahayaan satelit.

Periksa posisi dengan TLE/epoch yang sama, kontinuitas jejak, batas siang/malam, serta mode simulasi saat jaringan gagal.

## 6. Lokasi kode

- [Halaman, data basemap dan logika orbit](../public/orbit-landsat.html)
