# Potensi Restorasi Pohon Global
**Tujuan:** visualisasi edukasi nonkomersial potensi tambahan tutupan pohon, bukan peta kelayakan proyek.

## Data dan metode
- Bastin et al. (2019), *The global tree restoration potential*, Science. [Publikasi](https://doi.org/10.1126/science.aax0848).
- [Data asli ETH Zurich](https://doi.org/10.3929/ethz-b-000350258), `Restoration_potential.tif`, grid file asli 0,01° (~1,1 km di ekuator; publikasi menjelaskan resolusi sekitar 1 km), [In Copyright – Non-Commercial Use Permitted](https://rightsstatements.org/page/InC-NC/1.0/).
- Dataset merupakan estimasi potensi tambahan tutupan pohon setelah memperhitungkan tutupan pohon, urban dan pertanian pada data sumber penelitian.
- Build GitHub Actions mengunduh raster resmi (sekitar 2,47 GB), memverifikasi SHA-256 `507ed19fcf8d14afe7b128e1b701fd7cad704829a5c075bdf5d349fcd27d28a3`, memproyeksikan ke grid global EPSG:4326 0,05° (7200 × 3600) dengan rata-rata piksel valid setelah menetapkan `srcNodata=NaN` secara eksplisit (file resmi tidak menandai NoData pada metadata); mengemas nilai 0–100% menjadi byte pada interval 0,5 poin persentase, 255 untuk no-data, lalu gzip. Tidak ada interpolasi tambahan saat zoom.
- Browser memuat grid sekali, memproyeksikan bola ke viewport, menampilkan legenda dan nilai sel; garis pantai Natural Earth dan kisi opsional. Tanpa server aplikasi.

## Reproduksi
```bash
sudo apt-get install python3-gdal gdal-bin
/usr/bin/python3 scripts/build-restoration.py --output public/assets/data/bastin-restoration-2019.bin.gz
/usr/bin/python3 test/restoration-raster.py
node --test test/restoration.test.js
```
Gunakan `--tif /path/Restoration_potential.tif` untuk file resmi lokal. Nilai pada grid tampilan adalah rata-rata model historis, bukan nilai asli per piksel. Tidak menunjukkan hak lahan, ekosistem prioritas, kelayakan ARR, ataupun potensi kredit karbon. Sel tanpa data berbeda dari 0% (yang dapat mencakup nilai kecil setelah pembulatan).
