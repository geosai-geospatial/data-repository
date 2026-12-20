#!/usr/bin/env python3
"""Pack the IFPRI MapSPAM 2020 v2r2 physical-area COG for the static globe."""
import argparse
import gzip
import hashlib
import pathlib
import subprocess
import tempfile

import numpy as np
from osgeo import gdal

URL = "https://digital-atlas.s3.amazonaws.com/cdh/data/mapspam2020-v2r2/cog/spam2020-physical_area-all.tif"
SHA256 = "223237249ebe9aad767b518bee985931eb5f83dde1b53a0f5cfc539708205b8b"
CODES = "whea rice maiz barl mill pmil sorg ocer pota swpo yams cass orts bean chic cowp pige lent opul soyb grou cnut oilp sunf rape sesa ooil sugc sugb cott ofib coff rcof coco teas toba bana plnt citr trof temf toma onio vege rubb rest".split()
W, H = 4320, 2160
NODATA, TRACE = 65535, 65534

def pack(data):
    valid = np.isfinite(data) & (data >= 0)
    result = np.full(data.shape, NODATA, dtype="<u2")
    result[valid] = np.rint(data[valid]).astype("<u2")
    result[valid & (data > 0) & (data < .5)] = TRACE
    return result

def write(path, *arrays):
    raw = b"".join(a.tobytes() for a in arrays)
    compressed = gzip.compress(raw, compresslevel=5, mtime=0)
    assert gzip.decompress(compressed) == raw
    path.write_bytes(compressed)

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--source", type=pathlib.Path)
    p.add_argument("--output", type=pathlib.Path, required=True)
    args = p.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        source = args.source or pathlib.Path(tmp) / "physical.tif"
        if not args.source:
            subprocess.run(["curl", "--fail", "--location", "--retry", "4", "--max-time", "180", "-o", str(source), URL], check=True)
        if hashlib.sha256(source.read_bytes()).hexdigest() != SHA256:
            raise ValueError("MapSPAM COG checksum mismatch")
        gdal.UseExceptions()
        ds = gdal.Open(str(source))
        if (ds.RasterXSize, ds.RasterYSize, ds.RasterCount) != (W, H, len(CODES)):
            raise ValueError("Unexpected grid dimensions")
        if ds.GetSpatialRef().GetAuthorityCode(None) != "4326" or not np.allclose(ds.GetGeoTransform(), (-180, 1/12, 0, 90, 0, -1/12), rtol=0, atol=1e-7):
            raise ValueError("Unexpected grid georeferencing")
        best = np.full((H, W), -1, dtype=np.float32)
        winner = np.full((H, W), 255, dtype=np.uint8)
        for i, code in enumerate(CODES, 1):
            b = ds.GetRasterBand(i)
            if b.GetDescription() != code or b.GetUnitType() != "ha":
                raise ValueError(f"Unexpected band {i}: {b.GetDescription()} {b.GetUnitType()}")
            data = b.ReadAsArray()
            valid = np.isfinite(data) & (data >= 0)
            if not np.any(data > 0) or data[valid].max() >= TRACE - 1:
                raise ValueError(f"Unexpected crop area range: {code}")
            # A valid zero is distinct from missing estimates.
            better = valid & (data > best)
            best[better] = data[better]
            winner[better] = np.where(data[better] > 0, i, 0)
            write(args.output / f"crop-{code}.bin.gz", pack(data))
            print(f"{code}: {np.count_nonzero(data > 0):,} positive cells; max {data[valid].max():.1f} ha", flush=True)
        if np.count_nonzero((winner > 0) & (winner < 255)) < 500000:
            raise ValueError("Unexpectedly sparse global crop coverage")
        write(args.output / "dominant.bin.gz", winner, pack(best))
        print(f"Output: {sum(p.stat().st_size for p in args.output.glob('*.gz')):,} bytes across 47 layers", flush=True)

if __name__ == "__main__":
    main()
