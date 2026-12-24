"""The rest of Sprawl in 3D (#697): its fourteen moving icons, the sprint's hauler, the runner's moods and the pictures of its
moments, all from the same street as the floor (floors/sprawl.py). The hauler is licensed for ten. The licence is displayed in
the cab, facing the driver, who has asked twice.
"""
from night import *
from floors.sprawl import *
from cyborg import HEAD, cyborg, head

P = lambda at=(0, 0, 0), name='', turn=0, size=1, tilt=(0, 0): Group(at, turn, size, tilt, name)
# The icons' own paint: three.js has no street to reflect, so metal there is a colour, and every colour a step brighter than the scenes'.
C.update({'icV': (0x6b3fc4, .4), 'icD': (0x4a5178, .45), 'icL': (0x2f9db0, .35), 'icS': (0xc4cce0, .3), 'icP': (0x8b93b8, .4), 'icG': (0x5c6386, .45), 'icK': (0x15151e, .5), 'icF': (0xd39a74, .5), 'icM': (0xc02a70, .45),
          'icY': (0xf0a63a, .35), 'icR': (0xff4458, .45), 'icC': (0x57528c, .5), 'hairV': (0x6d5fc0, .4), 'hairR': (0xb4532f, .45), 'hairB': (0x2b8ea6, .4)})

def arc(g, y, z, r, a0, a1, t, m):
    pts = [(math.cos(a) * r, y, z + math.sin(a) * r) for a in [math.radians(a0 + (a1 - a0) * i / 5) for i in range(6)]]; g.tube(pts, t, m); [line(g, [p], t, m) for p in (pts[0], pts[-1])]

def glyph(g, y, z, s, what, m):
    """One plain sign in light, `s` high: what a block has on its glass."""
    at = lambda *p: [(x * s, y, z + h * s) for x, h in p]
    if what == 'lock': g.box((0, y, z - .16 * s), (.62 * s, .05, .44 * s), m, .04); g.tube(at((-.19, .05), (-.19, .26), (-.14, .38), (.14, .38), (.19, .26), (.19, .05)), .065 * s, m)
    if what == 'tick': line(g, at((-.34, 0), (-.1, -.26), (.36, .28)), .1 * s, m)
    if what == 'go': line(g, at((-.3, .32), (.02, 0), (-.3, -.32)), .09 * s, m); line(g, at((.06, .32), (.38, 0), (.06, -.32)), .09 * s, m)
    if what == 'fault': line(g, at((.14, .42), (-.2, .02), (.2, -.02), (-.14, -.42)), .085 * s, m)
    if what == 'bang': line(g, at((0, .4), (0, -.06)), .1 * s, m); line(g, at((0, -.36), (0, -.37)), .1 * s, m)

def block(g, at=(0, 0, 0), s=1, what='lock', light='pink', turn=0, sides=1):
    """The cell as an icon: square on plan and with no small parts. With `sides=4` a quarter turn brings it back to itself."""
    b = Group(at, turn, s); b.box((0, 0, .48), (.9, .84, .88), 'icV', .05)
    for i in range(sides):
        k = Group((0, 0, 0), i * 90); d = .42 if i % 2 == 0 else .45; k.box((0, -d, .48), (.62, .05, .6), 'icK', 0)
        if what: glyph(k, -d - .04, .48, .56, what, neon(light))
        k.done(b)
    b.box((0, 0, .9), (.98, .92, .14), 'icL', .03); b.box((0, 0, .06), (.96, .9, .12), 'icD', 0); return b.done(g)

def bust(g, at, s, light, turn, part, hair):
    """Half plate, half person, one lit eye, and a collar up in the same colour: all of it that survives at 24 pixels."""
    p = P(at, part, turn, s); m = neon(light); loft(p, Shape([(0, .43, .26, 0, 2.6), (.14, .47, .28, 0, 2.8), (.3, .34, .22, 0, 2.6)]), 'icC', 14, 3)
    loft(p, Shape([(.2, .3, .26, 0, 2.4), (.3, .42, .36, 0, 2.4), (.4, .37, .32, 0, 2.4)]), m, 14, 3)
    # Two halves with a dark seam between: bright steel with the eye in it, and a face under a sweep of hair.
    h = Group((0, -.05, .84), 0, 1.5); jaw = Shape([(-.27, .13, .12, -.07, 2.6), (-.17, .19, .2, -.03, 2.7), (-.02, .222, .24, -.005, 2.6), (.13, .215, .24, .01, 2.3), (.24, .16, .18, .02, 2.1), (.28, .06, .07, .02, 2)]); loft(h, jaw, 'icF', 14, 7); wide = Shape([(z, w * 1.09, d * 1.07, y, n) for z, w, d, y, n in jaw.r])
    patch(h, wide, 88, 262, -.262, .27, 'icS', 0, .03, bev=0, low=(7, 5)); patch(h, wide, 260, 268, -.262, .26, 'icK', .006, .034, bev=0, low=(1, 5))
    patch(h, wide, lambda k: -62 - 24 * max(0, k - .4) / .6, 92, -.12, .27, hair, .012, .055, bev=0, low=(5, 4)); loft(h, Shape([(.17, .225, .25, -.0, 2.3), (.27, .2, .21, -.01, 2.2), (.335, .09, .1, 0, 2.2)]), hair, 14, 3)
    e = jaw.at(293, .0, .012); b = Bone(e, e + Vector((.25, -1, 0)), (0, 0, 1)); b.rod((0, 0, 0), .036, .03, 'icK', bev=0, seg=8); b.done(h)
    e = jaw.at(234, .015, .05); b = Bone(e, e + Vector((-.36, -1, 0)), (0, 0, 1)); b.rod((0, 0, 0), .135, .06, 'icK', bev=0, seg=16); b.rod((0, 0, .04), .096, .03, m, bev=0, seg=16); b.done(h); h.done(p); p.done(g)

def tri(g, s, m, back='icS'):
    """A warning triangle on its own edge."""
    up = lambda k: soft([(-.56 * k * s, (.5 - .44 * k) * s), (.56 * k * s, (.5 - .44 * k) * s), (0, (.44 + .56 * k) * s)], .13 * s); plank(g, up(1.12), .0, .12, back, .03); plank(g, up(.94), -.05, .1, m, .02); bang(g, -.085, .4 * s, 1.15 * s)

def star(g, y, z, r, m):
    pts = [(math.sin(math.pi * i / 5) * (r if i % 2 == 0 else r * .46), z + math.cos(math.pi * i / 5) * (r if i % 2 == 0 else r * .46)) for i in range(10)]; return plank(g, pts, y, .05, m, .012)

# ── The fourteen icons ──
def risk(g): block(g, (-.2, .15, .12), .96, 'fault', 'amber', 16); s = P((.4, -.52, 0), 'sign', -8); tri(s, .86, 'icR'); s.done(g)
def blocked(g):
    block(g, (0, .1, 0), 1.12, None, turn=-14); c = P((0, 0, 0), 'chain', -14)
    for k in (-1, 1): c.box((0, -.42 - (.05 if k > 0 else 0), .53), (1.32, .09, .17), 'icP', .02, (0, k * 38, 0)); [(c.box((e * .52, -.36, .53 - e * k * .41), (.26, .26, .26), 'icD', .05), c.rod((e * .52, -.51, .53 - e * k * .41), .07, .05, 'icS', (90, 0, 0), 0, seg=8)) for e in (-1, 1)]
    c.done(g); l = P((-.13, -.68, .86), 'lock', -14); padlock(l, (0, 0, -.4), 1.12); l.done(g)
def review(g):
    c = Group((-.16, .1, .68), 10, 1, (-10, 0)); c.box((0, .03, 0), (1.12, .1, 1.3), 'icL', .09); c.box((0, -.03, 0), (.94, .05, 1.12), 'icK', .06)
    for i, (w, m) in enumerate(((.62, 'cyan'), (.4, 'ice'), (.62, 'cyan'), (.3, 'cyan'))): c.box((-.33 + w / 2, -.065, .37 - i * .24), (w, .02, .1), neon(m), .01)
    c.done(g); t = P((.42, -.45, .4), 'clock', -6); t.rod((0, 0, 0), .4, .14, 'icK', (90, 0, 0), .04); ring(t, (0, -.05, 0), .35, .06, neon('pink'), 20); [t.box((s * .24, .0, .37), (.16, .13, .13), 'icM', .04) for s in (0,)]
    t.rod((0, .02, .45), .08, .12, 'icM', bev=.03); h = P((0, -.1, 0), 'hand'); line(h, [(0, 0, 0), (0, 0, .2)], .04, neon('ice')); h.done(t); line(t, [(0, -.1, 0), (.12, -.1, -.05)], .04, neon('ice')); t.done(g)
def rules(g):
    # One pink stamp over one dark card: at 24 pixels anything more on either is dust.
    g.box((0, .05, .1), (1.2, 1.0, .2), 'icV', .07, (0, 0, 14)); g.box((0, .05, .2), (.96, .76, .04), 'icK', .02, (0, 0, 14))
    m = P((0, -.02, .23), 'mark', 14); m.box((0, 0, 0), (.62, .52, .015), neon('pink'), 0); m.done(g)
    s = P((0, -.02, .26), 'stamp', 14, 1, (0, 8)); s.box((0, 0, .13), (.78, .66, .26), 'icS', .08); turned(s, (0, 0, .2), [(.3, 0), (.2, .12), (.16, .3), (.24, .42), (.34, .56), (.35, .7), (.27, .84), (.12, .9)], 'icM'); s.done(g)
def ready(g):
    block(g, (-.2, .15, 0), .98, 'go', 'cyan', 16); c = P((.45, -.42, 0), 'cone'); c.rod((0, 0, .08), .3, .16, 'icG', bev=.05); c.rod((0, 0, .22), .22, .16, 'icK', bev=.03); c.rod((0, 0, .38), .21, .22, neon('lime'), bev=0); c.ball((0, 0, .48), (.21, .21, .2), neon('lime'), True)
    line(c, [(-.09, -.2, .4), (-.09, -.19, .52)], .03, neon('ice')); c.done(g)
def clear(g):
    c = P((0, 0, 0), 'cup'); c.box((0, 0, .1), (1.0, .6, .2), 'icD', .06); c.box((0, 0, .26), (.66, .42, .16), 'icP', .05); c.box((0, 0, .86), (1.0, .2, 1.0), 'icY', .08)
    for i in range(3): [c.box((s * .55, 0, .58 + i * .28), (.2, .12, .13), 'icP', .03) for s in (-1, 1)]
    for t in (0, 180): f = Group((0, 0, 0), t); f.box((0, -.1, .86), (.76, .04, .76), 'icK', .02); star(f, -.15, .85, .34, neon('amber')); f.done(c)
    c.done(g)
def summary(g):
    g.rod((0, 0, .68), .7, .2, 'icV', (90, 0, 0), .06); g.rod((0, -.08, .68), .58, .1, 'icK', (90, 0, 0), .02); g.box((0, .02, .06), (.86, .4, .14), 'icD', .05)
    for i, m in enumerate(('pink', 'amber', 'cyan', 'lime')):
        arc(g, -.14, .68, .43, 214 - i * 63, 214 - i * 63 - 40, .068, neon(m))
    n = P((0, -.2, .66), 'needle', 0, 1, (0, 42)); line(n, [(0, 0, 0), (0, 0, .36)], .055, 'icS'); n.ball((0, 0, 0), .12, 'icS'); n.done(g)
def backlog(g):
    for n, x, z, t in (('a', -.37, 0, 8), ('b', .37, 0, -8), ('c', 0, .68, 10)): p = P((x, 0, z), n, t, .74); block(p, sides=4 if n == 'c' else 1); p.done(g)
def team(g): bust(g, (-.66, .3, .2), .84, 'codex', 20, 'a', 'hairV'); bust(g, (.66, .3, .2), .84, 'amber', 14, 'b', 'hairR'); bust(g, (0, -.25, 0), 1.16, 'pink', 14, 'c', 'hairB')
def bell(g):
    b = P((0, 0, 1.36), 'bell'); turned(b, (0, 0, 0), [(.5, -1.0), (.585, -.97), (.585, -.89), (.5, -.8), (.45, -.62), (.425, -.42), (.38, -.22), (.27, -.07), (.1, .0)], 'icY'); line(b, [(math.cos(a) * .45, math.sin(a) * .45, -.6) for a in [math.pi * (1.02 + .96 * i / 8) for i in range(9)]], .05, neon('cyan'))
    turned(b, (0, 0, -.02), [(.17, 0), (.19, .04), (.17, .1), (.08, .13)], 'icM'); ring(b, (0, 0, .18), .1, .045, 'icM', 10); c = P((0, 0, -.8), 'clap'); c.rod((0, 0, -.14), .05, .24, 'icG', bev=0); c.ball((0, 0, -.29), .17, 'icM'); c.done(b); b.done(g)
def plug(g):
    # A pink plug, a violet port, and one ring of light where the two meet.
    g.box((.56, .06, .64), (.46, .96, 1.28), 'icV', .12); g.rod((.33, 0, .64), .34, .04, 'icK', (0, 90, 0), .01); g.tube([(.31, math.cos(a) * .37, .64 + math.sin(a) * .37) for a in [2 * math.pi * i / 16 for i in range(16)]], .075, neon('cyan'), True)
    p = P((-.06, 0, .64), 'plug'); turned(p, (-.56, 0, 0), [(.16, 0), (.33, .06), (.39, .18), (.39, .48), (.32, .58), (.16, .6)], 'icM', (0, 90, 0)); [p.rod((.2, 0, z), .075, .42, 'icY', (0, 90, 0), .02) for z in (-.17, .17)]
    p.tube([(-.5, 0, 0), (-.76, 0, 0), (-.8, 0, -.3), (-.66, 0, -.6)], .12, 'icP'); p.done(g)
def projects(g):
    g.box((0, 0, .06), (1.5, 1.1, .12), 'icD', .05)
    for n, x, y, w, h, case, light in (('a', -.42, -.12, .54, .86, 'icL', 'ice'), ('b', .42, -.16, .54, .62, 'icM', 'amber'), ('c', 0, .14, .6, 1.5, 'icV', 'cyan')):
        p = P((x, y, .12), n); p.box((0, 0, h / 2), (w, w, h), case, .05); p.box((0, 0, h + .04), (w * .5, w * .5, .12), 'icP', .02)
        for i in range(4 if n == 'c' else 1):
            f = Group((0, 0, 0), i * 90); f.box((0, -w / 2, h / 2), (w * .74, .03, h - .16), 'icK', .015); rows = 5 if n == 'c' else int(h / .22); [f.box((0, -w / 2 - .02, h - .19 - k * .24), (w * .54, .02, .1), neon(light), 0) for k in range(rows)]; f.done(p)
        p.done(g)
def paint(g):
    g.box((-.1, .2, .66), (1.3, .1, 1.28), 'icP', .06); g.box((-.1, .15, .66), (1.12, .04, 1.1), 'icK', .03); s = P((-.32, .1, 1.12), 'stripe'); s.box((0, 0, -.41), (.46, .03, .82), neon('pink'), .02); [line(s, [(x, 0, -.8), (x, 0, -z)], .05, neon('pink')) for x, z in ((-.17, .98), (.0, .88))]; s.done(g)
    r = P((.28, -.12, .1), 'roller', 0, 1, (0, 0)); turned(r, (0, 0, -.06), [(.19, 0), (.22, .03), (.22, .5), (.2, .55), (.12, .6), (.11, .66)], 'icV'); turned(r, (0, 0, .1), [(.222, 0), (.23, .01), (.23, .2), (.222, .21)], 'icS'); r.rod((0, 0, .64), .08, .12, 'icM', bev=.02)
    [line(r, [(x, .06, z)], q, neon('pink')) for x, z, q in ((-.19, .66, .035), (-.29, .74, .045), (-.3, .6, .045))]; r.done(g)
def agent(g): bust(g, (0, 0, 0), 1.5, 'pink', 18, 'body', 'hairB')

ICONS = dict(risk=risk, blocked=blocked, review=review, rules=rules, ready=ready, clear=clear, summary=summary, backlog=backlog, team=team, bell=bell, plug=plug, projects=projects, paint=paint, agent=agent)

# ── The hauler: ten berths, each dark until something is in it ──
DOCK_X = [LOAD(i)[0][0] for i in range(5)]; DOCK_Z = (.6, 1.26)
def load(g, i): cell(g, (DOCK_X[i % 5], -.12, DOCK_Z[i // 5]), .61, 'done', (i * 37 % 7) - 3)
def vehicle(g):
    # Eight fat tyres on three axles and a half.
    g.box((-.4, 0, .42), (4.7, .9, .2), 'gun', .03)
    for x in (-2.32, .05, .82, 1.6):
        g.rod((x, -.42, .3), .3, .36, 'gum', (90, 0, 0), .07); g.rod((x, -.61, .3), .17, .05, 'gun', (90, 0, 0), .02); g.rod((x, -.64, .3), .08, .05, 'steelN', (90, 0, 0), .015)
        for a in [2 * math.pi * i / 12 for i in range(12) if i not in (2, 3, 4)]: g.box((x + math.cos(a) * .305, -.42, .3 + math.sin(a) * .305), (.05, .34, .1), 'gum', .012, (0, -math.degrees(a), 0))
    # The bed and its skirt: plate over plate, no two from the same yard, and one strip of light that still works.
    g.box((.38, 0, .56), (3.86, 1.24, .16), 'crateN', .03)
    for x, w, m, h in ((-1.02, .8, 'oxide', .3), (.44, .36, 'petrol', .22), (2.02, .5, 'oxide', .3)): plate(g, x, .52 - h * .1, w, h, -.63, m)
    g.box((.38, -.655, .645), (3.7, .03, .06), 'hole', .008); line(g, [(-1.4, -.675, .645), (1.02, -.675, .645)], .02, neon('pink', 6)); line(g, [(1.16, -.675, .645), (2.18, -.675, .645)], .02, neon('pink', 6))
    # The cab: a wedge of armour, a window, and whoever is behind it, with a lamp of their own or they are only a dark shape.
    plank(g, soft([(-3.02, .52), (-3.08, 1.12), (-2.62, 2.1), (-1.5, 2.2), (-1.46, .52)], .05, 2), -.62, 1.24, 'crateN', .05)
    plank(g, soft([(-3.06, .5), (-3.09, 1.04), (-2.86, 1.16), (-1.5, 1.0), (-1.46, .72), (-1.9, .72), (-2.02, .88), (-2.62, .88), (-2.74, .5)], .03, 2), -.66, 1.32, 'oxide', .025)
    plank(g, soft([(-2.8, 1.24), (-2.46, 1.98), (-1.94, 2.02), (-1.94, 1.18)], .05, 2), -.65, .1, 'cabin', .01)
    d = Group((-2.25, -.62, .44), 14, .64); d.ball((0, .04, 1.23), (.5, .15, .27), 'coat', half=True); loft(d, Shape([(1.38, .24, .18, 0, 2.4), (1.46, .28, .22, 0, 2.4), (1.53, .26, .21, 0, 2.4)]), tint('sprawl')); head(d, (0, 0, 1.96), neon('sprawl', 7), 'calm', False, 0, 4); d.done(g)
    lamp = bpy.data.lights.new('cab', 'AREA'); lamp.energy = 26; lamp.size = .5; lamp.color = (1, .82, .62); o = bpy.data.objects.new('cab', lamp); bpy.context.collection.objects.link(o); o.location = (-2.2, -2.1, 1.9); o.rotation_euler = (Vector((-2.27, -.7, 1.6)) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()
    pane = [(-2.8, 1.24), (-2.46, 1.98), (-1.94, 2.02), (-1.94, 1.18), (-2.8, 1.24)]; line(g, [(x, -.7, z) for x, z in pane], .035, 'gun')
    plate(g, -1.7, 1.56, .36, .74, -.635, 'petrol'); [g.box((-1.7, -.66, 1.42 + i * .12), (.22, .02, .05), 'hole', .006) for i in range(2)]; g.box((-1.7, -.66, 1.82), (.16, .03, .035), 'steelN', .01)
    rivets(g, [(-2.86 + i * .42, -.672, 1.08 - i * .045) for i in range(4)], .026)
    # Lamps: one good, one amber; a bull bar that has met a bull.
    g.box((-2.9, -.67, .72), (.24, .06, .2), 'gun', .025); g.box((-2.9, -.7, .72), (.18, .03, .13), neon('ice', 8), .02)
    g.box((-1.62, -.68, .84), (.13, .04, .08), neon('amber', 6), .015); line(g, [(-3.08, -.5, .4), (-3.12, -.5, .98), (-2.98, -.5, 1.1)], .035, 'steelN'); line(g, [(-3.12, -.5, .7), (-3.0, -.5, .7)], .028, 'steelN')
    # The hold: each berth has a dim frame while it is empty, so full and empty are told apart from across a page.
    g.box((.42, .5, 1.36), (3.66, .1, 1.5), 'crateN', .03)
    for x in DOCK_X:
        for z in DOCK_Z:
            c = z + (.24 if z < 1 else .27); g.box((x, .44, c), (.6, .05, .52), 'hole', .02); frame(g, x, .4, c, .48, .38, .012, neon('off', 0))
    g.box((.36, 0, 1.225), (3.6, .98, .06), 'gun', .015)
    for x, m in ((-1.4, 'crateN'), (2.16, 'crateN')): g.box((x, 0, 1.36), (.15, 1.2, 1.6), m, .03); rivets(g, [(x, -.605, .8 + i * .37) for i in range(4)], .028)
    g.box((.38, 0, 2.13), (3.86, 1.24, .14), 'crateN', .04)
    # The roof: a long sign, a stack, a vent, and the lines that feed it.
    g.box((.62, -.62, 2.18), (2.7, .12, .32), 'gun', .03); g.box((.62, -.685, 2.18), (2.58, .02, .26), 'hole', .015); [rune(g, i, (-.2 + i * .54, -.705, 2.18), .24, neon('pink' if i != 2 else 'cyan', 6), .16) for i in range(4)]
    g.box((-1.0, 0, 2.3), (.62, .74, .24), 'petrol', .03); g.rod((-1.0, -.38, 2.3), .09, .03, 'hole', (90, 0, 0), 0)
    g.rod((-1.6, .1, 2.26), .075, .32, 'steelN', bev=.015); g.rod((-1.6, .1, 2.42), .09, .05, 'gun', bev=.015); line(g, [(2.1, .1, 2.2), (2.1, .1, 2.42)], .014, 'steelN'); g.ball((2.1, .1, 2.44), .03, neon('pink', 6))
    for i, m in enumerate(('strap', 'cu')): cord(g, [(-1.6, -.3 + i * .1, 2.2), (-1.5, -.55, 2.3 + i * .04), (-1.34, -.68, 2.1 - i * .1), (-1.46, -.7, 1.7), (-1.4, -.7, 1.1 + i * .08), (-1.44, -.66, .8)], .034, m)

# ── The runner's moods, and the scenes ──
me = lambda **k: (lambda g: setattr(hero(color='sprawl', **k).o, 'parent', g.o))
def put(g, at, **k): h = hero(at=at, color='sprawl', **k); h.o.parent = g.o
def shutter(g, w, top, low, y):
    n = max(1, round((top - low) / .13)); h = (top - low) / n
    for i in range(n): g.box((0, y, low + h * (i + .5)), (w, .1, h * .94), 'plateN' if i % 2 else 'gun', .03)

def crt(g, at, w, h, lines, turn=0, case='crateN'):
    c = Group(at, turn); c.box((0, .16, 0), (w, .36, h), case, .035); c.box((0, -.03, 0), (w - .05, .05, h - .05), 'gun', .02); c.box((0, -.055, .01), (w - .12, .03, h - .13), 'hole', .03)
    for i, (l, m) in enumerate(lines): c.box((-w / 2 + .1 + l * (w - .24) / 2, -.075, h / 2 - .13 - i * .075), (l * (w - .24), .01, .03), neon(m, 5), .004)
    return c.done(g)
def splash(g):
    # Opening up: a stall in the rain, its lamps on, and somebody already at it. First the street, with the kerb it was promised, and rain standing in every place the surface has given up.
    slab = soft([(-2.3, -1.25), (2.3, -1.3), (2.35, 1.3), (-2.3, 1.3)], .16, 4); bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in slab]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, .09), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = g._o(bm); g.add(o, 'wet')
    [g.box((-1.86 + i * .62, 1.12, .14), (.59, .34, .16), 'tar', .02) for i in range(7)]; g.rod((1.72, -.72, .092), .24, .02, 'gun', bev=.006); [g.box((1.72, -.72 + k * .08, .105), (.34, .03, .01), 'hole', 0) for k in (-1, 0, 1)]
    q = Group((0, 0, .09))
    # The back wall of it: sheet metal, a pipe, one repair in a colour they had.
    q.box((.45, .8, 1.15), (3.1, .1, 2.3), 'crateN', .02); [q.box((-.9 + i * .34, .735, 1.2), (.13, .05, 2.2), 'crateN', .015) for i in range(9)]; plate(q, 1.72, 1.7, .46, .6, .69, 'rust', 3); plate(q, -.86, .42, .4, .5, .69, 'oxide', -3)
    q.rod((-1.0, .66, 1.25), .06, 2.5, 'gun'); [q.rod((-1.0, .66, z), .085, .06, 'steelN', bev=.012) for z in (.3, 1.3, 2.2)]; q.rod((2.02, .66, 1.1), .045, 2.2, 'cu')
    # The counter, and what is on it.
    q.box((.5, .1, .46), (2.5, .8, .92), 'crateN', .03); [plate(q, x, .46, .72, .72, -.32, m, r) for x, m, r in ((-.34, 'oxide', 0), (.48, 'petrol', -1), (1.32, 'crateN', 1))]; q.box((.5, .05, .96), (2.66, .96, .08), 'gun', .02); line(q, [(-.78, -.44, .9), (1.78, -.44, .9)], .022, neon('cyan', 7))
    crt(q, (.0, .3, 1.27), .78, .52, ((.6, 'cyan'), (.95, 'ice'), (.4, 'cyan')), -8); crt(q, (.84, .32, 1.29), .72, .56, ((.4, 'pink'), (.8, 'pink'), (.55, 'ice')), 7, 'petrol')
    cell(q, (1.48, .12, 1.0), .5, 'shut', -14)
    for i, m in enumerate(('strap', 'cu')): cord(q, [(.3 + i * .2, .5, 1.5), (.5 + i * .25, .1, 1.06), (.9 + i * .16, -.36, 1.02), (.98 + i * .12, -.44, .7), (.7 + i * .3, -.42, .2), (1.0 + i * .34, -.7 + i * .06, .03)], .032, m)
    # An awning of three sheets, and rain-lamps under it.
    for i, m in enumerate(('petrol', 'crateN', 'oxide')): q.box((-.36 + i * .86, .06, 2.2 + (i % 2) * .03), (.9, 1.36, .05), m, .012, (14, 0, (i - 1) * 1.5))
    line(q, [(-.8, -.62, 2.03), (1.8, -.62, 2.03)], .03, 'steelN'); [line(q, [(x, -.6, 2.03), (x, -.38, .98)], .024, 'steelN') for x in (-.74, 1.76)]; q.box((.5, -.1, 2.03), (1.5, .08, .05), 'gun', .012); line(q, [(-.2, -.1, 1.99), (1.2, -.1, 1.99)], .024, neon('amber', 14))
    # The signs. One hangs down the side, one stands on the roof.
    s = Group((-.98, -.12, 1.78)); s.box((0, 0, 0), (.44, .14, 1.36), 'gun', .035); s.box((0, -.07, 0), (.36, .02, 1.28), 'hole', .02); [rune(s, i + 1, (0, -.09, .3 - i * .6), .34, neon('pink', 14), .15) for i in range(2)]; frame(s, 0, -.085, 0, .34, 1.26, .012, neon('pink', 6)); [line(s, [(-.0, .08, z), (0, .7, z)], .022, 'steelN') for z in (-.4, .4)]; s.done(q)
    s = Group((.78, .2, 2.72), 0, 1, (0, -1.5)); s.box((0, 0, 0), (1.76, .14, .5), 'gun', .035); s.box((0, -.07, 0), (1.68, .02, .42), 'hole', .02); [rune(s, i + 2, (-.58 + i * .42, -.09, 0), .36, neon('cyan' if i != 2 else 'amber', 12), .13) for i in range(3)]; s.rod((.66, -.09, 0), .12, .02, neon('pink', 9), (90, 0, 0), 0); s.rod((.66, -.1, 0), .075, .02, 'hole', (90, 0, 0), 0); s.done(q); [line(q, [(x, .4, 2.3), (x, .3, 2.6)], .024, 'steelN') for x in (.1, 1.4)]
    q.box((1.86, .4, 2.3), (.44, .4, .4), 'steelN', .03); q.rod((1.86, .19, 2.3), .15, .02, 'hole', (90, 0, 0), 0)
    q.done(g); c = cyborg((-1.42, -.62, .09), 34, .92, 'sprawl', arms=('hold', 'hold'), mood='read', fists=(True, True), nod=12, hold=slate); c.o.parent = g.o

def lost(g):
    # Every sign on the post has gone dark, and the wall it stands at has no door.
    g.box((.98, .62, .82), (1.86, .2, 1.64), 'crateN', .05); g.box((.98, .515, 1.1), (1.8, .02, .03), 'tar', 0); g.box((1.5, .515, .55), (.03, .02, 1.08), 'tar', 0); g.tube([(.2, .5, 1.62), (.26, .48, 1.2), (.14, .46, .7), (.3, .4, .04), (.55, .2, .04)], .035, 'oxide')
    g.rod((1.0, .1, .9), .065, 1.8, 'plateN'); g.rod((1.0, .1, .05), .24, .1, 'gun', bev=.03); g.ball((1.0, .1, 1.82), .09, 'oxide')
    for z, d, t, lit in ((1.52, 1, 6, 0), (1.12, -1, -5, 0), (.7, 1, 16, 1)):
        s = Group((1.0, 0, z), 0, 1, (0, t)); shape = lambda k: [(-.42 * d * k, .15 * k), (.3 * d * k, .15 * k), (.5 * d * k, 0), (.3 * d * k, -.15 * k), (-.42 * d * k, -.15 * k)]; plank(s, shape(1), -.02, .1, 'gun', .025); plank(s, shape(.84), -.04, .05, 'hole', .01)
        line(s, [(-.24 * d, -.055, 0), (.22 * d, -.055, 0)], .026, neon('amber' if lit else 'dimA')); line(s, [(.12 * d, -.055, .07), (.22 * d, -.055, 0), (.12 * d, -.055, -.07)], .026, neon('amber' if lit else 'dimA')); s.done(g)
    cell(g, (1.72, -.3, 0), .44, 'open', -14)
    put(g, (-.85, -.1, 0), turn=30, arms=((-.24, -.46, 1.14), (.3, -.18, 1.74)), mood='worry', nod=6, lean=8, fists=(True, False), hold=lambda b: slate(b, (-.2, -.56, 1.22), (-30, 180), 1.2))

def chip(g, z=.72, s=1.2, case='crateN'):
    """A chip on its edge, facing us: its case, its legs and its dark window."""
    g.box((0, 0, z), (s, .2, s), case, .1); g.box((0, -.1, z), (s * .8, .05, s * .8), 'hole', .05)
    for i in range(4): k = (i - 1.5) * s * .2; [g.box((e * s * .54, 0, z + k), (.16, .1, .11), 'cu', .025) for e in (-1, 1)]; g.box((k, 0, z + s * .54), (.11, .1, .16), 'cu', .025); g.box((k, 0, z - s * .54), (.11, .1, .16), 'cu', .025)

def signed(g):
    c = Group((0, 0, 0), 10); chip(c); z = .7
    for i, r in enumerate((.09, .2, .31)):
        a0, a1 = (-40, 220) if i % 2 else (-60, 205); line(c, [(math.cos(a) * r * .92, -.15, z + math.sin(a) * r * 1.15) for a in [math.radians(a0 + (a1 - a0) * k / 14) for k in range(15)]], .033, neon('cyan'))
    c.rod((.42, -.2, .3), .33, .1, 'hole', (90, 0, 0), .03); c.rod((.42, -.26, .3), .28, .06, 'petrol', (90, 0, 0), .02); line(c, [(.29, -.32, .3), (.38, -.32, .2), (.56, -.32, .42)], .05, neon('ice')); c.done(g)
def passed(g):
    g.box((0, .1, .1), (1.5, .7, .2), 'crateN', .07); g.box((0, -.26, .1), (1.1, .03, .07), neon('lime'), .01); g.rod((0, .12, .92), .6, .06, 'hole', (90, 0, 0), .02); ring(g, (0, .1, .92), .62, .12, 'plateN', 32); ring(g, (0, -.01, .92), .52, .04, neon('lime'), 32); line(g, [(-.26, -.02, .92), (-.07, -.02, .7), (.29, -.02, 1.14)], .085, neon('lime'))
    [g.box((math.cos(a) * .63, .06, .92 + math.sin(a) * .63), (.22, .3, .22), 'crateN', .05, (0, -math.degrees(a), 0)) for a in [math.radians(k) for k in (30, 90, 150)]]
def failed(g):
    t = Group((-.08, .1, 0), 10, 1, (0, -7)); t.box((0, 0, .66), (1.0, .62, 1.24), 'crateN', .1); t.box((0, -.32, .84), (.8, .05, .66), 'hole', .05); glyph(t, -.36, .85, .6, 'bang', neon('red')); [t.box((-.27 + i * .18, -.32, .3), (.11, .04, .12), neon('red' if i != 2 else 'dimA'), .02) for i in range(4)]; t.box((0, 0, 1.3), (.6, .36, .06), 'hole', .02); t.done(g)
    d = Group((.6, -.28, .46), -8, 1, (0, 24)); d.box((0, 0, 0), (.42, .05, .74), 'gun', .03); [d.box((0, -.03, .2 - i * .14), (.26, .02, .05), 'hole', .01) for i in range(3)]; d.done(g)
    for x, z, r in ((.5, 1.22, .24), (-.62, 1.32, .15)):
        for i in range(4): a = math.pi * i / 4 + .3; q = r if i % 2 == 0 else r * .6; line(g, [(x - math.cos(a) * q, -.4, z - math.sin(a) * q), (x + math.cos(a) * q, -.4, z + math.sin(a) * q)], .03, neon('amber'))
        g.ball((x, -.44, z), r * .36, neon('ice'))
def cleared(g):
    g.box((-.1, .05, .05), (1.5, .8, .1), 'tar', .04); g.box((-.5, .05, .5), (.42, .46, .84), 'crateN', .08); g.box((-.5, -.19, .52), (.28, .03, .4), 'hole', .04); k = Group((-.5, 0, 0)); glyph(k, -.22, .52, .3, 'tick', neon('lime')); k.done(g); g.rod((-.5, .05, .98), .13, .14, neon('lime'), bev=.03)
    a = Group((-.5, -.12, .8), 0, 1, (0, 28)); [a.box((0, -.12, .12 + i * .2), (.17, .1, .2), 'steelN' if i % 2 else 'oxide', .03) for i in range(5)]; a.ball((0, -.12, 1.06), .1, neon('lime')); a.rod((0, -.12, 0), .14, .16, 'plateN', (90, 0, 0), .03); a.done(g)
    line(g, [(-.16, -.26, .11), (.56, -.26, .11)], .03, neon('cyan'))
    cell(g, (.5, .14, .1), .5, 'shut', -10)
def merged(g):
    g.box((0, 0, .52), (.84, .54, .6), 'crateN', .1); g.box((0, -.27, .52), (.62, .05, .4), 'hole', .05); line(g, [(-.18, -.31, .66), (-.18, -.31, .56), (0, -.31, .46), (0, -.31, .38)], .035, neon('pink')); line(g, [(.18, -.31, .66), (.18, -.31, .56), (0, -.31, .46)], .035, neon('cyan'))
    for k, m, light in ((-1, 'oxide', 'pink'), (1, 'petrol', 'cyan')):
        g.rod((k * .24, 0, .9), .15, .3, m, bev=.04); ring(g, (k * .24, 0, .83), .16, .025, neon(light), 16, True); g.tube([(k * .24, 0, 1.0), (k * .24, 0, 1.42), (k * .52, 0, 1.6), (k * .8, 0, 1.36), (k * .82, 0, .8), (k * .84, 0, .14), (k * .9, -.2, .085), (k * .92, -.4, .085)], .085, m)
    g.rod((0, -.04, .17), .17, .2, 'plateN', bev=.03); g.tube([(0, -.04, .12), (0, -.3, .1), (.1, -.56, .1), (.5, -.62, .1)], .1, 'crateN')
def ended(g):
    # Gone home: the shutter is down and the eye over it is shut.
    [g.box((s * .72, .1, .62), (.2, .4, 1.24), 'crateN', .05) for s in (-1, 1)]; g.box((0, .1, .04), (1.7, .7, .08), 'tar', .03); shutter(g, 1.26, 1.1, .08, .08); g.box((0, 0, .15), (1.26, .12, .1), 'oxide', .03)
    e = Group((0, -.02, 1.32), 0, .62); e.box((0, 0, 0), (2.5, .3, .96), 'crateN', .16); e.box((0, -.15, 0), (2.24, .06, .74), 'hole', .12); arc = lambda t: (math.cos(t) * .8, -.2, .16 + math.sin(t) * .34); line(e, [arc(math.pi * (1 + i / 14)) for i in range(15)], .055, neon('pink')); [line(e, [arc(math.pi * k), tuple(Vector(arc(math.pi * k)) + Vector((math.cos(math.pi * k) * .16, 0, -.13)))], .05, neon('pink')) for k in (1.2, 1.5, 1.8)]; e.done(g)
    cell(g, (.5, -.36, 0), .42, 'done', -10)

SCENES = {
    'hero-happy': me(**CHEER), 'hero-wave': me(**WAIT), 'hero-worry': me(**WORRY), 'hero-list': me(**READ), 'splash': (splash, (0, .1, 1.38), 5.0, 16), 'lost': lost, 'carry': (me(turn=48, step=.05, arms=('carry', 'carry'), fists=(True, True), hold=carried, lean=4), (.03, 0, .97), 2.5, 14),
    'event-signed': signed, 'event-passed': passed, 'event-failed': failed, 'event-cleared': cleared, 'event-merged': merged, 'event-ended': ended,
}
