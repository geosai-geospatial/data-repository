"""Offline test for representative tile selection and BigTIFF strip decoding."""
import importlib.util
import pathlib
import struct
import zlib

spec = importlib.util.spec_from_file_location("canopy", pathlib.Path(__file__).parents[1]/"scripts/build-canopy.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert m.xy("000000000") == (0, 0)
assert m.xy("333333333") == (511, 511)
groups = m.select_tiles(["0000000" + x for x in ("00", "03", "33")])
assert groups["0000000"][0] == "000000003"
# Mock a BigTIFF layout matching the public v1 byte/deflate/predictor source.
data = bytearray(4096)
struct.pack_into("<2sHHHQ", data,0,b"II",43,8,0,16)
tags = [(256,4,1,65536),(257,4,1,65536),(258,3,1,8),
        (259,3,1,8),(273,16,65536,500000),(277,3,1,1),
        (278,3,1,1),(279,16,65536,1100000),(317,3,1,2),(339,3,1,1)]
struct.pack_into("<Q",data,16,len(tags))
for i,t in enumerate(tags): struct.pack_into("<HHQQ",data,24+20*i,*t)
# A row of original values 17, 17, ... compressed with horizontal predictor.
raw = zlib.compress(bytes([17])+bytes(65535))
ranges = {(0,4096):bytes(data)}
for i,row in enumerate(m.ROWS):
    pos=2000000+i*10000
    ranges[(500000+row*8,8)] = struct.pack("<Q",pos)
    ranges[(1100000+row*8,8)] = struct.pack("<Q",len(raw))
    ranges[(pos,len(raw))] = raw
assert m.sample_tile("000000000",lambda _,s,n:ranges[(s,n)]) == 17
print("Canopy sampling tests passed")
