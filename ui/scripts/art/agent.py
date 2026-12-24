"""The agent robot's head (#697), the mark on every control that starts an AI agent (src/components/agent-mark.tsx). It is one
model in one pose, so it is learned once, and each theme gives it its own materials and light: a row in LOOKS.
It is a machine and not a character: a rounded helmet, a visor that wraps round it, two lit eyes and a lamp on top. It has no
name, no mouth and no moods. When its control is reached its lamp lights and its eyes go to the label, and that is all it does.
It is drawn for 18 to 20 pixels, on an ordinary screen first, because nothing shows it larger: the head fills the picture, the
eyes are most of the visor, and its form is one lit edge along the top and one shade along the bottom. Its outline is a single
pixel in the shell's own dark, so on a dark button it is the lit shell that stands out and not a line drawn round it.
Its personality was left blank on the form. The form was accepted.

`blender -b --factory-startup -P agent.py -- <folder> [theme,theme] [cell]` writes one strip of LOOKING for each theme, a cell
each. The head's lift is the stylesheet's (agent-mark.css), so it moves smoothly and costs no picture.
"""
import bmesh, math, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from stage import *

# agent-mark.css steps through these by their place in the strip: how far the eyes have gone toward the label, from 0 to 1.
# The lamp is lit in every one but the first.
LOOKING = (0, .5, 1)
# What a theme changes: the head's shell, with the light along its top (top) and the shade along its bottom (shade); the outline
# (edge), the shell's own dark, midway in tone so it shows on white and on near black alike; the rim round the visor (bezel); the
# dark seats the side pads and the lamp sit in (ring); the pads (trim); the lamp when it is off, which is the pads' colour unless
# a row says otherwise (ball); the light the eyes and the lit lamp are drawn in (eyes); and the key light. `metal` is how much of
# a metal the shell is. The visor stays near black and the eyes bright in every row: they are what is left of it at 18 pixels.
# No two shells or pairs of eyes match, because a theme is told by those two at a glance.
LOOKS = {
    'crate': dict(shell=0xdedbd3, top=0xffffff, shade=0xa7a294, edge=0x6a675e, bezel=0x7d7f86, ring=0x35373e, screen=0x101116, trim=0xf2b01e, ball=0xb9801a, eyes=0xffcb2e, key=0xfff5e6),
    'harvest': dict(shell=0xf0cb62, top=0xfff6cc, shade=0xc6963a, edge=0x74521c, bezel=0x7a5a34, ring=0x4a3018, screen=0x1c130c, trim=0x6cbf3f, ball=0xe0402c, eyes=0xfff2a8, key=0xffe6b8),
    'realm': dict(shell=0x87501f, top=0xdba262, shade=0x4e2a12, edge=0x3d2412, bezel=0x54463a, ring=0x2c2420, screen=0x120c09, trim=0xd9a550, eyes=0xfff4dc, key=0xffd9a0, metal=.3),
    'sprawl': dict(shell=0x7f88a3, top=0xe3ebff, shade=0x434963, edge=0x2b2d45, bezel=0x4b4f69, ring=0x1d1b2e, screen=0x0c0a1c, trim=0x22d9ea, eyes=0xff5cad, key=0xe6ecff, metal=.45),
    'starship': dict(shell=0xd3e0ef, top=0xffffff, shade=0x86a3c6, edge=0x47648a, bezel=0x6b819e, ring=0x24344f, screen=0x07101f, trim=0x2f9fe0, ball=0x2a6aa6, eyes=0x3fe0ff, key=0xf2f8ff),
}

def dress(look, lit):
    """The materials of one theme's robot, by name, and its key light."""
    for name in ('shell', 'bezel', 'ring', 'screen', 'trim', 'ball', 'eyes'):
        m = kit._m[name] = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; i = t.nodes['Principled BSDF'].inputs; c = rgb(look['eyes'] if name == 'ball' and lit else look.get(name, look['trim']))
        # A lit eye keeps its own colour and the screen its own dark: the studio's light on top would bleach them.
        own = 1 if name in ('screen', 'eyes') or (name == 'ball' and lit) else 0 if name == 'ring' else .14 if name == 'shell' else .3
        i['Base Color'].default_value = (0, 0, 0, 1) if own == 1 else c; i['Roughness'].default_value = .42; i['Specular IOR Level'].default_value = 0 if own == 1 else .3
        i['Emission Color'].default_value = c; i['Emission Strength'].default_value = own
        if name == 'shell': # its light and shade are painted on by which way it faces and how high up it is: the studio's own are too soft to survive the size
            i['Metallic'].default_value = look.get('metal', 0); n = t.nodes.new; x, up, z, add, r = n('ShaderNodeTexCoord'), n('ShaderNodeSeparateXYZ'), n('ShaderNodeSeparateXYZ'), n('ShaderNodeMath'), n('ShaderNodeValToRGB')
            add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = .5; mid = n('ShaderNodeMath'); mid.operation = 'MULTIPLY_ADD'; mid.inputs[1].default_value = .4; mid.inputs[2].default_value = .5
            for a, b in ((x.outputs['Normal'], up.inputs[0]), (x.outputs['Object'], z.inputs[0]), (z.outputs[2], mid.inputs[0]), (up.outputs[2], add.inputs[0]), (mid.outputs[0], add.inputs[2]), (add.outputs[0], r.inputs[0]), (r.outputs[0], i['Base Color']), (r.outputs[0], i['Emission Color'])): t.links.new(a, b)
            a, b = r.color_ramp.elements; a.position, a.color, b.position, b.color = .3, rgb(look['shade']), .8, rgb(look['top'])
            for at in (.5, .7): r.color_ramp.elements.new(at).color = c
    bpy.data.objects['sun'].data.color = rgb(look['key'])[:3]

def M(name): return kit._m[name]

A, B, C, N = .82, .62, .7, 3.1 # the helmet: half its width, depth and height, and how square it is (2 is an egg, 10 a box)

def sq(v, p): return math.copysign(abs(v) ** p, v)

def blob(g, at, s, n, m):
    """A rounded solid between an egg and a box: the helmet and its pads."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=64, radius=1)
    for v in bm.verts:
        k = sum(abs(q) ** n for q in v.co) ** (-1 / n); v.co = [q * k * d for q, d in zip(v.co, s)]
    o = g._o(bm); o.location = at; return g.add(o, M(m))

def wrap(g, x, z, w, h, r, lift, m):
    """A rounded rectangle laid on the front of the helmet and bent round it: the visor, its rim and the eyes."""
    bm = bmesh.new(); edge = [(sx * (w / 2 - r) + math.cos(a) * r, sz * (h / 2 - r) + math.sin(a) * r) for k, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for a in (math.pi / 2 * (k + i / 10) for i in range(11))]
    edge = [(p[0] + (q[0] - p[0]) * i / 6, p[1] + (q[1] - p[1]) * i / 6) for p, q in zip(edge, edge[1:] + edge[:1]) for i in range(6)]
    front = lambda u, v, up: (u, -B * max(0, 1 - abs(u / A) ** N - abs(v / C) ** N) ** (1 / N) - up, v)
    rings = [[bm.verts.new(front(x + u * k / 24, z + v * k / 24, lift)) for u, v in edge] for k in range(1, 25)] + [[bm.verts.new(front(x + u, z + v, -.05)) for u, v in edge]]
    mid = bm.verts.new(front(x, z, lift)); n = len(edge)
    for i in range(n): bm.faces.new((mid, rings[0][i], rings[0][(i + 1) % n])); [bm.faces.new((p[i], q[i], q[(i + 1) % n], p[(i + 1) % n])) for p, q in zip(rings, rings[1:])]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return g.add(g._o(bm), M(m))

def head(look):
    g = Group((0, 0, 0), 17, 1)
    blob(g, (0, 0, 0), (A, B, C), N, 'shell')
    wrap(g, 0, -.04, 1.4, .96, .4, .012, 'bezel'); wrap(g, 0, -.04, 1.3, .86, .36, .024, 'screen')
    for x in (-1, 1): blob(g, (x * .8, .06, -.04), (.09, .29, .34), 3, 'ring'); blob(g, (x * .87, .06, -.04), (.1, .22, .27), 3, 'trim')
    g.rod((0, .02, .69), .29, .09, M('ring'), bev=.03, seg=64); g.ball((0, .02, .72), (.22, .22, .2), M('ball'), half=True)
    for x in (-.27, .27): wrap(g, x + look * .12, -.04, .3, .5, .15, .036, 'eyes')
    return g.done()

def srgb(h): return [((h >> k) & 255) / 255 for k in (16, 8, 0)]

def grow(a, r):
    """The shape `a` with everything within `r` pixels of it: how the outline is drawn."""
    out = a.copy(); n = int(math.ceil(r)); H, W = a.shape
    for dy in range(-n, n + 1):
        for dx in range(-n, n + 1):
            if (k := math.hypot(dx, dy)) > r + .5 or (dx == 0 and dy == 0): continue
            y0, y1, x0, x1 = max(0, dy), min(H, H + dy), max(0, dx), min(W, W + dx)
            np.maximum(out[y0:y1, x0:x1], a[y0 - dy:y1 - dy, x0 - dx:x1 - dx], out=out[y0:y1, x0:x1])
    return out

def picture(path, cell, edge, n=6):
    """One cell, from a render `n` times its size: the head, and its outline under it, in button pixels."""
    im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color'; S = cell * n; px = np.array(im.pixels[:], 'f').reshape(S, S, 4); px[..., :3] = np.clip(px[..., :3], 0, 1)
    a = px[..., 3:]; e = grow(px[..., 3], EDGE_W * S / 20)[..., None]; c = np.array(srgb(edge), 'f') * (1 - a) + px[..., :3] * a
    p = np.dstack([c * e, e]).reshape(cell, n, cell, n, 4).mean((1, 3)); q = p[..., 3:]; return np.dstack([np.divide(p[..., :3], q, out=np.ones_like(p[..., :3]), where=q > 0), q])
EDGE_W = .8
VIEW, WIDE = (0, 0, .11), 2.1 # the camera: the head, pad to pad and chin to lamp, with room for the outline and no more

args = sys.argv[sys.argv.index('--') + 1:]; cell = int(args[2]) if len(args) > 2 else 80; tmp = tempfile.mkdtemp()
for theme in (args[1].split(',') if len(args) > 1 else LOOKS):
    cells = []
    for look in LOOKING:
        at = os.path.join(tmp, f'{theme}-{look}.png'); stage(cell * 6, cell * 6, VIEW, WIDE, 9, 0, 48); dress(LOOKS[theme], look > 0); head(look); shot(at); cells.append(picture(at, cell, LOOKS[theme]['edge']))
    im = bpy.data.images.new(theme, cell * len(LOOKING), cell, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.pixels = np.hstack(cells).astype('f').ravel(); im.filepath_raw = os.path.join(args[0], f'agent-{theme}.png'); im.file_format = 'PNG'; im.save()
