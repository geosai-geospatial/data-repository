(async function () {
  "use strict";

  const locations = {
    bromo: { center: [112.951, -7.959], zoom: 11.8, bearing: -26 },
    rinjani: { center: [116.426, -8.406], zoom: 11.6, bearing: 24 },
    toba: { center: [98.778, 2.637], zoom: 9.6, bearing: 31 },
  };
  const location = document.getElementById("terrain-location");
  const flat = document.getElementById("terrain-flat");
  const relief = document.getElementById("terrain-relief");
  const reset = document.getElementById("terrain-reset");
  const verticalScale = document.getElementById("terrain-z");
  const scaleValue = document.getElementById("terrain-z-value");
  const scaleFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
  const status = document.getElementById("terrain-status");
  const dem = {
    type: "raster-dem",
    tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
    tileSize: 256,
    maxzoom: 15,
    encoding: "terrarium",
    attribution: '<a href="https://www.mapzen.com/blog/terrain-tile-service/">Mapzen Terrain Tiles</a>',
  };
  function terrainSettings() {
    return { source: "elevation", exaggeration: verticalScale.valueAsNumber };
  }
  const initialView = locations.bromo;
  let map;
  let in3D = true;
  let sourceError = false;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  showStatus("Memuat peta medan…");
  try {
    if (!window.maplibregl) throw new Error("MapLibre unavailable");
    const response = await fetch("https://tiles.openfreemap.org/styles/liberty", {
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Basemap style unavailable");
    const style = await response.json();
    style.sources.elevation = dem;
    style.sources.shade = { ...dem };
    const firstSymbol = style.layers.findIndex((layer) => layer.type === "symbol");
    style.layers.splice(firstSymbol < 0 ? style.layers.length : firstSymbol, 0, {
      id: "terrain-hillshade",
      type: "hillshade",
      source: "shade",
      paint: { "hillshade-shadow-color": "#324438", "hillshade-exaggeration": 0.4 },
    });
    style.terrain = terrainSettings();
    map = new maplibregl.Map({
      container: "terrain-map",
      style,
      ...initialView,
      pitch: 60,
      maxPitch: 75,
      maxZoom: 17,
      renderWorldCopies: false,
    });
  } catch {
    showStatus("Peta tidak dapat dibuka. Periksa koneksi, lalu muat ulang dengan browser yang mendukung WebGL.");
    return;
  }

  const host = document.getElementById("terrain-viewer").closest(".gis-tool-view");
  if (host) host.addEventListener("gis:shown", () => map.resize());
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
  map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
  map.on("error", (event) => {
    if (!event.sourceId || event.sourceId.startsWith("file-overlay-")) return;
    sourceError = true;
    showStatus("Sebagian data peta gagal dimuat. Coba geser peta atau muat ulang halaman.");
  });
  map.once("load", () => {
    window.initTerrainLayers(map);
    [location, flat, relief, reset, verticalScale].forEach((control) => { control.disabled = false; });
    if (!sourceError) showStatus("");
  });
  map.on("movestart", () => { sourceError = false; });
  map.on("idle", () => {
    if (!sourceError) showStatus("");
  });

  function goToLocation() {
    const view = locations[location.value];
    map.easeTo({
      ...view,
      bearing: in3D ? view.bearing : 0,
      pitch: in3D ? 60 : 0,
      duration: 850,
    });
  }

  function setMode(enable3D) {
    if (in3D === enable3D) return;
    in3D = enable3D;
    flat.setAttribute("aria-pressed", String(!in3D));
    relief.setAttribute("aria-pressed", String(in3D));
    map.setMaxPitch(in3D ? 75 : 0);
    verticalScale.disabled = !in3D;
    map.setTerrain(in3D ? terrainSettings() : null);
    map.easeTo({
      pitch: in3D ? 60 : 0,
      bearing: in3D ? locations[location.value].bearing : 0,
      duration: 550,
    });
  }

  verticalScale.addEventListener("input", () => {
    const value = scaleFormat.format(verticalScale.valueAsNumber);
    scaleValue.textContent = value + "×";
    verticalScale.setAttribute("aria-valuetext", value + " kali");
    if (in3D) map.setTerrain(terrainSettings());
  });

  location.addEventListener("change", goToLocation);
  reset.addEventListener("click", goToLocation);
  flat.addEventListener("click", () => setMode(false));
  relief.addEventListener("click", () => setMode(true));
}());
