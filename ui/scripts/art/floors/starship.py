"""Starship's 3D floor (#697): a round-headed deck droid, its cargo pods and the six stations of a small, tidy ship. It is a toy
first and a starship second: every edge is round, light comes from what is switched on, and the face is a screen, so two eyes
say everything. The droid has completed its display screen assessment. It is the display screen.
"""
import bpy, bmesh, math
from kit import *
import kit

# Colour, roughness, then what is unusual about it: metal, a clear coat, light of its own, how much of it is there.
STUFF = {
    'hull': (0xd0daf0, .45, {}), 'hullD': (0xa9b9dc, .45, {}), 'mid': (0x8095c4, .45, {}), 'midD': (0x566a9c, .5, {}), 'deep': (0x2b3866, .45, {}),
    'face': (0x0c1430, .12, dict(coat=.6)), 'steel2': (0xa9b8d6, .3, dict(metal=.5)), 'amber': (0xffb03a, .4, {}), 'red2': (0xd63a4f, .5, {}), 'redD': (0x9c2440, .55, {}), 'leaf': (0x27b56c, .4, dict(glow=.12)), 'tick': (0xffffff, .5, dict(glow=.3)),
    'eye': (0xfff4d8, .4, dict(glow=1.0)), 'cyan': (0x35d6ff, .4, dict(glow=.75)), 'core': (0x5fe4ff, .4, dict(glow=1.0)), 'gem': (0x19c8f5, .15, dict(glow=.42, coat=.5)), 'lampA': (0xffb347, .4, dict(glow=.9)), 'lampM': (0x4dffa0, .4, dict(glow=.7)), 'star': (0xeaf4ff, .4, dict(glow=1.0)), 'lampRed': (0xff5a5f, .4, dict(glow=.8)),
    'chamber': (0x1457a8, .5, dict(glow=.6)), 'sky': (0x101c50, .5, dict(glow=.6)), 'planet': (0xf08a52, .6, {}), 'planetL': (0xffb98a, .6, {}), 'moon': (0x8f7cf0, .6, {}), 'moonL': (0xb9adff, .6, {}), 'sea': (0x2fb7a6, .6, {}),
    'beam': (0x35d6ff, .5, dict(glow=1, alpha=.3)), 'scan': (0x4dffa0, .5, dict(glow=1, alpha=.5)), 'tank': (0x7fe6ff, .1, dict(glow=1, alpha=.22)), 'shine': (0xffffff, .3, dict(glow=1, alpha=.42)),
}

def M(name):
    """A material by name. kit.mat has no glass, gloss or see-through light, and a ship is made of little else."""
    if name == 'tick' and kit.LOW: name = 'star' # three.js lights a flat white face grey, so there it has its own light
    if f's:{name}' in kit._m: return kit._m[f's:{name}']
    c, r, x = (kit.HATS[name[4:]], .3, {}) if name.startswith('hat-') else STUFF[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; i = m.node_tree.nodes['Principled BSDF'].inputs
    i['Base Color'].default_value = rgb(c); i['Roughness'].default_value = r; i['Metallic'].default_value = x.get('metal', 0); i['Coat Weight'].default_value = x.get('coat', 0); i['Coat Roughness'].default_value = .12
    if 'glow' in x: # a lamp keeps its own colour: the studio's light on top of its own would bleach it
        k = 1 - .8 * min(1, x['glow']) if x['glow'] > .5 else 1; i['Base Color'].default_value = (*[v * k for v in rgb(c)[:3]], 1); i['Emission Color'].default_value = rgb(c); i['Emission Strength'].default_value = x['glow'] * (.86 if x['glow'] > .5 else 1)
    if 'alpha' in x: # light you can see through is added to what is behind it; mixing the two instead leaves grain in the picture's alpha
        t = m.node_tree; a = x['alpha']; e, h, add = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeBsdfTransparent'), t.nodes.new('ShaderNodeAddShader')
        e.inputs[0].default_value = rgb(c); e.inputs[1].default_value = a; h.inputs[0].default_value = (1 - a, 1 - a, 1 - a, 1)
        i['Alpha'].default_value = a # not used here; the icons read it (icons.py)
        t.links.new(e.outputs[0], add.inputs[0]); t.links.new(h.outputs[0], add.inputs[1]); t.links.new(add.outputs[0], t.nodes['Material Output'].inputs[0])
    kit._m[f's:{name}'] = m
    return m

def lathe(g, at, line, m, seg=None, squash=1):
    """A round thing from its outline: `line` is (radius, height) from the bottom up."""
    seg = seg or (22 if kit.LOW else 64)
    bm = bmesh.new(); rings = []
    for r, z in line: rings.append([bm.verts.new((0, 0, z))] if r < 1e-4 else [bm.verts.new((math.sin(a) * r, -math.cos(a) * r * squash, z)) for a in (2 * math.pi * k / seg for k in range(seg))])
    for lo, hi in zip(rings, rings[1:]):
        for k in range(seg):
            j = (k + 1) % seg; f = [lo[k % len(lo)], lo[j % len(lo)], hi[j % len(hi)], hi[k % len(hi)]]
            bm.faces.new([v for n, v in enumerate(f) if v not in f[:n]])
    for ring in (rings[0], rings[-1]):
        if len(ring) > 1: bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = g._o(bm); o.location = at; return g.add(o, m)

def puck(g, at, r, h, m, bev=.03, rot=None):
    """A round slab standing on `at`, its edges as soft as `bev`."""
    e = [(r - bev + math.sin(a) * bev, bev - math.cos(a) * bev) for a in (math.pi / 2 * k / q for q in (2 if kit.LOW else 4,) for k in range(q + 1))]
    line = [(0, 0), *e, *[(q, h - z) for q, z in reversed(e)], (0, h)]
    if not rot: return lathe(g, at, line, m)
    o = lathe(g, at, line, m); o.rotation_euler = [math.radians(v) for v in rot]; return o

def ring(g, at, r, thick, m, rot=(0, 0, 0), sx=1):
    t = Group(at, 0, 1, (rot[0], rot[1])); n = 48 if not kit.LOW else 22 if r > .2 else 10; t.tube([(math.cos(a) * r * sx, math.sin(a) * r, 0) for a in (2 * math.pi * k / n for k in range(n))], thick, m, True); return t.done(g)

# ── The droid ──
HW, HC, HT, HB = .62, .3, .56, .3 # the dome: how wide, where it is widest, how far up and down from there
def dome_r(z):
    d, n = ((z - HC) / HT, 2.25) if z > HC else ((HC - z) / HB, 3.2)
    return HW * max(0, 1 - min(1, d) ** n) ** (1 / n)
def on_dome(s, z, lift):
    """A point on the dome by the way round it and the way up, `lift` off its surface, so the face bends as the head does."""
    a = s / HW; k = (dome_r(z + .005) - dome_r(z - .005)) / .01; q = math.hypot(1, k); r = dome_r(z) + lift / q
    return (math.sin(a) * r, -math.cos(a) * r, z - k * lift / q)
def patch(g, s, z, w, h, m, lift, n=2.6, slant=0):
    """A rounded shape laid on the dome: the screen, its rim, an eye."""
    bm = bmesh.new(); N, K = (48, 8) if not kit.LOW else (20, 3) if w > .2 else (10, 2); rows = [[bm.verts.new(on_dome(s, z, lift))]]
    for k in range(1, K + 1):
        q = min(1, k / (K - 1)); up = lift if k < K - 1 else lift - .008 if k == K - 1 else -.03; row = []
        for a in (2 * math.pi * i / N for i in range(N)):
            c, t = math.cos(a), math.sin(a); x = w * q * math.copysign(abs(c) ** (2 / n), c); y = h * q * math.copysign(abs(t) ** (2 / n), t)
            row.append(bm.verts.new(on_dome(s + x, z + y + x * slant, up)))
        rows.append(row)
    for lo, hi in zip(rows, rows[1:]):
        for i in range(N):
            j = (i + 1) % N; bm.faces.new([lo[0], hi[i], hi[j]] if len(lo) == 1 else [lo[i], hi[i], hi[j], lo[j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return g.add(g._o(bm), m)
def stroke(g, pts, r, m, lift=.035):
    p = [on_dome(s, z, lift) for s, z in pts]; g.tube(p, r, m); [g.ball(q, r, m) for q in (p[0], p[-1])]

def head(b, z, color, mood, blink, look, nod, cock, gaze):
    h = Group((0, 0, z), gaze, 1, (nod, cock)); hat = M(f'hat-{color}')
    n = 4 if kit.LOW else 10; lathe(h, (0, 0, 0), [(dome_r(HC - HB * math.cos(a)), HC - HB * math.cos(a)) for a in (math.pi / 2 * k / n for k in range(n))] + [(dome_r(HC + HT * math.sin(a)), HC + HT * math.sin(a)) for a in (math.pi / 4 * k / n for k in range(2 * n + 1))], hat)
    for s in (-1, 1): h.rod((s * .62, .03, .3), .17, .12, M('hull'), (0, 90, 0), .035); h.rod((s * .69, .03, .3), .085, .05, M('cyan'), (0, 90, 0), .02)
    droop = mood == 'worry'; tip = (.19, .04, .93) if droop else (.02, .05, .95)
    h.tube([(0, .05, .8), (.0, .05, .9), tip], .036, M('mid')); h.ball(tip, .085, M('lampRed' if droop else 'lampA'))
    patch(h, 0, .31, .475, .245, M('hull'), .018); patch(h, 0, .31, .43, .2, M('face'), .034)
    patch(h, -.25, .64, .13, .05, M('shine'), .004, 2, .35)
    eye = M('eye')
    for x in (-.18, .18):
        s = 1 if x > 0 else -1; c = x + look * .05
        if mood == 'happy': stroke(h, [(c + d, .285 + u) for d, u in ((-.095, 0), (-.06, .085), (0, .115), (.06, .085), (.095, 0))], .031, eye, .045)
        elif blink: stroke(h, [(c - .085, .33), (c + .085, .33)], .027, eye, .045)
        elif mood == 'worry': patch(h, c, .31, .078, .075, eye, .05, 2.4); stroke(h, [(c - s * .1, .455), (c + s * .1, .4)], .022, eye, .045)
        elif mood == 'firm': patch(h, c, .315, .08, .082, eye, .05, 3); patch(h, c, .4, .12, .038, M('face'), .056, 4, s * .42)
        else: patch(h, c, .352, .078, .108, eye, .05, 2.8)
    if mood in ('smile', 'happy'): stroke(h, [(-.06, .213), (-.03, .186), (.03, .186), (.06, .213)], .018, eye, .042)
    if mood == 'worry': stroke(h, [(-.05, .183), (0, .208), (.05, .183)], .017, eye, .042)
    return h.done(b)

REST = {'down': (.63, -.1, .36), 'hip': (.6, -.3, .4), 'carry': (.33, -.66, .5), 'hold': (.33, -.66, .56), 'up': (.92, -.12, 1.42), 'wave': (.98, -.12, 1.3)}
def arm(b, s, hand, color):
    """Two links and three joints, the elbow out to the side, so a bent arm never crosses the body."""
    h = [hand[0], hand[1], hand[2]]; a = (s * .4, -.02, .68); d = [h[k] - a[k] for k in range(3)]; far = math.sqrt(sum(v * v for v in d)); link = max(.27, far * .52)
    up = math.sqrt(max(0, link * link - far * far / 4)); out = (s * .8, .15, -.55); dot = sum(out[k] * d[k] for k in range(3)) / max(far * far, 1e-6); w = [out[k] - d[k] * dot for k in range(3)]; q = math.sqrt(sum(v * v for v in w)) or 1
    e = tuple(a[k] + d[k] / 2 + w[k] / q * up for k in range(3)); cuff = tuple(e[k] + (h[k] - e[k]) * .42 for k in range(3))
    b.ball(a, .135, M('hull')); b.tube([a, e], .082, M('mid')); b.ball(e, .092, M('mid')); b.tube([e, h], .082, M('mid')); b.tube([cuff, h], .115, M('hull')); b.ball(cuff, .115, M('hull')); b.ball(tuple(h), .15, M(f'hat-{color}'))

def hero(color='claude', turn=0, step=None, arms=('down', 'down'), hold=None, mood='smile', bob=0, lean=0, blink=False, look=0, nod=0, cock=0, gaze=0):
    """The droid. `step` is a point in a stride from 0 to 1, or None standing; each arm is a pose by name or its hand's own point."""
    g = Group((0, 0, 0), turn); b = Group((0, 0, bob), 0, 1, (lean, 0))
    lathe(b, (0, 0, .28), [(0, 0), (.2, .005), (.31, .05), (.385, .15), (.41, .27), (.39, .4), (.33, .5), (.24, .56), (0, .57)], M('hull'), squash=.88)
    b.rod((0, 0, .85), .25, .1, M('midD'), bev=.02)
    lathe(b, (0, 0, .28), [(0, -.012), (.2, -.006), (.32, .04), (.396, .145), (.412, .19), (.38, .2)], M(f'hat-{color}'), squash=.89) # dipped in its colour, as its hands and feet are
    b.ball((0, -.352, .64), (.14, .025, .05), M('cyan'))
    head(b, .87, color, mood, blink, look, nod, cock, gaze)
    for s, a in zip((-1, 1), arms):
        h = REST[a] if isinstance(a, str) else a; arm(b, s, (h[0] * s, h[1], h[2]) if isinstance(a, str) else h, color)
    if hold: hold(b)
    b.done(g)
    for s in (-1, 1):
        if step is None: f = (s * .22, -.02, 0); lift = 0
        else: t = 2 * math.pi * (step + (.5 if s > 0 else 0)); lift = max(0, math.sin(t)); f = (s * .2, math.cos(t) * .34, lift * .17)
        g.tube([(s * .2, 0, .36 + bob), (s * .21, f[1] * .5 - .06 - lift * .06, .24 + f[2] * .6), (f[0], f[1] + .02, f[2] + .1)], .095, M('mid'))
        t = Group((f[0], f[1], f[2]), 0, 1, (-22 * lift if step is not None else 0, 0)); t.ball((0, -.05, .02), (.16, .22, .16), M(f'hat-{color}'), True); t.ball((0, -.05, .03), (.16, .22, .03), M(f'hat-{color}')); t.done(g)
    return g.done()

# ── What it holds ──
def pad(b, at, tilt=(-26, 0), size=1):
    c = Group(at, 0, size, tilt); c.box((0, 0, 0), (.66, .06, .5), M('deep'), .03); c.box((0, -.035, 0), (.57, .02, .41), M('cyan'), .02)
    for i, w in enumerate((.42, .3)): c.box((-.21 + w / 2, -.05, .08 - i * .15), (w, .012, .065), M('tick'), .004)
    return c.done(b)
def spanner(b, at, tilt, size=1):
    """Open-ended and too big for him, so it is a spanner at 50 pixels and not a stick."""
    c = Group(at, 0, size, tilt); c.tube([(0, 0, -.16), (0, 0, .36)], .068, M('amber')); c.ball((0, 0, -.16), .068, M('amber'))
    jaw = [(math.sin(t) * .15, 0, .5 - math.cos(t) * .15) for t in (math.radians(-142 + 284 * k / 14) for k in range(15))]; c.tube(jaw, .068, M('steel2')); [c.ball(q, .068, M('steel2')) for q in (jaw[0], jaw[-1])]
    return c.done(b)
def burst(b, at, r=.16):
    for k in range(3): b.box(at, (r * 2, .03, .07), M('lampA'), .012, (0, 60 * k + 30, 0))
    b.ball(at, r * .5, M('star'))
def wand(b, at, tilt, turn=38):
    """A scanner, and the fan of light it throws, turned to be seen side on."""
    c = Group(at, turn, 1, tilt); c.box((0, 0, 0), (.19, .34, .2), M('deep'), .05); c.box((0, -.02, .105), (.11, .18, .03), M('lampM'), .012); c.rod((0, -.2, 0), .1, .08, M('hull'), (90, 0, 0), .02)
    bm = bmesh.new(); bm.faces.new([bm.verts.new(q) for q in ((0, -.24, .04), (0, -.24, -.04), (0, -.6, -.27), (0, -.6, .27))]); c.add(c._o(bm), M('scan')); c.tube([(0, -.6, -.27), (0, -.6, .27)], .026, M('lampM')); return c.done(b)

# ── The cargo ──
POD = [(0, 0), (.36, 0), (.43, .03), (.46, .09), (.46, .21), (.43, .25), (.43, .69), (.46, .73), (.46, .83), (.42, .9), (.3, .94), (0, .95)]
def pod(g, at, s=1, look='shut', turn=0, band=None, labels=(0,)):
    """An item: sealed, open round its core, or cleared, with its bands gone green. `labels` are the ways its label faces, in degrees."""
    p = Group(at, turn, s); band = M(band or ('leaf' if look == 'done' else 'midD'))
    if look == 'open':
        lathe(p, (0, 0, 0), [(0, 0), (.4, 0), (.48, .04), (.5, .1), (.5, .3), (.46, .34), (.4, .34), (.36, .22), (0, .2)], M('hull')); ring(p, (0, 0, .17), .49, .045, band); ring(p, (0, 0, .335), .43, .03, M('cyan'))
        lathe(p, (0, 0, .33), [(0, 0), (.27, .14), (.27, .26), (0, .64)], M('gem'), 6).rotation_euler = (0, 0, .3)
        for x in (-1, 1): p.box((x * .45, .1, .66), (.07, .12, .7), M('mid'), .03)
        lathe(p, (0, 0, .98), [(0, .02), (.36, .02), (.42, 0), (.48, .02), (.5, .08), (.47, .17), (.36, .23), (0, .25)], M('hull')); ring(p, (0, 0, 1.04), .49, .045, band); p.rod((0, 0, 1.24), .12, .07, band, bev=.025)
        return p.done(g)
    lathe(p, (0, 0, 0), POD[1:3] + POD[6:7] + POD[9:] if kit.LOW else POD, M('hull')) # what is under a band costs a live icon and shows nobody anything
    for z in (.15, .78): lathe(p, (0, 0, z - .065), [(.44, 0), (.488, .02), (.488, .11), (.44, .13)] if kit.LOW else [(.44, 0), (.485, .012), (.49, .065), (.485, .118), (.44, .13)], band)
    p.rod((0, 0, .955), .17, .06, band, bev=.025)
    if look == 'shut':
        for a in labels: l = Group((0, 0, 0), a); l.box((0, -.42, .46), (.4, .09, .27), M('deep'), .06); l.box((-.07, -.468, .46), (.17, .02, .055), M('lampA'), .01); l.ball((.1, -.468, .46), (.034, .02, .034), M('lampA')); l.done(p)
    else:
        p.rod((0, -.5, .45), .345, .08, M('tick'), (90, 0, 0), .03, seg=72); p.rod((0, -.535, .45), .3, .06, M('leaf'), (90, 0, 0), .02, seg=72)
        q = [(-.145, -.585, .455), (-.04, -.585, .345), (.16, -.585, .565)]; [p.tube([a, c], .05, M('tick')) for a, c in zip(q, q[1:])]; [p.ball(a, .05, M('tick')) for a in q]
    return p.done(g)

def item(g, look): pod(g, (0, 0, 0), 1 if look == 'open' else .95, look)

_carry = lambda b: pod(b, (0, -.82, .3), .56)
FRAMES = [
    *[dict(turn=14, bob=b) for b in (0, -.02)], dict(turn=14, blink=True),
    *[dict(turn=48, gaze=-14, step=i / 8, bob=abs(math.sin(2 * math.pi * i / 8)) * .05, arms=('carry', 'carry'), hold=_carry, lean=3) for i in range(8)],
    *[dict(turn=20, arms=('hold', 'hold'), look=l, bob=b, nod=7, hold=lambda b: pad(b, (0, -.72, .6))) for l, b in ((-1, 0), (1, -.02))],
    dict(turn=26, arms=('hip', (.8, -.36, 1.14)), mood='firm', lean=-3, hold=lambda b: spanner(b, (.8, -.36, 1.14), (0, 16), 1.15)),
    dict(turn=16, arms=('hip', (.34, -.7, .52)), mood='firm', lean=7, bob=-.03, hold=lambda b: (spanner(b, (.34, -.7, .52), (0, 98), 1.05), burst(b, (1.04, -.76, .42), .15))),
    *[dict(turn=26, arms=('hip', (.4, -.54, z)), bob=o, nod=4, hold=lambda b, z=z, a=a: wand(b, (.42, -.66, z + .02), (a, 0))) for z, a, o in ((.74, -6, 0), (.58, 14, -.02))],
    *[dict(turn=6, arms=('hip', a), bob=o, cock=c) for a, o, c in (((.86, -.12, 1.46), 0, 5), ((1.04, -.12, 1.2), .02, 8))],
    *[dict(turn=8, arms=((-.6, -.34, 1.06), (.6, -.34, 1.06)), mood='worry', lean=3, nod=l, cock=c) for l, c in ((5, -5), (8, 5))],
    dict(turn=6, arms=('up', 'up'), mood='happy'), dict(turn=6, arms=('wave', 'wave'), mood='happy', bob=.05, cock=-4),
]

# ── The stations ──
def lamp_row(g, y, z, xs, ms, r=.05):
    for x, m in zip(xs, ms): g.ball((x, y, z), (r, .03, r), M(m))

def queue(g):
    """The transporter: three pads, two of them with a pod waiting its turn."""
    g.box((0, .62, .1), (2.5, 1.1, .2), M('hull'), .09); g.box((0, .075, .1), (2.2, .03, .05), M('cyan'), .012)
    for s in (-1, 1): g.box((s * 1.17, .95, .95), (.2, .34, 1.66), M('hull'), .09); g.box((s * 1.17, .77, .95), (.06, .03, 1.1), M('cyan'), .012)
    g.box((0, .85, 1.8), (2.56, .62, .28), M('hull'), .13); g.box((0, .54, 1.8), (1.5, .03, .1), M('deep'), .03); lamp_row(g, .52, 1.8, (-.55, -.28, 0, .28, .55), ('lampA', 'lampA', 'cyan', 'cyan', 'cyan'), .036)
    g.box((0, 1.1, .96), (2.2, .06, 1.6), M('sky'), .02) # a dark back, or by day the beams are light on light
    for x in (-.74, 0, .74):
        puck(g, (x, .6, .19), .34, .07, M('midD'), .025); puck(g, (x, .6, .25), .27, .03, M('cyan'), .012); g.rod((x, .75, 1.63), .13, .12, M('midD'), bev=.02, r2=.24)
        g.rod((x, .62, .96), .28, 1.36, M('beam'), bev=0, r2=.2)
    pod(g, (-.74, .6, .28), .56, turn=-8); pod(g, (0, .6, .44), .56, turn=6)

def reading(g):
    """The star chart: a round table with a small system turning over it."""
    puck(g, (0, .85, 0), .62, .12, M('midD'), .05); lathe(g, (0, .85, .1), [(.5, 0), (.32, .12), (.27, .28), (.36, .42), (.7, .5)], M('hull')); puck(g, (0, .85, .56), 1.12, .17, M('hull'), .07); puck(g, (0, .85, .71), .98, .04, M('sky'), .015); ring(g, (0, .85, .735), .98, .03, M('cyan'))
    ring(g, (0, .85, .75), .6, .014, M('cyan'))
    c = (0, .85, 1.42); g.ball(c, .25, M('lampA')); T = (24, -10)
    ring(g, c, .56, .022, M('cyan'), T); ring(g, c, .98, .022, M('cyan'), T)
    at = lambda r, a: (math.cos(a) * r, .85 + math.sin(a) * r * .95, 1.42 + math.sin(a) * r * .4 + math.cos(a) * r * .17)
    g.ball(at(.56, -2.5), .12, M('sea')); g.ball(at(.98, -.25), .2, M('moon')); ring(g, at(.98, -.25), .3, .028, M('hull'), (24, -20)); g.ball(at(.98, 2.75), .15, M('planet'))

def building(g):
    """Engineering: the reactor, and the bench where a pod is taken apart under an arm."""
    x = -.62; puck(g, (x, .7, 0), .62, .2, M('midD'), .06); puck(g, (x, .7, .18), .54, .16, M('hull'), .06); puck(g, (x, .7, 1.66), .54, .16, M('hull'), .06); puck(g, (x, .7, 1.8), .6, .2, M('midD'), .07); puck(g, (x, .7, 1.98), .3, .14, M('hull'), .05)
    g.rod((x, .74, 1.0), .37, 1.36, M('chamber'), bev=0); g.rod((x, .5, 1.0), .15, 1.36, M('core'), bev=0); g.rod((x, .7, 1.0), .4, 1.36, M('tank'), bev=0); [ring(g, (x, .7, .55 + i * .3), .4, .035, M('cyan')) for i in range(4)]
    for s in (-1, 1): g.box((x + s * .46, .62, 1.0), (.1, .14, 1.4), M('hull'), .04)
    g.tube([(x + .3, .8, 1.9), (.3, .85, 1.98), (.62, .85, 1.86), (.68, .85, 1.5), (.68, .85, .5)], .075, M('mid')); [g.rod((.68, .85, z), .11, .09, M('amber'), bev=.02) for z in (1.42, .84)]
    g.box((.62, .56, .5), (1.26, .84, .14), M('hull'), .06); g.box((.62, .6, .24), (1.0, .6, .46), M('midD'), .06); g.box((.62, .29, .27), (.72, .03, .07), M('lampA'), .02)
    pod(g, (.45, .5, .57), .5, 'open')
    a = [(1.12, .62, .58), (1.2, .66, 1.12), (.92, .5, 1.42), (.68, .44, 1.22)]; puck(g, (1.12, .62, .56), .15, .1, M('deep'), .03)
    for p, q in zip(a, a[1:]): g.tube([p, q], .062, M('amber'))
    for p in a[1:3]: g.ball(p, .1, M('deep'))
    g.rod((.68, .44, 1.2), .05, .16, M('steel2'), (0, 50, 0)); burst(g, (.62, .4, 1.12), .09)

def checking(g):
    """The scanner ring, with a pod in it."""
    g.box((0, .6, .11), (2.3, 1.0, .22), M('hull'), .1); g.box((0, .11, .11), (1.7, .03, .05), M('lampM'), .012)
    r = Group((0, .66, 1.12), 0, 1, (90, 0)); n = 60
    for q, w, m in ((.9, .15, 'hull'), (.76, .035, 'lampM')): r.tube([(math.cos(a) * q, math.sin(a) * q, 0) for a in (2 * math.pi * k / n for k in range(n))], w, M(m), True)
    r.done(g)
    for a in (35, 90, 145, 215, 325): k = Group((math.cos(math.radians(a)) * .9, .6, 1.12 + math.sin(math.radians(a)) * .9), 0, 1, (0, 90 - a)); k.box((0, 0, 0), (.32, .4, .36), M('midD'), .07); k.ball((0, -.2, 0), (.06, .03, .06), M('lampM')); k.done(g)
    puck(g, (0, .62, .2), .4, .2, M('midD'), .05); puck(g, (0, .62, .39), .32, .03, M('lampM'), .012)
    pod(g, (0, .62, .56), .86) # what sweeps over it moves, so the room draws that (rooms/starship.ts)

def chair(g):
    lathe(g, (0, .84, .22), [(.32, 0), (.2, .06), (.17, .16), (.3, .22)], M('midD'))
    g.box((0, .72, .55), (.94, .84, .24), M('hull'), .11); g.box((0, .62, .68), (.72, .7, .18), M('red2'), .08)
    c = Group((0, 1.02, .62), 0, 1, (-7, 0)); c.box((0, 0, .6), (1.1, .2, 1.22), M('hull'), .099); c.box((0, -.07, .6), (.94, .1, 1.06), M('lampA'), .049); c.box((0, -.1, .6), (.88, .12, 1.0), M('red2'), .059)
    for x in (-.15, .15): c.box((x, -.16, .5), (.26, .08, .66), M('redD'), .039)
    c.box((0, -.17, 1.0), (.6, .1, .18), M('redD'), .049); c.done(g)
    for s in (-1, 1):
        g.box((s * .56, .66, .78), (.24, .74, .24), M('hull'), .1); g.box((s * .56, .6, .9), (.17, .52, .04), M('deep'), .015); g.box((s * .56, .3, .78), (.13, .04, .11), M('deep'), .015); g.ball((s * .56, .272, .78), (.04, .015, .04), M('lampA'))
        g.ball((s * .56, .44, .92), (.055, .055, .035), M('lampA')); g.ball((s * .56, .62, .92), (.05, .05, .03), M('cyan'))

def you(g):
    """The captain's chair before the main screen, both beacons lit. It is empty, and it is yours."""
    Y = 1.2; g.box((0, Y, 1.22), (2.56, .16, 1.24), M('hull'), .16); g.box((0, Y - .09, 1.22), (2.34, .04, 1.02), M('sky'), .12)
    g.ball((.84, Y - .12, 1.3), (.25, .03, .25), M('planet')); g.ball((.78, Y - .135, 1.37), (.14, .02, .11), M('planetL')); g.ball((1.02, Y - .12, .94), (.09, .02, .09), M('moon'))
    for x, z, r in ((-1.0, 1.6, .03), (-.76, 1.38, .02), (-.94, 1.1, .024), (-.6, 1.64, .024), (1.04, 1.66, .024), (.68, .92, .02), (-.68, .9, .02)): g.ball((x, Y - .115, z), (r, .01, r), M('star'))
    for s in (-1, 1): puck(g, (s * .96, Y, 1.82), .17, .07, M('midD'), .02); lathe(g, (s * .96, Y, 1.88), [(.135, 0), (.135, .06), (.1, .14), (0, .17)], M('lampA'))
    puck(g, (0, .84, 0), .84, .14, M('hull'), .05); ring(g, (0, .84, .135), .79, .028, M('lampA')); puck(g, (0, .84, .13), .6, .1, M('hullD'), .04)
    chair(g)

def airlock(g):
    """An eight-sided door in the hull, slid open on the sky."""
    f = Group((0, 1.0, 1.06)); w, h, k = 1.26, 1.04, .42
    def oct(e, y0, y1, m, bev):
        v = [(-w + k, -h), (w - k, -h), (w, -h + k), (w, h - k), (w - k, h), (-w + k, h), (-w, h - k), (-w, -h + k)]; bm = bmesh.new(); sx, sz = (w - e) / w, (h - e) / h
        c = bm.faces.new([bm.verts.new((x * sx, y1, z * sz)) for x, z in v]); q = bmesh.ops.extrude_face_region(bm, geom=[c]); bmesh.ops.translate(bm, vec=(0, y0 - y1, 0), verts=[t for t in q['geom'] if isinstance(t, bmesh.types.BMVert)])
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=4, profile=.5, affect='EDGES'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return f.add(f._o(bm), M(m))
    oct(0, -.2, .14, 'hull', .07); oct(.2, -.22, .1, 'midD', .03); oct(.26, -.235, .08, 'sky', .02)
    for s in (-1, 1): f.box((s * .82, -.24, -.02), (.3, .05, 1.3), M('hullD'), .06); f.box((s * .7, -.27, -.02), (.05, .03, 1.0), M('lampM'), .012)
    for x, z, r in ((-.5, .56, .028), (-.2, .3, .02), (.12, .62, .022), (.5, .2, .026), (-.52, .05, .02), (.12, .34, .018)): f.ball((x, -.25, z), (r, .01, r), M('star'))
    f.ball((.42, -.24, .52), (.17, .02, .17), M('moon')); f.ball((.38, -.252, .56), (.09, .015, .07), M('moonL')); f.box((0, -.23, .94), (.62, .07, .13), M('deep'), .04); lamp_row(f, -.28, .94, (-.18, 0, .18), ('lampM',) * 3, .042); f.done(g)

def finished(g):
    """The airlock, and cleared pods on a sled in front of it."""
    airlock(g)
    g.box((0, .4, .13), (1.76, .74, .14), M('midD'), .06); g.box((0, .02, .13), (1.3, .03, .05), M('lampM'), .012); [g.box((s * .62, .4, .03), (.26, .5, .07), M('cyan'), .03) for s in (-1, 1)]
    for x, y, z, t in ((-.46, .4, .2, -6), (.46, .4, .2, 6), (0, .46, .88, 0)): pod(g, (x, y, z), .7, 'done', t)

def station(g, place): globals()[place](g)
