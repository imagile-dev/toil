"""The rest of Starship in 3D (#697): its live icons, the cargo shuttle the sprint fills, and its scenes. Everything is made of
what the floor is made of (floors/starship.py): pale hull, navy bands, and one amber lamp to say where to look. Every pod is
sealed, labelled and signed for, chiefly by the pod.
"""
import bpy, bmesh, math
from kit import *
import kit
from floors.starship import *

kit.HATS['crew'] = 0x3b7bf5 # the ship's own droid: a blue no agent wears, so it never reads as one of them
P = lambda at=(0, 0, 0), name='', turn=0, size=1, tilt=(0, 0): Group(at, turn, size, tilt, name)

# ── Shapes several of these need ──
if kit.LOW: # a live icon is full of small lamps and joints, and at 64 pixels nobody can count the sides of one
    _ball, _rod, _box = Group.ball, Group.rod, Group.box
    def _small(self, at, s, m, half=False):
        if half or max(s if isinstance(s, tuple) else (s,)) > .23: return _ball(self, at, s, m, half)
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1); bmesh.ops.scale(bm, vec=s if isinstance(s, tuple) else (s,) * 3, verts=bm.verts); o = self._o(bm); o.location = at; return self.add(o, m)
    Group.ball = _small; Group.box = lambda self, at, s, m, bev=.03, rot=(0, 0, 0): _box(self, at, s, m, bev if min(s) > .035 else 0, rot)
    Group.rod = lambda self, at, r, h, m, rot=(0, 0, 0), bev=.015, r2=None, seg=40: _rod(self, at, r, h, m, rot, bev, r2, 12 if r < .15 else 18 if r < .25 else 28)
def slab(g, at, pts, deep, m, bev, rot=(90, 0, 0)):
    """A flat shape cut from a slab with soft edges: a star, a fin, an arrow. It is drawn facing whoever is looking."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, z, 0)) for x, z in pts]); q = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, deep), verts=[v for v in q['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2 if kit.LOW else 4, profile=.5, affect='EDGES'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = g._o(bm); o.location = at; o.rotation_euler = [math.radians(v) for v in rot]; return g.add(o, M(m))
def star(g, at, r, deep, m): return slab(g, at, [(math.sin(a) * q, math.cos(a) * q) for a, q in ((math.pi * k / 5, r * (.52 if k % 2 else 1)) for k in range(10))], deep, m, min(r * .09, deep * .4))
def strokes(g, pts, r, m):
    """A line with round ends and round corners."""
    for p, q in zip(pts, pts[1:]): g.tube([p, q], r, M(m))
    for p in pts: g.ball(p, r, M(m))
def mark(g, at, s, look, m, rim='tick'):
    """The round badge: a tick or an exclamation mark, so colour is never the only thing saying it."""
    b = Group(at, 0, s); b.rod((0, 0, 0), .5, .12, M(rim), (90, 0, 0), .04, seg=72); b.rod((0, -.05, 0), .43, .1, M(m), (90, 0, 0), .03, seg=72)
    if look == 'tick': strokes(b, [(-.2, -.12, .01), (-.05, -.12, -.15), (.23, -.12, .16)], .07, 'tick')
    else: strokes(b, [(0, -.12, .25), (0, -.12, .0)], .072, 'tick'); b.ball((0, -.12, -.23), .08, M('tick'))
    return b.done(g)
def module(g, at, s, m, sides=1):
    """A cargo module: a soft-cornered box with a hatch, on as many sides as will be seen."""
    b = Group(at, 0, s); b.box((0, 0, .49), (.96, .96, .9), M(m), .16); b.box((0, 0, .93), (.62, .62, .1), M('hull'), .04)
    for a in range(sides): f = Group((0, 0, 0), 90 * a); f.box((0, -.46, .47), (.54, .08, .5), M('hull'), .08); f.box((0, -.5, .47), (.3, .04, .13), M('deep'), .04); f.done(b)
    return b.done(g)

# ── The live icons ──
def risk(g):
    pod(g, (-.24, .12, 0), .98, 'open'); s = P((.5, -.36, 0), 'sign', -6)
    puck(s, (0, 0, 0), .38, .15, M('midD'), .05); lathe(s, (0, 0, .13), [(.31, 0), (.31, .32), (.28, .45), (.19, .55), (0, .59)], M('lampRed')); strokes(s, [(0, -.32, .48), (0, -.33, .32)], .05, 'tick'); s.ball((0, -.32, .2), .055, M('tick')); s.done(g)
def blocked(g):
    pod(g, (0, .1, 0), 1.12, labels=()); c = P((0, .1, .52), 'chain'); lathe(c, (0, 0, -.15), [(.5, 0), (.56, .01), (.585, .05), (.585, .25), (.56, .29), (.5, .3)], M('amber'))
    for x in (-1, 1): c.box((x * .6, 0, 0), (.18, .36, .46), M('amber'), .07)
    c.done(g); l = P((0, -.56, .74), 'lock'); l.rod((0, 0, -.22), .3, .2, M('deep'), (90, 0, 0), .05); l.rod((0, -.085, -.22), .22, .12, M('lampA'), (90, 0, 0), .03); l.ball((0, -.15, -.17), (.07, .02, .07), M('deep')); l.box((0, -.15, -.28), (.07, .03, .17), M('deep'), .02); l.done(g)
def review(g):
    p = Group((-.2, .1, .66), 8, 1, (-12, 0)); p.box((0, 0, 0), (.96, .12, 1.3), M('midD'), .07); p.box((0, -.05, .02), (.8, .06, 1.08), M('sky'), .06)
    for i, (w, m) in enumerate(((.52, 'cyan'), (.6, 'tick'), (.4, 'tick'), (.54, 'tick'))): p.box((-.3 + w / 2, -.09, .37 - i * .22), (w, .03, .09), M(m), .02)
    p.done(g); c = P((.45, -.4, .36), 'clock', -6); c.rod((0, 0, 0), .36, .14, M('amber'), (90, 0, 0), .04); c.rod((0, -.065, 0), .28, .08, M('tick'), (90, 0, 0), .02); c.ball((0, 0, .4), .085, M('amber')) # the dial wears a moon
    h = P((0, -.12, 0), 'hand'); h.tube([(0, 0, 0), (0, 0, .19)], .034, M('deep')); h.done(c); c.tube([(0, -.12, 0), (.12, -.12, -.04)], .034, M('deep')); c.ball((0, -.12, 0), .05, M('deep')); c.done(g)
def rules(g):
    g.box((-.04, .05, .08), (1.14, 1.16, .16), M('hull'), .06, (0, 0, 8)); g.box((-.04, .05, .15), (.96, .98, .04), M('midD'), .02, (0, 0, 8)); [g.box((-.26, .36 - i * .22, .175), (.42, .1, .02), M('tick'), 0, (0, 0, 8)) for i in range(3)]
    m = P((.18, -.14, .175), 'mark', 12); m.rod((0, 0, 0), .37, .02, M('lampA'), bev=0); m.done(g); s = P((.22, -.12, .22), 'stamp', 0, 1.22, (0, 9))
    puck(s, (0, 0, 0), .29, .1, M('deep'), .03); puck(s, (0, 0, .09), .32, .14, M('hull'), .05); lathe(s, (0, 0, .22), [(.2, 0), (.11, .08), (.09, .2), (.13, .32), (.2, .4), (.23, .48), (.2, .57), (.1, .61), (0, .62)], M('amber')); s.done(g)
def ready(g):
    pod(g, (-.26, .12, 0), 1.0); c = P((.5, -.34, 0), 'cone'); puck(c, (0, 0, 0), .32, .13, M('midD'), .04); c.rod((0, 0, .22), .13, .24, M('mid'), bev=.02); puck(c, (0, 0, .32), .27, .11, M('midD'), .04); lathe(c, (0, 0, .41), [(.23, 0), (.245, .12), (.22, .24), (.13, .34), (0, .38)], M('lampA')); c.done(g)
def clear(g):
    t = P((0, 0, 0), 'cup')
    for x, m in ((-1, 'hat-crew'), (1, 'hat-crew')): t.box((x * .2, 0, 1.12), (.3, .07, .72), M(m), .03, (0, x * 20, 0)); t.box((x * .2, 0, 1.12), (.1, .085, .7), M('tick'), .02, (0, x * 20, 0))
    t.box((0, 0, 1.46), (.96, .14, .16), M('midD'), .05); t.rod((0, 0, .5), .5, .17, M('amber'), (90, 0, 0), .05); t.rod((0, 0, .5), .4, .24, M('lampA'), (90, 0, 0), .02); star(t, (0, .15, .5), .31, .3, 'tick'); t.done(g)
def summary(g):
    g.rod((0, 0, .6), .66, .24, M('hull'), (90, 0, 0), .07); g.rod((0, -.09, .6), .53, .12, M('sky'), (90, 0, 0), .02)
    for i, m in enumerate(('lampRed', 'lampA', 'lampA', 'cyan', 'cyan')): a = math.radians(205 - i * 57.5); g.box((math.cos(a) * .39, -.155, .6 + math.sin(a) * .39), (.24, .04, .13), M(m), .02, (0, 90 - math.degrees(a), 0))
    n = P((0, -.19, .6), 'needle', 0, 1, (0, 50)); n.tube([(0, 0, -.06), (0, 0, .33)], .048, M('tick')); n.ball((0, 0, .33), .048, M('tick')); n.ball((0, 0, 0), .105, M('hull')); n.done(g)
def backlog(g):
    for n, x, z, m in (('a', -.35, 0, 'midD'), ('b', .35, 0, 'midD'), ('c', 0, .67, 'amber')): p = P((x, 0, z), n); pod(p, (0, 0, 0), .69, band=m, labels=(0, 90, 180, 270) if n == 'c' else (0,)); p.done(g)
def team(g):
    for n, x, y, m, s, t in (('a', -.54, .35, 'claude', .84, -10), ('b', .54, .35, 'codex', .84, 10), ('c', 0, -.2, 'crew', .94, 0)):
        p = P((x, y, 0), n, t, s); lathe(p, (0, 0, 0), [(0, 0), (.32, .0), (.4, .06), (.43, .24), (.39, .5), (.26, .68), (0, .68)], M('hull'), squash=.9); lathe(p, (0, 0, 0), [(.33, -.01), (.415, .05), (.445, .2), (.42, .22)], M(f'hat-{m}'), squash=.92); head(p, .6, m, 'plain', False, 0, 0, 0, 0); p.done(g)
def bell(g):
    b = P((0, 0, 1.2), 'bell'); ring(b, (0, 0, .09), .11, .05, M('midD'), (90, 0)); lathe(b, (0, 0, -.9), [(.5, .0), (.58, .015), (.6, .07), (.57, .13), (.49, .2), (.44, .3), (.42, .5), (.39, .64), (.32, .77), (.21, .86), (.1, .9), (0, .91)], M('amber'), 30); lathe(b, (0, 0, -.62), [(.42, 0), (.465, .02), (.455, .12), (.4, .14)], M('midD'), 30)
    c = P((0, 0, -.86), 'clap'); c.ball((0, 0, -.1), .17, M('cyan')); c.done(b); b.done(g)
def plug(g):
    g.box((.62, .06, .56), (.26, 1.0, 1.12), M('hull'), .1); g.rod((.48, .06, .56), .46, .12, M('midD'), (0, 90, 0), .04); g.rod((.41, .06, .56), .34, .08, M('cyan'), (0, 90, 0), .02)
    p = P((-.02, .06, .56), 'plug'); p.rod((.14, 0, 0), .3, .28, M('tick'), (0, 90, 0), .05); p.rod((-.1, 0, 0), .46, .26, M('hat-crew'), (0, 90, 0), .08); p.rod((-.3, 0, 0), .34, .2, M('amber'), (0, 90, 0), .06)
    p.tube([(-.36, 0, 0), (-.6, 0, .0), (-.66, 0, -.14), (-.62, 0, -.46)], .16, M('midD')); p.done(g)
def projects(g):
    for n, x, z, m in (('a', -.36, 0, 'hat-crew'), ('b', .36, 0, 'amber'), ('c', 0, .7, 'midD')): p = P((x, 0, z), n, 0); module(p, (0, 0, 0), .69, m, 4 if n == 'c' else 1); p.done(g)
def paint(g):
    g.box((0, .2, .52), (1.36, .14, 1.1), M('hull'), .07); [g.ball((x, .13, z), .045, M('mid')) for x in (-.58, .58) for z in (.1, .94)]; s = P((-.16, .12, .96), 'stripe'); s.box((0, 0, -.42), (.62, .05, .84), M('hat-crew'), .015); s.done(g)
    r = P((-.16, -.02, .26), 'roller'); r.rod((0, 0, 0), .16, .7, M('amber'), (0, 90, 0), .04); strokes(r, [(.42, 0, 0), (.6, -.1, .0), (.6, -.2, -.3)], .055, 'midD'); r.rod((.38, 0, 0), .1, .1, M('midD'), (0, 90, 0), .02); r.ball((.6, -.1, 0), .1, M('midD')); r.rod((.6, -.23, -.4), .1, .32, M('midD'), (0, 0, 0), .04); r.done(g)
def agent(g):
    b = P((0, 0, 0), 'body'); h = hero('crew', 14, arms=('down', 'wave')); h.o.parent = b.o; b.done(g)
ICONS = dict(risk=risk, blocked=blocked, review=review, rules=rules, ready=ready, clear=clear, summary=summary, backlog=backlog, team=team, bell=bell, plug=plug, projects=projects, paint=paint, agent=agent)

# ── The cargo shuttle ──
# Its outline along x: where, the middle's height, half its depth, half its height. Everything on the hull is laid on this.
HULL = [(-3.04, .82, .02, .02), (-3.02, .82, .19, .17), (-2.94, .83, .34, .31), (-2.76, .87, .48, .46), (-2.46, .95, .59, .62), (-2.05, 1.07, .65, .77), (-1.6, 1.15, .68, .87), (-1.3, 1.17, .68, .89), (2.15, 1.17, .68, .89)]
def at_x(x):
    i = max(0, min(len(HULL) - 2, next((k for k in range(len(HULL) - 1) if x <= HULL[k + 1][0]), len(HULL) - 2))); a, b = HULL[i], HULL[i + 1]; u = (x - a[0]) / (b[0] - a[0]); h = b[0] - a[0]
    def slope(k, j): p, q = HULL[max(0, k - 1)], HULL[min(len(HULL) - 1, k + 1)]; return (q[j] - p[j]) / (q[0] - p[0])
    return [(2 * u ** 3 - 3 * u ** 2 + 1) * a[j] + (u ** 3 - 2 * u ** 2 + u) * h * slope(i, j) + (3 * u ** 2 - 2 * u ** 3) * b[j] + (u ** 3 - u ** 2) * h * slope(i + 1, j) for j in (1, 2, 3)]
def on_hull(x, a, lift=0):
    """A point on the hull: `a` is how far round, in degrees, from the side that faces us, up over the roof."""
    z, d, h = at_x(x); c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); e = 2 / 3.2
    return (x, -(d + lift) * math.copysign(abs(c) ** e, c), z + (h + lift) * math.copysign(abs(s) ** e, s))
def tube_of(g, xs, m, lift=0, keep=None):
    """A length of hull. `keep` is ('up' or 'down', a height): what is on the other side of it is cut away and capped."""
    bm = bmesh.new(); N = 64; rows = [[bm.verts.new(on_hull(x, 360 * k / N, lift)) for k in range(N)] for x in xs]
    for p, q in zip(rows, rows[1:]): [bm.faces.new([p[k], q[k], q[(k + 1) % N], p[(k + 1) % N]]) for k in range(N)]
    bm.faces.new(rows[0]); bm.faces.new(rows[-1])
    if keep: up = keep[0] == 'up'; cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, keep[1]), plane_no=(0, 0, -1 if up else 1), clear_outer=True); bmesh.ops.holes_fill(bm, edges=[e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return g.add(g._o(bm), M(m))
def on_side(g, x, a, w, h, m, lift, n=3, slant=0):
    """A rounded shape laid on the hull, bending as it does: a window, its rim, a stripe."""
    bm = bmesh.new(); N, K = 56, 7; rows = [[bm.verts.new(on_hull(x, a, lift))]]
    for k in range(1, K + 1):
        q = min(1, k / (K - 1)); up = lift if k < K else -.02; row = []
        for t in (2 * math.pi * i / N for i in range(N)): c, s = math.cos(t), math.sin(t); u = q * math.copysign(abs(c) ** (2 / n), c); v = q * math.copysign(abs(s) ** (2 / n), s); row.append(bm.verts.new(on_hull(x + u * w + v * slant, a + v * h, up)))
        rows.append(row)
    for lo, hi in zip(rows, rows[1:]):
        for i in range(N): j = (i + 1) % N; bm.faces.new([lo[0], hi[i], hi[j]] if len(lo) == 1 else [lo[i], hi[i], hi[j], lo[j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return g.add(g._o(bm), M(m))

DECK, SHELF = .45, 1.09
def vehicle(g):
    """The cargo shuttle, landed, its side open: five places on the deck and five on the shelf, each with a pad that is dark until
    something stands on it, so what is lit is what is done."""
    run = [-1.5, 2.1]
    tube_of(g, [-3.04 + 1.6 * (k / 28) ** 1.5 for k in range(29)], 'hull'); tube_of(g, [-3.04 + .42 * (k / 14) ** 1.5 for k in range(15)], 'hat-crew', .012) # the nose, and its cap
    tube_of(g, run, 'hull', 0, ('up', 1.86)); tube_of(g, run, 'midD', 0, ('down', DECK))
    for x in (-1.46, 2.08): tube_of(g, [x - .07, x - .05, x + .05, x + .07], 'mid', .025)
    g.box((.3, .5, 1.17), (3.5, .1, 1.5), M('sky'), .02); [g.box((.31 + (i - 1.5) * .68, .43, 1.17), (.07, .06, 1.44), M('midD'), .02) for i in range(4)]; g.box((.3, .4, 1.8), (3.3, .1, .06), M('cyan'), .02)
    g.box((.31, .1, SHELF - .035), (3.44, .8, .07), M('mid'), .025)
    for i in range(5):
        x = -1.05 + i * .68
        for z in (DECK, SHELF): puck(g, (x, -.06, z - .01), .27, .03, M('deep'), .01)
    # the nose: a dark window, and a stripe that runs the length of her
    on_side(g, -2.2, 31, .42, 25, 'mid', .02, 3, .1); on_side(g, -2.2, 31, .36, 19.5, 'face', .035, 3, .08); on_side(g, -2.34, 38, .035, 9, 'shine', .042, 2.4, .1); on_side(g, -2.23, 38, .015, 9, 'shine', .042, 2.4, .1)
    on_side(g, -2.05, -20, .46, 5, 'amber', .02, 5)
    on_side(g, .3, 54, 1.66, 3.4, 'hat-crew', .015, 8); on_side(g, .3, -46, 1.6, 2.6, 'lampA', .015, 8)
    # aft: a swept fin, a stub of wing, and the engine, off, with its pilot light on
    slab(g, (0, .07, 0), [(.95, 1.96), (2.12, 1.96), (2.3, 2.5), (1.86, 2.5)], .14, 'hat-crew', .05); slab(g, (0, .085, 0), [(1.72, 2.29), (2.23, 2.29), (2.26, 2.38), (1.79, 2.38)], .17, 'tick', .01)
    for y in (-1, 1): slab(g, (0, 0, .4 if y > 0 else .31), [(.7, .5), (1.95, .5), (2.2, 1.16), (1.62, 1.16)], .09, 'hat-crew', .035, (0 if y > 0 else 180, 0, 0))
    e = Group((2.12, 0, 1.12), 0, 1, (0, 90)); lathe(e, (0, 0, 0), [(0, 0), (.5, 0), (.5, .07), (.34, .1), (.33, .15), (.4, .22), (.5, .28), (.53, .3), (.53, .33), (.48, .33), (0, .27)], M('midD')); ring(e, (0, 0, .125), .36, .04, M('cyan')); e.done(g)
    for x in (-2.0, -.6, 1.5):
        for y in (-.36, .36): g.tube([(x, y, .4), (x, y * 1.15, .1)], .07, M('mid')); puck(g, (x, y * 1.2, 0), .19, .09, M('midD'), .035)
def load(g, i):
    """One of the ten: five on the deck, five on the shelf, every third with an amber band, so a full hold has some life in it. It
    brings its light with it: the pad under it and the wall behind."""
    x, z = -1.05 + (i % 5) * .68, DECK if i < 5 else SHELF; puck(g, (x, -.06, z - .005), .325, .035, M('cyan'), .01); g.box((x, .435, z + .32), (.6, .03, .56), M('cyan'), .012)
    pod(g, (-1.05 + (i % 5) * .68, -.06, (DECK if i < 5 else SHELF) + .02), .61, turn=(i * 37 % 13) - 6, band='amber' if i % 3 == 1 else None)

# ── The scenes ──
def bridge(g):
    """The splash: the droid throws the big switch, and the bridge comes on."""
    puck(g, (.15, .1, -.02), 1.9, .16, M('hullD'), .06); ring(g, (.15, .1, .13), 1.76, .03, M('cyan'))
    s = Group((.62, .95, .12)); s.box((0, 0, 1.3), (2.1, .2, 1.36), M('hull'), .19); s.box((0, -.1, 1.3), (1.86, .06, 1.12), M('sky'), .14); s.box((-.6, .05, .4), (.2, .2, .7), M('midD'), .05); s.box((.6, .05, .4), (.2, .2, .7), M('midD'), .05)
    s.ball((.36, -.14, 1.36), (.32, .04, .32), M('planet')); s.ball((.28, -.165, 1.45), (.17, .025, .13), M('planetL')); ring(s, (.36, -.16, 1.36), .46, .024, M('lampA'), (70, 14))
    for x, z, r in ((-.72, 1.68, .035), (-.4, 1.42, .025), (-.1, 1.7, .025), (-.68, 1.06, .025), (-.2, 1.02, .03), (.78, 1.02, .025), (.74, 1.7, .03)): s.ball((x, -.14, z), (r, .012, r), M('star'))
    s.done(g); d = Group((.95, .1, .12), -8); d.box((0, 0, .3), (1.3, .5, .6), M('midD'), .1); t = Group((0, -.02, .64), 0, 1, (24, 0)); t.box((0, 0, 0), (1.44, .62, .14), M('hull'), .06); t.box((0, -.02, .065), (1.2, .4, .03), M('deep'), .02)
    for i, m in enumerate(('lampA', 'cyan', 'lampM', 'cyan', 'lampA', 'cyan', 'cyan', 'lampA')): t.box((-.42 + (i % 4) * .28, .07 - (i // 4) * .18, .085), (.17, .1, .04), M(m), .018)
    t.done(d); d.done(g)
    h = Group((-.78, -.15, .13)); hero('crew', 22, arms=('hip', 'up'), mood='happy').o.parent = h.o; h.done(g)
def adrift(g):
    """Nothing here: the droid floats past a signpost whose one lamp cannot decide."""
    h = Group((-.62, 0, .5), 0, .84, (6, -15)); hero('crew', 26, arms=((-.86, -.2, 1.02), (.9, -.24, 1.12)), mood='worry', gaze=10).o.parent = h.o; h.done(g)
    r = Group((1.2, .1, 0)); r.ball((0, 0, .02), (.62, .5, .3), M('moon'), True); r.ball((-.26, -.3, .16), (.12, .08, .05), M('moonL')); r.ball((.3, -.2, .2), (.09, .07, .04), M('moonL')); r.rod((0, 0, .85), .06, 1.3, M('midD'), bev=.02)
    for z, x, t, m in ((1.32, .12, 6, 'hull'), (.95, -.1, -8, 'amber')):
        a = Group((x, -.08, z), t, 1, (0, -4 if x > 0 else 5)); k = 1 if x > 0 else -1; slab(a, (0, .1, 0), [(u * k, v) for u, v in ((-.45, -.15), (.36, -.15), (.56, 0), (.36, .15), (-.45, .15))], .1, m, .03)
        for i in range(3): a.ball(((-.22 + i * .2) * k, -.005, 0), (.04, .02, .04), M('midD'))
        a.done(r)
    puck(r, (0, 0, 1.5), .13, .07, M('midD'), .02); lathe(r, (0, 0, 1.56), [(.11, 0), (.12, .08), (.105, .15), (.06, .19), (0, .2)], M('lampA')); r.done(g)
def carry(g): hero('crew', 40, step=.05, arms=('carry', 'carry'), hold=lambda b: pod(b, (0, -.82, .3), .56), lean=3, gaze=-12)

def signed(g):
    """The captain's seal, on a pad that leans back to show it."""
    p = Group((-.06, .1, .7), 10, 1, (-12, 0)); p.box((0, 0, 0), (1.06, .14, 1.32), M('midD'), .08); p.box((0, -.055, .02), (.88, .07, 1.1), M('sky'), .06)
    for i, w in enumerate((.56, .66, .4)): p.box((-.33 + w / 2, -.1, .4 - i * .2), (w, .03, .09), M('cyan' if i == 0 else 'tick'), .02)
    p.done(g)
    for x in (-1, 1): g.box((.36 + x * .12, -.3, .14), (.2, .06, .46), M('hat-crew'), .02, (0, x * 14, 0))
    mark(g, (.36, -.36, .5), .76, 'tick', 'leaf', 'amber')
def passed(g):
    """The scanner's ring, all green, with its answer in the middle."""
    g.box((0, .1, .09), (1.3, .6, .18), M('hull'), .08); r = Group((0, .1, .84), 0, 1, (90, 0)); n = 60; [r.tube([(math.cos(a) * q, math.sin(a) * q, 0) for a in (2 * math.pi * k / n for k in range(n))], w, M(m), True) for q, w, m in ((.64, .12, 'hull'), (.52, .03, 'lampM'))]; r.done(g)
    for a in (30, 90, 150, 215, 325): k = Group((math.cos(math.radians(a)) * .64, .06, .84 + math.sin(math.radians(a)) * .64), 0, 1, (0, 90 - a)); k.box((0, 0, 0), (.24, .3, .27), M('midD'), .06); k.ball((0, -.15, 0), (.05, .03, .05), M('lampM')); k.done(g)
    mark(g, (0, .02, .84), .92, 'tick', 'leaf')
def failed(g):
    """An engine coil gone dark and leaning, behind a red warning plate. The plate is the only three-cornered thing among the six, so it is known by its shape."""
    c = Group((-.3, .3, .02), 0, 1, (0, -13)); puck(c, (0, 0, 0), .42, .2, M('midD'), .06); puck(c, (0, 0, 1.0), .42, .2, M('midD'), .06); c.rod((0, 0, .6), .24, .84, M('deep'), bev=0); [ring(c, (0, 0, .3 + i * .16), .32, .05, M('steel2')) for i in range(5)]; c.done(g)
    def plate(r, y, deep, m): slab(g, (.14, y, .47), [(math.sin(a + t) * r * .3 + math.sin(a) * r * .7, math.cos(a + t) * r * .3 + math.cos(a) * r * .7) for a in (2 * math.pi * k / 3 for k in range(3)) for t in (math.radians(v) for v in range(-60, 61, 15))], deep, m, .03)
    plate(.84, -.36, .12, 'tick'); plate(.7, -.42, .12, 'red2'); strokes(g, [(.14, -.55, .72), (.14, -.55, .44)], .075, 'tick'); g.ball((.14, -.55, .23), .085, M('tick'))
def cleared(g):
    """The airlock, open, and what was stuck behind it on its way out."""
    a = Group((0, 0, 0), 12, .66); airlock(a); a.box((0, .72, .03), (2.0, 1.0, .12), M('midD'), .05); a.box((0, .21, .03), (1.5, .03, .05), M('lampM'), .012); pod(a, (0, .46, .1), 1.05); a.done(g)
def merged(g):
    """Two modules, a blue and an amber, nose to nose, and the light on the seam that says they hold. Each is one colour all over, so what is seen is two halves of one thing."""
    b = Group((0, 0, .62), 14)
    for s, m in ((-1, 'hat-crew'), (1, 'amber')): b.rod((s * .56, 0, 0), .46, .74, M(m), (0, 90, 0), .13, seg=64); b.rod((s * .62, 0, 0), .475, .12, M('hull'), (0, 90, 0), .02, seg=64); b.rod((s * .16, 0, 0), .38, .12, M('hull'), (0, 90, 0), .03, seg=64); b.rod((s * .96, 0, 0), .28, .12, M('midD'), (0, 90, 0), .04, seg=64)
    b.rod((0, 0, 0), .5, .14, M('lampM'), (0, 90, 0), .03, seg=64); b.done(g)
def ended(g): v = Group((0, 0, 0), 20); vehicle(v); [load(v, i) for i in range(10)]; v.done(g)

SCENES = {
    'hero-happy': lambda g: hero('crew', 20, arms=('up', 'up'), mood='happy'), 'hero-wave': lambda g: hero('crew', 20, arms=('hip', 'wave'), cock=5),
    'hero-worry': lambda g: hero('crew', 18, arms=((-.6, -.34, 1.06), (.6, -.34, 1.06)), mood='worry', nod=5, cock=-5), 'hero-list': lambda g: hero('crew', 22, arms=('hold', 'hold'), nod=7, hold=lambda b: pad(b, (0, -.72, .6))),
    'splash': bridge, 'lost': adrift, 'carry': carry,
    'event-signed': signed, 'event-passed': passed, 'event-failed': failed, 'event-cleared': cleared, 'event-merged': merged, 'event-ended': (ended, (-.3, 0, 1.05), 5.7, 18),
}
