"""Harvest's other 3D art (#697): its moving icons, the sprint's market cart, and the scenes, in the shapes and colours of its
floor (floors/harvest.py), so one farm runs through the whole app. An icon is read at 24 pixels, so each is one or two big
things; what it says in close-up is extra. The donkey is not on the org chart, and has asked for that in writing.
"""
from floors.harvest import *
import kit

C.update({
    'jute': (0xdba25a, .85), # the floor's sacks a shade darker: a pale one at 24 pixels is lost on the farm's own cream page
    'crow': (0x3f4d74, .5), 'crowL': (0x6377ab, .5), 'beak': (0xffa526, .45), 'grain': (0xffd95e, .7), 'fur': (0xa99a92, .85), 'furD': (0x6f625d, .85), 'furL': (0xe9dccb, .85),
    'copper': (0xd9783c, .4), 'hose': (0x3f9be6, .4), 'lock': (0xffc02a, .3), 'cloud': (0x7f8fb0, .8), 'cloudL': (0xa9b8d4, .8), 'bolt': (0xffd23f, .4), 'ribbon': (0x3f8fe0, .55), 'ribbonD': (0x2c6cb8, .6), 'leather': (0x9a5a30, .6), 'ink2': (0x5b4636, .8),
})
kit.GLOW.update({'sun': (0xffc83d, .5), 'ray': (0xffb02e, .45), 'dusk': (0xff8f3f, .6), 'ember': (0xff7a2a, .8), 'wall': (0xffe6bd, .06)})
R = lambda r, n, y=0, z=0: [(math.cos(a) * r, y, z + math.sin(a) * r) for a in [2 * math.pi * k / n for k in range(n)]] # a ring, facing you
F = lambda r, n, z=0: [(math.cos(a) * r, math.sin(a) * r, z) for a in [2 * math.pi * k / n for k in range(n)]] # a ring, lying flat
P = lambda at=(0, 0, 0), name='', turn=0, size=1, tilt=(0, 0): Group(at, turn, size, tilt, name)

_ball, _box, _rod, _tube = Group.ball, Group.box, Group.rod, Group.tube
def few(self, bm, at, rot, m): o = self._o(bm); o.location = at; o.rotation_euler = [math.radians(v) for v in rot]; return self.add(o, m)
def ball(self, at, s, m, half=False):
    """The kit's shapes, with fewer corners in an icon still: a scarecrow is thirty small balls, and the file has a limit."""
    big = (max(s) if isinstance(s, tuple) else s) * self.size
    if not kit.LOW or half: return _ball(self, at, s, m, half)
    bm = bmesh.new(); u, v = (8, 5) if big < .15 else (12, 7) if big < .28 else (16, 10); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1); bmesh.ops.scale(bm, vec=s if isinstance(s, tuple) else (s,) * 3, verts=bm.verts); return few(self, bm, at, (0, 0, 0), m)
def box(self, at, s, m, bev=.03, rot=(0, 0, 0)):
    if not kit.LOW or not bev: return _box(self, at, s, m, bev, rot)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s) * .4), segments=1, affect='EDGES'); return few(self, bm, at, rot, m)
def rod(self, at, r, h, m, rot=(0, 0, 0), bev=.015, r2=None, seg=40):
    if not kit.LOW: return _rod(self, at, r, h, m, rot, bev, r2, seg)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=min(seg, 28 if r > .3 else 16 if r > .12 else 10), radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bev and r > .12: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > .6], offset=bev, segments=1, affect='EDGES')
    return few(self, bm, at, rot, m)
def tube(self, pts, r, m, closed=False):
    o = _tube(self, pts, r, m, closed)
    if kit.LOW and len(pts) > 7: o.data.resolution_u = 1
    return o
Group.ball, Group.box, Group.rod, Group.tube = ball, box, rod, tube

# ── Things more than one picture needs ──
def star(g, y, z, r, d, m): return board(g, [(math.sin(math.pi * i / 5) * r * (1 if i % 2 == 0 else .46), z + math.cos(math.pi * i / 5) * r * (1 if i % 2 == 0 else .46)) for i in range(10)], y, d, m, .012)

def mark(c, y, z, r, look):
    """The tick or the exclamation mark, on its disc, as the floor's basket wears it."""
    c.rod((0, y, z), r * 1.14, .08, 'white', (90, 0, 0), .025, seg=72); c.rod((0, y - .035, z), r, .08, look, (90, 0, 0), .02, seg=72); k = r / .29
    if look == 'red': bang(c, y - .095, z, 1.0 * k)
    else: tick(c, y - .09, (-.145 * k, z + .005), (-.04 * k, z - .105 * k), (.155 * k, z + .12 * k), .05 * k)

def bag(g, at, size=1, turn=0, tie='patch', label=True):
    """The floor's sack, simpler. Without its label it is the same from all four sides, as the top one of the stack has to be: it turns a quarter."""
    c = Group(at, turn, size); lump = lambda a, t: 1 + .03 * math.cos(4 * a) * (1 - t)
    lathe(c, [(.05, 0), (.4, 0), (.51, .1), (.54, .3), (.47, .53), (.33, .69), (.15, .78)], 'jute', wave=lump, seg=20)
    lathe(c, [(.14, .76), (.31, .99), (.24, .97), (.1, .84)], 'jute', wave=lambda a, t: 1 + .1 * math.sin(math.pi * t) * math.cos(8 * a), lift=lambda a, t: .04 * math.sin(math.pi * t) * math.cos(4 * a), seg=16); c.tube(F(.165, 6, .79), .055, tie, True)
    if label:
        c.rod((0, -.53, .32), .23, .06, 'cream', (90, 0, 0), .015, seg=16); c.box((0, -.575, .275), (.05, .03, .15), 'leafD', 0)
        for s in (-1, 1): o = c.ball((s * .085, -.575, .38), (.1, .03, .055), 'leaf'); o.rotation_euler = (0, -s * .55, 0)
    return c.done(g)

def rosette(g, at, size=1, both=False, badge=None):
    """A show ribbon: pleats, a cream ring, a gold middle, two tails. `both` gives it a back as good as its front, for the one that turns round."""
    c = Group(at, 0, size)
    for s in (-1, 1): t = Group((s * .1, .02, -.2), 0, 1, (0, -s * 15)); board(t, [(-.13, .1), (.13, .1), (.13, -.62), (0, -.5), (-.13, -.62)], 0, .05, 'ribbon' if s < 0 else 'ribbonD', .008); t.done(c)
    w = Group((0, 0, 0), 0, 1, (90, 0)); n = 12
    o = lathe(w, [(.26, 0), (.4, 0), (.57, 0)], 'ribbon', wave=lambda a, t: 1 + .035 * t * math.cos(n * a), lift=lambda a, t: (.02 + .05 * t) * math.cos(n * a), seg=n * 2 if kit.LOW else 96, thick=.05)
    if kit.LOW: [setattr(f, 'use_smooth', False) for f in o.data.polygons]
    w.done(c); c.rod((0, 0, 0), .37, .17, 'cream', (90, 0, 0), .03, seg=48); c.rod((0, 0, 0), .29, .23, 'gold', (90, 0, 0), .03, seg=48)
    if badge: badge(c)
    else: star(c, -.145, 0, .21, .06, 'white'); both and star(c, .085, 0, .21, .06, 'white')
    return c.done(g)

def crow(g, at, size=1, turn=0):
    """Side on and a little towards you, with an opinion about the seed."""
    c = Group(at, turn, size); o = c.ball((0, 0, .34), (.33, .22, .23), 'crow'); o.rotation_euler = (0, .42, 0); c.ball((-.25, -.02, .62), (.2, .19, .19), 'crow')
    aim(c.rod((-.5, -.05, .59), .085, .24, 'beak', bev=0, r2=.015, seg=12), (-1, -.12, -.12)); t = c.box((.4, 0, .17), (.36, .2, .07), 'crow', .02, (0, 28, 0)); w = c.ball((.08, -.18, .35), (.24, .07, .14), 'crowL'); w.rotation_euler = (0, .5, 0)
    c.ball((-.31, -.175, .665), (.068, .035, .068), 'white'); c.ball((-.325, -.205, .665), (.034, .02, .036), 'button')
    for s in (-.09, .07): c.tube([(s, -.04 - s, .16), (s, -.04 - s, 0)], .025, 'beak')
    for x, r in ((-.2, -20), (-.12, 10)): aim(c.rod((x, 0, .84), .035, .16, 'crow', bev=0, r2=.008, seg=8), (math.sin(math.radians(r)), 0, 1))
    return c.done(g)

def field_gate(g, at, w=1.2, h=1.0, turn=0, hinge=False, bars=3):
    """A farm gate: its bars and its brace. `hinge` puts its origin at its left end, to swing from."""
    c = Group(at, turn); x = w / 2 if hinge else 0; t = h / (bars + .4) * .6
    for i in range(bars): c.box((x, 0, .16 + (h - .22) * i / (bars - 1)), (w, .08, t), 'oakL', .025)
    n = math.hypot(w - .1, h - .25); c.box((x, .055, .05 + h / 2), (n, .05, .12), 'oak', .015, (0, -math.degrees(math.atan2(h - .25, w - .1)), 0))
    for s in (-1, 1): c.box((x + s * (w / 2 - .06), -.012, .05 + h / 2), (.13, .1, h), 'oakL', .025)
    return c.done(g)
def post(g, x, h=1.2, y=0): g.box((x, y, h / 2), (.2, .2, h), 'oakD', .035); g.box((x, y, h), (.27, .27, .09), 'oakDD', .03)

def rooster(g, at, size=1, m='copper'):
    c = Group(at, 0, size); board(c, [(-.12, 0), (.1, 0), (.24, .14), (.4, .2), (.54, .4), (.5, .62), (.36, .7), (.4, .5), (.26, .4), (.06, .36), (-.1, .5), (-.12, .68), (-.24, .78), (-.36, .72), (-.4, .6), (-.36, .36), (-.27, .14)], -.05, .1, m, .02)
    aim(c.rod((-.47, 0, .63), .07, .18, 'beak', bev=0, r2=.01, seg=8), (-1, 0, -.1)); [c.ball((-.33 + k * .09, 0, .82 - abs(k - 1) * .02), (.07, .05, .08), 'patch') for k in range(3)]; c.ball((-.36, 0, .5), (.05, .045, .09), 'patch'); c.ball((-.28, -.06, .66), .035, 'button'); return c.done(g)

def tuft(g, at, r=.3, n=8, up=58, m=('leaf', 'leafL')):
    for k in range(n): leaf(g, at, 360 / n * k + 22.5, up if k % 2 else up - 18, r * 1.3, r * .5, m[k % 2], 1.2)

def planter(g, at, size, crop):
    c = Group(at, 0, size); c.box((0, 0, .24), (.86, .86, .44), 'oak', .03); c.box((0, 0, .45), (.96, .96, .13), 'oakL', .03); c.box((0, 0, .05), (.92, .92, .1), 'oakD', .02); c.box((0, 0, .515), (.8, .8, .03), 'soil', 0); crop(c); return c.done(g)

def peg(g, at, name, shirt, size=1):
    """A scarecrow cut down to what shows at this size: a hat, a face, a shirt, and straw where he is coming undone."""
    p = P(at, name, 0, size); lathe(p, [(.05, 0), (.37, 0), (.36, .1), (.24, .56), (.05, .6)], shirt); p.rod((0, 0, .57), .22, .09, 'cream', bev=.03); p.ball((0, 0, .82), (.3, .27, .27), 'face')
    for s in (-1, 1): p.ball((s * .115, -.25, .82), (.042, .03, .05), 'button')
    for k in range(6): a = math.pi * (-.05 + 1.1 * k / 5); spike(p, (math.cos(a) * .27, math.sin(a) * .22, .93), (math.cos(a) * .8, math.sin(a) * .5, -.9), .22, .06, 'straw')
    for k in range(7): a = 2 * math.pi * k / 7 - .4; spike(p, (math.cos(a) * .32, math.sin(a) * .32, .03), (math.cos(a), math.sin(a), -.35), .14, .06, 'straw')
    h = Group((0, .02, .97), 0, .68, (-12, 0)); lathe(h, [(.3, .02), (.5, 0), (.74, -.01)], 'hat-farm', lift=lambda a, t: t * .05 * math.cos(2 * a), thick=.07); lathe(h, [(.4, 0), (.37, .22), (.27, .42), (.06, .47)], 'hat-farm'); h.rod((0, 0, .09), .415, .13, 'denim', bev=0, r2=.395); h.done(p)
    return p.done(g)

# ── The icons ──
def risk(g):
    c = Group((-.02, .05, 0), 0, 1.05); lathe(c, [(.05, 0), (.42, 0), (.54, .1), (.57, .3), (.5, .52), (.44, .6)], 'jute', wave=lambda a, t: 1 + .025 * math.cos(5 * a)); c.tube(F(.45, 14, .61), .09, 'jute', True); c.ball((0, 0, .58), (.42, .42, .17), 'grain')
    c.tube([(math.cos(a) * .575, math.sin(a) * .575, .3) for a in [math.radians(-170 + 20 * k) for k in range(18)]], .03, 'patch', True); c.done(g)
    s = P((.06, -.04, .76), 'sign', -14); crow(s, (0, 0, 0), .98); s.done(g)
def blocked(g):
    for s in (-1, 1): post(g, s * .68, 1.14)
    field_gate(g, (0, 0, .06), 1.2, .96); c = P((0, 0, 0), 'chain')
    for s in (-1, 1): c.tube([(-s * .7, -.14, 1.0), (0, -.17 - s * .02, .6), (s * .7, -.14, .2)], .05, 'cream'); [c.tube([(x + math.cos(a) * .135, math.sin(a) * .135, z) for a in [2 * math.pi * k / 8 for k in range(8)]], .045, 'cream', True) for x, z in ((s * .68, 1.0), (s * .68, .2))]
    c.done(g); l = P((0, -.27, .92), 'lock'); padlock(l, (0, 0, -.42), 1.18); l.done(g)
def review(g):
    b = Group((-.18, .16, .68), 12, 1, (-10, -4)); b.box((0, 0, 0), (1.0, .2, 1.3), 'roof', .04); b.box((.03, .0, 0), (.99, .13, 1.2), 'cream', .01); b.box((-.44, -.004, 0), (.13, .215, 1.31), 'roofD', .03); star(b, -.13, .22, .24, .04, 'corn'); b.box((.05, -.105, -.2), (.5, .02, .07), 'cream', 0); b.done(g)
    c = P((.4, -.34, .4), 'clock', -6, 1, (-8, 0)); c.rod((0, 0, 0), .4, .14, 'gold', (90, 0, 0), .035, seg=36); c.rod((0, -.05, 0), .32, .07, 'cream', (90, 0, 0), .01, seg=36)
    for k in range(8): a = math.pi * k / 4; c.box((math.sin(a) * .26, -.09, math.cos(a) * .26), (.035, .02, .07), 'oakD', 0, (0, math.degrees(a), 0))
    h = P((0, -.095, 0), 'hand', 0, 1, (0, 40)); board(h, [(-.055, -.05), (.055, -.05), (.012, .25), (-.012, .25)], 0, .03, 'thread', 0); h.done(c); board(c, [(-.03, -.03), (.03, -.03), (.03, .16), (-.03, .16)], -.2, .1, 'copper', .01); c.box((0, .02, -.41), (.5, .24, .1), 'stone', .03); c.done(g)
def rules(g):
    t = Group((-.02, .08, 0), 8); board(t, [(-.72, -.5), (.62, -.5), (.62, .5), (-.72, .5), (-.95, .24), (-.95, -.24)], 0, .1, 'oakL', .025).rotation_euler = (math.radians(-90), 0, 0); t.rod((-.72, 0, .11), .1, .02, 'oakD', bev=0); t.tube([(-.72, 0, .12), (-.86, .08, .3), (-1.02, .0, .2), (-1.05, -.12, .03)], .035, 'cream'); t.done(g)
    m = P((.12, -.02, .105), 'mark'); m.rod((0, 0, 0), .43, .016, 'oakDD', bev=0); m.done(g)
    s = P((.14, -.03, .14), 'stamp', 0, 1, (0, 12)); s.rod((0, 0, .05), .35, .11, 'ember', bev=.03); s.rod((0, 0, .15), .33, .11, 'iron', bev=.03); s.rod((0, 0, .4), .055, .5, 'iron'); s.rod((0, 0, .82), .11, .44, 'oak', bev=.04); s.ball((0, 0, 1.05), (.14, .14, .11), 'oakD'); s.done(g)
def flag(g, at, h, m='ribbon'):
    c = Group(at); c.rod((0, 0, h / 2), .045, h, 'oakD'); c.ball((0, 0, h), .07, 'gold'); board(c, [(.03, h - .06), (.62, h - .27), (.03, h - .48)], -.03, .06, m, .015); return c.done(g)
def ready(g):
    bag(g, (-.2, .1, 0), 1.12, 10); c = P((.42, -.38, 0), 'cone'); flag(c, (0, 0, 0), 1.2, 'carrot'); c.ball((0, 0, .02), (.2, .17, .09), 'soil'); [spike(c, (s * .1, -.06, .05), (s * .5, -.2, 1), .24, .05, 'leaf' if s > 0 else 'leafL') for s in (-1, 1)]; c.done(g)
def clear(g): c = P((0, 0, .85), 'cup'); rosette(c, (0, 0, 0), 1.1, True); c.done(g)
def summary(g):
    c = Group((0, 0, .58)); c.rod((0, 0, 0), .6, .18, 'oak', (90, 0, 0), .05, seg=36); c.rod((0, -.05, 0), .5, .12, 'cream', (90, 0, 0), .015, seg=36)
    for i, m in enumerate(('cloud', 'roof', 'corn', 'carrot')): # rain to shine, a wedge each
        q = [math.radians(200 - i * 55 - d) for d in (2, 18, 35, 53)]; board(c, [(math.cos(a) * .46, math.sin(a) * .46) for a in q] + [(math.cos(a) * .27, math.sin(a) * .27) for a in q[::-1]], -.135, .04, m, .008)
    c.done(g); rooster(g, (.02, 0, 1.14), .52)
    n = P((0, -.16, .55), 'needle', 0, 1, (0, 48)); board(n, [(-.035, -.2), (.035, -.2), (.035, .2), (.11, .2), (0, .42), (-.11, .2), (-.035, .2)], -.03, .06, 'thread', .012); n.rod((0, -.02, 0), .1, .1, 'gold', (90, 0, 0), .025); n.done(g)
def backlog(g):
    for n, x, y, z, t in (('a', -.42, .04, 0, 14), ('b', .42, .04, 0, -14), ('c', 0, 0, .66, 0)): p = P((x, y, z), n, t); bag(p, (0, 0, 0), .78, 0, 'patch', n != 'c'); p.done(g)
def team(g): peg(g, (-.46, .25, 0), 'a', 'carrot', .9); peg(g, (.46, .25, 0), 'b', 'plum', .9); peg(g, (0, -.15, 0), 'c', 'denim', 1.08)
def bell(g):
    n = 5; square = lambda a, t: (abs(math.cos(a)) ** n + abs(math.sin(a)) ** n) ** (-1 / n)
    b = P((0, 0, 1.25), 'bell'); o = lathe(b, [(.05, 0), (.22, -.01), (.28, -.07), (.44, -.78), (.52, -.86), (.5, -.93), (.05, -.93)], brass(), wave=square, seg=24); o.scale = (1, .74, 1); o = lathe(b, [(.385, -.52), (.408, -.52), (.428, -.63), (.4, -.63)], 'copper', wave=square); o.scale = (1.01, .75, 1)
    b.tube([(-.17, 0, -.03), (-.21, 0, .2), (0, 0, .3), (.21, 0, .2), (.17, 0, -.03)], .07, 'leather'); [b.ball((s * .18, -.07, .06), .035, 'corn') for s in (-1, 1)]
    c = P((0, 0, -.88), 'clap'); c.ball((0, -.05, -.09), .15, 'iron'); c.done(b); b.done(g)
def plug(g):
    b = Group((.42, .1, 0)); lathe(b, [(.05, 0), (.38, 0), (.46, .3), (.47, .62), (.4, 1.0), (.36, 1.02), (.35, .94), (.05, .94)], 'oak', wave=lambda a, t: 1 + .012 * math.cos(12 * a)); b.rod((0, 0, .95), .35, .02, 'hose', bev=0)
    for r, z in ((.435, .16), (.44, .82)): b.tube(F(r, 16, z), .04, 'iron', True)
    b.rod((-.5, -.1, .5), .13, .16, 'iron', (0, 90, 0), .02); b.done(g)
    p = P((-.18, 0, .5), 'plug'); p.rod((.03, 0, 0), .17, .22, 'gold', (0, 90, 0), .03); p.rod((-.12, 0, 0), .13, .12, 'copper', (0, 90, 0), .02); p.tube([(-.16, 0, 0), (-.4, 0, .03), (-.66, -.02, -.02), (-.74, -.12, -.24), (-.6, -.3, -.34)], .08, 'hose')
    for z, r in ((-.42, .29), (-.29, .27)): p.tube([(-.4 + math.cos(a) * r, -.2 + math.sin(a) * r, z) for a in [2 * math.pi * k / 12 for k in range(12)]], .08, 'hose', True)
    p.done(g)
def projects(g):
    g.box((0, .42, .2), (.94, .62, .4), 'oakD', .03)
    def greens(c): tuft(c, (0, 0, .5), .36, 8)
    def reds(c): tuft(c, (0, 0, .5), .32, 8); [c.ball((math.cos(a) * .22, math.sin(a) * .22, .74), .15, 'tomato') for a in [math.pi / 2 * k + .78 for k in range(4)]]
    def gold(c): tuft(c, (0, 0, .5), .36, 8, 30); q = Group((0, 0, .5), 0, .36); [setattr(q.ball((math.cos(a) * .5, math.sin(a) * .5, .7), (.58, .42, .72), 'pumpkin'), 'rotation_euler', (0, 0, a)) for a in [math.pi / 4 * k for k in range(8)]]; q.rod((0, 0, 1.5), .12, .4, 'leafD'); q.done(c)
    for n, x, y, z, s, f in (('a', -.4, -.12, 0, .74, greens), ('b', .4, -.12, 0, .74, reds), ('c', 0, .42, .4, .72, gold)): p = P((x, y, z), n); planter(p, (0, 0, 0), s, f); p.done(g)
def paint(g):
    for z in (.3, .86): g.box((0, .16, z), (1.5, .08, .15), 'oakD', .02)
    for i in (-1, 0, 1): x = i * .47; board(g, [(x - .2, 0), (x + .2, 0), (x + .2, 1.06), (x, 1.28), (x - .2, 1.06)], 0, .1, 'oakL', .02)
    s = P((0, -.012, 1.05), 'stripe'); s.box((0, 0, -.36), (.4, .03, .74), 'ribbon', .008); s.done(g)
    r = P((0, -.1, .34), 'roller'); r.box((0, 0, .02), (.44, .13, .2), 'ribbon', .04); r.box((0, -.01, -.13), (.46, .16, .16), 'cream', .02); r.box((0, -.02, -.25), (.48, .18, .12), 'steel', .02); r.rod((0, -.04, -.5), .085, .42, 'carrot', bev=.03, r2=.06); r.ball((0, -.04, -.72), .1, 'carrot'); r.done(g)
def agent(g): b = P((0, 0, 0), 'body'); hero(turn=12, size=.78, color='farm', arms=('hip', 'hip')).o.parent = b.o; b.done(g)
ICONS = dict(risk=risk, blocked=blocked, review=review, rules=rules, ready=ready, clear=clear, summary=summary, backlog=backlog, team=team, bell=bell, plug=plug, projects=projects, paint=paint, agent=agent)

# ── The sprint's market cart: ten baskets fill it, and one donkey is in charge ──
def heap(c, kind):
    """One crop to a basket, so a full cart is a row of colours."""
    if kind in ('tomato', 'plum'): [tomato(c, (x, y, z), .2, kind) for x, y, z in ((-.25, -.14, .6), (.02, -.24, .62), (.27, -.12, .6), (-.12, .1, .74), (.15, .06, .76))]
    if kind == 'carrot': [carrot(c, (-.28 + k * .14, -.16 + (k % 2) * .2, .7), (.12 * (k - 2), .1, -1), .4, .11) for k in range(5)]
    if kind == 'corn':
        for k in range(5): x = -.28 + k * .14; y = -.14 + (k % 2) * .2; o = c.ball((x, y, .68), (.11, .11, .25), 'corn'); o.rotation_euler = (0, .16 * (k - 2), 0); [leaf(c, (x, y - .02, .5), 90 + s * 80, 72, .36, .09, 'leafL', .6) for s in (-1, 1)]
    if kind == 'pumpkin': pumpkin(c, (-.17, -.08, .42), .25); pumpkin(c, (.2, -.02, .44), .22)
    if kind == 'leaf': [(c.ball((x, y, z), (.17, .17, .15), 'leafL'), tuft(c, (x, y, z - .1), .2, 7, 66)) for x, y, z in ((-.21, -.12, .6), (.21, -.12, .6), (0, .1, .7))]
CROPS = ('tomato', 'carrot', 'leaf', 'corn', 'plum', 'pumpkin', 'leaf', 'tomato', 'corn', 'carrot')
def load(g, i):
    c = Group((-1.05 + (i % 5) * .68, -.1 if i < 5 else .05, .61 if i < 5 else 1.28), (i * 37 % 13) - 6, .55); weave(c, 14); heap(c, CROPS[i]); c.done(g)

def donkey(g, at, turn=0):
    c = Group(at, turn)
    c.ball((0, 0, .86), (.46, .28, .31), 'fur'); c.ball((-.26, 0, .92), (.25, .25, .28), 'fur')
    for x, y, k in ((-.3, -.15, .04), (-.24, .15, -.05), (.26, -.15, -.03), (.32, .15, .05)): c.tube([(x, y, .8), (x + k, y, .42), (x + k * .5, y, .1)], .095, 'fur'); c.rod((x + k * .5, y, .06), .115, .13, 'furD', bev=.03, r2=.1)
    c.tube([(-.3, 0, .95), (-.44, 0, 1.2), (-.52, 0, 1.42)], .18, 'fur'); [c.ball((-.2 - k * .065, 0, 1.17 + k * .115), (.09, .055, .1), 'furD') for k in range(5)]
    c.tube([(.44, 0, .98), (.56, 0, .9), (.58, 0, .62)], .035, 'fur'); c.ball((.58, 0, .56), (.06, .06, .11), 'furD')
    h = Group((-.6, -.02, 1.5), 28, 1, (0, 0)); h.ball((0, 0, 0), (.24, .2, .2), 'fur'); m = h.ball((-.2, 0, -.09), (.19, .16, .145), 'furL'); [h.ball((-.335, s * .065, -.06), (.022, .022, .03), 'furD') for s in (-1, 1)]; h.tube([(-.34, -.09, -.155), (-.24, -.155, -.17), (-.14, -.15, -.13)], .014, 'furD')
    for s in (-1, 1): # an ear each side of the hat
        h.ball((-.1, s * .163, .015), (.054, .036, .07), 'button'); h.ball((-.118, s * .194, .04), (.019, .012, .022), 'white'); e = h.ball((.1, s * .17, .32), (.065, .05, .23), 'fur'); e.rotation_euler = (-s * .32, .28, 0); e = h.ball((.082, s * .19 - .02, .32), (.04, .035, .16), 'furL'); e.rotation_euler = (-s * .32, .28, 0)
    straw_hat(h, (.05, 0, .175), 'farm', (0, 9)).o.scale = (.42,) * 3; h.done(c)
    b = c.ball((.02, 0, .885), (.3, .292, .312), 'ribbon'); b.scale = (.85, 1, 1); c.tube([(-.3 + math.sin(a) * .05, math.cos(a) * .3, .94 + math.sin(a) * .3) for a in [2 * math.pi * k / 16 for k in range(16)]], .06, 'leather', True)
    q = Group((-.4, -.2, .68), 0, .24); lathe(q, [(.05, .4), (.2, .38), (.26, .2), (.36, 0), (.05, 0)], brass()); q.ball((0, 0, -.03), .1, 'iron'); q.done(c); return c.done(g)

def vehicle(g, at=(0, 0, 0)):
    """The market cart, empty and swept: two shelves, a striped awning, a lantern for the way home."""
    t = Group(at); L, X = 3.56, .31; ends = (X - L / 2, X + L / 2)
    planks(t, X, .56, L - .1, 1.6, .42, 'wall', 'sidingD', 12)
    t.box((X, .02, .53), (L, .8, .08), 'oakL', .015); t.box((X, .09, 1.25), (L, .66, .05), 'oakL', .015).visible_shadow = False # narrow, thin and casting nothing, so the row under it keeps its tops and its light
    t.box((X, -.42, .5), (L + .1, .09, .2), 'oak', .03); t.box((X, -.25, 1.25), (L, .04, .06), 'oak', .015); t.box((X, .0, .42), (L - .2, .7, .1), 'oakDD', .02)
    for x in ends: t.box((x, -.36, 1.3), (.1, .1, 1.74), 'oakD', .025); t.box((x, .4, 1.3), (.1, .1, 1.78), 'oakD', .025); [t.box((x, .02, z), (.07, .7, .09), 'oakD', .02) for z in (.85, 1.55)]
    n = 13; w = (L + .3) / n
    for i in range(n): # the awning, as the floor's stall has it
        x = X - (L + .3) / 2 + w * (i + .5); m = 'trim' if i % 2 else 'barn'; a = Group((x, -.16, 2.23), 0, 1, (9, 0)); a.box((0, 0, 0), (w + .002, .92, .06), m, .012).visible_shadow = False; a.done(t) # it would leave the crops in the dark all day
        board(t, [(x - w / 2, 2.19), (x - w / 2, 2.08), *[(x - math.cos(q) * w / 2, 2.08 - math.sin(q) * .1) for q in [math.pi * k / 12 for k in range(1, 12)]], (x + w / 2, 2.08), (x + w / 2, 2.19)], -.64, .05, m, .008)
    for x, r in ((-.72, .33), (1.42, .33)):
        for y in (-.58, .56): wheel(t, (x, y, .385), r)
        t.rod((x, 0, .385), .05, 1.2, 'iron', (90, 0, 0))
    t.tube([(ends[1] + .02, -.36, 1.62), (ends[1] + .16, -.4, 1.72), (ends[1] + .23, -.42, 1.66), (ends[1] + .23, -.42, 1.56)], .026, 'iron'); lantern(t, (ends[1] + .23, -.42, 1.17), .8)
    for y in (-.42, .4): t.tube([(ends[0] + .1, y, .52), (-1.9, y * .92, .6), (-2.62, y * .86, .82)], .045, 'oakL')
    donkey(t, (-2.13, 0, 0)); return t.done(g)

# ── The scenes ──
farm = lambda **f: lambda g: hero(color='farm', **f)
_sack = lambda b: sack(b, (0, -.8, .0), .64, 0, 'patch')
def sun(g, at, r, m='sun', rays=12, spread=360, start=0):
    c = Group(at); c.rod((0, 0, 0), r, .1, m, (90, 0, 0), .04, seg=72)
    for k in range(rays): a = math.radians(start + spread * k / (rays - (spread < 360))); q = Group((math.cos(a) * r * 1.34, 0, math.sin(a) * r * 1.34), 0, 1, (0, 90 - math.degrees(a))); q.box((0, 0, 0), (r * .16, .08, r * (.3 if k % 2 else .42)), 'ray' if m == 'sun' else m, r * .06); q.done(c)
    return c.done(g)
def cloud(g, at, size=1, m='cloudL'):
    c = Group(at, 0, size); [c.ball((x, y, z), r, m) for x, y, z, r in ((-.42, 0, 0, .24), (-.12, .02, .12, .34), (.25, 0, .06, .28), (.5, 0, -.03, .19), (.05, -.05, -.06, .26))]; return c.done(g)
def signpost(g, at, size=1):
    c = Group(at, 0, size); c.box((0, 0, .75), (.13, .13, 1.5), 'oakD', .03); c.ball((0, 0, 1.52), .1, 'oakDD')
    for z, s, t, m in ((1.24, 1, -7, 'oakL'), (.88, -1, 8, 'oak')): p = Group((s * .16, -.08, z), 0, 1, (0, t)); board(p, [(-s * .46, -.13), (s * .3, -.13), (s * .5, 0), (s * .3, .13), (-s * .46, .13)], -.03, .07, m, .015); [p.ball((-s * .38, -.04, q), .022, 'iron') for q in (-.07, .07)]; p.done(c)
    return c.done(g)
def map_(b, at, size=1, tilt=(0, 0)):
    """A map of the farm, the right way round for nobody: its house has its roof underneath."""
    c = Group(at, 0, size, tilt)
    for k in range(3): p = Group(((k - 1) * .325, .02 * (k % 2), 0), (12, -12, 12)[k]); p.box((0, 0, 0), (.335, .02, .74), 'cream' if k % 2 else 'creamD', .006); p.done(c)
    y = -.07; board(c, [(.12, .06), (.36, .06), (.36, .24), (.12, .24)], y, .03, 'barn', .004); board(c, [(.07, .07), (.41, .07), (.24, -.08)], y - .004, .034, 'roof', .004); c.box((.24, y - .004, .19), (.07, .02, .1), 'cream', 0)
    c.tube([(-.3, y, -.1), (-.24, y, -.26), (-.04, y, -.2), (.04, y, .0), (.14, y, .12)], .026, 'ink2'); [c.box((-.34, y, .03), (.17, .03, .05), 'patch', .006, (0, r, 0)) for r in (45, -45)]; [c.ball((.3 + d, y, -.24), (.05, .02, .05), 'leaf') for d in (-.05, .05)]; return c.done(b)
def splash(g): # no sun: theme.css puts the sun behind it by day and the moon by night, so one picture is right in both
    lantern(g, (-2.06, -.12, .04), 1.15); b = Group((.55, .5, 0), 0, 1.02); barn(b); bale(b, (.1, .64, 0), (.92, .24, .42)); bale(b, (-.08, .67, .42), (.8, .22, .36)); b.done(g)
    hero((-.88, -.3, 0), 16, .98, 'farm', arms=('hip', 'wave'), mood='happy'); bale(g, (1.5, -.3, 0), (.78, .5, .44), -8); basket(g, (.72, -.34, 0), .56, -4, False, False); sack(g, (-1.62, .1, 0), .62, 12); sunflower(g, (1.86, .35, 0), 1.25, .27, -6); cone_ = Group((1.44, -.32, .44)); pumpkin(cone_, (0, 0, 0), .2); cone_.done(g)
def lost(g):
    hero((-.98, 0, 0), 14, .98, 'farm', arms=((-.44, -.34, .92), (.6, -.5, .56)), mood='worry', askew=8, hold=lambda b: map_(b, (1.0, -.62, .3), 1.2, (-6, 6)))
    [g.ball((x, .1 + .1 * (k % 2), .0), (.32, .22, .09), 'soil') for k, x in enumerate((.42, .9, 1.38))]; signpost(g, (1.0, .36, 0), 1.02)
    for x, y, s in ((.56, -.0, .21), (1.42, -.06, .26)): pumpkin(g, (x, y, .02), s); leaf(g, (x + .16, y, .12), 10, 40, .32, .11, 'leaf'); leaf(g, (x - .16, y, .12), 170, 40, .3, .1, 'leafD')
def signed(root):
    g = Group((0, 0, 0), 0, 1.14); g.done(root); c = Group((-.02, .1, 0), -12); [c.box((0, y, z), (1.16, .07, .22), 'oakL' if z > .3 else 'oak', .02) for y in (-.4, .4) for z in (.14, .4)]; [c.box((s * .56, 0, z), (.07, .8, .22), 'oak', .02) for s in (-1, 1) for z in (.14, .4)]; [c.box((sx * .53, sy * .41, .27), (.12, .12, .56), 'oakD', .02) for sx in (-1, 1) for sy in (-1, 1)]; c.box((0, 0, .3), (1.05, .74, .3), 'oakDD', 0)
    [tomato(c, (x, y, .56), .19) for x, y in ((-.36, -.16), (-.02, -.2), (-.2, .12))]; [carrot(c, (.3 + k * .11, -.12 + k * .14, .72), (.1, .15, -1), .4, .1) for k in range(3)]; c.done(g)
    t = Group((.12, -.52, .4), -4, 1, (-6, 8)); board(t, [(-.36, -.34), (.36, -.34), (.36, .26), (.18, .46), (-.18, .46), (-.36, .26)], 0, .06, 'cream', .015); t.rod((0, -.01, .34), .05, .02, 'oakD', (90, 0, 0), 0); t.tube([(0, -.02, .34), (-.08, .04, .5), (-.2, .12, .56)], .022, 'burlapD'); mark(t, -.05, -.04, .25, 'green'); t.done(g)
def passed(g):
    sun(g, (0, .7, .78), .5, rays=11, spread=220, start=-20); c = Group((0, 0, 0), 0, .98); weave(c, 14); heap(c, 'tomato'); c.done(g); rosette(g, (0, -.55, .38), .56, badge=lambda c: tick(c, -.15, (-.15, .0), (-.04, -.11), (.16, .13), .055))
def failed(g): # one cloud, one bolt, one mark: an event's card shows it 60 pixels wide
    cloud(g, (.04, .2, 1.0), 1.36, 'cloud'); board(g, [(.2, .74), (.58, .74), (.38, .44), (.62, .44), (.12, -.04), (.26, .32), (.02, .32)], -.1, .14, 'bolt', .02)
    g.ball((.14, -.04, 0), (.36, .24, .09), 'soil'); m = Group((-.44, -.42, .44)); mark(m, 0, 0, .36, 'red'); m.done(g)
def cleared(g):
    for s in (-1, 1): post(g, s * .66, 1.1, .1)
    field_gate(g, (-.58, .0, .06), 1.12, .88, -58, True); [g.ball((x, .3, .0), (.3, .2, .07), 'leaf') for x in (-.66, .66)]; [spike(g, (x + d * .07, -.02, .0), (d * .3, -.2, 1), .24, .035, 'leafL' if d % 2 else 'leaf') for x in (-.7, .7) for d in (-2, -1, 1, 2)]
    padlock(g, (.66, -.16, .52), .86, -4, True)
def merged(g): # two stems, one flower
    for s, m in ((-1, 'leafD'), (1, 'leafL')): g.ball((s * .5, 0, 0), (.32, .24, .1), 'soil'); g.tube([(s * .5, 0, 0), (s * .5, 0, .34), (s * .1, -.02 * s, .42), (s * .045, -.02 * s, .74), (s * .02, 0, 1.0)], .085, m); leaf(g, (s * .47, -.03, .26), 90 - s * 90, 38, .44, .2, m, 1.0)
    sunflower_head(g, (0, -.1, 1.02), .52)
def ended(g):
    sun(g, (.12, .8, .5), .6, 'dusk', rays=9, spread=180); c = Group((-.12, .0, .47), 0, 1); c.rod((0, 0, 0), .46, .62, 'straw', (90, 0, -24), .05, seg=48)
    f = Group((0, 0, 0), -24); [f.tube(R(r, 24, -.315), .022, 'strawD', True) for r in (.12, .23, .34)]; [f.tube(R(.468, 28, y), .02, 'patch', True) for y in (-.18, .18)]; f.done(c); c.done(g)
    g.ball((0, .5, -.02), (1.0, .3, .13), 'leafD'); sunflower(g, (.66, -.1, 0), .62, .17, -8)
SCENES = {
    'hero-happy': farm(turn=12, arms=((-1.08, -.26, 1.0), (1.08, -.26, 1.0)), mood='happy', bob=.02, hop=.04, apart=.05), 'hero-wave': farm(turn=14, arms=('hip', 'wave')),
    'hero-worry': farm(turn=10, arms=((-.47, -.36, .86), (.47, -.36, .86)), mood='worry', lean=-3, askew=11, nod=4), 'hero-list': farm(turn=18, arms=('read', 'read'), nod=5, hold=lambda b: book(b, (0, -.72, .27), .84, (-26, 0))),
    'splash': (splash, (.1, 0, 1.17), 4.8, 18), 'lost': (lost, (.17, 0, .85), 4.3, 16), 'carry': farm(turn=42, step=.06, bob=.03, arms=('carry', 'carry'), hold=_sack, lean=3),
    'event-signed': signed, 'event-passed': (passed, (0, 0, .68), 2.3, 18), 'event-failed': failed, 'event-cleared': cleared, 'event-merged': merged, 'event-ended': (ended, (0, 0, .66), 2.35, 18),
}
