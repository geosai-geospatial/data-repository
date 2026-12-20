# Ekoregion Dunia 3D

## Data

**RESOLVE Ecoregions 2017** — 846 ekoregion terestrial, 14 bioma, dan 8 realm biogeografi; arsip layanan juga memuat satu fitur *Rock and Ice* (ID 0). Ekoregion menggambarkan pembagian biogeografis, bukan tutupan lahan aktual, batas administratif, atau kondisi habitat saat ini.

- Sumber dan data: [RESOLVE](https://ecoregions.world/).
- Publikasi: Dinerstein dkk. (2017), [An Ecoregion-Based Approach to Protecting Half the Terrestrial Realm](https://doi.org/10.1093/biosci/bix014).
- Lisensi: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Distribusi data v2017: [ArcGIS Living Atlas, Biomes and Ecoregions 2017](https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/Resolve_Ecoregions/FeatureServer/0).

## Alur teknis

1. GitHub Actions mengambil poligon WGS 84 dari layanan RESOLVE 2017, dengan generalisasi 0,04° dan tujuh atribut untuk tampilan dan identifikasi. Skrip memeriksa 847 ID unik dan jenis geometri.
2. GDAL memperbaiki geometri poligon yang tidak valid dan membuat ubin vektor MBTiles untuk zoom 0–7. PMTiles CLI resmi mengemas dan memvalidasi arsip PMTiles agar kompatibel dengan GDAL 3.8 di GitHub Actions; cache build menghindari pengunduhan dan konversi kembali.
3. GitHub Pages menyajikan arsip statis. MapLibre GL JS 5.6.2 membaca ubin menggunakan PMTiles 4.3.0 di browser, dengan fallback unduhan arsip penuh jika server tidak mendukung permintaan byte range. Tidak diperlukan server GIS khusus atau autentikasi.
4. Warna asli `COLOR` (ekoregion) atau `COLOR_BIO` (bioma) digunakan. Klik poligon untuk melihat nama, ID, bioma, dan realm.

Jalankan ulang dengan GDAL (driver MVT dan binding Python) dan [PMTiles CLI](https://docs.protomaps.com/pmtiles/cli) v1.31.2 pada PATH:

```sh
/usr/bin/python3 scripts/build-ecoregions-tiles.py \
  --output public/assets/data/resolve-ecoregions-2017.pmtiles
```

Batas digeneralisasi untuk tampilan global; detail pulau kecil dan batas pada zoom rendah dapat hilang atau bergeser. Ubin memakai proyeksi Web Mercator pada globe, sehingga area dekat kutub memiliki keterbatasan visual. Gunakan data asli untuk analisis dan penghitungan luas.
