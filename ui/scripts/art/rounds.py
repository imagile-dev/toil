"""The crew on its rounds (#697): the poses of whoever minds a Toil project's vehicle, walking round it, looking it over, and
caught at it by whoever pays for it. Every theme's crew has these from its own floor's poses (`FRAMES`), turned to face what is
behind them, so a theme's crew needs nothing drawn twice. rounds.ts in the app reads them by their place.
The vehicle has been inspected eleven times today. It has not moved."""
import math

# Where each crew's hands hang, so they can swing.
HANG = {'crate': (.68, -.08, .14), 'harvest': (.6, -.1, .06), 'starship': (.63, -.1, .36), 'realm': (.7, -.2, .42), 'sprawl': (.47, -.1, .76)}
WEARS = {'crate': 'crate', 'harvest': 'farm', 'starship': 'crew', 'realm': 'realm', 'sprawl': 'sprawl'}

def caught(theme): return dict(turn=4, arms=('wave', 'wave'), mood='worry', bob=.05)

def swing(theme, i):
    x, y, z = HANG[theme]; s = math.cos(2 * math.pi * i / 8) * .34
    return ((-x, y - s, z + abs(s) * .18), (x, y + s, z + abs(s) * .18))

def poses(theme, F):
    walk = [dict(F[3 + i], turn=66, arms=swing(theme, i), hold=None, lean=2) for i in range(8)]
    for w in walk: w.pop('fists', None); w.pop('gaze', None)
    facing = lambda f, turn, **k: dict(F[f], turn=turn, **k)
    return [
        *walk, # 0 to 7, to the right; the app turns the picture over for the left
        *[dict(turn=150, arms=('hip', 'hip'), lean=l, bob=b) for l, b in ((-5, 0), (-8, .01))], # 8, 9: up at it
        # The tool is in the near hand when they face the other way, so these are drawn to the left.
        facing(15, -112), facing(16, -112), # 10, 11: close, through whatever it looks closely through
        facing(11, -110), facing(12, -110), # 12, 13: writing it down
        facing(13, -112), facing(14, -112), # 14, 15: a tap
        caught(theme), dict(turn=4), dict(turn=4, blink=True), facing(17, 8), # 16 to 19: seen
        facing(19, 14), facing(21, 14), facing(11, 22), dict(turn=-16, look=-1), # 20 to 23: worried, pleased, reading, and a glance
    ]
