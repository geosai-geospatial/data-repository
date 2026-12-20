# Musim Dunia 3D

## Data
Köppen–Geiger 1991–2020, Beck dkk. (2023), melalui COG Stanford Natural Capital Alliance (grid asli 30 detik busur, EPSG:4326). Kelas iklim berbasis klimatologi temperatur dan presipitasi.

## Pengelompokan visual
| Pola musim (indikatif) | Aturan |
|---|---|
| 2 musim | Am, Aw (monsun/sabana tropis; basah–kering) |
| 4 musim | C/D dengan subtipe panas a/b, di luar ±23,44° |
| Tropis basah | Af |
| Iklim kering | B |
| C/D tropis | C/D dalam ±23,44°; pola dataran tinggi/lokal |
| Subpolar / dingin | C/D dengan subtipe c/d di luar ±23,44° |
| Kutub | ET, EF |
| Laut / tanpa data | 0 |

Köppen–Geiger tidak secara langsung menghitung jumlah musim. Kelompok ini adalah proxy edukatif GeoSAI, bukan penetapan awal/akhir musim, kekuatan musim, atau pembagian resmi negara. Kelas C/D di luar tropis tidak menjamin empat musim yang terpisah jelas; musim termal di belahan selatan berlawanan dengan utara. Af tidak memiliki musim kering yang jelas; iklim kering dapat tetap memiliki musim termal.

## Alur
1. Unduh GeoTIFF yang sudah diklasifikasikan; validasi SHA-256, CRS, grid, dan kode kelas.
2. Ambil grid 0,1° dengan nearest-neighbour tanpa interpolasi kelas. Simpan 3600 × 1800 byte kelas asli, gzip. Pulau kecil dapat hilang pada resolusi global.
3. GitHub Actions membangun aset statis; JavaScript memproyeksikannya ke bola ortografis dan menerapkan kelompok musim; klik untuk melihat kode asli. Tidak membutuhkan server analisis.
4. Validasi sampel Java (Am), London (Cfb), Sahara (BWh), Antarktika (EF), Pasifik (0), dan render browser.

Sumber: [Beck dkk. (2023)](https://doi.org/10.1038/s41597-023-02549-6), [GloH2O](https://www.gloh2o.org/koppen/), [Stanford NatCap](https://data.naturalcapitalalliance.stanford.edu/dataset/sts-b04939b0df93eb3f4305a065933c66122a0edc6fa425b157b99aa7b4b4446d20). CC BY 4.0; adaptasi legenda oleh GeoSAI, garis pantai Natural Earth.
