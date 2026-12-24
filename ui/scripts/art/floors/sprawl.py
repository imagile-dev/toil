"""Sprawl's floor in 3D (#697): a back room under the city, bolted together out of whatever was left of the last one, and wet
where it meets the street. The worker is part machine (cyborg.py), work is a sealed cell of dark steel, and every light sits on
something dark, since a light on a pale page is only a pale patch. The sublet is watertight: it runs to nine annexes, and the
ninth forbids reading the first eight.
"""
from night import *
from cyborg import cyborg

# How each kind of picture is lit: the fill, then the light along the outline. The smaller it is shown, the more it needs of both.
LIGHT = {'worker': (1.15, 2.1), 'item': (.8, .45), 'station': (.5, .5), 'hero': (.4, .5), 'carry': (.6, .9), 'splash': (.3, .2), 'lost': (.5, .5), 'event': (.7, .9), 'dock': (.34, 0)}
def light(scene, name): night(scene, *LIGHT[name.split('-')[0]])
hero = lambda size=.93, **k: cyborg(size=size, **k)

def frame(g, x, y, z, w, h, r, m): line(g, [(x - w / 2, y, z - h / 2), (x + w / 2, y, z - h / 2), (x + w / 2, y, z + h / 2), (x - w / 2, y, z + h / 2), (x - w / 2, y, z - h / 2)], r, m)

# ── An item: a sealed cell of dark steel, locked, running or signed for ──
def corner(g, w, d, h, m):
    for x in (-1, 1):
        for z in (.09, h - .09): g.box((x * (w / 2 - .07), -d / 2 + .05, z), (.2, .16, .2), m, .025)
def cell(g, at=(0, 0, 0), s=1, look='shut', turn=0, case='crateN'):
    b = Group(at, turn, s)
    if look == 'open': # split down the middle, and what was in it burning on its own
        b.box((0, 0, .07), (.96, .68, .14), 'gun', .04); b.box((0, .24, .5), (.8, .1, .8), 'hole', .03)
        for k in (-1, 1):
            h = Group((k * .34, 0, .08), 0, 1, (0, k * 15)); h.box((k * .1, 0, .42), (.34, .64, .82), case, .045); h.box((k * -.08, 0, .42), (.05, .52, .68), 'hole', .02)
            [h.box((k * .1, -.29, z), (.38, .14, .17), 'gun', .025) for z in (.09, .75)]; line(h, [(k * .1, -.335, .26), (k * .1, -.335, .58)], .035, neon('cyan')); h.done(b)
        for m, r, y in (('cyan', .29, -.06), ('ice', .14, -.34)): [b.rod((0, y, .66 + k * r * .69), r if k > 0 else 0, r * 1.38, neon(m), r2=0 if k > 0 else r, bev=0, seg=4) for k in (-1, 1)]
        return b.done(g)
    b.box((0, 0, .46), (.94, .66, .84), case, .045); corner(b, .98, .7, .92, 'gun'); b.box((0, -.32, .46), (.7, .06, .6), 'hole', .03)
    if look == 'done': line(b, [(-.2, -.365, .44), (-.05, -.365, .29), (.23, -.365, .6)], .06, neon('lime', 5)); b.box((0, -.35, .78), (.5, .03, .04), neon('lime', 5), .01)
    else: b.box((0, -.36, .38), (.36, .04, .26), neon('pink', 5), .03); b.tube([(-.11, -.36, .5), (-.11, -.36, .6), (-.06, -.36, .67), (.06, -.36, .67), (.11, -.36, .6), (.11, -.36, .5)], .034, neon('pink', 5)); b.rod((0, -.385, .39), .04, .02, 'hole', (90, 0, 0), 0)
    [b.tube([(k * .49, -.12, .3), (k * .53, -.12, .46), (k * .49, -.12, .62)], .025, 'steelN') for k in (-1, 1)]
    return b.done(g)
def item(g, look): cell(g, (0, 0, 0), .98 if look == 'open' else .94, look, 0 if look == 'open' else 12)

# ── What a worker holds ──
def slate(g, at=(0, -.54, 1.14), tilt=(-46, 0), s=1.25, flip=0):
    """What it reads: a pane in a steel frame, lit from inside."""
    c = Group(at, 0, s, tilt); c.box((0, 0, 0), (.44, .035, .34), 'gun', .03); c.box((0, -.02, 0), (.38, .012, .28), 'hole', .02)
    L = ((.26, 'cyan'), (.16, 'ice'), (.22, 'cyan'), (.12, 'pink')); [c.box((-.15 + w / 2, -.03, .09 - i * .06), (w, .01, .03), neon(m, 3), .004) for i, (w, m) in enumerate(L[flip:] + L[:flip])]
    return c.done(g)
def torch(g, at, tilt, hot):
    """A cutting torch, and what it does when it lands."""
    c = Group(at, 0, 1, tilt); c.rod((0, 0, .02), .055, .3, 'oxide', bev=.02); c.rod((0, 0, .22), .04, .14, 'mirror'); c.rod((0, 0, .34), .045, .14, neon('amber', 5), r2=.012, bev=0)
    if hot: [line(c, [(-math.cos(a) * r, -.08, .44 - math.sin(a) * r), (math.cos(a) * r, -.08, .44 + math.sin(a) * r)], .026, neon('amber', 5)) for a, r in [(math.pi * i / 4, .2 if i % 2 == 0 else .12) for i in range(4)]]; c.ball((0, -.1, .44), .075, neon('ice', 5))
    return c.done(g)
def reader(g, at, turn, z):
    """The gate's little sister, on a handle: a ring of light with one line running down it."""
    c = Group(at, turn); c.rod((0, 0, 0), .05, .26, 'oxide', bev=.02); c.rod((0, .02, .36), .23, .05, 'hole', (90, 0, 0), .02); ring(c, (0, 0, .36), .24, .05, 'gun'); ring(c, (0, -.05, .36), .175, .024, neon('cyan', 3))
    w = math.sqrt(.155 ** 2 - z ** 2); line(c, [(-w, -.06, .36 + z), (w, -.06, .36 + z)], .03, neon('pink', 3)); return c.done(g)

# Each mood is an outline first: wide and tall, tipped forward, folded up, bent over.
CHEER = dict(turn=10, arms=((-.68, -.12, 1.9), (.68, -.12, 1.9)), mood='happy', fists=(True, True), nod=-8, stance=.33, bob=-.05)
WAIT = dict(turn=26, arms=((-.84, -.2, 1.92), 'hip'), mood='wait', fists=(False, True), nod=-10, lean=14)
WORRY = dict(turn=20, arms=((-.25, -.16, 1.76), (.25, -.16, 1.76)), mood='worry', nod=9, lean=20, bob=-.1)
READ = dict(turn=48, arms=((-.2, -.46, 1.08), (.2, -.46, 1.08)), mood='read', nod=8, lean=17, fists=(True, True), hold=slate)
carried = lambda g: cell(g, (0, -.5, .9), .52)
at_work = lambda at, tilt, hot: (lambda g: (cell(g, (-.1, -.52, 1.0), .46, 'open'), torch(g, at, tilt, hot)))
FRAMES = [
    *[dict(turn=22, bob=b) for b in (0, -.02)], dict(turn=22, blink=True),
    *[dict(turn=48, step=i / 8, bob=abs(math.sin(2 * math.pi * i / 8)) * .04, arms=('carry', 'carry'), fists=(True, True), hold=carried, lean=4) for i in range(8)],
    *[dict(READ, bob=o, look=l, hold=lambda g, f=f: slate(g, flip=f)) for l, o, f in ((-1, 0, 0), (1, -.02, 1))],
    dict(turn=26, arms=((-.26, -.46, 1.04), (.62, -.34, 1.62)), mood='firm', fists=(True, True), hold=at_work((.62, -.42, 1.7), (18, -24), False)),
    dict(turn=26, bob=-.03, lean=5, arms=((-.26, -.46, 1.04), (.52, -.48, 1.3)), mood='firm', fists=(True, True), hold=at_work((.46, -.6, 1.3), (12, -84), True)),
    *[dict(turn=30, arms=('hip', (.52, -.44, 1.24 + o)), bob=o, look=1, nod=n, fists=(True, True), hold=lambda g, z=z, o=o: reader(g, (.52, -.54, 1.3 + o), -24, z)) for z, o, n in ((.07, 0, 0), (-.07, -.02, 4))],
    dict(WAIT), dict(WAIT, arms=((-.95, -.2, 1.7), 'hip'), bob=.02),
    dict(WORRY), dict(WORRY, lean=26, nod=13), dict(CHEER), dict(CHEER, jump=.09, stance=.24, arms=((-.8, -.12, 1.84), (.8, -.12, 1.84))),
]

def screen_(g, at, w, h, lines, turn=0, hood='crateN'):
    """A fat old terminal: its case, its dark glass, and lines of light."""
    c = Group(at, turn); c.box((0, .16, 0), (w, .4, h), hood, .07); c.box((0, -.03, 0), (w - .1, .06, h - .1), 'hole', .05); y = h / 2 - .17
    for i, (l, m) in enumerate(lines): c.box((-w / 2 + .12 + l * (w - .24) / 2, -.065, y - i * .125), (l * (w - .24), .02, .06), neon(m, 1.5), .008)
    return c.done(g)

def sign(g, at, n, first, m, s=.4, tall=False, turn=0):
    """A sign in the street's own writing, along a wall or down it."""
    c = Group(at, turn); w = .46 * s / .4 * n + .1; h = .5 * s / .4; a, b = (h, w) if tall else (w, h); c.box((0, 0, 0), (a, .12, b), 'gun', .03); c.box((0, -.06, 0), (a - .07, .02, b - .07), 'hole', .015)
    for i in range(n): d = (i - (n - 1) / 2) * .46 * s / .4; rune(c, first + i, (0, -.085, -d) if tall else (d, -.085, 0), s, neon(m[i % len(m)], 6), .14)
    return c.done(g)

def station(g, place):
    """What stands at each place: 2.6 across at most, its front edge at y 0."""
    if place == 'queue':
        # The turnstile: three posts, two lanes with a block waiting in each, and a board that says how far off you are.
        g.box((0, .5, .05), (2.5, .9, .1), 'tar', .04)
        for x in (-1.02, 0, 1.02):
            g.box((x, .45, .55), (.36, .8, .94), 'plateN', .1); g.box((x, .45, 1.03), (.4, .84, .12), 'crateN', .05); g.box((x, .05, .66), (.22, .04, .34), 'hole', .04); g.box((x, .025, .66), (.13, .03, .22), neon('lime' if x == 0 else 'pink'), .03)
        for x in (-.51, .51):
            cell(g, (x, .62, .1), .54, 'shut', 0); g.box((x, .24, .8), (.72, .06, .17), 'hole', .03); line(g, [(x - .34, .19, .8), (x + .34, .19, .8)], .035, neon('cyan'))
        for s in (-1, 1): g.rod((s * .51, .95, .95), .05, 1.6, 'gun')
        g.box((0, .8, 1.82), (1.7, .26, .52), 'crateN', .08); g.box((0, .67, 1.82), (1.54, .05, .38), 'hole', .05)
        [plate(g, x, .27, .24, .3, .04, m) for x, m in ((-1.02, 'oxide'), (0, 'petrol'), (1.02, 'oxide'))]; [cord(g, [(s * .8, .66, 1.8), (s * 1.12, .6, 1.62), (s * 1.16, .5, 1.3), (s * 1.02, .5, 1.05)], .035, m) for s, m in ((-1, 'cu'), (1, 'strap'))]
        for i, m in enumerate(('amber', 'dimA', 'dimA')): g.box((-.46 + i * .46, .64, 1.82), (.28, .03, .22), neon(m), .04)
    if place == 'reading':
        # A wall of terminals, none of them quite in line.
        g.box((0, .5, .62), (2.4, .84, .12), 'plateN', .05); [g.box((s * 1.0, .5, .29), (.22, .7, .58), 'crateN', .05) for s in (-1, 1)]
        screen_(g, (-.62, .62, 1.02), 1.0, .68, ((.6, 'cyan'), (.95, 'ice'), (.4, 'cyan'), (.7, 'cyan')), -5); screen_(g, (.5, .62, 1.05), 1.12, .74, ((.5, 'pink'), (.8, 'cyan'), (.95, 'cyan'), (.3, 'ice')), 5)
        screen_(g, (-.42, .7, 1.66), .86, .58, ((.8, 'lime'), (.45, 'lime'), (.65, 'lime')), 7, 'petrol'); screen_(g, (.52, .7, 1.7), .8, .54, ((.4, 'amber'), (.9, 'amber'), (.6, 'amber')), -6, 'petrol')
        g.rod((.8, .8, 2.0), .03, .2, 'mirror'); g.ball((.8, .8, 2.1), .055, neon('pink')); g.box((.5, .55, .24), (.62, .56, .46), 'petrol', .06); g.box((.5, .26, .3), (.46, .03, .2), 'hole', .03); [g.box((.36 + i * .14, .24, .3), (.07, .03, .08), neon(m, 1.5), .015) for i, m in enumerate(('lime', 'lime', 'amber'))]
        sign(g, (1.16, .5, 1.5), 2, 1, ('pink',), .34, True); plate(g, -1.0, .3, .16, .34, .14, 'oxide')
        g.box((-.1, .24, .71), (1.1, .3, .07), 'tar', .03); [g.box((-.52 + i * .14, .18 + j * .11, .755), (.1, .075, .035), 'steelN', .015) for i in range(7) for j in range(2)]
        g.rod((.88, .28, .76), .09, .2, 'oxide'); g.tube([(-1.1, .8, .6), (-1.22, .5, .3), (-1.12, .3, .04), (-.5, .24, .04), (.1, .5, .04), (.3, .6, .1)], .04, 'oxide')
    if place == 'building':
        # The rig: a tower, an arm over an open block, its fans and every cable it ever needed.
        g.box((-.82, .5, .87), (.82, .86, 1.74), 'crateN', .08); g.box((-.82, .06, .87), (.66, .05, 1.56), 'hole', .05)
        for i in range(4):
            g.box((-.82, .03, .3 + i * .37), (.56, .04, .24), 'tar', .03)
            for k in range(4): g.box((-1.0 + k * .12, .0, .3 + i * .37), (.07, .03, .1), neon(('lime', 'cyan', 'pink', 'off')[(i * 3 + k * 2 + i * k) % 4], 1.5), .015)
        sign(g, (-.82, .4, 1.96), 2, 1, ('pink', 'cyan'), .3); plate(g, 1.1, .3, .14, .36, .14, 'oxide')
        g.box((.46, .5, .66), (1.56, .84, .12), 'plateN', .05); g.box((1.1, .5, .3), (.18, .7, .6), 'crateN', .05); g.box((.36, .56, .3), (1.1, .6, .5), 'tar', .06)
        for x in (.12, .66): g.rod((x, .25, .31), .21, .05, 'hole', (90, 0, 0)); ring(g, (x, .22, .31), .2, .028, neon('cyan')); [g.box((x, .21, .31), (.3, .02, .07), 'gun', .01, (0, a, 0)) for a in (30, 90, 150)]; g.ball((x, .2, .31), .05, 'plateN')
        cell(g, (.34, .42, .72), .56, 'open')
        g.rod((1.02, .62, .8), .17, .18, 'oxide', bev=.04); line(g, [(1.02, .62, .86), (1.12, .62, 1.52)], .085, 'plateN'); g.ball((1.12, .62, 1.54), .14, 'oxide'); line(g, [(1.12, .62, 1.54), (.56, .5, 1.86)], .075, 'plateN'); g.ball((.54, .5, 1.87), .12, 'oxide')
        line(g, [(.54, .5, 1.87), (.38, .44, 1.62)], .055, 'mirror'); g.rod((.35, .43, 1.55), .02, .12, neon('amber'), (0, 24, 0), 0, r2=.05); g.ball((.33, .4, 1.44), .055, neon('amber', 6))
        for i, m in enumerate(('oxide', 'cu', 'plateN')): g.tube([(-.42, .2, .7 - i * .16), (-.28, .02 + i * .03, .5 - i * .12), (-.3 + i * .08, .02, .05), (.1 + i * .1, .04, .04), (.5 + i * .14, .1, .04)], .035, m)
    if place == 'checking':
        # The gate: a ring of light, and what is in the middle of it had better be clean.
        g.box((0, .5, .1), (2.3, .9, .2), 'crateN', .07); g.box((0, .03, .1), (1.9, .03, .07), neon('pink'), .01); g.box((0, .5, .3), (1.1, .7, .24), 'gun', .06)
        ring(g, (0, .5, 1.2), .86, .15, 'plateN', 36); ring(g, (0, .42, 1.2), .72, .085, 'hole', 36); ring(g, (0, .33, 1.2), .73, .04, neon('cyan'), 36)
        for a in (0, 60, 120, 180, 240, 300):
            t = math.radians(a + 90); c = Group((math.cos(t) * .87, .47, 1.2 + math.sin(t) * .87), 0, 1, (0, -a)); c.box((0, 0, 0), (.34, .4, .32), 'crateN', .07); c.box((0, -.2, .0), (.15, .04, .1), neon('lime' if a % 120 else 'pink'), .02); c.done(g)
        cell(g, (0, .5, .8), .74, 'shut', 0); [plate(g, s * .92, .14, .3, .13, .035, 'oxide') for s in (-1, 1)]; [cord(g, [(s * .8, .5, .62), (s * 1.12, .4, .5), (s * 1.18, .3, .24), (s * 1.0, .2, .12)], .035, 'cu' if s > 0 else 'strap') for s in (-1, 1)]
        g.box((0, .19, 1.0), (1.42, .04, .11), 'hole', .02); line(g, [(-.68, .15, 1.0), (.68, .15, 1.0)], .028, neon('cyan', 5))
    if place == 'you':
        # The fixer's booth. The fixer is you, and the eye over the counter is looking for you.
        g.box((0, .52, .06), (2.5, .96, .12), 'tar', .05); g.box((0, .5, .48), (2.3, .7, .8), 'oxide', .1); [g.box((-.96 + i * .32, .14, .46), (.29, .16, .66), 'oxide', .075) for i in range(7)]
        g.box((0, .44, .92), (2.5, .92, .12), 'plateN', .05); line(g, [(-1.16, .0, .84), (1.16, .0, .84)], .03, neon('cyan'))
        for s in (-1, 1): g.rod((s * .86, .84, 1.3), .06, .8, 'gun')
        lid = lambda w, h: [(x * w / 12, h * (1 - (x / 12) ** 2) ** .8 * k) for k, row in ((1, range(-12, 12)), (-1, range(12, -12, -1))) for x in row]
        lens(g, lid(1.1, .47), .68, .16, 'hole'); rim = [(x, .76, EYE + z) for x, z in lid(1.12, .48)]; g.tube(rim, .085, 'crateN', True); [g.ball((k * 1.12, .76, EYE), .085, 'crateN') for k in (-1, 1)]
        pts = [(x, .6, EYE + z) for x, z in lid(.9, .36)]; line(g, pts + pts[:1], .045, neon('pink', 5))
        ring(g, (0, .58, EYE), .2, .05, neon('cyan', 5)); g.rod((0, .6, EYE), .09, .04, neon('ice'), (90, 0, 0))
        g.rod((.0, .3, 1.0), .24, .07, 'hole', bev=.03); g.ball((0, .3, 1.03), (.19, .19, .16), neon('amber', 5), True)
        g.rod((-.8, .3, 1.1), .11, .24, 'mirror', r2=.14); g.rod((-.8, .3, 1.225), .12, .02, neon('lime'), bev=0); g.tube([(-.78, .3, 1.2), (-.7, .3, 1.44)], .02, 'oxide')
        cell(g, (.76, .34, .98), .34, 'shut', -12); sign(g, (1.2, .5, 1.5), 2, 1, ('cyan',), .3, True)
    if place == 'finished':
        # The drop: a wall of lockers, the paid ones lit and full.
        g.box((0, .56, 1.08), (2.5, .74, 2.1), 'petrol', .08); g.box((0, .56, .06), (2.56, .86, .12), 'tar', .04); g.box((0, .5, 2.11), (2.56, .86, .14), 'petrol', .05); g.box((0, .06, 2.11), (2.2, .03, .05), neon('lime'), .01)
        [plate(g, s * 1.19, .3, .1, .3, .175, 'oxide') for s in (-1, 1)]; [cord(g, [(1.1, .3, 2.12), (1.27, .2, 1.9), (1.28, .2, 1.2), (1.24, .2, .1)], .03, 'cu')]
        for i in range(3):
            for j in range(3):
                x, z = -.8 + i * .8, .44 + j * .64; full = (i + j * 2) % 3 != 1
                g.box((x, .19, z), (.74, .04, .58), 'hole', .05)
                if full: frame(g, x, .15, z, .66, .5, .022, neon('lime')); cell(g, (x, .14, z - .235), .46, 'done')
                else: g.box((x, .14, z), (.62, .06, .46), 'plateN', .05); g.box((x + .2, .1, z), (.07, .04, .18), neon('pink'), .02); [g.box((x - .1, .105, z + .1 - k * .08), (.24, .02, .035), 'gun', .008) for k in range(3)]

EYE = 1.61 # how high the eye hangs
def lens(g, pts, y, depth, m):
    """The eye's backing: a flat piece in the outline of `pts`, its edges eased."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((p[0], y, EYE + p[1])) for p in pts]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.05 if depth > .1 else .015, segments=3, affect='EDGES'); return g.add(g._o(bm), m)
