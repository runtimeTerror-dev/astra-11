# The baked pictures of the two sheets, made small for the way.   python -I pictures.py <folder with the pictures> <folder with fighter.json and the edges>
# Reads <sheet>_base.png (colour, sRGB), <sheet>_orm.png (how open, rough, metal), <sheet>_bump.png (slopes, green up) for hull and works, or the
# same in folders called hull and works. Writes <sheet>_base.avif, _orm.avif, _bump.avif and <sheet>_rim.webp: metres to the nearest hard edge / .128,
# a quarter as fine, in steps of 2 mm. The damage starts at the edges, and corners are too far apart to say where they are. A sheet that is not there is left out.
import sys, os, io, time, json
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
Image.MAX_IMAGE_PIXELS = None
src, out = sys.argv[1:3]; wide = json.load(open(os.path.join(out, 'fighter.json')))['sheet']; done = 0
QUALITY = dict(base=75, orm=80, bump=90); HALF = ('orm',) # half as fine as it came. Compared in the page at 2560 x 1600 from 8 m, from 1 m and from the seat: nobody sees it, and it was the heaviest of all
def slopes(im): v = np.asarray(im)[:, :, :2].astype(np.float32) / 127.5 - 1; return np.dstack([v, np.sqrt(np.clip(1 - (v ** 2).sum(2), 0, 1))])
for i, sheet in enumerate(('hull', 'works')):
    find = lambda k: next((p for p in (os.path.join(src, '%s_%s.png' % (sheet, k)), os.path.join(src, sheet, k + '.png')) if os.path.exists(p)), None); have = {k: find(k) for k in QUALITY}
    if not any(have.values()): print('%-6s no pictures, the page makes its look' % sheet); continue
    if not all(have.values()): raise SystemExit('%s: %s is missing' % (sheet, ', '.join(k for k in have if not have[k])))
    if not wide[i]: raise SystemExit('%s: there are pictures, but nothing in the model lies on this sheet' % sheet)
    size = {Image.open(p).size for p in have.values()}
    if len(size) != 1 or len(set(*size)) != 1 or bin(next(iter(size))[0]).count('1') != 1: raise SystemExit('%s: the pictures have to be square, alike and a power of two wide, they are %s' % (sheet, sorted(size)))
    N = next(iter(size))[0]
    for k, q in QUALITY.items():
        t = time.time(); im = Image.open(have[k]).convert('RGB'); im = im.resize((N // 2, N // 2), Image.BOX) if k in HALF else im
        if k == 'bump': a = np.asarray(im).copy(); a[..., 2] = 0; im = Image.fromarray(a) # the page works the third one out
        b = io.BytesIO(); im.save(b, 'AVIF', quality=q, speed=5, subsampling='4:4:4'); open(os.path.join(out, '%s_%s.avif' % (sheet, k)), 'wb').write(b.getvalue()); back = Image.open(io.BytesIO(b.getvalue())).convert('RGB')
        if k == 'bump': u, v = slopes(im), slopes(back); w = np.degrees(np.arccos(np.clip((u * v).sum(2) / np.maximum(1e-6, np.linalg.norm(u, axis=2) * np.linalg.norm(v, axis=2)), -1, 1))); lost = '%.2f degrees off, %.2f at most in 99 of 100' % (w.mean(), np.percentile(w, 99))
        else: d = (np.asarray(im, np.int16) - np.asarray(back, np.int16)).astype(np.float32); lost = '%.1f dB' % (10 * np.log10(255 ** 2 / max(1e-9, float((d * d).mean()))))
        print('%-6s %-5s %d px  %6d KB  %s  %.1f s' % (sheet, k, im.width, len(b.getvalue()) >> 10, lost, time.time() - t), flush=True); done += len(b.getvalue())
    # Is it paint without light in it? Only what lies on the sheet counts, the rest is black.
    s = max(1, N // 1024); c, o = (np.asarray(Image.open(have[k]).convert('RGB').resize((N // s, N // s), Image.BOX), np.float32).reshape(-1, 3) / 255 for k in ('base', 'orm')); c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92) @ [.2126, .7152, .0722]
    for name, w, most in (('paint', (o[:, 2] < .5) & (c > .002), .50), ('metal', o[:, 2] >= .5, .80)):
        if w.sum() > 99: p = np.percentile(c[w], [1, 50, 99]); print('%-6s %s  %.3f to %.3f, half of it under %.3f%s' % (sheet, name, p[0], p[2], p[1], '   hm   brighter than %.2f: is there light in it?' % most if p[2] > 1.05 * most else ''))
    m = Image.new('1', (N, N), 1); d = ImageDraw.Draw(m)
    for a in np.load(os.path.join(out, 'fighter_edges%d.npy' % (i + 1))) * N: d.line([tuple(a[:2] - .5), tuple(a[2:] - .5)], fill=0)
    k = max(1, N // 1024); r = distance_transform_edt(np.asarray(m)).astype(np.float32) * (wide[i] / N) / .128; r = r.reshape(N // k, k, N // k, k).mean((1, 3)); f = os.path.join(out, sheet + '_rim.webp')
    Image.fromarray(np.minimum(np.round(np.clip(r, 0, 1) * 64) * 4, 255).astype(np.uint8)).save(f, 'WEBP', lossless=True, quality=100, method=6); done += os.path.getsize(f); print('%-6s rim   %d px  %6d KB' % (sheet, N // k, os.path.getsize(f) >> 10))
if done: print('%.1f MB in all' % (done / 1e6))
