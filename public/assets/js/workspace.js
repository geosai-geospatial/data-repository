(function () {
  "use strict";

  const $ = (id) => document.getElementById("gis-" + id);
  const scriptVersion = new URL(document.currentScript.src).search;
  const vectorLimit = 25 * 1024 * 1024;
  const colors = ["#0b7665", "#7154a1", "#b84c22", "#2560a1", "#8c396e"];
  const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
  const layers = new Map();
  let nextId = 0;
  let busy = false;

  const map = L.map($("map"), {
    center: [-2.5, 118], zoom: 4, minZoom: 2, maxZoom: 22, zoomSnap: 0.5, preferCanvas: true,
  });
  const indonesia = L.latLngBounds([-11, 95], [6, 141]);
  map.createPane("gisContext").style.zIndex = 190;
  map.createPane("gisContextLabels").style.zIndex = 191;
  map.createPane("gisRaster").style.zIndex = 350;
  const context = L.layerGroup([], { attribution: "Natural Earth" });
  const tileOptions = { maxZoom: 22, maxNativeZoom: 19, noWrap: true };
  const tiles = {
    osm: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      ...tileOptions,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }),
    satellite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      ...tileOptions,
      attribution: "Citra &copy; Esri, Maxar, Earthstar Geographics",
    }),
  };

  function setBasemap() {
    const choice = $("basemap").value;
    Object.values(tiles).forEach((layer) => layer.remove());
    if (choice === "none") context.remove();
    else context.addTo(map);
    if (tiles[choice]) tiles[choice].addTo(map);
  }

  async function openOutline() {
    const response = await fetch("data/basemap.json");
    if (!response.ok) throw new Error("HTTP " + response.status);
    const { countries, scale } = await response.json();
    const renderer = L.canvas({ pane: "gisContext" });
    countries.forEach((country) => {
      const rings = country.rings.map((ring) => {
        const points = [];
        for (let i = 0; i < ring.length; i += 2) points.push([ring[i + 1] / scale, ring[i] / scale]);
        return [points];
      });
      L.polygon(rings, {
        pane: "gisContext", renderer, interactive: false, color: "#8aa99e", weight: 0.8,
        fillColor: country.iso === "IDN" ? "#c6ddc9" : "#d9e3d5", fillOpacity: 1,
      }).addTo(context);
      if (country.rank <= 3) {
        L.marker([country.label[1], country.label[0]], {
          pane: "gisContextLabels", interactive: false, keyboard: false,
          icon: L.divIcon({ className: "gis-country", html: country.name, iconSize: [108, 18] }),
        }).addTo(context);
      }
    });
  }

  $("basemap").addEventListener("change", setBasemap);
  setBasemap();
  openOutline().catch(() => {
    $("basemap").querySelector('[value="outline"]').disabled = true;
    if ($("basemap").value === "outline") {
      $("basemap").value = "none";
      setBasemap();
      status("Peta dasar Natural Earth tidak bisa dimuat.", true);
    }
  });
  L.control.scale({ metric: true, imperial: false }).addTo(map);
  map.on("mousemove", ({ latlng }) => {
    $("coordinates").textContent = latlng.lat.toFixed(4) + "°, " + L.Util.wrapNum(latlng.lng, [-180, 180]).toFixed(4) + "°";
  });

  function fit(bounds, maxZoom = 17) {
    map.fitBounds(bounds, { padding: [28, 28], maxZoom });
  }

  function fitVisible() {
    const bounds = L.latLngBounds([]);
    layers.forEach(({ overlay, bounds: layerBounds }) => {
      if (map.hasLayer(overlay)) bounds.extend(layerBounds);
    });
    fit(bounds.isValid() ? bounds : indonesia);
  }

  $("fit").addEventListener("click", fitVisible);
  fitVisible();

  function status(message, error = false) {
    $("status").textContent = message;
    $("status").dataset.error = error;
  }

  function report(message = "") {
    $("report").textContent = message;
    $("report").hidden = !message;
  }

  function setBusy(value) {
    busy = value;
    ["open", "sample", "run"].forEach((id) => { $(id).disabled = value; });
  }

  let worker;
  let requestId = 0;
  function askWorker(cmd, payload) {
    if (!worker) worker = new Worker("assets/js/analysisworker.js" + scriptVersion);
    return new Promise((resolve, reject) => {
      const id = ++requestId;
      // Imports and analyses are serialized by the workspace.
      worker.onmessage = ({ data }) => {
        if (data.id !== id) return;
        if (data.error) reject(data.error);
        else resolve(data.result);
      };
      worker.onerror = (error) => {
        error.preventDefault();
        worker.terminate();
        worker = null;
        reject(new Error("Pemrosesan berhenti. Coba gunakan file yang lebih kecil."));
      };
      worker.postMessage({ id, cmd, ...payload });
    });
  }

  function readableError(error) {
    const message = error.message || "";
    if (error.name === "SyntaxError") return "Format file tidak valid.";
    if (/too large/.test(message)) return "File vektor melebihi batas 25 MB.";
    if (/not longitude\/latitude|projection|CRS model/.test(message)) return "Proyeksi belum didukung. Coba ekspor ulang ke WGS 84 (EPSG:4326).";
    if (/not georeferenced/.test(message)) return "TIFF ini belum memiliki koordinat untuk ditampilkan pada peta.";
    if (/no features with geometry/.test(message)) return "Tidak ada fitur dengan geometri yang bisa ditampilkan.";
    if (/no coordinate columns/.test(message)) return "CSV memerlukan kolom bujur dan lintang atau kolom WKT.";
    return message || "File tidak bisa dibuka.";
  }

  function makePopup(properties) {
    const container = document.createElement("div");
    const entries = Object.entries(properties || {});
    if (!entries.length) {
      container.textContent = "Fitur tanpa atribut";
      return container;
    }
    const table = document.createElement("table");
    table.className = "gis-popup";
    for (const [key, value] of entries.slice(0, 40)) {
      const row = table.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = key;
      row.append(heading);
      const text = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "—");
      row.insertCell().textContent = text.length > 500 ? text.slice(0, 500) + "…" : text;
    }
    container.append(table);
    if (entries.length > 40) container.append("+" + (entries.length - 40) + " atribut");
    return container;
  }

  function makeVector(features, color) {
    const pointStyle = { radius: 6, fillColor: color, fillOpacity: 0.95, color: "#fff", weight: 1.5 };
    return L.geoJSON(features, {
      style: (feature) => /Point$/.test(feature.geometry.type)
        ? pointStyle : { color, weight: 2, fillOpacity: 0.22 },
      pointToLayer: (_, latlng) => L.circleMarker(latlng, pointStyle),
      onEachFeature: (feature, layer) => {
        layer.bindPopup(() => makePopup(feature.properties), { maxHeight: 260 });
      },
    });
  }

  const CanvasOverlay = L.ImageOverlay.extend({
    _initImage() {
      this._image = this._url;
      L.DomUtil.addClass(this._image, "leaflet-image-layer");
      if (this._zoomAnimated) L.DomUtil.addClass(this._image, "leaflet-zoom-animated");
    },
  });

  async function readRaster(file) {
    const gt = window.GeoTiff;
    const info = await gt.open(file);
    const grid = await gt.readGrid(info, {
      maxSide: 1024,
      onProgress: (progress) => status("Membaca " + file.name + " · " + Math.round(progress * 100) + "%"),
    });
    const projection = gt.mercatorLookup(grid, info.crs, 1024);
    const canvas = document.createElement("canvas");
    canvas.width = projection.width;
    canvas.height = projection.height;
    const ctx = canvas.getContext("2d");
    const picture = ctx.createImageData(canvas.width, canvas.height);
    const range = (band) => {
      if (info.dtype === "uint8") return [0, 255];
      const stats = gt.stats(grid.bands[band]);
      return stats ? [stats.p2, stats.p98] : [0, 0];
    };
    let style;
    if (info.palette) {
      style = { mode: "palette", band: 0, colormap: info.palette };
    } else if (grid.bands.length >= 3) {
      const roles = gt.guessBands(info.bands.map(({ name }) => name));
      const bands = [roles.red ?? 0, roles.green ?? 1, roles.blue ?? 2];
      style = { mode: "rgb", bands, ranges: bands.map(range) };
    } else {
      const [min, max] = range(0);
      style = { mode: "single", band: 0, min, max, ramp: info.dtype === "uint8" ? "gray" : "viridis" };
    }
    const rgba = new Uint8ClampedArray(grid.width * grid.height * 4);
    gt.render(grid, style, rgba);
    gt.project(projection, rgba, picture.data);
    ctx.putImageData(picture, 0, 0);
    return {
      overlay: new CanvasOverlay(canvas, projection.bounds, { pane: "gisRaster", opacity: 0.85 }),
      bounds: L.latLngBounds(projection.bounds),
      description: "GeoTIFF · " + number.format(info.width) + " × " + number.format(info.height) + " piksel",
      color: "#556878",
      file,
    };
  }

  function download(layer) {
    const data = { type: "FeatureCollection", features: layer.features };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/geo+json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = layer.name.replace(/\.[a-z0-9]+$/i, "").replace(/[\\/:*?"<>|]/g, "-") + ".geojson";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function refreshAnalysis(preferred = $("source").value) {
    $("source").replaceChildren();
    [...layers.values()].reverse().forEach((layer) => {
      if (!layer.features) return;
      const option = new Option(portal.shortLayerName(layer.name), layer.id);
      option.title = layer.name;
      option.setAttribute("aria-label", layer.name);
      $("source").add(option);
    });
    if (layers.get(preferred)?.features) $("source").value = preferred;
    updateSourceTitle();
    portal.refreshLayers();
    $("analysis").hidden = !$("source").options.length;
    $("analysis-empty").hidden = !$("analysis").hidden;
  }

  function updateSourceTitle() {
    $("source").title = layers.get($("source").value)?.name || "";
  }

  $("source").addEventListener("change", updateSourceTitle);

  function addLayer(name, data, selectSource = true) {
    const id = String(++nextId);
    const layer = { ...data, name, id };
    layers.set(id, layer);
    layer.overlay.addTo(map);

    const row = document.createElement("li");
    row.className = "gis-layer";
    const label = document.createElement("label");
    const visibility = document.createElement("input");
    visibility.type = "checkbox";
    visibility.checked = true;
    visibility.setAttribute("aria-label", "Tampilkan " + name);
    visibility.addEventListener("change", () => {
      if (visibility.checked) layer.overlay.addTo(map);
      else layer.overlay.remove();
    });
    const swatch = document.createElement("span");
    swatch.className = "gis-layer-swatch";
    swatch.style.backgroundColor = layer.color;
    label.append(visibility, swatch, name);

    const description = document.createElement("p");
    description.className = "gis-note";
    description.textContent = layer.description;
    const actions = document.createElement("div");
    actions.className = "gis-layer-actions";
    function action(title, handler) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = title;
      button.setAttribute("aria-label", title + " " + name);
      button.addEventListener("click", handler);
      actions.append(button);
    }
    action("Zoom", () => {
      if (!visibility.checked) {
        visibility.checked = true;
        layer.overlay.addTo(map);
      }
      fit(layer.bounds);
    });
    if (layer.features) action("Unduh GeoJSON", () => download(layer));
    action("Hapus", () => {
      layer.overlay.remove();
      layers.delete(id);
      row.remove();
      $("empty").hidden = Boolean(layers.size);
      refreshAnalysis();
    });

    row.append(label, description, actions);
    $("layers").prepend(row);
    $("empty").hidden = true;
    refreshAnalysis(selectSource && layer.features ? id : undefined);
    return layer;
  }

  function addVector(name, features, count = features.length, format = "Vektor", selectSource) {
    const color = colors[nextId % colors.length];
    const overlay = makeVector(features, color);
    const bounds = overlay.getBounds();
    if (!bounds.isValid()) throw new Error("Tidak ada fitur yang dapat ditampilkan.");
    return addLayer(name, {
      overlay, bounds, features, color,
      description: format + " · " + number.format(count) + " fitur",
    }, selectSource);
  }

  // Shapefile sidecars selected together belong to the .shp of the same name.
  function groupFiles(files) {
    const ext = (file) => file.name.split(".").pop().toLowerCase();
    const stem = (file) => file.name.replace(/\.[^.]+$/, "").toLowerCase();
    const shapefiles = new Set(files.filter((file) => ext(file) === "shp").map(stem));
    return files.flatMap((file) => {
      if (ext(file) === "shp") {
        const sidecars = files.filter((other) => stem(other) === stem(file) && /^(dbf|prj|cpg)$/.test(ext(other)));
        return [[file, ...sidecars]];
      }
      if (/^(dbf|prj|cpg|shx)$/.test(ext(file)) && shapefiles.has(stem(file))) return [];
      return [[file]];
    });
  }

  async function addFiles(files) {
    const bounds = L.latLngBounds([]);
    const errors = [];
    let imported = 0;
    let importedVectors = false;
    for (const group of groupFiles(files)) {
      const file = group[0];
      try {
        let added;
        status("Membaca " + file.name + "…");
        if (/\.tiff?$/i.test(file.name)) {
          added = addLayer(file.name, await readRaster(file));
        } else {
          const { draw, summary } = await askWorker("preview", { files: group, options: { maxBytes: vectorLimit } });
          if (!draw) throw new Error("Geometri terlalu kompleks untuk peta ini. Coba potong atau sederhanakan data.");
          added = addVector(file.name, draw, summary.features, summary.format);
        }
        bounds.extend(added.bounds);
        importedVectors ||= Boolean(added.features);
        imported++;
      } catch (error) {
        errors.push(file.name + " — " + readableError(error));
      }
    }
    if (bounds.isValid()) fit(bounds);
    const notice = imported ? number.format(imported) + " lapisan ditambahkan." : "";
    const hint = importedVectors ? "Klik fitur untuk melihat atributnya." : "";
    status([notice, hint, ...errors].filter(Boolean).join(" "), Boolean(errors.length));
  }

  $("open").addEventListener("click", () => $("files").click());
  async function importFiles(files) {
    if (!files.length) return;
    if (busy) {
      status("Peta sedang memproses data. Coba tambahkan file lagi setelah selesai.", true);
      return;
    }
    setBusy(true);
    try {
      await addFiles(files);
    } finally {
      setBusy(false);
    }
  }

  $("files").addEventListener("change", () => {
    const files = Array.from($("files").files);
    $("files").value = "";
    importFiles(files);
  });

  let dragDepth = 0;
  $("layout").addEventListener("dragenter", (event) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    dragDepth++;
    if (!busy) $("drop").hidden = false;
  });
  $("layout").addEventListener("dragover", (event) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = busy ? "none" : "copy";
  });
  $("layout").addEventListener("dragleave", (event) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) $("drop").hidden = true;
  });
  $("layout").addEventListener("drop", (event) => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    dragDepth = 0;
    $("drop").hidden = true;
    importFiles(Array.from(event.dataTransfer.files));
  });

  $("sample").addEventListener("click", async () => {
    if (busy) return;
    setBusy(true);
    try {
      status("Memuat contoh…");
      const response = await fetch("data/contoh-kota.geojson");
      if (!response.ok) throw new Error("HTTP " + response.status);
      await addFiles([new File([await response.blob()], "Contoh kota Indonesia.geojson")]);
    } catch {
      status("Contoh tidak bisa dimuat. Coba lagi.", true);
    } finally {
      setBusy(false);
    }
  });

  $("operation").addEventListener("change", () => {
    const buffering = $("operation").value === "buffer";
    $("distance-label").hidden = !buffering;
    $("distance").disabled = !buffering;
    $("operation-help").textContent = buffering
      ? "Buat zona pada jarak tertentu di sekeliling fitur."
      : "Tambahkan luas dan keliling untuk poligon, panjang untuk garis, atau koordinat untuk titik.";
  });

  $("analysis").addEventListener("submit", async (event) => {
    event.preventDefault();
    const source = layers.get($("source").value);
    if (busy || !source?.features) return;
    const op = $("operation").value;
    const distance = $("distance").valueAsNumber;
    const label = op === "buffer" ? "Buffer " + number.format(distance) + " m" : "Hasil ukur";
    report("Menjalankan " + label + "…");
    setBusy(true);
    try {
      const result = await askWorker("quick", { op, features: source.features, params: { distance } });
      if (!result.draw) throw new Error("Hasil terlalu kompleks untuk ditampilkan. Coba gunakan lapisan yang lebih kecil.");
      if (!result.draw.length) throw new Error("Analisis tidak menghasilkan geometri.");
      const added = addVector(label + " · " + source.name, result.draw, result.draw.length, "Hasil analisis", false);
      if (op === "buffer" && map.hasLayer(source.overlay)) source.overlay.eachLayer((layer) => layer.bringToFront?.());
      fit(added.bounds);
      const failed = result.report.failed;
      const skipped = failed ? " " + number.format(failed) + " fitur gagal diproses." : "";
      report(label + " selesai untuk " + number.format(result.draw.length) + " fitur." + skipped + " Klik hasil di peta untuk melihat atribut.");
      status("Hasil analisis ditambahkan ke peta.");
    } catch (error) {
      report("Analisis gagal. " + readableError(error));
    } finally {
      setBusy(false);
    }
  });

  const portal = window.initWorkspacePortal({
    layers,
    addFiles: importFiles,
    showMap: () => map.invalidateSize({ pan: false }),
  });
})();
