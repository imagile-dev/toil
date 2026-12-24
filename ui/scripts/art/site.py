"""The website's 3D pieces (#697), modelled from kit.py in parts the page can move. Two jobs, both run by site-build.mjs:
`blender -b --factory-startup -P site.py -- models <kit.bin> <models.json>` writes the three live scenes in icons.py's format,
and the numbers a page needs to move them (named poses, where each socket is); `-- stills <folder>` renders the pictures that never move.
Things that appear (a lit lamp, the mark, what is in the parcel) wait inside something else and grow or rise out of it, since a
page can only move, turn and size a part. The lamps have been told this is not what the word "standby" means.
"""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, bmesh
import kit; from kit import *
from mathutils import Quaternion
HATS['crate'] = 0xdde8f5 # a white that keeps its shape on a black page

C.update(cream=(0xf3e6c4, .8), creamD=(0xe0cd9f, .8), plate=(0x1c2b40, .55), shell=(0xffc233, .45), shellD=(0xe8a020, .5), coral=(0xff6b57, .45), amber=(0xffa22e, .45), teal=(0x20c5b5, .45), sky=(0x4db3ff, .45), violet=(0xa07bff, .45), pink=(0xff7fb6, .45),
         off=(0x45596e, .35), offR=(0x7a3b38, .35), offG=(0x2f6b53, .35), cord=(0xdfe9f5, .5), slat=(0x3a4d66, .6), base=(0x2a3f5e, .7), shade=(0x1c2c45, .9), rim=(0x3f5f8c, .6))
GLOW.update(on=(0x2dff7a, .9), onR=(0xff3b2a, 1.2))
SHOW = 1.4 # the size at which a hidden thing (a lit lamp, the mark) stands proud of what hides it
P = lambda at=(0, 0, 0), name='', turn=0, size=1, tilt=(0, 0): Group(at, turn, size, tilt, name)
rad = math.radians

# The kit draws for a still or for a 100 pixel icon. These scenes are neither, so in between: corners go to what is big enough to show them.
_ball, _tube, _rod, _box = Group.ball, Group.tube, Group.rod, Group.box
def ball(self, at, s, m, half=False):
    if not kit.LOW: return _ball(self, at, s, m, half)
    r = max(s) if isinstance(s, tuple) else s; u, v = (36, 20) if r > .3 else (22, 14) if r > .1 else (14, 9)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1)
    if half: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
    bmesh.ops.scale(bm, vec=s if isinstance(s, tuple) else (s,) * 3, verts=bm.verts); o = self._o(bm); o.location = at; return self.add(o, m)
def tube(self, pts, r, m, closed=False):
    o = _tube(self, pts, r, m, closed)
    if kit.LOW: o.data.bevel_resolution = 3 if r > .08 else 1; o.data.resolution_u = 5 if m == 'limb' or m.startswith('hat-') else 2 if m == 'cord' else 3
    return o
def rod(self, at, r, h, m, rot=(0, 0, 0), bev=.015, r2=None, seg=40):
    if not kit.LOW: return _rod(self, at, r, h, m, rot, bev, r2, seg)
    kit.LOW = False; o = _rod(self, at, r, h, m, rot, bev if r > .1 else 0, r2, 36 if r > .15 else 20 if r > .06 else 10); kit.LOW = True; return o
def box(self, at, s, m, bev=.03, rot=(0, 0, 0)):
    if not kit.LOW or bev < .08: return _box(self, at, s, m, bev, rot)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s) * .45), segments=6, profile=.5, affect='EDGES')
    o = self._o(bm); o.location = at; o.rotation_euler = [rad(v) for v in rot]; return self.add(o, m)
Group.ball, Group.tube, Group.rod, Group.box = ball, tube, rod, box

# ── Crew: the kit's own hero, with his limbs taken off and put back on hinges ──
def limb(g, name, at, pts, end, size, m, tilt=0):
    p = P(at, name, tilt=(tilt, 0)); p.tube([(0, 0, 0)] + pts, .102, 'limb'); p.ball(end, size, m); p.done(g); return p

def crew(root, at=(0, 0, 0), turn=0, size=1, color='crate', arms=None, stride=0, lean=0, mood='smile', hold=None, look=0, leg=.38):
    h = P(at, 'hero', turn, size); k = kit.hero(color=color, mood=mood, lean=lean, look=look, arms=('down', 'down')); k.o.parent = h.o; h.done(root)
    body = next(o for o in k.o.children if o.type == 'EMPTY')
    body.name = 'part:body'; eyes = P((0, -.42, .58), 'eyes'); eyes.done(); eyes.o.parent = body
    for o in [*k.o.children, *body.children]:
        if o.type == 'EMPTY':
            if o not in (body, eyes.o): o.name = 'part:hat'; o.location.z += .025; o.rotation_euler.x = rad(-3) # the hat, clear of his corners: from behind, they came through the brim
            continue
        m = o.data.materials[0].name
        if m == 'limb' or o.parent is k.o: bpy.data.objects.remove(o, do_unlink=True)
        elif m in ('ink', 'white') and o.type == 'MESH' and o.location.z > .5: o.parent = eyes.o; o.location -= Vector((0, -.42, .58))
    b = Group(); b.o.parent = body
    for s, n in ((-1, 'R'), (1, 'L')):
        x = arms[0 if s < 0 else 1]; sh = Vector((s * .47, -.04, .42)); v = Vector(x) - sh; mid = v * .5 + Vector((s * .16, -.02, -.13))
        limb(b, 'arm' + n, sh, [(s * .13, 0, -.02), tuple(mid), tuple(v)], tuple(v), .15, 'limb')
        limb(h, 'leg' + n, (s * .22, 0, .46), [(0, 0, -leg * .5), (0, -.02, -leg + .02)], (0, -.08, -leg), (.135, .21, .09), 'blueD', stride * -s)
    if hold: hold(b)
    return h

def slab(g, pts, y, d, m, bev=.012):
    """A flat shape cut from a sheet, `pts` seen from the front: a stripe is a piece of its own, since the page has no paint."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y - d / 2, z)) for x, z in pts]); e = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, d, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, profile=.5, affect='EDGES')
    return g.add(g._o(bm), m)

def ground(g, w, d, *shades, at=(0, 0)):
    """What a scene stands on, and its shadows, laid by hand: the page's light throws none."""
    def pad(w, d, z, h, m, r, at=(0, 0)):
        pts = [(sx * (w / 2 - r) + math.cos(a) * r, sy * (d / 2 - r) + math.sin(a) * r) for sx, sy, q in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [math.pi / 2 * (q + i / 7) for i in range(8)]]
        o = slab(g, pts, 0, h, m, .02 if h > .03 else 0); o.rotation_euler = (rad(90), 0, 0); o.location = (at[0], at[1], z)
    pad(w, d, -.07, .13, 'base', .5, at); pad(w + .14, d + .14, -.12, .1, 'rim', .56, at)
    for i, (x, y, sw, sd) in enumerate(shades): pad(sw, sd, -.0035 + i * .001, .003, 'shade', min(sw, sd) * .42, (x, y))

# ── The runner ──
def runner(g):
    def hold(b):
        p = P((0, -.82, -.01), 'parcel', 0, .5)
        for x in (-1, 1): p.box((x * .465, 0, .43), (.07, 1, .86), 'card', .02)
        for y in (-1, 1): p.box((0, y * .465, .43), (.87, .07, .86), 'card', .02)
        p.box((0, 0, .06), (.88, .88, .1), 'cardD', .02); p.box((0, -.5, .43), (.2, .014, .84), 'tape', .005); p.box((-.5, -.2, .24), (.012, .3, .26), 'paper', .004)
        c = P((0, 0, .1), 'goods'); c.box((-.12, .14, .36), (.54, .05, .66), 'paper', .01, (-6, 5, 14)); c.box((.16, .0, .32), (.5, .05, .58), 'sky', .01, (5, -7, -10)); c.ball((-.12, -.18, .5), .17, 'gold'); c.done(p)
        l = P((.5, 0, .865), 'lid'); l.box((-.5, 0, .03), (1.03, 1.03, .07), 'card', .025); l.box((-.5, 0, .032), (.2, 1.045, .078), 'tape', .02); l.done(p)
        t = P((-.3, -.51, .8), 'tag'); t.ball((0, -.02, 0), .04, 'red'); slab(t, [(-.16, -.5), (.16, -.5), (.16, -.16), (.06, -.05), (-.06, -.05), (-.16, -.16)], -.03, .035, 'yellow'); t.rod((0, -.05, -.15), .04, .02, 'white', (90, 0, 0), 0); [t.box((0, -.05, -.27 - i * .1), (.2, .012, .04), 'ink', 0) for i in range(2)]; t.done(p)
        p.done(b)
    crew(g, turn=47, arms=((-.36, -.76, .17), (.36, -.76, .17)), stride=42, lean=4, hold=hold, leg=.6)

# ── The switchboard ──
RINGS = ('coral', 'amber', 'green', 'teal', 'sky', 'violet', 'pink', 'white')
SOCK = [(-.96 + .64 * (i % 4), 1.74 if i < 4 else .76) for i in range(8)]
def socket(s, m):
    s.rod((0, -.03, 0), .285, .1, m, (90, 0, 0), .03); s.rod((0, -.085, 0), .215, .03, 'white', (90, 0, 0), 0); s.rod((0, -.095, 0), .165, .03, 'dark', (90, 0, 0), 0)
    for x in (-.065, .065): s.rod((x, -.108, 0), .036, .02, 'ink', (90, 0, 0), 0)
def plug_(p):
    p.rod((0, -.27, 0), .19, .4, 'coral', (90, 0, 0), .06); p.rod((0, -.045, 0), .165, .09, 'white', (90, 0, 0), .025); p.rod((0, -.53, 0), .07, .16, 'white', (90, 0, 0), .02, .11)
    for s in (-1, 1): p.rod((s * .065, .06, 0), .03, .24, 'steel', (90, 0, 0), .01)
HERO = (1.86, -.2, -12) # where he stands and which way he is turned
FRAME = (-.82, .12, 18) # the same for the floor the cabinet and the plug share, so a trip to a socket is two steps along and one in
HAND, TURN = (-.92, -.5, .8), 62
TAIL, JACK = (0, -.59, 0), (.64, -.36, .37) # the cord's two ends, on the plug and on the cabinet: the page draws what hangs between them (stage/cord.ts)
def rest():
    """Where the plug waits: in his hand, said in the floor's own terms."""
    M = lambda x, y, t: Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rad(t), 4, 'Z')
    p = M(*FRAME).inverted() @ M(*HERO) @ Vector((HAND[0], HAND[1], HAND[2] + .42)); t = rad(TURN); return Vector((p.x - math.sin(t) * .3, p.y + math.cos(t) * .3, p.z + .2))
def leaf(g, a, i): o = g.ball((0, 0, 0), (.09, .09, .098), 'green'); o.scale = (1.3, 1.3, 2.9); o.rotation_euler = (math.sin(a) * -.42, math.cos(a) * .42, 0); o.location = (math.cos(a) * .12, math.sin(a) * .12, .54 + .05 * (i % 2))
def switchboard(g):
    ground(g, 5.0, 2.2, (-.8, .05, 3.0, 1.1), (1.88, -.2, 1.15, .85))
    f = P((FRAME[0], FRAME[1], 0), 'floor', FRAME[2]); r = P((0, 0, 0), 'rack')
    r.box((0, .1, 1.36), (2.86, .8, 2.42), 'shell', .17); r.box((0, -.3, 1.36), (2.6, .08, 2.14), 'plate', .04); r.box((0, .1, .09), (2.5, .64, .2), 'shellD', .05)
    for x in (-1.21, 1.21): [r.rod((x, -.345, z), .035, .03, 'steel', (90, 0, 0), .008) for z in (.38, 2.34)]
    for i in range(5): r.box((-1.435, .1, .8 + i * .16), (.03, .46, .07), 'shellD', .012)
    pot = Group((.85, .12, 2.55), 0, .74); pot.rod((0, 0, .16), .15, .32, 'orange', r2=.2); [leaf(pot, a, i) for i, a in enumerate((.3, 1.6, 2.8, 4.1, 5.3))]; pot.done(r); r.box((-.62, .1, 2.61), (.62, .42, .1), 'sky', .03, (0, 0, 9)); r.box((-.6, .1, 2.7), (.54, .38, .08), 'white', .025, (0, 0, -6))
    for i, (x, z) in enumerate(SOCK): r.rod((x, -.35, z + .44), .12, .06, 'steelD', (90, 0, 0), 0); r.ball((x, -.38, z + .44), .09, 'off')
    for i, ((x, z), m) in enumerate(zip(SOCK, RINGS), 1):
        s = P((x, -.34, z), f'socket{i}'); socket(s, m); s.done(r)
        l = P((x, -.37, z + .44), f'lamp{i}'); l.ball((0, 0, 0), .087, 'on'); l.done(r)
    x, y, z = JACK; r.rod((x, y + .03, z), .085, .07, 'steel', (90, 0, 0), .02); r.rod((x, y - .015, z), .05, .07, 'cord', (90, 0, 0), .015)
    r.done(f)
    p = P(rest(), 'plug', TURN); plug_(p); p.done(f); f.done(g)
    crew(g, (HERO[0], HERO[1], 0), HERO[2], 1, arms=(HAND, (.68, -.3, .28)), look=-.5)

# ── The gate ──
PITCH, START, STOP, OUTX, DROP, PRESS = .3, -1.72, .12, 1.14, 82, .385
def gate(g):
    f = P((-.3, 0, 0), 'floor', -22)
    ground(f, 5.4, 2.7, (-.3, 0, 3.9, 1.0), (2.12, 1.0, 1.05, .66), at=(.22, .12))
    f.box((-.32, 0, .4), (4.1, .96, .14), 'dark', .03)
    for y in (-1, 1): f.box((-.32, y * .52, .44), (4.36, .1, .22), 'blue', .035)
    for x in (-2.3, 1.66): f.box((x, 0, .47), (.38, 1.0, .16), 'steelD', .05)
    for x in (-2.05, -.3, 1.42): [f.box((x, y * .42, .16), (.13, .13, .34), 'steelD', .02) for y in (-1, 1)]
    b = P((0, 0, .485), 'belt'); [b.box((-2.32 + PITCH * i, 0, 0), (.25, .92, .04), 'slat', .012) for i in range(13)]; b.done(f)
    ax = -.72
    for y in (-1, 1): f.box((ax, y * .74, .98), (.2, .2, 1.9), 'white', .06); f.box((ax, y * .74, .1), (.36, .34, .2), 'blueD', .05)
    f.box((ax, 0, 1.98), (.46, 1.74, .4), 'blue', .1); f.box((ax, -.9, 2.0), (.78, .1, .46), 'dark', .045)
    s = P((ax, 0, 1.68), 'scanner'); s.box((0, 0, 0), (.09, 1.2, .09), 'onR', .03); s.done(f)
    for n, x, m, d in (('lampR', -.19, 'onR', 'offR'), ('lampG', .19, 'on', 'offG')): f.rod((ax + x, -.955, 2.0), .165, .05, 'steelD', (90, 0, 0), .015); f.ball((ax + x, -.97, 2.0), .125, d); l = P((ax + x, -.965, 2.0), n); l.ball((0, 0, 0), .11, m); l.done(f)
    f.box((STOP, .82, .06), (.4, .36, .12), 'steelD', .04); f.rod((STOP, .82, 1.0), .065, 1.9, 'steel'); f.box((STOP, .5, 1.93), (.15, .72, .13), 'steelD', .04); f.rod((STOP, .12, 1.93), .13, .17, 'steelD', bev=.03)
    st = P((STOP, .12, 1.5), 'stamp'); st.box((0, 0, .07), (.58, .42, .14), 'woodD', .045); st.box((0, 0, -.02), (.54, .38, .05), 'red', .012); st.rod((0, 0, .5), .06, .75, 'wood'); st.ball((0, 0, .98), (.17, .17, .15), 'coral'); st.done(f)
    bx = .58; f.box((bx, .84, .5), (.26, .28, 1.0), 'yellow', .05)
    for z in (.2, .5, .8): slab(f, [(bx - .13, z - .13), (bx + .13, z + .03), (bx + .13, z + .16), (bx - .13, z)], .695, .012, 'dark', 0)
    a = P((bx, .84, 1.02), 'barrier', 0, 1, (-DROP, 0)); a.rod((0, 0, 0), .15, .3, 'steelD', (0, 90, 0), .03); a.box((0, .24, 0), (.18, .22, .24), 'red', .05)
    for i in range(6): a.box((0, -.23 - i * .24, 0), (.1, .24, .15), 'red' if i % 2 else 'white', .008)
    a.ball((0, -1.6, 0), .095, 'red'); a.done(f)
    p = P((START, .15, .505), 'parcel'); crate(p, (0, 0, 0), .62); m = P((0, 0, .3), 'mark'); m.rod((0, -.235, 0), .165, .04, 'green', (90, 0, 0), .012); tick(m, -.262, (-.077, .004), (-.022, -.05), (.086, .06), .022); m.done(p); p.done(f)
    l = P((START - .1, -.3, .505), 'letter', 0, 1, (-10, 0)); l.box((0, 0, .17), (.5, .035, .33), 'paper', .012); [l.tube([(x, -.02, .32), (0, -.02, .16)], .011, 'line') for x in (-.235, .235)]; l.ball((0, -.02, .165), (.045, .02, .045), 'red'); l.done(f)
    crew(f, (2.12, 1.06, 0), 10, 1, arms=((-.38, -.72, .3), (.38, -.72, .3)), look=-.7, hold=lambda b: clipboard(b, (.05, -.76, .13), 0, (-26, 0), .7))
    f.done(g)

SCENES = dict(runner=runner, switchboard=switchboard, gate=gate)
def poses():
    on = {'size': SHOW}; r = rest(); go = lambda x, at=START: {'x': round(x - at, 3)}
    return dict(
        runner=dict(open=dict(lid=dict(rz=-1.68), goods=dict(y=.42), tag=dict(rz=.25))),
        gate=dict(stopped=dict(parcel=go(STOP), barrier=dict(rx=round(rad(DROP), 4)), lampR=on), passed=dict(parcel=go(OUTX), mark=on, lampG=on), read=dict(letter=go(OUTX, START - .1), lampG=on)),
        switchboard={f'socket{i}': {'plug': dict(x=round(x - r.x, 3), y=round(z - r.z, 3), z=round(r.y + .46, 3), ry=round(-rad(TURN), 4)), f'lamp{i}': on} for i, (x, z) in enumerate(SOCK, 1)})

SHAPE = dict(runner=(300, 300), switchboard=(1120, 800), gate=(1120, 800)) # each scene's pictures, in pixels
def view(name, rec, points):
    """The part of the camera's plane a scene's picture shows: every pose is measured, so nothing a move ends on is cut off."""
    from mathutils import Euler, Quaternion
    lo, hi = np.full(2, 99.), np.full(2, -99.); up = Vector((0, math.cos(.36), -math.sin(.36)))
    for nudges in ({}, *poses()[name].values()):
        world = []
        for p, pts in zip(rec, points):
            n = nudges.get(p['n'], {}); q = Quaternion((p['r'][3], *p['r'][:3])); t = [p['t'][i] + n.get(k, 0) for i, k in enumerate('xyz')]
            turn = Matrix.Rotation(n.get('rx', 0), 4, 'X') @ Matrix.Rotation(n.get('ry', 0), 4, 'Y') @ Matrix.Rotation(n.get('rz', 0), 4, 'Z')
            M = Matrix.Translation(t) @ turn @ q.to_matrix().to_4x4() @ Matrix.Scale(p['s'] * n.get('size', 1), 4); M = world[p['up']] @ M if p['up'] >= 0 else M; world.append(M)
            if len(pts): w = pts @ np.array(M.to_3x3()).T + np.array(M.translation); c = np.stack([w[:, 0], w @ np.array(up)], 1); lo = np.minimum(lo, c.min(0)); hi = np.maximum(hi, c.max(0))
    w, h = SHAPE[name]; half = max((hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2 * w / h) * 1.03; x, y = (lo + hi) / 2
    return dict(w=w, h=h, left=round(x - half, 4), right=round(x + half, 4), bottom=round(y - half * h / w, 4), top=round(y + half * h / w, 4))

# ── Writing the file: icons.py's format, so the page reads it with the same few lines ──
def spots(rec, v):
    """Where each socket and lamp is on the still, as shares of its width and height, so a page without 3D can light one."""
    out = {}; world = []
    for p in rec:
        M = Matrix.LocRotScale(Vector(p['t']), Quaternion((p['r'][3], *p['r'][:3])), Vector((p['s'],) * 3)); M = world[p['up']] @ M if p['up'] >= 0 else M; world.append(M); w = M.translation
        if p['n'].startswith(('socket', 'lamp')): out[p['n']] = [round((w.x - v['left']) / (v['right'] - v['left']), 4), round((v['top'] - w @ Vector((0, math.cos(.36), -math.sin(.36)))) / (v['top'] - v['bottom']), 4)]
    return out

def models(path, notes):
    kit.LOW = True; blob, mats, out, views, shapes = bytearray(), {}, {}, {}, {}
    def put(a):
        while len(blob) % 4: blob.append(0)
        at = len(blob); blob.extend(a.tobytes()); return at
    for name, build in SCENES.items():
        bpy.ops.wm.read_factory_settings(use_empty=True); kit._m.clear(); g = Group(); build(g); g.done(); g.o.name = 'part:root'; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
        is_part = lambda o: o.name.startswith('part:')
        def owner(o):
            while o and not is_part(o): o = o.parent
            return o
        parts = [o for o in bpy.data.objects if is_part(o)]; deep = lambda o: 0 if o is None else 1 + deep(o.parent); parts.sort(key=lambda o: (o is not g.o, deep(o))); rec = []; sh = {o.name: {} for o in parts}
        for o in bpy.data.objects:
            if o.type not in ('MESH', 'CURVE'): continue
            own = owner(o.parent); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles() # triangles read off the finished mesh: cutting it into them first would throw away its smooth corners
            M = o.matrix_basis.copy(); up = o.parent
            while up is not own: M = up.matrix_basis @ M; up = up.parent # step by step, not through the world, so the same hat comes out the same to the last digit
            N = M.to_3x3().inverted().transposed(); v, n = [], []; sh[own.name].setdefault(o.data.materials[0].name, []).append((v, n))
            co = [M @ q.co for q in me.vertices]; ln = me.corner_normals
            for t in me.loop_triangles:
                for li in t.loops: v.append(co[me.loops[li].vertex_index]); n.append((N @ ln[li].vector).normalized())
            e.to_mesh_clear()
        for o in parts:
            meshes = []
            for m, bits in sorted(sh[o.name].items()):
                v, n = [p for b in bits for p in b[0]], [p for b in bits for p in b[1]]
                q = np.round(np.array([(p.x, p.z, -p.y) for p in v]) * 1000).astype('<i2') * 8; k = np.round(np.array([(p.x, p.z, -p.y) for p in n]) * 127).astype('i1')
                both = np.concatenate([q.view('i1').reshape(-1, 6), k], 1); u, first, inv = np.unique(both, axis=0, return_index=True, return_inverse=True); seen = np.argsort(first); u = u[seen]; tri = np.argsort(seen)[inv.ravel()].reshape(-1, 3)
                q = u[:, :6].copy().view('<i2'); k = np.concatenate([u[:, 6:], np.zeros((len(u), 1), 'i1')], 1); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]; assert len(u) < 65536, (name, o.name, m)
                key = (len(u), tri.size, np.sort(q.astype('i8') @ [1 << 32, 1 << 16, 1]).tobytes())
                if key not in shapes: shapes[key] = [len(u), put(np.concatenate([q, np.zeros((len(q), 1), '<i2')], 1).astype('<i2')), put(k.astype('i1')), tri.size, put(tri.astype('<u2'))] # eight sockets, two legs and three hats are one shape each, written once
                meshes.append([m, *shapes[key]]); b = bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs
                lit = 1.35 if m in ('on', 'onR') else .8 if m in ('white', 'paper') else .92 if m == 'hat-crate' else 1 # the page's light is strong: at full strength white has no shape, and a lit lamp needs more than full
                mats[m] = [round(x * lit, 4) for x in b['Base Color'].default_value[:3]] + [round(b['Roughness'].default_value, 2), round(b['Metallic'].default_value, 2)]
            L = (owner(o.parent).matrix_world.inverted() @ o.matrix_world) if o.parent else o.matrix_world; R = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); t, r, s = (R @ L @ R.inverted()).decompose()
            rec.append(dict(n=o.name[5:].split('.')[0], up=parts.index(owner(o.parent)) if o.parent else -1, t=[round(x, 4) for x in t], r=[round(x, 5) for x in (r.x, r.y, r.z, r.w)], s=round(s.x, 4), m=meshes))
        views[name] = view(name, rec, [np.array([(p.x, p.z, -p.y) for bits in sh[o.name].values() for v, _ in bits for p in v]) for o in parts]); out[name] = rec; print(name, sum(m[4] // 3 for p in rec for m in p['m']), 'triangles', [p['n'] for p in rec])
    head = json.dumps(dict(mats=mats, icons=out), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
    open(path, 'wb').write(len(head).to_bytes(4, 'little') + head + blob); print('bytes', len(head) + len(blob))
    flat = lambda p: [round(v, 3) for v in (p[0], p[2], -p[1])]
    json.dump(dict(views=views, spots=spots(out['switchboard'], views['switchboard']), cord=dict(plug=flat(TAIL), rack=flat(JACK)), beltPitch=PITCH, stampDrop=PRESS, scanDrop=.95, shown=SHOW, poses=poses()), open(notes, 'w'))

# ── The pictures that never move, in the studio Toil UI's are shot in ──
def map_(b, at, size=1):
    """The map, unfolded for the first time and, going by the creases, the last."""
    m = Group(at, 0, size, (-16, 0)); w = .3
    for i in range(4):
        t = 32 if i % 2 else -32; p = Group(((i - 1.5) * w * math.cos(rad(32)), 0, 0), t); p.box((0, 0, 0), (w, .016, .66), 'cream' if i % 2 else 'creamD', .004)
        p.box(((-.05, .04, -.03, .05)[i], -.012, (.14, -.17, .19, -.12)[i]), ((.18, .2, .22, .16)[i], .012, (.24, .2, .18, .26)[i]), ('green', 'sky', 'green', 'amber')[i], .003)
        for j in range(3): x = -w * .33 + j * w * .33; p.ball((x, -.02, -.1 + .055 * (i * 3 + j) * .4 + math.sin((i * 3 + j) * 1.1) * .05), .019, 'ink')
        if i == 3: p.tube([(-.02, -.026, .12), (.1, -.026, .24)], .02, 'red'); p.tube([(-.02, -.026, .24), (.1, -.026, .12)], .02, 'red')
        p.done(m)
    m.done(b)
def lost(g):
    kit.hero((-.55, -.1, 0), 14, 1, arms=((-.62, -.66, .2), (.62, -.66, .2)), mood='worry', hold=lambda b: map_(b, (0, -.78, .06), 1.02))
    crate(g, (1.0, .35, 0), .74, 'shut', turn=12); crate(g, (1.05, .35, .67), .56, 'open', turn=-16); crate(g, (1.72, .1, 0), .6, turn=-14); crate(g, (-1.72, .45, 0), .7, turn=16); cone(g, (-1.52, -.5, 0), .72)
def connect(g):
    f = Group((.42, .1, .82), -46); f.box((0, .1, 0), (1.3, .5, 1.5), 'shell', .15); f.box((0, -.15, 0), (1.06, .06, 1.26), 'plate', .05)
    s = Group((0, -.2, -.14), 0, 1.35); socket(s, 'teal'); s.done(f); f.rod((0, -.18, .43), .12, .06, 'steelD', (90, 0, 0)); f.ball((0, -.21, .43), .1, 'on')
    p = Group((0, -.66, -.14), 0, 1.35); plug_(p); p.tube([(0, -.56, 0), (0, -.72, 0), (-.04, -.86, -.12), (-.1, -.7, -.32), (.12, -.5, -.38), (.36, -.62, -.36), (.44, -.8, -.39)], .042, 'cord'); p.box((.47, -.92, -.4), (.24, .24, .24), 'blue', .06); p.done(f); f.done(g)
def screen(g):
    g.box((0, .1, .5), (2.1, .95, .11), 'wood', .04); [g.box((s * .9, .1, .23), (.13, .8, .46), 'woodD', .02) for s in (-1, 1)]
    f = Group((-.08, .2, 0), 14); f.box((0, .05, .6), (.62, .4, .06), 'steelD', .025); f.box((0, .1, .76), (.16, .12, .32), 'steelD', .02); f.box((0, 0, 1.42), (1.72, .13, 1.16), 'dark', .06); f.box((0, -.07, 1.42), (1.56, .02, 1.0), 'plate', .01)
    for i, (m, n) in enumerate((('sky', 3), ('amber', 2), ('green', 3))):
        x = -.5 + i * .5; f.box((x, -.085, 1.8), (.42, .02, .09), m, .008)
        for j in range(n): f.box((x, -.09, 1.64 - j * .22), (.42, .03, .18), 'white', .012); f.box((x - .05, -.11, 1.66 - j * .22), (.24, .01, .03), 'line', 0); f.ball((x + .14, -.11, 1.61 - j * .22), .03, m)
    f.done(g); g.rod((.84, -.12, .66), .1, .2, 'coral'); g.tube([(.92, -.12, .72), (1.01, -.12, .72), (1.04, -.12, .66), (1.01, -.12, .6), (.92, -.12, .6)], .022, 'coral')
def files(g):
    f = Group((0, .1, 0), 24); f.box((0, .1, .92), (1.06, .86, 1.8), 'sky', .07); f.box((0, .1, .04), (.96, .76, .1), 'plate', .02)
    for i in range(3):
        y = -.52 if i == 2 else 0; z = .36 + i * .54
        if i == 2:
            f.box((0, -.32, z), (.9, .05, .46), 'dark', .01); [f.box((s * .41, -.52, z - .06), (.04, .56, .3), 'steel', .01) for s in (-1, 1)]; f.box((0, -.52, z - .2), (.84, .56, .04), 'steel', .01)
            for j, m in enumerate(('paper', 'amber', 'paper', 'coral', 'green')): f.box((0, -.36 - j * .085, z + .06), (.74, .03, .42), m, .01, (-7, 0, 0)); f.box((-.24 + j * .12, -.385 - j * .085, z + .29), (.17, .03, .1), m, .01, (-7, 0, 0))
        f.box((0, -.36 + y * .9, z - (.06 if i == 2 else 0)), (.92, .07, .34 if i == 2 else .46), 'blueD', .03); f.box((0, -.41 + y * .9, z + (-.08 if i == 2 else -.04)), (.3, .06, .06), 'white', .02)
        if i < 2: f.box((0, -.4, z + .1), (.3, .02, .1), 'paper', .005)
    f.done(g)
def stills(out):
    sys.argv = ['render.py', '--', out, 'nothing', 'crate']; import render # it draws what it is asked for, which is nothing; its studio is what is wanted
    render.ONLY = ['docs', 'lost']; D = lambda n, z, w, b, x=0, p=14: render.pic('docs-' + n, (352, 352), (x, 0, z), w, b, p)
    D('start', .93, 2.2, lambda g: kit.hero(turn=16, arms=('hip', 'wave')), .1)
    D('use', .97, 2.3, lambda g: kit.hero(turn=26, arms=('hip', (.8, -.5, .84)), hold=lambda b: hammer(b, (.8, -.5, .82), 90, (0, 28), 1.25)), .14)
    D('connect', .62, 2.5, connect, .1, 16); D('agents', .74, 2.98, lambda g: [kit.hero((x, y, 0), t, .8, c) for x, y, t, c in ((-.76, .4, 16, 'claude'), (.76, .4, -16, 'codex'), (0, -.35, 0, 'copilot'))])
    D('ui', 1.0, 2.4, screen); D('reference', .92, 2.2, files, 0, 20); render.pic('lost', (640, 400), (-.02, 0, .86), 4.62, lost, 16)

if __name__ == '__main__':
    job, *a = sys.argv[sys.argv.index('--') + 1:]; models(*a) if job == 'models' else stills(*a)
