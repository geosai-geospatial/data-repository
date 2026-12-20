(function () {
  "use strict";
  const q = id => document.getElementById(id);
  const status = q("eco-status"), mode = q("eco-mode"), region = q("eco-location"), reset = q("eco-reset");
  const header = q("site-header"), page = document.querySelector(".eco-page"), stage = document.querySelector(".eco-stage");
  const archiveUrl = new URL("assets/data/resolve-ecoregions-2017.pmtiles", location.href).href;
  const views = {
    world: {center: [102, 13]}, indonesia: {center: [118, -2], zoom: 4.2},
    africa: {center: [22, 1], zoom: 2.4}, asia: {center: [99, 30], zoom: 2.4},
    europe: {center: [18, 49], zoom: 3.2}, northAmerica: {center: [-103, 38], zoom: 2.3},
    southAmerica: {center: [-64, -15], zoom: 2.6}, oceania: {center: [147, -20], zoom: 2.7},
    antarctica: {center: [0, -74], zoom: 1.2}
  };
  // Colors match COLOR_BIO in the RESOLVE source, with the extra rock/ice class.
  const biomes = [
    ["#38A700","Hutan daun lebar lembap tropis/subtropis"],
    ["#CCCD65","Hutan daun lebar kering tropis/subtropis"],
    ["#88CE66","Hutan konifer tropis/subtropis"],
    ["#00734C","Hutan daun lebar dan campuran beriklim sedang"],
    ["#458970","Hutan konifer beriklim sedang"],
    ["#7AB6F5","Hutan boreal/taiga"],
    ["#FEAA01","Padang rumput, sabana dan semak tropis/subtropis"],
    ["#FEFF73","Padang rumput, sabana dan semak beriklim sedang"],
    ["#BEE7FF","Padang rumput dan sabana tergenang"],
    ["#D6C39D","Padang rumput dan semak pegunungan"],
    ["#9ED7C2","Tundra"],
    ["#FE0000","Hutan dan semak Mediterania"],
    ["#CC6767","Gurun dan semak xerik"],
    ["#FE01C4","Mangrove"],
    ["#FFEAAF","Batuan dan es (bukan bioma)"]
  ];
  for (const [color, label] of biomes) {
    const li = document.createElement("li"), key = document.createElement("i");
    key.style.backgroundColor = color;
    li.append(key, document.createTextNode(label));
    q("eco-legend").append(li);
  }

  function fitViewport() {
    page.style.setProperty("--eco-header-height", Math.ceil(header.getBoundingClientRect().height) + "px");
  }
  fitViewport();
  if (window.ResizeObserver) new ResizeObserver(fitViewport).observe(header);
  else window.addEventListener("resize", fitViewport);
  function worldZoom() {
    const {width, height} = stage.getBoundingClientRect();
    const projectedRadius = Math.max(1, Math.min(width, height) * 0.43);
    const ratio = projectedRadius / Math.max(1, height * 1.5);
    const radius = projectedRadius * (ratio + Math.sqrt(1 + ratio * ratio));
    return Math.max(-2, Math.log2(2 * Math.PI * radius * Math.cos(13 * Math.PI / 180) / 512));
  }
  let fittedZoom = worldZoom();
  const palette = () => document.documentElement.dataset.theme === "dark" ?
    {space:"#0a1524", ocean:"#184566", line:"#102e38"} :
    {space:"#e1edf5", ocean:"#77aac9", line:"#405c58"};
  const colorExpression = () => ["to-color", ["get", mode.value === "biome" ? "COLOR_BIO" : "COLOR"], "#a4a9ae"];
  if (!window.maplibregl || !window.pmtiles) {
    status.textContent = "Globe 3D tidak tersedia. Muat ulang halaman.";
    return;
  }
  const protocol = new pmtiles.Protocol();
  maplibregl.addProtocol("pmtiles", protocol.tile);
  let map, popup, failed = false;
  const initial = palette();
  try {
    map = new maplibregl.Map({
      container: "globe", ...views.world, zoom: fittedZoom, minZoom: -2, maxZoom: 7,
      renderWorldCopies: false,
      style: {version:8, projection:{type:"globe"},
        sky:{"sky-color":initial.space,"horizon-color":initial.space,"fog-color":initial.ocean,
          "atmosphere-blend":["interpolate",["linear"],["zoom"],0,0.35,5,0]},
        sources:{},
        layers:[{id:"ocean",type:"background",paint:{"background-color":initial.ocean}}]}
    });
  } catch (_) {
    status.textContent = "Globe 3D memerlukan browser dengan WebGL.";
    return;
  }
  map.scrollZoom.disable();
  map.addControl(new maplibregl.NavigationControl({visualizePitch:true}));
  const canvas = map.getCanvas();
  canvas.addEventListener("focus", () => map.scrollZoom.enable());
  canvas.addEventListener("blur", () => map.scrollZoom.disable());
  canvas.addEventListener("pointerdown", () => canvas.focus({preventScroll:true}));
  function clearSelection() {
    if (map.getLayer("eco-selected")) map.setFilter("eco-selected", ["==", ["get", "ECO_ID"], -1]);
    if (popup) popup.remove();
    q("eco-selection").textContent = "Pilih wilayah pada globe.";
    q("eco-details").hidden = true;
    q("eco-details").replaceChildren();
  }
  function flyTo(name) {
    clearSelection();
    map.flyTo({...views[name], ...(name==="world"?{zoom:worldZoom()}:{}), bearing:0,pitch:0});
  }
  region.addEventListener("change", () => flyTo(region.value));
  reset.addEventListener("click", () => {region.value="world"; flyTo("world");});
  mode.addEventListener("change", () => {
    map.setPaintProperty("eco-fill", "fill-color", colorExpression());
    q("eco-legend-text").replaceChildren();
    const label = document.createElement("strong");
    label.textContent = mode.value==="biome" ? "Warna: bioma" : "Warna: ekoregion";
    q("eco-legend-text").append(label, " · garis: batas ekoregion.");
    q("eco-biome-legend").open = mode.value==="biome";
  });
  function resizeStage() {
    const next = worldZoom();
    const wasFitted = region.value === "world" && Math.abs(map.getZoom()-fittedZoom)<0.08;
    map.resize();
    if (wasFitted && Math.abs(next-fittedZoom)>0.001) map.jumpTo({zoom:next});
    fittedZoom = next;
  }
  if (window.ResizeObserver) new ResizeObserver(resizeStage).observe(stage);
  else window.addEventListener("resize", resizeStage);
  new MutationObserver(() => {
    if (!map.getLayer("ocean")) return;
    const next = palette();
    map.setPaintProperty("ocean","background-color",next.ocean);
    if (map.getLayer("eco-line")) map.setPaintProperty("eco-line","line-color",next.line);
    map.setSky({...map.getSky(),"sky-color":next.space,"horizon-color":next.space,"fog-color":next.ocean});
  }).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
  map.on("error", event => {
    if (event.sourceId==="ecoregions" || !map.getLayer("eco-fill")) {
      failed = true;
      status.textContent = "Data globe gagal dimuat. Coba muat ulang halaman.";
    }
  });

  async function openArchive() {
    const remote = new pmtiles.PMTiles(archiveUrl);
    try { await remote.getMetadata(); return remote; }
    catch (_) {
      // Static hosts without byte range support: fetch once, then read locally.
      const response = await fetch(archiveUrl);
      if (!response.ok) throw new Error("HTTP " + response.status);
      const file = new File([await response.blob()], "resolve-ecoregions-2017.pmtiles");
      const local = new pmtiles.PMTiles(new pmtiles.FileSource(file));
      await local.getMetadata();
      return local;
    }
  }
  function propertyRows(p) {
    return [["ID", p.ECO_ID], ["Bioma", p.BIOME_NAME==="N/A"?"—":p.BIOME_NAME], ["Realm", p.REALM==="N/A"?"—":p.REALM]];
  }
  function renderRows(dl, properties) {
    for (const [label,value] of propertyRows(properties)) {
      const dt=document.createElement("dt"), dd=document.createElement("dd");
      dt.textContent=label;dd.textContent=String(value ?? "—");dl.append(dt,dd);
    }
  }
  function selectFeature(event) {
    const hit=map.queryRenderedFeatures(event.point,{layers:["eco-fill"]})[0];
    if (!hit) {clearSelection();return;}
    const p=hit.properties;
    map.setFilter("eco-selected",["==",["get","ECO_ID"],p.ECO_ID]);
    q("eco-selection").textContent=p.ECO_NAME;
    const details=q("eco-details");
    details.replaceChildren();renderRows(details,p);details.hidden=false;
    const content=document.createElement("div"), title=document.createElement("strong"), dl=document.createElement("dl");
    content.className="eco-popup";title.textContent=p.ECO_NAME;renderRows(dl,p);content.append(title,dl);
    if (popup) popup.remove();
    popup=new maplibregl.Popup({maxWidth:"250px"}).setLngLat(event.lngLat).setDOMContent(content).addTo(map);
  }
  map.once("load", async () => {
    region.disabled = reset.disabled = false;
    status.textContent = "Memuat ekoregion…";
    try {
      const archive=await openArchive(), metadata=await archive.getMetadata();
      if (!metadata.vector_layers?.some(layer=>layer.id==="ecoregions")) throw new Error("Missing ecoregions layer");
      protocol.add(archive);
      map.addSource("ecoregions",{type:"vector",url:"pmtiles://"+archive.source.getKey(),
        attribution:'<a href="https://ecoregions.world/">RESOLVE 2017</a>'});
      const layer={"source":"ecoregions","source-layer":"ecoregions"};
      map.addLayer({id:"eco-fill",type:"fill",...layer,paint:{"fill-color":colorExpression(),"fill-antialias":false}});
      map.addLayer({id:"eco-line",type:"line",...layer,paint:{"line-color":palette().line,"line-opacity":0.55,"line-width":["interpolate",["linear"],["zoom"],0,0.4,7,1.1]}});
      map.addLayer({id:"eco-selected",type:"line",...layer,filter:["==",["get","ECO_ID"],-1],paint:{"line-color":"#fff","line-width":2.5}});
      map.on("click",selectFeature);
      map.on("mousemove",event=>{canvas.style.cursor=map.queryRenderedFeatures(event.point,{layers:["eco-fill"]}).length?"pointer":"";});
      mode.disabled=false;
      if (!failed) status.textContent="RESOLVE 2017 · 846 ekoregion";
    } catch(error) {
      status.textContent="Arsip ekoregion gagal dimuat. Coba muat ulang halaman.";
      console.error(error);
    }
  });
})();
