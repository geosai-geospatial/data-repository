"""Build a display-resolution RESOLVE Ecoregions 2017 PMTiles archive."""
import argparse
import json
import re
import shutil
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

from osgeo import gdal, ogr

SOURCE = "https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/Resolve_Ecoregions/FeatureServer/0/query"
FIELDS = "ECO_ID,ECO_NAME,BIOME_NUM,BIOME_NAME,REALM,COLOR,COLOR_BIO"
QUERY = {"where": "1=1", "outFields": FIELDS, "returnGeometry": "true",
         "outSR": "4326", "maxAllowableOffset": "0.04", "geometryPrecision": "4",
         "f": "geojson"}


def validate(path):
    data = json.loads(path.read_text())
    if data.get("type") != "FeatureCollection" or data.get("exceededTransferLimit"):
        raise ValueError("Incomplete ecoregions response")
    features = data["features"]
    ids = set()
    for feature in features:
        p = feature["properties"]
        if not feature.get("geometry") or feature["geometry"]["type"] not in ("Polygon", "MultiPolygon"):
            raise ValueError(f"Missing polygon: {p}")
        if set(FIELDS.split(",")) - p.keys() or not all(re.fullmatch(r"#[0-9a-fA-F]{6}", p[c]) for c in ("COLOR", "COLOR_BIO")):
            raise ValueError(f"Unexpected attributes: {p}")
        ids.add(p["ECO_ID"])
    # The service contains 846 named ecoregions plus one Rock and Ice feature.
    if len(features) != 847 or len(ids) != 847 or 0 not in ids:
        raise ValueError(f"Expected 846 ecoregions + Rock and Ice; got {len(features)} rows / {len(ids)} IDs")


def polygon_parts(geometry):
    if geometry is None or geometry.IsEmpty():
        return
    if geometry.GetGeometryName() == "POLYGON":
        yield geometry
    elif geometry.GetGeometryName() in ("MULTIPOLYGON", "GEOMETRYCOLLECTION"):
        for i in range(geometry.GetGeometryCount()):
            yield from polygon_parts(geometry.GetGeometryRef(i))


def stage_polygons(source, staged):
    original = gdal.OpenEx(str(source), gdal.OF_VECTOR)
    input_layer = original.GetLayer(0)
    output = ogr.GetDriverByName("GPKG").CreateDataSource(str(staged))
    layer = output.CreateLayer("ecoregions", input_layer.GetSpatialRef(), ogr.wkbMultiPolygon)
    for field in input_layer.schema:
        if field.GetName() in FIELDS.split(","):
            layer.CreateField(field)
    output.StartTransaction()
    for feature in input_layer:
        geometry = feature.GetGeometryRef()
        if not geometry.IsValid():
            # Retain just polygon components when repair also returns lines/points.
            for options in (["METHOD=STRUCTURE", "KEEP_COLLAPSED=NO"], ["METHOD=LINEWORK"]):
                try:
                    repaired = geometry.MakeValid(options)
                except RuntimeError:
                    continue
                if repaired is not None and any(polygon_parts(repaired)):
                    geometry = repaired
                    break
        boundary = ogr.Geometry(ogr.wkbMultiPolygon)
        for polygon in polygon_parts(geometry):
            boundary.AddGeometry(polygon)
        if boundary.IsEmpty() or not boundary.IsValid():
            raise ValueError(f"Unrepairable polygon: {feature.GetField('ECO_ID')}")
        row = ogr.Feature(layer.GetLayerDefn())
        for field in FIELDS.split(","):
            row.SetField(field, feature.GetField(field))
        row.SetGeometry(boundary)
        layer.CreateFeature(row)
    output.CommitTransaction()
    if layer.GetFeatureCount() != 847:
        raise ValueError("Unexpected feature count after geometry repair")
    layer = None
    output = None


def build(output, local_input=None):
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="ecoregions-", dir=output.parent) as folder:
        folder = Path(folder)
        source = local_input or folder / "source.geojson"
        if local_input is None:
            url = SOURCE + "?" + urllib.parse.urlencode(QUERY)
            with urllib.request.urlopen(url, timeout=180) as response, source.open("wb") as target:
                shutil.copyfileobj(response, target)
        validate(source)
        staged = folder / "ecoregions.gpkg"
        stage_polygons(source, staged)
        archive = folder / output.name
        result = gdal.VectorTranslate(str(archive), str(staged), format="PMTiles",
            layers=["ecoregions"], datasetCreationOptions=[
                "NAME=RESOLVE Ecoregions 2017", "MINZOOM=0", "MAXZOOM=7",
                "SIMPLIFICATION=1", "SIMPLIFICATION_MAX_ZOOM=1", "MAX_SIZE=2000000"])
        result = None
        check = gdal.OpenEx(str(archive), gdal.OF_VECTOR, open_options=["ZOOM_LEVEL=0"])
        layer = check.GetLayerByName("ecoregions")
        if layer is None or layer.GetFeatureCount() == 0:
            raise ValueError("Empty global tile")
        layer = None
        check = None
        archive.replace(output)
        print(f"846 ecoregions + Rock and Ice · {output.stat().st_size:,} bytes", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--input", type=Path, help="Previously downloaded display GeoJSON")
    args = parser.parse_args()
    gdal.UseExceptions()
    build(args.output, args.input)
