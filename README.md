# GeoSAI — geospatial services and data

Website for GeoSAI's geospatial services (due diligence, remote sensing, carbon projects, spatial analysis, mapping, data processing) and its catalog of Indonesian geospatial datasets, hosted free on GitHub Pages, with a small admin CMS at an unlisted URL (`/m-e338eb7f7ea322a5f51f91f6.html`).

## Pages

- `index.html`: home. Company intro, a services overview linking to `services.html`, then the dataset catalog (`#katalog`).
- `services.html`: the services, how an engagement runs, and a services FAQ. The content is plain HTML; edit it directly. Every button with a `data-service="…"` attribute opens a pre-filled consultation email naming that service (an empty value is a general consultation); without JavaScript it falls back to `contact.html`.
- `dataset.html?id=…`: dataset detail.
- `contact.html`: email templates (consultation, data questions, samples, orders, invoices) and the FAQ.
- `ruang-gis.html`: main browser GIS workspace (*Ruang GIS* in the site navigation).
- `buat-peta.html`: free public map maker (*Buat Peta* in the menu). See below.
- `konversi-data.html`: free public data converter (*Konversi* in the menu). See below.
- `lihat-geotiff.html`: free public GeoTIFF viewer (*GeoTIFF* in the menu). See below.
- `ekstrak-pdf.html`: free public PDF map extractor (*PDF Peta* in the menu). See below.
- `analisis-spasial.html`: free public spatial statistics and operations (*Analisis* in the menu). See below.

Live site: https://geosai-geospatial.github.io/data-repository/

## How the data catalog works

There is no server. The catalog is one file in this repository, `public/data/datasets.json`:

```
Admin page ──(your GitHub token)──► GitHub API: commit datasets.json
                                          │ push
                                          ▼
                     GitHub Actions: validate datasets.json → deploy public/ to Pages
                                          │ ~1 minute
                                          ▼
Public pages ──────────────────────► read data/datasets.json
```

- **Sign in.** Paste a GitHub fine-grained access token. The admin accepts it only if GitHub says it can write to this repository, so whoever can edit the repo can edit the catalog. The token is kept in the browser tab (or on the device, if you tick *Remember*) and is only ever sent to `api.github.com`.
- **Every save is a commit** (`CMS: add …`, `CMS: update …`, `CMS: delete …`), so you have a full history and can undo anything with git.
- **Safety net.** The form validates input, and the deploy workflow checks `datasets.json` again (`scripts/validate-datasets.js`). If the file is broken, for example by a hand edit, the deploy stops and the live site keeps the last good version.
- **Hiding datasets.** Click *Hide* next to a dataset in the admin list (or untick *Visible on the website* in the form) to take it off the public site: it disappears from the catalog, search, related datasets, and its detail page shows "not found". Click *Show* to bring it back. Each toggle is one commit (`CMS: hide …` / `CMS: show …`) and leaves the *Updated* date alone. Hidden datasets are still in `datasets.json`, which is public in a public repository, so don't put secrets in them.
- **Coverage image.** Upload a PNG (or JPEG/WebP, max 5 MB) in the form; it is committed to `public/data/images/<id>.png` and shown under *Cakupan wilayah* on the detail page. Replacing or removing it, or deleting the dataset, also removes the old file.
- **Coverage map from data.** Instead of uploading an image, pick a GeoJSON, a zipped shapefile, or the `.shp`/`.dbf`/`.prj` files under *Make the coverage map from data* and click *Make map*. The file is read and drawn in the browser (`assets/js/staticmap.js`); only the finished 1600×1000 PNG is saved, as the coverage image. The map follows standard cartographic practice: title and subtitle, an equal-area projection centred on the data, a muted Natural Earth basemap with the focus country lighter and neighbours labelled, graticule labelled in the margin (BT/LS), a legend with feature counts (one colour, or a colour-blind-safe palette by a chosen field, with small classes grouped as *Lainnya*), a scale bar and north arrow, a locator inset for small areas, and source/projection credits. Coordinates in UTM or Web Mercator (from the `.prj` or a GeoJSON `crs`) are converted to WGS 84; other projections must be exported as EPSG:4326 first. *Fill form from file* copies the bounding box, geometry, feature count and attribute names/types into the form.
- **Google Drive link (admin only).** Each dataset can have a link to its Drive folder, shown as a *Drive ↗* shortcut in the admin list. It is stored in `cms/drive-links.json`, outside `public/`, so it is not on the website. The repository is public, though, so the file is readable on GitHub: keep every Drive folder's sharing set to **Restricted** and share it with each buyer by email.
- **Free datasets.** Tick *Free* and paste a public download link (usually the Drive folder, shared as *Anyone with the link – Viewer*). The catalog then shows a *Gratis* badge and filter, the price reads *Gratis*, and the detail page replaces the email/order panel with an *Unduh gratis* button that opens the link, so visitors download without contacting you. The link is stored in `datasets.json`, so it is public.
- **IDs.** The dataset ID is the URL slug (`dataset.html?id=…`) and is fixed after creation so links shared with buyers keep working.

## Browser GIS workspace

Open or drop multiple files, turn layers on and off, zoom to a layer and click a vector feature to see its attributes. Switch among OpenStreetMap, Esri imagery, Natural Earth boundaries for Indonesia and neighbouring countries, and a blank canvas. The included Indonesian cities dataset works as a first exercise.

The workspace uses the existing vector reader and spatial analysis worker for GeoJSON, shapefiles, KML/KMZ, GPX and CSV with coordinates. It accepts vector files up to 25 MB per import group and displays a resampled GeoTIFF preview. Buffer and feature measurement create new layers that can be downloaded as GeoJSON. The workspace opens the six existing GIS tools in the same document and keeps their state and the main map intact when switching. Existing vector layers can be used directly in print maps, conversion, 3D terrain and advanced analysis. GeoTIFF layers can be opened in the band viewer. Advanced analysis and PDF extraction can add their results to the main map. Imported data stays in browser memory for the session.

## Public map maker

`buat-peta.html` lets any visitor make a map without signing up: pick a GeoJSON (or a zipped shapefile), choose a field to colour by, adjust the title, legend title, subtitle and source, and download a 1600×1000 PNG. It is a way to bring people to the site and show what GeoSAI does; the page ends with a consultation/catalog call to action, and every map carries *Dibuat dengan GeoSAI · <site address>* in its credits.

- **Nothing is uploaded.** The file is read and drawn in the visitor's browser by the same renderer as the admin's coverage maps (`assets/js/staticmap.js`, driven by `assets/js/mapmaker.js`). Files over 50 MB are refused.
- **Colouring.** Text fields (and number fields with 7 or fewer distinct values) are categories, as in the admin. Number fields with more values are split into up to 5 quantile classes, light to dark (ColorBrewer YlGnBu), labelled with each class's real minimum and maximum; features without a number are grey (*Tanpa nilai*). Fields with a different text value on every feature (IDs, names) are not offered.
- **Sample data.** *Coba dengan data contoh* loads `data/contoh-kota.geojson`: 37 large Indonesian cities with island and approximate population (thousands, SP2020, rounded). It is a demo, not a dataset for sale.
- **Usage counts.** Loading the sample and downloading a PNG are sent to GoatCounter as events (`buat-peta/contoh`, `buat-peta/unduh`), so the Visitors panel's top pages show how often the tool is actually used.

## Public data converter

`konversi-data.html` lets any visitor convert spatial data without signing up. It reads a shapefile (zipped, or the `.shp`/`.dbf`/`.prj` files picked together), GeoJSON, KML/KMZ, GPX or CSV (longitude/latitude columns, also named *bujur/lintang*, *lon/lat* or *x/y*, or a WKT column), and writes GeoJSON, a zipped shapefile (`.shp`, `.shx`, `.dbf`, `.prj`, `.cpg`), KML or CSV. Output is always WGS 84; UTM and Web Mercator input is converted.

- **GeoSAI does not store the data.** The file is read and written in the visitor's browser by `assets/js/geoconvert.js`, running in a worker (`assets/js/geoconvertworker.js`) so the page stays responsive; `assets/js/converter.js` is the page. Nothing is uploaded: the page's Content-Security-Policy only allows connections to the site itself (the sample file) and GoatCounter, so a file cannot be sent anywhere even by mistake. The page states this at the top and in full under *Pernyataan privasi data*; keep that statement true if you change the page (no upload endpoints, no logging of file names or contents).
- **Size limit, from the browser's memory.** Everything is held in the tab's memory. Converting a text format takes about 6–8× the file size at peak (measured: a 100 MB GeoJSON uses ~0.7 GB), desktop browsers give a tab about 4 GB and phones about 1–1.5 GB, and one JavaScript string tops out at ~512 million characters. So the limit is 250 MB on a computer, 150 MB with 4 GB RAM, 75 MB with 2 GB or less, 100 MB on phones/tablets with 6 GB+ RAM and 50 MB on other phones (`sizeLimit()` in `geoconvert.js`, using `navigator.deviceMemory` where the browser reports it). A `.zip`/`.kmz` may unzip to 2× the limit. Output is built in ~1 MB chunks and handed to a Blob, so it never needs one giant string.
- **Format rules it handles:** shapefile field names are cut to 10 characters (renames are listed after converting), text to 254 bytes, and mixed geometry becomes one shapefile per type in the zip; features without geometry are left out of shapefiles; CSV codes with a leading zero (`007`) and long digit strings (NIK) stay text; CSV has a byte-order mark so Excel reads UTF-8.
- **Usage counts.** Each conversion is sent to GoatCounter as an event naming only the formats (`konversi-data/shp-ke-geojson`), never the file name or contents; loading the sample is `konversi-data/contoh`.

## Public GeoTIFF viewer

`lihat-geotiff.html` lets any visitor open a GeoTIFF (satellite image, drone orthomosaic, DEM, classification) on a map and colour it from its bands, without signing up:

- **Colouring.** *Komposit RGB* puts any three bands on red, green and blue; *Satu band* colours one band with a ramp (grey, viridis, magma, red–yellow–green, spectral, elevation, blues); *Indeks* computes a normalised difference (A − B) / (A + B), e.g. NDVI or NDWI. The value range is automatic (2–98 % of values), data min–max, 0–255 for 8-bit images (the default there, so photos keep their colours), −1 to 1 for indices, or typed by hand. When band descriptions name the bands (*red*, *NIR*, *B4*, *Merah*…), one-click presets appear (true colour, false colour, NDVI, NDWI). Files with a colour table open in their own palette. Clicking the map shows every band's value at that point.
- **GeoSAI does not store the data.** The file is read and drawn in the visitor's browser by `assets/js/geotiff.js`; `assets/js/viewer.js` is the page. The page has the same Content-Security-Policy as the converter (connections only to the site and GoatCounter). The basemap (OpenStreetMap or Esri imagery, both image tiles) does reveal the area on screen to that tile server, and the privacy statement says so; *Tanpa peta dasar* turns it off.
- **Large files.** The file is never loaded whole: `geotiff.js` reads only the tiles/strips it needs (`Blob.slice`), uses overviews when present (COG), and samples a display grid of at most 2048 px a side and 32 million values (all bands together). That overview of the whole file is coarse for a big raster, and sparse data (e.g. concessions over all of Indonesia) can look empty in it, so after each zoom or pan the part in view is read again at screen resolution, up to the file's own pixels (*Memuat detail…*), and drawn over it. Tested with a 508,420 × 184,166 × 3 file: tiled, ~11 s to open without overviews and under 1 s per detail view; one-row strips, ~5 s to open and 4–9 s per detail view. Files with overviews open fastest.
- **What it reads:** TIFF and BigTIFF, either byte order, strips or tiles, chunky or planar; 8–64-bit integer and float samples; no compression, LZW, Deflate, PackBits (with horizontal or floating-point predictor), JPEG and WebP (decoded by the browser); GDAL nodata, alpha band, band descriptions and colour table. Coordinates: geographic (treated as WGS 84), Web Mercator, WGS 84 and DGN95 UTM, DGN95 Indonesia TM-3, and user-defined Transverse Mercator; the raster is reprojected to Web Mercator in the browser (nearest neighbour). Anything else (ZSTD/LERC, Lambert, Albers…) gets a message explaining how to re-save the file.
- **Map library.** Leaflet 1.9.4 is vendored in `assets/vendor/leaflet/` (BSD-2-Clause, licence alongside), so the page loads no third-party scripts besides GoatCounter.
- **Sample data.** *Coba dengan citra Sentinel-2 contoh* loads `data/contoh-sentinel2-jakarta.tif`: a 512×512 crop (10 m, bands B2, B3, B4, B8, UTM 48S) of the North Jakarta coast (Muara Angke mangroves, PIK) from Sentinel-2A, 27 July 2024 (Copernicus Sentinel data 2024, via the Element 84 Earth Search archive).
- **Usage counts.** Opening the sample and opening a file are GoatCounter events (`lihat-geotiff/contoh`, `lihat-geotiff/buka`), never the file name or contents.

## Public PDF map extractor

`ekstrak-pdf.html` turns a map that only exists as a PDF (a BNPB risk map, an RTRW annex, a permit map) back into GIS data, without signing up. A PDF page stores the map in page coordinates (points on paper); a printed map is drawn in one projection, so page → map coordinates is an affine transform, and everything else follows from that.

1. **Georeference.** A GeoPDF (ISO 32000 `/VP` + `/Measure`, or the older OGC `/LGIDict`) is read automatically. For any other PDF the visitor picks the map's coordinate system (detected from notes such as *UTM Zona 50 S*), clicks a few labelled grid crosses and types their coordinates. Two points give scale and rotation; three or more a least-squares affine fit with the error (RMSE) shown per point, in metres and in millimetres on paper. Grid crosses and grid-line crossings drawn as vectors are found automatically (also when drawn as a bar and two half arms, as CorelDRAW does): clicks snap to them, and *Lengkapi dari grid* adds every cross whose position, from the current fit, falls on a multiple of the grid spacing, so two typed points become a fit over the whole grid. The map frame (dashed box) is found from the grid, the largest picture or the largest rectangle, and can be redrawn.
2. **Extract**, all cut to the map frame:
   - *Vector layers*: paths are read from pdf.js's operator list with their transforms, and grouped by how they are drawn (fill colour, stroke colour, width, dash), so each group is a layer (rivers, boundaries…) the visitor can name. Hovering a layer highlights it. Hidden PDF layers (optional content, e.g. CorelDRAW guidelines) are left out. Text becomes labelled points.
   - *Legend colours → polygons*: for areas painted into the map picture (risk classes, land cover). The visitor makes a class per legend entry and picks its colours by clicking (or two clicks along a gradient bar). The map area is rendered, each pixel matched to the nearest picked colour within a CIE Lab tolerance (a 2¹⁸-entry lookup table), lines thinner than a set width on paper (roads in a similar colour) and specks smaller than a set area are removed, and the class edges are traced into polygons with holes (Douglas–Peucker simplified). *Sorot hasil di peta* shows what will be kept, with the same clean-up.
   - *GeoTIFF*: the map area rendered at a chosen resolution (default: the resolution of the picture in the PDF) and written in the map's own coordinate system with the fit as its transform, so nothing is resampled. A class raster (palette, 0 = no data) comes with the colour classes.
3. **Check and download.** *Periksa di peta dunia* overlays the georeferenced map (and the results) on OpenStreetMap or Esri imagery with a transparency slider. Vectors are written as GeoJSON, zipped shapefile or KML in WGS 84 by `geoconvert.js`.

- **GeoSAI does not store the PDF.** pdf.js 4.10.38 (legacy build, Apache-2.0, vendored in `assets/vendor/pdfjs/`) reads and renders it in the browser; `assets/js/pdfgeo.js` does the geography (shared with the tests), `assets/js/pdfextract.js` is the page, and rendering bands are classified and written to GeoTIFF in a worker (`assets/js/pdfgeoworker.js`). The page has the same Content-Security-Policy and privacy statement as the converter; the basemap in the check tab reveals the area on screen to the tile server, as in the GeoTIFF viewer.
- **Limits.** PDFs up to 150 MB. The rendered map area is capped at 60 million pixels (less on phones and low-memory devices); resolutions above that are disabled in the list. Supported coordinate systems: WGS 84 longitude/latitude, Web Mercator, UTM (WGS 84 or DGN95) and DGN95 TM-3 (by EPSG code). Other projections, password-protected PDFs and warped scans are not supported (the page says so).
- **Sample.** *Coba dengan peta contoh* loads `data/contoh-peta.pdf`, built by `node scripts/build-sample-pdf.js`: an A4 map of Bali and Lombok in UTM 50 S with a picture of fictional coastal "hazard" zones (by distance to the coast, labelled as fictional), vector coastlines from `data/basemap.json` (Natural Earth, public domain), grid crosses every 20 km with labelled coordinates, towns, labels and a legend. It is not a GeoPDF, so it exercises the manual georeferencing.
- **Usage counts.** Opening a file, opening the sample and extracting are GoatCounter events (`ekstrak-pdf/buka`, `ekstrak-pdf/contoh`, `ekstrak-pdf/ekstrak`), never the file name or contents.

## Public spatial analysis

`analisis-spasial.html` runs basic spatial statistics and operations on a visitor's own data, without signing up. It reads the same formats as the converter (shapefile, GeoJSON, KML/KMZ, GPX, CSV; UTM and Web Mercator converted to WGS 84), shows the data and the result on a Leaflet map, explains the result in Indonesian, and lets the visitor download the result layer (shapefile, GeoJSON, KML, CSV) and the tables (CSV).

| Analysis | What it computes |
|---|---|
| Statistik atribut | Numbers: count, total, mean, median, standard deviation, quartiles, coefficient of variation, histogram (Sturges' bins), optionally per group. Text: frequency of each value, with its area or length. |
| Luas, keliling & panjang | Adds `luas_ha` and `kelilingkm` (polygons), `panjang_km` (lines) or `bujur`/`lintang` (points). |
| Pola sebaran | Mean centre (optionally weighted), standard distance, and the Clark–Evans nearest-neighbour index R with its z-score, over the points' convex hull. Lines and polygons are represented by their centroids. |
| Moran's I | Global spatial autocorrelation, row-standardised weights, z-score from the variance under randomisation, and a pseudo p-value from 999 seeded permutations. |
| Hot spot (Gi*) | Getis-Ord Gi* per feature (binary weights including the feature itself): `gi_z`, `gi_p`, `gi_bin` (±1/2/3 for 90/95/99 % confidence) and `gi_kelas`; no multiple-testing correction (the page says so). |
| Buffer | Distance in real metres (negative shrinks polygons), optionally dissolved into one polygon. |
| Centroid, convex hull, bounding box | Per feature or for everything; centroids can be forced inside their polygon. |
| Dissolve | Union by a field's value (or all), with feature count, area and the total of a chosen number field. |
| Hitung titik dalam poligon | Points per polygon (`n_titik`), per km² (`per_km2`), and the total/mean of a point field. Either layer may hold the polygons. |
| Clip, erase, intersect | Keep or remove what lies inside a second, polygon layer; intersect also joins both layers' attributes. Area or length is recomputed for the pieces. |

- **Spatial weights** (Moran, Gi*): *bersinggungan* (queen contiguity: polygons or lines sharing a vertex), *k tetangga terdekat* (default 8), or *dalam jarak* (a fixed distance). Features without a contiguous neighbour (islands) get their nearest one, and the report counts them.
- **Accuracy.** Areas are computed on the WGS 84 ellipsoid (Lambert cylindrical equal-area with the authalic latitude, exact for edges as drawn in that projection), distances and lengths with Vincenty's formula. Buffers are built in an azimuthal equidistant projection on the ellipsoid's Gaussian radius at the feature (±0.3 % of the distance). Neighbour searches use a 3-D grid on the sphere. Moran's I (value, variance, z, p), Gi* z-scores and the k-nearest neighbours were checked against PySAL (esda 2.10, libpysal 4.15) and match to 1e-9 or better; `test/geostats.test.js` keeps those reference values.
- **Polygon operations** (union, intersection, difference) use polygon-clipping 0.15.7 (MIT), vendored in `assets/vendor/polygon-clipping/`. Coordinates are snapped to a 1 mm grid, and retried on coarser ones, where the library trips on near-coincident vertices.
- **GeoSAI does not store the data.** `assets/js/geostats.js` does the analysis (shared with the tests), `assets/js/analysisworker.js` runs it in a worker with `geoconvert.js` for reading and writing, and `assets/js/analysis.js` is the page. The page has the same Content-Security-Policy and privacy statement as the converter; the basemap reveals the area on screen to the tile server, as in the GeoTIFF viewer, and *Tanpa peta dasar* in the layer switcher turns it off.
- **Limits.** The converter's size limit (`sizeLimit()`). The map draws up to 50,000 features and 2 million vertices per layer; bigger layers are still analysed and downloadable. Buffers, clips and dissolves of very detailed polygons can take seconds to minutes (the seven island regions of the sample, ~60,000 vertices, buffer in ~6 s).
- **Sample data.** *Coba dengan data contoh* loads the 37 cities (`data/contoh-kota.geojson`) as the data and `data/contoh-pulau.geojson` as the second layer: Indonesia's land from `data/basemap.json` grouped into the seven island regions the cities use, built by `node scripts/build-sample-islands.js` (a demo at basemap precision; two coastal cities fall just off the simplified coast).
- **Usage counts.** Opening a file, opening the sample, running an analysis and downloading are GoatCounter events (`analisis-spasial/buka`, `analisis-spasial/contoh`, `analisis-spasial/<analysis>`, `analisis-spasial/unduh`), never the file name or contents.

## Visitor stats

The admin page opens with a **Visitors** panel: visitors today, in the last 7 and 30 days (each compared with the period before), a bar per day for the last 30 days, the top pages, and where visitors come from.

GitHub Pages has no server, so it cannot count visits itself. Each public page (`index`, `services`, `contact`, `dataset`, `buat-peta`, `konversi-data`, `lihat-geotiff`, `ekstrak-pdf`, `analisis-spasial`) loads GoatCounter's counting script in its `<head>`:

```html
<script data-goatcounter="https://geosai.goatcounter.com/count"
        async src="//gc.zgo.at/count.js"></script>
```

The panel reads the totals back through GoatCounter's API (`assets/js/visitors.js`), using the site code in `public/assets/js/config.js` → `analytics.goatcounter`. If you change GoatCounter sites, change the code in both places and in the `connect-src` of the admin page, `konversi-data.html`, `lihat-geotiff.html`, `ekstrak-pdf.html` and `analisis-spasial.html`.

- **No cookies.** GoatCounter works out unique visitors from a daily-rotating hash and stores no personal data, so no cookie banner is needed.
- **Not counted:** the admin page (it has no script), local previews (`localhost`), automated browsers, and any browser where *Don't count my own visits on this device* is ticked in the panel (it sets GoatCounter's own `skipgc` flag). Tick it on each browser you use, so your own visits don't make the numbers look bigger.
- **A visitor** is one person on one page in a day, so 3 pages visited by 1 person count as 3.

Setup (once):

1. In GoatCounter *Settings*, set the time zone to *Asia/Jakarta*, so "today" matches yours. GoatCounter's free plan is for non-commercial use; a business site needs one of its paid plans (or you can self-host GoatCounter).
2. *Settings → API → New API key*, with only **Read statistics** ticked. Paste it into the Visitors panel. It is stored in this browser only and sent only to `geosai.goatcounter.com`. *Forget API key* or *Sign out* removes it.

*Full stats ↗* opens GoatCounter's own dashboard, which also shows browsers, screen sizes, countries, and older periods.

## One-time setup

1. **Pages:** Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. **Token:** [GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token](https://github.com/settings/personal-access-tokens/new)
   - Resource owner: `geosai-geospatial` (an organisation owner may need to approve the token)
   - Repository access: *Only select repositories* → `data-repository`
   - Permissions → Repository → **Contents: Read and write**
3. Open `/m-e338eb7f7ea322a5f51f91f6.html` on the live site and paste the token into *Access key*. The page is unlinked, marked `noindex`, and says nothing about how sign-in works; share its URL only with admins.

When the token expires, generate a new one and sign in again.

## Configuration

`public/assets/js/config.js`:

- `contacts`: `email` is the main channel; every ask/sample/order button opens a pre-filled email to it (with a Gmail fallback and a copy button). Telegram and Discord are hidden while empty; names in `comingSoon` are shown as "Segera hadir".
- The repository, branch and file path the admin commits to are set at the top of `public/assets/js/admin.js` (not in `config.js`, which every public page loads). An empty `branch` means the repo's default branch. The deploy workflow (`.github/workflows/pages.yml`) runs on pushes to `main` and `claude/vibrant-clarke-y6qm5s`; if you change the default branch, make sure it is in that list.

Styling: `public/assets/css/style.css` (brand colour is `--brand`).

Basemap: `public/data/basemap.json` (countries around Indonesia, simplified from Natural Earth, public domain). To rebuild it:

```sh
curl -LO https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson
node scripts/build-basemap.js ne_10m_admin_0_countries.geojson
```

## Local preview and tests

```sh
npm start        # serves public/ at http://localhost:8000
npm test         # schema, static map, converter, GeoTIFF, PDF extractor and spatial analysis tests
npm run validate # check public/data/datasets.json
```

Saving from a local preview commits to the real repository, the same as on the live site.

## Before going live

- [ ] When Telegram/Discord are ready: set their links in `config.js` and remove them from `comingSoon`
- [ ] Replace the example datasets with real ones through the admin (especially feature counts)
- [ ] Check redistribution rights for each source
- [ ] Paste a GoatCounter API key into the Visitors panel (see *Visitor stats*)
