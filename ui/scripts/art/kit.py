"""Crate's 3D kit (#697): the crate in the hard hat and everything he works with, modelled in code, so the art is
reviewed as text like the rest of the app and no .blend file is committed. render.py poses it and renders the pictures.
Units are roughly metres for a crate one metre wide, who was measured once, for a uniform that never arrived.
"""
import bpy, bmesh, math
from mathutils import Vector, Matrix

HATS = {'none': 0xf2c230, 'claude': 0xe2703a, 'codex': 0x1fae8c, 'copilot': 0x8f6ff0, 'crate': 0xeaf4ff}
C = {
    'blue': (0x4fa3f7, .5), 'blueD': (0x3b82cc, .55), 'blueDD': (0x2a639f, .6), 'limb': (0x5fb0ff, .5), 'ink': (0x0d141c, .3),
    'white': (0xf4f8fd, .5), 'paper': (0xffffff, .8), 'line': (0x8fb6de, .8), 'tape': (0xf1dfb8, .5), 'card': (0xd9a263, .75), 'cardD': (0xb98046, .8),
    'wood': (0xb8783f, .7), 'woodD': (0x8d5829, .75), 'steel': (0x9fb0c4, .3), 'steelD': (0x5b6b80, .4), 'dark': (0x26313f, .5), 'rubber': (0x2a3442, .7), 'pane': (0x1d3350, .2),
    'yellow': (0xffc62e, .45), 'red': (0xe5482d, .45), 'green': (0x2fb36a, .45), 'orange': (0xf27a34, .45), 'glass': (0xbfe2ff, .15), 'inside': (0xdfeaf6, .8), 'gold': (0xffc02a, .25),
}
GLOW = {'screen': (0x3f9cf0, .55), 'lampG': (0x2fe07d, .9), 'lampR': (0xff4a2c, 1.2), 'beam': (0xff3b2e, 5), 'lampY': (0xffd35a, 1.1)}
_m = {}
LOW = False  # the live icons are drawn at 100 pixels or less, so they get a third of the corners

def rgb(h):
    f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return (*[f(((h >> s) & 255) / 255) for s in (16, 8, 0)], 1)

def mat(name):
    if name in _m: return _m[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    if name in GLOW:
        c, e = GLOW[name]; b.inputs['Emission Color'].default_value = rgb(c); b.inputs['Emission Strength'].default_value = e; b.inputs['Base Color'].default_value = rgb(c)
    else:
        c, r = (HATS[name[4:]], .5) if name.startswith('hat-') else C[name]
        b.inputs['Base Color'].default_value = rgb(c); b.inputs['Roughness'].default_value = r
        if name in ('red', 'green', 'white', 'paper'): b.inputs['Emission Color'].default_value = rgb(c); b.inputs['Emission Strength'].default_value = .16
        if name in ('steel', 'gold'): b.inputs['Metallic'].default_value = .55
    _m[name] = m
    return m

def hazard():
    """Black and yellow stripes, cut along the object's own diagonal."""
    if 'hz' in _m: return _m['hz']
    m = bpy.data.materials.new('hz'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .5
    g = t.nodes.new('ShaderNodeTexCoord'); w = t.nodes.new('ShaderNodeTexWave'); r = t.nodes.new('ShaderNodeValToRGB'); mp = t.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (0, math.radians(45), math.radians(20)); w.inputs['Scale'].default_value = 1.6; r.color_ramp.interpolation = 'CONSTANT'
    r.color_ramp.elements[0].color = rgb(0x1b222c); r.color_ramp.elements[1].position = .5; r.color_ramp.elements[1].color = rgb(0xffc62e)
    t.links.new(g.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], w.inputs[0]); t.links.new(w.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Base Color'])
    _m['hz'] = m
    return m

class Group:
    """Things that move as one: made at the origin, then put somewhere."""
    def __init__(self, at=(0, 0, 0), turn=0, size=1, tilt=(0, 0), part=None):
        self.o = bpy.data.objects.new(f'part:{part}' if part else 'g', None); bpy.context.scene.collection.objects.link(self.o)
        self.at, self.turn, self.size, self.tilt = at, turn, size, tilt
    def add(self, o, m):
        o.data.materials.clear(); o.data.materials.append(m if not isinstance(m, str) else mat(m)); o.parent = self.o; return o
    def done(self, parent=None):
        self.o.location = self.at; self.o.rotation_euler = (math.radians(self.tilt[0]), math.radians(self.tilt[1]), math.radians(self.turn)); self.o.scale = (self.size,) * 3
        if parent: self.o.parent = parent.o
        return self
    def box(self, at, s, m, bev=.03, rot=(0, 0, 0)):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts)
        if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s) * .45), segments=2 if LOW else 3, profile=.5, affect='EDGES')
        o = self._o(bm); o.location = at; o.rotation_euler = [math.radians(v) for v in rot]; return self.add(o, m)
    def _o(self, bm):
        me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
        for f in me.polygons: f.use_smooth = True
        o.modifiers.new('wn', 'WEIGHTED_NORMAL'); return o
    def ball(self, at, s, m, half=False):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=18 if LOW else 40, v_segments=12 if LOW else 24, radius=1)
        if half: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
        bmesh.ops.scale(bm, vec=s if isinstance(s, tuple) else (s,) * 3, verts=bm.verts); o = self._o(bm); o.location = at; return self.add(o, m)
    def rod(self, at, r, h, m, rot=(0, 0, 0), bev=.015, r2=None, seg=40):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=min(seg, 36 if r > .25 else 18) if LOW else seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > .6], offset=bev, segments=2 if LOW else 3, affect='EDGES')
        o = self._o(bm); o.location = at; o.rotation_euler = [math.radians(v) for v in rot]; return self.add(o, m)
    def tube(self, pts, r, m, closed=False):
        c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 1 if LOW else 6; c.resolution_u = 2 if LOW else 16; c.use_fill_caps = True
        s = c.splines.new('NURBS' if len(pts) > 2 else 'POLY'); s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts): p.co = (*q, 1)
        if len(pts) > 2: s.use_endpoint_u = not closed; s.order_u = 3
        s.use_cyclic_u = closed; o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); return self.add(o, m)

def hat(g, z, color, tilt=0, y=0):
    m = f'hat-{color}'; h = Group((0, y, z), 0, 1, (tilt, 0))
    h.ball((0, .03, 0), (.47, .45, .4), m, half=True); h.rod((0, -.03, .005), .56, .055, m, bev=.025)
    for x, s in ((0, 1), (-.2, .9), (.2, .9)):
        r = .4 * s; h.tube([(x, .03 + math.cos(a) * .45 * s * 1.02, math.sin(a) * r * 1.05) for a in ([math.pi * i / 6 for i in range(7)] if LOW else [math.pi * i / 12 for i in range(13)])], .035 if x else .05, m)
    return h.done(g)

def tick(g, y, a, b, c, r):
    """One tick in one stroke, its ends and its corner round."""
    pts = [(p[0], y, p[1]) for p in (a, b, c)]
    for p, q in zip(pts, pts[1:]): g.tube([p, q], r, 'white')
    for p in pts: g.ball(p, r, 'white')

def bang(g, y, z, s=1):
    """An exclamation mark, its bar round at both ends."""
    for a in (-.01, .15): g.ball((0, y, z + a * s), .047 * s, 'white')
    g.tube([(0, y, z - .01 * s), (0, y, z + .15 * s)], .047 * s, 'white'); g.ball((0, y, z - .14 * s), .053 * s, 'white')

def crate(g, at, s=.5, look='shut', color='card', turn=0, tape='tape'):
    """An item: shut, open with its flaps up, or done with a green tick."""
    b = Group(at, turn, s); d = 'cardD'
    if look == 'open':
        for a in range(4):
            t = math.pi / 2 * a; b.box((math.sin(t) * .47, -math.cos(t) * .47, .45), (1, .06, .9), color, .02, (0, 0, math.degrees(t)))
            f = Group((math.sin(t) * .485, -math.cos(t) * .485, .885), math.degrees(t), 1, (8 if a % 2 else 26, 0)); f.box((0, -.2, 0), (.93, .42, .035), color, .012); f.done(b)
        b.box((0, 0, .1), (.9, .9, .1), d); b.box((-.12, .05, .8), (.5, .06, .55), 'paper', .01, (8, 6, 12)); b.box((.16, -.05, .74), (.4, .06, .5), 'line', .01, (-5, -9, -10))
    else:
        b.box((0, 0, .45), (1, 1, .9), color, .035); b.box((0, 0, .455), (.2, 1.012, .912), tape, .02)
        if look == 'shut': b.box((.3, -.508, .22), (.22, .01, .2), 'paper', 0)
    if look in ('done', 'failed'):
        b.rod((0, -.53, .48), .36, .07, 'green' if look == 'done' else 'red', (90, 0, 0), seg=72); bang(b, -.585, .48, 1.15) if look == 'failed' else tick(b, -.585, (-.165, .49), (-.045, .365), (.185, .61), .052)
    return b.done(g)

def hero(at=(0, 0, 0), turn=0, size=1, color='crate', step=None, arms=('down', 'down'), hold=None, mood='smile', bob=0, lean=0, blink=False, look=0):
    """The crate himself. `step` is a point in a stride from 0 to 1, or None standing; each arm is a pose by name or a hand's own point."""
    g = Group((at[0], at[1], at[2]), turn, size); z = .42 + bob
    b = Group((0, 0, z), 0, 1, (lean, 0))
    b.box((0, 0, .5), (1, .84, 1), 'blue', .055)
    for x in (-1, 1): # the panel and its arrow, on both sides
        b.box((x * .5, .0, .5), (.03, .6, .76), 'blueD', .012); b.tube([(x * .52, 0, .32), (x * .52, 0, .68)], .028, 'blueDD')
        for d in (-.12, .12): b.tube([(x * .52, d, .56), (x * .52, 0, .69)], .028, 'blueDD')
    b.box((0, .02, 1.0), (.2, .84, .02), 'line', .008); b.box((0, -.424, .88), (.2, .012, .1), 'line', .004)
    for x in (-.17, .17):
        if mood == 'happy': b.tube([(x + d, -.43, .55 + h) for d, h in ((-.085, 0), (-.05, .06), (0, .085), (.05, .06), (.085, 0))], .027, 'ink') # shut tight, and smiling
        elif blink: b.tube([(x - .06, -.43, .58), (x, -.435, .56), (x + .06, -.43, .58)], .026, 'ink')
        else:
            b.ball((x + look * .05, -.42, .58), (.068, .03, .1), 'ink'); b.ball((x + look * .05 + .018, -.448, .612), (.021, .008, .027), 'white')
        if mood in ('worry', 'firm'): k = 1 if mood == 'worry' else -1; s = 1 if x > 0 else -1; b.tube([(x - .07, -.43, .74 + (-.025 if s < 0 else .025) * k), (x + .07, -.43, .74 + (.025 if s < 0 else -.025) * k)], .026, 'ink')
    if mood == 'happy': b.tube([(-.14, -.43, .43), (.14, -.43, .43)], .024, 'ink'); b.ball((0, -.412, .405), (.135, .026, .1), 'ink'); b.ball((0, -.432, .355), (.075, .014, .04), 'red'); b.box((0, -.42, .497), (.3, .02, .085), 'blue', .004)
    elif mood == 'worry': b.ball((0, -.42, .38), (.05, .02, .055), 'ink')
    else: b.tube([(-.1, -.43, .42), (-.05, -.432, .375), (.05, -.432, .375), (.1, -.43, .42)], .026, 'ink')
    hat(b, 1.0, color, -6)
    P = {'down': (.68, -.08, .14), 'up': (.86, -.12, 1.2), 'wave': (.98, -.1, 1.08), 'hip': (.66, -.3, .28), 'carry': (.38, -.84, .2), 'out': (.95, -.5, .5), 'hold': (.38, -.72, .3), 'point': (.75, -.95, .66)}
    for s, a in zip((-1, 1), arms):
        h = P[a] if isinstance(a, str) else a; h = (h[0] * s if isinstance(a, str) else h[0], h[1], h[2]); sh = (s * .5, -.04, .42)
        mid = (sh[0] + (h[0] - sh[0]) * .5 + s * .16, (sh[1] + h[1]) / 2 - .02, (sh[2] + h[2]) / 2 - .13)
        b.tube([sh, (sh[0] + s * .1, sh[1], sh[2] - .02), mid, h], .102, 'limb'); b.ball(h, (.15, .15, .15), 'limb')
    if hold: hold(b)
    b.done(g)
    for s in (-1, 1):
        if step is None: f = (s * .22, -.05, .07); knee = (s * .24, 0, .26)
        else:
            t = 2 * math.pi * (step + (.5 if s > 0 else 0)); f = (s * .2, -.05 + math.cos(t) * .4, .07 + max(0, math.sin(t)) * .22); knee = (s * .22, f[1] * .5 - .1, .3 + max(0, math.sin(t)) * .08)
        g.tube([(s * .22, 0, z + .04), knee, (f[0], f[1] + .05, f[2] + .04)], .1, 'limb'); g.ball((f[0], f[1] - .05, f[2] + .01), (.13, .2, .085), 'blueD')
    return g.done()

def clipboard(g, at, turn=0, tilt=(0, 0), size=1):
    c = Group(at, turn, size, tilt); c.box((0, 0, 0), (.56, .05, .74), 'woodD', .02); c.box((0, -.032, -.02), (.47, .012, .62), 'paper', .004); c.box((0, -.05, .34), (.24, .05, .09), 'steel', .02)
    for i in range(4): c.box((.03 if i % 2 else 0, -.04, .17 - i * .12), (.3 if i % 2 else .36, .006, .035), 'line', 0)
    return c.done(g)

def pallet(g, at=(0, 0, 0), w=1.5, d=1.2):
    for i in range(5): g.box((at[0], at[1] - d / 2 + d * (i + .5) / 5, at[2] + .2), (w, d / 5.6, .05), 'wood', .012)
    for x in (-1, 0, 1): g.box((at[0] + x * (w / 2 - .09), at[1], at[2] + .1), (.14, d, .13), 'woodD', .012)
    for i in (0, 2, 4): g.box((at[0], at[1] - d / 2 + d * (i + .5) / 5, at[2] + .02), (w, d / 6, .035), 'wood', .01)

LOAD = lambda i: ((-1.05 + (i % 5) * .68, -.05, .54 + (i // 5) * .57), .62 if i < 5 else .58, 'shut', 'card', (i * 37 % 13) - 6)

def truck(g, load=0, at=(0, 0, 0)):
    """The delivery truck, its side open so the load shows: `load` crates of 10 are aboard."""
    t = Group(at)
    t.box((.2, 0, .46), (3.9, 1.2, .14), 'dark', .03); t.box((.32, -.62, .49), (3.66, .08, .1), hazard(), .02)
    t.box((-2.24, 0, 1.02), (1.08, 1.24, 1.2), 'blue', .14); t.box((-2.24, 0, 1.66), (.96, 1.12, .12), 'hat-crate', .05)
    t.box((-2.5, 0, 1.26), (.62, 1.27, .42), 'pane', .07); t.box((-2.5, -.638, 1.3), (.1, .012, .3), 'glass', .004, (0, 24, 0)); t.box((-2.36, -.638, 1.3), (.04, .012, .3), 'glass', .004, (0, 24, 0))
    t.tube([(-2.14, -.625, .56), (-2.14, -.625, 1.0), (-2.14, -.625, 1.5)], .012, 'blueDD'); t.box((-1.98, -.635, 1.0), (.18, .04, .05), 'white', .015); t.box((-2.86, -.66, 1.3), (.06, .16, .26), 'dark', .03)
    t.box((-2.74, 0, .5), (.2, 1.32, .18), 'white', .05); [(t.box((-2.7, s * .56, .78), (.16, .18, .15), 'white', .05), t.box((-2.72, s * .6, .78), (.12, .13, .09), 'lampY', .03)) for s in (-1, 1)]; t.tube([(-2.74, -.24, .88), (-2.78, 0, .84), (-2.74, .24, .88)], .022, 'blueDD')
    t.box((.32, .56, 1.35), (3.6, .08, 1.66), 'inside', .03); [t.box((.32, .51, .86 + i * .34), (3.46, .03, .07), 'steel', .01) for i in range(4)]; t.box((.32, 0, 2.2), (3.72, 1.32, .12), 'white', .05); t.box((.32, -.66, 2.2), (3.4, .02, .05), 'blue', .008)
    t.box((-1.47, 0, 1.36), (.09, 1.24, 1.66), 'white', .03); t.box((2.11, 0, 1.36), (.09, 1.24, 1.66), 'white', .03)
    for wx in (-2.2, 1.0, 1.72):
        for s in (-1, 1): t.rod((wx, s * .54, .255), .255, .24, 'rubber', (90, 0, 0), .06); t.rod((wx, s * .67, .255), .125, .03, 'white', (90, 0, 0), .01); t.ball((wx, s * .69, .255), .045, 'blue') # under the bed, never through it
    for i in range(load): crate(t, *LOAD(i))
    return t.done(g)

def magnifier(g, at, turn=0, tilt=(0, 0), size=1):
    c = Group(at, turn, size, tilt); c.tube([(math.cos(a) * .2, 0, math.sin(a) * .2) for a in [2 * math.pi * i / 16 for i in range(16)]], .04, 'steelD', True); c.rod((0, 0, 0), .19, .02, 'glass', (90, 0, 0), 0); c.rod((0, 0, -.4), .045, .36, 'orange'); return c.done(g)

def hammer(g, at, turn=0, tilt=(0, 0), size=1):
    c = Group(at, turn, size, tilt); c.rod((0, 0, .22), .04, .6, 'wood'); c.box((0, 0, .54), (.42, .23, .23), 'steelD', .04); return c.done(g)

def scanner(g, at, turn=0, tilt=(0, 0), beam=True):
    c = Group(at, turn, 1.35, tilt); c.box((0, 0, .1), (.13, .3, .16), 'dark', .04); c.box((0, .07, -.05), (.1, .11, .24), 'orange', .03); c.box((0, -.16, .1), (.1, .03, .1), 'lampR', .01)
    if beam: c.box((0, -.32, .1), (.05, .3, .035), 'beam', .01)
    return c.done(g)

def clock(g, at, r=.3, turn=0):
    c = Group(at, turn); c.rod((0, 0, 0), r, .12, 'red', (90, 0, 0), .03); c.rod((0, -.05, 0), r * .82, .05, 'white', (90, 0, 0), .01)
    c.tube([(0, -.09, 0), (0, -.09, r * .55)], .022, 'ink'); c.tube([(0, -.09, 0), (r * .4, -.09, -r * .12)], .022, 'ink'); c.ball((0, -.09, 0), .035, 'ink')
    for s in (-1, 1): c.ball((s * r * .62, 0, r * .95), r * .28, 'red')
    return c.done(g)

def padlock(g, at, size=1, turn=0, open=False):
    c = Group(at, turn, size); c.box((0, 0, 0), (.5, .2, .42), 'gold', .06); c.tube([(-.15, 0, .15), (-.15, 0, .52), (-.06, 0, .72), (.12, 0, .72), (.2, 0, .55), (.2, 0, .46)] if open else [(-.15, 0, .15), (-.15, 0, .4), (0, 0, .52), (.15, 0, .4), (.15, 0, .15)], .045, 'steel'); c.ball((0, -.105, .02), (.055, .02, .055), 'ink'); c.box((0, -.105, -.07), (.04, .02, .12), 'ink', .005); return c.done(g)

def chain(g, a, b, n):
    for i in range(n):
        t = (i + .5) / n; p = [a[k] + (b[k] - a[k]) * t for k in range(3)]; c = Group(p, 0, 1, (0, math.degrees(math.atan2(-(b[2] - a[2]), b[0] - a[0]))))
        pts = [(math.cos(q) * .1, 0 if i % 2 else 0, math.sin(q) * .058) for q in [2 * math.pi * j / (6 if LOW else 10) for j in range(6 if LOW else 10)]]
        if i % 2: pts = [(x, z, 0) for x, _, z in pts]
        c.tube(pts, .024, 'steel', True); c.done(g)

def sign(g, at, m, mark, turn=0, size=1):
    """A round sign on a short pole: `!` or a tick."""
    c = Group(at, turn, size); c.rod((0, .02, .35), .035, .7, 'steelD'); c.rod((0, 0, .95), .34, .09, 'white', (90, 0, 0), .03, seg=72); c.rod((0, -.05, .95), .285, .06, m, (90, 0, 0), .012, seg=72)
    if mark == '!': bang(c, -.1, .95, .95)
    else: tick(c, -.1, (-.135, .95), (-.035, .85), (.15, 1.06), .042)
    return c.done(g)

def cone(g, at, size=1):
    c = Group(at, 0, size); c.box((0, 0, .03), (.52, .52, .06), 'orange', .02); c.rod((0, 0, .36), .2, .62, 'orange', r2=.04); c.rod((0, 0, .33), .158, .13, 'white', r2=.123, bev=0); return c.done(g)

def stamp(g, at, turn=0, tilt=(0, 0)):
    c = Group(at, turn, 1, tilt); c.box((0, 0, .07), (.62, .4, .14), 'woodD', .04); c.box((0, 0, -.02), (.58, .36, .05), 'red', .01); c.rod((0, 0, .32), .07, .4, 'wood', r2=.09); c.ball((0, 0, .58), (.17, .17, .14), 'wood'); return c.done(g)

def trophy(g, at, size=1):
    c = Group(at, 0, size); c.box((0, 0, .1), (.6, .5, .2), 'woodD', .04); c.rod((0, 0, .3), .07, .3, 'gold'); c.rod((0, 0, .66), .17, .46, 'gold', r2=.36, bev=.03); c.rod((0, 0, .905), .33, .02, 'yellow', bev=0)
    for s in (-1, 1): c.tube([(s * .3, 0, .82), (s * .56, 0, .84), (s * .52, 0, .56), (s * .2, 0, .5)], .04, 'gold')
    star = [(math.sin(math.pi * i / 5) * (.18 if i % 2 == 0 else .08), 0, math.cos(math.pi * i / 5) * (.18 if i % 2 == 0 else .08)) for i in range(10)]
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -.335 - z * .41, z + .68)) for x, _, z in star]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, .06, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); c.add(c._o(bm), 'white')
    return c.done(g)

def plant(g, at, size=1):
    c = Group(at, 0, size); c.rod((0, 0, .16), .15, .32, 'orange', r2=.2); [c.ball((math.cos(a) * .15, math.sin(a) * .15, .5 + .1 * (i % 2)), (.13, .13, .24), 'green') for i, a in enumerate([2 * math.pi * k / 6 for k in range(6)])]; c.ball((0, 0, .66), (.13, .13, .28), 'green'); return c.done(g)

def station(g, place):
    """What stands at each of the floor's six places: 2.6 across at most, its front edge at y 0."""
    if place == 'queue':
        g.box((0, .5, .5), (2.4, .8, .12), 'dark', .04); g.box((0, .08, .5), (2.44, .06, .2), 'blue', .03); g.box((0, .92, .5), (2.44, .06, .2), 'blue', .03)
        for i in range(9): g.rod((-1.05 + i * .262, .5, .57), .06, .74, 'steel', (90, 0, 0))
        for x in (-1, 1): g.box((x, .5, .22), (.12, .7, .44), 'steelD', .03)
        crate(g, (-.72, .5, .62), .6, turn=6); crate(g, (.05, .52, .62), .5, turn=-8); crate(g, (-.66, .52, 1.16), .42, turn=-14)
        g.rod((.95, .75, 1.0), .035, 1.0, 'steelD'); g.box((.95, .7, 1.5), (.5, .1, .32), 'dark', .04); g.box((.95, .64, 1.5), (.42, .02, .24), 'lampY', .01)
    if place == 'reading':
        g.box((-.25, .55, .72), (1.8, .8, .09), 'wood', .03); [g.box((-.25 + s * .8, .55, .34), (.1, .7, .68), 'woodD', .02) for s in (-1, 1)]
        g.box((-.35, .72, 1.27), (1.05, .09, .72), 'dark', .04); g.box((-.35, .665, 1.27), (.95, .02, .62), 'screen', .01); g.box((-.35, .74, .84), (.14, .1, .2), 'steelD', .02)
        for i in range(3): g.box((-.5 + (i % 2) * .08, .65, 1.42 - i * .14), (.5 - i * .1, .01, .045), 'white', 0)
        g.box((.35, .4, .79), (.36, .28, .06), 'paper', .01, (0, 0, 14)); g.box((.35, .4, .84), (.34, .27, .05), 'line', .01, (0, 0, -4))
        g.box((1.0, .6, .62), (.52, .66, 1.24), 'steelD', .04); [(g.box((1.0, .26, .26 + i * .38), (.44, .04, .32), 'steel', .02), g.box((1.0, .22, .3 + i * .38), (.16, .04, .04), 'dark', .01)) for i in range(3)]; plant(g, (1.0, .6, 1.24), .6)
    if place == 'building':
        g.box((0, .5, .7), (2.3, .85, .12), 'wood', .03); [g.box((s * 1.0, .5, .33), (.13, .75, .66), 'woodD', .02) for s in (-1, 1)]; g.box((0, .5, .25), (1.9, .7, .06), 'woodD', .02)
        g.box((0, .95, 1.4), (2.3, .08, 1.2), 'woodD', .03); g.box((0, .9, 1.4), (2.14, .02, 1.04), 'wood', .01)
        hammer(g, (-.75, .85, 1.15)); g.box((-.3, .85, 1.45), (.07, .05, .5), 'steel', .02); g.box((-.3, .85, 1.68), (.2, .06, .14), 'steel', .03); g.rod((.1, .85, 1.62), .03, .32, 'steel'); g.rod((.1, .85, 1.36), .06, .24, 'red'); g.tube([(.75 + math.cos(a) * .2, .84, 1.5 + math.sin(a) * .2) for a in [2 * math.pi * i / 14 for i in range(14)]], .05, 'orange', True)
        crate(g, (.1, .5, .76), .5, 'open', turn=10); g.box((-.75, .42, .88), (.42, .26, .22), 'red', .04); g.tube([(-.88, .42, .99), (-.75, .42, 1.12), (-.62, .42, .99)], .025, 'dark'); crate(g, (-.4, .5, .28), .38); crate(g, (.3, .5, .28), .38, turn=8)
    if place == 'checking':
        g.box((0, .5, .42), (2.4, .7, .1), 'dark', .03); g.box((0, .16, .42), (2.44, .06, .16), 'steel', .02); [g.box((s * 1.0, .5, .2), (.12, .6, .4), 'steelD', .02) for s in (-1, 1)]
        for s in (-1, 1): g.box((s * .72, .5, .9), (.24, .95, 1.8), 'blueD', .06); g.box((s * .72, .02, .95), (.09, .03, 1.1), 'white', .012)
        g.box((0, .5, 1.88), (1.72, .97, .36), 'blueD', .08); g.box((0, .02, 1.86), (1.1, .05, .2), 'dark', .02); [g.ball((-.36 + i * .24, -.01, 1.86), .055, m) for i, m in enumerate(('lampG', 'lampG', 'lampY', 'lampG'))]
        crate(g, (0, .5, .48), .66); g.box((0, .1, .98), (1.2, .02, .03), 'beam', 0)
    if place == 'you':
        g.box((0, .5, .74), (2.1, .85, .1), 'woodD', .04); g.box((0, .16, .38), (1.96, .1, .66), 'wood', .03); [g.box((s * .92, .55, .36), (.12, .7, .7), 'woodD', .02) for s in (-1, 1)]; g.box((0, .1, .46), (.74, .04, .22), 'gold', .02); g.box((0, .075, .46), (.5, .01, .04), 'woodD', 0)
        g.box((0, 1.08, 1.32), (.74, .16, 1.0), 'red', .12); g.box((0, .98, 1.36), (.54, .06, .72), 'orange', .06)
        g.box((-.62, .52, .82), (.54, .42, .07), 'paper', .01, (0, 0, 8)); g.box((-.62, .52, .88), (.54, .42, .05), 'paper', .01, (0, 0, -5)); [g.box((-.7, .64 - i * .09, .908), (.3, .03, .006), 'line', 0, (0, 0, -5)) for i in range(3)]; s = Group((-.5, .46, .92), 12, .62); stamp(s, (0, 0, 0)); s.done(g)
        g.ball((.12, .34, .8), (.24, .24, .19), 'gold', True); g.rod((.12, .34, .8), .27, .04, 'dark'); g.ball((.12, .34, 1.01), .045, 'dark'); g.rod((.74, .42, .88), .1, .2, 'white'); g.tube([(.82, .42, .94), (.9, .42, .94), (.93, .42, .88), (.9, .42, .82), (.82, .42, .82)], .022, 'white')
    if place == 'finished':
        g.box((0, .95, 1.05), (2.3, .12, 2.1), 'steel', .03); [g.box((0, .87, .2 + i * .22), (1.9, .05, .2), 'white', .03) for i in range(4, 9)]; g.box((0, .87, .55), (1.9, .03, .9), 'glass', .01)
        for s in (-1, 1): g.box((s * 1.05, .84, 1.0), (.2, .2, 2.0), hazard(), .02)
        g.box((0, .84, 2.02), (2.3, .22, .22), 'blue', .04); pallet(g, (0, .44, 0), 1.6, .76)
        for x, z, s in ((-.42, .24, .62), (.32, .24, .62), (-.05, .8, .58)): crate(g, (x, .4, z), s, 'done', turn=(x * 14))
