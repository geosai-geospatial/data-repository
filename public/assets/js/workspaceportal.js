// Hosts the existing tools in the workspace document. Keep each mounted tool
// alive so its inputs, results and map view survive a switch.
(function () {
  "use strict";

  const version = new URL(document.currentScript.src).search;
  const get = (id) => document.getElementById("gis-" + id);
  const mapLibre = "https://unpkg.com/maplibre-gl@5.6.2/dist/maplibre-gl";
  const tools = {
    peta: { label: "Peta" },
    analisis: {
      label: "Analisis spasial", description: "Hitung statistik, potong lapisan, atau gabungkan geometri.",
      page: "analisis-spasial", content: "analysis", scripts: ["analysis"], input: "an-file", second: "an-file-b",
    },
    cetak: {
      label: "Peta cetak", description: "Atur judul, legenda, dan warna, lalu unduh peta sebagai PNG.",
      page: "buat-peta", content: "maker", scripts: ["mapmaker"], input: "mm-file",
    },
    medan: {
      label: "Medan 3D", description: "Lihat relief dan tampilkan lapisan vektor di atas medan.",
      page: "medan-3d", content: "terrain-viewer", styles: [mapLibre + ".css", "assets/css/terrain.css" + version],
      scripts: [mapLibre + ".js", "geoconvert", "pdfgeo", "terrainlayers", "terrain"], input: "terrain-file",
    },
    konversi: {
      label: "Konversi data", description: "Simpan data vektor dalam format GeoJSON, shapefile, KML, atau CSV.",
      page: "konversi-data", content: "converter", scripts: ["converter"], input: "cv-file",
    },
    geotiff: {
      label: "GeoTIFF", description: "Atur band, komposit warna, dan indeks seperti NDVI.",
      page: "lihat-geotiff", content: "viewer", scripts: ["viewer"], input: "gv-file", raster: true,
    },
    pdf: {
      label: "Ekstrak PDF", description: "Beri koordinat pada peta PDF dan ekstrak vektor, kelas warna, atau GeoTIFF.",
      page: "ekstrak-pdf", content: "ekstrak", scripts: ["geoconvert", "pdfgeo", "pdfextract"],
    },
  };

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function shortLayerName(name) {
    return name.length <= 40 ? name : name.slice(0, 26) + "…" + name.slice(-12);
  }

  const assets = new Map();
  function loadAsset(url, stylesheet = false) {
    if (!assets.has(url)) {
      const node = element(stylesheet ? "link" : "script");
      if (stylesheet) {
        node.rel = "stylesheet";
        node.href = url;
      } else {
        node.src = url;
      }
      assets.set(url, new Promise((resolve, reject) => {
        node.onload = resolve;
        node.onerror = () => {
          node.remove();
          assets.delete(url);
          reject(new Error("Aset alat gagal dimuat"));
        };
        document.head.append(node);
      }));
    }
    return assets.get(url);
  }

  window.initWorkspacePortal = function ({ layers, addFiles, showMap }) {
    const views = new Map();
    const buttons = new Map();
    const container = get("tool-views");
    const picker = get("mode-select");
    let active;

    function giveLayer(tool, id, inputId, note) {
      const layer = layers.get(id);
      const input = document.getElementById(inputId);
      if (!layer || !input || input.disabled) {
        note.textContent = "Alat belum siap. Tunggu sebentar atau pilih file melalui alat.";
        return;
      }
      const file = tool.raster ? layer.file : new File([
        JSON.stringify({ type: "FeatureCollection", features: layer.features }),
      ], layer.name.replace(/\.[a-z0-9]+$/i, "") + ".geojson", { type: "application/geo+json" });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      note.textContent = "";
    }

    function makeSourceControls(tool, view) {
      const row = element("div", "", "gis-tool-source");
      const label = element("label", "", "gis-field");
      const select = element("select");
      label.append(element("span", "Lapisan dari peta"), select);
      row.append(label);
      const setup = (input, text) => {
        const button = element("button", text);
        button.type = "button";
        button.addEventListener("click", () => giveLayer(tool, select.value, input, note));
        row.append(button);
      };
      setup(tool.input, tool.second ? "Pakai sebagai data utama" : "Pakai lapisan");
      if (tool.second) setup(tool.second, "Pakai sebagai lapisan kedua");
      const note = element("p", "", "gis-note");
      note.setAttribute("role", "status");
      row.append(note);
      Object.assign(view, { row, select });
      return row;
    }

    function refreshLayers() {
      for (const [id, view] of views) {
        if (!view.select) continue;
        const previous = view.select.value;
        const options = [...layers.values()].reverse().filter((layer) => tools[id].raster ? layer.file : layer.features);
        view.select.replaceChildren(...options.map((layer) => {
          const option = new Option(shortLayerName(layer.name), layer.id);
          option.title = layer.name;
          option.setAttribute("aria-label", layer.name);
          return option;
        }));
        if (options.some((layer) => layer.id === previous)) view.select.value = previous;
        view.row.hidden = options.length === 0;
      }
    }

    async function mount(tool, view) {
      const notice = element("p", "Memuat alat…", "gis-note");
      notice.setAttribute("role", "status");
      view.panel.append(notice);
      try {
        const response = await fetch(tool.page + ".html" + version);
        if (!response.ok) throw new Error("Alat gagal dimuat");
        const doc = new DOMParser().parseFromString(await response.text(), "text/html");
        const content = doc.getElementById(tool.content);
        if (!content) throw new Error("Kontrol alat tidak ditemukan");
        await Promise.all((tool.styles || []).map((url) => loadAsset(url, true)));
        view.panel.append(document.adoptNode(content));
        for (const script of tool.scripts) {
          const url = script.startsWith("https://") ? script : "assets/js/" + script + ".js" + version;
          await loadAsset(url);
        }
        notice.remove();
        if (tool.input) view.intro.append(makeSourceControls(tool, view));
        refreshLayers();
        if (!view.panel.hidden) view.panel.dispatchEvent(new Event("gis:shown"));
      } catch {
        view.panel.querySelector("#" + tool.content)?.remove();
        notice.textContent = "Alat belum bisa dimuat. ";
        const retry = element("button", "Coba lagi", "link-btn");
        retry.type = "button";
        retry.addEventListener("click", () => {
          notice.remove();
          mount(tool, view);
        });
        notice.append(retry);
      }
    }

    function show(id) {
      if (active === id) return;
      active = id;
      for (const [key, button] of buttons) button.setAttribute("aria-pressed", String(key === id));
      picker.value = id;
      get("layout").hidden = get("map-actions").hidden = id !== "peta";
      for (const [key, view] of views) view.panel.hidden = key !== id;
      if (id === "peta") {
        showMap();
        return;
      }
      if (views.has(id)) {
        views.get(id).panel.dispatchEvent(new Event("gis:shown"));
        return;
      }
      const tool = tools[id];
      const panel = element("section", "", "gis-tool-view");
      const intro = element("header", "", "gis-tool-intro");
      const heading = element("h2", tool.label);
      heading.id = "gis-tool-title-" + id;
      const description = element("div");
      description.append(heading, element("p", tool.description, "gis-note"));
      intro.append(description);
      panel.setAttribute("aria-labelledby", heading.id);
      panel.append(intro);
      container.append(panel);
      const view = { panel, intro };
      views.set(id, view);
      mount(tool, view);
    }

    function navigate(id) {
      const hash = id === "peta" ? "#peta" : "#alat-" + id;
      if (location.hash !== hash) history.pushState(null, "", hash);
      show(id);
    }

    function showFromLocation() {
      const id = location.hash.slice(1).replace(/^alat-/, "");
      show(Object.hasOwn(tools, id) ? id : "peta");
    }

    for (const [id, tool] of Object.entries(tools)) {
      const button = element("button", tool.label);
      button.type = "button";
      button.addEventListener("click", () => navigate(id));
      get("mode-buttons").append(button);
      buttons.set(id, button);
      picker.add(new Option(tool.label, id));
    }
    picker.addEventListener("change", () => navigate(picker.value));
    window.addEventListener("hashchange", showFromLocation);
    container.addEventListener("gis:add-file", (event) => {
      navigate("peta");
      addFiles([event.detail]);
      get("map").scrollIntoView({ block: "nearest" });
    });
    showFromLocation();
    return { refreshLayers, shortLayerName };
  };
})();
