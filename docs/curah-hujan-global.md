# Curah hujan global 3D

## Data
NASA GPM IMERG V07B Final Grand Average Climatology: Juni 2000–Mei 2023 (23 tahun), mm/tahun. Grid EPSG:4326 0,1°, 3600 × 1800, mencakup darat dan laut. Nilai adalah presipitasi (hujan dan ekuivalen air salju) rata-rata tahunan, bukan jumlah 23 tahun atau prediksi cuaca.

## Alur
1. Unduh [GeoTIFF klimatologi siap pakai](https://gpm.nasa.gov/data/imerg/precipitation-climatology) dan periksa SHA-256, orientasi, CRS, dimensi dan cakupan.
2. `scripts/build-rainfall.py` membulatkan nilai menjadi mm terdekat, menyimpan uint16 little endian (65535 = tanpa data), lalu kompres gzip. Tidak ada resampling, interpolasi atau penghitungan ulang klimatologi.
3. GitHub Actions membuat aset statis `public/assets/data/imerg-annual-v07b.bin.gz`; browser mengunduh dan mendekompresi raster. Tidak perlu server analisis atau akun NASA.
4. Globe Canvas memproyeksikan koordinat bola ortografis; warna tujuh kelas dan nilai sel asli dapat dibaca dengan klik/ketuk. Garis pantai Natural Earth berasal dari aset geoid yang sudah ada.

## Validasi dan keterbatasan
Periksa build, rentang, proporsi data valid, orientasi, sambungan antimeridian, kelas warna, nilai lokasi dan ukuran viewer. Data asli yang diuji lokal mempunyai 99,62% sel valid (0–10.537,5 mm/tahun). Nilai sel bukan pengukuran stasiun; estimasi di salju/es, pesisir, dan medan kompleks memiliki ketidakpastian. Resolusi 0,1° sekitar 11 km di ekuator; tidak cocok untuk penilaian lokasi mikro.

Sumber: [NASA IMERG](https://gpm.nasa.gov/data/imerg/precipitation-climatology), [dokumentasi GeoTIFF](https://gpm.nasa.gov/resources/documents/geotiff-files-version-7-final-imerg-climatology), [Natural Earth](https://www.naturalearthdata.com/).
