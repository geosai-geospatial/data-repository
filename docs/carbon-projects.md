# Proyek Karbon 3D

[Zenodo v1](https://doi.org/10.5281/zenodo.11459391) menyediakan enam GeoPackage. Skrip memeriksa checksum MD5 dari Zenodo, menggunakan geometri aktif setiap record dan mengambil atribut ringkas untuk popup. Geometri poligon digeneralisasi ke vector tile hingga zoom 11. Titik sumber ditampilkan sebagai lokasi perkiraan. Jika poligon rusak, skrip mempertahankan bagian poligon yang berhasil diperbaiki. Jika batas tidak bisa dipulihkan, skrip menampilkan titik tengah kotak pembatasnya sebagai lokasi perkiraan dan mencatat ID proyek dalam log.

Gunakan Python 3 dengan GDAL 3.8+ yang menyertakan driver PMTiles.

```bash
/usr/bin/python3 scripts/build-carbon-tiles.py --zenodo \
  --output public/assets/data/carbon-projects-zenodo-v1.pmtiles
```

Untuk memakai unduhan yang sudah tersedia, ganti `--zenodo` dengan daftar file GeoPackage atau GeoParquet. GeoParquet memerlukan driver Parquet pada instalasi GDAL.

GitHub Actions membangun arsip untuk GitHub Pages. Halaman membaca rentang byte PMTiles atau menggunakan salinan penuh jika host statis mengabaikan permintaan rentang. Tombol **Simpan di browser** menyimpan arsip ke Cache Storage untuk kunjungan berikutnya. Berkas peta dasar adalah [Natural Earth Land 1:110m](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/), versi 5.1.2, dengan penyederhanaan 0,09° dan pembulatan koordinat tiga desimal.
