# Tinggi kanopi global — Meta/WRI CHM v1

GeoSAI menampilkan **sampel kasar** tinggi kanopi, bukan produk 1 m penuh dan bukan agregasi seluruh piksel. Pilihan ini menghindari akun GEE, server GeoSAI, dan unduhan sumber ~60 TB.

## Data dan proses

- Dataset asli: Meta & WRI, High Resolution Canopy Height Maps v1 (2024). Citra Maxar dari 2009–2020; sekitar 80% dari 2018–2020. Resolusi sekitar 1 m. CC BY 4.0.
- Sumber: [AWS Open Data, v1](https://registry.opendata.aws/dataforgood-fb-forests/), prefix `forests/v1/alsgedi_global_v6_float/`. Dataset terkait di [GEE Community Catalog](https://gee-community-catalog.org/projects/meta_trees/): `projects/sat-io/open-datasets/facebook/meta-canopy-height`.
- Script membaca indeks tile z9 dan mengelompokkan ke sel induk z7 (2,8125° bujur; ~313 km di ekuator). Pada setiap sel induk, satu tile sumber terdekat pusat dipilih deterministik. Untuk tile 65.536 × 65.536, baca hanya tiga scanline (25%, 50%, 75%) dengan HTTP Range; ambil 128 piksel berjarak tetap pada tiap baris. Rata-rata 384 nilai mentah dikodekan dalam 0,1 m. Jangan mengklaim angka ini sebagai rerata seluruh sel.
- Tile footprint z9 yang tercantum dalam indeks ditampilkan dengan nilai sampel induknya; tile yang tidak tercantum, termasuk laut terbuka dan luar batas Mercator, tetap tanpa data. Nilai nol dipertahankan dari sumber. Mask awan eksternal tidak diterapkan, dan sampel mungkin mencakup perairan dalam tile pesisir.
- GitHub Actions membangun file little-endian UInt16, 512 × 512 sel Mercator: `public/assets/data/meta-canopy-v1-sampled.bin.gz` (NoData = 65535; meter = nilai / 10). Browser memuat file statis dan merender proyeksi bola ortografis. Zoom tidak menambah resolusi.
- Untuk membangun ulang: `python3 scripts/build-canopy.py --output public/assets/data/meta-canopy-v1-sampled.bin.gz`. Uji sampel asli: `python3 scripts/build-canopy.py --probe 023013213`. Uji parser: `python3 test/canopy-sampling.py`. Tidak ada token atau login.

## Cara membaca dan batasan

Sel berwarna menunjukkan kisaran tinggi rata-rata sampel lokal yang dipilih, bukan estimasi tinggi setiap pohon pada sel. Variasi dalam sel, tutupan awan, bias model dan perbedaan tahun citra tidak tertangkap sepenuhnya. Untuk analisis proyek karbon gunakan data asli dan validasi lapangan. Jangan gunakan globe ini untuk klaim biomassa, ARR atau MRV.

## Atribusi

- Meta and World Resources Institute (WRI), 2024. High Resolution Canopy Height Maps (CHM). Source imagery for CHM © 2016 Maxar. AWS Open Data, accessed 21 Dec 2026. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); GeoSAI sampled and classified the source.
- Tolan, J. et al. (2024). *Very high resolution canopy height maps from RGB imagery using self-supervised vision transformer and convolutional decoder trained on aerial lidar*. Remote Sensing of Environment 300, 113888. [DOI](https://doi.org/10.1016/j.rse.2023.113888).
- Roy, S., Majumdar, S., & Swetnam, T. L. (2026). A community data commons for equitable Earth science. Earth's Future 14, e2026EF009796. [DOI](https://doi.org/10.1029/2026EF009796). Catalog consulted for dataset identification.
- [Peta sumber](https://meta-forest-monitoring-okw37.projects.earthengine.app/view/canopyheight); garis pantai Natural Earth.
