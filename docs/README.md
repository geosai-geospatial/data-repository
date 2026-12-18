# Dokumentasi visualisasi geospasial GeoSAI

**Tujuan:** membantu manusia memahami apa yang dibangun, sumber data, prinsip ilmiah, arsitektur, serta batasan kedua visualisasi 3D. Total waktu baca: sekitar 4–5 menit.

| Visualisasi | Pertanyaan utama |
| --- | --- |
| [Geoid vs Ellipsoid](geoid-ellipsoid.md) | Mengapa tinggi GPS berbeda dari tinggi terhadap permukaan laut? |
| [Orbit Landsat 9](orbit-landsat-9.md) | Bagaimana satelit bergerak mengelilingi Bumi yang berotasi? |

## Arsitektur bersama

```mermaid
flowchart TD
  A["Data geoid / elemen orbit"] --> B["JavaScript: koordinat, model, waktu"]
  B --> C["Geometri 3D dalam ruang"]
  C --> D["Proyeksi dan Canvas 2D"]
  D --> E["Visualisasi interaktif"]
```

Keduanya menggunakan HTML, CSS, dan JavaScript pada browser, tanpa server komputasi. Situs dihosting melalui GitHub Pages dari folder `public/`. Geoid memakai data lokal; orbit waktu nyata memakai data eksternal dan pustaka SGP4.

Gunakan [alur kerja GitHub](../skills/github-workflow/SKILL.md) serta [pedoman kualitas web](../skills/geosai-web-quality/SKILL.md) untuk pengembangan selanjutnya. Dokumentasi ini menggambarkan implementasi `main` per 18 Desember 2026.
