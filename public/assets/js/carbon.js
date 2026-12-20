(function () {
  "use strict";

  const status = document.getElementById("carbon-status");
  const header = document.getElementById("site-header");
  const page = document.querySelector(".carbon-page");
  const stage = document.querySelector(".carbon-stage");
  function fitViewport() {
    page.style.setProperty("--carbon-header-height", Math.ceil(header.getBoundingClientRect().height) + "px");
  }
  fitViewport();
  if (window.ResizeObserver) new ResizeObserver(fitViewport).observe(header);
  else window.addEventListener("resize", fitViewport);

  // Fit the projected globe silhouette, not just its world pixel radius.
  // MapLibre 5.6.2 uses a 512 px tile, 1.5 × viewport height camera distance
  // and latitude-adjusted globe radius. Keep a margin around the silhouette.
  function worldZoom() {
    const { width, height } = stage.getBoundingClientRect();
    const projectedRadius = Math.max(1, Math.min(width, height) * 0.43);
    const ratio = projectedRadius / Math.max(1, height * 1.5);
    const radius = projectedRadius * (ratio + Math.sqrt(1 + ratio * ratio));
    const worldSize = 2 * Math.PI * radius * Math.cos(13 * Math.PI / 180);
    return Math.max(-2, Math.log2(worldSize / 512));
  }
  let fittedZoom = worldZoom();
  const locationSelect = document.getElementById("carbon-location");
  const reset = document.getElementById("carbon-reset");
  const save = document.getElementById("carbon-cache");
  const archiveUrl = new URL("assets/data/carbon-projects-zenodo-v1.pmtiles", location.href).href;
  const cacheName = "geosai-carbon-projects";
  const views = {
    world: { center: [102, 13] },
    indonesia: { center: [118, -2], zoom: 4.2 },
    africa: { center: [22, 1], zoom: 2.4 },
    asia: { center: [99, 30], zoom: 2.4 },
    europe: { center: [18, 49], zoom: 3.2 },
    northAmerica: { center: [-103, 38], zoom: 2.3 },
    southAmerica: { center: [-64, -15], zoom: 2.6 },
    oceania: { center: [147, -20], zoom: 2.7 },
  };
  const colors = {
    light: { space: "#e1edf5", ocean: "#77aac9", land: "#e1ebd3", coast: "#558889" },
    dark: { space: "#0a1524", ocean: "#184566", land: "#2f615d", coast: "#4e8580" },
  };
  const palette = () => colors[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  const pointColor = [
    "match", ["get", "geometry_kind"], "point", "#ffbd57", "#28d89f",
  ];
  const notify = (message) => {
    status.textContent = message;
    status.hidden = !message;
  };

  if (!window.maplibregl || !window.pmtiles) {
    notify("Globe 3D memerlukan browser dengan WebGL.");
    return;
  }

  const protocol = new pmtiles.Protocol();
  maplibregl.addProtocol("pmtiles", protocol.tile);
  const initial = palette();
  let map;
  try {
    map = new maplibregl.Map({
      container: "globe",
      ...views.world,
      zoom: fittedZoom,
      minZoom: -2,
      maxZoom: 15,
      renderWorldCopies: false,
      style: {
        version: 8,
        projection: { type: "globe" },
        sky: {
          "sky-color": initial.space,
          "horizon-color": initial.space,
          "fog-color": initial.ocean,
          "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.42, 5, 0],
        },
        sources: {
          land: { type: "geojson", data: "assets/data/carbon-land.geojson", attribution: "Natural Earth" },
        },
        layers: [
          { id: "ocean", type: "background", paint: { "background-color": initial.ocean } },
          { id: "land", type: "fill", source: "land", paint: { "fill-color": initial.land } },
          { id: "coast", type: "line", source: "land", paint: { "line-color": initial.coast, "line-width": 0.75 } },
        ],
      },
    });
  } catch (_) {
    notify("Globe 3D memerlukan browser dengan WebGL.");
    return;
  }
  map.scrollZoom.disable();
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));
  const canvas = map.getCanvas();
  canvas.addEventListener("focus", () => map.scrollZoom.enable());
  canvas.addEventListener("blur", () => map.scrollZoom.disable());
  canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));

  function flyTo(name) {
    map.flyTo({ ...views[name], ...(name === "world" ? { zoom: worldZoom() } : {}), bearing: 0, pitch: 0 });
  }

  // Header changes and orientation changes can resize the stage without a
  // window resize. Keep the fit-to-globe view fitted; preserve user zoom otherwise.
  function resizeStage() {
    const nextZoom = worldZoom();
    const wasFitted = locationSelect.value === "world" && Math.abs(map.getZoom() - fittedZoom) < 0.08;
    map.resize();
    if (wasFitted && Math.abs(nextZoom - fittedZoom) > 0.001) map.jumpTo({ zoom: nextZoom });
    fittedZoom = nextZoom;
  }
  if (window.ResizeObserver) new ResizeObserver(resizeStage).observe(stage);
  else window.addEventListener("resize", resizeStage);
  locationSelect.addEventListener("change", () => flyTo(locationSelect.value));
  reset.addEventListener("click", () => {
    locationSelect.value = "world";
    flyTo("world");
  });

  new MutationObserver(() => {
    if (!map.getLayer("ocean")) return;
    const next = palette();
    map.setPaintProperty("ocean", "background-color", next.ocean);
    map.setPaintProperty("land", "fill-color", next.land);
    map.setPaintProperty("coast", "line-color", next.coast);
    map.setSky({ ...map.getSky(), "sky-color": next.space, "horizon-color": next.space, "fog-color": next.ocean });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  let hasLoaded = false;
  let tileFailed = false;
  map.on("error", (event) => {
    if (!hasLoaded) {
      notify("Globe gagal dimuat. Coba muat ulang halaman.");
    } else if (event.sourceId === "projects") {
      tileFailed = true;
      notify("Sebagian ubin proyek gagal dimuat. Coba muat ulang halaman.");
    }
  });

  async function fromBlob(blob) {
    const archive = new pmtiles.PMTiles(new pmtiles.FileSource(new File([blob], archiveUrl.split("/").pop())));
    await archive.getHeader();
    return archive;
  }

  async function downloadArchive() {
    const response = await fetch(archiveUrl);
    if (!response.ok) throw new Error(String(response.status));
    return response;
  }

  async function openArchive() {
    let cache;
    try { cache = await window.caches?.open(cacheName); } catch (_) {}
    const local = await cache?.match(archiveUrl).catch(() => undefined);
    if (local) {
      try {
        const archive = await fromBlob(await local.blob());
        return { archive, metadata: await archive.getMetadata(), cache, stored: true };
      } catch (_) {
        await cache.delete(archiveUrl).catch(() => {});
      }
    }

    const remote = new pmtiles.PMTiles(archiveUrl);
    try {
      return { archive: remote, metadata: await remote.getMetadata(), cache, stored: false };
    } catch (_) {
      // Static hosts can return a complete response instead of an HTTP range.
      const response = await downloadArchive();
      const archive = await fromBlob(await response.blob());
      return { archive, metadata: await archive.getMetadata(), cache, stored: false };
    }
  }

  function addProjects(archive, metadata) {
    const source = "projects";
    // The MapLibre protocol keys remote sources by URL and local sources by filename.
    const url = "pmtiles://" + archive.source.getKey();
    protocol.add(archive);
    map.addSource(source, { type: "vector", url });
    const hasBoundaries = metadata.vector_layers.some(layer => layer.id === "boundaries");
    if (hasBoundaries) {
      map.addLayer({
        id: "project-fill", type: "fill", source, "source-layer": "boundaries", minzoom: 3,
        paint: { "fill-color": "#12bd93", "fill-opacity": 0.45 },
      });
      map.addLayer({
        id: "project-line", type: "line", source, "source-layer": "boundaries", minzoom: 3,
        paint: { "line-color": "#167c63", "line-width": 1.1 },
      });
    }
    const pointPaint = {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 3, 6, 5],
      "circle-color": pointColor,
      "circle-opacity": 0.94,
      "circle-stroke-color": "#183842",
      "circle-stroke-width": 0.8,
    };
    const interactiveLayers = hasBoundaries ? ["project-fill"] : [];
    map.addLayer({
      id: "project-locations", type: "circle", source, "source-layer": "locations",
      filter: ["==", ["get", "geometry_kind"], "point"], paint: pointPaint,
    });
    interactiveLayers.unshift("project-locations");
    map.addLayer({
      id: "project-overview", type: "circle", source, "source-layer": "locations",
      filter: ["==", ["get", "geometry_kind"], "boundary"], paint: pointPaint,
      ...(hasBoundaries ? { maxzoom: 6 } : {}),
    });
    interactiveLayers.unshift("project-overview");

    map.on("mousemove", (event) => {
      canvas.style.cursor = map.queryRenderedFeatures(event.point, { layers: interactiveLayers }).length ? "pointer" : "";
    });
    map.on("click", (event) => {
      const hit = map.queryRenderedFeatures(event.point, { layers: interactiveLayers })[0];
      if (!hit) return;
      const details = document.createElement("div");
      details.className = "carbon-popup";
      const title = document.createElement("strong");
      title.textContent = hit.properties.name || hit.properties.project_id || "Proyek karbon";
      details.append(title);
      const rows = document.createElement("dl");
      const labels = {
        project_id: "ID", category: "Tipe", country: "Negara",
        registry: "Registri", methodology: "Metodologi",
      };
      for (const [key, label] of Object.entries(labels)) {
        if (!hit.properties[key]) continue;
        const term = document.createElement("dt");
        const value = document.createElement("dd");
        term.textContent = label;
        value.textContent = hit.properties[key];
        rows.append(term, value);
      }
      const geometry = document.createElement("p");
      geometry.textContent = hit.properties.geometry_kind === "point" ? "Lokasi perkiraan" : "Batas proyek";
      details.append(rows, geometry);
      new maplibregl.Popup({ maxWidth: "260px" }).setLngLat(event.lngLat).setDOMContent(details).addTo(map);
    });
  }

  map.once("load", async () => {
    hasLoaded = true;
    locationSelect.disabled = reset.disabled = false;
    notify("Memuat data proyek…");
    try {
      const { archive, metadata, cache, stored } = await openArchive();
      if (!metadata.vector_layers?.some(layer => layer.id === "locations")) throw new Error("Missing locations layer");
      addProjects(archive, metadata);
      if (!tileFailed) notify("Arsip proyek dimuat");
      if (cache) {
        save.hidden = false;
        if (stored) {
          save.textContent = "Tersimpan di browser";
          save.disabled = true;
        } else {
          save.addEventListener("click", async () => {
            save.disabled = true;
            save.textContent = "Menyimpan…";
            try {
              const response = await downloadArchive();
              const copy = await fromBlob(await response.clone().blob());
              await copy.getMetadata();
              await cache.put(archiveUrl, response);
              save.textContent = "Tersimpan di browser";
              notify("Data proyek akan dibaca dari penyimpanan browser saat halaman dibuka kembali.");
            } catch (_) {
              save.disabled = false;
              save.textContent = "Simpan di browser";
              notify("Gagal menyimpan data di browser. Peta tetap bisa digunakan.");
            }
          });
        }
      }
    } catch (error) {
      notify(error.message === "404" ? "Arsip proyek belum tersedia." : "Arsip proyek gagal dimuat. Coba muat ulang halaman.");
    }
  });
})();
