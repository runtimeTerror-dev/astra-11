# Makes the .bin small: what is finer than anybody can see is rounded off, then differences from corner to corner, bytes sorted by weight, then
# deflate. The page undoes it with DecompressionStream('deflate-raw').
# python -I pack.py <folder> <name>     reads <name>.bin and .json, writes <name>.pack
import sys, os, json, zlib, time
import numpy as np
# In steps of the .bin: normals to a thirtieth of a degree, the direction of the grain to one degree, places on the sheets to an eighth of a point of
# 4 mm, the measure of the fine patterns to half a millimetre. What lies along an axis stays there exactly.
ROUND = dict(normal=16, tangent=4, sheet=4, metres=2)
def rounded(x, k):
    i = np.iinfo(x.dtype); y = np.round(x / k) * k; far = np.abs(x.astype(np.int64)) >= i.max - k // 2
    return np.where(far, x, np.clip(y, i.min, i.max)).astype(x.dtype)
folder, name = sys.argv[1:3]; j = json.load(open('%s/%s.json' % (folder, name))); b = open('%s/%s.bin' % (folder, name), 'rb').read(); t0 = time.time(); raw = 0; out = []; c = zlib.compressobj(9, zlib.DEFLATED, -15)
for k, s in j['streams'].items():
    x = np.frombuffer(b, s['type'], s['wide'] * s['count'], s['at']).reshape(s['count'], s['wide'])
    if k in ROUND: x = rounded(x, ROUND[k])
    if k == 'index': x = x.reshape(-1, 1)
    w = x.dtype.itemsize; u = x.astype(np.int64); d = np.diff(u, axis=0, prepend=np.zeros((1, u.shape[1]), np.int64)); m = 1 << 8 * w; z = d % m; z = np.where(z >= m // 2, 2 * (m - z) - 1, 2 * z).astype('<u%d' % w)
    y = z.T.copy().view(np.uint8).reshape(z.shape[1], -1, w).transpose(0, 2, 1).tobytes(); raw += len(y); out.append(c.compress(y) + c.flush(zlib.Z_SYNC_FLUSH)); print('%-8s %-6s x%d  %8d -> %8d' % (k, s['type'], s['wide'], len(y), len(out[-1])))
p = b''.join(out) + c.flush(); open('%s/%s.pack' % (folder, name), 'wb').write(p)
print('all %d -> %d (%.1f %%), json deflated %d, %.1f s' % (raw, len(p), 100 * len(p) / raw, len(zlib.compress(open('%s/%s.json' % (folder, name), 'rb').read(), 9)), time.time() - t0))
