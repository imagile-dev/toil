"""What Sprawl is made of at night (#697): dark metal, wet ground and light from signs, with the shapes a body and a machine
need that a box and a ball can't give. Every surface is worn at the edges, as is the form that asks who wore it.
"""
from kit import *
import kit

NEON = {'pink': 0xff2f8e, 'cyan': 0x28e8ff, 'lime': 0x7dff72, 'amber': 0xffa63d, 'red': 0xff5468, 'ice': 0xe2feff, 'warn': 0xffb52e, 'off': 0x1f4450, 'dimA': 0x6b5228,
        'claude': 0xff7d2e, 'codex': 0x2dffb4, 'copilot': 0x8f45ff, 'none': 0xffe04a, 'sprawl': 0xff3d9a} # the colours the other themes give each agent's hat, brighter, and violet deeper: pale violet is lost on steel

def neon(name, spill=3):
    """Light that keeps its colour: what the camera sees is exactly that colour, and only what stands near gets the rest."""
    key = f'neon-{name}-{spill}'
    if key in kit._m: return kit._m[key]
    m = bpy.data.materials.new(key); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial'); p = t.nodes.new('ShaderNodeLightPath'); k = t.nodes.new('ShaderNodeMath')
    k.operation = 'MULTIPLY_ADD'; k.inputs[1].default_value = 1 - spill; k.inputs[2].default_value = spill; e.inputs['Color'].default_value = rgb(NEON[name])
    t.links.new(p.outputs['Is Camera Ray'], k.inputs[0]); t.links.new(k.outputs[0], e.inputs['Strength']); t.links.new(e.outputs[0], o.inputs[0])
    kit._m[key] = m
    return m

def line(g, pts, r, m):
    """A tube bent at each point, its ends and corners round."""
    for p, q in zip(pts, pts[1:]): g.tube([p, q], r, m)
    for p in pts: g.ball(p, r, m)

def ring(g, at, r, thick, m, n=28, flat=False):
    g.tube([(at[0] + math.cos(a) * r, at[1] + (math.sin(a) * r if flat else 0), at[2] + (0 if flat else math.sin(a) * r)) for a in [2 * math.pi * i / n for i in range(n)]], thick, m, True)

# name: colour, roughness, metal, how worn its edges are, what shows through
STUFF = {
    'coat': (0x5b4d73, .5, 0, .5, 0x9c8fb8), 'coatL': (0x2f6f7c, .45, 0, .5, 0x7fb0ba), 'cloth': (0x3a3c50, .8, 0, 0, 0), 'strap': (0x1c1a24, .6, 0, 0, 0), 'gloveN': (0x8a90aa, .4, .1, .4, 0xc4c9da),
    'plateN': (0x6b7190, .36, .5, .6, 0xb9bfd8), 'gun': (0x565b70, .34, .8, .5, 0xc9cede), 'mirror': (0xc9cfdd, .15, 1, 0, 0), 'steelN': (0xa9b0c6, .28, .9, .3, 0xf0f3fa), 'stubble': (0x54466e, .7, 0, 0, 0),
    'skinN': (0xd0926c, .48, 0, 0, 0), 'lip': (0x8a4a40, .5, 0, 0, 0), 'hairN': (0x3f3566, .4, 0, 0, 0), 'hairT': (0x5f4f96, .4, 0, 0, 0), 'gum': (0x2c2e3e, .65, 0, 0, 0), 'hole': (0x0a0a12, .5, 0, 0, 0),
    'white_': (0xe9ecf4, .3, 0, 0, 0), 'cu': (0xc46a3a, .4, .6, 0, 0), 'rust': (0x9a5028, .7, .1, .4, 0xc4743a), 'cabin': (0x17414f, .8, 0, 0, 0),
    'oxide': (0x9c3a46, .5, .1, .7, 0xc98a92), 'petrol': (0x2f7280, .48, .15, .7, 0x8fc0c8), 'tar': (0x3a3c4c, .6, 0, 0, 0), 'crateN': (0x4c5174, .45, .3, .6, 0x9aa0c4),
}
RIM = 0 # how strong the edge light is: a small picture needs its whole outline drawn, and no lamp reaches all of one
def edge(t, b):
    """Sign light along the outline itself, magenta on one hand and cyan on the other, down to the boots."""
    N, L = t.nodes.new, t.links.new; w = N('ShaderNodeLayerWeight'); w.inputs[0].default_value = .5; r = N('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .52; r.inputs['From Max'].default_value = .95; r.inputs['To Max'].default_value = RIM; L(w.outputs['Facing'], r.inputs[0])
    g = N('ShaderNodeNewGeometry'); v = N('ShaderNodeVectorTransform'); v.vector_type = 'NORMAL'; v.convert_from = 'WORLD'; v.convert_to = 'CAMERA'; L(g.outputs['Normal'], v.inputs[0]); x = N('ShaderNodeSeparateXYZ'); L(v.outputs[0], x.inputs[0]); h = N('ShaderNodeMapRange'); h.inputs['From Min'].default_value = -.35; h.inputs['From Max'].default_value = .35; L(x.outputs[0], h.inputs[0])
    m = N('ShaderNodeMix'); m.data_type = 'RGBA'; L(h.outputs[0], m.inputs[0]); m.inputs[6].default_value = (1, .06, .4, 1); m.inputs[7].default_value = (.03, .62, .95, 1); L(m.outputs[2], b.inputs['Emission Color']); L(r.outputs[0], b.inputs['Emission Strength'])

def tint(who):
    """The agent's own colour as paint with a lamp behind it: a plate of it is seen from across a room."""
    key = 't:' + who
    if key not in kit._m:
        m = bpy.data.materials.new(key); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs; b['Base Color'].default_value = rgb(NEON[who]); b['Roughness'].default_value = .4; b['Emission Color'].default_value = rgb(NEON[who]); b['Emission Strength'].default_value = .5; kit._m[key] = m
    return kit._m[key]

def stuff(name):
    key = 'n:' + name
    if key in kit._m: return kit._m[key]
    c, r, metal, worn, under = STUFF[name]; m = bpy.data.materials.new(key); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = rgb(c); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = metal
    kit._m[key] = m
    if name == 'hole': b.inputs['Specular IOR Level'].default_value = .12 # black takes the sky's shine and turns grey, and then no light on it looks lit
    if RIM and not kit.LOW: edge(t, b)
    if kit.LOW: b.inputs['Metallic'].default_value = min(metal, .35); return m
    N = lambda k, **v: (lambda n: ([setattr(n, a, x) for a, x in v.items()], n)[1])(t.nodes.new(k)); L = t.links.new
    if worn: # where two faces meet, the paint has gone
        bev = N('ShaderNodeBevel', samples=4); bev.inputs['Radius'].default_value = .022; geo = N('ShaderNodeNewGeometry'); dot = N('ShaderNodeVectorMath', operation='DOT_PRODUCT'); L(bev.outputs[0], dot.inputs[0]); L(geo.outputs['Normal'], dot.inputs[1])
        e = N('ShaderNodeMapRange'); e.inputs['From Min'].default_value = .985; e.inputs['From Max'].default_value = .86; L(dot.outputs['Value'], e.inputs[0]); k = N('ShaderNodeMath', operation='MULTIPLY'); L(e.outputs[0], k.inputs[0])
        k.inputs[1].default_value = worn
        mx = N('ShaderNodeMix', data_type='RGBA'); L(k.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = rgb(c); mx.inputs[7].default_value = rgb(under); L(mx.outputs[2], b.inputs['Base Color'])
    return m

def wet():
    """Asphalt after rain: rough where it is high, a mirror where the water stands."""
    if 'wet' in kit._m: return kit._m['wet']
    m = bpy.data.materials.new('wet'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; L = t.links.new; p = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.5; n.inputs['Detail'].default_value = 3; L(p.outputs['Object'], n.inputs['Vector'])
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .46; r.color_ramp.elements[0].color = (.035, .035, .035, 1); r.color_ramp.elements[1].position = .6; r.color_ramp.elements[1].color = (.42, .42, .42, 1); L(n.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Roughness'])
    g = t.nodes.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 60; L(p.outputs['Object'], g.inputs['Vector']); u = t.nodes.new('ShaderNodeBump'); u.inputs['Distance'].default_value = .01; L(g.outputs[0], u.inputs['Height']); L(r.outputs[0], u.inputs['Strength']); L(u.outputs[0], b.inputs['Normal'])
    b.inputs['Base Color'].default_value = rgb(0x15151d); b.inputs['Specular IOR Level'].default_value = .9; kit._m['wet'] = m; return m

for _n in STUFF: C.setdefault(_n, (STUFF[_n][0], STUFF[_n][1]))
_mat = kit.mat
def mat(name): return stuff(name) if name in STUFF else wet() if name == 'wet' else _mat(name)
kit.mat = mat

# ── Shapes ──
class Shape:
    """A solid of rounded rings stacked up z: rings are (z, half width, half depth, y of the middle, squareness)."""
    def __init__(self, rings): self.r = rings; self.z0, self.z1 = rings[0][0], rings[-1][0]
    def ring(self, z):
        r = self.r; z = min(max(z, self.z0), self.z1); i = next((i for i in range(len(r) - 1) if z <= r[i + 1][0]), len(r) - 2); a, b = r[i], r[i + 1]; t = (z - a[0]) / (b[0] - a[0] or 1); p, q = r[max(i - 1, 0)], r[min(i + 2, len(r) - 1)]
        def h(k):
            m0 = (b[k] - p[k]) / ((b[0] - p[0]) or 1) * (b[0] - a[0]); m1 = (q[k] - a[k]) / ((q[0] - a[0]) or 1) * (b[0] - a[0])
            return (2 * t ** 3 - 3 * t * t + 1) * a[k] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * b[k] + (t ** 3 - t * t) * m1
        return [max(h(1), .001), max(h(2), .001), h(3), h(4)]
    def at(self, deg, z, off=0):
        a = math.radians(deg); w, d, y, n = self.ring(z); c, s = math.cos(a), math.sin(a); f = lambda v: math.copysign(abs(v) ** (2 / n), v)
        return Vector(((w + off) * f(c), y + (d + off) * f(s), z))

def loft(g, s, m, na=44, nz=26, z0=None, z1=None, off=0):
    if kit.LOW: na, nz = min(na, 14), min(nz, 9)
    z0 = s.z0 if z0 is None else z0; z1 = s.z1 if z1 is None else z1; bm = bmesh.new(); rows = [[bm.verts.new(s.at(360 * i / na, z0 + (z1 - z0) * j / nz, off)) for i in range(na)] for j in range(nz + 1)]
    for a, b in zip(rows, rows[1:]): [bm.faces.new((a[i], a[(i + 1) % na], b[(i + 1) % na], b[i])) for i in range(na)]
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); return g.add(g._o(bm), m)

def patch(g, s, a0, a1, z0, z1, m, off=.01, thick=.02, na=20, nz=14, bev=.006, low=None):
    """A plate that lies on a Shape. Its two sides may be numbers or functions of the height, 0 to 1."""
    if kit.LOW: na, nz = low or (max(3, na // 4), max(3, nz // 4))
    A, B = [(v if callable(v) else (lambda t, v=v: v)) for v in (a0, a1)]; bm = bmesh.new(); rows = []
    for j in range(nz + 1): t = j / nz; rows.append([bm.verts.new(s.at(A(t) + (B(t) - A(t)) * i / na, z0 + (z1 - z0) * t, off)) for i in range(na + 1)])
    for a, b in zip(rows, rows[1:]): [bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])) for i in range(na)]
    o = g._o(bm); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = thick; so.offset = 1; so.use_even_offset = True
    if bev and not kit.LOW: be = o.modifiers.new('b', 'BEVEL'); be.width = bev; be.segments = 2; be.limit_method = 'ANGLE'; be.angle_limit = .9
    wn = o.modifiers.find('wn'); o.modifiers.move(wn, len(o.modifiers) - 1); return g.add(o, m)

def cord(g, pts, r, m, taper=None):
    """A cable or a lock of hair: a smooth line, as thick at each point as `taper` says."""
    o = g.tube([tuple(p) for p in pts], r, m)
    if taper:
        for p, k in zip(o.data.splines[0].points, taper): p.radius = k
    if not kit.LOW: o.data.bevel_resolution = 4
    return o

def trace(g, s, pts, r, m, off=.0):
    """A seam: a line drawn on a Shape through (degrees, height) points."""
    n = 2 if kit.LOW else 7; P = [s.at(a0 + (a1 - a0) * i / n, z0 + (z1 - z0) * i / n, off) for (a0, z0), (a1, z1) in zip(pts, pts[1:]) for i in range(n)] + [s.at(*pts[-1], off)]; return g.tube([tuple(p) for p in P], r, m)

class Bone(Group):
    """A piece that runs from `p` to `q`: made upright from 0 to `len`, its front toward `front`."""
    def __init__(self, p, q, front=(0, -1, 0)):
        super().__init__(); p, q = Vector(p), Vector(q); d = q - p; self.len = d.length; z = d.normalized(); y = -Vector(front); y = y - z * y.dot(z)
        if y.length < 1e-3: y = Vector((0, 0, 1)) - z * z.z
        y.normalize(); x = y.cross(z); self.M = Matrix((x, y, z)).transposed().to_4x4(); self.M.translation = p
    def done(self, parent=None):
        if parent: self.o.parent = parent.o
        self.o.matrix_local = self.M; return self

def reach(a, b, l1, l2, pole):
    """Where the elbow is when a hand goes from `a` to `b`, and where the hand really gets to."""
    a, b = Vector(a), Vector(b); d = b - a; L = min(d.length, (l1 + l2) * .995); u = d.normalized(); b = a + u * L; k = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(l1 * l1 - k * k, 0)); v = Vector(pole); v = (v - u * v.dot(u)).normalized(); return a + u * k + v * h, b

if kit.LOW:
    # Icons go to three.js, which knows plain colours and a glow and nothing of light paths, and every round end is paid for in bytes.
    def neon(name, spill=0):
        key = f'neon-{name}'
        if key not in kit._m:
            m = bpy.data.materials.new(key); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs; kit._m[key] = m
            b['Base Color'].default_value = (0, 0, 0, 1); b['Roughness'].default_value = .9; b['Emission Color'].default_value = rgb(NEON[name]); b['Emission Strength'].default_value = 1
        return kit._m[key]
    def bead(g, at, r, m):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=r); o = g._o(bm); o.location = at; return g.add(o, m)
    def line(g, pts, r, m):
        if len(pts) > 5: g.tube(pts, r, m); pts = [pts[0], pts[-1]]
        else: [g.tube([p, q], r, m) for p, q in zip(pts, pts[1:])]
        for p in pts: bead(g, p, r, m)

def plank(g, pts, y, depth, m, bev=.04):
    """A flat piece in the outline of `pts` (x, z), its front at `y`."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((p[0], y, p[1])) for p in pts]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rim = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-5] # the edge you would run a thumb along; the corners are the outline's own
    if bev: bmesh.ops.bevel(bm, geom=rim, offset=bev, clamp_overlap=True, segments=1 if kit.LOW else 4, affect='EDGES')
    o = g._o(bm)
    if kit.LOW: [setattr(f, 'use_smooth', False) for f in o.data.polygons]
    return g.add(o, m)

def turned(g, at, rings, m, rot=(0, 0, 0)):
    """A thing off the lathe: `rings` are (radius, height) from the foot up. One skin and no seams, so it stays smooth with few sides."""
    n = 22 if kit.LOW else 56; bm = bmesh.new(); rows = [[bm.verts.new((math.cos(2 * math.pi * i / n) * q, math.sin(2 * math.pi * i / n) * q, z)) for i in range(n)] for q, z in rings]
    for a, b in zip(rows, rows[1:]): [bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)]
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); o = g._o(bm); o.location = at; o.rotation_euler = [math.radians(v) for v in rot]; return g.add(o, m)

def soft(pts, r, n=4):
    """An outline with its corners rounded."""
    out = []
    for i, p in enumerate(pts):
        a, b = Vector(pts[i - 1]), Vector(pts[(i + 1) % len(pts)]); p = Vector(p); s, e = p + (a - p).normalized() * r, p + (b - p).normalized() * r
        out += [tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t) for t in [k / n for k in range(n + 1)]]
    return out


# Signs nobody can read, on purpose: hooks, bars and dots on a three by four grid, no two of them a letter.
SIGNS = [((0, 3, 2, 3), (0, 1.4, 0, 1.4), (2, 1.4, 2, 1.4), (1, 0, 1, 0)), ((0, 3.1, 1, 2.1), (1, 2.1, 2, 3.1), (0, 1.2, 1, .2), (1, .2, 2, 1.2)), ((0, 1.3, 1, 2.9), (1, 2.9, 2, 1.3), (1, .1, 1, .1)), ((0, 0, 2, 0), (0, 1.5, 2, 3), (0, 3, 0, 3)), ((0, 3, 0, 1.2), (2, 1.8, 2, 0), (1, 1.5, 1, 1.5))]
def rune(g, i, at, s, m, r=.09):
    for x0, z0, x1, z1 in SIGNS[i % len(SIGNS)]: line(g, [(at[0] + (x0 - 1) * .3 * s, at[1], at[2] + (z0 - 1.5) * .28 * s), (at[0] + (x1 - 1) * .3 * s, at[1], at[2] + (z1 - 1.5) * .28 * s)], r * s, m)
def rivets(g, pts, r=.018, m='steelN'): [g.ball(p, (r, r * .6, r), m) for p in pts]
def plate(g, x, z, w, h, y, m, rot=0):
    """A patch, bolted over whatever happened there."""
    g.box((x, y, z), (w, .03, h), m, .01, (0, rot, 0)); a = math.radians(rot); rivets(g, [(x + dx * math.cos(a) + dz * math.sin(a), y - .016, z - dx * math.sin(a) + dz * math.cos(a)) for dx in (-w / 2 + .045, w / 2 - .045) for dz in (-h / 2 + .045, h / 2 - .045)])

# ── The light ──
def night(s, amb=.34, rim=0):
    """Signs for lamps: magenta from one side, cyan from the other, a cold lamp in front so a face is still a face, and dark between."""
    global RIM; RIM = rim
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT': bpy.data.objects.remove(o, do_unlink=True)
    def sun(rot, e, ang, col): l = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.collection.objects.link(l); l.rotation_euler = [math.radians(v) for v in rot]; l.data.energy = e; l.data.angle = math.radians(ang); l.data.color = col
    def panel(at, to, w, h, e, col):
        l = bpy.data.objects.new('panel', bpy.data.lights.new('panel', 'AREA')); s.collection.objects.link(l); l.location = at; l.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); l.data.shape = 'RECTANGLE'; l.data.size = w; l.data.size_y = h; l.data.energy = e; l.data.color = col
    sun((40, 0, -30), 2.1, 12, (.93, .95, 1))
    panel((-5, 2.6, 3.2), (0, 0, .9), 1.4, 5, 820, (1, .08, .42)); panel((5, 2.6, 2.6), (0, 0, .9), 1.4, 5, 880, (.05, .72, 1))
    panel((-5.5, -3.5, 2.2), (0, 0, .9), .7, 4, 110, (1, .2, .55)); panel((4.5, -5, 3), (0, 0, .9), .8, 4, 130, (.35, .85, 1)); panel((3.6, 4.2, .5), (0, 0, .4), 1, 2, 160, (.1, .8, 1)); panel((-3.6, 4.2, .5), (0, 0, .4), 1, 2, 160, (1, .1, .5)); panel((1.5, 4.5, 6), (0, 0, 1), 4, 1, 330, (.8, .85, 1)); panel((2.5, -5, .1), (0, 0, .9), 3, .4, 40, (1, .55, .15))
    # Metal is only as good as what it reflects, so what it sees is a street: a bright slot overhead, a sign on each hand, black ground.
    t = s.world.node_tree; bg = t.nodes['Background']; bg.inputs[0].default_value = (.5, .55, .8, 1); bg.inputs[1].default_value = amb; L = t.links.new; N = t.nodes.new
    c = N('ShaderNodeTexCoord'); x = N('ShaderNodeSeparateXYZ'); L(c.outputs['Generated'], x.inputs[0]); up = N('ShaderNodeValToRGB'); side = N('ShaderNodeValToRGB'); half = N('ShaderNodeMath'); half.operation = 'MULTIPLY_ADD'; half.inputs[1].default_value = .5; half.inputs[2].default_value = .5
    def ramp(r, stops):
        e = r.color_ramp.elements; e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1); e[1].position, e[1].color = stops[-1][0], (*stops[-1][1], 1)
        for q, k in stops[1:-1]: n = e.new(q); n.color = (*k, 1)
    hz = N('ShaderNodeMath'); hz.operation = 'MULTIPLY_ADD'; hz.inputs[1].default_value = .5; hz.inputs[2].default_value = .5; L(x.outputs[2], hz.inputs[0]); L(hz.outputs[0], up.inputs[0]); L(x.outputs[0], half.inputs[0]); L(half.outputs[0], side.inputs[0])
    ramp(up, ((0, (.01, .01, .02)), (.46, (.03, .03, .06)), (.5, (.5, .3, .16)), (.54, (.12, .13, .24)), (.66, (.2, .24, .42)), (.74, (1.5, 1.6, 1.9)), (.84, (1.2, 1.3, 1.6)), (.9, (.1, .12, .2)), (1, (.3, .34, .5)))); ramp(side, ((0, (1.7, .12, .75)), (.2, (.7, .1, .4)), (.38, (.55, .55, .65)), (.62, (.55, .6, .7)), (.8, (.08, .5, .75)), (1, (.1, 1.2, 1.7))))
    mix = N('ShaderNodeVectorMath'); mix.operation = 'MULTIPLY'; L(up.outputs[0], mix.inputs[0]); L(side.outputs[0], mix.inputs[1]); add = N('ShaderNodeVectorMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = (1.7,) * 3; L(mix.outputs[0], add.inputs[0]); dim = N('ShaderNodeVectorMath'); dim.operation = 'SCALE'; dim.inputs[3].default_value = .16; L(side.outputs[0], dim.inputs[0]); L(dim.outputs[0], add.inputs[2])
    g = N('ShaderNodeBackground'); L(add.outputs[0], g.inputs[0]); lp = N('ShaderNodeLightPath'); mx = N('ShaderNodeMixShader'); L(lp.outputs['Is Glossy Ray'], mx.inputs[0]); L(bg.outputs[0], mx.inputs[1]); L(g.outputs[0], mx.inputs[2]); L(mx.outputs[0], t.nodes['World Output'].inputs[0])
