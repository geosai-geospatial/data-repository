"""Build the GeoSAI carbon-project vector archive from GeoPackage or GeoParquet."""

import argparse
import hashlib
import shutil
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from osgeo import gdal, ogr, osr

SOURCE = "https://zenodo.org/records/11459391"
FILES = {
    "africa.gpkg": "2439862b32fbc970216a297e059a0807",
    "asia.gpkg": "aca320949f0619dcc0a891ab969c0f1e",
    "europe.gpkg": "62072c662a9e0d95a22f007977a65a91",
    "north_america.gpkg": "f041c5b148b0a8bdae7a31b8a43e43d7",
    "oceania.gpkg": "b35ed71dd5b9dc08aec21afe77cd0bae",
    "south_america.gpkg": "4871b166c0b3e246ce7d6af4df36b28e",
}
FIELDS = {
    "project_id": ("projectid", "projid", "id"),
    "name": ("projectname", "projname", "name"),
    "category": ("projecttype", "projtype", "category", "type"),
    "country": ("country",),
    "registry": ("registryname", "registry"),
    "methodology": ("methodology",),
}


def normalized(text):
    return "".join(char for char in text.lower() if char.isalnum())


def download_files(folder):
    def download(entry):
        filename, checksum = entry
        path = folder / filename
        print(f"Downloading {filename}", flush=True)
        request = urllib.request.Request(f"{SOURCE}/files/{filename}?download=1")
        with urllib.request.urlopen(request, timeout=90) as remote, path.open("wb") as local:
            shutil.copyfileobj(remote, local)
        with path.open("rb") as local:
            if hashlib.file_digest(local, "md5").hexdigest() != checksum:
                raise ValueError(f"Checksum mismatch for {filename}")
        return path

    with ThreadPoolExecutor(max_workers=len(FILES)) as pool:
        yield from pool.map(download, FILES.items())


def add_feature(layer, geometry, properties):
    feature = ogr.Feature(layer.GetLayerDefn())
    feature.SetGeometry(geometry)
    for key, value in properties.items():
        feature.SetField(key, value)
    layer.CreateFeature(feature)


def polygon_parts(geometry):
    if geometry is None or geometry.IsEmpty():
        return
    kind = geometry.GetGeometryName()
    if kind == "POLYGON":
        yield geometry
    elif kind in ("MULTIPOLYGON", "GEOMETRYCOLLECTION"):
        for index in range(geometry.GetGeometryCount()):
            yield from polygon_parts(geometry.GetGeometryRef(index))


def repair_boundary(geometry):
    if geometry.IsValid():
        return ogr.ForceToMultiPolygon(geometry.Clone())
    for options in (["METHOD=STRUCTURE", "KEEP_COLLAPSED=NO"], ["METHOD=LINEWORK"]):
        try:
            repaired = geometry.MakeValid(options)
        except RuntimeError:
            continue
        boundary = ogr.Geometry(ogr.wkbMultiPolygon)
        for polygon in polygon_parts(repaired):
            boundary.AddGeometry(polygon)
        if not boundary.IsEmpty():
            return boundary
    return None


def approximate_location(geometry):
    min_x, max_x, min_y, max_y = geometry.GetEnvelope()
    point = ogr.Geometry(ogr.wkbPoint)
    point.AddPoint_2D((min_x + max_x) / 2, (min_y + max_y) / 2)
    return point


def populate(inputs, staged):
    wgs84 = osr.SpatialReference()
    wgs84.ImportFromEPSG(4326)
    wgs84.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    dataset = ogr.GetDriverByName("GPKG").CreateDataSource(str(staged))
    locations = dataset.CreateLayer("locations", wgs84, ogr.wkbPoint)
    boundaries = dataset.CreateLayer("boundaries", wgs84, ogr.wkbMultiPolygon)
    for layer in (locations, boundaries):
        for field in (*FIELDS, "geometry_kind"):
            layer.CreateField(ogr.FieldDefn(field, ogr.OFTString))

    dataset.StartTransaction()
    for path in inputs:
        source = gdal.OpenEx(str(path), gdal.OF_VECTOR)
        for index in range(source.GetLayerCount()):
            layer = source.GetLayer(index)
            if not layer.GetLayerDefn().GetGeomFieldCount():
                continue
            columns = {normalized(field.GetName()): field.GetName() for field in layer.schema}
            field_map = {
                field: next((columns[alias] for alias in aliases if alias in columns), None)
                for field, aliases in FIELDS.items()
            }
            if not field_map["project_id"] and not field_map["name"]:
                raise ValueError(f"Unrecognized project fields in {path.name}/{layer.GetName()}: {list(columns)}")
            crs = layer.GetSpatialRef()
            if crs is None:
                raise ValueError(f"Missing CRS in {path.name}/{layer.GetName()}")
            crs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
            transform = osr.CoordinateTransformation(crs, wgs84)
            for feature in layer:
                geometry = feature.GetGeometryRef()
                if geometry is None or geometry.IsEmpty():
                    continue
                geometry = geometry.Clone()
                geometry.FlattenTo2D()
                geometry.Transform(transform)
                geometry_type = geometry.GetGeometryName()
                props = {
                    field: feature.GetFieldAsString(column).strip()
                    for field, column in field_map.items()
                    if column and feature.IsFieldSetAndNotNull(column)
                }
                if geometry_type in ("POLYGON", "MULTIPOLYGON"):
                    boundary = repair_boundary(geometry)
                    if boundary is None:
                        props["geometry_kind"] = "point"
                        add_feature(locations, approximate_location(geometry), props)
                        print(f"Using an approximate location for unrecoverable boundary: {props}", flush=True)
                        continue
                    props["geometry_kind"] = "boundary"
                    point = boundary.PointOnSurface()
                    if point.IsEmpty():
                        point = approximate_location(boundary)
                    add_feature(locations, point, props)
                    add_feature(boundaries, boundary, props)
                elif geometry_type in ("POINT", "MULTIPOINT"):
                    props["geometry_kind"] = "point"
                    points = [geometry] if geometry_type == "POINT" else [
                        geometry.GetGeometryRef(index) for index in range(geometry.GetGeometryCount())
                    ]
                    for point in points:
                        add_feature(locations, point, props)
                else:
                    props["geometry_kind"] = "point"
                    add_feature(locations, approximate_location(geometry), props)
                    print(f"Using an approximate location for {geometry_type}: {props}", flush=True)
        print(f"Processed {path.name}", flush=True)

    dataset.CommitTransaction()
    counts = (locations.GetFeatureCount(), boundaries.GetFeatureCount())
    dataset = None
    if not counts[0]:
        raise ValueError("No project locations were imported")
    return counts


def build(output, inputs, fetch):
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="carbon-input-") as scratch, tempfile.TemporaryDirectory(
        prefix="carbon-output-", dir=output.parent
    ) as destination:
        scratch = Path(scratch)
        archive = Path(destination) / output.name
        staged = scratch / "projects.gpkg"
        locations, boundaries = populate(download_files(scratch) if fetch else inputs, staged)
        layers = ["locations", "boundaries"] if boundaries else ["locations"]
        result = gdal.VectorTranslate(
            str(archive),
            str(staged),
            format="PMTiles",
            layers=layers,
            datasetCreationOptions=[
                "NAME=GeoSAI Carbon Projects",
                "MINZOOM=0",
                "MAXZOOM=11",
                "SIMPLIFICATION=2",
                "SIMPLIFICATION_MAX_ZOOM=1",
                'CONF={"boundaries":{"minzoom":3}}',
            ],
        )
        result = None
        check = gdal.OpenEx(str(archive), gdal.OF_VECTOR)
        if {check.GetLayer(index).GetName() for index in range(check.GetLayerCount())} != set(layers):
            raise ValueError("PMTiles archive is missing a vector layer")
        check = None
        archive.replace(output)
        print(f"{locations} locations, {boundaries} boundaries, {output.stat().st_size:,} bytes", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--zenodo", action="store_true", help="Download and verify all six files from Zenodo v1")
    parser.add_argument("inputs", nargs="*", type=Path)
    args = parser.parse_args()
    if args.output.suffix.lower() != ".pmtiles" or args.zenodo == bool(args.inputs):
        parser.error("Provide a .pmtiles output and either --zenodo or local GeoPackage/GeoParquet input files")
    gdal.UseExceptions()
    ogr.UseExceptions()
    if gdal.GetDriverByName("PMTiles") is None:
        raise RuntimeError("This GDAL build does not include the PMTiles driver")
    build(args.output, args.inputs, args.zenodo)


if __name__ == "__main__":
    main()
