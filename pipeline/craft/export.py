# From Blender to the page.   blender -b model.blend --python-exit-code 3 --python export.py -- <folder> <name>
# Writes <name>.bin (corners and triangles, quantised), <name>.json (pieces, joints, sockets, points that touch, where things lie in the .bin)
# and <name>_edges1.npy, <name>_edges2.npy (hard edges on each sheet, for pictures.py). After it sight.mjs has to find out what can be seen of it.
# Runs on the processor alone. make.mjs runs it with all that follows. What the model has to be like: CONTRACT.md, checked by check.py. The craft's axes are x right, y up, z to the nose: (x,y,z) of Blender
# becomes (x,z,y), and every triangle is turned round. That is a mirror, so an angle changes its sign on the way. The file stands with the wings
# open; their drive is called shut in the .json, 0 open, 1 shut.
import bpy, sys, os, json, math, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index('--') + 1:]; folder, name = a[0], a[1]; t0 = time.time(); S = bpy.context.scene
LONG = .23      # metres: no side of a triangle that may bend is longer
FRAMES = {'keel', 'frame', 'engine', 'cabin', 'pipe', 'vane', 'fin', 'flap', 'nozzle'}
SOFT = {'plate', 'cowl', 'vane', 'fin', 'flap', 'door', 'glass', 'nozzle', 'lamp'}
LEAF = {'plate', 'cowl', 'door', 'lamp', 'aerial', 'glass'}
HEFT = dict(plate=24, cowl=27, vane=62, fin=55, flap=40, glass=34, door=30, nozzle=46, lamp=30, aerial=30, pipe=30, cabin=60, frame=40, engine=300, keel=300)
GRIP = dict(plate=1, cowl=1.05, vane=1.7, fin=1.5, flap=.8, glass=1.4, door=.8, nozzle=1.1, lamp=.4, aerial=.45, pipe=.8, cabin=2, frame=2.2, engine=3, keel=9)
GLASS = 4; bare = []; looks = []
flip = lambda v: v[..., [0, 2, 1]]
r3 = lambda v, n=4: [round(float(x), n) for x in v]

# ---- Who is there. Parents first.
mesh = {o.name: o for o in S.objects if o.type == 'MESH' and 'kind' in o}; order = []
def add(n):
    if n in order: return
    p = mesh[n].get('parent', '')
    if p: add(p)
    order.append(n)
for n in sorted(mesh, key=lambda n: (mesh[n]['kind'] != 'keel', n)): add(n)
empt = [o for o in S.objects if o.type == 'EMPTY' and 'type' in o]; at_ = lambda o: r3(flip(np.array(o.matrix_world.translation)))
J = [o for o in empt if o['type'] == 'joint']; jn = {o.name[6:]: i + 1 for i, o in enumerate(J)}
SAME = {'spin', 'stick', 'lever'}
def drive(s): return {'shut' if k == 'wings' else k: round(-math.radians(float(v)) if k not in SAME else -float(v), 6) for k, v in (x.split(':') for x in s.split())}
more = {}
for o in S.objects:
    if o.type == 'MESH' and 'of' in o and 'kind' not in o: more.setdefault(o['of'], []).append(o)
joints = [dict(name=o.name[6:], at=at_(o), axis=r3(flip(np.array(o['along'], float) / np.linalg.norm(np.array(o['along'], float))), 6), parent=jn[o['parent']] if o.get('parent') else 0, drive=drive(o['drive'])) for o in J]

# ---- What paint, metal and cabin look like where no picture says it: colour, roughness, 1 for metal, out of the property "look" of the material.
# Its number takes the place of tone, with two bits of chance on top, so that no two plates are quite alike.
LOOKS = json.load(open(os.environ['LOOKS'])) if 'LOOKS' in os.environ else {}; PLAIN = {1: [.105, .108, .116, .46, 0], 9: [.43, .42, .405, .34, 1], 10: [.046, .047, .051, .58, 0]}
told = {m.name: [round(float(v), 4) for v in (m.get('look') or LOOKS[m.name])] for m in bpy.data.materials if m.get('look') or m.name in LOOKS}
def look(x, c, luck):
    if not told or c not in PLAIN: return int(x.get('tone', 128))
    v = told.get(x.name, PLAIN[c])
    if v not in looks: looks.append(v)
    if len(looks) > 64: raise SystemExit('more than 64 looks')
    return looks.index(v) + 64 * luck
# ---- Corners. One row to a corner: place 3, normal 3, tangent 4, sheet 2, metres 2.
def grab(o, n, small=False):
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); me.transform(o.matrix_world)
    if any(len(p.vertices) != 3 for p in me.polygons): raise SystemExit('%s: not made of triangles. Triangulate before the bake, or its tangents will not fit.' % o.name)
    m = len(me.loops); g = lambda c, k, w, t=np.float32: (lambda x: (c.foreach_get(k, x), x.reshape(-1, w))[1])(np.empty(len(c) * w, t))
    co = g(me.vertices, 'co', 3); vi = g(me.loops, 'vertex_index', 1, np.int32)[:, 0]; nor = g(me.corner_normals, 'vector', 3); slot = g(me.polygons, 'material_index', 1, np.int32)[:, 0]
    sheet = np.zeros((m, 2), np.float32); metres = np.zeros((m, 2), np.float32); tan = np.tile(np.array([1, 0, 0, 1], np.float32), (m, 1)); mats = me.materials; on = np.array([bool(x.get('sheet')) for x in mats])[slot]; laid = 'sheet' in me.uv_layers
    if on.any() and not laid: bare.append(o.name); on[:] = False # not laid out yet: what it would show gets the page's own materials
    if 'metres' in me.uv_layers: metres = g(me.uv_layers['metres'].data, 'uv', 2)
    else: # laid on from the side a face looks to, in metres
        q = co[vi].reshape(-1, 3, 3); a = np.abs(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])).argmax(1); pick = np.array([[1, 2], [0, 2], [1, 0]])[a]; metres = np.take_along_axis(q, np.repeat(pick[:, None], 3, 1), 2).reshape(-1, 2)
    if on.any():
        sheet = g(me.uv_layers['sheet'].data, 'uv', 2); me.calc_tangents(uvmap='sheet'); tan = np.hstack([g(me.loops, 'tangent', 3), g(me.loops, 'bitangent_sign', 1)])
    # The mirror between the two sets of axes turns the sign of cross(N,T) round. Pictures start at the top.
    row = np.hstack([flip(co[vi]), flip(nor), flip(tan[:, :3]), -tan[:, 3:], sheet * [1, -1] + [0, 1], metres]).reshape(-1, 3, 14)[:, [0, 2, 1]]
    own = mesh[n]; luck = (hash_(n) % 200) + 28; cls = [9 if x['class'] == 1 and not x.get('coat', 1) else x['class'] for x in mats]
    kind = np.array([[c, jn.get(own.get('joint', ''), 0), look(x, c, luck % 4), int(x.get('sheet', 0)) * laid] for x, c in zip(mats, cls)], np.uint8)[slot]
    if not told: kind[:, 2] = np.where((kind[:, 0] != 11) & (kind[:, 2] == 128), luck, kind[:, 2])
    ev.to_mesh_clear(); return row.astype(np.float64), kind, np.full(len(row), small)
def hash_(s):
    h = 2166136261
    for c in s.encode(): h = (h ^ c) * 16777619 & 0xffffffff
    return h
def halves(T, K):
    """Splits long sides in the middle. Whether to do it hangs on the side alone, so neighbours agree."""
    for _ in range(6):
        L = np.stack([np.linalg.norm(T[:, i, :3] - T[:, (i + 1) % 3, :3], axis=1) > LONG for i in range(3)], 1); n = L.sum(1)
        if not n.any(): break
        out, ks = [T[n == 0]], [K[n == 0]]
        def mid(a, b):
            m = (a + b) / 2
            for s in (slice(3, 6), slice(6, 9)): m[:, s] /= np.maximum(np.linalg.norm(m[:, s], axis=1, keepdims=True), 1e-9)
            return m
        t3 = T[n == 3]
        if len(t3):
            A, B, C = t3[:, 0], t3[:, 1], t3[:, 2]; p, q, r = mid(A, B), mid(B, C), mid(C, A)
            for tri in ((A, p, r), (p, B, q), (r, q, C), (p, q, r)): out.append(np.stack(tri, 1)); ks.append(K[n == 3])
        for want in (1, 2):
            for i in range(3):
                # want 1: side i is long. want 2: side i is the short one.
                w = (n == want) & (L[:, i] if want == 1 else ~L[:, i])
                if not w.any(): continue
                X, k = T[w], K[w]
                if want == 1: A, B, C = X[:, i], X[:, (i + 1) % 3], X[:, (i + 2) % 3]; m = mid(A, B); tris = ((A, m, C), (m, B, C))
                else: C, A, B = X[:, i], X[:, (i + 1) % 3], X[:, (i + 2) % 3]; m, o = mid(A, B), mid(B, C); tris = ((A, m, C), (m, B, o), (m, o, C))
                for tri in tris: out.append(np.stack(tri, 1)); ks.append(k)
        T, K = np.concatenate(out), np.concatenate(ks)
    return T, K

def part(o, n, small=False): # and what it shows only when another piece is gone: which, and how (5 the stub of something torn off, 1 anything else)
    e = (order.index(o['over']), int(o.get('mode', 5))) if 'over' in o else (65535, 0); g = grab(o, n, small); return g + (np.tile(np.array(e, np.uint16), (len(g[0]), 1)),)
pieces, TT, KK, PP, SM, EE = [], [], [], [], [], []
for i, n in enumerate(order):
    o = mesh[n]; k = o['kind']; got = [part(o, n)] + [part(q, n, max(q.dimensions) < .06) for q in more.get(n, [])]; T, K, F_, E_ = (np.concatenate(x) for x in zip(*got))
    if k in SOFT: # what is small has no long sides, and its flag goes along in the class table's spare column
        T, K = halves(T, np.hstack([K, F_[:, None].astype(np.uint8), np.ascontiguousarray(E_).view(np.uint8).reshape(-1, 4)])); F_ = K[:, 4].astype(bool); E_ = np.ascontiguousarray(K[:, 5:9]).view(np.uint16).reshape(-1, 2); K = K[:, :4]
    area2 = np.cross(T[:, 1, :3] - T[:, 0, :3], T[:, 2, :3] - T[:, 0, :3]); keep = np.linalg.norm(area2, axis=1) > 2e-9; T, K, area2, F_, E_ = T[keep], K[keep], area2[keep], F_[keep], E_[keep]
    # In these numbers a face that looks outward has cross(b-a,c-a) along its normal.
    wrong = (area2 * T[:, :, 3:6].sum(1)).sum(1) < 0
    if wrong.any(): T[wrong] = T[wrong][:, [0, 2, 1]]; area2[wrong] *= -1
    TT.append(T); KK.append(K); SM.append(F_); EE.append(E_); PP.append(np.full(len(T), i, np.int32)); lo, hi = T[:, :, :3].min((0, 1)), T[:, :, :3].max((0, 1))
    s = flip(np.array(o['out'], float)) if 'out' in o else area2.sum(0); s = s / max(np.linalg.norm(s), 1e-9); face = float(np.maximum(0, area2 @ s).sum() / 2)
    pieces.append(dict(name=n, kind=k, system=o.get('system', 'hull'), parent=order.index(o['parent']) if o.get('parent') else -1, joint=jn.get(o.get('joint', ''), 0), at=r3((lo + hi) / 2), size=r3((hi - lo) / 2), out=r3(s), area=round(face, 4), mass=round(float(o.get('mass', max(.6, face * HEFT[k]))), 2), hold=float(o.get('hold', GRIP[k]))))
    if o.get('pilot'): pieces[-1]['pilot'] = 1
    if 'ram_from' in o: pieces[-1]['ram'] = [r3(flip(np.array(o[k2], float))) for k2 in ('ram_from', 'ram_to')]
    if 'hinge' in o: v = np.array(o['hinge'], float); pieces[-1]['hinge'] = r3(flip(v / np.linalg.norm(v)), 6) # of a petal, about its own seat
# What carries more than one engine sits half as firm again as the firmest that hangs on it, whatever the model says. Else one blow near the
# root of a wing would take the frame, and with it all four.
deep = lambda i: 0 if pieces[i]['parent'] < 0 else 1 + deep(pieces[i]['parent']); heavy, firm, bears = [p['mass'] for p in pieces], [0.] * len(pieces), [{p['system']} if p['kind'] == 'engine' else set() for p in pieces]
for i in sorted(range(len(pieces)), key=deep, reverse=True):
    p = pieces[i]; u = p['parent']
    if len(bears[i]) > 1 and firm[i] * 1.5 > p['hold']: print('%s carries %d engines, so it holds %.1f instead of %.1f' % (p['name'], len(bears[i]), firm[i] * 1.5, p['hold'])); p['hold'] = round(firm[i] * 1.5, 2)
    if u >= 0: heavy[u] += heavy[i]; bears[u] |= bears[i]; firm[u] = max(firm[u], firm[i], p['hold'] if heavy[i] > 300 else 0)
if bare: print('NOT LAID OUT on a sheet, so the page makes their look: %d objects, %s' % (len(bare), ', '.join(bare[:6])))
T, K, O, E = np.concatenate(TT), np.concatenate(KK), np.concatenate(PP), np.concatenate(EE); print('triangles %d, pieces %d, joints %d, %.1f s' % (len(T), len(pieces), len(joints), time.time() - t0))

# ---- Seats: where a piece meets the one that carries it.
tree = {}
def bvh(i):
    if i not in tree: q = T[O == i][:, :, :3]; tree[i] = BVHTree.FromPolygons([tuple(v) for v in q.reshape(-1, 3)], [(3 * k, 3 * k + 1, 3 * k + 2) for k in range(len(q))])
    return tree[i]
for i, p in enumerate(pieces):
    o = mesh[p['name']]
    if 'seat' in o: p['seat'] = r3(flip(np.array(o['seat'], float)))
    elif p['kind'] in LEAF or p['parent'] < 0: p['seat'] = p['at']
    else:
        v = np.unique(np.round(T[O == i][:, :, :3].reshape(-1, 3), 3), axis=0); v = v[::max(1, len(v) // 600)]; d = np.array([bvh(p['parent']).find_nearest(Vector(x))[3] or 9. for x in v]); p['seat'] = r3(v[d < d.min() + .03].mean(0))

# ---- Same corners become one. What a triangle has as a whole is part of the key.
box = 8.; q = lambda x, s, lo, hi, t: np.clip(np.round(x * s), lo, hi).astype(t); C = T.reshape(-1, 14); O3 = np.repeat(O, 3); K3 = np.repeat(K, 3, 0)
if np.abs(C[:, :3]).max() > box: raise SystemExit('larger than %d m from the middle' % box)
def octa(n):
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9); f = (1 - np.abs(n[:, [1, 0]])) * np.where(n[:, :2] >= 0, 1, -1); return np.where(n[:, 2:] >= 0, n[:, :2], f)
streams = [('pos', q(C[:, :3], 32767 / box, -32767, 32767, np.int16)), ('piece', O3.astype(np.uint16)[:, None]), ('normal', q(octa(C[:, 3:6]), 32767, -32767, 32767, np.int16)), ('tangent', q(C[:, 6:10], 127, -127, 127, np.int8)),
           ('sheet', q(C[:, 10:12], 65535, 0, 65535, np.uint16)), ('metres', q(C[:, 12:14], 2048, -32767, 32767, np.int16)), ('kind', K3)]
wide = np.hstack([x.view(np.uint8).reshape(len(x), -1) if x.flags['C_CONTIGUOUS'] else np.ascontiguousarray(x).view(np.uint8).reshape(len(x), -1) for _, x in streams + [('', np.repeat(E, 3, 0))]])
row = np.ascontiguousarray(wide).view(np.dtype((np.void, wide.shape[1])))[:, 0]; _, first, back = np.unique(row, return_index=True, return_inverse=True)
# In the order in which the triangles ask for them.
rank = np.full(len(first), 1 << 40); np.minimum.at(rank, back, np.arange(len(back))); o = np.argsort(rank); new = np.empty(len(o), np.int64); new[o] = np.arange(len(o)); first = first[o]; back = new[back]
streams = [(k, x[first]) for k, x in streams]; I = back.reshape(-1, 3); V, VO, VK, VE = C[first], O3[first], K3[first], np.repeat(E, 3, 0)[first]; n = len(V); print('corners %d of %d, %.2f to a triangle, %.1f s' % (n, len(C), n / len(I), time.time() - t0))

# ---- What keeps the sky off: for the plates here, for all that lies under them in sight.mjs.
kinds = [p['kind'] for p in pieces]; frame = np.array([k in FRAMES for k in kinds]); cover = np.array([k in ('plate', 'cowl', 'door') for k in kinds]); lids = np.full((n, 4), 65535, np.uint16); part = np.zeros((n, 4), np.uint8)
# A plate sees the inside through the gaps its neighbours leave.
for i in np.nonzero(cover)[0]:
    d = [(k, 1 / (.05 + sum((a - b) ** 2 for a, b in zip(pieces[k]['at'], pieces[i]['at'])))) for k in np.nonzero(cover)[0] if k != i and pieces[k]['joint'] == pieces[i]['joint']]
    d = sorted(d, key=lambda x: -x[1])[:4]; s = sum(x for _, x in d) or 1; w = VO == i
    for m, (k, x) in enumerate(d): lids[w, m] = k; part[w, m] = round(x / s * 255)

# ---- What lies over it, and where it would tear.
over = VE[:, 0].copy(); tear = np.full(n, 65535, np.uint16); mode = VE[:, 1].astype(np.uint8); far = np.full(n, 9., np.float32)
for i, p in enumerate(pieces):
    o = mesh[p['name']]; w = VO == i
    if 'tear' in o: # metres beyond the line, and on the stub that stays, metres before it
        pl = np.array(o['tear_plane'], float); d = V[:, :3] @ flip(pl[:3]) - pl[3]; tear[w] = order.index(o['tear']); far[w] = np.maximum(0, d[w]); s = (over == i) & (mode == 5); far[s] = np.maximum(0, -d[s])
mode |= np.where(np.isin(np.arange(n), np.unique(I[np.concatenate(SM)])), 16, 0).astype(np.uint8)
streams += [('lids', lids), ('share', part), ('over', over[:, None]), ('mode', mode[:, None]), ('tear', tear[:, None]), ('far', q(far, 512, 0, 65535, np.uint16)[:, None])]
glass = K[:, 0] == GLASS; group = np.where(glass, 3, np.where(frame[O], 0, 1))
sort = np.lexsort((np.arange(len(I)), O, group)); I, group, O = I[sort], group[sort], O[sort]
frames, solids = int((group == 0).sum()), int((group < 3).sum())
data = [(k, x) for k, x in streams] + [('index', I.astype(np.uint32))]
blob, where = b'', {}
for k, x in data:
    blob += b'\0' * (-len(blob) % 4); where[k] = dict(at=len(blob), type=str(x.dtype), wide=x.shape[1], count=len(x)); blob += x.tobytes()
sock = {}
for o in empt:
    t = o['type']
    if t == 'joint': continue
    e = dict(at=at_(o))
    if 'along' in o: v = np.array(o['along'], float); e['way'] = r3(flip(v / np.linalg.norm(v)), 6)
    if o.get('joint'): e['joint'] = jn[o['joint']]
    for k in ('piece', 'ring', 'lip'):
        if k in o: e[k] = order.index(o[k])
    for k in ('radius', 'share', 'power'):
        if k in o: e[k] = round(float(o[k]), 4)
    if 'rgb' in o: e['rgb'] = r3(o['rgb'])
    sock.setdefault(t, []).append((o.name, e))
sock = {t: [e for _, e in sorted(l)] for t, l in sock.items()}
# How many metres each sheet is wide, on the mean of what lies on it.
def width(s): t = T[np.concatenate(KK)[:, 3] == s]; d, u = t[:, 1:] - t[:, :1], (t[:, 1:] - t[:, :1])[:, :, 10:12]; a = np.abs(u[:, 0, 0] * u[:, 1, 1] - u[:, 0, 1] * u[:, 1, 0]).sum(); return round(float((np.linalg.norm(np.cross(d[:, 0, :3], d[:, 1, :3]), axis=1).sum() / a) ** .5), 4) if a > 1e-9 else 0
out = dict(version=3, rest='open', box=box, metres=2048, sheet=[width(1), width(2)], corners=n, parts=dict(frame=[0, 3 * frames], solid=[0, 3 * solids], glass=[3 * solids, 3 * (len(I) - solids)]), streams=where, joints=joints, pieces=pieces, sockets=sock, **(dict(looks=looks) if looks else {}))
open(os.path.join(folder, name + '.bin'), 'wb').write(blob); open(os.path.join(folder, name + '.json'), 'w').write(json.dumps(out, separators=(',', ':')))

# ---- Hard edges on the sheets: rims, and sides that only one face has.
def hard_edges(s):
    on = np.concatenate(KK)[:, 3] == s; Tq = T[on]; key = np.round(Tq[:, :, :3] * 5000).astype(np.int64); nrm = np.cross(Tq[:, 1, :3] - Tq[:, 0, :3], Tq[:, 2, :3] - Tq[:, 0, :3]); nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    pc = np.concatenate(PP)[on]; A = np.concatenate([np.hstack([key[:, i], key[:, (i + 1) % 3]]) for i in range(3)]); sw = np.zeros(len(A), bool); un = np.ones(len(A), bool)
    for c in range(3): d = A[:, c] - A[:, c + 3]; sw |= un & (d > 0); un &= d == 0
    A[sw] = A[sw][:, [3, 4, 5, 0, 1, 2]]; f = np.tile(np.arange(len(Tq)), 3); A = np.hstack([A, pc[f][:, None]]); _, inv, cnt = np.unique(A, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel()
    o = np.argsort(inv, kind='stable'); st = np.concatenate([[0], np.cumsum(cnt)[:-1]]); hard = cnt != 2; two_ = np.nonzero(cnt == 2)[0]; a1, a2 = f[o[st[two_]]], f[o[st[two_] + 1]]; hard[two_] = (nrm[a1] * nrm[a2]).sum(1) < math.cos(math.radians(38))
    seg = np.concatenate([np.hstack([Tq[:, i, 10:12], Tq[:, (i + 1) % 3, 10:12]]) for i in range(3)])[hard[inv]]; np.save(os.path.join(folder, '%s_edges%d.npy' % (name, s)), seg.astype(np.float32)); return len(seg)
lines = [hard_edges(s) if width(s) else 0 for s in (1, 2)]
print('%s: %d corners x %d bytes, %d triangles (%d frame, %d glass), .bin %.2f MB, .json %.0f KB, %d and %d hard sides, %.1f s' % (name, n, sum(np.dtype(x['type']).itemsize * x['wide'] for k, x in where.items() if k != 'index'), len(I), frames, len(I) - solids, len(blob) / 1e6, os.path.getsize(os.path.join(folder, name + '.json')) / 1e3, *lines, time.time() - t0))
