#!/usr/bin/env python3
"""Build a sparse, educational overview of Meta/WRI CHM v1 using public S3 byte ranges.

Never download the 60 TB dataset. Group indexed z9 tiles into z7 cells,
choose one source tile per cell, sample three scanlines, and display that
sample mean within the indexed z9 footprint. This is not a cell-wide mean.
"""
import argparse
import concurrent.futures
import gzip
import http.client
import os
import json
import pathlib
import struct
import time
import threading
import urllib.request
import zlib

BASE = "https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/"
SOURCE_Z, SAMPLE_Z = 9, 7
SIZE = 1 << SOURCE_Z
NODATA = 65535
ROWS = (16384, 32768, 49152)
COLS = tuple(range(256, 65536, 512))
LOCAL = threading.local()
HOST = "dataforgood-fb-data.s3.amazonaws.com"
PREFIX = "/forests/v1/alsgedi_global_v6_float/"


def request(name, start=None, length=None):
    headers = {"User-Agent": "GeoSAI-canopy-overview/1.0"}
    if start is not None:
        headers["Range"] = f"bytes={start}-{start + length - 1}"
    for attempt in range(4):
        try:
            # Reuse one connection per worker on Actions. Honor proxy settings
            # in local environments, using urllib for the proxied requests.
            if urllib.request.getproxies().get("https"):
                with urllib.request.urlopen(urllib.request.Request(BASE + name, headers=headers), timeout=30) as r:
                    status, content_range = r.status, r.headers.get("Content-Range", "")
                    data = r.read() if start is None else r.read(length + 1)
            else:
                if not getattr(LOCAL, "connection", None):
                    LOCAL.connection = http.client.HTTPSConnection(HOST, timeout=30)
                LOCAL.connection.request("GET", PREFIX + name, headers=headers)
                r = LOCAL.connection.getresponse()
                status, content_range = r.status, r.getheader("Content-Range", "")
                data = r.read() if start is None else r.read(length + 1)
                if not r.isclosed():
                    LOCAL.connection.close()
                    LOCAL.connection = None
            if start is None:
                if status != 200:
                    raise ValueError(f"HTTP {status}")
                return data
            expected = f"bytes {start}-{start + length - 1}/"
            if status != 206 or not content_range.startswith(expected):
                raise ValueError("Server did not honor byte range")
            if len(data) != length:
                raise ValueError("Short or oversized range")
            return data
        except (OSError, ValueError, http.client.HTTPException):
            if getattr(LOCAL, "connection", None):
                LOCAL.connection.close()
                LOCAL.connection = None
            if attempt == 3:
                raise
            time.sleep(0.5 * 2 ** attempt)



def xy(key):
    if len(key) != SOURCE_Z or any(c not in "0123" for c in key):
        raise ValueError(f"Invalid tile key: {key}")
    x = y = 0
    for c in key:
        x, y = x * 2 + (int(c) & 1), y * 2 + (int(c) >> 1)
    return x, y


def select_tiles(keys):
    groups = {}
    for key in keys:
        x, y = xy(key)
        groups.setdefault(key[:SAMPLE_Z], []).append((key, x, y))
    # Representative tile closest to the centre of the parent, with a
    # deterministic tie break. Coastal groups may have just one source tile.
    return {parent: (min(group, key=lambda p: ((p[1] % 4 - 1.5)**2 +
                                               (p[2] % 4 - 1.5)**2, p[0]))[0], group)
            for parent, group in groups.items()}


def sample_tile(key, fetch=request):
    name = "chm/" + key + ".tif"
    head = fetch(name, 0, 4096)
    endian = {"II": "<", "MM": ">"}[head[:2].decode("ascii")]
    u = lambda fmt, data, offset=0: struct.unpack_from(endian + fmt, data, offset)[0]
    version = u("H", head, 2)
    if version == 43 and u("H", head, 4) == 8:
        offset, count_size, entry_size, fmt = u("Q", head, 8), 8, 20, "HHQQ"
    elif version == 42:
        offset, count_size, entry_size, fmt = u("I", head, 4), 2, 12, "HHII"
    else:
        raise ValueError("Invalid TIFF")
    n = u("Q" if count_size == 8 else "H", head, offset)
    if offset + count_size + n * entry_size > len(head):
        raise ValueError("Unexpected TIFF IFD")
    tags = {}
    for i in range(n):
        p = offset + count_size + entry_size * i
        tag, kind, count, value = struct.unpack_from(endian + fmt, head, p)
        # Inline SHORT values for big-endian files are left aligned.
        if count == 1 and kind in (3, 4):
            value = u("H" if kind == 3 else "I", head, p + (12 if version == 43 else 8))
        tags[tag] = kind, count, value
    def val(tag, default=None):
        return tags[tag][2] if tag in tags else default
    if (val(256), val(257), val(258), val(277, 1), val(278), val(339, 1)) != (65536, 65536, 8, 1, 1, 1):
        raise ValueError("Unexpected source dimensions or strip layout")
    if val(259) not in (8, 32946, 1) or val(317, 1) not in (1, 2):
        raise ValueError("Unsupported compression/predictor")
    def strip_entry(tag, row):
        kind, count, offset = tags[tag]
        fmt = {3: "H", 4: "I", 16: "Q"}[kind]
        size = struct.calcsize(fmt)
        if count != 65536:
            raise ValueError("Unexpected strip count")
        start = offset + size * row
        chunk = head[start:start+size] if start + size <= len(head) else fetch(name, start, size)
        return u(fmt, chunk)
    values = []
    for row in ROWS:
        offset, count = strip_entry(273, row), strip_entry(279, row)
        if not 0 < count <= 131072:
            raise ValueError("Unexpected compressed strip length")
        raw = fetch(name, offset, count)
        raw = zlib.decompress(raw) if val(259) != 1 else raw
        if len(raw) != 65536:
            raise ValueError("Unexpected decoded strip length")
        if val(317, 1) == 2:
            # TIFF horizontal predictor: each byte is the difference from
            # its predecessor modulo 256. Only recover selected columns.
            prev, total = 0, 0
            for col in COLS:
                total = (total + sum(raw[prev:col+1])) & 255
                values.append(total)
                prev = col + 1
        else:
            values.extend(raw[col] for col in COLS)
    # v1 source has no explicit TIFF NoData tag: retain raw values, including zero.
    return sum(values) / len(values)


def build(output, workers):
    features = json.loads(request("tiles.geojson"))["features"]
    keys = {f["properties"]["tile"] for f in features}
    if not 50000 < len(keys) < 60000:
        raise ValueError(f"Unexpected v1 source index size: {len(keys)}")
    groups = select_tiles(keys)
    print(f"{len(keys)} indexed tiles; {len(groups)} z{SAMPLE_Z} sample cells", flush=True)
    grid = [NODATA] * (SIZE * SIZE)
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        jobs = {pool.submit(sample_tile, source): (source, tiles) for source, tiles in groups.values()}
        for i, future in enumerate(concurrent.futures.as_completed(jobs), 1):
            source, tiles = jobs[future]
            try:
                mean = future.result()
            except Exception as exc:
                # Fail rather than publish a misleading map with missing samples.
                raise RuntimeError(f"Failed source tile {source}") from exc
            value = round(mean * 10)
            for _, x, y in tiles:
                grid[y * SIZE + x] = value
            if i % 100 == 0 or i == len(jobs):
                print(f"{i}/{len(jobs)} sampled", flush=True)
    valid = [v for v in grid if v != NODATA]
    if len(valid) != len(keys) or max(valid) <= 50 or min(valid) != 0:
        raise ValueError("Invalid coverage or height range")
    payload = struct.pack(f"<{len(grid)}H", *grid)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))
    print(f"{len(valid)} valid footprint cells; range {min(valid)/10:.1f}–{max(valid)/10:.1f} m; file {output.stat().st_size} bytes")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--output", type=pathlib.Path)
    p.add_argument("--workers", type=int, default=24)
    p.add_argument("--probe", help="Sample one real v1 source tile")
    a = p.parse_args()
    if a.probe:
        print(f"{a.probe}: {sample_tile(a.probe):.3f} m sample mean")
    elif a.output:
        build(a.output, a.workers)
    else:
        p.error("--output or --probe required")
