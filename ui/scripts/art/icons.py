"""A theme's live icons (#697), modelled in parts so three.js can move them: `blender -b --factory-startup -P icons.py -- <out.bin> <theme> [rides]`.
Crate's are here; every other theme has its own in sets/<theme>.py, as `ICONS`, with the same names and the same named parts.
A part is a Group with a name, turned about its own origin; everything else is baked into the part above it. The file is one
JSON header and one block of whole numbers: no loader to ship, no format committee, and nobody to minute it.
"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bmesh
import kit; from kit import *
kit.LOW = True
P = lambda at=(0, 0, 0), name='', turn=0, size=1, tilt=(0, 0): Group(at, turn, size, tilt, name)

def risk(g): crate(g, (-.2, .1, 0), .98, 'open', turn=22); s = P((.52, -.42, 0), 'sign', -10); sign(s, (0, 0, 0), 'red', '!', 0, 1.0); s.done(g)
def blocked(g):
    crate(g, (0, .1, 0), 1.05, turn=-16); c = P((0, 0, 0), 'chain', -16); chain(c, (-.6, -.5, .95), (.6, -.5, .1), 7); chain(c, (.6, -.53, .95), (-.6, -.53, .1), 7); c.done(g)
    l = P((-.18, -.64, .75), 'lock', -16); padlock(l, (0, 0, -.3), 1.0); l.done(g)
def review(g):
    clipboard(g, (-.2, .1, .66), 12, (-12, 0), 1.6); c = P((.45, -.4, .36), 'clock', -8); c.rod((0, 0, 0), .34, .12, 'red', (90, 0, 0), .03); c.rod((0, -.05, 0), .28, .05, 'white', (90, 0, 0), .01); [c.ball((s * .21, 0, .33), .09, 'red') for s in (-1, 1)]
    h = P((0, -.09, 0), 'hand'); h.tube([(0, 0, 0), (0, 0, .2)], .026, 'ink'); h.done(c); c.tube([(0, -.09, 0), (.12, -.09, -.04)], .026, 'ink'); c.ball((0, -.09, 0), .04, 'ink'); c.done(g)
def rules(g):
    g.box((-.05, .05, .05), (1.3, 1.1, .1), 'paper', .02, (0, 0, 10)); [g.box((-.3, .38 - i * .19, .11), (.55, .07, .012), 'line', 0, (0, 0, 10)) for i in range(4)]
    m = P((.24, -.12, .105), 'mark', 12); m.rod((0, 0, 0), .26, .014, 'red', bev=0); m.done(g); s = P((.3, -.1, .16), 'stamp', 20, 1.15, (0, 10)); stamp(s, (0, 0, 0)); s.done(g)
def ready(g): crate(g, (-.2, .1, 0), .98, 'open', turn=18); c = P((.52, -.4, 0), 'cone'); cone(c, (0, 0, 0), 1.15); c.done(g)
def clear(g): t = P((0, 0, 0), 'cup'); trophy(t, (0, 0, 0), 1.25); t.done(g)
def summary(g):
    g.rod((0, 0, .5), .62, .16, 'blue', (90, 0, 0), .04); g.rod((0, -.05, .5), .53, .1, 'white', (90, 0, 0), .02)
    for i, m in enumerate(('red', 'orange', 'yellow', 'green', 'green')): a = math.radians(200 - i * 55); g.box((math.cos(a) * .39, -.11, .5 + math.sin(a) * .39), (.2, .03, .13), m, .015, (0, 90 - math.degrees(a), 0))
    n = P((0, -.15, .5), 'needle', 0, 1, (0, 50)); n.tube([(0, 0, -.06), (0, 0, .34)], .042, 'ink'); n.ball((0, 0, 0), .085, 'ink'); n.done(g)
def backlog(g):
    for n, x, z, t in (('a', -.34, 0, 8), ('b', .34, 0, -10), ('c', .02, .6, 14)): p = P((x, 0, z), n, t); crate(p, (0, 0, 0), .64); p.done(g)
def team(g):
    for n, x, y, m, h, s in (('a', -.42, .25, 'orange', 'none', .88), ('b', .42, .25, 'green', 'none', .88), ('c', 0, -.15, 'blue', 'crate', 1.05)):
        p = P((x, y, 0), n, 0, s); p.rod((0, 0, .3), .32, .6, m, r2=.2, bev=.08); p.ball((0, 0, .78), .25, 'skin'); k = Group((0, 0, .8), 0, .56, (-8, 0)); hat(k, 0, h); k.done(p); p.done(g)
def bell(g):
    b = P((0, 0, 1.1), 'bell'); b.rod((0, 0, -.42), .46, .56, 'gold', r2=.27, bev=.03); b.ball((0, 0, -.15), (.275, .275, .2), 'gold', True); b.rod((0, 0, -.72), .54, .09, 'gold', bev=.035); b.tube([(math.cos(a) * .09, 0, .1 + math.sin(a) * .09) for a in [2 * math.pi * i / 10 for i in range(10)]], .035, 'gold', True)
    c = P((0, 0, -.76), 'clap'); c.ball((0, 0, -.05), .13, 'dark'); c.done(b); b.done(g)
def plug(g):
    g.box((.55, .06, .55), (.3, .8, .95), 'white', .08); g.box((.4, .0, .55), (.06, .5, .6), 'steelD', .02); p = P((-.12, 0, .55), 'plug'); p.box((-.2, 0, 0), (.46, .44, .46), 'blue', .1)
    [p.rod((.16, s * .12, 0), .045, .34, 'steel', (0, 90, 0), .01) for s in (-1, 1)]; p.tube([(-.4, 0, 0), (-.62, 0, -.02), (-.7, 0, -.3), (-.6, 0, -.5)], .06, 'dark'); p.done(g)
def projects(g):
    pallet(g, (0, 0, 0), 1.4, 1.0)
    for n, x, z, l in (('a', -.32, .23, 'shut'), ('b', .32, .23, 'done'), ('c', 0, .8, 'shut')): p = P((x, 0, z), n, x * 14); crate(p, (0, 0, 0), .6, l); p.done(g)
def paint(g):
    g.box((-.0, .2, .5), (1.2, .08, 1.0), 'white', .03); s = P((-.18, .14, .95), 'stripe'); s.box((0, 0, -.42), (.62, .03, .84), 'blue', .01); s.done(g)
    r = P((-.18, 0, .3), 'roller'); r.rod((0, 0, 0), .15, .66, 'blueD', (0, 90, 0), .03); r.tube([(.36, 0, 0), (.48, 0, 0), (.48, -.1, -.14), (.2, -.14, -.16), (.12, -.16, -.22)], .03, 'steel'); r.rod((.12, -.17, -.38), .065, .34, 'orange', bev=.03); r.done(g)
def agent(g):
    b = P((0, 0, 0), 'body'); hero((0, 0, 0), 12, .78, 'claude', arms=('hip', (.62, -.1, .16))); [setattr(o, 'parent', b.o) for o in bpy.data.objects if o.name == 'g' or o.name.startswith('g.') if o.parent is None and o is not b.o and o is not g.o]; b.done(g)

ICONS = dict(risk=risk, blocked=blocked, review=review, rules=rules, ready=ready, clear=clear, summary=summary, backlog=backlog, team=team, bell=bell, plug=plug, projects=projects, paint=paint, agent=agent)
C['skin'] = (0xe8b088, .6)
OUT, THEME, *REST = sys.argv[sys.argv.index('--') + 1:]
if THEME != 'crate':
    import importlib; ICONS = importlib.import_module(f'sets.{THEME}').ICONS
if 'rides' in REST: import rides; ICONS = rides.small(THEME) # the six rides instead, made the same way (rides.py)
blob, mats, out = bytearray(), {}, {}

def put(a):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(a.tobytes()); return at

from_blender = {} # what a material is called in the file, and here
def name_of(icon, m):
    """A person can paint two parts of a ride, each ride's its own colour to begin with, so those are kept apart by ride."""
    k = f"{icon}:{m['area']}" if m.get('area') else f'{icon}:{m.name}' if '.' in m.name else m.name; from_blender[k] = m.name; return k

for name, build in ICONS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); kit._m.clear(); g = Group(); build(g); g.done(); g.o.name = 'part:root'; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    is_part = lambda o: o.name.startswith('part:')
    def owner(o):
        while o and not is_part(o): o = o.parent
        return o
    parts = [o for o in bpy.data.objects if is_part(o)]; deep = lambda o: 0 if o is None else 1 + deep(o.parent); parts.sort(key=lambda o: (o is not g.o, deep(o))); rec = []; sh = {id(o): {} for o in parts}
    for o in bpy.data.objects:
        if o.type not in ('MESH', 'CURVE'): continue
        own = owner(o.parent); e = o.evaluated_get(dg); me = e.to_mesh(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        M = own.matrix_world.inverted() @ o.matrix_world; N = M.to_3x3().inverted().transposed(); known = [name_of(name, m) for m in o.data.materials]; into = [sh[id(own)].setdefault(m, ([], [])) for m in known]
        co = [M @ q.co for q in me.vertices]; ln = me.corner_normals
        for t in me.polygons:
            v, n = into[min(t.material_index, len(into) - 1)]
            for li in t.loop_indices: v.append(co[me.loops[li].vertex_index]); n.append((N @ ln[li].vector).normalized())
        e.to_mesh_clear()
    for o in parts:
        meshes = []
        for m, (v, n) in sorted(sh[id(o)].items()):
            q = np.round(np.array([(p.x, p.z, -p.y) for p in v]) * 8000).astype('<i2'); k = np.round(np.array([(p.x, p.z, -p.y) for p in n]) * 127).astype('i1')
            both = np.concatenate([q.view('i1').reshape(-1, 6), k], 1); u, inv = np.unique(both, axis=0, return_inverse=True); q = u[:, :6].copy().view('<i2'); k = np.concatenate([u[:, 6:], np.zeros((len(u), 1), 'i1')], 1)
            tri = inv.reshape(-1, 3); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]; q4 = np.concatenate([q, np.zeros((len(q), 1), '<i2')], 1).astype('<i2')
            meshes.append([m, len(u), put(q4), put(k.astype('i1')), tri.size, put(tri.astype('<u2'))]); b = bpy.data.materials[from_blender[m]].node_tree.nodes['Principled BSDF'].inputs
            mats[m] = [round(x, 4) for x in b['Base Color'].default_value[:3]] + [round(b['Roughness'].default_value, 2), round(b['Metallic'].default_value, 2)]
            glow, a = b['Emission Strength'].default_value, b['Alpha'].default_value
            if glow > .3 or a < 1: mats[m] += [round(x * (glow if glow > .3 else 0), 4) for x in b['Emission Color'].default_value[:3]] + [round(a, 2)]
        L = (owner(o.parent).matrix_world.inverted() @ o.matrix_world) if o.parent else o.matrix_world; R = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); L = R @ L @ R.inverted(); t, r, s = L.decompose()
        rec.append(dict(n=o.name[5:].split('.')[0], up=parts.index(owner(o.parent)) if o.parent else -1, t=[round(x, 4) for x in t], r=[round(x, 5) for x in (r.x, r.y, r.z, r.w)], s=round(s.x, 4), m=meshes))
    out[name] = rec; print(name, sum(m[4] // 3 for p in rec for m in p['m']), 'triangles', [p['n'] for p in rec])
head = json.dumps(dict(mats=mats, icons=out), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
open(OUT, 'wb').write(len(head).to_bytes(4, 'little') + head + blob); print('bytes', len(head) + len(blob))
