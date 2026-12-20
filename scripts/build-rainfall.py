#!/usr/bin/env python3
"""Pack the NASA ready-made annual climatology without resampling or annualizing."""
import argparse
import gzip
import hashlib
import pathlib
import tempfile
import subprocess
import zipfile

import numpy as np
from osgeo import gdal

URL = "https://gpm.nasa.gov/sites/default/files/data/climatologies/2024/IMERG-Final.CLIM.200006-202305.V07B.tif.zip"
SHA256 = "566b170c0aa76d60671167c904be87267d974afd5e154dff1985bb9c0f91796e"
TIFF = "IMERG-Final.CLIM.200006-202305.V07B.tif"
SHAPE = (1800, 3600)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--zip", type=pathlib.Path, help="Optional local copy of the NASA ZIP")
    p.add_argument("--output", type=pathlib.Path, required=True)
    args = p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        root = pathlib.Path(tmp)
        source = args.zip or root / "source.zip"
        if not args.zip:
            subprocess.run(["curl", "--fail", "--location", "--retry", "4", "--retry-delay", "2", "--max-time", "180", "--output", str(source), URL], check=True)
        if hashlib.sha256(source.read_bytes()).hexdigest() != SHA256:
            raise ValueError("Unexpected NASA ZIP checksum")
        with zipfile.ZipFile(source) as z:
            (root / TIFF).write_bytes(z.read(TIFF))
        gdal.UseExceptions()
        ds = gdal.Open(str(root / TIFF))
        if (ds.RasterYSize, ds.RasterXSize, ds.RasterCount) != (*SHAPE, 1):
            raise ValueError("Unexpected IMERG dimensions")
        if not np.allclose(ds.GetGeoTransform(), (-180, .1, 0, 90, 0, -.1), rtol=0, atol=1e-7):
            raise ValueError("Unexpected IMERG geotransform")
        if ds.GetSpatialRef().GetAuthorityCode(None) != "4326":
            raise ValueError("Unexpected IMERG CRS")
        data = ds.ReadAsArray()
        valid = np.isfinite(data) & (data >= 0)
        if valid.mean() < .9 or data[valid].max() >= 65534 or data[valid].max() < 5000:
            raise ValueError("Unexpected annual precipitation range or coverage")
        packed = np.full(SHAPE, 65535, dtype="<u2")
        packed[valid] = np.rint(data[valid]).astype("<u2")
        # Preserve original pixel orientation and distinguish missing data from zero.
        args.output.parent.mkdir(parents=True, exist_ok=True)
        payload = packed.tobytes()
        compressed = gzip.compress(payload, compresslevel=6, mtime=0)
        assert gzip.decompress(compressed) == payload
        args.output.write_bytes(compressed)
        print(f"Valid: {valid.mean():.2%}; min/max: {data[valid].min():.1f}/{data[valid].max():.1f} mm/year; {len(compressed):,} bytes")
        for name, lat, lon in [("Amazon", -3, -60), ("Sahara", 24, 20), ("Bali", -8.65, 115.2)]:
            print(name, packed[int((90-lat)*10), int((lon+180)*10)], "mm/year")


if __name__ == "__main__":
    main()
