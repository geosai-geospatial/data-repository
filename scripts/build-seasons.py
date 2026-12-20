#!/usr/bin/env python3
"""Pack the 1991–2020 Köppen–Geiger land climate classes for GeoSAI."""
import argparse
import gzip
import hashlib
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from osgeo import gdal

URL = "https://data.naturalcapitalalliance.stanford.edu/download/global/koppen_geiger_climatezones/koppen_geiger_climatezones_1991_2020_1km.tif"
SHA256 = "3b5a7ddda98e501d7045a7dc35951d22b486630aee4ac015dde04e0d1216a9d0"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--tif", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        source = args.tif or Path(tmp) / "koppen.tif"
        if not args.tif:
            subprocess.run(["curl", "--fail", "--location", "--retry", "4",
                            "--retry-delay", "2", "--max-time", "180",
                            "--output", str(source), URL], check=True)
        if hashlib.sha256(source.read_bytes()).hexdigest() != SHA256:
            raise ValueError("Unexpected source checksum")
        gdal.UseExceptions()
        ds = gdal.Open(str(source))
        if (ds.RasterXSize, ds.RasterYSize, ds.RasterCount) != (43200, 21600, 1):
            raise ValueError("Unexpected source raster dimensions")
        if ds.GetSpatialRef().GetAuthorityCode(None) != "4326":
            raise ValueError("Unexpected source CRS")
        if not np.allclose(ds.GetGeoTransform(), (-180, 1/120, 0, 90, 0, -1/120), atol=1e-8):
            raise ValueError("Unexpected source geotransform")
        if ds.GetRasterBand(1).GetNoDataValue() != 0:
            raise ValueError("Unexpected no-data value")
        # Categorical nearest neighbour, never interpolate numeric class IDs.
        out = gdal.Translate("", ds, format="MEM", width=3600, height=1800,
                             resampleAlg="nearest", overviewLevel="NONE")
        data = out.ReadAsArray().astype(np.uint8)
        if data.shape != (1800, 3600) or set(np.unique(data)) != set(range(31)):
            raise ValueError("Unexpected output shape or missing climate classes")
        coverage = (data != 0).mean()
        if not .25 < coverage < .4:
            raise ValueError("Unexpected land grid-cell coverage")
        def sample(lat, lon):
            return int(data[int((90-lat)*10), int((lon+180)*10)])
        for label, lat, lon, expected in [
            ("Java", -7.5, 112.5, {1, 2, 3}),
            ("London", 51.5, -.12, {15}),
            ("Sahara", 24, 20, {4}),
            ("Antarctica", -85, 0, {30}),
            ("Pacific", 0, -145, {0}),
        ]:
            value = sample(lat, lon)
            if value not in expected:
                raise ValueError(f"{label}: unexpected climate class {value}")
            print(label, value)
        payload = data.tobytes()
        packed = gzip.compress(payload, compresslevel=6, mtime=0)
        assert gzip.decompress(packed) == payload
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(packed)
        print(f"0.1 degree grid, {coverage:.2%} nonzero grid cells, all 30 classes, {len(packed):,} bytes")


if __name__ == "__main__":
    main()
