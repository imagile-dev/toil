"""The rides a person can pick to carry a Toil project's work (#697): a train, a ship, an airship, a submarine and a dragon. Each
is one model, worn by every theme in its own paint, and its cargo bay is where that theme's own vehicle has it, so the ten things
a theme already ships (`dock-row1`, `dock-row2`) drop into any of them. Nothing here stands in front of the load.
render.py takes RIDES, the big empty scenes; icons.py takes small(), the same six cut down for three.js, with the parts that move.
A dragon is a pool vehicle like any other: mileage is claimed on the usual form, and the fuel card has been withdrawn.
"""
import importlib
from kit import *
import kit

# The bay: from X0 to X1 across, its open side at Y towards us. Heights are each theme's own (Skin.floor, .shelf, .top).
X0, X1, Y = -1.5, 2.12, -.62
MID, WIDE = (X0 + X1) / 2, X1 - X0
few = lambda n, low: low if kit.LOW else n
sin, cos = lambda d: math.sin(math.radians(d)), lambda d: math.cos(math.radians(d))

# ── Shapes the kit has no word for ──
def _mesh(g, bm, m, at=(0, 0, 0), rot=(0, 0, 0)):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = g._o(bm); o.location = at; o.rotation_euler = [math.radians(v) for v in rot]; return g.add(o, m)
def spline(pts, n):
    """More points on the smooth line through `pts`."""
    q = [pts[0], *pts, pts[-1]]; out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
        for t in (k / n for k in range(n)): out.append(tuple(.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) for i in range(len(b))))
    return out + [pts[-1]]
def lathe(g, at, prof, m, rot=(0, 0, 0), seg=56, soft=True):
    """Turned: `prof` is (radius, height) from the foot up."""
    seg = few(seg, 14); prof = [(max(0, r), z) for r, z in (spline(prof, few(5, 1)) if soft else prof)]; bm = bmesh.new(); rows = []
    for r, z in prof: rows.append([bm.verts.new((0, 0, z))] if r < 1e-4 else [bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)) for a in (2 * math.pi * k / seg for k in range(seg))])
    for p, q in zip(rows, rows[1:]):
        for k in range(seg):
            f = [p[k % len(p)], p[(k + 1) % seg % len(p)], q[(k + 1) % seg % len(q)], q[k % len(q)]]; f = [v for i, v in enumerate(f) if v not in f[:i]]
            if len(f) > 2: bm.faces.new(f)
    [bm.faces.new(r) for r in (rows[0], rows[-1]) if len(r) > 1]; return _mesh(g, bm, m, at, rot)
def prism(g, pts, a, b, m, bev=.03, axis='y'):
    """An outline given depth, its rims softened: in x and z from y `a` to `b`, or in y and z from x `a` to `b`, or lying flat, in x and y."""
    put = {'y': lambda u, v, w: (u, w, v), 'x': lambda u, v, w: (w, u, v), 'z': lambda u, v, w: (u, v, w)}[axis]; way = {'y': 1, 'x': 0, 'z': 2}[axis]
    bm = bmesh.new(); p, q = [[bm.verts.new(put(*c, w)) for c in pts] for w in (a, b)]; bm.faces.new(p); bm.faces.new(q[::-1]); [bm.faces.new((p[i], p[(i + 1) % len(p)], q[(i + 1) % len(p)], q[i])) for i in range(len(p))]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co[way] - e.verts[1].co[way]) < 1e-5], offset=bev, clamp_overlap=True, segments=few(4, 1), affect='EDGES')
    return _mesh(g, bm, m)
def rounded(pts, r, n=5):
    """An outline with its corners rounded; `r` is one radius, or one for each."""
    out = []; n = few(n, 2)
    for i, p in enumerate(pts):
        a, b, p = Vector(pts[i - 1]), Vector(pts[(i + 1) % len(pts)]), Vector(p); k = r[i] if isinstance(r, (list, tuple)) else r; s, e = p + (a - p).normalized() * k, p + (b - p).normalized() * k
        out += [tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t) for t in (j / n for j in range(n + 1))] if k else [tuple(p)]
    return out
def line(g, pts, r, m):
    for p, q in zip(pts, pts[1:]): g.tube([p, q], r, m)
    for p in pts: g.ball(p, r, m)
def hoop(g, at, r, t, m, rot=(90, 0, 0), n=28):
    """A ring facing us, or turned as told."""
    n = few(n, 10); c = Group(at, rot[2], 1, rot[:2]); k = r / math.cos(math.pi / n) ** .5; c.tube([(math.cos(2 * math.pi * i / n) * k, math.sin(2 * math.pi * i / n) * k, 0) for i in range(n)], t, m, True); return c.done(g)
def vault(g, x0, x1, half, z, rise, m, lip=.07, bev=.03, y=0):
    """A roof bowed from front to back."""
    n = few(18, 6); prism(g, [(y - half, z), *[(y - half * math.cos(math.pi * i / n), z + lip + rise * math.sin(math.pi * i / n)) for i in range(n + 1)], (y + half, z)], x0, x1, m, bev, 'x')
def blob(g, lumps, m, voxel=.03, smooth=8, ratio=.3):
    """Balls run together into one skin: a body, not a snowman. A lump is (where, how big) and how far it leans, in degrees."""
    bm = bmesh.new()
    for at, s, *rot in lumps:
        s = s if isinstance(s, tuple) else (s,) * 3; e = Matrix.Identity(4) if not rot else (Matrix.Rotation(math.radians(rot[0][2]), 4, 'Z') @ Matrix.Rotation(math.radians(rot[0][1]), 4, 'Y') @ Matrix.Rotation(math.radians(rot[0][0]), 4, 'X'))
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=1, matrix=Matrix.Translation(at) @ e @ Matrix.Diagonal((*s, 1)))
    o = g._o(bm); o.modifiers.clear(); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = few(voxel, .06); r.use_smooth_shade = True; k = o.modifiers.new('k', 'SMOOTH'); k.factor = .5; k.iterations = few(smooth, 4)
    if kit.LOW: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio
    return g.add(o, m)

class Hull:
    """A long round body lying along x: `rows` are (x, height of its middle, half its depth, half its height), and `n` how square it is."""
    def __init__(self, rows, n=2.4, y=0): self.rows, self.n, self.y = rows, n, y
    def ring(self, x):
        H = self.rows; i = next((k for k in range(len(H) - 1) if x <= H[k + 1][0]), len(H) - 2); a, b = H[i], H[i + 1]; h = b[0] - a[0]; u = max(0, (x - a[0]) / h)
        def slope(k, j): p, q = H[max(0, k - 1)], H[min(len(H) - 1, k + 1)]; return (q[j] - p[j]) / (q[0] - p[0])
        return [(2 * u ** 3 - 3 * u * u + 1) * a[j] + (u ** 3 - 2 * u * u + u) * h * slope(i, j) + (3 * u * u - 2 * u ** 3) * b[j] + (u ** 3 - u * u) * h * slope(i + 1, j) for j in (1, 2, 3)]
    def at(self, x, a, lift=0):
        """The point `a` degrees round from the side that faces us, up over the top."""
        z, d, h = self.ring(x); e = 2 / self.n; f = lambda v: math.copysign(abs(v) ** e, v); return Vector((x, self.y - (max(d, .001) + lift) * f(cos(a)), z + (max(h, .001) + lift) * f(sin(a))))
    def run(self, g, x0, x1, mats, paint=lambda x, a: 0, hole=None, cuts=(), lift=0, steps=64):
        """The skin from x0 to x1, closer together at its ends where it is round. `hole` is a bay let into it, (x, x, z, z). `paint` picks one of `mats` for each place, by x and by degrees round; `cuts` are where its colours change along x."""
        K, N = few(steps, 13), few(72, 16); xs = [(x0 + x1) / 2 - (x1 - x0) / 2 * math.cos(math.pi * k / K) for k in range(K + 1)]; bm = bmesh.new(); lay = bm.faces.layers.int.new('col'); rows = [[bm.verts.new(self.at(x, 360 * k / N, lift)) for k in range(N)] for x in xs]
        for p, q in zip(rows, rows[1:]):
            for k in range(N): bm.faces.new((p[k], q[k], q[(k + 1) % N], p[(k + 1) % N]))[lay] = k
        bm.faces.new(rows[0]); bm.faces.new(rows[-1]); every = lambda: bm.verts[:] + bm.edges[:] + bm.faces[:]
        for co, no in [((x, 0, 0), (1, 0, 0)) for x in [*cuts, *(hole[:2] if hole else ())]] + [((0, 0, z), (0, 0, 1)) for z in (hole[2:] if hole else ())]: bmesh.ops.bisect_plane(bm, geom=every(), plane_co=co, plane_no=no)
        if hole: bmesh.ops.delete(bm, geom=[f for f in bm.faces if hole[0] < f.calc_center_median().x < hole[1] and hole[2] < f.calc_center_median().z < hole[3]], context='FACES')
        mats = mats if isinstance(mats, list) else [mats]
        which = [paint(f.calc_center_median().x, 360 * (f[lay] + .5) / N) for f in bm.faces]
        o = _mesh(g, bm, mats[0]); [o.data.materials.append(m if not isinstance(m, str) else kit.mat(m)) for m in mats[1:]]; [setattr(f, 'material_index', k) for f, k in zip(o.data.polygons, which)]; return o
    def on(self, g, x, a, make, turn=0):
        """Something flat on it, square to the skin there: made facing us, its middle at the origin."""
        p = self.at(x, a); n = (self.at(x + .02, a) - self.at(x - .02, a)).cross(self.at(x, a + 2) - self.at(x, a - 2)).normalized(); n = n if n.dot(p - Vector((x, self.y, self.ring(x)[0]))) > 0 else -n
        c = Group(tuple(p)); make(c); c.done(g); c.o.rotation_euler = (n.to_track_quat('-Y', 'Z')).to_euler(); return c

# ── What a theme paints them with ──
class Skin:
    """One theme's paint and measures: `skin('hull')` is its material for that. `top` is where a roof may start; what hangs below it is the theme's own valance, cut where its load was cut.
    `ride` says which ride is being dressed, and so which of its parts are the two a person may paint (AREAS): those get a copy of their material that says so."""
    def __init__(self, theme): self.theme = theme; self.set = SKINS[theme]; self.floor, self.shelf, self.top = self.set['bay']; self.mod = None if theme == 'crate' else importlib.import_module(f'sets.{theme}'); self.ride = None
    def own(self, v):
        if v.startswith('metal:'): return self.mod.metal(v[6:])
        if v.startswith('neon:'): k = v.split(':'); return self.mod.neon(k[1], int(k[2]) if len(k) > 2 else 5)
        if v.startswith('call:'): return getattr(self.mod, v[5:])()
        if v == 'hazard': return kit.mat('yellow') if kit.LOW else hazard()
        return self.mod.M(v) if self.theme == 'starship' else kit.mat(v)
    def __call__(self, name):
        m = self.own(self.set['paint'][name]); area = next((k for k, roles in AREAS.get(self.ride, {}).items() if name in roles), None)
        return tagged(m, area) if area else m
def tagged(m, area):
    k = f'{area}/{m.name}'
    if k not in kit._m: c = kit._m[k] = m.copy(); c.name = k; c['area'] = area
    return kit._m[k]
# What a person may paint: the first is what they would call the colour of it, the second what sets it off. Never a face, an eye, glass, a tyre, a lamp, the water or the bay.
# The parts of one area start in one colour in every theme, because the small model has room for one.
AREAS = {
    'train': dict(paint=('main', 'mainD'), trim=('roof',)), 'ship': dict(paint=('ship',), trim=('shipB', 'funnel')), 'airship': dict(paint=('bagA',), trim=('bagC',)),
    'submarine': dict(paint=('sub',), trim=('subD',)), 'dragon': dict(paint=('beast',), trim=('cloth',)),
}
# The same two on the vehicle a theme already has, picked out by what they are made of and where they are, since it was made before anybody asked.
OWN = {
    'crate': lambda m, x, y, z: 'paint' if m == 'blue' else 'trim' if m in ('white', 'hat-crate') else None,
    'harvest': lambda m, x, y, z: 'paint' if m == 'barn' and x > -1.7 else 'trim' if m.startswith('oak') and abs(y) > .3 and z < .9 else None,
    'realm': lambda m, x, y, z: 'paint' if m == 'hat-realm' else 'trim' if m in ('oakL', 'oakD', 'oak') and (abs(y) > .3 and z < .9 or x < -1.55) else None,
    'sprawl': lambda m, x, y, z: 'paint' if m == 'crateN' and (x < -1.45 or z > 2) else 'trim' if m == 'oxide' else None,
    'starship': lambda m, x, y, z: 'paint' if m == 'hull' else 'trim' if m == 'hat-crew' else None,
}
def plain(scene):
    """Takes most of the colour out of a theme's own light and leaves where it falls: under a magenta lamp a white coat is a pink one before anybody chose a colour."""
    grey = lambda c: [max(c[:3]) * .82 + v * .1 for v in c[:3]]
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.data.color = grey(o.data.color)
    n = scene.world.node_tree; [n.links.remove(l) for l in list(n.links) if l.to_socket.name == 'Color' and l.to_node.type == 'BACKGROUND']; b = n.nodes['Background'].inputs[0]; b.default_value = (*grey(b.default_value), 1)
def only(area, own=None, white_is=.86):
    """Leaves one area in plain near-white and cuts everything else out of the picture, so the app can lay a colour under it (dock.css).
    `white_is` is lower where a theme's lamps are close, or every side of it comes out as bright as the next."""
    white, cut = bpy.data.materials.new('white-coat'), bpy.data.materials.new('cut')
    white.use_nodes = cut.use_nodes = True; b = white.node_tree.nodes['Principled BSDF'].inputs; b['Base Color'].default_value = (*(white_is,) * 3, 1); b['Roughness'].default_value = .5
    t = cut.node_tree; t.links.new(t.nodes.new('ShaderNodeHoldout').outputs[0], t.nodes['Material Output'].inputs[0]); bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if o.type not in ('MESH', 'CURVE'): continue
        c = o.matrix_world @ (sum((Vector(v) for v in o.bound_box), Vector()) / 8)
        for i, m in enumerate(o.data.materials): o.data.materials[i] = white if (own(m.name.split('.')[0].split(':')[-1], *c) if own else m.get('area')) == area else cut

def crate_bay(g, s):
    g.box((MID, .56, 1.22), (WIDE, .08, 1.44), 'inside', .03); [g.box((MID, .51, .82 + i * .34), (WIDE - .1, .03, .07), 'steel', .01) for i in range(4)]
def harvest_bay(g, s):
    s.mod.planks(g, MID, .55, WIDE, s.top - .53, .42, 'wall', 'sidingD', 12); g.box((MID, .09, 1.25), (WIDE, .66, .05), 'oakL', .015).visible_shadow = False; g.box((MID, -.25, 1.25), (WIDE, .04, .06), 'oak', .015)
def realm_bay(g, s):
    au = s.mod.metal('gold'); g.box((MID, .55, 1.28), (WIDE, .07, 1.3), 'night', .02); [g.box((MID, .505, z), (WIDE - .1, .02, .035), 'nightD', 0) for z in (.98, 1.62)]
    for z in (.83, 1.43): [prism(g, [(-1.05 + i * .68 + x, z + v) for x, v in ((0, .1), (.065, 0), (0, -.1), (-.065, 0))], .485, .515, au, .008) for i in range(5)]
    g.box((MID, 0, 1.245), (WIDE - .06, 1.06, .055), 'oakL', .015); g.box((MID, -.535, 1.245), (WIDE - .1, .02, .03), au, 0)
def realm_finish(g, s): [g.box((x, -.55, z), (.13, .15, .07), s.mod.metal('gold'), .015) for x in (X0 + .02, X1 - .02) for z in (s.floor + .06, 1.245, s.top - .08)]
def sprawl_bay(g, s):
    n = s.mod; g.box((MID, .5, 1.32), (WIDE, .1, 1.42), 'crateN', .03)
    for x in n.DOCK_X:
        for z in n.DOCK_Z: c = z + (.24 if z < 1 else .27); g.box((x, .44, c), (.6, .05, .52), 'hole', .02); n.frame(g, x, .4, c, .48, .38, .012, n.neon('off', 0))
    g.box((MID, 0, 1.225), (WIDE - .04, .98, .06), 'gun', .015)
def sprawl_finish(g, s): n = s.mod; [line(g, [(a, -.665, s.floor - .02), (b, -.665, s.floor - .02)], .02, n.neon('pink', 6)) for a, b in ((X0 + .06, 1.02), (1.16, X1 - .04))]; [n.rivets(g, [(x, -.62, s.floor + .2 + i * .34) for i in range(4)], .024) for x in (X0 + .02, X1 - .02)]
def starship_bay(g, s):
    M = s.mod.M; g.box((MID, .5, 1.15), (WIDE, .1, 1.46), M('sky'), .02); [g.box((.31 + (i - 1.5) * .68, .43, 1.15), (.07, .06, 1.4), M('midD'), .02) for i in range(4)]; g.box((MID, .4, 1.8), (WIDE - .2, .1, .06), M('cyan'), .02)
    g.box((MID, .1, 1.055), (WIDE - .06, .8, .07), M('mid'), .025); [s.mod.puck(g, (-1.05 + i * .68, -.06, z - .01), .27, .03, M('deep'), .01) for i in range(5) for z in (s.floor, 1.09)]
def valance(g, s, a, b, n, top=.14, y=-.74):
    """A scalloped edge under a roof, in two cloths. Its tongues end where the second row's tops begin."""
    w = (WIDE + .24) / n
    for i in range(n): x = X0 - .12 + w * (i + .5); prism(g, [(x - w / 2 + .004, s.top + top), *[(x - math.cos(math.pi * k / 10) * (w / 2 - .004), s.top + .09 - math.sin(math.pi * k / 10) * .07) for k in range(11)], (x + w / 2 - .004, s.top + top)], y - .05, y, s(a if i % 2 == 0 else b), .008)
def straw(h, s): s.mod.straw_hat(h, (0, .06, .37), 'farm', (-12, 0)).o.scale = (.62,) * 3
def crown(h, s):
    au = s.mod.metal('gold'); c = Group((0, .04, .36), 0, 1, (-10, 0)); lathe(c, (0, 0, 0), [(.23, 0), (.24, .02), (.25, .12), (.235, .13)], au, soft=False)
    for i in range(6): a = 60 * i + 30; q = Group((cos(a) * .235, sin(a) * .235, .1), a + 90); prism(q, [(-.1, 0), (.1, 0), (0, .19)], -.02, .02, au, .008); q.ball((0, 0, .2), .035, 'gem' if i % 2 else 'potB'); q.done(c)
    c.done(h)

SKINS = {
    'crate': dict(bay=(.53, None, 1.9), inside=crate_bay, hat=lambda h, s: hard_hat(h), paint=dict(
        bed='dark', lip='hazard', post='white', roof='white', roofD='blue', main='blue', mainD='blueDD', dark='dark', second='yellow', trim='white', steel='steel', steelD='steelD', brass='yellow', glass='pane', shine='glass', lamp='lampY', wheel='red', woodD='woodD', puff='white',
        ship='blueD', shipB='red', cabin='white', funnel='red', water='sea', waterL='seaL', foam='white', bagA='blue', bagB='white', bagC='yellow', car='wood', carD='woodD', sub='orange', subD='red', subT='white', bubble='glass',
        beast='limb', belly='paper', horn='tape', spike='yellow', cloth='red', tent='white', eye='white', pupil='ink', cheek='cheek')),
    'harvest': dict(bay=(.57, 1.275, 2.03), inside=harvest_bay, valance=('roof', 'trim', 13), hat=straw, paint=dict(
        bed='oakL', lip='oak', post='oakD', roof='barn', roofD='trim', main='leafD', mainD='leaf', dark='iron', second='corn', trim='trim', steel='stone', steelD='iron', brass='call:brass', glass='pane', shine='glass', lamp='flame', wheel='barn', woodD='oakDD', puff='white',
        ship='barn', shipB='corn', cabin='siding', funnel='corn', water='roof', waterL='seaL', foam='white', bagA='pumpkin', bagB='cream', bagC='leafD', car='wicker', carD='wickerD', sub='plum', subD='leaf', subT='cream', bubble='glass',
        beast='pumpkin', belly='cream', horn='cream', spike='corn', cloth='leafD', tent='trim', eye='white', pupil='button', cheek='cheek')),
    'realm': dict(bay=(.675, 1.275, 1.88), inside=realm_bay, finish=realm_finish, valance=('roof', 'belly', 14), hat=crown, paint=dict(
        bed='oak', lip='metal:gold', post='oakD', roof='coverB', roofD='metal:gold', main='hat-realm', mainD='velvetD', dark='metal:iron', second='metal:gold', trim='metal:gold', steel='ironL', steelD='metal:iron', brass='metal:gold', glass='soot', shine='glass-lit', lamp='glass-lit', wheel='oakL', woodD='oakD', puff='horn',
        ship='oak', shipB='hat-realm', cabin='oakL', funnel='hat-realm', water='coverB', waterL='bookB', foam='parch', bagA='hat-realm', bagB='parch', bagC='metal:gold', car='oak', carD='oakD', sub='coverB', subD='hat-realm', subT='metal:gold', bubble='tin',
        beast='hat-realm', belly='parch', horn='horn', spike='metal:gold', cloth='coverB', tent='metal:gold', eye='white', pupil='pupil', cheek='cheek')),
    'sprawl': dict(bay=(.64, 1.26, 1.99), inside=sprawl_bay, finish=sprawl_finish, paint=dict(
        bed='crateN', lip='hole', post='crateN', roof='petrol', roofD='neon:pink', main='wyrm', mainD='petrol', dark='gun', second='oxide', trim='steelN', steel='steelN', steelD='gun', brass='neon:amber', glass='hole', shine='neon:cyan', lamp='neon:ice:8', wheel='oxide', woodD='tar', puff='gloveN',
        ship='crateN', shipB='oxide', cabin='petrol', funnel='oxide', water='petrol', waterL='cabin', foam='neon:cyan', bagA='wyrm', bagB='petrol', bagC='oxide', car='crateN', carD='neon:pink', sub='petrol', subD='oxide', subT='steelN', subL='neon:cyan', bubble='neon:ice:2',
        beast='wyrm', belly='gloveN', horn='steelN', spike='neon:pink', cloth='oxide', tent='crateN', eye='white_', pupil='hole', cheek='neon:pink')),
    'starship': dict(bay=(.45, 1.09, 1.89), inside=starship_bay, paint=dict(
        bed='midD', lip='lampA', post='mid', roof='hull', roofD='hat-crew', main='hat-crew', mainD='midD', dark='deep', second='amber', trim='hull', steel='steel2', steelD='midD', brass='amber', glass='face', shine='shine', lamp='lampA', wheel='amber', woodD='midD', puff='tick',
        ship='hull', shipB='hat-crew', cabin='hull', funnel='hat-crew', water='chamber', waterL='cyan', foam='tick', bagA='hat-crew', bagB='hull', bagC='amber', car='midD', carD='cyan', sub='amber', subD='hat-crew', subT='hull', bubble='gem',
        beast='sea', belly='hull', horn='amber', spike='cyan', cloth='hat-crew', tent='hull', eye='tick', pupil='face', cheek='planetL')),
}
C.update({'sea': (0x2f8fe0, .25), 'seaL': (0x6fbdf7, .3), 'cheek': (0xff9a8a, .7), 'wyrm': (0x6a4bc4, .38)})

def hard_hat(h): c = Group((.0, .06, .36), 0, .62, (-14, 0)); hat(c, 0, 'none'); c.done(h)

# ── What every one of them has: the bay, and the few things on it more than once ──
def bay(g, s, post=True, lip=True):
    """The floor, the shelf, the back wall and the two ends, open towards us."""
    F, T = s.floor, s.top; s.set['inside'](g, s); g.box((MID, 0, F - .07), (WIDE + .1, 1.24, .14), s('bed'), .03)
    if lip: g.box((MID, Y, F - .06), (WIDE + .1, .06, .1), s('lip'), .02)
    if post:
        for x in (X0 + .02, X1 - .02): g.box((x, 0, (F + T) / 2), (.09, 1.22, T - F + .04), s('post'), .03)
    if 'finish' in s.set: s.set['finish'](g, s)
def wheel(g, at, r, s, spokes=8, depth=.14, pin=None):
    """An engine's wheel: a rim, spokes and a boss. `pin` is where its rod is held, in degrees."""
    c = Group(at); w = s('wheel'); hoop(c, (0, 0, 0), r * .9, r * .13, s('steel')); hoop(c, (0, 0, 0), r * .76, r * .12, w)
    for i in range(spokes): a = 360 * i / spokes; c.tube([(0, 0, 0), (cos(a) * r * .75, 0, sin(a) * r * .75)], r * .075, w)
    c.rod((0, 0, 0), r * .26, depth, w, (90, 0, 0), .02); c.ball((0, -depth * .5, 0), r * .13, s('brass')); return c.done(g)
def truckle(g, at, r, s):
    """A plain small wheel, for under the bay."""
    c = Group(at); c.rod((0, 0, 0), r, .13, s('steelD'), (90, 0, 0), .03); c.rod((0, -.05, 0), r * .72, .08, s('wheel'), (90, 0, 0), .02); c.ball((0, -.1, 0), r * .24, s('brass')); return c.done(g)
def port(g, r, s, rim='brass'):
    """A porthole, facing us, its middle at the origin."""
    g.rod((0, 0, 0), r, .07, s(rim), (90, 0, 0), .025); g.rod((0, -.025, 0), r * .74, .06, s('glass'), (90, 0, 0), .015); k = g.box((-r * .2, -.06, r * .14), (r * .13, .012, r * .62), s('shine'), .004, (0, 32, 0)); return k
def puffs(g, at, m, size=1):
    [g.ball((at[0] + x * size, at[1], at[2] + z * size), r * size, m) for x, z, r in ((0, 0, .12), (.17, .1, .16), (.37, .16, .12))]

# ── The five ──
def train(g, s):
    F, T = s.floor, s.top; bay(g, s); vault(g, X0 - .1, X1 + .1, .74, T, .28, s('roof'), .07); g.box((MID, -.745, T + .045), (WIDE + .1, .02, .035), s('roofD'), .006); 'valance' in s.set and valance(g, s, *s.set['valance']); [vault(g, x - .035, x + .035, .75, T + .012, .28, s('roofD'), .075, .01) for x in (X0 + .3, MID, X1 - .3)]; g.box((MID, 0, F - .17), (WIDE - .3, .7, .1), s('dark'), .02)
    for y in (-.5, .5): g.box((-.35, y, .035), (5.55, .09, .07), s('steel'), .02)
    for i in range(12): g.box((-2.95 + i * .47, 0, .0), (.2, 1.5, .06), s('woodD'), .015)
    r = .2 + (F - .53) * .4
    for x in (-.98, -.44, 1.08, 1.62): truckle(g, (x, -.5, r + .08), r, s)
    # The engine: a fat boiler, a tall chimney, and a cab somebody can stand up in.
    g.box((-2.28, 0, .52), (1.44, 1.0, .16), s('dark'), .03); g.box((-2.28, -.51, .52), (1.44, .04, .07), s('lip'), .01); g.box((-1.52, 0, .46), (.16, .24, .12), s('steelD'), .03)
    b = 1.06; g.rod((-2.5, 0, b), .45, .9, s('main'), (0, 90, 0), .03, seg=64); g.rod((-2.95, 0, b), .47, .16, s('steelD'), (0, 90, 0), .04, seg=64); g.rod((-3.03, 0, b), .3, .06, s('steel'), (0, 90, 0), .02)
    for x in (-2.72, -2.24): g.rod((x, 0, b), .465, .06, s('brass'), (0, 90, 0), .015, seg=64)
    lathe(g, (-2.76, 0, b + .36), [(.15, 0), (.13, .2), (.15, .42), (.2, .58), (.25, .7), (.24, .76), (.17, .77), (.15, .7)], s('dark')); hoop(g, (-2.76, 0, b + 1.09), .235, .035, s('brass'), (0, 0, 0))
    lathe(g, (-2.38, 0, b + .38), [(.17, 0), (.15, .08), (.15, .18), (.1, .28), (0, .31)], s('brass'))
    g.box((-1.84, 0, 1.2), (.54, 1.12, 1.24), s('main'), .05); vault(g, -2.2, -1.5, .66, 1.84, .13, s('roof'), .05)
    g.box((-1.84, -.55, 1.46), (.38, .05, .4), s('trim'), .05); g.box((-1.84, -.57, 1.46), (.29, .05, .31), s('glass'), .04); g.box((-1.88, -.6, 1.46), (.04, .012, .22), s('shine'), .004, (0, 26, 0)); g.box((-1.84, -.56, .96), (.38, .03, .3), s('mainD'), .02)
    g.rod((-3.06, 0, 1.52), .11, .16, s('brass'), (0, 90, 0), .03); g.rod((-3.13, 0, 1.52), .085, .05, s('lamp'), (0, 90, 0), .02)
    for x in (-2.44, -1.8): wheel(g, (x, -.54, .38), .32, s); [wheel(g, (x, .5, .38), .32, s, 4)]
    truckle(g, (-2.92, -.52, .25), .18, s); g.box((-2.92, -.52, .56), (.34, .18, .2), s('mainD'), .04)
    line(g, [(-2.44 + .12, -.66, .3), (-1.8 + .12, -.66, .3)], .035, s('steel')); line(g, [(-2.8, -.66, .54), (-2.32, -.66, .3)], .025, s('steel'))
    prism(g, [(-3.17, .1), (-3.0, .1), (-3.0, .48), (-3.06, .48)], -.46, .46, s('second'), .02); [g.box((-3.12, y, .28), (.05, .05, .36), s('trim'), .01, (0, -16, 0)) for y in (-.3, -.1, .1, .3)]
    puffs(g, (-2.62, 0, 2.2), s('puff'))

def ship(g, s):
    F, T = s.floor, s.top; bay(g, s, lip=False)
    # Her outline from above, and how high her side stands along it: the bow up, the rest level with the bay's floor.
    A, B = -3.1, 2.4; beam = lambda x: .72 * min(1, max(0, (x - A) / 1.5)) ** .55 * min(1, max(0, (B - x) / .2)) ** .42; rail = lambda x: F + .02 + .56 * max(0, min(1, (-1.5 - x) / 1.45)) ** 1.6 + .2 * max(0, min(1, (x - 2.14) / .16))
    n = few(40, 12); xs = [A + (B - A) * (1 - math.cos(math.pi * k / n)) / 2 for k in range(n + 1)]; loop = [(x, -beam(x)) for x in xs] + [(x, beam(x)) for x in xs[-2:0:-1]]
    def side(top, m, out=0):
        """Her side from the water up to `top`, a height at x: drawn in toward the keel, and more so at the bow."""
        bm = bmesh.new(); R = few(6, 2); rows = []
        for j in range(R + 1): rows.append([bm.verts.new((x + (.3 * (1 - top(x) * j / R / rail(x)) * max(0, (-1.5 - x) / 1.6)), y * (.86 + .14 * j / R * top(x) / rail(x)) + math.copysign(out, y), top(x) * j / R)) for x, y in loop])
        for p, q in zip(rows, rows[1:]): [bm.faces.new((p[i], p[(i + 1) % len(p)], q[(i + 1) % len(p)], q[i])) for i in range(len(p))]
        return _mesh(g, bm, m)
    side(rail, s('ship')); side(lambda x: .25, s('shipB'), .012); u = lambda x: F / rail(x); prism(g, [(min(2.3, max(-2.7, x + .3 * (1 - u(x)) * max(0, (-1.5 - x) / 1.6))), y * (.86 + .14 * u(x)) * .88) for x, y in loop if -2.75 < x < 2.36], F - .1, F - .01, s('bed'), .01, 'z')
    g.tube([(x, y * 1.01, rail(x)) for x, y in loop], .05, s('trim'), True)
    [g.rod((x, -.7, F * .72), .06, .04, s('brass'), (90, 0, 0), .012) for x in (-1.1, -.5, .1, .7, 1.3, 1.9)]
    # The wheelhouse and its funnel, a lifebuoy, and the hold's own roof.
    z = F + .1; g.box((-2.02, 0, z + .36), (.86, .8, .66), s('cabin'), .06); g.box((-2.04, 0, z + .9), (.74, .78, .54), s('cabin'), .06); g.box((-2.1, 0, z + .95), (.68, .82, .24), s('glass'), .03); [g.box((x, -.4, z + .95), (.06, .05, .25), s('cabin'), .01) for x in (-2.24, -1.98)]; g.box((-2.06, 0, z + 1.18), (.9, .96, .09), s('shipB'), .04)
    f = Group((-1.98, 0, z + 1.2), 0, min(1, (1.16 - z) / .53), (0, 6)); lathe(f, (0, 0, 0), [(.2, 0), (.2, .02), (.19, .5), (.19, .52)], s('funnel'), soft=False); lathe(f, (0, 0, .22), [(.2, 0), (.205, .01), (.202, .15), (.198, .16)], s('trim'), soft=False); hoop(f, (0, 0, .53), .18, .045, s('dark'), (0, 0, 0)); f.done(g)
    hoop(g, (-2.05, -.43, z + .42), .14, .05, s('second')); g.box((MID, 0, T + .06), (WIDE + .2, 1.4, .12), s('shipB'), .05); g.box((MID, -.705, T + .06), (WIDE, .02, .04), s('trim'), .008); 'valance' in s.set and valance(g, s, 'shipB', *s.set['valance'][1:], .13, -.7)
    # Two cowls to let the air in, and the sea, which thins away at both ends.
    for x in (1.3, 1.72): g.rod((x, .1, T + .19), .075, .18, s('funnel')); c = Group((x, .06, T + .31), -38, 1, (76, 0)); lathe(c, (0, 0, -.1), [(0, 0), (.09, .02), (.13, .1), (.15, .19), (.14, .2), (.12, .17), (0, .15)], s('funnel')); c.rod((0, 0, .075), .115, .02, s('dark'), bev=0); c.done(g)
    for y, h, m, p in ((.74, .2, 'waterL', 2), (-.8, .24, 'water', 1.2), (-.96, .15, 'waterL', 0)):
        n = 90; up = lambda i: (h + .045 * math.sin(i * .42 + p)) * min(1, math.sin(math.pi * i / n) * 4) ** .7 - .02
        prism(g, [(-3.14 + 5.58 * i / n, up(i)) for i in range(n + 1)] + [(-3.14 + 5.58 * i / n, -.05 * min(1, math.sin(math.pi * i / n) * 4) - .025) for i in range(n, -1, -1)], y, y + .12, s(m), .015)
    [g.ball((-2.86 + x, -.84, z_), r, s('foam')) for x, z_, r in ((0, .2, .08), (.13, .25, .1), (.28, .21, .08), (.4, .19, .06))]

def airscrew(g, at, r, s, turn, part=None, blades=3):
    """A propeller on its boss, its face the way `turn` says."""
    c = Group(at, turn, 1, (0, 0), part)
    for i in range(blades): a = 360 * i / blades + 20; b = Group((0, 0, 0), 0, 1, (0, a)); b.ball((0, 0, r * .55), (r * .2, .035, r * .46), s('trim')).rotation_euler = (0, 0, .5); b.done(c)
    c.rod((0, 0, 0), r * .17, .12, s('brass'), (90, 0, 0), .02); c.ball((0, -.07, 0), r * .15, s('brass')); return c.done(g)
def fin(g, pts, y, d, m, stripe=None):
    prism(g, rounded(pts, .06), y - d / 2, y + d / 2, m, .025)

def airship(g, s):
    """The balloon is the roof: fat at the nose, where the bay is not under it, and drawn down to a tail with fins."""
    F, T = s.floor, s.top; bay(g, s); k = T - 1.9
    e = Hull([(x, z - .03, d, h) for x, z, d, h in [(-3.12, 1.98, .01, .01), (-3.08, 1.98, .16, .17), (-2.9, 1.98, .34, .34), (-2.45, 1.98, .54, .46), (-1.9, 2.02, .62, .43), (-1.4, 2.06 + k * .4, .64, .38 - k * .3), (.3, 2.09 + k * .5, .62, .34 - k * .5), (1.6, 2.1 + k * .6, .46, .27 - k * .6), (2.2, 2.1 + k * .6, .24, .17), (2.36, 2.1 + k * .6, .1, .08), (2.4, 2.1 + k * .6, .01, .01)]], 2, .12)
    e.run(g, -3.12, 2.4, [s('bagA'), s('bagB'), s('bagC')], lambda x, a: 2 if x < -2.86 or x > 2.12 else int(a // 30) % 2, cuts=(-2.86, 2.12))
    for x in (-1.62, .3): o = e.run(g, x - .04, x + .04, s('bagC'), lift=.012, steps=4)
    fin(g, [(1.55, 2.2), (2.1, 2.1), (2.42, 2.46), (2.02, 2.46)], .12, .07, s('bagC')); fin(g, [(1.95, 2.1), (2.3, 2.1), (2.46, 1.72), (2.2, 1.66)], .12, .07, s('bagC')); prism(g, rounded([(1.5, -.2), (2.15, -.12), (2.4, -.66), (2.05, -.66)], .05), 2.07 + k * .6, 2.13 + k * .6, s('bagC'), .02, 'z')
    # The gondola: a hull under the bay that runs on forward into an open cockpit below the nose.
    g.box((MID, Y, T + .02), (WIDE + .1, .1, .1), s('trim'), .03)
    prism(g, rounded([(-2.62, F + .36), (-2.5, F - .1), (-1.9, F - .36), (1.95, F - .36), (2.24, F - .2), (2.3, F - .04), (-1.46, F - .04), (-1.46, F + .36)], [.03, .2, .3, .15, .06, .02, .02, .03]), -.6, .6, s('car'), .05)
    line(g, [(-2.6, -.6, F + .36), (-1.5, -.6, F + .36)], .035, s('trim')); prism(g, rounded([(-2.42, F + .36), (-2.2, F + .36), (-2.3, F + .62), (-2.42, F + .62)], .04), -.4, .4, s('glass'), .01)
    g.rod((-2.02, -.6, F + .08), .13, .06, s('brass'), (90, 0, 0), .02); g.rod((-2.02, -.62, F + .08), .09, .05, s('glass'), (90, 0, 0), .015); [g.box((x0 + w / 2, -.602, z), (w, .02, .022), s('carD'), 0) for x0, w, z in ((-2.3, 4.45, F - .16), (-2.06, 4.0, F - .26))]
    for y in (-.5, .45): line(g, [(-2.45, y, F + .36), (-2.6, y * .7, 1.68)], .02, s('steelD')); line(g, [(-1.7, y, F + .36), (-1.95, y * .8, 1.68)], .02, s('steelD'))
    g.rod((2.2, -.1, 1.0), .12, .3, s('steelD'), (0, 90, 0), .04); airscrew(g, (2.32, -.16, 1.0), .4, s, 58)

def submarine(g, s):
    """A round boat with the bay let into her side, a tower to stand in, and a brass eye."""
    F, T = s.floor, s.top; bay(g, s, post=True, lip=False); c = 1.2; h = (T + .05 - c) / .833; low = F - .1
    e = Hull([(-3.1, 1.06, .01, .01), (-3.06, 1.06, .25, .25), (-2.9, 1.06, .47, .48), (-2.5, 1.08, .67, .71), (-2.0, 1.12, .75, .84), (-1.45, 1.18, .77, h * .97), (-.8, c, .77, h), (1.5, c, .77, h), (1.98, c, .7, h * .9), (2.2, c, .48, h * .6), (2.27, c, .01, .01)], 3)
    e.run(g, -3.1, 2.27, [s('sub'), s('subD')], lambda x, a: int(a > 205 and a < 335), (X0, X1, low, T + .05))
    g.tube([(x, -.75, z) for x, z in rounded([(X0, low - .02), (X0, T + .06), (X1, T + .06), (X1, low - .02)], .06)], .06, s('subT'), True)
    if 'subL' in s.set['paint']: g.tube([(x, -.81, z) for x, z in rounded([(X0, low - .02), (X0, T + .06), (X1, T + .06), (X1, low - .02)], .06)], .018, s('subL'), True)
    e.on(g, -2.36, 14, lambda c: (port(c, .3, s, 'subT'), [c.ball((cos(a) * .255, -.04, sin(a) * .255), .02, s('subD')) for a in range(0, 360, 45)])); e.on(g, -2.93, 22, lambda c: (c.rod((0, 0, 0), .1, .12, s('subT'), (90, 0, 0), .02), c.rod((0, -.05, 0), .075, .06, s('lamp'), (90, 0, 0), .02)))
    [e.on(g, x, 58, lambda c: c.ball((0, 0, 0), (.03, .015, .03), s('subT'))) for x in [X0 + .1 + i * .38 for i in range(9)]]
    # The tower, with its periscope looking where she is going, and a plane to steer her down by.
    prism(g, [(x, y) for x, y in rounded([(-2.42, -.02), (-2.2, -.32), (-1.72, -.32), (-1.56, 0), (-1.72, .32), (-2.2, .32)], .1)], 1.76, 2.17, s('sub'), .05, 'z'); prism(g, rounded([(-2.48, -.02), (-2.22, -.37), (-1.7, -.37), (-1.5, 0), (-1.7, .37), (-2.22, .37)], .1), 2.13, 2.21, s('subT'), .03, 'z')
    q = Group((-2.0, -.05, 2.18)); line(q, [(0, 0, 0), (0, 0, .2), (-.14, 0, .2)], .05, s('steel')); q.rod((-.19, 0, .2), .075, .1, s('subT'), (0, 90, 0), .02); q.rod((-.245, 0, .2), .05, .02, s('glass'), (0, 90, 0), 0); q.done(g); g.rod((-1.75, -.02, 2.26), .02, .26, s('steel'))
    prism(g, rounded([(-2.2, -.62), (-1.74, -.62), (-1.66, -1.0), (-2.0, -1.0)], .07), .66, .74, s('subD'), .03, 'z')
    prism(g, rounded([(1.86, 1.9), (2.2, 1.7), (2.42, 2.3), (2.16, 2.36)], .06), -.05, .05, s('subD'), .025); g.rod((2.3, 0, 1.1), .1, .14, s('steelD'), (0, 90, 0), .03); airscrew(g, (2.3, -.16, 1.1), .38, s, 58)
    [setattr(g.ball(at, r, s('bubble')), 'visible_shadow', False) for at, r in (((-2.86, -.3, 1.78), .07), ((-2.72, -.3, 1.98), .1), ((-2.86, -.3, 2.22), .055), ((-2.66, -.3, 2.36), .035))]

def wing(g, at, size, s, tilt=(0, 0), part=None):
    """A small wing, more hope than lift: an arm, three fingers and the skin between them, which all stays above the wrist so nothing hangs over the load."""
    c = Group(at, 0, size, tilt, part); wrist = (.1, .74); tips = [(.16, 1.2), (.62, 1.18), (1.0, .96)]; end = (.36, .78); pts = [(.08, .68), tips[0]]; ts = (.5, 1) if kit.LOW else (.2, .4, .6, .8, 1)
    for (ax, az), (bx, bz) in zip(tips, tips[1:] + [end]): mx, mz = (ax + bx) / 2 * .8 + .02, (az + bz) / 2 * .8 + .15; pts += [(ax * (1 - t) ** 2 + mx * 2 * t * (1 - t) + bx * t * t, az * (1 - t) ** 2 + mz * 2 * t * (1 - t) + bz * t * t) for t in ts]
    prism(c, pts, -.03, .03, s('cloth'), .012); line(c, [(.03, 0, 0), (wrist[0], 0, wrist[1])], .06, s('beast')); [line(c, [(wrist[0], 0, wrist[1]), (x * .97, 0, z * .98)], .04, s('beast')) for x, z in tips]; c.ball((wrist[0], -.03, wrist[1]), .07, s('beast')); return c.done(g)
def dragon_head(g, at, turn, size, s, part=None, tilt=(0, 0)):
    """Mostly eyes and cheeks. Made facing us and turned after, so its face is the same from wherever it is met."""
    h = Group(at, turn, size, tilt, part); blob(h, [((0, 0, 0), (.47, .44, .43)), ((0, -.4, -.14), (.33, .34, .25)), ((-.24, -.2, -.13), .24), ((.24, -.2, -.13), .24), ((0, .2, -.2), (.3, .3, .34))], s('beast'), .026, 10)
    h.ball((0, -.42, -.25), (.29, .31, .17), s('belly'))
    for k in (-1, 1):
        h.ball((k * .2, -.32, .16), (.155, .13, .185), s('eye')); h.ball((k * .185, -.425, .15), (.09, .05, .12), s('pupil')); h.ball((k * .185 + .035, -.468, .2), (.03, .014, .038), s('eye')); h.ball((k * .185 - .03, -.466, .1), (.016, .01, .02), s('eye'))
        h.ball((k * .1, -.715, -.04), (.032, .025, .026), s('pupil')); h.ball((k * .34, -.36, -.12), (.075, .04, .055), s('cheek'))
        for j, (r, l) in enumerate(((.075, 0), (.06, .12), (.042, .23), (.02, .32))): h.ball((k * (.2 + l * .22), .1 + l * .35, .38 + l * .9), (r, r, r * 1.5), s('horn'))
        f = Group((k * .43, .06, .04), 0, 1, (0, k * 62)); prism(f, rounded([(-.09, 0), (.09, 0), (.16, .3), (.03, .24), (-.05, .36), (-.12, .2)], .03), -.03, .03, s('cloth'), .012); f.done(h)
    h.tube([(-.2, -.6, -.2), (-.12, -.68, -.245), (0, -.71, -.25), (.12, -.68, -.245), (.2, -.6, -.2)], .017, s('pupil'))
    for y, z, r in ((-.06, .43, .085), (.2, .4, .1), (.38, .2, .1)): h.ball((0, y, z), (r * .55, r, r * 1.25), s('spike'))
    if 'hat' in s.set: s.set['hat'](h, s)
    return h.done(g)
def dragon(g, s):
    """The bay is a howdah on its back, and it has been asked not to run."""
    F, T = s.floor, s.top; bay(g, s); g.box((MID, Y, T + .02), (WIDE + .1, .1, .1), s('trim'), .03)
    q = 9; w = (WIDE + .3) / q # a tent for a roof, in panels, each with its own tongue
    for i in range(q): x = X0 - .15 + w * (i + .5); m = s('cloth' if i % 2 else 'tent'); prism(g, [(-.8, T + .05), *[(.8 * v, T + .12 + .24 * (1 - abs(v)) ** .8) for v in [k / 6 - 1 for k in range(13)]], (.8, T + .05)], x - w / 2, x + w / 2, m, .006, 'x'); prism(g, [(x - w / 2 + .004, T + .1), *[(x - math.cos(math.pi * k / 10) * (w / 2 - .004), T + .06 - math.sin(math.pi * k / 10) * .07) for k in range(11)], (x + w / 2 - .004, T + .1)], -.83, -.78, m, .008)
    [g.ball((x, 0, T + .4), .08, s('spike')) for x in (X0 - .06, X1 + .06)]
    # The body is what is left under the floor and in front of it: a chest, a belly, four short legs and a tail held up out of the way.
    g.box((MID, 0, F - .015), (WIDE - .06, 1.2, .03), s('bed'), .01); m = F - .24; blob(g, [((-1.95, 0, .82), (.52, .55, .6)), ((-2.12, -.02, 1.25), (.34, .36, .42)), *[((-1.5 + .4 * k, 0, m), (.5, .57, .17)) for k in range(9)], ((1.78, 0, m), (.42, .58, .18)), *[((2.16 + .2 * math.sin(k * .25), .08, F - .16 + k * .1), .2 - k * .013) for k in range(10)],
        *[((x, y, .2), (.19, .2, .26)) for x in (-1.85, 1.62) for y in (-.42, .4)]], s('beast'), .034, 10)
    for x in (-1.85, 1.62): f = g.ball((x - .05, -.5, .09), (.25, .22, .11), s('beast')); [g.ball((x - .22 + k * .12, -.68, .07), (.05, .05, .05), s('horn')) for k in range(3)]; g.ball((x - .05, .42, .09), (.25, .22, .11), s('beast'))
    blob(g, [((-2.09, -.1, .8), (.44, .43, .5)), ((-2.2, -.1, 1.2), (.29, .29, .4))], s('belly'), .03, 8)
    prism(g, rounded([(2.3 + x * .15, F + .76 + z * .34) for x, z in ((-.34, -.12), (.34, -.12), (1, .28), (0, 1), (-1, .28))], [.02, .02, .07, .05, .07]), .02, .14, s('spike'), .03)
    [g.ball((x, .1, z), (.09, .06, .12), s('spike')) for x, z in ((-1.82, 1.5), (-1.66, 1.25))]
    # Its saddle cloth, scalloped, over a girth at each end.
    q = 14; w = (WIDE + .1) / q
    for i in range(q): x = X0 - .05 + w * (i + .5); prism(g, [(x - w / 2 + .004, F - .1), *[(x - math.cos(math.pi * k / 8) * (w / 2 - .004), F - .17 - math.sin(math.pi * k / 8) * .1) for k in range(9)], (x + w / 2 - .004, F - .1)], -.66, -.61, s('cloth' if i % 2 else 'tent'), .008)
    wing(g, (-1.72, -.86, 1.06 + T - 1.9), .92, s); wing(g, (-1.98, .7, 1.12), .84, s)
    dragon_head(g, (-2.42, -.2, 1.74), -48, .98, s)

# ── In small: the same six for three.js, drawn at 160 pixels and seen at 28. Shorter and fatter, six things aboard, and what moves is a part by name ──
part = lambda name, at=(0, 0, 0), turn=0, tilt=(0, 0): Group(at, turn, 1, tilt, name)
def bead(g, at, r, m, seg=10):
    bm = bmesh.new(); r = r if isinstance(r, tuple) else (r,) * 3; bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(5, seg * 2 // 3), radius=1, matrix=Matrix.Diagonal((*r, 1))); return _mesh(g, bm, m, at)
def disc(g, at, r, d, m, rot=(90, 0, 0), seg=16, r2=None): return g.rod(at, r, d, m, rot, 0, r2, seg)
def roller(g, name, at, r, s, m='wheel', rim='steelD'):
    """A wheel you can see turning: a rim, a face and a cross on it."""
    c = part(name, at); disc(c, (0, 0, 0), r, .16, s(rim)); disc(c, (0, -.05, 0), r * .7, .1, s(m)); [c.box((0, -.105, 0), (r * 1.2, .02, r * .26), s('brass'), 0, (0, a, 0)) for a in (45, 135)]; bead(c, (0, -.11, 0), r * .3, s('brass'), 8); return c.done(g)
def aboard(g, s, x, z, step=.47, size=.44, up=None):
    [s.set['cargo'](g, (x + i % 3 * step, -.12, z + i // 3 * (up or size * 1.02)), size, i, s) for i in range(6)]
def hold(g, s, x0, x1, z, top, x=None, bed=True):
    """The bay in small: a floor, a back in the dark of the hold, two ends and what is aboard."""
    m, w = (x0 + x1) / 2, x1 - x0; g.box((m, .3, (z + top) / 2), (w, .06, top - z), s('back'), 0)
    if bed: g.box((m, 0, z - .05), (w + .06, .76, .12), s('lip'), .02)
    [g.box((q, 0, (z + top) / 2), (.07, .74, top - z), s('post'), .015) for q in (x0 + .02, x1 - .02)]; aboard(g, s, m - .47, z + .015)
def puff3(g, x, z, s, r=.12):
    for n, (dx, dz, k) in zip(('puff1', 'puff2'), ((0, 0, 1), (.2, .15, 1.35))): c = part(n, (x + dx, 0, z + dz)); bead(c, (0, 0, 0), r * k, s('puff'), 10); c.done(g)
def screw(g, at, r, s):
    """A propeller that turns about its own shaft, whichever way that points: its mount is turned, and it is not."""
    m = part('mount', at, 52); c = part('prop'); [c.box((cos(a + 25) * r * .5, 0, sin(a + 25) * r * .5), (r, .06, r * .5), s('blade'), .02, (0, -a - 25, 0)) for a in (0, 120, 240)]; bead(c, (0, -.05, 0), r * .3, s('brass'), 8); c.done(m); m.done(g)

def s_train(g, s, P, T):
    b = part('body'); hold(b, s, -.2, 1.32, .52, 1.52); vault(b, -.3, 1.42, .5, 1.5, .22, T, .06, .02)
    disc(b, (-.98, 0, .84), .36, .66, P, (0, 90, 0), 20); disc(b, (-1.3, 0, .84), .37, .09, s('steelD'), (0, 90, 0), 20); disc(b, (-.86, 0, .84), .385, .11, s('brass'), (0, 90, 0), 20); b.box((-.8, 0, .46), (1.1, .7, .14), s('dark'), .02)
    b.box((-.46, 0, 1.02), (.44, .78, 1.0), P, .04); b.box((-.46, 0, 1.56), (.6, .9, .12), T, .04); b.box((-.46, -.39, 1.22), (.3, .05, .34), s('glass'), .02)
    lathe(b, (-1.06, 0, 1.12), [(.16, 0), (.15, .26), (.3, .56), (.29, .66), (.17, .66)], s('dark'), soft=False); disc(b, (-1.06, 0, 1.76), .32, .1, s('brass'), (0, 0, 0)); bead(b, (-1.36, 0, 1.12), .13, s('lamp'), 8); prism(b, [(-1.5, .12), (-1.24, .12), (-1.24, .5)], -.34, .34, s('second'), .02)
    b.done(g); puff3(g, -.98, 1.98, s)
    roller(g, 'w1', (-1.05, -.42, .33), .3, s); roller(g, 'w2', (-.42, -.42, .33), .3, s); roller(g, 'w3', (.2, -.4, .28), .25, s); roller(g, 'w4', (.98, -.4, .28), .25, s)
    r = part('rod', (-.735, -.56, .23)); r.box((0, 0, 0), (.76, .06, .12), s('steel'), .02); r.done(g); [g.box((0, y, .0), (2.95, .1, .09), s('steel'), 0) for y in (-.42, .4)]; [g.box((-1.2 + i * .8, 0, -.07), (.28, 1.06, .09), s('woodD'), 0) for i in range(4)]
def s_ship(g, s, P, T):
    b = part('body', (0, 0, .2)); q = Group((0, 0, -.2)); hold(q, s, -.24, 1.2, .6, 1.58, bed=False); q.box((.48, 0, 1.64), (1.66, .92, .17), T, .04)
    prism(q, rounded([(-1.46, 1.1), (-1.16, .04), (1.16, .04), (1.4, .8), (1.22, .8), (1.16, .6), (-.36, .6)], [.05, .12, .12, .05, .04, .1, .3]), -.46, .46, P, .07); prism(q, rounded([(-1.24, .3), (-1.18, .0), (1.18, .0), (1.26, .3)], [.02, .1, .1, .02]), -.48, .48, T, .03); [disc(q, (x, -.48, .43), .1, .05, s('brass'), seg=10) for x in (-.1, .45, 1.0)]
    q.box((-.62, 0, .98), (.62, .7, .8), s('cabin'), .05); q.box((-.68, -.03, 1.16), (.58, .7, .28), s('glass'), .02); q.box((-.62, 0, 1.42), (.8, .86, .15), T, .04); disc(q, (-.56, 0, 1.7), .22, .5, T, (0, 0, 0), 14); disc(q, (-.56, 0, 1.72), .226, .17, s('trim'), (0, 0, 0), 14); disc(q, (-.56, 0, 1.96), .25, .11, s('dark'), (0, 0, 0), 14)
    q.done(b); b.done(g); puff3(g, -.46, 2.14, s, .13)
    for y, h, m, p in ((.5, .24, 'waterL', 2), (-.62, .2, 'water', .6)): n = 18; prism(g, [(-1.55 + 3.1 * i / n, h * min(1, math.sin(math.pi * i / n) * 3 + .1) + .08 * math.sin(i * .8 + p)) for i in range(n + 1)] + [(1.5, -.12), (-1.5, -.12)], y, y + .1, s(m), .015)
def s_airship(g, s, P, T):
    b = part('body', (0, 0, 1)); q = Group((0, 0, -1)); hold(q, s, -.5, .98, .46, 1.42)
    e = Hull([(-1.46, 1.84, .01, .01), (-1.4, 1.84, .24, .24), (-1.1, 1.84, .46, .46), (-.4, 1.86, .58, .54), (.4, 1.88, .52, .48), (1.05, 1.9, .26, .25), (1.36, 1.9, .06, .06), (1.4, 1.9, .01, .01)], 2, .04); e.run(q, -1.46, 1.4, [P, s('bagB'), T], lambda x, a: 2 if x < -1.16 else int(a // 45) % 2, cuts=(-1.16,)); e.run(q, .46, .66, T, lift=.015, steps=2)
    for pts in ([(.78, 1.98), (1.2, 1.94), (1.52, 2.36), (1.12, 2.36)], [(.84, 1.8), (1.24, 1.86), (1.54, 1.44), (1.2, 1.44)]): prism(q, rounded(pts, .05), .0, .1, T, .02)
    prism(q, rounded([(-1.12, .78), (-1.0, .3), (-.6, .12), (.9, .12), (1.12, .34), (1.12, .46), (-.5, .46), (-.5, .78)], [.02, .12, .12, .06, .03, .02, .02, .02]), -.4, .4, s('car'), .04); [line2(q, (x, -.3, .76), (x - .06, -.2, 1.5), .05, s('steelD')) for x in (-1.0, -.66)]
    disc(q, (-.78, -.41, .5), .15, .05, s('brass'), seg=12); disc(q, (1.14, 0, .66), .09, .2, s('steelD'), (0, 90, 0), 8); q.box((1.06, 0, .56), (.1, .2, .3), s('steelD'), .02); screw(q, (1.26, -.1, .66), .38, s); q.done(b); b.done(g)
line2 = lambda g, a, b, r, m: g.tube([a, b], r, m)
def s_submarine(g, s, P, T):
    b = part('body', (0, 0, .95)); q = Group((0, 0, -.95)); hold(q, s, -.34, 1.06, .48, 1.42, bed=False); q.box((.36, 0, .44), (1.5, .8, .1), s('dark'), 0)
    e = Hull([(-1.46, .9, .01, .01), (-1.42, .9, .24, .26), (-1.2, .9, .44, .5), (-.8, .94, .54, .66), (-.3, .95, .56, .7), (.8, .95, .56, .7), (1.2, .95, .42, .5), (1.36, .95, .2, .25), (1.4, .95, .01, .01)], 2.8); e.run(q, -1.46, 1.4, [P, T], lambda x, a: int(a > 205 and a < 335), (-.34, 1.08, .4, 1.44), steps=20)
    [q.box(at, d, s('subT'), .02) for at, d in (((.36, -.53, .4), (1.58, .1, .14)), ((.36, -.53, 1.45), (1.58, .1, .14)), ((-.36, -.53, .92), (.14, .1, 1.1)), ((1.08, -.53, .92), (.14, .1, 1.1)))]
    e.on(q, -.9, 16, lambda c: (disc(c, (0, 0, 0), .3, .1, s('subT')), disc(c, (0, -.04, 0), .205, .08, s('glass')), c.box((-.05, -.085, .04), (.055, .01, .18), s('shine'), 0, (0, 32, 0))))
    prism(q, rounded([(-1.02, 1.4), (-.32, 1.4), (-.4, 1.92), (-.92, 1.92)], [.02, .02, .06, .06]), -.24, .24, P, .04); q.box((-.66, 0, 1.94), (.66, .58, .08), s('subT'), .03); c = part('scope', (-.62, 0, 1.96)); c.tube([(0, 0, 0), (0, 0, .34)], .08, s('steelD')); disc(c, (-.08, 0, .34), .12, .32, s('subT'), (0, 90, 0), 10); disc(c, (-.245, 0, .34), .085, .02, s('glass'), (0, 90, 0), 10); c.done(q)
    prism(q, rounded([(.86, 1.5), (1.26, 1.22), (1.54, 1.96), (1.16, 2.0)], .05), -.07, .07, T, .02); prism(q, [(-1.0, -.5), (-.6, -.5), (-.56, -.78), (-.84, -.78)], .5, .58, T, .02, 'z'); disc(q, (1.38, 0, .9), .08, .12, s('steelD'), (0, 90, 0), 8); screw(q, (1.46, -.08, .9), .36, s); q.done(b); b.done(g)
    for i, (x, z, r) in enumerate(((-1.26, 1.62, .13), (-1.42, 1.9, .1), (-1.2, 2.12, .08))): c = part(f'bub{i + 1}', (x, -.2, z)); bead(c, (0, 0, 0), r, s('bubble'), 8); c.done(g)
def s_dragon(g, s, P, T):
    b = part('body'); hold(b, s, -.22, 1.24, .56, 1.5); n = 5; w = 1.72 / n
    for i in range(n): prism(b, [(-.5, 1.48), (-.5, 1.56), (0, 1.86), (.5, 1.56), (.5, 1.48)], -.35 + w * i, -.35 + w * (i + 1), T if i % 2 else s('tent'), 0, 'x'); prism(b, [(-.35 + w * i, 1.56), *[(-.35 + w * (i + .5 - .5 * cos(a)), 1.48 - .1 * sin(a)) for a in (0, 45, 90, 135, 180)], (-.35 + w * (i + 1), 1.56)], -.54, -.48, T if i % 2 else s('tent'), 0)
    blob(b, [((-.58, 0, .62), (.36, .38, .44)), ((-.72, 0, 1.0), (.24, .25, .3)), *[((-.3 + .36 * k, 0, .34), (.4, .38, .16)) for k in range(5)], ((1.32, .02, .5), (.17, .17, .2)), ((1.46, .02, .76), (.12, .12, .2)), ((1.47, .02, 1.0), (.08, .08, .16))], P, .05, 4, .15)
    [bead(b, (x - .03, y, .12), (.2, .18, .15), P, 10) for x in (-.55, .98) for y in (-.28, .28)]; bead(b, (-.72, -.06, .66), (.29, .32, .38), s('belly'), 12); prism(b, [(1.43 + x * .2, 1.2 + z * .36) for x, z in ((-.3, -.2), (.3, -.2), (1, .2), (0, 1), (-1, .2))], -.04, .08, s('spike'), .02)
    # The head is a third of it: what is read at 28 pixels is a face, a wing and a roof.
    h = Group((-.9, -.06, 1.4), 0, 1.1); h.o.name = 'part:head'; h.turn = -46; bead(h, (0, 0, .06), (.45, .42, .41), P, 14); bead(h, (0, -.46, -.1), (.32, .46, .22), P, 12); bead(h, (0, -.45, -.22), (.27, .39, .13), s('belly'), 10)
    # What keeps a white one from being a cow: a snout in the colour of the rest with its nostrils on top, no ears (the big one's frill is one at this size), horns that lie back, a spine, and wings it could mean.
    for k in (-1, 1): bead(h, (k * .2, -.3, .22), (.16, .14, .2), s('eye'), 12); bead(h, (k * .19, -.42, .2), (.09, .05, .13), s('pupil'), 10); bead(h, (k * .16, -.465, .26), (.03, .015, .04), s('eye'), 6); bead(h, (k * .14, -.8, .03), (.11, .11, .1), P, 8); bead(h, (k * .14, -.9, .04), (.045, .03, .04), s('pupil'), 6); h.rod((k * .29, .3, .54), .13, .5, s('horn'), (-42, k * 14, 0), 0, .015, 8)
    [h.rod((0, y, z), .13, d, s('spike'), (r, 0, 0), 0, .01, 6) for y, z, d, r in ((-.02, .6, .4, -6), (.34, .5, .4, -44), (.5, .12, .3, -80))[1 if 'cap' in s.set else 0:]]
    if 'cap' in s.set: s.set['cap'](h, s)
    h.done(b)
    for n, at, k in (('wing1', (-.46, -.6, .96), 1), ('wing2', (-.3, .44, 1.02), 1.08)):
        c = part(n, at); tips = ((.02, 1.14), (.7, 1.04), (.98, .64)); prism(c, [(x * k, z * k) for x, z in ((0, 0), (-.12, .56), tips[0], (.32, .86), tips[1], (.66, .72), tips[2], (.56, .42))], -.03, .03, T, 0)
        c.tube([(0, 0, 0), (-.1 * k, -.02, .56 * k), (tips[0][0] * k, -.02, tips[0][1] * k)], .06, P); c.done(b)
    b.done(g)

def own_crate(g, s, P, T):
    b = part('body'); hold(b, s, -.3, 1.3, .52, 1.6); b.box((.5, 0, 1.66), (1.74, .9, .14), T, .04); b.box((.1, 0, .38), (2.5, .6, .12), s('dark'), .02)
    b.box((-.88, 0, .92), (.86, .82, 1.0), P, .12); b.box((-.86, 0, 1.45), (.78, .76, .13), T, .05); b.box((-1.05, 0, 1.12), (.56, .86, .36), s('glass'), .05); b.box((-1.06, -.435, 1.14), (.07, .012, .26), s('shine'), 0, (0, 26, 0)); b.box((-1.3, 0, .46), (.14, .88, .16), T, .04); b.box((-1.3, -.3, .7), (.1, .2, .15), s('lamp'), .03); b.done(g)
    roller(g, 'w1', (-.86, -.4, .27), .27, s, 'trim', 'tyre'); roller(g, 'w2', (.86, -.4, .27), .27, s, 'trim', 'tyre'); c = part('front'); c.done(g)
def cart(g, s, P, T, beast):
    b = part('body'); hold(b, s, -.26, 1.26, .56, 1.6); b.box((.5, -.38, .5), (1.64, .06, .16), T, .02); b.done(g); [line2(g, (-.2, y, .52), (-1.05, y, .66), .04, T) for y in (-.3, .28)]
    for n, x in (('w1', .02), ('w2', .98)): c = part(n, (x, -.46, .33)); hoop(c, (0, 0, 0), .3, .065, s('steelD')); [c.box((0, -.01, 0), (.54, .06, .1), T, 0, (0, a, 0)) for a in (0, 60, 120)]; bead(c, (0, -.05, 0), .11, s('brass'), 8); c.done(g)
    f = part('front', (-.86, 0, 0)); beast(f, s, P); f.done(g); return b
def own_harvest(g, s, P, T):
    def donkey(c, s, P):
        bead(c, (0, 0, .7), (.4, .26, .28), 'fur', 12); [c.rod((x, y, .28), .075, .56, 'fur', bev=0, seg=8) for x in (-.24, .24) for y in (-.14, .14)]; [c.rod((x, y, .05), .09, .1, 'furD', bev=0, seg=8) for x in (-.24, .24) for y in (-.14, .14)]
        c.tube([(-.24, 0, .78), (-.4, 0, 1.2)], .15, 'fur'); bead(c, (-.44, 0, 1.3), (.22, .19, .2), 'fur', 12); bead(c, (-.62, 0, 1.2), (.15, .14, .13), 'muzzle' if 'muzzle' in C else 'cream', 10); [bead(c, (-.34, y, 1.58), (.06, .05, .2), 'fur', 8) for y in (-.12, .12)]; bead(c, (-.52, -.16, 1.36), .045, 'button', 8); [bead(c, (-.2 - k * .05, 0, 1.06 + k * .14), (.08, .05, .1), 'furD', 6) for k in range(4)]
    b = cart(g, s, P, T, donkey); n = 5; w = 1.8 / n; q = Group((-.4, 0, 1.62), 0, 1)
    for i in range(n): m = P if i % 2 == 0 else s('trim'); prism(q, [(-.56, 0), (-.56, .06), (.4, .3), (.4, 0)], w * i, w * (i + 1), m, 0, 'x'); prism(q, [(w * i, .06), *[(w * (i + .5 - .5 * cos(a)), -.02 - .1 * sin(a)) for a in (0, 45, 90, 135, 180)], (w * (i + 1), .06)], -.6, -.54, m, 0)
    q.done(b)
def own_realm(g, s, P, T):
    au = s.mod.metal('gold')
    def ox(c, s, P):
        bead(c, (0, 0, .62), (.42, .32, .33), 'hide', 12); [c.rod((x, y, .24), .09, .48, 'hide', bev=0, seg=8) for x in (-.24, .24) for y in (-.17, .17)]; [c.rod((x, y, .05), .1, .1, 'hideD', bev=0, seg=8) for x in (-.24, .24) for y in (-.17, .17)]; c.box((.1, 0, .72), (.3, .67, .52), P, .1)
        h = Group((-.44, -.04, .86), -50); bead(h, (0, 0, 0), (.27, .24, .27), 'hide', 12); bead(h, (0, -.2, -.1), (.19, .13, .14), 'parch', 10); [bead(h, (k * .12, -.21, .08), .045, 'pupil', 8) for k in (-1, 1)]; [h.tube([(k * .2, 0, .16), (k * .42, 0, .22), (k * .46, 0, .44)], .05, 'horn') for k in (-1, 1)]; h.done(c)
    b = cart(g, s, P, T, ox); vault(b, -.36, 1.36, .52, 1.56, .4, P, .04, .02); [vault(b, x - .035, x + .035, .54, 1.56, .41, au, .045, .0) for x in (-.33, .5, 1.33)]; b.box((.5, -.53, 1.58), (1.74, .04, .07), au, 0)
def own_sprawl(g, s, P, T):
    n = s.mod; b = part('body'); hold(b, s, -.26, 1.3, .56, 1.6); b.box((.52, 0, 1.68), (1.7, .84, .16), P, .03); b.box((.1, 0, .42), (2.6, .6, .16), s('dark'), .02); b.box((.5, -.4, .5), (1.5, .03, .05), s('neon'), 0); b.box((.62, -.44, 1.7), (1.2, .03, .07), s('neon'), 0)
    prism(b, rounded([(-1.42, .42), (-1.46, .82), (-1.12, 1.62), (-.3, 1.7), (-.28, .42)], .05), -.42, .42, P, .04); prism(b, rounded([(-1.46, .4), (-1.48, .78), (-1.3, .9), (-.3, .78), (-.3, .56), (-1.2, .4)], .03), -.46, .46, T, .02); prism(b, rounded([(-1.2, .98), (-1.0, 1.46), (-.58, 1.5), (-.58, .94)], .04), -.45, -.38, s('glass'), .01); bead(b, (-.84, -.46, 1.2), .08, s('neon'), 8); b.box((-1.3, -.47, .64), (.16, .04, .12), s('lamp'), .01); b.done(g)
    for w, x in (('w1', -.88), ('w2', .8)): roller(g, w, (x, -.4, .3), .32, s, 'steelD', 'tyre')
    part('front').done(g)
def own_starship(g, s, P, T):
    b = part('body', (0, 0, .95)); q = Group((0, 0, -.95)); hold(q, s, -.3, 1.08, .5, 1.42, bed=False); q.box((.4, 0, .44), (1.5, .8, .1), s('dark'), 0); e = Hull([(-1.5, .84, .01, .01), (-1.45, .84, .16, .16), (-1.2, .86, .36, .36), (-.8, .92, .52, .54), (-.3, .95, .56, .66), (1.22, .95, .56, .66)], 2.4); e.run(q, -1.5, 1.22, [P, T], lambda x, a: int(x < -1.2), (-.3, 1.08, .4, 1.44), (-1.2,), steps=20)
    e.on(q, -.82, 28, lambda c: (disc(c, (0, 0, 0), .24, .06, s('subT'), seg=16), disc(c, (0, -.03, 0), .19, .05, s('glass')), c.box((-.05, -.06, .05), (.04, .01, .16), s('shine'), 0, (0, 32, 0))))
    prism(q, rounded([(.42, 1.5), (1.14, 1.5), (1.42, 2.1), (1.04, 2.1)], .05), -.06, .06, T, .03); prism(q, rounded([(.5, .42), (1.16, .42), (1.34, .16), (.92, .16)], .04), -.62, -.54, T, .02); disc(q, (1.3, 0, .95), .42, .16, s('steelD'), (0, 90, 0), 18, .5); disc(q, (1.39, 0, .95), .34, .03, s('cabinG'), (0, 90, 0), 18); q.done(b); b.done(g)
    # She has no wheels, so the parts a move turns are here and empty: it is the rest of her that hovers.
    for x in (-.7, .8): disc(g, (x, -.1, .14), .22, .05, s('cabinG'), (0, 0, 0), 14)
    [part(n).done(g) for n in ('w1', 'w2', 'front')]

# What each theme has aboard in small: its own load, down to what can be told apart at that size.
def six_crates(g, at, k, i, s): b = Group(at, (i * 37 % 13) - 6, k); b.box((0, 0, .45), (.98, .98, .9), 'card', .05); b.box((0, 0, .455), (.2, 1.0, .912), 'tape', 0); b.done(g)
def six_baskets(g, at, k, i, s):
    b = Group(at, 0, k); m = ('carrot', 'corn', 'tomato', 'leafL', 'pumpkin', 'plum')[i]; b.rod((0, 0, .26), .34, .52, 'wicker', bev=0, r2=.46, seg=12); [bead(b, p, .24, m, 7) for p in ((-.2, -.16, .6), (.2, -.16, .6), (0, .12, .68))]; b.done(g)
def six_chests(g, at, k, i, s): b = Group(at, 0, k); au = s.mod.metal('gold'); b.box((0, 0, .3), (.92, .7, .58), 'oak', .03); b.box((0, -.02, .52), (.98, .76, .12), au, .02); b.box((0, -.36, .34), (.2, .06, .22), au, 0); bead(b, (0, 0, .56), (.4, .3, .28), au, 8); b.done(g)
def six_cells(g, at, k, i, s): b = Group(at, 0, k); b.box((0, 0, .45), (.92, .8, .9), s('cell'), .05); b.box((0, -.41, .45), (.56, .03, .5), s('cellG'), .02); b.done(g)
def six_pods(g, at, k, i, s): b = Group(at, 0, k); b.box((0, 0, .45), (.88, .8, .9), s('cell'), .16); b.box((0, 0, .45), (.92, .84, .2), s('second') if i % 3 == 1 else s('cellG'), .03); b.done(g)
def cap_hard(h, s): c = Group((0, .02, .33), 0, .94, (-14, 0)); hat(c, 0, 'none'); c.done(h)
def cap_straw(h, s): c = Group((0, .04, .36), 0, 1, (-12, 0)); lathe(c, (0, 0, 0), [(0, .0), (.56, -.03), (.57, .02), (.3, .06), (.27, .28), (.16, .34), (0, .35)], 'hat-farm', seg=14, soft=False); lathe(c, (0, 0, .06), [(.325, 0), (.32, .12)], 'denim', seg=14, soft=False); c.done(h)
def cap_crown(h, s):
    au = s.mod.metal('gold'); c = Group((0, .03, .36), 0, 1, (-12, 0)); disc(c, (0, 0, .07), .36, .17, au, (0, 0, 0), 12, .4)
    for i in range(5): a = 72 * i + 54; q = Group((cos(a) * .35, sin(a) * .35, .14), a + 90); prism(q, [(-.19, 0), (.19, 0), (0, .29)], -.03, .03, au, 0); bead(q, (0, 0, .29), .065, 'gem' if i % 2 else 'potB', 6); q.done(c)
    c.done(h)
IN_SMALL = { # what the small ones are painted with where the big one's own is too dark, too fine or not in it
    'crate': dict(own=('blue', 'white'), cargo=six_crates, cap=cap_hard, paint=dict(back='steelD', blade='white', tent='white', tyre='rubber', bed='dark')),
    'harvest': dict(own=('barn', 'oakL'), cargo=six_baskets, cap=cap_straw, paint=dict(back='oakDD', blade='cream', tent='trim', tyre='iron')),
    'realm': dict(own=('hat-realm', 'oakL'), cargo=six_chests, cap=cap_crown, paint=dict(back='soot', blade='metal:gold', tent='parch', tyre='metal:iron')),
    'sprawl': dict(own=('icD', 'oxide'), cargo=six_cells, paint=dict(back='hole', blade='steelN', tent='gun', tyre='gum', neon='neon:pink', cell='gun', cellG='neon:lime')),
    'starship': dict(own=('hull', 'hat-crew'), cargo=six_pods, paint=dict(back='face', blade='hull', tent='hull', tyre='midD', cabinG='cyan', cell='hull', cellG='cyan')),
}
def chip(self, at, s, m, bev=.03, rot=(0, 0, 0)):
    """A box whose edges are cut once, not rounded: there are sixty in a small ride, and nobody has ever counted the corners of one at 28 pixels."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s) * .45), segments=1, affect='EDGES')
    o = self._o(bm); o.location = at; o.rotation_euler = [math.radians(v) for v in rot]; return self.add(o, m)
def small(theme):
    """What icons.py takes: the six by name, `own` first, in the order rides.ts has them."""
    s = Skin(theme); more = IN_SMALL[theme]; Group.box = chip; s.set = {**s.set, **{k: more[k] for k in ('cargo', 'cap') if k in more}, 'paint': {**s.set['paint'], **more['paint']}}; P, T = more['own']; s.set['paint'].update({'own-paint': P, 'own-trim': T})
    def made(name, build):
        def make(g): s.ride = None; a = dict(paint=('own-paint',), trim=('own-trim',)) if name == 'own' else AREAS[name]; build(g, s, *[tagged(s.own(s.set['paint'][a[k][0]]), k) for k in ('paint', 'trim')])
        return make
    return {n: made(n, b) for n, b in dict(own=globals()[f'own_{theme}'], train=s_train, ship=s_ship, airship=s_airship, submarine=s_submarine, dragon=s_dragon).items()}

RIDES = dict(train=train, ship=ship, airship=airship, submarine=submarine, dragon=dragon)
AFLOAT = ('airship', 'submarine') # what hangs in the air or the water has its shade far below it (render.py, adrift)
