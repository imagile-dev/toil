"""Realm's floor (#697): a toy great hall, and the owl who keeps its ledgers, in a hood and cape of its agent's colour. Work comes
in as a sealed scroll, lies open as a tome and ends as a chest under a green seal, the same three things the pixel art draws.
The owl was hired to file one scroll. The scroll asked for a second scroll, and here we are.
"""
from kit import *
import kit

kit.C.update({
    'oak': (0xa86c38, .65), 'oakD': (0x7c4a24, .7), 'oakL': (0xc98d50, .6), 'iron': (0x565b66, .42), 'ironL': (0x848b9a, .5),
    'stone': (0xb5aa94, .9), 'stoneD': (0x978c77, .9), 'stoneL': (0xcdc3ad, .9), 'soot': (0x2a211b, .95),
    'parch': (0xf6e6bd, .8), 'parchD': (0xdcc188, .8), 'curl': (0xb08a52, .8), 'wax': (0xc62d22, .35), 'ribbon': (0xa8241f, .6), 'sealG': (0x22a35a, .38), 'sealGD': (0x15793f, .4),
    'velvet': (0xb52f2c, .75), 'velvetD': (0x861f20, .8), 'coverB': (0x2f62a8, .55), 'coverBD': (0x214780, .6), 'coin': (0xffc93c, .28), 'coinD': (0xe09d1c, .35),
    'owl': (0xb98352, .8), 'owlD': (0x84552f, .8), 'face': (0xfff0d2, .8), 'belly': (0xf6dfb4, .85), 'iris': (0xffbd1a, .25), 'beak': (0xf08a1f, .4), 'beakD': (0xc9640f, .5), 'lid': (0xe3bf8c, .8), 'pupil': (0x17100c, .18), 'ink2': (0x8a6a45, .8),
    'sand': (0xf0c668, .8), 'potG': (0x35b56a, .16), 'potP': (0x8d5fd0, .16), 'potR': (0xe0482f, .16), 'potB': (0x3f98dc, .16), 'potY': (0xf0b52c, .16), 'cork': (0xc79a63, .8), 'tin': (0xdcecf2, .12),
    'bookR': (0xb23b30, .6), 'bookB': (0x3d6ea8, .6), 'bookG': (0x4f8a4a, .6), 'bookY': (0xd6a338, .6), 'bookP': (0x7a4c96, .6), 'bookT': (0x2f8a86, .6), 'gem': (0xe0283c, .1),
})
kit.GLOW.update({'flame': (0xff7a10, .75), 'flameC': (0xffd968, 1.0), 'ember': (0xff4a10, .8), 'hot': (0xff9430, 1.0)})
# The rim of the hood and the hem of the cape are the agent's colour again, a shade down, so the face keeps its frame at 45 pixels.
kit.HATS.update({'claudeD': 0xa8461a, 'codexD': 0x0f7a61, 'copilotD': 0x5f42b8, 'noneD': 0xb8860f})

few = lambda n, low: low if kit.LOW else n # the live icons (sets/realm.py) ask for the same shapes with fewer corners
def metal(name, shine=.55):
    """The kit only makes steel and gold metal, so iron, coins and brass are finished here, once for each picture."""
    k = f'metal-{name}'
    if k not in kit._m: m = mat(name).copy(); m.name = k; m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = shine; kit._m[k] = m
    return kit._m[k]
def clear(name, a):
    k = f'clear-{name}'
    if k not in kit._m: m = mat(name).copy(); m.name = k; m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = a; kit._m[k] = m
    return kit._m[k]

# ── Shapes the kit has no word for ──
def sheet(g, rows, m, thick=0, wrap=False):
    """A surface through rows of points: a hood, a cape, a page. `thick` gives it an edge."""
    bm = bmesh.new(); v = [[bm.verts.new(p) for p in r] for r in rows]; n = len(rows[0])
    for a, b in zip(v, v[1:]):
        for j in range(n if wrap else n - 1): k = (j + 1) % n; bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = g._o(bm); o.modifiers.clear()
    if thick: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = 0
    return g.add(o, m)
def turned(g, at, prof, m, seg=36, sy=1):
    """Turned on a lathe: rows of (radius, height), run together into one smooth line."""
    q = [prof[0], *prof, prof[-1]]; prof = [tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)) for a, b, c, d in zip(q, q[1:], q[2:], q[3:]) for t in few((0, .2, .4, .6, .8), (0, .5))] + [prof[-1]]; prof = [(max(0, a), b) for a, b in prof]; seg = few(seg, min(seg, 16))
    return sheet(g, [[(at[0] + r * math.cos(a), at[1] + r * sy * math.sin(a), at[2] + z) for a in [2 * math.pi * i / seg for i in range(seg)]] for r, z in prof], m, 0, True)
def cut(g, at, pts, d, m, bev=.02, rot=(0, 0, 0)):
    """Cut from a board `d` thick: an outline in x and z."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -d / 2, z)) for x, z in pts]); e = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, d, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > .5], offset=bev, segments=few(3, 1), affect='EDGES')
    o = g._o(bm); o.location = at; o.rotation_euler = [math.radians(v) for v in rot]; return g.add(o, m)
def tapered(g, at, low, top, h, m, bev=.03):
    """A block whose top is another size, and may sit further back: `low` and `top` are (width, depth, y)."""
    bm = bmesh.new(); a, b = [[bm.verts.new((x * w / 2, y + e * d / 2, z)) for x, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for (w, d, y), z in ((low, 0), (top, h))]
    bm.faces.new(a[::-1]); bm.faces.new(b); [bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i])) for i in range(4)]
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=few(3, 1), affect='EDGES'); o = g._o(bm); o.location = at; return g.add(o, m)
def along(o, d, wide=(1, 0, 0)):
    """Lays a thing's height along `d`, its width as near `wide` as that allows."""
    z = Vector(d).normalized(); y = z.cross(Vector(wide)).normalized(); o.rotation_euler = Matrix((y.cross(z), y, z)).transposed().to_euler(); return o
arc = lambda r, a, b, n, x=0, z=0: [(x + r * math.cos(math.radians(a + (b - a) * i / n)), z + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]

# ── What the hall is furnished with ──
def flame(g, at, s=1):
    turned(g, at, [(0, 0), (.055 * s, .03 * s), (.07 * s, .09 * s), (.05 * s, .17 * s), (.02 * s, .25 * s), (0, .3 * s)], 'flame', 20)
    turned(g, (at[0], at[1] - .045 * s, at[2] + .01 * s), [(0, 0), (.034 * s, .03 * s), (.038 * s, .07 * s), (.015 * s, .14 * s), (0, .18 * s)], 'flameC', 16)
def candle(g, at, h=.3, r=.06, dish=True):
    x, y, z = at
    if dish: g.rod((x, y, z + .02), r * 2, .04, metal('gold')); g.rod((x, y, z + .06), r * 1.35, .06, metal('gold'))
    g.rod((x, y, z + .05 + h / 2), r, h, 'parch', bev=.02); g.ball((x - r * .7, y - r * .6, z + h - .02), (r * .38, r * .38, .07), 'parch'); flame(g, (x, y, z + .06 + h), r / .06)
def seal(g, at, r, m, d='sealGD', mark=None):
    """Wax, pressed by hand: a rim that isn't round, a ring, and for finished work a tick."""
    c = Group(at); n = few(48, 28); edge = [(math.cos(2 * math.pi * i / n) * r * (1 + .045 * math.sin(2 * math.pi * i / n * 7 + 1)), math.sin(2 * math.pi * i / n) * r * (1 + .045 * math.sin(2 * math.pi * i / n * 7 + 1))) for i in range(n)]
    cut(c, (0, 0, 0), edge, r * .3, m, r * .1)
    if mark: k = r / .36; tick(c, -r * .22, (-.165 * k, .01 * k), (-.045 * k, -.115 * k), (.185 * k, .13 * k), .055 * k)
    else: c.tube([(math.cos(a) * r * .66, -r * .16, math.sin(a) * r * .66) for a in [2 * math.pi * i / few(16, 9) for i in range(few(16, 9))]], r * .075, d, True); c.ball((0, -r * .13, 0), (r * .3, r * .12, r * .3), d)
    return c.done(g)
def scroll(g, at, s=1, turn=0, r=.2, ln=.92, sealed=True, tilt=(0, 0)):
    """Rolled, tied and sealed. It lies along x; `at` is the floor under its middle."""
    c = Group(at, turn, s, tilt); c.rod((0, 0, r), r, ln, 'parch', (0, 90, 0), .02)
    for e in (-1, 1): # the roll's end: dark between the turns
        c.rod((e * (ln / 2 - .01), 0, r), r * .82, .035, 'curl', (0, 90, 0), .005); c.rod((e * (ln / 2 + .002), 0, r), r * .66, .035, 'parch', (0, 90, 0), .008); c.rod((e * (ln / 2 + .008), 0, r), r * .4, .035, 'curl', (0, 90, 0), .005); c.rod((e * (ln / 2 + .014), 0, r), r * .24, .035, 'parch', (0, 90, 0), .008)
    c.rod((0, 0, r), r * 1.05, .15 * r / .2, 'ribbon', (0, 90, 0), .015)
    if sealed: seal(c, (0, -r * 1.1, r * .98), r * .78, 'wax', 'ribbon')
    return c.done(g)
def tome(g, at, s=1, turn=0, tilt=(0, 0), cover='coverB', plain=False):
    """A book lying open, its pages risen in two waves, one with a picture. It lies on z 0, its foot towards -y."""
    c = Group(at, turn, s, tilt); w, d = .68, .84; up = lambda x, k=1: .07 + k * .04 + math.sin(min(1, x * 2.2) * math.pi / 2) * .15 * (1 - x * .8) + .03 * k * x
    for e in (-1, 1):
        c.box((e * (w + .05) / 2, 0, .03), (w + .06, d + .22, .07), cover, .025)
        for k in range(3): sheet(c, [[(e * x * (w - .07 + k * .01), y, up(x, k)) for x in [j / few(14, 6) for j in range(few(15, 7))]] for y in (-d / 2 + k * .012, d / 2 - k * .012)], 'parch' if k != 1 else 'parchD', .035)
        row = lambda a, b, y, h, m: sheet(c, [[(e * x * w, yy, up(x, 2) + .024) for x in [a + (b - a) * j / few(8, 3) for j in range(few(9, 4))]] for yy in (y - h / 2, y + h / 2)], m, .012)
        if plain: # held in a wing it is a few dots across, so it has a picture, a letter and two thick lines
            row(.2, .82, .1, .4, 'velvet') if e < 0 else (row(.2, .84, .16, .1, 'ink2'), row(.2, .84, -.08, .1, 'ink2'))
        elif e < 0: row(.2, .82, .13, .36, 'velvet' if cover == 'coverB' else cover); row(.42, .6, .13, .24, 'coin'); row(.35, .67, .13, .12, 'coin'); row(.18, .84, -.17, .06, 'ink2'); row(.18, .84, -.29, .06, 'ink2')
        else: row(.18, .4, .24, .19, cover); row(.48, .84, .3, .06, 'ink2'); row(.48, .84, .18, .06, 'ink2'); [row(.18, .84 - .2 * (q == 3), .06 - .12 * q, .06, 'ink2') for q in range(4)]
        for y in (-1, 1): c.box((e * (w + .02), y * (d / 2 + .05), .04), (.15, .15, .1), metal('gold'), .025)
    c.box((.12, -d / 2 - .1, .1), (.1, .3, .02), 'ribbon', .005, (34, 0, 0))
    return c.done(g)
def chest(g, at, s=1, turn=0, done=True, open=False, trim='gold'):
    """Small, bound and shut, with the green seal on it; or open and full."""
    c = Group(at, turn, s); w, d, h = .96, .66, .46; t = metal(trim)
    c.box((0, 0, h / 2 + .02), (w, d, h), 'oak', .025); [c.box((0, -d / 2 - .004, .1 + i * .15), (w - .02, .012, .012), 'oakD', 0) for i in range(1, 3)]
    half = [(x, z * 1.02) for x, z in arc(d / 2, 0, 180, few(18, 9))]; lid = Group((0, d / 2, h + .03), 0, 1, (-84 if open else 0, 0)); L = lambda x, ww, k, m: cut(lid, (x, -d / 2, 0), [(a * k, b * k) for a, b in half], ww, m, .012, (0, 0, 90))
    L(0, w, 1, 'oak')
    for x in (-w * .36, w * .36): L(x, .13, 1.06, t); c.box((x, 0, h / 2 + .02), (.13, d + .045, h + .03), t, .015); [c.ball((x, -d / 2 - .03, z), .028, metal('coinD')) for z in (.11, .37)]
    if open: lid.box((0, -d / 2, -.005), (w - .12, d - .12, .05), 'velvetD', .01)
    lid.done(c); c.box((0, 0, h - .02), (w + .03, d + .03, .075), t, .015)
    if open: c.ball((0, 0, h - .02), (w * .44, d * .46, .2), metal('coin'))
    elif not done: c.box((0, -d / 2 - .03, h), (.2, .06, .22), t, .02); c.ball((0, -d / 2 - .065, h), (.035, .015, .045), 'ink')
    if done: seal(c, (0, -d / 2 - .09, .44), .34, 'sealG', mark='tick')
    return c.done(g)
def coins(g, spots, r=.09):
    for i, (x, y, z) in enumerate(spots): o = g.rod((x, y, z), r, .035, metal('coin' if i % 3 else 'coinD'), ((i * 47 % 50) - 25, (i * 31 % 44) - 22, 0), .01, seg=20)
def smith(g, at, d, s=1, wide=(1, 0, 0)):
    """A smith's hammer, held where the haft is, its head at the far end of `d`."""
    c = Group(at, 0, s); c.rod((0, 0, .2), .05, .74, 'oakL'); c.box((0, 0, .58), (.5, .28, .28), metal('ironL'), .05); c.box((0, 0, .58), (.12, .3, .3), metal('gold'), .02); c.done(g); return along(c.o, d, wide)
def lens(g, at, s=1, tilt=(0, 0), turn=0):
    """Rock crystal in a gold ring."""
    c = Group(at, turn, s, tilt); c.tube([(math.cos(a) * .25, 0, math.sin(a) * .25) for a in [2 * math.pi * i / 20 for i in range(20)]], .055, metal('gold'), True); c.ball((0, 0, 0), (.24, .05, .24), 'tin'); c.tube([(-.13, -.055, .04), (-.09, -.06, .11), (-.02, -.06, .15)], .022, 'white'); c.rod((0, 0, -.46), .05, .38, 'oakD'); c.rod((0, 0, -.29), .06, .07, metal('gold')); return c.done(g)

# ── The owl ──
HEAD = 1.2
def hood(b, color, ears):
    m, dk = f'hat-{color}', f'hat-{color}D'; rows = []; n = few(48, 24); q = few(14, 7)
    for i in range(q + 1):
        r = []
        for j in range(n):
            p = 2 * math.pi * j / n; open_ = math.radians(61 - 7 * math.sin(p)); t = open_ + (math.pi - open_) * i / q
            d = Vector((math.sin(t) * math.cos(p), -math.cos(t), math.sin(t) * math.sin(p))); k = max(0, d.dot(Vector((0, .75, .66)))) ** 7 * .16
            r.append((d.x * .64, .02 + d.y * .595 + k * .65, HEAD + .02 + d.z * .555 + k * .35))
        rows.append(r)
    sheet(b, rows, m, .05, True); b.tube([(x * 1.01, y - .01, HEAD + (z - HEAD) * 1.01) for x, y, z in rows[0][::few(2, 3)]], .052, dk, True)
    for s in (-1, 1): # the feathers on his brow come out through the hood, and say how he feels
        e = Group((s * .4, -.02, HEAD + .37), 0, 1, (-4, s * ears)); e.rod((0, 0, .02), .15, .1, dk, (0, 0, 0), .04, .12)
        for x, h, a, q in ((0, .31, 0, 'owl'), (.095, .22, 26, 'owlD'), (-.08, .2, -18, 'owlD')): o = e.ball((s * x, 0 if x == 0 else .03, .05 + h * .55), (.085, .065, h * .72), q); o.rotation_euler = (0, math.radians(s * a), 0)
        e.done(b)
def cape(b, color):
    m, dk = f'hat-{color}', f'hat-{color}D'; n = few(60, 26); q = few(8, 3); rows = []
    for i in range(q + 1):
        k = i / q; r = .47 + .3 * k ** .8; z = 1.02 - .5 * k; row = []
        for j in range(n + 1): # open at the front, over the breast, and wider the lower it falls
            a = math.radians(-90 + 24 + 13 * k + (360 - 48 - 26 * k) * j / n); w = 1 + .02 * k * math.sin(a * 5); row.append((math.cos(a) * r * w, .02 + math.sin(a) * r * .86 * w, z))
        rows.append(row)
    sheet(b, rows, m, .05); b.tube(rows[-1][::few(2, 4)], .036, dk)
    for s in (-1, 1): p = rows[1][0 if s > 0 else -1]; b.ball((p[0], p[1] - .02, p[2] - .03), (.085, .06, .085), metal('gold'))
def eyes(b, mood, blink, look):
    for s in (-1, 1):
        x = s * .215; b.ball((x + s * .02, -.36, HEAD), (.29, .17, .31), 'face')
        if blink or mood == 'happy':
            b.ball((x, -.47, HEAD + .02), (.2, .085, .2), 'lid' if blink else 'face'); up = 1 if mood == 'happy' else -1; q = [(-.14, -.05), (-.085, .04), (0, .075), (.085, .04), (.14, -.05)]
            b.tube([(x + a, -.56 + abs(a) * .25, HEAD + .015 + c * up) for a, c in q], .036, 'pupil'); continue
        k = .82 if mood == 'worry' else 1
        b.ball((x, -.46, HEAD + .02), (.215, .085, .22), 'iris'); b.ball((x + look * .055 - s * .015, -.525, HEAD + .02), (.145 * k, .042, .155 * k), 'pupil'); b.ball((x + look * .055 + .04, -.565, HEAD + .085), (.045, .016, .05), 'white')
        if mood in ('firm', 'worry'): o = b.ball((x, -.462, HEAD + (.045 if mood == 'firm' else .09)), (.232, .115, .2), 'lid', True); o.rotation_euler = (0, math.radians(s * (-17 if mood == 'firm' else 22)), 0)
        t = {'firm': -.13, 'worry': .06}.get(mood, 0); b.tube([(s * .1, -.5, HEAD + .31 + t), (s * .24, -.46, HEAD + .37 + t * .3), (s * .4, -.37, HEAD + .27 - t)], .042, 'owlD')
def beak(b, mood):
    if mood in ('happy', 'worry'): b.ball((0, -.53, HEAD - .17), (.075, .07, .07 if mood == 'happy' else .055), 'velvetD'); b.rod((0, -.545, HEAD - .235), .075, .13, 'beakD', (115, 0, 0), .02, .02, 24)
    b.rod((0, -.575, HEAD - .1), .115, .25, 'beak', (138, 0, 0), .03, .018, 28); b.ball((0, -.505, HEAD - .035), (.1, .07, .07), 'beak')
def wing(b, s, hand):
    """One wing, used as an arm: a paddle from the shoulder to `hand`, the feathers at its end spread like fingers."""
    a = Vector((s * .5, -.02, .86)); h = Vector(hand); d = h - a; ln = d.length; wide = Vector((d.z, 0, -d.x)) if abs(d.x) + abs(d.z) > .25 else Vector((0, 0, 1))
    if wide.length < .2: wide = Vector((1, 0, 0))
    wide.normalize(); o = b.ball(a + d * .47, (.155, .1, ln * .6), 'owl'); along(o, d, wide)
    for f, l in ((-1, .165), (0, .21), (1, .165)): o = b.ball(h + wide * f * .082 + d.normalized() * .02, (.076, .066, l), 'owlD' if f else 'owl'); along(o, d.normalized() + wide * f * .4, wide)
P = {'down': (.7, -.2, .42), 'hip': (.66, -.36, .5), 'up': (.98, -.12, 1.42), 'wave': (1.1, -.12, 1.16), 'carry': (.4, -.74, .62), 'hold': (.45, -.66, .56), 'head': (.68, -.36, 1.34)}
def hero(at=(0, 0, 0), turn=0, size=1, color='claude', step=None, arms=('down', 'down'), hold=None, mood='smile', bob=0, lean=0, roll=0, blink=False, look=0, ears=30, hop=0):
    """The owl. `step` is a point in a stride from 0 to 1, or None standing; each arm is a pose by name or a wing tip's own point."""
    g = Group((at[0], at[1], at[2] + hop), turn, size * .93); hip = Group((0, 0, .4 + bob), 0, 1, (lean, roll)); b = Group((0, 0, -.4))
    b.ball((0, .02, .8), (.56, .5, .54), 'owl'); b.ball((0, -.1, .76), (.43, .43, .46), 'belly'); b.ball((0, .02, HEAD), (.56, .47, .47), 'owl')
    for z, x in ((.68, 0), (.52, -.15), (.52, .15)): y = -.1 - .43 * math.sqrt(1 - (x / .43) ** 2 - ((z - .76) / .46) ** 2) - .005; b.tube([(x - .085, y + .014, z + .045), (x, y - .014, z - .035), (x + .085, y + .014, z + .045)], .03, 'owl') # the breast's feathers: three, since seven came out as crumbs, and one over two, since two over one is a second face
    cape(b, color); hood(b, color, ears); eyes(b, mood, blink, look); beak(b, mood)
    for s, a in zip((-1, 1), arms): wing(b, s, (P[a][0] * s, *P[a][1:]) if isinstance(a, str) else a)
    if hold: hold(b)
    b.done(hip); hip.done(g)
    for s in (-1, 1):
        t = None if step is None else 2 * math.pi * (step + (.5 if s > 0 else 0)); f = (s * .23, -.06, .06) if t is None else (s * .2, -.05 + math.cos(t) * .4, .06 + max(0, math.sin(t)) * .2)
        g.ball((s * .23, .0, .38 + bob), (.2, .2, .17), 'owlD'); g.tube([(s * .23, 0, .36 + bob), (s * .22, f[1] * .5 - .02, .24 + (f[2] - .06) * .6), (f[0], f[1] + .05, f[2] + .02)], .085, 'beak')
        for q in (-1, 0, 1): o = g.ball((f[0] + q * .085, f[1] - .07 + abs(q) * .03, f[2]), (.068, .06, .16), 'beak'); along(o, (q * .45, -1, 0), (1, 0, 0))
    return g.done()

PX = .0212 # one pixel of the sheet: what only rises and falls does so by whole ones, so no edge shimmers
load = lambda b: scroll(b, (0, -.88, .5), .82, 0, .2, .92)
book = lambda b: tome(b, (0, -.8, .56), .66, 0, (44, 0), plain=True)
FRAMES = [
    *[dict(turn=14, bob=b) for b in (0, -PX)], dict(turn=14, blink=True),
    *[dict(turn=48, step=i / 8, bob=(0, 2, 3, 2)[i % 4] * PX, roll=math.cos(2 * math.pi * i / 8) * 3.5, arms=('carry', 'carry'), hold=load, lean=3) for i in range(8)],
    *[dict(turn=24, arms=('hold', 'hold'), look=l, bob=b, hold=book) for l, b in ((-1, 0), (1, -PX))],
    dict(turn=30, arms=('hip', (.78, -.42, 1.16)), mood='firm', lean=-3, hold=lambda b: smith(b, (.8, -.48, 1.2), (.16, .1, 1), 1)), dict(turn=20, lean=8, bob=-.03, arms=('hip', (.4, -.72, .72)), mood='firm', hold=lambda b: smith(b, (.4, -.8, .7), (.42, -.6, -.34), 1, (0, 0, 1))),
    *[dict(turn=26, arms=('hip', (x, -.68, z)), bob=o, look=1, hold=lambda b, x=x, z=z: lens(b, (x + .02, -.76, z + .42), 1.05)) for x, z, o in ((.52, .82, 0), (.66, .7, -PX))],
    dict(turn=6, arms=('hip', 'up'), ears=22), dict(turn=6, arms=('hip', 'wave'), bob=.02, ears=22),
    *[dict(turn=6, arms=('head', 'head'), mood='worry', lean=l, roll=l, ears=82) for l in (-3, 3)],
    dict(turn=4, arms=('wave', 'wave'), mood='happy', ears=18), dict(turn=4, arms=('up', 'up'), mood='happy', bob=.03, hop=.07, ears=18),
]

# ── The items ──
def item(g, look):
    if look == 'open': tome(g, (0, .06, .16), 1.0, 0, (34, 0))
    elif look == 'done': chest(g, (0, 0, 0), .98, 12)
    else: scroll(g, (0, .12, 0), 1, 14, .335, .98)

# ── The six places ──
def blocks(g, x0, x1, z0, z1, y, d, w=.42, h=.24):
    """A stone wall laid in courses, each stone its own block and one of three greys, always the same one."""
    n = round((z1 - z0) / h); h = (z1 - z0) / n; g.box(((x0 + x1) / 2, y, (z0 + z1) / 2), (x1 - x0 - .03, d - .05, z1 - z0 - .02), 'stoneD', 0)
    for r in range(n):
        x = x0 - (w / 2 if r % 2 else 0); i = 0
        while x < x1 - .01:
            a, b = max(x, x0), min(x + w, x1)
            if b - a > .05: g.box(((a + b) / 2, y, z0 + h * (r + .5)), (b - a - .015, d, h - .015), ('stone', 'stoneL', 'stone', 'stoneD')[(r * 5 + i * 3) % 4], .025)
            x += w; i += 1
def flask(g, at, r, m, neck=.3):
    turned(g, at, [(0, 0), (r * .7, .02), (r, r * .75), (r * .8, r * 1.35), (r * .32, r * 1.85), (r * .28, r * 1.85 + neck), (r * .36, r * 1.88 + neck)], m, 36); g.ball((at[0] - r * .42, at[1] - r * .78, at[2] + r * 1.05), (r * .13, r * .07, r * .24), 'white')
    g.rod((at[0], at[1], at[2] + r * 1.85 + neck * .55), r * .3, neck * .95, 'tin', bev=.01); g.rod((at[0], at[1], at[2] + r * 1.85 + neck), r * .38, .05, 'tin')
def bench(g, w, z, d, y):
    g.box((0, y, z), (w, d, .11), 'oak', .035); g.box((0, y - d / 2 + .03, z - .11), (w - .3, .07, .13), 'oakD', .02)
    for s in (-1, 1): cut(g, (s * (w / 2 - .26), y, 0), [(-.13, 0), (.13, 0), (.09, z * .5), (.14, z - .05), (-.14, z - .05), (-.09, z * .5)], d * .85, 'oakD', .025); g.box((s * (w / 2 - .26), y - d / 2 - .004, z), (.12, .03, .13), metal('iron'), .01)

def station(g, place):
    """What stands at each of the hall's six places: 2.6 across at most, its front edge at y 0."""
    if place == 'queue': # a waiting bench: the scrolls sit, and the hourglass says how long
        bench(g, 2.44, .52, .74, .4)
        scroll(g, (-.72, .3, .575), .86, 6, .17, .84); scroll(g, (-.72, .62, .575), .86, -5, .17, .84, False); scroll(g, (-.7, .46, .84), .86, 3, .17, .84)
        x, y, z = .3, .42, .575
        for h in (.05, 1.27): g.rod((x, y, z + h), .4, .1, 'oakD', bev=.03); g.rod((x, y, z + h + (.06 if h < 1 else -.06)), .34, .05, metal('gold'), bev=.015)
        for a in (30, 150, 270): g.rod((x + math.cos(math.radians(a)) * .31, y + math.sin(math.radians(a)) * .31, z + .66), .035, 1.12, 'oakL')
        turned(g, (x, y, z + .13), [(.24, 0), (.27, .12), (.24, .3), (.12, .46), (.045, .53), (.12, .6), (.24, .76), (.27, .94), (.24, 1.06)], clear('tin', .32)); turned(g, (x, y, z + .13), [(0, 0), (.22, .01), (.235, .1), (.13, .24), (0, .33)], 'sand'); turned(g, (x, y, z + .13), [(0, .55), (.1, .62), (.2, .76), (.2, .8), (0, .8)], 'sand'); g.rod((x, y, z + .45), .014, .3, 'sand', bev=0)
        candle(g, (.96, .42, .575), .34, .075)
    if place == 'reading': # the library
        w, h = 1.72, 1.8; x0 = -.3
        g.box((x0, .72, h / 2), (w - .1, .06, h - .1), 'soot', .01); [g.box((x0 + s * (w / 2 - .05), .5, h / 2), (.12, .56, h), 'oak', .03) for s in (-1, 1)]
        for z in (.07, .64, 1.2, h - .03): g.box((x0, .5, z), (w, .58, .1), 'oak' if z < h - .1 else 'oakD', .03)
        cut(g, (x0, .42, h), [(x, z * .72) for x, z in arc(.5, 0, 180, 18)], .4, 'oakD', .03); cut(g, (x0, .22, h + .03), [(x, z * .72) for x, z in arc(.38, 0, 180, 18)], .04, 'oak', .01); seal(g, (x0, .17, h + .16), .11, metal('gold'), 'coinD')
        cols = ('bookR', 'bookB', 'bookY', 'bookG', 'bookP', 'bookT')
        for r, z in enumerate((.12, .69, 1.25)):
            x = x0 - w / 2 + .15; i = 0
            while x < x0 + w / 2 - .22:
                bw = (.13, .17, .11, .15)[(i * 3 + r) % 4]; bh = (.41, .36, .44, .39)[(i + r * 2) % 4]; c = cols[(i * 5 + r * 2 + (i // 3)) % 6]
                if (r, i) in ((0, 6), (1, 3), (2, 8)): # one a shelf leans, as one always does
                    g.box((x + .11, .48, z + bh / 2 - .01), (bw, .38, bh), c, .025, (0, -14, 0)); x += .13
                else: g.box((x + bw / 2, .46, z + bh / 2), (bw - .01, .42, bh), c, .03); [g.box((x + bw / 2, .247, z + bh * k), (bw - .02, .02, .025), metal('gold'), 0) for k in (.22, .78)]
                x += bw; i += 1
        g.rod((.98, .42, .6), .33, .07, 'oakL', bev=.025); g.rod((.98, .42, .32), .06, .52, 'oakD'); g.rod((.98, .42, .05), .22, .08, 'oakD', r2=.12)
        g.box((.95, .42, .69), (.42, .32, .09), 'bookR', .02, (0, 0, 10)); g.box((.97, .42, .78), (.38, .29, .08), 'bookB', .02, (0, 0, -8)); candle(g, (.97, .42, .82), .3, .075)
    if place == 'building': # the forge: the fire behind, the anvil in front
        for s in (-1, 1): blocks(g, -.42 + s * .72 - .19, -.42 + s * .72 + .19, 0, 1.0, .55, .76, .38, .25)
        blocks(g, -1.33, .49, 0, .3, .55, .8, .46, .3); blocks(g, -1.14, .3, .3, 1.0, .9, .1, .4, .24); g.box((-.42, .84, .66), (1.1, .02, .74), 'soot', 0)
        g.box((-.42, .52, 1.06), (1.94, .86, .16), 'oakD', .03); [g.box((-.42 + s * .72, .08, 1.06), (.12, .03, .18), metal('iron'), .01) for s in (-1, 1)]
        fe = metal('iron'); tapered(g, (-.42, 0, 1.14), (1.8, .8, .52), (.72, .5, .66), .56, fe, .04); g.box((-.42, .52, 1.19), (1.86, .86, .09), metal('ironL'), .02); [g.ball((-.42 + (i - 3) * .27, .08, 1.19), .03, metal('gold')) for i in range(7)] # an iron hood, narrowing to the flue
        blocks(g, -.76, -.08, 1.68, 2.1, .66, .5, .34, .21)
        for x, y, z, a in ((-.42, .42, .37, 4), (-.5, .58, .37, -7), (-.4, .5, .47, 16)): g.rod((x, y, z), .065, .84, 'oakD', (0, 90, a), .015); [g.rod((x + e * .42 * math.cos(math.radians(a)), y + e * .42 * math.sin(math.radians(a)), z), .05, .02, 'ember', (0, 90, a), 0) for e in (-1, 1)]
        for i in range(8): g.ball((-.8 + i * .11, .36 + .05 * (i % 3), .32), (.06, .05, .04), ('ember', 'hot', 'soot')[i % 3])
        for x, y, s in ((-.42, .5, 1.9), (-.68, .52, 1.3), (-.16, .52, 1.4), (-.54, .42, 1.0), (-.28, .4, .9)): flame(g, (x, y, .36), s)
        g.rod((.88, .4, .2), .31, .4, 'oakD', r2=.28, bev=.03); g.rod((.88, .4, .405), .25, .02, 'oakL', bev=0); g.rod((.88, .4, .1), .325, .06, metal('iron'), bev=.01)
        m = metal('ironL'); g.box((.88, .4, .47), (.44, .3, .12), m, .03); g.box((.88, .4, .58), (.24, .22, .16), m, .03); g.box((.86, .4, .74), (.66, .34, .2), m, .04); g.rod((1.3, .4, .77), .11, .3, m, (0, 90, 0), .015, .015)
        g.box((.82, .34, .875), (.62, .12, .07), 'hot', .02, (0, 0, 14)); g.box((.44, .24, .875), (.2, .1, .05), metal('iron'), .01, (0, 0, 14))
    if place == 'checking': # the alchemist's table: nothing is true until it has been boiled
        g.box((0, .5, .72), (2.44, .86, .11), 'oak', .035); g.box((0, .14, .6), (2.2, .07, .16), 'oakD', .02); g.box((0, .5, .2), (2.1, .5, .07), 'oakD', .02)
        for s in (-1, 1): turned(g, (s * 1.02, .3, 0), [(.0, 0), (.09, 0), (.09, .1), (.055, .16), (.09, .34), (.055, .5), (.09, .56), (.09, .68), (0, .68)], 'oakD', 24); g.box((s * 1.02, .055, .72), (.14, .03, .14), metal('iron'), .01)
        x = -.72; [g.tube([(x + math.cos(a) * .3, .5 + math.sin(a) * .26, .78), (x + math.cos(a) * .2, .5 + math.sin(a) * .2, 1.08)], .03, metal('iron')) for a in (math.radians(v) for v in (210, 330, 90))]
        g.tube([(x + math.cos(a) * .23, .5 + math.sin(a) * .23, 1.08) for a in [2 * math.pi * i / 16 for i in range(16)]], .03, metal('iron'), True); flame(g, (x, .46, .8), .85); flask(g, (x, .5, 1.02), .33, 'potG', .26)
        flask(g, (.1, .52, .775), .28, 'potP', .2); g.tube([(-.72, .5, 1.92), (-.6, .5, 2.05), (-.2, .5, 2.02), (.06, .5, 1.8), (.1, .52, 1.46)], .045, 'tin')
        g.box((.8, .5, .82), (.72, .34, .08), 'oakD', .02); g.box((.8, .5, 1.12), (.72, .3, .07), 'oakL', .02); [g.box((.8 + s * .33, .5, .97), (.07, .32, .36), 'oakD', .02) for s in (-1, 1)]
        for i, c in enumerate(('potR', 'potB', 'potY')): px = .59 + i * .21; g.rod((px, .5, 1.07), .075, .44, c, bev=.03); g.rod((px, .5, 1.32), .08, .08, 'tin', bev=.02); g.ball((px, .5, 1.38), (.06, .06, .05), 'cork')
        g.box((-.1, .5, .3), (.5, .34, .12), 'bookB', .02, (0, 0, 6)); g.box((-.1, .5, .41), (.44, .3, .1), 'bookR', .02, (0, 0, -6)); scroll(g, (.62, .5, .235), .5, 8, .2, .9)
    if place == 'you': # the throne, between the house's banners: what waits here waits for you
        au = metal('gold'); g.box((0, .5, .08), (1.9, 1.0, .16), 'stone', .03); g.box((0, .56, .22), (1.5, .84, .14), 'stoneL', .03); g.box((0, .06, .245), (.62, .5, .03), 'velvet', .01); g.box((0, .02, .09), (.62, .06, .18), 'velvet', .01)
        for s in (-1, 1): # banner, pole and finial
            x = s * 1.02; g.rod((x, .86, 1.06), .035, 2.02, 'oakD'); g.rod((x, .8, 1.92), .03, .52, au, (0, 90, 0)); g.ball((x, .86, 2.1), .06, au); [g.ball((x + e * .27, .8, 1.92), .045, au) for e in (-1, 1)]
            cut(g, (x, .76, 1.9), [(-.23, 0), (.23, 0), (.23, -1.18), (0, -1.0), (-.23, -1.18)], .05, 'velvet', .015); cut(g, (x, .728, 1.9), [(-.23, -.07), (.23, -.07), (.23, -.13), (-.23, -.13)], .02, au, 0)
            for e in (-1, 1): g.rod((x + e * .085, .715, 1.46), .075, .03, au, (90, 0, 0), .008); g.rod((x + e * .085, .7, 1.46), .035, .03, 'velvetD', (90, 0, 0), .005)
            cut(g, (x, .715, 1.34), [(-.045, .05), (.045, .05), (0, -.06)], .03, au, .005)
        back = [(-.46, 0), (.46, 0), (.5, .98), *arc(.5, 0, 180, 20, 0, .98), (-.5, .98)]; cut(g, (0, .86, .3), back, .2, au, .05); cut(g, (0, .75, .34), [(x * .74, .12 + z * .86) for x, z in back], .07, 'velvet', .03)
        for i in range(3):
            for j in range(3 - i % 2): g.ball(((j - 1 + (i % 2) * .5) * .24, .705, .94 + i * .21), .035, au)
        for x, h in ((-.36, .16), (0, .22), (.36, .16)): z = 1.27 + math.sqrt(max(0, .25 - x * x)); g.rod((x, .86, z + h / 2 - .02), .085, h, au, bev=.02, r2=.045); g.ball((x, .86, z + h + .01), .075 if x else .115, au if x else 'gem')
        g.box((0, .5, .42), (1.02, .66, .3), au, .05); g.box((0, .46, .62), (.82, .6, .16), 'velvet', .07)
        for s in (-1, 1): g.box((s * .52, .46, .84), (.17, .66, .12), au, .05); g.box((s * .52, .2, .66), (.13, .13, .3), au, .03); g.ball((s * .52, .13, .87), .11, au)
    if place == 'finished': # the treasury: an arch, and under it what is done
        for s in (-1, 1): blocks(g, s * 1.02 - .2, s * 1.02 + .2, 0, 1.06, .66, .5, .4, .27); g.box((s * 1.02, .66, 1.1), (.48, .58, .09), 'stoneL', .03)
        for i in range(9): ends = [math.radians(20 * i + v) for v in (.5, 7, 13, 19.5)]; cut(g, (0, .66, 1.12), [(math.cos(a) * 1.22, math.sin(a) * .98) for a in ends] + [(math.cos(a) * .82, math.sin(a) * .63) for a in ends[::-1]], .54 if i == 4 else .5, 'stoneL' if i == 4 else ('stone', 'stoneD', 'stone', 'stoneL')[i % 4], .03)
        cut(g, (0, .88, 0), [(-.84, 0), (.84, 0), (.84, 1.12), *[(x, 1.12 + z * .78) for x, z in arc(.84, 0, 180, 20)], (-.84, 1.12)], .06, 'soot', 0)
        g.ball((0, .58, .0), (.82, .3, .5), metal('coin'), True); g.ball((-.24, .3, 0), (.72, .28, .13), metal('coin'), True); g.ball((.4, .28, 0), (.62, .26, .11), metal('coinD'), True)
        chest(g, (0, .46, .5), .86, 0, False, True)
        coins(g, [(math.cos(i * 2.4) * (.25 + .055 * i), .3 + math.sin(i * 2.4) * .16, .12 + .02 * (i % 4)) for i in range(14)]); coins(g, [(-.98, .16, .02), (.98, .12, .02), (-.05, .05, .03), (.84, .3, .05)])
        chest(g, (-.52, .3, .03), .74, 7); chest(g, (.5, .28, .03), .74, -7)
