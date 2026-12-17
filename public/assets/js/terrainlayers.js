(function () {
  "use strict";

  const vectorColors = ["#00675b", "#6b348b", "#ad4616", "#315d9e"];
  const mercatorLimit = 85.0511;
  const pdfResolution = 2048;

  function readGeoJson(text) {
    try {
      const { features, bbox } = GeoConvert.fromGeoJSON(text.replace(/^\uFEFF/, ""));
      if (bbox[0] < -180 || bbox[2] > 180 || bbox[1] < -mercatorLimit || bbox[3] > mercatorLimit) {
        throw new Error("Koordinat di luar jangkauan peta");
      }
      return { data: { type: "FeatureCollection", features }, bounds: [[bbox[0], bbox[1]], [bbox[2], bbox[3]]] };
    } catch {
      throw new Error("GeoJSON tidak valid, kosong, atau koordinatnya di luar jangkauan peta.");
    }
  }

  async function renderPdfMap(page, frame, crs, affine) {
    const [west, south, east, north] = page.view;
    const [left, bottom, right, top] = frame || page.view;
    const x0 = Math.max(west, left);
    const y0 = Math.max(south, bottom);
    const x1 = Math.min(east, right);
    const y1 = Math.min(north, top);
    if (!(x1 > x0 && y1 > y0)) throw new Error("Bingkai peta berada di luar halaman GeoPDF.");

    const viewport = page.getViewport({ scale: 1 });
    const [a, b] = viewport.convertToViewportPoint(x0, y0);
    const [c, d] = viewport.convertToViewportPoint(x1, y1);
    const dx = Math.min(a, c);
    const dy = Math.min(b, d);
    const scale = pdfResolution / Math.max(Math.abs(c - a), Math.abs(d - b));
    const source = document.createElement("canvas");
    source.width = Math.max(1, Math.round(Math.abs(c - a) * scale));
    source.height = Math.max(1, Math.round(Math.abs(d - b) * scale));
    const ctx = source.getContext("2d", { willReadFrequently: true });
    await page.render({
      canvasContext: ctx,
      viewport: page.getViewport({ scale }),
      transform: [1, 0, 0, 1, -dx * scale, -dy * scale],
      background: "#ffffff",
    }).promise;

    // Build the pixel-to-CRS affine transform, including page rotation and crop.
    function mapPoint(col, row) {
      const [x, y] = viewport.convertToPdfPoint(dx + col / scale, dy + row / scale);
      return PdfGeo.apply(affine, x, y);
    }
    const origin = mapPoint(0, 0);
    const nextColumn = mapPoint(1, 0);
    const nextRow = mapPoint(0, 1);
    const grid = {
      width: source.width,
      height: source.height,
      transform: [
        origin[0], nextColumn[0] - origin[0], nextRow[0] - origin[0],
        origin[1], nextColumn[1] - origin[1], nextRow[1] - origin[1],
      ],
    };

    // Reproject to the same grid as the map so the overlay aligns across the page.
    const projected = GeoTiff.mercatorLookup(grid, crs, pdfResolution);
    const canvas = document.createElement("canvas");
    canvas.width = projected.width;
    canvas.height = projected.height;
    const output = canvas.getContext("2d");
    const image = output.createImageData(canvas.width, canvas.height);
    GeoTiff.project(projected, ctx.getImageData(0, 0, source.width, source.height).data, image.data);
    output.putImageData(image, 0, 0);
    const [[s, w], [n, e]] = projected.bounds;
    return { canvas, coordinates: [[w, n], [e, n], [e, s], [w, s]], bounds: [[w, s], [e, n]] };
  }

  async function readGeoPdf(file) {
    const moduleUrl = new URL("assets/vendor/pdfjs/pdf.min.mjs", document.baseURI);
    const pdfjs = await import(moduleUrl.href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", moduleUrl).href;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, enableXfa: false });
    try {
      const doc = await task.promise;
      const pages = [];
      for (let number = 1; number <= doc.numPages; number++) {
        pages.push(await doc.getPage(number));
      }
      const geo = await PdfGeo.readGeoPdf(bytes, pages.map((page) => page.ref));
      if (!geo) throw new Error("PDF ini tidak memiliki georeferensi yang bisa dibaca. Gunakan GeoPDF berkoordinat.");

      for (const frame of geo.viewports) {
        const crs = PdfGeo.crs(frame.epsg) || (frame.projected ? null : PdfGeo.crs(4326));
        if (!crs) continue;
        const points = frame.points.map((point) => {
          const [x, y] = point.lon == null ? [point.x, point.y] : crs.fromLonLat(point.lon, point.lat);
          return { px: point.px, py: point.py, x, y };
        });
        const fitted = PdfGeo.fit(points);
        if (!fitted) continue;
        const result = await renderPdfMap(pages[geo.pageIndex], frame.bbox, crs, fitted.m);
        return { ...result, pageNumber: geo.pageIndex + 1 };
      }
      throw new Error("Proyeksi atau titik kontrol GeoPDF ini tidak dapat dipetakan.");
    } catch (error) {
      if (error.name === "PasswordException") throw new Error("Buka kunci PDF sebelum menambahkannya ke peta.");
      if (error.name === "InvalidPDFException") throw new Error("File PDF rusak atau formatnya tidak valid.");
      throw error;
    } finally {
      await task.destroy();
    }
  }

  window.initTerrainLayers = function (map) {
    const viewer = document.getElementById("terrain-viewer");
    const input = document.getElementById("terrain-file");
    const list = document.getElementById("terrain-layers");
    const status = document.getElementById("terrain-file-status");
    const maxBytes = GeoConvert.sizeLimit({
      mobile: matchMedia("(max-width: 680px) and (pointer: coarse)").matches,
      deviceMemory: navigator.deviceMemory,
    });
    const firstSymbol = map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
    let count = 0;
    let busy = false;

    function showStatus(message, isError = false) {
      status.textContent = message;
      status.dataset.error = String(isError);
      status.hidden = !message;
    }

    function addToMap(id, layer) {
      if (layer.canvas) {
        map.addSource(id, { type: "canvas", canvas: layer.canvas, coordinates: layer.coordinates, animate: false });
        map.addLayer({ id, type: "raster", source: id, paint: { "raster-opacity": 0.78, "raster-fade-duration": 0 } }, firstSymbol);
        return [id];
      }
      const color = vectorColors[(count - 1) % vectorColors.length];
      const styles = [
        { type: "fill", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": color, "fill-opacity": 0.28 } },
        { type: "line", filter: ["!=", ["geometry-type"], "Point"], paint: { "line-color": color, "line-width": 2.5 } },
        { type: "circle", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-color": color, "circle-radius": 5, "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 } },
      ];
      map.addSource(id, { type: "geojson", data: layer.data });
      return styles.map((style) => {
        const layerId = id + "-" + style.type;
        map.addLayer({ ...style, id: layerId, source: id });
        return layerId;
      });
    }

    async function openFile(file) {
      if (!file) return;
      if (busy) {
        showStatus("Tunggu sampai file sebelumnya selesai diproses.", true);
        return;
      }
      if (file.size > maxBytes) {
        showStatus("Ukuran file melampaui batas perangkat ini (" + Math.round(maxBytes / 1048576) + " MB).", true);
        return;
      }
      const isPdf = /\.(pdf|geopdf)$/i.test(file.name) || file.type === "application/pdf";
      if (!isPdf && !/\.(geojson|json)$/i.test(file.name) && file.type !== "application/geo+json") {
        showStatus("Pilih file GeoJSON (.geojson atau .json) atau GeoPDF (.pdf).", true);
        return;
      }
      busy = input.disabled = true;
      showStatus("Membaca " + file.name + "…");
      try {
        const layer = isPdf ? await readGeoPdf(file) : readGeoJson(await file.text());
        const id = "file-overlay-" + ++count;
        const layerIds = addToMap(id, layer);
        const entry = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = file.name + (layer.pageNumber ? " · halaman " + layer.pageNumber : "");
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Hapus";
        remove.setAttribute("aria-label", "Hapus layer " + name.textContent);
        remove.addEventListener("click", () => {
          layerIds.forEach((layerId) => map.removeLayer(layerId));
          map.removeSource(id);
          entry.remove();
          list.hidden = !list.childElementCount;
          showStatus("Layer dihapus.");
        });
        entry.append(name, remove);
        list.append(entry);
        list.hidden = false;
        map.fitBounds(layer.bounds, { padding: 36, maxZoom: 15, duration: 650 });
        showStatus("Layer ditambahkan.");
      } catch (error) {
        showStatus("Gagal membuka file. " + (error.message || "Periksa format dan koordinatnya."), true);
      } finally {
        busy = input.disabled = false;
        input.value = "";
      }
    }

    input.disabled = false;
    input.addEventListener("change", () => openFile(input.files[0]));
    viewer.addEventListener("dragover", (event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = busy ? "none" : "copy";
      viewer.classList.add("is-dragging");
    });
    viewer.addEventListener("dragleave", (event) => {
      if (!viewer.contains(event.relatedTarget)) viewer.classList.remove("is-dragging");
    });
    viewer.addEventListener("drop", (event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      viewer.classList.remove("is-dragging");
      if (event.dataTransfer.files.length > 1) {
        showStatus("Tambahkan satu file setiap kali.", true);
        return;
      }
      openFile(event.dataTransfer.files[0]);
    });
  };
}());
