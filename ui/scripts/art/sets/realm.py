"""The rest of Realm in 3D (#697): its fourteen moving icons, the hoard wagon a sprint fills, and the owl at the door, at a loss and
at the end of the day. The hall, the owl and his furniture are the floor's (floors/realm.py); here he wears the house's own
oxblood and gold, since no agent is speaking. The wagon was requisitioned in triplicate and arrived as three wagons.
"""
from floors.realm import *
import kit

kit.HATS.update({'realm': 0x83203f, 'realmD': 0xdda22c})
kit.C.update({'hide': (0xc9925c, .85), 'hideD': (0x8f5c34, .85), 'horn': (0xf2e2bd, .5), 'night': (0x6f8fce, .8), 'nightD': (0x5574b4, .8), 'stitch': (0xfff3d6, .8), 'blade': (0xc3ccd9, .3), 'die': (0x2b2835, .32), 'die-face': (0x6e1729, .38), 'baize': (0x3d5588, .9), 'path': (0xcdbb95, .95), 'moss': (0x6f8a4e, .95)})
kit.GLOW.update({'glass-lit': (0xffc04a, .9), 'dawn': (0xffb648, .75), 'hoard': (0xffbf2e, .3), 'hoardL': (0xffd766, .3)})
P = lambda at=(0, 0, 0), name='', turn=0, size=1, tilt=(0, 0): Group(at, turn, size, tilt, name)
HOUSE, HOUSE_COVER = 'realm', 'hat-realm'
def ring(r, n=20, sy=1):
    """Points for a hoop. A closed curve is drawn inside its points, more so the fewer there are, so they are put out to meet it."""
    n = few(n, 9); r /= math.cos(math.pi / n); return [(math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r * sy) for i in range(n)]

# ── Corners, spent by size ──
# An icon is a hundred pixels across and all fourteen are one download, so there a feather or a stud gets as many corners as it can show.
_ball, _rod, _box, _tube = Group.ball, Group.rod, Group.box, Group.tube
def flat(o, corners):
    """Without a bevel a flat face borrows its neighbours' slope and shades like a pillow, so it is told that it is flat."""
    for f in o.data.polygons: f.use_smooth = f.use_smooth and len(f.vertices) < corners
    return o
def ball(self, at, s, m, half=False):
    if not kit.LOW: return _ball(self, at, s, m, half)
    size = sorted(s if isinstance(s, tuple) else (s,) * 3)[1]; n, k = next(q for top, q in ((.05, (6, 4)), (.1, (9, 5)), (.2, (11, 7)), (.34, (14, 9)), (9, (18, 12))) if size < top)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=k, radius=1)
    if half: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
    bmesh.ops.scale(bm, vec=s if isinstance(s, tuple) else (s,) * 3, verts=bm.verts); o = self._o(bm); o.location = at; return self.add(o, m)
def rod(self, at, r, h, m, rot=(0, 0, 0), bev=.015, r2=None, seg=40):
    if not kit.LOW: return _rod(self, at, r, h, m, rot, bev, r2, seg)
    big = max(r, r2 or 0); o = _rod(self, at, r, h, m, rot, bev if big > .13 else 0, r2, 8 if big < .05 else 10 if big < .09 else 14 if big < .18 else 16 if big < .3 else 20 if big < .45 else 28); return flat(o, 7) if big > .3 else o
def box(self, at, s, m, bev=.03, rot=(0, 0, 0)):
    if not kit.LOW: return _box(self, at, s, m, bev, rot)
    bev = 0 if min(s) < .09 or max(s) < .22 else bev; o = _box(self, at, s, m, bev, rot); return o if bev or max(s) < .3 else flat(o, 0)
def tube(self, pts, r, m, closed=False):
    o = _tube(self, pts, r, m, closed); o.data.bevel_resolution = 0 if kit.LOW and r < .03 else o.data.bevel_resolution; return o
Group.ball, Group.rod, Group.box, Group.tube = ball, rod, box, tube

# ── Things more than one picture needs ──
def press(g, at, turn=0, size=1, tilt=(0, 0)):
    """The house's seal: a brass face under a turned handle."""
    c = Group(at, turn, size, tilt); au = metal('gold'); c.rod((0, 0, .06), .27, .12, au, bev=.03); c.rod((0, 0, .15), .19, .08, au, bev=.02, r2=.13); turned(c, (0, 0, .18), [(.09, 0), (.085, .1), (.13, .2), (.17, .34), (.15, .47), (.07, .55), (0, .56)], 'oakD', 28); return c.done(g)
def wax(g, r=.3):
    """A pool of wax with the house's ring pressed in it, lying on the page."""
    n = few(48, 26); cut(g, (0, 0, 0), [(math.cos(2 * math.pi * i / n) * r * (1 + .06 * math.sin(14 * math.pi * i / n + 1)), math.sin(2 * math.pi * i / n) * r * (1 + .06 * math.sin(14 * math.pi * i / n + 1))) for i in range(n)], .05, 'wax', .02, (90, 0, 0)); g.tube([(x, y, .035) for x, y in ring(r * .62)], .025, 'ribbon', True); g.ball((0, 0, .03), (r * .26, r * .26, .03), 'ribbon')
def hourglass(g, at, s=1):
    c = Group(at, 0, s); au = metal('gold')
    for e in (-1, 1): c.rod((0, 0, e * .43), .31, .1, 'oakD', bev=.03); c.rod((0, 0, e * .365), .26, .045, au, bev=.012)
    for a in (30, 150, 270): c.rod((math.cos(math.radians(a)) * .235, math.sin(math.radians(a)) * .235, 0), .034, .74, 'oakL')
    turned(c, (0, 0, -.34), [(.19, 0), (.205, .1), (.15, .24), (.04, .34), (.15, .44), (.205, .58), (.19, .68)], clear('tin', .38), 14)
    for z, p in ((-.34, [(0, 0), (.17, .01), (.16, .1), (.07, .19), (0, .22)]), (.0, [(0, .02), (.07, .08), (.15, .19), (.15, .22), (0, .22)])): turned(c, (0, 0, z), p, 'sand', 12)
    return c.done(g)
def leaf(g, at, w, h, turn=0, tilt=(0, 0), lines=4, size=1):
    """A sheet of parchment hung between two rollers, with writing on it."""
    c = Group(at, turn, size, tilt); c.box((0, 0, 0), (w, .04, h), 'parch', .01)
    for e in (-1, 1): c.rod((0, -.02, e * h / 2), .085, w + .06, 'parchD', (0, 90, 0), .02); [c.ball((s * (w / 2 + .08), -.02, e * h / 2), .075, metal('gold')) for s in (-1, 1)]
    for i in range(lines): c.box((0 if i < lines - 1 else -w * .12, -.028, h * .3 - i * h * .6 / max(1, lines - 1)), (w * (.7 if i < lines - 1 else .46), .016, h * .065), 'ink2', 0)
    return c.done(g)
def pennant(g, at, h, w, m, turn=0, mark=None):
    """A pole with one pointed flag, its fly towards +x, and an exclamation mark on it, in a colour of its own."""
    c = Group(at, turn); c.rod((0, 0, h / 2), .038, h, 'oakL'); c.ball((0, 0, h + .03), .07, metal('gold')); k = w * .82
    cut(c, (0, -.01, h - .06), [(0, 0), (w, -k / 2), (0, -k)], .055, m, .02)
    if mark: x, z = w * .3, h - .06 - k / 2; c.tube([(x, -.05, z - .04 * k), (x, -.05, z + .22 * k)], .062 * k, mark); c.ball((x, -.05, z - .2 * k), .066 * k, mark)
    return c.done(g)
def padlocked(g, at, s=1, turn=0, tilt=(0, 0)):
    c = Group(at, turn, s, tilt); padlock(c, (0, 0, 0), 1); return c.done(g)
def arch(g, w, z, rise, y, d, stones=9, t=.36, base=0):
    """An arch of cut stones on two piers: `w` is half its opening, `z` where it springs from."""
    for s in (-1, 1): blocks(g, s * (w + t / 2) - t / 2, s * (w + t / 2) + t / 2, base, z - .06, y, d, t, .27); g.box((s * (w + t / 2), y, z - .02), (t + .08, d + .08, .09), 'stoneL', .03)
    step = 180 / stones
    for i in range(stones): ends = [math.radians(step * i + v) for v in (.5, step * .35, step * .65, step - .5)]; key = i == stones // 2; cut(g, (0, y, z + .02), [(math.cos(a) * (w + t + .02), math.sin(a) * (rise + t * .95)) for a in ends] + [(math.cos(a) * w, math.sin(a) * rise) for a in ends[::-1]], d + (.06 if key else 0), 'stoneL' if key else ('stone', 'stoneD', 'stone', 'stoneL')[i % 4], .03)
def opening(w, z, rise, k=1): return [(-w * k, 0), (w * k, 0), (w * k, z), *[(x * w * k, z + q * rise * k) for x, q in arc(1, 0, 180, 20)], (-w * k, z)]
def lantern(g, at, s=1):
    c = Group(at, 0, s); fe = metal('iron'); c.rod((0, 0, 0), .13, .05, fe, bev=.015); c.rod((0, 0, .15), .1, .26, 'glass-lit', bev=.02); c.rod((0, 0, .31), .15, .09, fe, r2=.05, bev=.015)
    for a in range(4): x, y = math.cos(math.pi / 4 + a * math.pi / 2) * .115, math.sin(math.pi / 4 + a * math.pi / 2) * .115; c.rod((x, y, .15), .014, .28, fe, bev=0)
    c.tube([(math.cos(a) * .07, 0, .39 + math.sin(a) * .07) for a in [2 * math.pi * i / 12 for i in range(12)]], .014, fe, True); return c.done(g)
def torch(b, at, d, s=1):
    c = Group(at, 0, s); c.rod((0, 0, .08), .042, .66, 'oakD', r2=.055); c.rod((0, 0, .42), .085, .13, metal('iron'), r2=.1, bev=.02); flame(c, (0, 0, .46), 1.35); c.done(b); return along(c.o, d)

# ── The live icons: one silhouette, two colours and an accent, and the parts moves.ts pushes ──
def adopt(p, make):
    """The owl is made on the root, as every picture wants him; an icon needs him inside the part that moves."""
    had = {o.name for o in bpy.data.objects}; make(); [setattr(o, 'parent', p.o) for o in bpy.data.objects if o.name not in had and o.parent is None]
def owlet(p, color):
    """The owl at the size of a full stop: hood, cape, face, eyes, beak."""
    m, dk = f'hat-{color}', f'hat-{color}D'; turned(p, (0, 0, 0), [(0, 0), (.36, .01), (.4, .06), (.33, .32), (.24, .52)], m, 14, .85); p.tube([(x, y * .85, .06) for x, y in ring(.4)], .04, dk, True); cut(p, (0, -.27, .3), [(-.13, .16), (.13, .16), (.17, -.2), (-.17, -.2)], .12, 'belly', .05, (12, 0, 0))
    p.ball((0, .03, .74), (.4, .37, .36), m); p.ball((0, -.13, .72), (.33, .25, .27), 'owlD')
    for s in (-1, 1):
        p.ball((s * .14, -.29, .73), (.18, .11, .19), 'face'); p.ball((s * .135, -.37, .74), (.125, .05, .13), 'iris'); p.ball((s * .13, -.41, .74), (.085, .03, .09), 'pupil'); p.ball((s * .13 + .025, -.437, .775), (.028, .012, .03), 'white')
        o = p.ball((s * .29, .02, 1.07), (.085, .065, .17), 'owlD'); o.rotation_euler = (0, math.radians(s * 28), 0)
    p.rod((0, -.42, .65), .07, .16, 'beak', (138, 0, 0), .015, .012, 14)
# Icons side by side on a row are read as one set, so each fills its square from top to bottom, and the house's books are wine and gold.
def i_risk(g): tome(g, (-.1, .1, .5), 1.0, 8, (62, 0), HOUSE_COVER); s = P((.2, -.32, 0), 'sign', -4); pennant(s, (0, 0, 0), 1.72, .74, metal('gold'), 0, HOUSE_COVER); s.done(g)
def i_blocked(g):
    b = Group((0, .1, 0), -16); chest(b, (0, 0, 0), 1.3, 0, done=False, trim='ironL'); b.done(g); c = P((0, .1, 0), 'chain', -16); chain(c, (-.62, -.55, .98), (.62, -.55, .1), 6); chain(c, (.62, -.58, .98), (-.62, -.58, .1), 6); c.done(g)
    l = P((-.16, -.6, .86), 'lock', -16); padlock(l, (0, 0, -.33), 1.12); l.done(g)
def i_review(g): leaf(g, (-.2, .14, .72), .86, 1.2, 12, (-8, 0), 5); c = P((.46, -.42, .47), 'clock', -6); h = P((0, 0, 0), 'hand'); hourglass(h, (0, 0, 0), .98); h.done(c); c.done(g)
def i_rules(g):
    p = Group((-.06, .1, .28), 8, 1, (24, 0)); p.box((0, 0, 0), (1.3, 1.2, .08), 'parchD', .02); p.box((0, 0, .035), (1.2, 1.1, .05), 'parch', .01); [p.box((-.24, .42 - i * .19, .065), (.58, .085, .014), 'ink2', 0) for i in range(5)]; p.done(g)
    m = P((.3, -.1, .27), 'mark', 12, 1.35, (24, 0)); wax(m); m.done(g); s = P((.34, -.12, .33), 'stamp', 20, 1.75, (4, 8)); press(s, (0, 0, 0)); s.done(g)
def shut(g, at, turn):
    """A closed book lying flat, its page edges to the front."""
    c = Group(at, turn); c.box((.02, 0, .165), (1.12, .78, .2), 'parch', .02); [c.box((0, 0, z), (1.24, .9, .075), HOUSE_COVER, .03) for z in (.04, .29)]; c.rod((-.6, 0, .165), .16, .9, HOUSE_COVER, (90, 0, 0), .03); [c.box((.02, -.392, z), (1.08, .01, .014), 'parchD', 0) for z in (.13, .2)]
    for x in (-.52, .52): c.box((x, -.36, .29), (.16, .16, .095), metal('gold'), .02)
    return c.done(g)
def i_ready(g): shut(g, (0, .06, 0), 14); c = P((0, .02, .33), 'cone'); candle(c, (0, 0, 0), .56, .17); c.done(g)
def i_clear(g):
    c = P((0, 0, 0), 'cup'); au = metal('gold'); turned(c, (0, 0, 0), [(0, 0), (.36, .0), (.38, .05), (.3, .11), (.1, .17), (.07, .3), (.14, .38), (.07, .46), (.1, .53)], au, 24); turned(c, (0, 0, .5), [(.08, 0), (.3, .1), (.42, .3), (.42, .56), (.45, .68), (.4, .68), (.36, .5), (0, .44)], au, 24)
    c.rod((0, 0, 1.12), .385, .03, 'velvetD', bev=0); [c.ball((math.sin(a) * .42, -math.cos(a) * .42, .86), (.1, .1, .11), ('potB', 'gem', 'potP')[i % 3]) for i, a in enumerate(math.pi * k / 3 for k in range(6))]; c.done(g)
def i_summary(g):
    au = metal('gold'); g.rod((0, 0, .6), .62, .14, au, (90, 0, 0), .04); g.rod((0, -.04, .6), .52, .12, 'coverB', (90, 0, 0), .015); g.tube([(math.cos(a) * .13, 0, 1.3 + math.sin(a) * .13) for a in [2 * math.pi * i / 12 for i in range(12)]], .04, au, True); g.box((0, 0, 1.2), (.17, .12, .1), au, .03)
    for i in range(12): a = math.radians(i * 30); g.box((math.cos(a) * .435, -.11, .6 + math.sin(a) * .435), (.09 if i % 3 else .13, .03, .045 if i % 3 else .075), 'parch' if i % 3 else 'coin', 0, (0, -math.degrees(a), 0))
    g.tube([(-.07 + x * .8, -.115, .6 + .06 + z * .8) for x, z in ring(.3)], .022, au, True)
    n = P((0, -.16, .6), 'needle', 0, 1, (0, 42)); cut(n, (0, 0, 0), [(-.075, 0), (0, .4), (.075, 0), (0, -.24)], .06, 'stitch', .012); n.ball((0, -.03, 0), (.1, .05, .1), au); n.done(g)
def i_backlog(g): # a tub of scrolls: each goes up and round on its own middle, so it looks the same from every quarter
    turned(g, (0, 0, 0), [(0, 0), (.5, .0), (.54, .3), (.6, .62), (.54, .62), (.48, .5), (0, .48)], 'oak', 24); [g.tube([(x, y, z) for x, y in ring(r)], .045, metal('ironL'), True) for r, z in ((.525, .14), (.585, .5))]
    for n, x, y, h, r in (('a', -.31, -.04, .92, .185), ('b', .31, -.06, .84, .185), ('c', 0, .14, 1.28, .215)):
        p = P((x, y, .1), n); p.rod((0, 0, h / 2), r, h, 'parch', bev=.02); [p.rod((0, 0, h + .004 * k), r * q, .02, m, bev=0) for k, (q, m) in enumerate(((.8, 'curl'), (.62, 'parch'), (.4, 'curl'), (.2, 'parch')))]; p.rod((0, 0, h - .22), r * 1.06, .11, 'ribbon', bev=.015); p.done(g)
def i_team(g):
    for n, x, y, m, s in (('a', -.45, .25, 'codex', .86), ('b', .45, .25, 'copilot', .86), ('c', 0, -.15, 'claude', 1.05)): p = P((x, y, 0), n, 0, s); owlet(p, m); p.done(g)
def i_bell(g):
    b = P((0, 0, 1.5), 'bell'); au = metal('gold'); turned(b, (0, 0, -.62), [(.05, 0), (.075, .08), (.11, .24), (.1, .42), (.13, .54), (.07, .62), (0, .63)], 'oakD', 18); b.rod((0, 0, -.62), .1, .08, au, bev=.02)
    turned(b, (0, 0, -1.34), [(.56, 0), (.55, .05), (.43, .16), (.37, .38), (.33, .54), (.2, .68), (0, .7)], au, 28); b.rod((0, 0, -1.33), .56, .07, au, bev=.03); b.tube([(x, y, -1.12) for x, y in ring(.43)], .025, 'coinD', True); c = P((0, 0, -1.34), 'clap'); c.ball((0, 0, -.04), .14, metal('ironL')); c.done(b); b.done(g)
def i_plug(g):
    fe = metal('ironL'); au = metal('gold'); g.box((.46, .05, .44), (.74, .46, .88), fe, .09); g.tube([(.2, .05, .86), (.2, .05, 1.1), (.3, .05, 1.26), (.46, .05, 1.32), (.62, .05, 1.26), (.72, .05, 1.1), (.72, .05, .86)], .08, 'steel'); g.box((.46, -.18, .44), (.52, .05, .64), au, .03); g.box((.09, .03, .46), (.05, .28, .42), 'soot', .01)
    p = P((-.12, -.02, .5), 'plug'); p.rod((-.14, 0, 0), .075, .5, au, (0, 90, 0), .015); p.rod((-.3, 0, 0), .12, .08, au, (0, 90, 0), .025); p.tube([(-.6 + x, 0, z) for x, z in ring(.24)], .1, au, True); [p.box((-.05 + i * .15, 0, -.14), (.09, .08, .2 - .05 * i), au, .015) for i in (0, 1)]; p.done(g)
def keep(p, w, h, roof, m):
    """A round tower: the same from every side, so a quarter turn leaves it as it was."""
    p.rod((0, 0, h / 2), w, h, m, bev=.03); p.rod((0, 0, h), w * 1.18, .1, 'stoneL', bev=.025)
    for i in range(8): a = math.pi * i / 4 + .39; p.box((math.cos(a) * w * 1.05, math.sin(a) * w * 1.05, h + .1), (w * .3, w * .4, .13), 'stoneL', .015, (0, 0, math.degrees(a)))
    p.rod((0, 0, h + .1 + w * .75), w * .92, w * 1.5, roof, r2=.015, bev=.01, seg=20); p.ball((0, 0, h + .12 + w * 1.5), .055, metal('gold'))
    for i in range(4): a = math.pi * i / 2; p.box((math.sin(a) * w * .97, -math.cos(a) * w * .97, h * .62), (w * .36, .06, w * .62), 'soot', .02, (0, 0, math.degrees(a)))
def i_projects(g):
    g.rod((0, 0, .05), .82, .1, 'moss', bev=.035); [g.box((s * .33, -.2, .3), (.36, .16, .42), 'stone', .02) for s in (-1, 1)]
    for n, x, y, w, h, roof, m in (('a', -.52, -.12, .22, .56, 'coverB', 'stone'), ('b', .52, -.12, .22, .56, 'bookP', 'stone'), ('c', 0, .05, .28, .84, 'hat-realm', 'stoneL')): p = P((x, y, .08), n); keep(p, w, h, roof, m); p.done(g)
def i_paint(g):
    au = metal('gold'); g.box((0, .16, .62), (1.1, .07, 1.24), 'parchD', .03); g.box((0, .12, .62), (1.0, .04, 1.14), 'parch', .01); [g.box((.0, .095, z), (.92, .02, .035), au, 0) for z in (.1, 1.14)]; [g.box((x, .095, .62), (.035, .02, 1.06), au, 0) for x in (-.45, .45)]
    s = P((-.1, .085, 1.07), 'stripe'); s.box((0, 0, -.4), (.6, .03, .8), 'coverB', .01); cut(s, (0, -.02, -.4), [(0, .27), (.2, 0), (0, -.27), (-.2, 0)], .03, au, .01); s.done(g)
    r = P((-.02, -.1, .16), 'roller'); q = Group((0, 0, 0), 0, .98, (-10, 47)); q.rod((0, 0, .08), .014, .24, 'ink', r2=.055, bev=0); q.rod((0, 0, .22), .06, .08, au, bev=.015); q.tube([(0, 0, .2), (0, 0, .7), (.02, 0, 1.2)], .034, 'horn')
    for e in (-1, 1): cut(q, (0, 0, 0), [(e * a, z) for a, z in ((.012, .36), (.19, .5), (.25, .76), (.21, 1.0), (.08, 1.24), (.012, 1.28))], .06, 'bookT' if e < 0 else 'bookG', .015)
    q.done(r); r.done(g)
def i_agent(g): b = P((0, 0, 0), 'body'); adopt(b, lambda: hero((0, 0, 0), 12, .8, HOUSE, arms=('down', 'down'))); b.done(g)
ICONS = dict(risk=i_risk, blocked=i_blocked, review=i_review, rules=i_rules, ready=i_ready, clear=i_clear, summary=i_summary, backlog=i_backlog, team=i_team, bell=i_bell, plug=i_plug, projects=i_projects, paint=i_paint, agent=i_agent)

# ── The hoard wagon: two shelves for ten chests, and an ox who has seen the schedule ──
BED, SHELF = .675, 1.275
def wheel(t, x, y, r):
    fe = metal('iron'); q = [2 * math.pi * i / 28 for i in range(28)]; t.tube([(x + math.cos(a) * r * .93, y, r + math.sin(a) * r * .93) for a in q], r * .085, fe, True); t.tube([(x + math.cos(a) * r * .79, y, r + math.sin(a) * r * .79) for a in q], r * .13, 'oakL', True)
    for i in range(8): a = math.pi * i / 4 + .2; t.tube([(x, y, r), (x + math.cos(a) * r * .78, y, r + math.sin(a) * r * .78)], r * .075, 'oakL')
    t.rod((x, y, r), r * .27, .2, 'oakD', (90, 0, 0), .03); t.rod((x, y - .09, r), r * .19, .06, metal('gold'), (90, 0, 0), .02)
def ox(t, at):
    c = Group(at); c.ball((0, 0, .72), (.5, .36, .35), 'hide'); c.ball((-.26, 0, .82), (.28, .33, .32), 'hide')
    for x, y in ((-.28, -.19), (.28, -.19), (-.22, .19), (.32, .19)): c.rod((x, y, .3), .1, .42, 'hide', r2=.12, bev=.03); c.rod((x, y, .065), .115, .13, 'hideD', bev=.03)
    c.tube([(.47, 0, .82), (.58, 0, .7), (.57, 0, .5)], .03, 'hide'); c.ball((.57, 0, .45), (.06, .06, .1), 'hideD')
    n = few(20, 10); sheet(c, [[(x, math.cos(math.radians(a)) * -.385, .72 + math.sin(math.radians(a)) * .385) for a in [-8 + 196 * j / n for j in range(n + 1)]] for x in (-.02, .13, .28)], 'hat-realm', .035) # his blanket, in the house's colours
    for x in (-.02, .28): c.tube([(x, math.cos(math.radians(a)) * -.4, .72 + math.sin(math.radians(a)) * .4) for a in [-8 + 196 * j / n for j in range(n + 1)]], .024, metal('gold'))
    h = Group((-.52, -.04, 1.02), -48); h.ball((0, 0, 0), (.24, .24, .25), 'hide'); h.ball((0, -.2, -.1), (.185, .15, .135), 'horn'); [h.ball((s * .07, -.335, -.09), (.028, .02, .035), 'hideD') for s in (-1, 1)]; h.ball((0, -.06, .21), (.17, .17, .1), 'hideD')
    for s in (-1, 1): h.ball((s * .12, -.2, .06), (.05, .035, .06), 'pupil'); h.ball((s * .12 + .015, -.232, .085), (.016, .01, .018), 'white'); h.tube([(s * .18, 0, .15), (s * .36, 0, .19), (s * .38, -.02, .35)], .05, 'horn'); h.ball((s * .38, -.02, .36), (.05, .05, .1), 'horn'); o = h.ball((s * .29, .02, .02), (.12, .05, .065), 'hideD'); o.rotation_euler = (0, math.radians(s * 18), 0)
    h.done(c); c.tube([(-.4, -.36, .74), (-.36, -.24, 1.1), (-.34, 0, 1.2), (-.36, .24, 1.1), (-.4, .36, .74)], .05, 'oakD'); c.ball((-.4, -.36, .72), .07, metal('gold')); return c.done(t)
def vehicle(g):
    t = Group(); fe, au = metal('iron'), metal('gold'); x0, x1 = -1.5, 2.12; mid, w = (x0 + x1) / 2, x1 - x0
    t.box((mid, 0, BED - .075), (w + .16, 1.2, .15), 'oak', .035); t.box((mid, -.615, BED - .075), (w + .1, .03, .055), au, .01); t.box((mid, 0, BED - .2), (w - .3, .7, .12), 'oakD', .02)
    t.box((mid, .55, 1.32), (w, .07, 1.3), 'night', .02); [t.box((mid, .505, z), (w - .1, .02, .035), 'nightD', 0) for z in (.98, 1.62)] # the lining, dark and blue, so a chest is the bright thing on it
    for z in (.83, 1.43):
        for i in range(5): cut(t, (-1.05 + i * .68, .5, z), [(0, .1), (.065, 0), (0, -.1), (-.065, 0)], .03, au, .008)
    t.box((mid, .0, SHELF - .03), (w - .06, 1.06, .055), 'oakL', .015); t.box((mid, -.535, SHELF - .03), (w - .1, .02, .03), au, 0)
    for x in (x0 + .03, x1 - .03):
        t.box((x, .0, 1.32), (.07, 1.08, 1.3), 'oakD', .02)
        for y in (-.54, .54): t.box((x, y, 1.34), (.13, .13, 1.36), 'oak', .035); [t.box((x, y, z), (.155, .155, .07), au, .015) for z in (.76, SHELF - .03, 1.93)]
    # The canvas over it, stretched on gold hoops and sagging a little between them.
    hoops = 6; n = few(24, 10); L = w + .24; top = lambda x: 1 - .055 * math.sin(math.pi * ((x - x0 + .12) / L * hoops % 1)) ** 2
    sheet(t, [[(x, -math.cos(a) * .72 * top(x), 1.98 + math.sin(a) * .34 * top(x)) for a in [math.pi * j / n for j in range(n + 1)]] for x in [x0 - .12 + L * i / 48 for i in range(49)]], 'hat-realm', .04)
    for i in range(hoops + 1): x = x0 - .12 + L * i / hoops; t.tube([(x, -math.cos(a) * .735, 1.98 + math.sin(a) * .355) for a in [math.pi * j / n for j in range(n + 1)]], .032, au)
    m = 14
    for i in range(m): q = L / m; cut(t, (x0 - .12 + q * (i + .5), -.725, 1.98), [(-q / 2 + .004, .02), *[(-x, -z) for x, z in arc(q / 2 - .004, 0, 180, 12)], (q / 2 - .004, .02)], .04, 'parch' if i % 2 else 'hat-realm', .01)
    t.tube([(x0 - .14, -.735, 1.99), (x1 + .14, -.735, 1.99)], .032, au)
    # The driver's board, a lantern on its hook, and the shafts.
    t.box((x0 - .24, 0, BED - .06), (.42, 1.0, .09), 'oakL', .03); t.box((x0 - .2, 0, BED + .22), (.32, .9, .08), 'oakL', .03); t.box((x0 - .2, 0, BED + .1), (.22, .76, .2), 'oakD', .02)
    t.tube([(x0 - .03, -.58, 1.75), (x0 - .17, -.6, 1.86), (x0 - .3, -.6, 1.82), (x0 - .3, -.6, 1.7)], .026, fe); lantern(t, (x0 - .3, -.6, 1.23), 1.05)
    [t.tube([(x0 - .1, s * .42, .56), (-2.2, s * .44, .62), (-2.72, s * .42, .74)], .045, 'oakL') for s in (-1, 1)]
    for x in (-.9, 1.52): wheel(t, x, -.7, .36); wheel(t, x, .6, .36)
    ox(t, (-2.28, 0, 0)); return t.done(g)
def load(g, i):
    """A strongbox heaped past its brim: on a dark shelf the gold is what counts, and it can be counted from across the room."""
    c = Group((-1.05 + (i % 5) * .68, -.14, BED if i < 5 else SHELF), (i * 37 % 9) - 4, .66); w, d, h = .9, .66, .42; au = metal('gold')
    c.box((0, 0, h / 2), (w, d, h), 'oak', .03); c.box((0, -d / 2 - .004, h * .5), (w - .02, .014, .014), 'oakD', 0); [c.box((x, 0, h / 2), (.12, d + .045, h + .02), au, .015) for x in (-.32, .32)]; c.box((0, 0, h - .02), (w + .04, d + .04, .08), au, .02); c.box((0, -d / 2 - .03, h - .06), (.19, .05, .2), au, .02); c.ball((0, -d / 2 - .06, h - .06), (.032, .015, .042), 'ink')
    c.ball((0, .02, h - .01), (w * .44, d * .45, .24), 'hoard', half=True); [c.rod(q, .1, .035, ('hoardL', metal('coin'))[k % 2], ((k * 47 % 50) - 25, (k * 31 % 44) - 22, 0), .01, seg=20) for k, q in enumerate([(-.24, -.2, h + .13), (-.05, -.24, h + .15), (.2, -.21, h + .13), (-.13, -.05, h + .24), (.1, -.08, h + .24), (.3, -.08, h + .1), (-.33, -.05, h + .09)])]
    c.ball(((.17, -.15, 0)[i % 3], -.2, h + (.2, .2, .23)[i % 3]), (.075, .06, .075), ('potB', 'potP')[i * 3 // 2 % 2]); return c.done(g)

# ── The owl's moods: one size, one spot ──
def mood(**k): return lambda g: hero(turn=16, color=HOUSE, **k)
def roll(b): # what he reads from: a page between its rollers, tall enough to see at a glance
    leaf(b, (.02, -.86, .6), .56, .6, 0, (-26, 0), 4)

# ── The moments ──
def lamp(at, e, r=.2, col=(1, .62, .26)):
    """Real light from a flame, for a picture that is about one."""
    l = bpy.data.objects.new('lamp', bpy.data.lights.new('lamp', 'POINT')); bpy.context.scene.collection.objects.link(l); l.location = at; l.data.energy = e; l.data.shadow_soft_size = r; l.data.color = col
def door(g, s, w, h, z, open_, y):
    """One leaf of the hall's door, hung at its outer edge and standing open by `open_` degrees."""
    c = Group((s * w, y, 0), -s * open_); f = lambda x: -s * x; out = [(f(0), 0), (f(w), 0), (f(w), z + h), *[(f(w - w * math.cos(a)), z + h * math.sin(a)) for a in [math.pi / 2 - math.pi / 2 * i / 10 for i in range(1, 11)]]]
    cut(c, (0, 0, .02), out, .12, 'oak', .02); [c.box((f(w * k), -.063, z * .5 + .05), (.022, .012, z + .2), 'oakD', 0) for k in (.33, .66)]
    for q in (.32, z - .12): c.box((f(w * .45), -.075, q), (w * .84, .04, .1), metal('iron'), .012); [c.ball((f(w * k), -.1, q), .032, metal('gold')) for k in (.15, .45, .78)]
    c.tube([(f(w * .8) + x, -.13, z * .62 + v) for x, v in ring(.075)], .022, metal('gold'), True); return c.done(g)
PITCH = 18
def d20(g, at=(0, 0, 0), size=1, twenty=True, pitch=PITCH):
    """The hall's one die: twenty dark plates in a frame of gold rods. Its front plate is oxblood and square to the camera, and holds a twenty, or nothing when the page writes the sprint's day there. From the middle of its outline to a corner is 1."""
    f = (1 + math.sqrt(5)) / 2; v = [Vector(q) for a in (-1, 1) for b in (-f, f) for q in ((0, a, b), (a, b, 0), (b, 0, a))]; bm = bmesh.new(); [bm.verts.new(q) for q in v]
    bmesh.ops.convex_hull(bm, input=bm.verts[:]); bm.normal_update(); front = bm.faces[:][0]; mid = front.calc_center_median(); n = front.normal.copy(); up = (front.verts[0].co - mid).normalized()
    a = math.radians(pitch); face, top = Vector((0, -math.cos(a), math.sin(a))), Vector((0, math.sin(a), math.cos(a))); k = 1 / (.934 * 2) # its edges are 2 long as built
    turn = Matrix((face.cross(top) * -1, top, face)).transposed() @ Matrix((n.cross(up) * -1, up, n)); c = Group(at, 0, size)
    tri = [([turn @ w.co * k for w in q.verts], q is front) for q in bm.faces]; [setattr(w, 'co', turn @ w.co * k) for w in bm.verts]
    for e in bm.edges: x, y = e.verts[0].co, e.verts[1].co; along(c.rod((x + y) / 2, .052, (x - y).length, metal('gold'), bev=0, seg=24), x - y, (1, .3, .2))
    [c.ball(tuple(w.co), .07, metal('gold')) for w in bm.verts]; bm.free()
    for q, first in tri:
        o = sum(q, Vector()) / 3; out = o.normalized(); b = bmesh.new(); w = [b.verts.new(o + (x - o) * .845 - out * .05) for x in q]; e = b.faces.new(w); r = bmesh.ops.extrude_face_region(b, geom=[e])
        bmesh.ops.translate(b, vec=out * .08, verts=[x for x in r['geom'] if isinstance(x, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(b, faces=b.faces); bmesh.ops.bevel(b, geom=b.edges[:], offset=.018, segments=3, affect='EDGES'); c.add(c._o(b), 'die-face' if first else 'die')
    if twenty:
        o = face * (k * mid.length + .034); on = lambda pts: [tuple(o + Vector((x * .9, 0, 0)) + top * (z * .9 - .04)) for x, z in pts]
        c.tube(on([(-.195, .075), (-.18, .125), (-.125, .16), (-.065, .13), (-.055, .07), (-.1, .0), (-.2, -.145), (-.2, -.15), (-.2, -.15), (-.045, -.15)]), .03, 'stitch'); c.tube(on([(.12 + .088 * math.cos(q), .172 * math.sin(q)) for q in [2 * math.pi * i / 16 for i in range(16)]]), .03, 'stitch', True)
    return c.done(g)
# Where the die comes to rest in the opening picture, and how big: theme.css puts the real one there, from these.
REST, DIE = (0, -1.55, .60), .58
def tray(g):
    """The dice tray, its back propped up so its floor can be seen. It is empty here: the die is a picture of its own, so it can be thrown."""
    t = Group((0, -1.45, .16), 0, 1, (24, 0)); w, d = 2.3, 1.3; t.box((0, 0, .03), (w, d, .06), 'oakD', .02); t.box((0, 0, .07), (w - .16, d - .16, .03), 'baize', .01)
    for s in (-1, 1): t.box((0, s * d / 2, .13), (w + .12, .13, .26), 'oak', .035); t.box((s * w / 2, 0, .13), (.13, d + .12, .26), 'oak', .035)
    for x in (-1, 1):
        for y in (-1, 1): t.box((x * w / 2, y * d / 2, .14), (.2, .2, .31), metal('gold'), .04)
    t.done(g); g.box((0, -1.0, .16), (1.5, .16, .32), 'oakD', .03)
def splash(g):
    u = Group((0, .1, .5)); arch(u, .86, 1.05, .66, .5, .46, 9, .34); cut(u, (0, .86, 0), opening(.86, 1.05, .66), .05, 'dawn', 0); u.box((0, .2, .04), (2.5, 1.0, .08), 'stoneL', .03)
    for s in (-1, 1): door(u, s, .84, .62, 1.05, 62 if s < 0 else 58, .28)
    for s in (-1, 1): x = s * 1.62; blocks(u, x - .4, x + .4, -.5, 1.62, .62, .36, .4, .27); [u.box((x + (i - 1) * .29, .62, 1.72), (.2, .4, .2), 'stoneL', .03) for i in range(3)]; cut(u, (x, .4, 1.42), [(-.2, 0), (.2, 0), (.2, -.72), (0, -.9), (-.2, -.72)], .05, 'hat-realm', .015); u.rod((x, .37, 1.43), .03, .5, metal('gold'), (0, 90, 0)); [(u.rod((x + e * .075, .36, 1.12), .065, .03, metal('gold'), (90, 0, 0), .008), u.rod((x + e * .075, .345, 1.12), .03, .03, 'velvetD', (90, 0, 0), .005)) for e in (-1, 1)]; cut(u, (x, .36, 1.01), [(-.04, .045), (.04, .045), (0, -.055)], .03, metal('gold'), .005)
    u.done(g); g.box((0, .15, .25), (2.5, 1.2, .5), 'stone', .03); g.box((0, -.5, .13), (2.7, .5, .26), 'stoneL', .03)
    hero((0, -.18, .56), 4, .98, HOUSE, arms=((-.86, -.5, .92), (.9, -.3, 1.36)), ears=20, lean=7, hold=lambda b: lantern(b, (.92, -.4, 1.1), 1.2)); tray(g)
    lamp((1.0, -.95, 1.8), 14); lamp((0, .65, 1.5), 16, .4)
def thrown(g):
    """The opening with the die in it, for the theme's card in Settings, which has only the one picture."""
    splash(g); d20(g, REST, DIE)
def lost(g):
    # Each course ends where it broke, so the wall stops without a corner. It throws no shade of its own: a wall's is a slab of grey
    # beside the picture, and the shade that says he stands on the ground is his and the paving's.
    had = {o.name for o in bpy.data.objects}
    for i, (a, b) in enumerate(((-1.6, 1.42), (-1.52, 1.2), (-1.58, 1.34), (-1.4, .96), (-1.5, 1.08), (-1.24, .44))): blocks(g, a, b, i * .27, i * .27 + .265, .95, .3, .46, .27)
    for x, z, w, t in ((-.98, 1.72, .36, 7), (-.1, 1.7, .26, -9), (.9, 1.44, .24, 12)): g.box((x, .95, z), (w, .28, .19), 'stoneL', .03, (0, t, 0))
    [setattr(o, 'visible_shadow', False) for o in bpy.data.objects if o.name not in had]
    for x, y, t, s in ((1.5, .62, 24, .26), (1.24, .5, -14, .19), (1.62, .3, 50, .15), (-1.5, .6, 12, .16)): g.box((x, y, s * .42 + .03), (s * 1.35, s, s * .8), 'stoneL' if s > .2 else 'stone', .03, (0, 0, t))
    g.box((.02, .08, .015), (3.2, 1.42, .05), 'stoneL', .03); [g.box((x, .08, .042), (.016, 1.38, .004), 'stone', 0) for x in (-1.04, -.51, .02, .55, 1.08)]; g.box((.02, -.12, .042), (3.16, .016, .004), 'stone', 0)
    cut(g, (.42, .775, .98), [(-.3, .2), (.3, .2), (.3, -.2), (-.3, -.2)], .04, 'parch', .01, (0, 5, 0)); [g.ball((.42 + e * .24, .75, 1.13 + e * -.02), .03, metal('iron')) for e in (-1, 1)]
    g.tube([(.24, .745, .9), (.36, .745, 1.0), (.46, .745, .9), (.55, .745, .98)], .02, 'ink2'); [g.tube([(.56 + a, .74, .98 + b), (.56 - a, .74, .98 - b)], .024, 'wax') for a, b in ((.055, .055), (.055, -.055))] # the map on the wall, and its cross is here
    hero((-.72, -.32, .04), 30, .98, HOUSE, arms=((-.62, -.36, 1.3), (.72, -.52, 1.0)), look=1, ears=60, hold=lambda b: torch(b, (.74, -.6, 1.0), (.18, -.05, 1), 1.05)); lamp((.1, -.95, 1.5), 16)
    scroll(g, (.98, -.42, .04), .62, -24, .2, .9, False)
def flagon(g, at, m):
    flask(g, at, .56, m, .24); g.rod((at[0], at[1], at[2] + 1.31), .15, .16, 'cork', bev=.04, r2=.17); [g.ball((at[0] + x, at[1] - y, at[2] + z), r, 'tin') for x, y, z, r in ((.2, .47, .78, .05), (.3, .38, .62, .035), (.12, .5, .95, .035))]
def anvil(g, at, s=1):
    c = Group(at, 0, s); m = metal('ironL'); c.rod((0, 0, .17), .4, .34, 'oakD', r2=.36, bev=.03); c.rod((0, 0, .09), .415, .07, metal('iron'), bev=.01); c.box((0, 0, .4), (.54, .36, .13), m, .035); c.box((0, 0, .53), (.3, .26, .18), m, .035); c.box((-.06, 0, .72), (.84, .4, .22), m, .045); c.rod((.5, 0, .755), .13, .36, m, (0, 90, 0), .015, .015); return c.done(g)
def snapped(g):
    """A sword that didn't take: broken in two, its two halves pointing different ways, under a red seal."""
    anvil(g, (0, .1, 0), 1.0)
    a = Group((-.3, -.02, .87), 0, 1, (0, -72)); cut(a, (0, 0, 0), [(-.12, .3), (-.12, -.12), (-.04, -.02), (.03, -.15), (.12, -.05), (.12, .3)], .07, 'blade', .01); a.box((0, 0, .34), (.5, .13, .1), metal('gold'), .03); a.rod((0, 0, .5), .06, .24, 'oakD'); a.ball((0, 0, .66), .095, metal('gold')); a.done(g)
    b = Group((.2, -.02, .96), 0, 1, (0, 34)); cut(b, (0, 0, 0), [(-.12, 0), (-.04, -.09), (.03, .05), (.12, -.04), (.12, .5), (0, .7), (-.12, .5)], .07, 'blade', .01); b.done(g)
    q = Group((.02, -.36, .3)); n = 48; cut(q, (0, 0, 0), [(math.cos(2 * math.pi * i / n) * .27 * (1 + .045 * math.sin(14 * math.pi * i / n)), math.sin(2 * math.pi * i / n) * .27 * (1 + .045 * math.sin(14 * math.pi * i / n))) for i in range(n)], .09, 'wax', .028); bang(q, -.07, .0, .82); q.done(g)
def cleared(g):
    arch(g, .5, .78, .42, .3, .42, 7, .28); g.box((0, .1, .015), (.96, 1.0, .05), 'path', .02); cut(g, (0, .56, 0), opening(.5, .78, .42), .04, 'dawn', 0); fe = metal('ironL')
    for i in range(4): x = -.33 + i * .22; g.rod((x, .28, .98), .035, .5, fe); g.rod((x, .28, .68), .035, .12, fe, (180, 0, 0), .005, .004)
    for z in (.8, 1.0): g.box((0, .28, z), (.94, .06, .06), fe, .015)
    [g.box((s * .64, .3, 1.36), (.2, .44, .17), 'stoneL', .03) for s in (-1, 1)]
def merged(g):
    au = metal('gold'); g.rod((0, 0, 1.46), .045, 1.36, 'oakD', (0, 90, 0)); [g.ball((s * .7, 0, 1.46), .08, au) for s in (-1, 1)]; g.rod((0, .06, .72), .045, 1.5, 'oakD'); g.rod((0, .06, .05), .3, .1, 'stone', bev=.03, r2=.24)
    cut(g, (0, -.05, 1.42), [(-.56, 0), (0, 0), (0, -.86), (-.28, -1.04), (-.56, -.86)], .06, 'coverB', .015); cut(g, (0, -.05, 1.42), [(0, 0), (.56, 0), (.56, -.86), (.28, -1.04), (0, -.86)], .06, 'coin', .015)
    for i in range(5): z = 1.3 - i * .165; g.tube([(-.1, -.1, z - .045), (.1, -.1, z + .045)], .024, 'stitch') # one seam, sewn by hand
    for s, m, d in ((-1, au, 'coverBD'), (1, 'coverB', 'coin')): [(g.rod((s * .29 + e * .095, -.095, 1.0), .085, .035, m, (90, 0, 0), .008), g.rod((s * .29 + e * .095, -.115, 1.0), .04, .03, d, (90, 0, 0), .005)) for e in (-1, 1)]; cut(g, (s * .29, -.1, .87), [(-.05, .055), (.05, .055), (0, -.07)], .035, m, .005)
def ended(g):
    for i in range(11): a = 2 * math.pi * i / 11; g.ball((math.cos(a) * .6, math.sin(a) * .5, .09), (.17, .14, .13), ('stone', 'stoneL', 'stoneD')[i % 3])
    g.rod((0, 0, .03), .5, .05, 'soot'); [g.rod((0, 0, .17 + .07 * i), .085, .92, ('oakD', 'oak', 'oakD')[i], (0, 90, a), .02) for i, a in enumerate((20, -38, 82))]
    for i in range(7): g.ball((math.cos(i * 2.4) * .28, -.12 + math.sin(i * 2.4) * .2, .12), (.07, .06, .05), ('ember', 'hot')[i % 2])
    for x, y, s in ((0, -.02, 2.3), (-.2, .02, 1.5), (.2, .0, 1.6), (.06, -.16, 1.1)): flame(g, (x, y, .22), s)
    lamp((0, -.5, .8), 7)
SCENES = {
    'hero-happy': mood(arms=('up', 'up'), mood='happy', bob=.03, ears=18), 'hero-wave': mood(arms=('hip', 'up'), ears=22), 'hero-worry': mood(arms=('head', 'head'), mood='worry', lean=-3, ears=82), 'hero-list': mood(arms=('hold', 'hold'), hold=roll, look=0),
    'splash': (splash, (0, 0, 1.03), 5.0, PITCH), 'splash-card': (thrown, (0, 0, 1.03), 5.0, PITCH), 'lost': lost, 'carry': lambda g: hero(turn=40, step=.05, color=HOUSE, arms=('carry', 'carry'), hold=lambda b: scroll(b, (0, -.88, .5), .82, 0, .2, .92), lean=3),
    'event-signed': (lambda g: (scroll(g, (0, .1, 0), 1.12, 14, .4, 1.36, False), seal(g, (.02, -.42, .5), .4, 'sealG', mark='tick')), (0, 0, .5), 1.95, 20),
    # The die is high above the floor, where its shadow can't follow it: it spins on some screens, and a shadow doesn't.
    'event-d20': (lambda g: d20(g, (0, 0, 9)), (0, 0, 9), 2.16, PITCH), 'event-d20-blank': (lambda g: d20(g, (0, 0, 9), twenty=False), (0, 0, 9), 2.16, PITCH),
    'event-failed': (snapped, (-.09, 0, .7), 2.16, 18), 'event-cleared': (cleared, (0, .2, .76), 1.95, 16), 'event-merged': (merged, (0, 0, .78), 1.85, 14), 'event-ended': (ended, (0, 0, .42), 1.7, 22),
}
