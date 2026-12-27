# Is this model what CONTRACT.md asks for?   blender -b model.blend --python-exit-code 3 --python check.py [-- <report.json>]
# Says everything it finds, then ends with code 3 if something of it is a mistake. Runs on the processor, half a minute for 400,000 triangles.
import bpy, sys, math, time, json, random
import numpy as np
from collections import Counter, defaultdict
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
t0 = time.time(); S = bpy.context.scene; bad, soft, note = [], [], {}
KINDS = 'keel frame plate vane fin flap cowl nozzle engine glass lamp aerial cabin pipe door'.split()
SYSTEMS = 'hull engine0 engine1 engine2 engine3 steer lift cool sense canopy shield'.split()
CLASS = {1: 'PAINT', 4: 'GLASS', 5: 'CORE', 6: 'STRIP', 7: 'BEACON', 8: 'LIFT', 10: 'CABIN', 11: 'SCREEN', 12: 'HOT', 16: 'LAMP', 23: 'RIB',
         0: 'CARBON', 3: 'GUN', 9: 'METAL', 13: 'RUBBER', 14: 'CLOTH', 15: 'COPPER', 18: 'STEEL', 21: 'FELT', 24: 'PRIMER', 25: 'FOIL', 26: 'LOOM', 27: 'TANK'}  # the second row: the page's own, for what lies inside, without a sheet
DRIVES = 'wings pitch roll yaw brake hover gas burn spin stick lever'.split()
SOCKETS = dict(engine=(4, 4), intake=(4, 4), seat=(1, 1), hood=(5, 5), headlight=(1, 2), beacon=(4, 4), lift=(4, 4), flood=(3, 7), tip=(4, 4), thruster=(8, 12), skid=(3, 4), touch=(10, 14), hardpoint=(0, 4))
BOX = dict(long=12.5, wide=10., high=3.8, nose=7.4, tail=5.0, mouth=-4.6, low=-1.25)
TEXELS = 240; SHEET = 4096 # points a metre in the mean of a sheet, hidden things and all
def no(t): bad.append(t)
def hm(t): soft.append(t)
def some(l, n=6): l = list(l); return ', '.join(map(str, l[:n])) + (' and %d more' % (len(l) - n) if len(l) > n else '')

mesh = {o.name: o for o in S.objects if o.type == 'MESH' and 'kind' in o}; loose = [o for o in S.objects if o.type == 'MESH' and 'kind' not in o and 'of' in o]
empt = [o for o in S.objects if o.type == 'EMPTY' and 'type' in o]; joints = {o.name[6:]: o for o in empt if o['type'] == 'joint'}
if not mesh: no('nothing here has a kind'); print('\n'.join(bad)); raise SystemExit(3)

# ---- Names and properties
for n, o in mesh.items():
    if n[-4:-3] == '.' and n[-3:].isdigit(): no('%s: a name that Blender made' % n)
    if o['kind'] not in KINDS: no('%s: kind %s' % (n, o['kind']))
    if o.get('system') not in SYSTEMS: no('%s: system %s' % (n, o.get('system')))
    if 'parent' not in o: no('%s: no parent (the keel has an empty one)' % n)
    elif o['parent'] and o['parent'] not in mesh: no('%s: its parent %s does not exist' % (n, o['parent']))
    if o.get('joint') and o['joint'] not in joints: no('%s: its hinge %s does not exist' % (n, o['joint']))
for o in loose:
    if o['of'] not in mesh: no('%s: part of %s, which does not exist' % (o.name, o['of']))
# What tears: the line, and the stub that stays. Stubs do not show while the craft is whole, so they may stand inside of what covers them.
torn = {n for n, o in mesh.items() if 'tear' in o}; stubs = {o.get('over') for o in loose if 'over' in o}
for n in torn:
    if mesh[n]['tear'] not in mesh: no('%s: tears from %s, which does not exist' % (n, mesh[n]['tear']))
    if 'tear_plane' not in mesh[n] or len(mesh[n]['tear_plane']) != 4: no('%s: tear without a tear_plane of four numbers' % n)
    if n not in stubs: no('%s: tears, but no stub (an object with of, over and mode=5) stays behind' % n)
for n in stubs - set(mesh): no('over names %s, which does not exist' % n)
for n, o in mesh.items():
    if o['kind'] == 'vane' and o.get('joint') and mesh.get(o.get('parent', ''), {}).get('joint', '') != o['joint'] and n not in torn: hm('%s: a wing spar without tear would come off as if unscrewed' % n)
hidden = [o for o in loose if 'over' in o]; loose = [o for o in loose if 'over' not in o]
keels = [n for n, o in mesh.items() if o['kind'] == 'keel']
if len(keels) != 1: no('%d keels' % len(keels))
for n in mesh:
    seen, k = [], n
    while k and k in mesh and k not in seen: seen.append(k); k = mesh[k].get('parent', '')
    if k in seen: no('%s: its parents run in a circle' % n)
    elif mesh[seen[-1]]['kind'] != 'keel': no('%s: does not hang on the keel but on %s' % (n, seen[-1]))
def drive(s): return {k: float(v) for k, v in (x.split(':') for x in s.split())}
for n, j in joints.items():
    if 'along' not in j or 'drive' not in j: no('joint %s: along or drive is missing' % n); continue
    for k in drive(j['drive']):
        if k not in DRIVES: no('joint %s: drive %s' % (n, k))
    if j.get('parent') and j['parent'] not in joints: no('joint %s: its parent %s does not exist' % (n, j['parent']))
if len(joints) > 48: no('%d hinges, 48 at most' % len(joints))
wings = {n: drive(j['drive']).get('wings') for n, j in joints.items() if 'drive' in j}; wings = {n: a for n, a in wings.items() if a}
if len(wings) != 4: no('%d hinges with wings in their drive, 4 expected' % len(wings))
for n, a in wings.items():
    if abs(a) < 2: no('joint %s: wings:%g is hardly an angle. Degrees, from open to shut' % (n, a))

# ---- Corners
dg = bpy.context.evaluated_depsgraph_get(); G = {}; tris = Counter(); per = defaultdict(lambda: [0., 0.]); lone = []; thin = []; quads = []; nouv = []; out01 = []; scaled = []; classes = Counter()
for o in list(mesh.values()) + loose:
    n = o.name; s = o.matrix_world.to_scale()
    if o.matrix_world.determinant() < 0 or max(abs(x - 1) for x in s) > 1e-3: scaled.append(n)
    ev = o.evaluated_get(dg); me = ev.to_mesh(); g = lambda c, k, w, t=np.float32: (lambda x: (c.foreach_get(k, x), x.reshape(-1, w))[1])(np.empty(len(c) * w, t))
    if any(len(p.vertices) != 3 for p in me.polygons): quads.append(n)
    me.calc_loop_triangles(); T = g(me.loop_triangles, 'vertices', 3, np.int32); L = g(me.loop_triangles, 'loops', 3, np.int32); slot = g(me.loop_triangles, 'material_index', 1, np.int32)[:, 0]
    co = g(me.vertices, 'co', 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation); P = co[T]; area = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2
    if len(me.vertices) > len(np.unique(T)): lone.append(n)
    if (area < 1e-9).any(): thin.append(n)
    mats = list(me.materials)
    if not mats or any(m is None for m in mats): no('%s: a face without a material' % n); mats = [m for m in mats if m] or [None]
    C = np.array([int(m.get('class', -1)) if m else -1 for m in mats])[np.clip(slot, 0, len(mats) - 1)]; H = np.array([int(m.get('sheet', 0)) if m else 0 for m in mats])[np.clip(slot, 0, len(mats) - 1)]
    for m in mats:
        if m and int(m.get('class', -1)) not in CLASS: classes['%s (class %s)' % (m.name, m.get('class'))] += 1
    if H.any():
        if 'sheet' not in me.uv_layers: nouv.append(n)
        else:
            uv = g(me.uv_layers['sheet'].data, 'uv', 2)[L]; on = H > 0
            if uv[on].min() < -1e-4 or uv[on].max() > 1 + 1e-4: out01.append(n)
            u, v = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; a2 = np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]) / 2
            for h in np.unique(H[on]): w = H == h; per[int(h)][0] += float(area[w].sum()); per[int(h)][1] += float(a2[w].sum())
    own = n if n in mesh else o['of']; G.setdefault(own, []).append((P, C, H)); tris[own] += len(T); ev.to_mesh_clear()
G = {n: tuple(np.concatenate(x) for x in zip(*l)) for n, l in G.items() if n in mesh}
for l, t in ((quads, 'not made of triangles after its modifiers'), (nouv, 'no UV map called sheet'), (out01, 'UVs outside 0 to 1'), (scaled, 'scaled or mirrored: apply the scale'), (lone, 'loose points'), (thin, 'triangles without area')):
    if l: (no if l is not thin else hm)('%s: %s' % (t, some(l)))
if classes: no('materials whose class the page does not know: ' + some(classes))
al = np.concatenate([p for p, _, _ in G.values()]).reshape(-1, 3); lo, hi = al.min(0), al.max(0); total = sum(tris.values()); note.update(pieces=len(mesh), triangles=total, low=lo.round(3).tolist(), high=hi.round(3).tolist())
dim = hi - lo
for k, v, w in (('long', dim[1], BOX['long']), ('wide', dim[0], BOX['wide']), ('high', dim[2], BOX['high']), ('to the nose', hi[1], BOX['nose'])):
    if v > w + 1e-3: no('%.2f m %s, %.2f at most' % (v, k, w))
# The lens goes round the craft from behind to above and lags a little to the sides. Only what lies in that wedge can come into it, not a wing tip far out.
r = np.linalg.norm(al, axis=1); w = (al[:, 1] < 0) & (np.abs(al[:, 0]) < .5 * r); k = np.where(w, r, 0).argmax(); note['farthest behind'] = al[k].round(2).tolist()
if r[k] * w[k] > BOX['tail'] + 1e-3: no('something behind lies %.2f m from the middle, %.2f at most: the lens would be in it, at %s' % (r[k], BOX['tail'], al[k].round(2).tolist()))
if total > 480000: no('%d triangles, 480,000 at most: the exporter splits them further' % total)
long_ = max(float(np.linalg.norm(p - np.roll(p, 1, 1), axis=2).max()) for p, _, _ in G.values())
if long_ > 1.2: hm('a side %.2f m long: the exporter will split it' % long_)
for h, (a, b) in sorted(per.items()):
    d = SHEET * math.sqrt(b / max(a, 1e-9)); note['sheet %d' % h] = dict(square_metres=round(a, 1), used=round(b, 3), texels_a_metre=round(d))
    if d < TEXELS: no('sheet %d: %d points a metre in the mean, at least %d asked for' % (h, d, TEXELS))

# ---- What must be there
kinds = Counter(o['kind'] for o in mesh.values()); systems = Counter(o.get('system') for o in mesh.values()); note.update(kinds=dict(kinds), systems=dict(systems))
if not 200 <= len(mesh) <= 330: (hm if len(mesh) > 60 else no)('%d pieces, 240 to 300 asked for' % len(mesh))
HEFT = dict(plate=24, cowl=27, vane=62, fin=55, flap=40, glass=34, door=30, nozzle=46, lamp=30, aerial=30, pipe=30, cabin=60, frame=40, engine=300, keel=300); mass = 0
for n, o in mesh.items():
    P = G[n][0]; a2 = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); s = a2.sum(0); s = s / max(np.linalg.norm(s), 1e-9); mass += float(o.get('mass', max(.6, np.maximum(0, a2 @ s).sum() / 2 * HEFT.get(o['kind'], 30))))
note['mass'] = round(mass)
if not 8500 <= mass <= 11000: hm('%d kg, 8,500 to 11,000 asked for' % mass)
for i in range(4):
    c = [n for n, o in mesh.items() if o.get('system') == 'engine%d' % i and o['kind'] == 'engine']; z = [n for n, o in mesh.items() if o.get('system') == 'engine%d' % i and o['kind'] == 'nozzle']
    if not c: no('engine%d has no piece of kind engine' % i)
    if not z: no('engine%d has no nozzle' % i)
if not any(o.get('system') == 'shield' for o in mesh.values()): hm('no piece of system shield')
have = defaultdict(list)
for e in empt: have[e['type']].append(e)
for t, (a, b) in SOCKETS.items():
    if not a <= len(have[t]) <= b: no('%d sockets of type %s, %s expected' % (len(have[t]), t, a if a == b else '%d to %d' % (a, b)))
for t in have:
    if t != 'joint' and t not in SOCKETS: no('a socket of type %s' % t)
at = lambda o: Vector(o.matrix_world.translation)
for o in empt:
    for k in ('piece', 'ring', 'lip'):
        if o.get(k) and o[k] not in mesh: no('%s: its %s %s does not exist' % (o.name, k, o[k]))
    if o['type'] != 'joint' and o.get('joint') and o['joint'] not in joints: no('%s: its hinge %s does not exist' % (o.name, o['joint']))
for i, (sx, sz) in enumerate(((-1, 1), (1, 1), (-1, -1), (1, -1))):
    e = next((o for o in have['engine'] if o.name == 'engine %d' % i), None)
    if not e: no('no socket called engine %d' % i); continue
    p = at(e)
    if p.x * sx < 0: no('engine %d is on the wrong side' % i)
    for k in ('along', 'radius', 'piece', 'ring', 'lip'):
        if k not in e: no('engine %d: %s is missing' % (i, k))
    if p.y < BOX['mouth']: no('the mouth of engine %d is at %.2f, %.2f at most' % (i, p.y, BOX['mouth']))
if len(have['engine']) == 4:
    z = {o.name: at(o).z for o in have['engine']}
    if min(z.get('engine 0', 9), z.get('engine 1', 9)) < max(z.get('engine 2', -9), z.get('engine 3', -9)): no('engines 0 and 1 are the upper ones')

# ---- How it stands: the hinges as far as the wings go
def matrix(n, k):
    """Turns what hangs on hinge n: k 0 open, as in the file, 1 shut."""
    M = Matrix()
    while n:
        j = joints[n]; a = drive(j['drive']).get('wings', 0.); p = at(j)
        if a: M = Matrix.Translation(p) @ Matrix.Rotation(math.radians(a) * k, 4, Vector(j['along']).normalized()) @ Matrix.Translation(-p) @ M
        n = j.get('parent') or None
    return M
def root(n):
    while n:
        if n in wings: return n
        n = joints[n].get('parent') or None
group = defaultdict(list)
for n, o in mesh.items(): group[root(o.get('joint') or None)].append(n)
def tree(names, k):
    V, F, own = [], [], []
    for n in names:
        P = G[n][0].reshape(-1, 3); M = np.array(matrix(mesh[n].get('joint') or None, k)); b = len(V); q = P @ M[:3, :3].T + M[:3, 3]; V.extend(map(tuple, q.tolist())); F.extend((b + i, b + i + 1, b + i + 2) for i in range(0, len(q), 3)); own.extend([n] * (len(q) // 3))
    return BVHTree.FromPolygons(V, F, epsilon=0.), own, np.array(V)
if joints and 'along' in next(iter(joints.values())):
    names = [g for g in group if g]; still = [n for n in group[None] if not mesh[n].get('touch')]; base = tree(still, 0); touch = defaultdict(set); close = defaultdict(lambda: 9.)
    for step in range(11):
        k = step / 10; T = {g: tree([n for n in group[g] if not mesh[n].get('touch')], k) for g in names}; T[None] = base; keys = [None] + names
        for i, a in enumerate(keys):
            for b in keys[i + 1:]:
                for x, y in T[a][0].overlap(T[b][0]): touch[tuple(sorted((T[a][1][x], T[b][1][y])))].add(step)
                if step in (0, 5, 10):
                    V = T[b][2][::max(1, len(T[b][2]) // 4000)]
                    for v in V:
                        h = T[a][0].find_nearest(Vector(v), .05)
                        if h[0] is not None: q = (T[a][1][h[2]], b); close[q] = min(close[q], h[3])
    for (a, b), s in sorted(touch.items(), key=lambda x: -len(x[1]))[:12]: no('%s and %s run into each other, %d of 11 steps from open to shut (%d to %d)' % (a, b, len(s), min(s), max(s)))
    if len(touch) > 12: no('%d more pairs that touch' % (len(touch) - 12))
    near = sorted((d, a, b) for (a, b), d in close.items() if 1e-4 < d < .015)
    if near: hm('less than 15 mm of room: ' + some('%s to %s %.0f mm' % (a, b, 1000 * d) for d, a, b in near))
    # Exhaust, and the way it points
    for k in (0, 1):
        A, own, V = tree(list(mesh), k); note['lowest %s' % ('shut' if k else 'open')] = round(float(V[:, 2].min()), 3)
        for e in have['engine']:
            M = matrix(e.get('joint') or None, k); p = M @ at(e); d = (M.to_3x3() @ Vector(e.get('along', (0, -1, 0)))).normalized(); r = float(e.get('radius', .3)); x = d.orthogonal().normalized(); y = d.cross(x); hit = Counter()
            if d.angle(Vector((0, -1, 0))) > math.radians(1): no('%s points %.1f degrees off with the wings %s' % (e.name, math.degrees(d.angle(Vector((0, -1, 0)))), 'shut' if k else 'open'))
            for i in range(24):
                a = i * math.tau / 24; h = A.ray_cast(p + d * .03 + (x * math.cos(a) + y * math.sin(a)) * r * (.95 if i % 2 else .5), d, 9.)
                if h[2] is not None: hit[own[h[2]]] += 1
            if hit: no('the exhaust of %s goes through %s with the wings %s' % (e.name, some(hit), 'shut' if k else 'open'))
        if k and have['skid']:
            z = min((matrix(o.get('joint') or None, 1) @ at(o)).z for o in have['skid'])
            if note['lowest shut'] < z - .02: no('with the wings shut something hangs %.2f m below the skids' % (z - note['lowest shut']))
            if z < BOX['low'] - 1e-3: no('the skids are at %.2f, %.2f at most' % (z, BOX['low']))

# ---- Eyes, and light where it should not be
A, own, V = tree(list(mesh), 0); allC = np.concatenate([G[n][1] for n in mesh]); allN = [None]; clear = {4}
def look(p, d, most=40.):
    """First thing that is not glass: its triangle, or None. Rays go on behind a pane."""
    for _ in range(12):
        h = A.ray_cast(p, d, most)
        if h[2] is None: return None
        if int(allC[h[2]]) not in clear: return h
        p = h[0] + d * 1e-4
    return None
if have['seat']:
    e = at(have['seat'][0]); h = A.find_nearest(e, .15)
    if h[0] is not None and not mesh[own[h[2]]].get('pilot'): no('%s is %.0f mm from the eye, 150 at least' % (own[h[2]], 1000 * h[3]))
    bar = [a for a in range(-8, 9) for b in range(-8, 9) if math.hypot(a, b) <= 8 and (lambda h: h and h[3] < 1.6 and not mesh[own[h[2]]].get('pilot'))(look(e, Vector((math.sin(math.radians(a)), math.cos(math.radians(a)), math.sin(math.radians(b)))).normalized()))]
    if bar: no('something stands within 8 degrees of straight ahead')
    hole = Counter()
    for i in range(1500):
        z = -(.45 + .55 * (i + .5) / 1500); r = math.sqrt(1 - z * z); a = i * 2.39996; d = Vector((r * math.cos(a), r * math.sin(a), z))
        if look(e, d) is None: hole['below'] += 1
    if hole: no('%d of 1,500 looks down from the seat end in the open: the tub has holes' % hole['below'])
random.seed(4); seen = Counter(); where = {}; c = Vector((lo + hi) / 2); R = float(np.linalg.norm(dim)) / 2 + 1; two = {23}; N = 40000
nor = lambda i: (lambda p: (Vector(p[1]) - Vector(p[0])).cross(Vector(p[2]) - Vector(p[0])))(V[3 * i:3 * i + 3])
hits = 0
for i in range(N):
    z = 1 - 2 * (i + .5) / N; r = math.sqrt(1 - z * z); a = i * 2.39996; o = Vector((r * math.cos(a), r * math.sin(a), z)); q = c + Vector([random.uniform(-x / 2, x / 2) for x in dim]); h = look(q + o * R, -o, 2 * R)
    if h is None: continue
    hits += 1
    if nor(h[2]).dot(o) < 0 and int(allC[h[2]]) not in two: seen[own[h[2]]] += 1; where.setdefault(own[h[2]], [round(x, 2) for x in h[0]])
note['rays from outside'] = dict(hit=hits, backs=sum(seen.values()))
if sum(seen.values()) > .002 * hits: no('%.1f percent of what one sees from outside are backs of faces, through gaps or turned the wrong way: %s' % (100 * sum(seen.values()) / hits, some('%s %d, for one at %s' % (n, k, where[n]) for n, k in seen.most_common(8))))
elif seen: hm('a few backs of faces show from outside: ' + some('%s %d at %s' % (n, k, where[n]) for n, k in seen.most_common(5)))

note['seconds'] = round(time.time() - t0, 1)
for k, v in note.items(): print('%-20s %s' % (k, v))
for t in soft: print('  hm   ' + t)
for t in bad: print('  NO   ' + t)
print('%d mistakes, %d doubts' % (len(bad), len(soft)))
if '--' in sys.argv and len(sys.argv) > sys.argv.index('--') + 1: json.dump(dict(note=note, bad=bad, soft=soft), open(sys.argv[sys.argv.index('--') + 1], 'w'), indent=1, default=str)
if bad: sys.stdout.flush(); raise SystemExit(3)
