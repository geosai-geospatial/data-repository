#!/usr/bin/env python3
"""Create an educational 0.05 degree browser grid from the official ETH raster."""
import argparse
import gzip
import hashlib
import pathlib
import subprocess
import tempfile

import numpy as np
from osgeo import gdal

URL = "https://www.research-collection.ethz.ch/server/api/core/bitstreams/77c1863d-b9b0-417e-8e49-d13079fb7825/content"
# Verified against the complete ETH download in Actions run 50681175339.
SHA256 = "507ed19fcf8d14afe7b128e1b701fd7cad704829a5c075bdf5d349fcd27d28a3"
WIDTH, HEIGHT = 7200, 3600
NODATA = -9999

def warp_grid(ds, bounds, width, height):
    # The official float32 source masks pixels with IEEE NaN but has no
    # GDAL NoData metadata. Explicitly exclude these BEFORE averaging.
    return gdal.Warp("", ds, format="MEM", dstSRS="EPSG:4326",
                     outputBounds=bounds, width=width, height=height,
                     resampleAlg="average", outputType=gdal.GDT_Float32,
                     srcNodata=float("nan"), dstNodata=NODATA,
                     multithread=True, warpMemoryLimit=256)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--tif", type=pathlib.Path, help="Local official Restoration_potential.tif")
    p.add_argument("--output", required=True, type=pathlib.Path)
    args = p.parse_args()
    gdal.UseExceptions()
    with tempfile.TemporaryDirectory() as tmp:
        source = args.tif or pathlib.Path(tmp) / "Restoration_potential.tif"
        if not args.tif:
            subprocess.run(["curl", "--fail", "--location", "--retry", "3",
                            "--max-time", "900", "--output", str(source), URL], check=True)
        checksum = hashlib.sha256()
        with source.open("rb") as f:
            for block in iter(lambda: f.read(8 * 1024 * 1024), b""):
                checksum.update(block)
        print("Source SHA256:", checksum.hexdigest(), flush=True)
        if checksum.hexdigest() != SHA256:
            raise ValueError("Official source checksum mismatch")
        ds = gdal.Open(str(source))
        if (ds.RasterXSize, ds.RasterYSize, ds.RasterCount) != (36002, 18002, 1) or not ds.GetProjection():
            raise ValueError("Unexpected source raster dimensions/CRS")
        print("Source size:", ds.RasterXSize, ds.RasterYSize, "transform:", ds.GetGeoTransform(),
              "nodata:", ds.GetRasterBand(1).GetNoDataValue(), flush=True)
        image = warp_grid(ds, (-180, -90, 180, 90), WIDTH, HEIGHT)
        data = image.ReadAsArray()
        valid = np.isfinite(data) & (data != NODATA)
        # Restoration-only product is sparse, not a wall-to-wall total-potential map.
        print(f"Valid coverage after excluding NaN: {valid.mean():.3%}", flush=True)
        if not .01 < valid.mean() < .40:
            raise ValueError("Unexpected restoration-only coverage")
        def sample(lat, lon):
            return data[int((90-lat)*20), int((lon+180)*20)]
        # Independently verified source range samples: western US, Novaya Zemlya,
        # and equatorial Pacific. A valid source cell must survive resampling;
        # open ocean must remain missing rather than be encoded as zero.
        for lat, lon in [(40, -120), (75, 60)]:
            if not 0 < sample(lat, lon) <= 100:
                raise ValueError(f"Expected positive source sample near {lat}, {lon}")
        if sample(0, -150) != NODATA:
            raise ValueError("Open Pacific should remain NoData")
        v = data[valid]
        if v.min() < -0.001 or v.max() > 100.001 or v.max() < 10:
            raise ValueError(f"Expected source in percent, got {v.min()} to {v.max()}")
        packed = np.full((HEIGHT, WIDTH), 255, dtype=np.uint8)
        packed[valid] = np.rint(np.clip(v, 0, 100) * 2).astype(np.uint8)
        payload = packed.tobytes()
        output = gzip.compress(payload, compresslevel=6, mtime=0)
        assert gzip.decompress(output) == payload
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(output)
        print(f"Valid {valid.mean():.2%}; min/max {v.min():.2f}/{v.max():.2f}%; compressed {len(output):,} bytes")
        for name, lat, lon in [("Bali", -8.65, 115.2), ("Amazon", -3, -60), ("Sahara", 24, 20)]:
            val = packed[int((90-lat)*20), int((lon+180)*20)]
            print(name, "nodata" if val == 255 else f"{val/2}%")

if __name__ == "__main__":
    main()
