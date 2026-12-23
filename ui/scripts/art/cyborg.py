"""Sprawl's runner (#697), part of whom is on a maintenance contract: half a face of plate, one arm of metal, a long armoured
coat, and light in the agent's own colour. The rest is covered separately, under a policy nobody has been able to locate.
"""
from night import *

HEAD = Shape([(-.3, .075, .07, -.135, 2.4), (-.265, .115, .11, -.105, 2.6), (-.17, .18, .19, -.045, 2.7), (-.04, .212, .235, -.01, 2.6), (.07, .22, .25, .005, 2.4), (.17, .205, .235, .015, 2.2), (.25, .145, .17, .02, 2.1), (.285, .05, .06, .02, 2)])
TORSO = Shape([(.8, .215, .155, 0, 2.6), (.93, .2, .14, 0, 2.6), (1.08, .255, .175, -.005, 2.8), (1.22, .325, .2, 0, 3), (1.32, .33, .18, .01, 2.8), (1.4, .2, .13, .015, 2.4), (1.44, .11, .1, .01, 2)])
ONE = lambda v: v

def brow(h, x0, z0, x1, z1, y, m, r=.02): h.tube([(x0, y, z0), ((x0 + x1) / 2, y - .012, (z0 + z1) / 2 + .008), (x1, y, z1)], r, m)

def implant(h, mood, blink, look, light):
    """The eye that was fitted: a lens in a housing, and what its light does is most of the mood."""
    at = HEAD.at(247, .035); e = Bone(at, at + Vector((-.3, -1, .02)), (0, 0, 1)); e.M = e.M @ Matrix.Scale(1.2, 4); warn = neon('warn', 4) if mood == 'worry' else light
    e.rod((0, 0, -.005), .118, .09, 'gun', bev=.02); e.rod((0, 0, .045), .098, .03, 'hole', bev=.01); [e.rod((math.cos(a) * .104, math.sin(a) * .104, .04), .012, .02, 'mirror', bev=0, seg=8) for a in (.5, 2.1, 3.7, 5.3)]
    # Bone's own front is up, so -y here is the top of the head.
    L = lambda pts, r=.017: line(e, [(x, -y, .068) for x, y in pts], r, warn); C_ = lambda a0, a1, r, t=.023: L([(math.cos(math.radians(a0 + (a1 - a0) * i / 12)) * r, math.sin(math.radians(a0 + (a1 - a0) * i / 12)) * r) for i in range(13)], t)
    if blink: L([(-.06, 0), (.06, 0)], .014)
    elif mood == 'happy': C_(15, 165, .064, .029)
    elif mood == 'worry': L([(0, .072), (.068, -.048), (-.068, -.048), (0, .072)], .02)
    elif mood == 'wait': e.rod((0, 0, .062), .09, .014, warn, bev=0); e.rod((0, 0, .07), .036, .014, 'hole', bev=0)
    elif mood == 'firm': L([(-.07, .02), (.07, .02)], .02); e.ball((0, -.0, .066), (.034, .034, .012), warn)
    elif mood == 'read': L([(-.05, .032), (.05, .032)], .017); L([(-.05, -.032), (.022, -.032)], .017)
    else: C_(0, 360, .073, .019); e.ball((look * .025, 0, .066), (.027, .027, .012), neon('ice', 3))
    e.done(h)

def head(b, at, light, mood, blink, look, nod, turn=0):
    h = Group(at, turn, 1.17, (nod, 0)); s = HEAD; loft(h, s, 'skinN')
    # The metal half: jaw, cheek and temple, each its own plate, with the light of what is under it in the gaps.
    under = Shape([(z, w + .004, d + .004, y, n) for z, w, d, y, n in s.r]); patch(h, under, 150, 262, -.27, .2, 'hole', 0, .004, bev=0)
    patch(h, s, 168, 256, -.285, -.135, 'steelN', .008, .022); patch(h, s, 226, 260, -.115, -.03, 'steelN', .008, .02); patch(h, s, 158, 218, -.115, .09, 'steelN', .008, .02); patch(h, s, 196, 262, .115, .2, 'steelN', .008, .022); patch(h, s, 120, 188, .115, .235, 'gun', .008, .018)
    trace(h, s, [(264.5, .2), (264.5, .05), (264.5, -.1), (262, -.2), (258, -.285)], .008, light, .008); trace(h, s, [(166, -.125), (210, -.125), (258, -.125)], .007, light, .01)
    [h.rod(tuple(s.at(a, .175, .03)), .024, .04, 'mirror', (0, 90, a - 180), .006, seg=16) for a in (140, 162)]
    # The other half: a cheekbone, a nose, a human eye under a hard brow, and a mouth that has read the small print.
    h.ball(tuple(s.at(303, -.045, -.03)), (.075, .034, .045), 'skinN'); n = [s.at(271, .07, -.012), s.at(271, .0, .012), s.at(271, -.07, .034), s.at(271, -.092, -.01)]; cord(h, n, .026, 'skinN', (.5, .75, .9, .5))
    c = s.at(295, .035, -.012); h.ball(tuple(c), (.056, .03, .034), 'hole')
    if blink: h.tube([(c.x - .045, c.y - .03, c.z), (c.x + .045, c.y - .02, c.z)], .01, 'lip')
    elif mood == 'happy': h.tube([(c.x - .05, c.y - .03, c.z - .012), (c.x, c.y - .042, c.z + .03), (c.x + .05, c.y - .012, c.z - .012)], .014, 'hole')
    else: h.ball((c.x, c.y - .012, c.z - .002), (.045, .026, .027 if mood != 'firm' else .019), 'white_'); h.ball((c.x + look * .016, c.y - .036, c.z - (.01 if mood == 'read' else 0)), (.019, .01, .021), 'hole')
    tilt = {'worry': (.075, .125), 'firm': (.082, .115), 'happy': (.115, .12)}.get(mood, (.085, .11)); lo, hi = tilt if mood != 'worry' else (.13, .085); brow(h, c.x - .065, lo, c.x + .065, hi, c.y - .03, 'hairN')
    w = -.185; M = lambda pts: h.tube([tuple(s.at(a, z, .004)) for a, z in pts], .0125, 'lip')
    if mood == 'happy': patch(h, s, 266, 298, -.215, -.165, 'white_', .004, .006, 8, 4, 0); M([(264, w + .02), (280, w - .035), (300, w + .03)])
    elif mood == 'worry': M([(266, w - .015), (280, w + .01), (294, w - .02)])
    else: M([(265, w), (280, w - .004), (296, w + .012)])
    h.rod(tuple(s.at(357, -.02, .012)), .04, .05, 'skinN', (0, 80, 0), .015)
    implant(h, mood, blink, look, light)
    # Shaved on the metal side; on the other, hair cut hard at the jaw, thrown over from the parting, with cable plaited into the back.
    patch(h, s, 100, 236, .2, .283, 'stubble', .003, .004, 24, 6, bev=0)
    top = Shape([(-.12, .226, .25, .02, 2.4), (.1, .236, .262, .015, 2.3), (.19, .222, .25, .02, 2.2), (.28, .16, .18, .03, 2.1), (.315, .06, .07, .03, 2)]); patch(h, top, -34, 96, -.1, .2, 'hairN', .0, .035); patch(h, top, -84, 100, .19, .308, 'hairN', .0, .03)
    for i, a in enumerate((281, 296, 311, 327, 343, 360, 377, 395)):
        part = Vector((-.055 + .012 * i, -.17 + i * .042, .295 + .02 * math.sin(i * .7))); m1 = top.at(a, .235, .035); m2 = top.at(a + 7, .1 if i > 1 else .16, .055); end = top.at(a + (20 if i < 2 else 9), (.15, .11, .03, -.09, -.16, -.17, -.2, -.14)[i], .045 if i > 1 else .06)
        cord(h, [part, (part + m1) / 2 + Vector((0, 0, .05)), m1, m2, end], .05, 'hairT' if i % 3 == 1 else 'hairN', (.45, .9, 1.1, 1.0, .12))
    for i, (x, y, l) in enumerate(((.04, .25, .52), (.14, .22, .6), (-.07, .26, .46))):
        P_ = [Vector((x * .8, y * .9, .12)), Vector((x * 1.25, y + .09, -.02)), Vector((x * 1.45 + .02, y + .1, -.2)), Vector((x * 1.6 + .05, y + .07, -l))]; cord(h, P_, .03, 'gum' if i != 1 else 'hairT', (1, 1, 1, .85)); e = P_[-1]; h.rod((e.x, e.y, e.z), .035, .07, 'mirror', bev=.008, seg=16); h.ball((e.x, e.y, e.z - .045), .026, light)
    # Two lines jacked in behind the temple, down over the collar and in at the shoulder.
    for i, (a, x, m) in enumerate(((140, -.3, 'cu'), (162, -.34, 'gum'))): p = s.at(a, .175, .05); cord(h, [p, p + Vector((-.06, .02, .0)), Vector((x, .1 - i * .05, .0)), Vector((x - .02, .07 - i * .07, -.2)), Vector((x + .06, .06 - i * .06, -.36))], .021, m); h.rod((p.x - .012, p.y + .004, p.z), .03, .022, light, (0, 90, a - 180), .004, seg=16)
    h.done(b)

def hand(b, p, d, m, joint, s, fist=False, facing=(0, -1, 0)):
    """A palm and five fingers, bent when they have something to hold."""
    p = Vector(p); k = Bone(p, p + Vector(d), facing); k.M = k.M @ Matrix.Scale(1.38, 4); k.box((0, 0, .055), (.105, .055, .12), m, .02)
    for i in range(4):
        x = -.042 + i * .028; pts = [(x, 0, .11), (x, -.005, .16), (x, -.05, .175), (x, -.075, .135)] if fist else [(x, 0, .11), (x * 1.25, -.008, .165), (x * 1.4, -.03, .215 - abs(i - 1.5) * .012)]
        [k.tube([a, c], .0155, m) for a, c in zip(pts, pts[1:])]; [k.ball(q, .018 if j else .02, joint) for j, q in enumerate(pts[:-1])]; k.ball(pts[-1], .0155, m)
    t = -s; pts = [(t * .05, -.01, .03), (t * .085, -.035, .075), (t * .075, -.06, .115)]; [k.tube([a, c], .019, m) for a, c in zip(pts, pts[1:])]; [k.ball(q, .02, joint) for q in pts]; k.done(b)

def steel_arm(b, sh, p, light, pole, fist, facing):
    """Bearings, a bone, two pistons and the cables that feed them, with the light down the middle of it."""
    e, w = reach(sh, p, .33, .3, pole); sh = Vector(sh); f = (e - sh).cross(w - e); f = tuple(f) if f.length > .01 else (0, -1, 0)
    b.ball(sh, .118, 'steelN'); a = Bone(sh, e, (0, -1, 0)); L = a.len; a.rod((0, 0, .0), .125, .05, 'mirror', (90, 0, 0), .012); a.rod((0, -.1, 0), .05, .06, 'hole', (90, 0, 0), .01); ring(a, (0, -.13, 0), .042, .011, light, 20)
    a.rod((0, 0, L * .5), .042, L * .8, light, bev=0); [a.rod((0, 0, L * t), .072, .035, 'steelN', bev=.01) for t in (.34, .5, .66)]
    for x, m in ((-.075, 'mirror'), (.075, 'mirror')): a.rod((x, -.01, L * .42), .03, L * .42, 'steelN', bev=.008, seg=20); a.rod((x, -.01, L * .72), .017, L * .4, m, bev=0, seg=16)
    a.box((0, .06, L * .47), (.13, .04, L * .55), 'plateN', .015); cord(a, [(-.05, .07, .02), (-.12, .1, L * .4), (-.09, .08, L * .8), (-.03, .06, L)], .014, 'cu'); a.done(b)
    k = Bone(e - Vector(f).normalized() * .08, e + Vector(f).normalized() * .08); k.rod((0, 0, k.len / 2), .078, k.len, 'gun', bev=.015); k.rod((0, 0, k.len / 2), .05, k.len + .03, 'mirror', bev=.01); k.rod((0, 0, k.len / 2), .022, k.len + .045, light, bev=0); k.done(b)
    r = Bone(e, w, (0, -1, 0)); L = r.len; fore = Shape([(.05, .05, .05, 0, 2.4), (.1, .088, .078, 0, 2.6), (.17, .09, .08, 0, 2.8), (L - .06, .058, .054, 0, 2.6), (L - .02, .05, .048, 0, 2.4)])
    loft(r, fore, 'hole', 28, 12); [patch(r, fore, a0, a0 + 96, .07, L - .045, 'steelN', .006, .02, 10, 10) for i, a0 in enumerate((192, 312, 72))]; trace(r, fore, [(300, .08), (300, L - .05)], .011, light, .012); r.rod((0, 0, L - .01), .055, .04, 'mirror', bev=.01); r.rod((-.0, 0, L + .02), .036, .06, 'gun', bev=.008); r.done(b)
    hand(b, w + (w - e).normalized() * .02, w - e, 'steelN', 'gun', -1, fist, facing); return w

def coat_arm(b, sh, p, pole, fist, facing):
    e, w = reach(sh, p, .33, .3, pole); u = Bone(sh, e); L = u.len; loft(u, Shape([(-.05, .06, .06, 0, 2.2), (.02, .115, .115, 0, 2.3), (L * .5, .1, .098, 0, 2.3), (L + .03, .088, .085, 0, 2.2)]), 'coat', 30, 14); u.box((0, 0, L * .72), (.2, .195, .04), 'strap', .015); u.done(b); b.ball(tuple(e), .09, 'coat')
    el = Bone(e, w); L = el.len; s = Shape([(-.02, .08, .08, 0, 2.3), (.06, .098, .094, 0, 2.4), (L - .07, .092, .09, 0, 2.4), (L - .02, .1, .098, 0, 2.4)]); loft(el, s, 'coat', 30, 14); patch(el, s, 195, 345, .05, L - .08, 'plateN', .006, .022, 14, 8); [el.box((0, 0, z), (.215, .205, .032), 'strap', .012) for z in (.09, L - .1)]; loft(el, Shape([(L - .035, .1, .098, 0, 2.4), (L + .0, .108, .105, 0, 2.4)]), 'coatL', 30, 2); el.done(b)
    hand(b, w, w - e, 'gloveN', 'steelN', 1, fist, facing); return w

POSES = {'down': (.47, -.1, .76), 'up': (.52, -.12, 1.98), 'wave': (.66, -.14, 1.84), 'hip': (.3, -.16, .84), 'carry': (.25, -.46, 1.0), 'hold': (.2, -.42, 1.13), 'head': (.27, -.13, 1.72), 'pocket': (.33, -.12, .8)}
POLE = {'up': (1, .35, -.2), 'wave': (1, .2, -1), 'hip': (1, .5, -.1), 'head': (1, -.1, -.2), 'carry': (.6, .4, -1), 'hold': (.7, .3, -1)}
SKIRT = lambda sway, spread: Shape([(.26, .37 + spread, .29, .04 + sway, 2.6), (.5, .315 + spread * .6, .25, .03 + sway * .6, 2.6), (.78, .245, .185, .01, 2.6), (.95, .218, .158, 0, 2.6)])

LEG = .03 # how much taller than the coat was cut for
def cyborg(at=(0, 0, 0), turn=0, size=1, color='claude', step=None, arms=('down', 'down'), hold=None, mood='calm', bob=0, lean=0, blink=False, look=0, nod=0, jump=0, fists=(False, False), stance=.165, facing=((0, -1, 0), (0, -1, 0)), face=0):
    light = neon(color, 5); g = Group((at[0], at[1], at[2] + jump), turn, size); b = Group((0, 0, bob + LEG), 0, 1, (0, 0)); sw = 0 if step is None else math.sin(4 * math.pi * step) * .03 + .05
    u = Group((0, 0, .85), 0, 1, (lean, 0)); t = Group((0, 0, -.85)); s = TORSO
    # The body under it: a dark vest with ribs of plate, then the coat over the top.
    loft(t, s, 'cloth'); [patch(t, s, 246, 294, .86 + i * .085, .925 + i * .085, 'gun', .004, .02, 10, 4) for i in range(3)]
    out = Shape([(z, w + .022, d + .024, y, n) for z, w, d, y, n in s.r]); patch(t, out, lambda k: -66 + k * 4, lambda k: 246 - k * 4, .86, 1.41, 'coat', 0, .02, 44, 18)
    patch(t, out, 280, 322, 1.1, 1.29, 'plateN', .02, .026, 12, 8); patch(t, out, 208, 250, 1.12, 1.3, 'plateN', .02, .026, 12, 8)
    # One strip of light, from the collar down the open edge of the coat to its hem.
    trace(t, out, [(294, 1.4), (296, 1.3), (277, 1.09), (287, .96), (292, .87)], .03, light, .026)
    # The belt, the strap across the chest, and what hangs off them.
    loft(t, Shape([(.875, .232, .176, 0, 2.6), (.945, .228, .172, 0, 2.6)]), 'strap', 44, 2); t.box((.0, -.182, .91), (.1, .03, .085), 'mirror', .012); t.box((0, -.196, .91), (.055, .02, .045), 'hole', .006); [t.box((x, y, .88), (.1, .075, .13), 'coatL', .02, (0, 0, r)) for x, y, r in ((-.17, -.14, -28), (.185, -.13, 28))]
    trace(t, out, [(318, 1.36), (290, 1.22), (262, 1.07), (238, .96)], .021, 'strap', .035)
    # The collar stands up to the jaw, open at the throat, and its inside is lined.
    col = Shape([(1.34, .2, .17, .02, 2.4), (1.42, .185, .175, .02, 2.4), (1.53, .235, .225, .03, 2.5)]); patch(t, col, lambda k: -48 + k * 6, lambda k: 228 - k * 6, 1.34, 1.53, 'coat', 0, .028, 40, 8); patch(t, col, lambda k: -44 + k * 6, lambda k: 224 - k * 6, 1.36, 1.515, 'coatL', -.018, .012, 40, 6, bev=0); patch(t, col, lambda k: -46 + k * 6, lambda k: 226 - k * 6, 1.465, 1.545, tint(color), .004, .036, 40, 3)
    # A neck of rings, its feed line, and a spine that comes up over the collar.
    [t.rod((0, .01 - i * .008, 1.39 + i * .036), .088 - i * .002, .026, 'gun' if i % 2 else 'mirror', bev=.009) for i in range(5)]; t.rod((0, .0, 1.46), .07, .16, 'hole', bev=0); [cord(t, [(x, -.05, 1.38), (x * 1.25, -.085, 1.45), (x, -.06, 1.53)], .015, m) for x, m in ((-.07, 'cu'), (.07, 'gum'))]
    for i in range(6): z = 1.0 + i * .085; p = out.at(90, z, .03); t.box(tuple(p), (.12 - abs(i - 3) * .008, .06, .06), 'steelN', .016); t.ball((p.x, p.y + .034, p.z), .02, light if i == 4 else 'hole')
    head(t, (0, -.03, 1.83), light, mood, blink, look, nod, face)
    # Shoulders: a bare bearing on one side, two plates on the other.
    for sgn, a, fist, fc in zip((-1, 1), arms, fists, facing):
        name = a if isinstance(a, str) else None; p = POSES[a] if name else a; p = Vector((p[0] * sgn if name else p[0], p[1], p[2])); pole = POLE.get(name, (.8, .5, -.6)); pole = (pole[0] * sgn, pole[1], pole[2]); sh = (sgn * .37, .01, 1.315)
        if sgn < 0: w = steel_arm(t, sh, p, light, pole, fist, fc)
        else:
            w = coat_arm(t, sh, p, pole, fist, fc); d = Vector((1, 0, .45)) if p.z < 1.4 else Vector((.8, 0, .9)); k = Bone(Vector(sh) - d.normalized() * .02, Vector(sh) + d.normalized() * .2)
            for z, r in ((.045, .165), (.095, .135)): o = k.ball((0, 0, z - .02), (r * 1.12, r * 1.2, .11), 'plateN' if z < .05 else tint(color), half=True)
            k.done(t)
    if hold: hold(t)
    t.done(u); u.done(b)
    # The skirt of the coat, open in front, its edge lit down one side.
    sk = SKIRT(sw, .02 if step is None else .03); hem = .43; patch(b, sk, lambda k: -44 - k * 20, lambda k: 224 + k * 20, hem, .93, 'coat', 0, .022, 50, 18); patch(b, sk, lambda k: -44 - k * 8, 40, hem - .01, hem + .09, 'coatL', .014, .016, 24, 3); patch(b, sk, 140, lambda k: 224 + k * 8, hem - .01, hem + .09, 'coatL', .014, .016, 24, 3)
    trace(b, sk, [(292, .9), (301, .7), (309, .55), (311, .45)], .03, light, .026); patch(b, sk, 196, 226, .56, .82, 'plateN', .018, .022, 10, 8); patch(b, sk, 318, 346, .56, .82, 'plateN', .018, .022, 10, 8)
    b.done(g)
    for sgn in (-1, 1):
        if step is None: f = Vector((sgn * stance, .0 if sgn < 0 else -.05, .13)); toe = 0; out_ = sgn * 11
        else: q = 2 * math.pi * (step + (.5 if sgn > 0 else 0)); f = Vector((sgn * .11, -.02 + math.cos(q) * .34, .13 + max(0, math.sin(q)) * .2)); toe = max(0, math.sin(q)) * 26 - max(0, math.cos(q)) * 6; out_ = sgn * 3
        hip = Vector((sgn * .115, 0, (.84 + LEG + bob))); k, f = reach(hip, f, .395, .395, (sgn * .12, -1, 0)); a = Bone(hip, k); a_ = Shape([(0, .115, .125, 0, 2.3), (a.len * .5, .102, .108, 0, 2.3), (a.len, .078, .082, 0, 2.3)]); loft(a, a_, 'cloth', 26, 10); a.done(g)
        g.ball(tuple(k), .085, 'cloth'); c = Bone(k, f); L = c.len; sh_ = Shape([(-.02, .078, .082, 0, 2.3), (.1, .092, .1, .006, 2.4), (L, .078, .085, 0, 2.4)]); loft(c, sh_, 'gum', 26, 12); patch(c, sh_, 205, 335, -.03, .07, 'gun', .012, .024, 12, 5); patch(c, sh_, 212, 328, .09, L - .06, 'plateN', .008, .024, 12, 8); [c.box((0, .0, z), (.19, .205, .026), 'strap', .01) for z in (.12, L - .1)]; c.done(g)
        o = Group((f.x, f.y, f.z + .03), out_, 1.26, (toe, 0)); o.box((0, -.055, -.045), (.165, .3, .13), 'gum', .05); o.box((0, -.17, -.05), (.17, .12, .1), 'gun', .035); o.box((0, -.055, -.108), (.185, .345, .045), 'tar', .012); o.box((0, .1, -.02), (.12, .05, .14), 'plateN', .015); [o.box((0, -.02 - i * .045, .035 - i * .02), (.14, .02, .03), 'strap', .006) for i in range(2)]; o.done(g)
    return g.done()
