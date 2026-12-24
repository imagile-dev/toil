"""Harvest's 3D floor (#697): a toy farmyard and the scarecrow who works it, modelled in code like Crate's (kit.py), so the
art is reviewed as text. The ideas are its pixel art's (src/pixel/art/harvest.ts): seed, leaf and basket for an item, and a
cart, an almanac, a field, a stall, a porch and a barn for the places. Shapes are big and few: a worker is 45 pixels tall.
The scarecrow has filed a daily field report since spring; the form has a box for crows, and it says to see attached.
"""
from kit import *
import kit
from kit import _m

C = kit.C
C.update({
    'burlap': (0xf0cb90, .85), 'burlapD': (0xb98a4c, .85), 'burlapDD': (0x7d5527, .85), 'straw': (0xf7cf4d, .7), 'strawD': (0xd99f26, .75), 'thatch': (0xeab94a, .85),
    'denim': (0x3f7fc4, .7), 'denimD': (0x2c5f9c, .7), 'boot': (0xa65b2e, .6), 'sole': (0x7a4022, .7), 'thread': (0x4a2a16, .7), 'button': (0x2b1a12, .25), 'cheek': (0xf0906a, .8), 'patch': (0xe5533c, .75), 'cream': (0xfff3d6, .7), 'creamD': (0xe6d1a0, .75),
    'soil': (0x7a4a29, .95), 'soilD': (0x5a341b, .95), 'leaf': (0x4fae3e, .5), 'leafL': (0x86d053, .5), 'leafD': (0x2f7f33, .55), 'stem': (0x5fa53b, .6),
    'tomato': (0xec4430, .3), 'carrot': (0xf58a2c, .5), 'corn': (0xffd23f, .45), 'pumpkin': (0xf28a26, .5), 'plum': (0x8c4fb5, .4), 'clay': (0xd8734a, .75), 'clayD': (0xb2532f, .8), 'disc': (0x6b3a1c, .85), 'petal': (0xffc928, .5),
    'oak': (0xc98645, .7), 'oakL': (0xe2a761, .7), 'oakD': (0x8f5527, .75), 'oakDD': (0x633a1b, .8), 'barn': (0xcf3f2e, .65), 'barnD': (0xa22c20, .7), 'slate': (0x6b4038, .7), 'slateD': (0x55312b, .75), 'trim': (0xf8ecd2, .65), 'hollow': (0x3a1c14, .9),
    'roof': (0x3d8fd6, .6), 'roofM': (0x3584c9, .6), 'roofD': (0x2b6eae, .65), 'siding': (0xfbe8bd, .7), 'sidingD': (0xe0c78f, .75), 'stone': (0xaeb4bd, .85), 'iron': (0x3e4652, .5), 'wicker': (0xd99a4e, .7), 'wickerD': (0xa9692c, .75), 'brass': (0xffbf2b, .22),
    'hd-claude': (0xa8431a, .6), 'hd-codex': (0x0f7359, .6), 'hd-copilot': (0x5f3fc0, .6), 'hd-none': (0xbd8a14, .6), 'hd-farm': (0xb98528, .6), 'shirt': (0x86c4ec, .7),
})
kit.HATS['farm'] = 0xf0c45a # his own hat is plain straw, for the pictures where he is nobody's agent
kit.GLOW.update({'face': (0xf9dcae, .2), 'flame': (0xffc84a, 1.5), 'pane-lit': (0xffd76a, .95)})

def brass():
    """The bell is the one thing here that shines: it is what calls the person."""
    if 'bell' in _m: return _m['bell']
    m = bpy.data.materials.new('bell'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(0xffb81f); b.inputs['Metallic'].default_value = .5; b.inputs['Roughness'].default_value = .24
    b.inputs['Emission Color'].default_value = rgb(0xffa010); b.inputs['Emission Strength'].default_value = .22
    _m['bell'] = m
    return m

# ── Shapes the kit has no need of: turned, bent and cut from a board ──
def lathe(g, pts, m, at=(0, 0, 0), wave=lambda a, t: 1, lift=lambda a, t: 0, seg=48, thick=0):
    """A profile of (radius, height) turned round, its radius and height pushed about by angle: a sack, a hat, a pot, a bell."""
    if kit.LOW: seg = min(seg, 24)
    bm = bmesh.new(); rows = []
    for i, (r, z) in enumerate(pts):
        t = i / (len(pts) - 1)
        rows.append([bm.verts.new((math.cos(a) * r * wave(a, t), math.sin(a) * r * wave(a, t), z + lift(a, t))) for a in (2 * math.pi * k / seg for k in range(seg))])
    for p, q in zip(rows, rows[1:]):
        for k in range(seg): bm.faces.new((p[k], p[(k + 1) % seg], q[(k + 1) % seg], q[k]))
    if not thick: bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('l', me); bpy.context.scene.collection.objects.link(o)
    for f in me.polygons: f.use_smooth = True
    if thick: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = 0
    if not kit.LOW: v = o.modifiers.new('v', 'SUBSURF'); v.levels = v.render_levels = 1
    o.location = at; return g.add(o, m)

def board(g, pts, y, d, m, bev=.02):
    """A flat shape in x and z, `d` thick from `y` back."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, z)) for x, z in pts]); e = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, d, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, profile=.5, affect='EDGES')
    return g.add(g._o(bm), m)

def aim(o, d): o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler(); return o
def spike(g, a, d, n, r, m):
    """A stalk of straw from `a`, `n` long along `d`, to a point."""
    d = Vector(d).normalized(); return aim(g.rod(tuple(Vector(a) + d * n / 2), r, n, m, bev=0, r2=r * .3, seg=5 if kit.LOW else 8), d)

def leaf(g, at, turn, up, n, w, m, bend=.9):
    """A leaf from its stalk's end: `turn` round, `up` from level, bending down along its length, and creased down the middle."""
    bm = bmesh.new(); rows = []; x = z = 0; U, V = (4, (-1, 0, 1)) if kit.LOW else (10, (-1, -.5, 0, .5, 1))
    for i in range(U + 1):
        t = i / U; a = math.radians(up) - bend * t; half = w * math.sin(math.pi * min(1, .06 + t * .94)) ** .75 * (1 - .25 * t)
        rows.append([bm.verts.new((x - math.sin(a) * abs(v) * half * .35 * -1, v * half, z + math.cos(a) * abs(v) * half * .35)) for v in V]); x += math.cos(a) * n / U; z += math.sin(a) * n / U
    for p, q in zip(rows, rows[1:]):
        for k in range(len(V) - 1): bm.faces.new((p[k], q[k], q[k + 1], p[k + 1]))
    me = bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o)
    for f in me.polygons: f.use_smooth = True
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .035; s.offset = 0
    if not kit.LOW: v = o.modifiers.new('v', 'SUBSURF'); v.levels = v.render_levels = 1
    o.location = at; o.rotation_euler = (0, 0, math.radians(turn)); return g.add(o, m)

# ── The crop ──
def sprout(g, at, size=1, leaves=6):
    """A young plant: broad leaves in a rosette, and two standing up in the middle."""
    c = Group(at, 0, size)
    c.tube([(0, 0, -.05), (.01, 0, .14), (0, 0, .3)], .05, 'stem')
    for i in range(leaves): leaf(c, (0, 0, .1), 360 / leaves * i - 60, 50, .56, .23, 'leaf' if i % 2 else 'leafL', 1.25)
    for s in (-1, 1): leaf(c, (0, -.02, .24), 90 - s * 72, 66, .44, .19, 'leafL' if s > 0 else 'leaf', .75)
    return c.done(g)

def tomato(g, at, r=.16, m='tomato'):
    g.ball(at, (r, r, r * .88), m); [spike(g, (at[0], at[1], at[2] + r * .8), (math.cos(a), math.sin(a), .25), r * .62, r * .16, 'leafD') for a in [2 * math.pi * k / 5 + .3 for k in range(5)]]; spike(g, (at[0], at[1], at[2] + r * .78), (.2, 0, 1), r * .5, r * .13, 'leafD')

def carrot(g, at, d, n=.5, r=.11):
    """`d` is the way its point goes; the leaves go the other way."""
    d = Vector(d).normalized(); p = Vector(at); aim(g.rod(tuple(p + d * n / 2), r, n, 'carrot', bev=.03, r2=.02, seg=24), d); g.ball(tuple(p + d * .01), r * .98, 'carrot')
    for x, y in ((0, 0), (.4, .1), (-.4, .1), (.1, .45), (-.1, -.4)): spike(g, tuple(p - d * .04), tuple(-d + Vector((x, y, x * .3))), n * .55, .035, 'leafL' if x > 0 else 'leaf')

def pumpkin(g, at, r=.3):
    c = Group(at, 0, r)
    for i in range(9): a = 2 * math.pi * i / 9; o = c.ball((math.cos(a) * .52, math.sin(a) * .52, .72), (.56, .36, .74), 'pumpkin'); o.rotation_euler = (0, 0, a)
    c.tube([(0, 0, 1.3), (.02, 0, 1.55), (.14, 0, 1.72)], .1, 'leafD'); return c.done(g)

def sunflower(g, at, tall, r=.3, turn=0):
    x, y, _ = at; g.tube([(x, y, 0), (x + .03, y, tall * .5), (x, y, tall)], .045, 'stem')
    for s, z in ((-1, .45), (1, .62)): leaf(g, (x, y, tall * z), 90 - s * 78 - 12 * s, 35, .42, .14, 'leafD' if s < 0 else 'leaf', 1.1)
    return sunflower_head(g, (x, y - .06, tall), r, turn)

def sunflower_head(g, at, r, turn=0):
    h = Group(at, turn, r, (-12, 0))
    for i in range(12): a = 2 * math.pi * i / 12; o = h.ball((math.cos(a) * .72, .02 + .05 * (i % 2), math.sin(a) * .72), (.36, .07, .19), 'petal' if i % 2 else 'corn'); o.rotation_euler = (0, -a, 0)
    h.ball((0, -.05, 0), (.5, .2, .5), 'disc'); h.ball((0, -.14, 0), (.3, .16, .3), 'oakDD'); return h.done(g)

# ── What an item is ──
def sack(g, at, size=1, turn=0, tie='patch', label=True):
    """A plump sack of seed, tied at the neck."""
    c = Group(at, turn, size)
    body = [(.05, 0), (.34, .0), (.46, .07), (.5, .24), (.49, .42), (.42, .58), (.27, .71), (.14, .77), (.13, .8)]
    lump = lambda a, t: 1 + (.035 * math.cos(3 * a + .6) + .025 * math.cos(5 * a)) * (1 - t) + .05 * math.cos(9 * a) * max(0, t - .55)
    lathe(c, body, 'burlap', wave=lump)
    lathe(c, [(.12, .77), (.17, .85), (.25, .95), (.3, 1.0)], 'burlap', wave=lambda a, t: 1 + .13 * t * math.cos(7 * a), lift=lambda a, t: .05 * t * math.cos(7 * a + 1), thick=.04); c.ball((0, 0, .87), (.17, .17, .05), 'burlapD')
    for z in (.77, .81): c.tube([(math.cos(a) * .155, math.sin(a) * .155, z) for a in [2 * math.pi * k / 12 for k in range(12)]], .034, tie, True)
    for s in (-1, 1): c.tube([(0, -.17, .79), (s * .12, -.25, .74), (s * .15, -.33, .6)], .03, tie)
    c.ball((0, -.18, .79), .055, tie)
    if label:
        p = Group((0, -.48, .32), 0, 1, (-3, 0)); p.rod((0, 0, 0), .21, .05, 'cream', (90, 0, 0), .02); p.tube([(0, -.04, -.12), (0, -.04, .02)], .026, 'leafD')
        for sx in (-1, 1): o = p.ball((sx * .075, -.04, .045), (.09, .025, .05), 'leaf'); o.rotation_euler = (0, -sx * .55, 0)
        p.done(c)
    return c.done(g)

def pot(g, at, size=1, leaves=6):
    c = Group(at, 0, size); lathe(c, [(.05, 0), (.27, 0), (.3, .04), (.38, .38), (.39, .42)], 'clay'); lathe(c, [(.3, .4), (.45, .4), (.47, .43), (.47, .52), (.45, .55), (.37, .55), (.36, .47), (.3, .46)], 'clay')
    c.tube([(math.cos(a) * .335, math.sin(a) * .335, .19) for a in [2 * math.pi * k / 20 for k in range(20)]], .018, 'cream', True); c.ball((0, 0, .47), (.37, .37, .09), 'soil'); sprout(c, (0, 0, .5), 1.22, leaves); return c.done(g)

def weave(c, n=14):
    """The basket itself, empty: `n` strands to a round, each over one stave and under the next."""
    lathe(c, [(.05, .02), (.36, .02), (.44, .46), (.05, .46)], 'wickerD')
    for row in range(4):
        r = .385 + row * .022; z = .075 + row * .115
        for k in range(n):
            a = 2 * math.pi * (k + .5 * (row % 2)) / n; o = c.ball((math.cos(a) * r, math.sin(a) * r, z), (.07, r * 3.5 / n, .06), 'wicker'); o.rotation_euler = (0, 0, a)
    for z, r, w in ((.52, .47, .05), (.03, .37, .04)): c.tube([(math.cos(a) * r, math.sin(a) * r, z) for a in [2 * math.pi * k / 20 for k in range(20)]], w, 'wickerD' if z < .1 else 'wicker', True)

def basket(g, at, size=1, turn=0, ticked=True, fine=True):
    """A wicker basket brought in heaped, with a tick on it where it was checked."""
    c = Group(at, turn, size); weave(c, 14 if fine else 10)
    carrot(c, (.27, .02, .72), (.25, .1, -1), .4, .1); carrot(c, (.36, .16, .66), (.35, .2, -1), .4, .09)
    tomato(c, (-.24, -.16, .62), .19); tomato(c, (.05, -.2, .66), .19); tomato(c, (-.1, .06, .8), .18); tomato(c, (.26, -.18, .58), .15, 'plum')
    o = c.ball((-.34, .12, .76), (.1, .1, .27), 'corn'); o.rotation_euler = (0, -.45, 0)
    for s in (-1, 1): leaf(c, (-.29, .1, .62), 180 + s * 70, 74, .34, .09, 'leafL', .5)
    if ticked: c.rod((0, -.475, .33), .33, .08, 'white', (90, 0, 0), .025, seg=72); c.rod((0, -.51, .33), .29, .08, 'green', (90, 0, 0), .02, seg=72); tick(c, -.565, (-.145, .335), (-.04, .225), (.155, .45), .05)
    return c.done(g)

def item(g, look):
    if look == 'shut': sack(g, (0, 0, .0), .93, 6)
    if look == 'open': pot(g, (0, 0, 0), 1.06)
    if look == 'done': basket(g, (0, .02, .03), .96)

# ── The scarecrow ──
def cuff(g, at, d, r, n, long, thick):
    """Straw poking out of a sleeve or a trouser leg, round its end."""
    d = Vector(d).normalized(); q = d.to_track_quat('Z', 'Y')
    for k in range(n): a = 2 * math.pi * k / n; o = q @ Vector((math.cos(a), math.sin(a), 0)); spike(g, tuple(Vector(at) + o * r * .75), tuple(d + o * .62), long * (1 if k % 2 else .78), thick, 'straw' if k % 3 else 'strawD')

def straw_hat(g, at, color, tilt=(0, 0)):
    """The hat, in the agent's colour: brim, crown and band are what tells one worker from another across the yard."""
    m, d = f'hat-{color}', f'hd-{color}'; h = Group(at, 0, 1, tilt)
    flop = lambda a, t: t * t * (.06 * math.cos(2 * a) + .03 * math.sin(3 * a))
    lathe(h, [(.3, .02), (.45, .0), (.62, -.015), (.75, -.01)], m, lift=flop, wave=lambda a, t: 1 + .012 * t * math.cos(16 * a), thick=.05)
    for a in (-.35, .5, 2.5, 3.4, 4.3): spike(h, (math.cos(a) * .72, math.sin(a) * .72, -.01 + flop(a, 1)), (math.cos(a + .5), math.sin(a + .5), .1), .16, .05, m)
    pinch = lambda a, t: 1 + (.05 * math.cos(2 * a) - .05 * math.sin(a)) * t
    lathe(h, [(.39, .0), (.385, .1), (.35, .24), (.3, .36), (.22, .44), (.06, .455)], m, wave=pinch)
    for r, z in ((.335, .29),): h.tube([(math.cos(a) * r * pinch(a, z / .45), math.sin(a) * r * pinch(a, z / .45), z) for a in [2 * math.pi * k / 24 for k in range(24)]], .018, d, True)
    lathe(h, [(.4, .02), (.408, .04), (.398, .13), (.385, .145)], 'denim' if color == 'farm' else 'cream')
    f = Group((.24, -.36, .1), 32, .14, (-8, 0)); f.ball((0, 0, 0), (.95, .22, .95), 'petal'); f.ball((0, -.18, 0), (.5, .2, .5), 'disc'); f.done(h) # a sunflower, since it was in the field anyway
    return h.done(g)

RX, RY, RZ = .46, .42, .4
def on(x, z, out=0): return (x, -RY * math.sqrt(max(0, 1 - (x / RX) ** 2 - (z / RZ) ** 2)) - out, z)

def face(h, mood, blink, look):
    for x in (-.175, .175):
        if mood == 'happy': h.tube([on(x + d, .0 + z, .012) for d, z in ((-.1, -.03), (-.06, .045), (0, .075), (.06, .045), (.1, -.03))], .03, 'button')
        elif blink: h.tube([on(x + d, z, .012) for d, z in ((-.1, .02), (0, -.02), (.1, .02))], .03, 'button')
        else:
            e = Group(on(x + look * .035, .01, .0), x * 78, 1, (-2, 0)); e.rod((0, 0, 0), .098, .06, 'button', (90, 0, 0), .025)
            e.ball((.03, -.035, .036), (.036, .014, .036), 'white'); e.done(h)
        if mood in ('worry', 'firm'): k = (1 if mood == 'worry' else -1) * (1 if x < 0 else -1); h.tube([on(x - .09, .165 - .035 * k, .015), on(x + .09, .165 + .035 * k, .015)], .026, 'thread')
        o = h.ball(on(x * 1.72, -.13, -.012), (.07, .03, .055), 'cheek'); o.rotation_euler = (0, 0, x * 2.6)
    n = h.ball(on(0, -.075, .0), (.055, .06, .048), 'patch')
    if mood == 'happy':
        h.ball(on(0, -.215, -.02), (.125, .05, .1), 'thread'); h.ball(on(0, -.255, .012), (.085, .035, .05), 'patch')
    elif mood == 'worry': h.tube([on(x, z, .014) for x, z in ((-.12, -.235), (-.05, -.18), (.05, -.18), (.12, -.235))], .024, 'thread')
    elif mood == 'firm': h.tube([on(-.09, -.2, .014), on(.09, -.2, .014)], .024, 'thread')
    else: h.tube([on(x, z, .014) for x, z in ((-.13, -.15), (-.08, -.235), (.08, -.235), (.13, -.15))], .021, 'thread')
    if mood == 'smile': # a stitch at each end of it
        for x in (-.13, .13): h.tube([on(x * .8, -.135, .016), on(x * 1.2, -.165, .016)], .015, 'thread')

ARMS = {'down': (.6, -.1, .06), 'hip': (.46, -.24, .1), 'carry': (.3, -.72, .2), 'read': (.32, -.62, .24), 'wave': (1.0, -.2, .96), 'high': (.9, -.2, 1.16)}

def hero(at=(0, 0, 0), turn=0, size=1, color='claude', step=None, arms=('down', 'down'), hold=None, mood='smile', bob=0, lean=0, blink=False, look=0, nod=0, askew=0, hop=0, apart=0):
    """The scarecrow. `step` is a point in a stride from 0 to 1; an arm is a pose by name or a hand's own point; `hop` lifts him off the ground."""
    g = Group((at[0], at[1], at[2] + hop), turn, size * .96); z = .4 + bob; shirt = 'shirt' if color == 'farm' else f'hat-{color}'
    b = Group((0, 0, z), 0, 1, (lean, 0))
    lathe(b, [(.05, -.06), (.27, -.05), (.36, .04), (.37, .16), (.33, .3), (.05, .32)], 'denim').scale = (1, .84, 1)
    lathe(b, [(.31, .2), (.325, .3), (.29, .46), (.2, .55), (.05, .57)], shirt).scale = (1, .84, 1)
    b.box((0, -.262, .33), (.34, .06, .22), 'denim', .025, (-7, 0, 0))
    for s in (-1, 1): b.tube([(s * .15, -.265, .42), (s * .19, -.2, .52), (s * .2, .02, .56), (s * .15, .24, .4)], .036, 'denim'); b.ball((s * .145, -.3, .42), (.042, .022, .042), 'corn')
    p = Group((-.2, -.292, .1), -24, 1, (4, 0)); p.box((0, 0, 0), (.18, .03, .17), 'patch', .012, (0, 8, 0)); p.done(b)
    lathe(b, [(.14, .5), (.24, .52), (.25, .57), (.15, .62)], 'cream', wave=lambda a, t: 1 + .04 * math.cos(6 * a)) # a neckerchief, so the head stands clear of the shirt
    h = Group((0, -.03, .92), 0, 1, (nod, askew * .5))
    h.ball((0, 0, 0), (RX, RY, RZ), 'face'); face(h, mood, blink, look)
    for k in range(7): # hair: straw, under the brim, thinner over the face
        a = math.pi * (-.08 + 1.16 * k / 6); spike(h, (math.cos(a) * .4, math.sin(a) * .34, .19), (math.cos(a) * .9, math.sin(a) * .8, -.85), .32 if k % 2 else .26, .085, 'straw' if k % 3 else 'strawD')
    straw_hat(h, (0, .035, .235), color, (-13, askew)); h.done(b)
    for s, a in zip((-1, 1), arms):
        p = ARMS[a] if isinstance(a, str) else a; p = Vector((p[0] * s if isinstance(a, str) else p[0], p[1], p[2])); sh = Vector((s * .24, -.02, .47)); way = p - sh
        mid = sh + way * .5 + Vector((s * (.2 if a == 'hip' else .1), .02 if a != 'hip' else .1, -.09 if a != 'hip' else .02)); d = (p - mid).normalized(); end = p - d * .13
        b.tube([tuple(sh), tuple(sh + Vector((s * .1, 0, -.01))), tuple(mid), tuple(end)], .108, shirt); aim(b.rod(tuple(end - d * .01), .125, .07, 'cream', bev=.025), d)
        cuff(b, tuple(end + d * .01), tuple(d), .11, 5, long=.22, thick=.065); b.ball(tuple(p), (.115, .115, .115), 'burlap')
    if hold: hold(b)
    b.done(g)
    for s in (-1, 1):
        if step is None: f = Vector((s * (.18 + apart), -.02, .1)); knee = (s * (.19 + apart * .6), -.01, .24); toe = 0
        else: t = 2 * math.pi * (step + (.5 if s > 0 else 0)); up = max(0, math.sin(t)); f = Vector((s * .16, -.02 + math.cos(t) * .36, .1 + up * .2)); knee = (s * .17, f.y * .5 - .06, .28 + up * .06); toe = math.cos(t) * -16 - up * 14
        g.tube([(s * .17, 0, z + .04), knee, (f.x, f.y + .02, f.z + .07)], .125, 'denim'); cuff(g, (f.x, f.y + .015, f.z + .07), (0, 0, -1), .13, 4, long=.12, thick=.055)
        o = Group((f.x, f.y, f.z), 0, 1, (toe, 0)); o.ball((0, -.08, -.02), (.135, .225, .1), 'boot'); o.ball((0, -.08, -.075), (.142, .235, .035), 'sole'); o.done(g)
    return g.done()

# ── His tools ──
def book(b, at, size=1, tilt=(-38, 0), flip=0):
    """The almanac, held open: a red cover, and pages that show from the front as well as from where he stands."""
    c = Group(at, 0, size, tilt)
    for s in (-1, 1): p = Group((s * .005, 0, 0), s * -20); p.box((s * .25, .0, 0), (.5, .045, .64), 'patch', .018); p.box((s * .235, .055, .05), (.45, .09, .6), 'cream', .02); p.box((s * .25, -.03, 0), (.27, .02, .34), 'corn', .008) if s > 0 else None; p.done(c)
    if flip: c.box((.05, .13, .02), (.04, .3, .52), 'cream', .01, (0, 0, 18))
    return c.done(b)

def hoe(b, a, d, n=1.25):
    """A long handle from `a` along `d`, and the blade turned down from its far end."""
    d = Vector(d).normalized(); p = Vector(a); e = p + d * n; aim(b.rod(tuple(p + d * n / 2), .042, n, 'oakL', bev=.012), d); side = d.cross(Vector((1, 0, 0))).normalized()
    q = Group(tuple(e)); q.done(b); aim(q.rod((0, 0, 0), .06, .14, 'iron'), d); k = q.box(tuple(side * .15), (.36, .3, .05), 'steel', .018); k.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); k.location = side * .16

def lens(b, at, size=1, tilt=(0, 0)):
    c = Group(at, 0, size, tilt); c.tube([(math.cos(a) * .23, 0, math.sin(a) * .23) for a in [2 * math.pi * k / 20 for k in range(20)]], .052, 'brass', True); c.rod((0, .0, 0), .215, .02, 'glass', (90, 0, 0), 0); c.box((-.07, -.02, .06), (.05, .01, .2), 'white', .004, (0, 40, 0)); c.rod((0, 0, -.42), .05, .34, 'oakD'); return c.done(b)

_pot = lambda b: pot(b, (0, -.78, .06), .62, 5)
_dig = lambda a, d: lambda b: hoe(b, a, d)
_look = lambda z: lambda b: (tomato(b, (-.16, -.66, .3), .2), lens(b, (.32, -.8, .66 + z), 1.18, (-8, 14)))
_cheer = lambda up: lambda b: [carrot(b, (s * (.94 if up else 1.03), -.26, 1.24 if up else 1.05), (s * -.25, 0, -1), .42, .1) for s in (-1, 1)]
FRAMES = [
    *[dict(turn=14, bob=b) for b in (0, -.025)], dict(turn=14, blink=True),
    *[dict(turn=48, step=i / 8, bob=abs(math.sin(2 * math.pi * i / 8)) * .05, arms=('carry', 'carry'), hold=_pot, lean=3) for i in range(8)],
    *[dict(turn=20, arms=('read', 'read'), look=l, bob=o, nod=5, hold=lambda b, f=f: book(b, (0, -.72, .27), .84, (-26, 0), f)) for l, o, f in ((-1, 0, 0), (1, -.02, 1))],
    dict(turn=30, lean=-5, mood='firm', arms=((.3, -.6, .3), (.66, -.5, .64)), hold=_dig((.1, -.68, .1), (.62, .28, .6))), dict(turn=30, lean=9, bob=-.04, mood='firm', nod=6, arms=((-.06, -.5, .42), (.42, -.66, .24)), hold=_dig((-.34, -.42, .54), (.82, -.32, -.36))),
    *[dict(turn=26, nod=5, look=o, arms=((-.24, -.6, .16), (.42, -.76, .16 + z)), bob=z * .15, hold=_look(z)) for z, o in ((0, 0), (-.16, -1))],
    *[dict(turn=4, arms=('hip', a), mood='happy', bob=o, askew=k) for a, o, k in (((.96, -.24, 1.12), 0, 3), ((1.04, -.2, .84), .02, -3))],
    *[dict(turn=8, arms=((-.47, -.36, .86), (.47, -.36, .86)), mood='worry', lean=l, bob=-.03, askew=k, nod=4) for l, k in ((-3, 13), (4, 9))],
    dict(turn=4, arms=('high', 'high'), mood='happy', hold=_cheer(True)), dict(turn=4, arms=('wave', 'wave'), mood='happy', bob=.03, hop=.07, apart=.07, hold=_cheer(False)),
]

# ── The six places ──
def planks(g, x, z, w, h, y, m, seam, n, upright=True):
    """A wall of boards: one sheet, and a dark line between each two."""
    g.box((x, y, z + h / 2), (w, .08, h), m, .015)
    for i in range(1, n): t = i / n; g.box((x - w / 2 + w * t, y - .042, z + h / 2) if upright else (x, y - .042, z + h * t), (.018, .012, h) if upright else (w, .012, .02), seam, 0)

def lantern(g, at, size=1):
    c = Group(at, 0, size); c.rod((0, 0, 0), .13, .05, 'iron'); c.rod((0, 0, .15), .1, .26, 'flame', bev=.03); c.rod((0, 0, .32), .15, .1, 'iron', r2=.06); c.tube([(-.06, 0, .36), (0, 0, .48), (.06, 0, .36)], .018, 'iron')
    for a in range(4): c.rod((math.cos(a * 1.571 + .785) * .115, math.sin(a * 1.571 + .785) * .115, .15), .014, .28, 'iron', bev=0)
    return c.done(g)

def bale(g, at, s=(.9, .5, .46), turn=0):
    c = Group(at, turn); c.box((0, 0, s[2] / 2), s, 'straw', .07)
    for x in (-.26, .26): c.box((x * s[0], 0, s[2] / 2), (.035, s[1] + .02, s[2] + .02), 'patch', .012)
    for i in range(12): # loose ends, their places counted out and not drawn from a hat
        u, v = (i * .7549) % 1, (i * .5698 + .2) % 1; spike(c, ((u - .5) * s[0] * .92, -s[1] / 2 + .01, .05 + v * (s[2] - .1)), (u - .5, -.45, .5 - v), .15, .022, 'strawD')
    return c.done(g)

def wheel(g, at, r):
    c = Group(at); c.tube([(math.cos(a) * r, 0, math.sin(a) * r) for a in [2 * math.pi * k / 24 for k in range(24)]], .055, 'oakDD', True)
    for k in range(4): a = math.pi * k / 4 + .2; c.tube([(math.cos(a) * r, 0, math.sin(a) * r), (-math.cos(a) * r, 0, -math.sin(a) * r)], .032, 'oakL')
    c.rod((0, 0, 0), .11, .16, 'oakD', (90, 0, 0), .03); c.ball((0, -.09, 0), .05, 'brass'); return c.done(g)

def barn(g):
    """The barn, its doors open."""
    wall = [(-.98, 0), (-.98, 1.05), (-.68, 1.62), (0, 1.98), (.68, 1.62), (.98, 1.05), (.98, 0)]; board(g, wall, .8, .7, 'barn', .015)
    for x in [-.98 + .196 * k for k in range(1, 10)]: g.box((x, .795, .5 + .5 * (1.95 - abs(x) * .75) - .5 * .5), (.016, .014, 1.45 - abs(x) * .55), 'barnD', 0)
    edge = wall[1:-1]; out = [(-1.1, .93), (-.76, 1.68), (0, 2.09), (.76, 1.68), (1.1, .93)]
    for i, ((x0, z0), (x1, z1)) in enumerate(zip(out, out[1:])):
        n = math.hypot(x1 - x0, z1 - z0); t = math.degrees(math.atan2(z1 - z0, x1 - x0)); mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        g.box((mx, 1.12, mz), (n + .05, .98, .1), 'slate', .02, (0, -t, 0)); g.box((mx, .63 + .006 * (i % 2), mz), (n + .06, .07, .15), 'trim', .02, (0, -t, 0))
    g.box((0, .78, .56), (1.12, .06, 1.12), 'hollow', .01); g.box((0, .75, 1.14), (1.3, .08, .1), 'trim', .02); [g.box((s * .6, .754, .56), (.1, .08, 1.14), 'trim', .02) for s in (-1, 1)]
    g.box((0, .77, 1.5), (.36, .06, .34), 'trim', .02); g.box((0, .75, 1.5), (.26, .05, .24), 'pane-lit', .01); g.box((0, .725, 1.5), (.03, .02, .24), 'trim', 0); g.box((0, .721, 1.5), (.26, .02, .03), 'trim', 0)
    for s in (-1, 1): # each leaf swung wide, with its cross
        d = Group((s * .66, .72, .56), s * -26); d.box((s * .29, 0, 0), (.56, .06, 1.08), 'barn', .015); [d.box((s * .29, -.04, z), (.56, .03, .09), 'trim', .01) for z in (-.49, .49)]; [d.box((s * (.29 + x), -.044, 0), (.08, .03, 1.06), 'trim', .01) for x in (-.25, .25)]; [d.box((s * .29, -.034 - r * .0002, 0), (.075, .02, 1.02), 'trim', .008, (0, r, 0)) for r in (25, -25)]; d.done(g)

FIT = {'reading': .94, 'you': .88, 'finished': .9} # the tall ones, brought under the top of their picture
def station(root, place):
    g = Group((0, 0, 0), 0, FIT.get(place, 1))
    if place == 'queue': # A handcart of seed sacks, waiting to go out.
        for x, y, z, s, t in ((-.72, .6, .74, .82, 10), (.42, .62, .74, .8, -14), (-.15, .66, .76, .92, 2)): sack(g, (x, y, z), s, t, 'patch')
        g.box((-.15, .55, .68), (1.95, .86, .1), 'oakD', .02)
        for y in (.12, .98):
            for z in (.8, 1.0): g.box((-.15, y, z), (2.0, .06, .13), 'oakL' if z > .9 else 'oak', .02)
            for x in (-1.02, -.15, .72): g.box((x, y - .035 if y < .5 else y, .88), (.1, .07, .44), 'oakD', .02)
        for y in (.24, .86): g.tube([(.75, y, .7), (1.05, y, .74), (1.28, y, .92)], .05, 'oakL')
        g.rod((1.25, .55, .9), .05, .74, 'oakD', (90, 0, 0)); g.box((.62, .55, .32), (.09, .6, .64), 'oakD', .02)
        wheel(g, (-.42, .03, .4), .37); wheel(g, (-.42, 1.05, .4), .37); g.rod((-.42, .54, .4), .045, 1.0, 'iron', (90, 0, 0))
    if place == 'reading': # The almanac: every year of it, under a thatched roof, and this year's open beside it.
        planks(g, -.42, 0, 1.4, 1.5, .85, 'oakDD', 'hollow', 5)
        for x in (-1.12, .28): g.box((x, .55, .76), (.1, .62, 1.52), 'oak', .02)
        for z in (.09, .57, 1.05): g.box((-.42, .53, z), (1.4, .6, .08), 'oakL', .02)
        g.box((-.42, .52, 1.5), (1.5, .62, .08), 'oak', .02)
        hues = ('patch', 'roof', 'corn', 'leaf', 'plum', 'cream', 'carrot'); x = 0
        for i, z in enumerate((.13, .61, 1.09)):
            x = -1.02
            for k in range(20):
                w = .1 + ((k * 7 + i * 5) % 4) * .018; t = .28 + ((k * 5 + i * 3) % 4) * .032; lay = k == 6 + i
                if x + w > .22: break
                m = hues[(k * 3 + i * 2) % 7]; g.box((x + w / 2, .46, z + t / 2), (w - .008, .4, t), m, .018, (0, 11 if lay else 0, 0)); g.box((x + w / 2, .256, z + t * .72), (w * .7, .012, .035), 'cream' if m != 'cream' else 'patch', 0, (0, 11 if lay else 0, 0)); x += w + (.075 if lay else 0)
        for s in (-1, 1): # thatch, thick, its fringe hanging over the shelves
            r = Group((-.42, .5, 2.02), 0, 1, (0, s * 30)); r.box((s * .52, 0, -.04), (1.08, .98, .17), 'thatch', .07)
            for i in range(17): spike(r, (s * (.06 + i * .06), -.47, -.06), (s * .5, -.3, -1), .16 + (i * 5 % 3) * .03, .036, 'straw' if i % 3 else 'strawD')
            for q in (.35, .72): r.box((s * q, -.0, .052), (.035, .99, .012), 'strawD', .005)
            r.done(g)
        g.rod((-.42, .5, 2.05), .1, 1.06, 'strawD', (90, 0, 0), .04); board(g, [(-.98, 1.56), (.14, 1.56), (-.42, 1.9)], .4, .05, 'oak', .01)
        bale(g, (.88, .42, 0), (.82, .56, .5), -4)
        c = Group((.86, .36, .6), -6, 1, (24, 0)); [(lambda p, s: (p.box((s * .19, 0, 0), (.4, .5, .04), 'patch', .015), p.box((s * .185, 0, .045), (.36, .45, .06), 'cream', .02), [p.box((s * .19, .12 - q * .09, .078), (.24, .025, .006), 'burlapD', 0) for q in range(4)], p.done(c)))(Group((0, 0, 0), 0, 1, (0, s * -9)), s) for s in (-1, 1)]; c.done(g)
        g.rod((1.2, .82, .8), .045, 1.6, 'oakD'); g.tube([(1.2, .82, 1.56), (1.1, .7, 1.64), (.95, .62, 1.6)], .035, 'oakD'); lantern(g, (.95, .6, 1.1), .95)
    if place == 'building': # The field: three beds in steps so each row shows, and sunflowers at the back.
        for i, (y, z) in enumerate(((.2, .2), (.62, .42), (1.04, .64))):
            g.box((0, y, z / 2), (2.42, .44, z), 'oak' if i % 2 else 'oakL', .02); [g.box((x, y - .225, z / 2), (.09, .04, z + .04), 'oakD', .012) for x in (-1.17, -.39, .39, 1.17)]
            g.box((0, y, z), (2.3, .36, .08), 'soil', .03); [g.ball((-1.02 + k * .34, y, z + .03), (.2, .17, .07), 'soil') for k in range(7)]
        for x, t, r, a in ((-.86, 1.5, .3, 8), (0, 1.7, .33, 0), (.86, 1.44, .3, -8)): s = Group((0, 0, .0)); sunflower(s, (x, 1.08, 0), t, r, a); s.done(g)
        for x in (-.43, .43): sprout(g, (x, 1.0, .68), .5, 5)
        for x in (-.92, 0, .92): pumpkin(g, (x, .56, .45), .2); leaf(g, (x + .1, .6, .52), 20, 50, .3, .11, 'leafD'); leaf(g, (x - .1, .6, .52), 160, 50, .3, .11, 'leaf')
        for x in (-.46, .46): sprout(g, (x, .6, .46), .52, 5)
        for k in range(4): x = -.93 + k * .62; [spike(g, (x, .16, .22), (math.cos(a) * .55, math.sin(a) * .4, 1), .34 if j % 2 else .27, .04, 'leafL' if j % 2 else 'leaf') for j, a in enumerate([2 * math.pi * q / 7 for q in range(7)])]; g.ball((x, .15, .24), (.1, .1, .07), 'carrot')
    if place == 'checking': # The market stall and its scales: nothing goes in the barn unweighed.
        planks(g, 0, .06, 2.3, .62, .22, 'oak', 'oakD', 7); g.box((0, .52, .72), (2.5, .78, .09), 'oakL', .025)
        for x in (-1.12, 1.12): g.box((x, .22, 1.2), (.09, .09, 1.0), 'oakD', .02); g.box((x, .86, .95), (.09, .09, 1.9), 'oakD', .02)
        for i in range(9): # the awning, a stripe at a time, each with its own scallop
            x = -1.14 + i * .285; m = 'trim' if i % 2 else 'barn'; a = Group((x, .52, 1.86), 0, 1, (17, 0)); a.box((0, 0, 0), (.287, .96, .06), m, .012); a.done(g)
            board(g, [(x - .143, 1.76), (x - .143, 1.6), *[(x - math.cos(q) * .143, 1.6 - math.sin(q) * .12) for q in [math.pi * k / 12 for k in range(1, 12)]], (x + .143, 1.6), (x + .143, 1.76)], .03, .05, m, .008)
        def tray(x, turn, fill):
            c = Group((x, .42, .86), turn, 1, (24, 0)); c.box((0, 0, 0), (.62, .5, .07), 'oakD', .015); [c.box((0, y, .08), (.64, .04, .16), 'oakL', .012) for y in (-.25, .25)]; [c.box((s * .31, 0, .08), (.04, .5, .16), 'oak', .012) for s in (-1, 1)]; fill(c); c.done(g)
        tray(-.76, 0, lambda c: [tomato(c, (-.19 + (k % 3) * .19, -.13 + (k // 3) * .24, .13), .115) for k in range(6)]); tray(.76, 0, lambda c: [carrot(c, (-.22 + k * .11, .1, .14 + (k % 2) * .04), (.05 * (k % 3 - 1), -1, .0), .32, .075) for k in range(5)])
        g.rod((0, .24, 1.6), .025, .3, 'iron'); g.rod((0, .24, 1.23), .255, .13, 'roof', (90, 0, 0), .035, seg=72); g.rod((0, .175, 1.23), .208, .03, 'cream', (90, 0, 0), .008, seg=72); [g.box((math.sin(a) * .168, .155, 1.23 + math.cos(a) * .168), (.024, .012, .05), 'thread', 0, (0, math.degrees(a), 0)) for a in [math.radians(-120 + 40 * k) for k in range(7)]]; g.ball((0, .15, 1.23), .035, 'thread')
        for s in (-1, 1): g.tube([(0, .24, 1.05), (s * .29, .24, .93)], .014, 'iron')
        lathe(g, [(.05, .8), (.2, .81), (.32, .91), (.335, .93)], 'steel', at=(0, .24, .0), thick=.03); pumpkin(g, (0, .2, .82), .13)
    if place == 'you': # The farmhouse porch: your door, and the dinner bell over it, which is for you.
        g.box((0, .42, .06), (1.5, .7, .12), 'stone', .03); g.box((0, .62, .14), (2.3, .9, .16), 'oakL', .03); planks(g, 0, .2, 2.1, 1.1, 1.0, 'siding', 'sidingD', 6, False)
        g.box((0, .93, .66), (.66, .06, .94), 'trim', .02); g.box((0, .9, .65), (.52, .06, .86), 'barn', .025); [g.box((x, .865, z), (.17, .02, .28), 'barnD', .01) for x in (-.115, .115) for z in (.45, .85)]; g.ball((.2, .85, .64), .038, 'brass'); g.box((0, .6, .235), (.56, .34, .03), 'corn', .01)
        for x in (-.7, .7):
            g.box((x, .93, .82), (.5, .05, .54), 'trim', .02); g.box((x, .91, .82), (.4, .05, .44), 'pane-lit', .01); g.box((x, .88, .82), (.035, .03, .44), 'trim', .005); g.box((x, .874, .82), (.4, .03, .035), 'trim', .005)
            g.box((x, .82, .48), (.52, .18, .13), 'oakD', .02); [g.ball((x - .19 + k * .127, .77, .58), (.075, .07, .075), ('tomato', 'corn', 'white', 'tomato')[k]) for k in range(4)]; [g.ball((x - .13 + k * .13, .8, .55), (.09, .07, .06), 'leaf') for k in range(3)]
        for s in (-1, 1): g.box((s * 1.02, .26, .74), (.12, .12, 1.1), 'trim', .025); g.box((s * 1.02, .26, .28), (.17, .17, .1), 'trim', .02)
        r = Group((0, .66, 1.52), 0, 1, (33, 0)); r.box((0, 0, 0), (2.5, 1.2, .1), 'roofD', .03)
        for i in range(6): # shingles, each course lapping the one under it
            for k in range(14 + i % 2):
                x = (k - (13 + i % 2) / 2) * .18
                if abs(x) < 1.2: r.box((x, -.5 + i * .195, .058 + .008 * i), (.172, .24, .05), ('roof', 'roofM', 'roof', 'roofD', 'roofM')[(k * 3 + i * 4) % 5], .022, (5, 0, 0))
        r.done(g); g.box((0, .15, 1.24), (2.5, .07, .12), 'trim', .025)
        # The bell's own little house stands proud of the roof, so its gold is against the dark of it.
        g.box((0, .52, 1.72), (.86, .5, .9), 'hollow', .02); [g.box((s * .42, .3, 1.68), (.11, .16, .96), 'trim', .025) for s in (-1, 1)]; g.box((0, .28, 1.25), (.98, .2, .1), 'trim', .025)
        for s in (-1, 1): q = Group((0, .4, 2.42), 0, 1, (0, s * 32)); q.box((s * .32, 0, -.03), (.72, .78, .1), 'roof', .03); q.box((s * .32, -.39 - .003 * s, -.03), (.72, .04, .13), 'trim', .015); q.done(g)
        board(g, [(-.4, 2.1), (.4, 2.1), (0, 2.36)], .26, .08, 'siding', .01); c = Group((0, .16, 1.42), 0, 1.12)
        lathe(c, [(.05, .5), (.12, .5), (.19, .44), (.22, .3), (.25, .16), (.32, .05), (.35, 0), (.33, -.02), (.05, .0)], brass()); c.ball((0, 0, .53), (.06, .06, .06), 'brass'); c.ball((0, -.03, -.05), (.085, .085, .085), 'iron'); c.tube([(0, -.03, -.05), (.02, -.05, -.18), (0, -.05, -.3)], .02, 'patch'); c.ball((0, -.05, -.32), .05, 'patch'); c.done(g)
    if place == 'finished': # The barn, and what was brought in stood at the front of it.
        barn(g); bale(g, (-.02, .66, 0), (1.0, .3, .5)); basket(g, (-.52, .3, 0), .62, -4, True, False); basket(g, (.52, .3, 0), .62, 4, True, False); basket(g, (0, .54, .5), .6, 0, True, False)
    g.done(root)
