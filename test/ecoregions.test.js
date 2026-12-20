const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "../public");
const page = fs.readFileSync(path.join(root, "ecoregions.html"), "utf8");
const script = fs.readFileSync(path.join(root, "assets/js/ecoregions.js"), "utf8");
const style = fs.readFileSync(path.join(root, "assets/css/ecoregions.css"), "utf8");
const app = fs.readFileSync(path.join(root, "assets/js/app.js"), "utf8");

test("ecoregion globe uses shared navigation, theme and all bound controls", () => {
  for (const id of ["site-header", "site-footer", "globe", "eco-status", "eco-mode", "eco-location", "eco-reset", "eco-selection", "eco-details", "eco-legend", "eco-biome-legend", "eco-legend-text"]) {
    assert.ok(page.includes('id="' + id + '"'), id);
  }
  assert.ok(page.includes('data-page="ecoregions"'));
  assert.ok(app.includes('link("ecoregions.html", "Ekoregion 3D", page === "ecoregions")'));
  assert.ok(page.indexOf('assets/js/theme.js') < page.indexOf('assets/css/style.css'));
  assert.doesNotThrow(() => new Function(script));
});

test("ecoregion viewer uses static PMTiles, globe projection and fitted viewport", () => {
  assert.ok(script.includes("resolve-ecoregions-2017.pmtiles"));
  assert.ok(script.includes('projection:{type:"globe"}'));
  assert.ok(script.includes('["get", mode.value === "biome" ? "COLOR_BIO" : "COLOR"]'));
  assert.ok(style.includes("grid-template-rows: auto minmax(0, 1fr) auto"));
  assert.ok(style.includes("100dvh - var(--eco-header-height)"));
});
