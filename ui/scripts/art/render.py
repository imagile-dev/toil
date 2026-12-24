"""Renders a theme's pictures (#697) to a folder of PNGs: `blender -b --factory-startup -P render.py -- <out> <name,name> <theme> [draft]`.
Crate's are here and in kit.py; every other theme has its floor in floors/<theme>.py (`hero`, `FRAMES`, `station` and `item`) and its
other scenes in sets/<theme>.py (`SCENES`, `vehicle` and `load`).
build.mjs runs it and packs what it made. Every picture is one entry here, so a new one is a line, not a project."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from stage import *

OUT, ONLY, THEME, *REST = sys.argv[sys.argv.index('--') + 1:]
ONLY, DRAFT = ONLY.split(','), 'draft' in REST # a draft is a quarter of the light, for looking at while a model is being made
relight = lambda scene, name: None # a theme whose light is its own changes the studio's here
want = lambda n: any(n.startswith(o) for o in ONLY)

def read(path):
    im = bpy.data.images.load(path); w, h = im.size; a = np.array(im.pixels[:], np.float32).reshape(h, w, 4); bpy.data.images.remove(im); return a

def under(path, alone):
    """Puts the shadow back under the thing, cleaned: the faint wash a soft light leaves everywhere goes, and nothing touches
    the picture's edge. The thing was shot alone as well, so its own outline is never touched and stays smooth."""
    both, a = read(path), read(alone); os.remove(alone); h, w = a.shape[:2]; o = a[..., 3]
    s = np.where(o < .999, (both[..., 3] - o) / np.maximum(1 - o, 1e-3), 0); s = np.clip((s - .2) / .8, 0, 1) * .72
    x = np.minimum(np.arange(w), np.arange(w)[::-1]) / (w * .1); y = np.minimum(np.arange(h), np.arange(h)[::-1]) / (h * .06)
    s = s * np.clip(np.minimum(x[None, :], y[:, None]), 0, 1); al = o + s * (1 - o)
    a[..., :3] = a[..., :3] * (o / np.maximum(al, 1e-4))[..., None]; a[..., 3] = al
    im = bpy.data.images.new('out', w, h, alpha=True); im.pixels = a.ravel(); im.filepath_raw = path; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)

def adrift(path):
    """The shade under a thing that floats: soft, in the middle and well below it. The studio's own light would throw it to one side, as if it had been dropped."""
    a = read(path); h, w = a.shape[:2]; o = a[..., 3]; y, x = np.mgrid[0:h, 0:w]; q = ((x / w - .5) / .4) ** 2 + ((y / h - .13) / .075) ** 2 # the picture's rows count from its foot
    s = np.clip(1 - q, 0, 1) ** 1.6 * .42; al = o + s * (1 - o); a[..., :3] = a[..., :3] * (o / np.maximum(al, 1e-4))[..., None]; a[..., 3] = al
    im = bpy.data.images.new('out', w, h, alpha=True); im.pixels = a.ravel(); im.filepath_raw = path; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)

def swell(path):
    """Lets a coat run half a pixel past its edge, in its own shade. Laid over the picture exactly edge to edge, the old colour showed through both as a thin line round everything."""
    a = read(path); h, w = a.shape[:2]; p = np.pad(np.dstack([a[..., :3] * a[..., 3:], a[..., 3:]]), ((1, 1), (1, 1), (0, 0))); near = np.stack([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
    o = a[..., 3]; al = np.maximum(o, near[..., 3].max(0) * .85); q = near.sum(0) + p[1:-1, 1:-1] * 4; a[..., :3] = np.where(o[..., None] > .98, a[..., :3], q[..., :3] / np.maximum(q[..., 3:], 1e-4)); a[..., 3] = al
    im = bpy.data.images.new('out', w, h, alpha=True); im.pixels = a.ravel(); im.filepath_raw = path; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)

def pic(name, size, look, width, build, pitch=22, yaw=0, samples=40, shadow=True, afloat=False, dress=None):
    if not want(name): return
    size = [v * (1 if DRAFT else 2) for v in size] # drawn at twice the size and scaled down by build.mjs, so every edge comes out even
    relight(stage(*size, look, width, pitch, yaw, 8 if DRAFT else samples), name.replace('ride-', 'dock-')); g = Group(); build(g); g.done(); dress and dress(); p = os.path.join(OUT, name + '.png')
    if dress: shot(p); return swell(p)
    if not shadow: return shot(p)
    if afloat: shot(p); return adrift(p)
    shot(p + '.alone.png'); floor(); shot(p); under(p, p + '.alone.png')

# ── The floor: each agent's worker, the six places, an item in each column ──
box_ = lambda b: crate(b, (0, -.92, 0), .5)
def item(g, look): crate(g, (0, 0, 0), .88 if look == 'open' else .9, look, turn=0 if look == 'open' else 14)
FRAMES = [
    *[dict(turn=16, bob=b, arms=('down', 'down')) for b in (0, -.02)], dict(turn=16, blink=True),
    *[dict(turn=48, step=i / 8, bob=abs(math.sin(2 * math.pi * i / 8)) * .05, arms=('carry', 'carry'), hold=box_, lean=3) for i in range(8)],
    *[dict(turn=22, arms=('hold', 'hold'), look=l, bob=b, hold=lambda b: clipboard(b, (.12, -.76, .16), 0, (-24, 0), .66)) for l, b in ((-1, 0), (1, -.02))],
    dict(turn=34, arms=('hip', (.76, -.5, .84)), mood='firm', hold=lambda b: hammer(b, (.76, -.5, .82), 90, (0, 28), 1.1)), dict(turn=34, lean=7, bob=-.03, arms=('hip', (.66, -.9, .4)), mood='firm', hold=lambda b: hammer(b, (.66, -.9, .4), 90, (0, 78), 1.2)),
    *[dict(turn=40, arms=('hip', (.5, -.8, z)), bob=o, hold=lambda b, z=z: scanner(b, (.5, -.88, z), 0)) for z, o in ((.44, 0), (.32, -.02))],
    *[dict(turn=6, arms=('hip', a), mood='smile', bob=o) for a, o in (((.86, -.12, 1.2), .0), ((1.05, -.12, 1.02), .02))],
    *[dict(turn=8, arms=((-.52, -.5, .84), (.52, -.5, .84)), mood='worry', lean=l) for l in (-3, 3)],
    dict(turn=6, arms=('up', 'up'), mood='happy', bob=.0), dict(turn=6, arms=('wave', 'wave'), mood='happy', bob=.06),
]
if THEME != 'crate':
    import importlib; cast = importlib.import_module(f'floors.{THEME}'); hero, FRAMES, station, item = cast.hero, cast.FRAMES, cast.station, cast.item; relight = getattr(cast, 'light', relight)
import rounds
assert len(FRAMES) == 23, 'picture.ts reads the poses by their place in the sheet'
FRAMES = [*FRAMES, rounds.caught(THEME)] # looked at
def sheet(name, poses, size, look, width, pitch, lit, samples, **who):
    """One person in many poses, a picture each, which build.mjs lays six across."""
    relight(stage(size, size, look, width, pitch, 0, 8 if DRAFT else samples), lit); base = list(bpy.data.objects)
    for i, f in enumerate(poses):
        for o in [o for o in bpy.data.objects if o not in base]: bpy.data.objects.remove(o, do_unlink=True)
        hero(**who, **f); shot(os.path.join(OUT, f'{name}-{i:02d}.png'))
for agent in ('claude', 'codex', 'copilot', 'none'):
    if want(f'worker-{agent}'): sheet(f'worker-{agent}', FRAMES, 288, (.0, 0, .84), 2.7, 18, f'worker-{agent}', 32, color=agent)
for p in ('queue', 'reading', 'building', 'checking', 'you', 'finished'): pic(f'station-{p}', (400, 340), (0, .3, 1.05), 3.0, lambda g, p=p: station(g, p), 18)
for l in ('shut', 'open', 'done'): pic(f'item-{l}', (128, 128), (0, 0, .45), 1.62 if l == 'open' else 1.2, lambda g, l=l: item(g, l), 24, 0, 32)

# ── The dock: the sprint's truck, empty, and its load, a row at a time. Every theme's has ten things in two rows of five,
# each inside its own fifth of the row, because dock.tsx shows as many as the sprint has done by cutting the row between them. ──
load = lambda g, i: crate(g, *LOAD(i)); riding = any(o.startswith('ride') for o in ONLY)
if THEME != 'crate':
    if not (riding or any(want(n) for n in ('dock', 'hero', 'splash', 'lost', 'carry', 'event', 'rounds'))): sys.exit(0)
    own = importlib.import_module(f'sets.{THEME}'); truck, load = own.vehicle, own.load
if want('rounds'): sheet('rounds', rounds.poses(THEME, FRAMES), 432, (0, 0, .84), 2.7, 14, 'hero', 32, color=rounds.WEARS[THEME])
def held_out(g):
    truck(g)
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVE'): o.is_holdout = True
def row(n):
    def make(g): held_out(g); [load(g, n * 5 + i) for i in range(5)]
    return make
DOCK = ((960, 480), (-.35, 0, 1.05), 5.7)
pic('dock-truck', *DOCK, lambda g: truck(g), 14); pic('dock-row1', *DOCK, row(0), 14, shadow=False); pic('dock-row2', *DOCK, row(1), 14, shadow=False)
# The rides a person can pick instead (rides.py), seen exactly as the theme's own is and lit as it is, because they carry its load.
# Each has two more pictures, of the parts a person can paint, plain: in a coloured light they would be that light's colour before anybody chose one.
if riding:
    import rides; skin = rides.Skin(THEME)
    def ridden(n):
        def make(g): skin.ride = n; rides.RIDES[n](g, skin)
        return make if n != 'own' else lambda g: truck(g)
    for n in ('own', *rides.RIDES):
        if n != 'own': pic(f'ride-{n}', *DOCK, ridden(n), 14, afloat=n in rides.AFLOAT)
        lit = relight; relight = lambda scene, name, lit=lit: (lit(scene, name), rides.plain(scene))
        for area in ('paint', 'trim'): pic(f'ride-{n}-{area}', *DOCK, ridden(n), 14, shadow=False, dress=lambda area=area, n=n: rides.only(area, rides.OWN[THEME] if n == 'own' else None, .5 if THEME == 'sprawl' else .86))
        relight = lit
# A theme's other scenes, each at the size build.mjs packs, seen as Crate's are unless it says otherwise: name: build, or (build, look, width, pitch).
VIEWS = {'hero': ((300, 320), (0, 0, .92), 2.6, 14), 'splash': ((720, 520), (.1, 0, .95), 4.3, 18), 'lost': ((640, 400), (.25, 0, .85), 4.1, 16), 'carry': ((192, 192), (.05, 0, .82), 2.4, 14), 'event': ((192, 192), (0, 0, .64), 2.15, 18)}
if THEME != 'crate':
    for name, how in own.SCENES.items(): size, *view = VIEWS[name.split('-')[0]]; build, *how = how if isinstance(how, tuple) else (how,); view = how or view; pic(name, size, view[0], view[1], build, view[2])
    sys.exit(0)
H = ((300, 320), (0, 0, .92), 2.6)
pic('hero-happy', *H, lambda g: hero(turn=20, arms=('up', 'up'), mood='happy', bob=.03), 14)
pic('hero-wave', *H, lambda g: hero(turn=20, arms=('hip', 'wave')), 14)
pic('hero-worry', *H, lambda g: hero(turn=18, arms=((-.52, -.5, .84), (.52, -.5, .84)), mood='worry', lean=-3), 14)
pic('hero-list', *H, lambda g: hero(turn=22, arms=('hold', 'hold'), hold=lambda b: clipboard(b, (.1, -.76, .12), 0, (-20, 0), .74)), 14)

# ── The moments: the splash, the wait, nothing here, and six events ──
def splash(g): pallet(g, (-.35, 0, 0), 1.7, 1.3); hero((-.35, -.05, .24), 20, 1, arms=('hold', 'wave'), hold=lambda b: clipboard(b, (-.34, -.72, .14), 0, (-14, 0), .68)); [crate(g, (x, .15, z), .66, 'shut', turn=t) for x, z, t in ((1.0, 0, 8), (1.72, 0, -10), (1.36, .6, 14))]; cone(g, (-1.55, -.5, 0), .8)
pic('splash', (720, 520), (.1, 0, .95), 4.3, splash, 18)
def lost(g):
    g.box((0, 0, .1), (0, 0, 0), 'ink', 0) if 0 else None
    hero((-.95, 0, 0), 38, 1, arms=((-.4, -.6, .3), (.34, -.62, .74)), hold=lambda b: (b.rod((.18, -.68, .6), .1, .42, 'steelD', (90, 0, 0), .02, .08), b.rod((.18, -1.04, .6), .13, .4, 'steel', (90, 0, 0), .02), b.rod((.18, -1.25, .6), .11, .02, 'glass', (90, 0, 0), 0)))
    crate(g, (.75, .25, 0), .62, 'open', turn=-14); cone(g, (1.5, -.15, 0), .72)
pic('lost', (640, 400), (.25, 0, .85), 4.1, lost, 16)
pic('carry', (192, 192), (.05, 0, .82), 2.4, lambda g: hero(turn=40, step=.05, arms=('carry', 'carry'), hold=box_, lean=3), 14)
E = ((192, 192), (0, 0, .64), 2.15)
pic('event-signed', *E, lambda g: crate(g, (0, 0, 0), 1.1, 'done', turn=-10), 20); pic('event-passed', *E, lambda g: sign(g, (0, 0, -.1), 'green', 'tick', -8, 1.35), 14, 0, 40, False); pic('event-failed', *E, lambda g: crate(g, (0, 0, 0), 1.1, 'failed', turn=-10), 20)
pic('event-cleared', *E, lambda g: (padlock(g, (0, 0, .38), 1.75, 0, True),), 18); pic('event-merged', (192, 192), (-.35, 0, 1.0), 5.5, lambda g: truck(g, 5), 20); pic('event-ended', *E, lambda g: trophy(g, (0, 0, 0), 1.4), 18)
