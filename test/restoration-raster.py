"""Regression for official raster's untagged IEEE NaN mask."""
import importlib.util
from pathlib import Path
import numpy as np
from osgeo import gdal, osr

spec = importlib.util.spec_from_file_location("build_restoration", Path(__file__).resolve().parents[1] / "scripts/build-restoration.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)
gdal.UseExceptions()
ds = gdal.GetDriverByName("MEM").Create("", 4, 4, 1, gdal.GDT_Float32)
ds.SetGeoTransform((0, 1, 0, 4, 0, -1))
srs = osr.SpatialReference()
srs.ImportFromEPSG(4326)
ds.SetProjection(srs.ExportToWkt())
ds.GetRasterBand(1).WriteArray(np.array([
    [np.nan, 20, np.nan, np.nan],
    [40, np.nan, np.nan, np.nan],
    [0, 10, 50, 100],
    [20, 30, np.nan, 50]
], dtype=np.float32))
assert ds.GetRasterBand(1).GetNoDataValue() is None
actual = build.warp_grid(ds, (0, 0, 4, 4), 2, 2).ReadAsArray()
np.testing.assert_allclose(actual, [[30, build.NODATA], [15, 200/3]], rtol=1e-6)
print("PASS: NaN excluded before averaging; all-NaN cell remains missing; finite zero retained")
