/**
 * The switchboard on the homepage (#697): press a kind of tool and the crate throws its plug to that socket. The move is a
 * pure function of time and of where the plug is now, so it can start from his hand, from another socket or from mid-air.
 * Switchboard.astro has the words, which do not wait for it. The previous operator's handover
 * notes consist of a single post-it reading "other one".
 */
import type { Nudge } from '../../../../ui/src/live-icons/moves.js';
import models from './models.json' with { type: 'json' };
import { bump, drop, glide, mix, over, ring, type Move, type Pose } from './motion.js';

/** Where the plug sits in each socket, and how big a lit lamp is: site.py measures them as it makes the models. */
const HOME = models.poses.switchboard as unknown as Record<string, Record<string, Nudge>>;
const LIT = models.shown;
export const SOCKETS = Object.keys(HOME).length;
export const PLUG_MS = 1100;
/** The moment the plug goes home, as a share of the move: the lamp and the button's own light wait for it. */
export const HOME_AT = .76;
/** How far in front of a socket the plug lines up before it goes in. */
const HOVER = .5;
/** His plug arm once the plug has gone: let down to his side, from where it was modelled holding it. */
export const ARM_DOWN = { rz: 1.42, ry: .35 } as const;

/** The move that takes the plug from wherever `from` has it to `socket` (from 0). */
export function plugMove(from: Pose, socket: number): Move {
  const name = `socket${socket + 1}`;
  const home = HOME[name]?.plug;
  if (!home) throw new Error(`The switchboard has no ${name}.`);
  const [hx, hy, hz, hr] = [home.x ?? 0, home.y ?? 0, home.z ?? 0, home.ry ?? 0];
  const was = from.plug ?? {};
  const [fx, fy, fz, fr] = [was.x ?? 0, was.y ?? 0, was.z ?? 0, was.ry ?? 0];
  // In his hand it is wound up and thrown; in a socket it is pulled straight out first.
  const held = 1 - Math.min(1, Math.hypot(fx, fy, fz) * 4);
  const pull = Math.max(0, hz + HOVER - fz) * (1 - held);
  const lift = .22 + .1 * Math.min(3, Math.hypot(hx - fx, hy - fy));
  const reach = .55 + .35 * over(hy, -.4, .8);

  const at = (t: number): Pose => {
    const go = over(t, .2, .62);
    const hit = bump(t, HOME_AT - .01, HOME_AT + .2);
    const push = drop(t, .64, HOME_AT);
    const rack = -.07 * hit;
    const out: Pose = {
      plug: {
        x: mix(fx, hx, go) + .1 * held * bump(t, 0, .3),
        y: mix(fy, hy, go) + lift * bump(t, .16, .66) - .16 * held * bump(t, 0, .3),
        z: mix(fz + pull * over(t, 0, .2), hz + HOVER, go) + .1 * bump(t, .54, .7) - HOVER * push + rack + .05 * ring(t, HOME_AT, 1, 2),
        ry: mix(fr, hr, over(t, .2, .56)),
        rz: .3 * ring(t, .22, .7, 1.5) + (was.rz ?? 0) * (1 - over(t, 0, .15)),
        high: 1 - .14 * bump(t, HOME_AT - .02, HOME_AT + .12),
      },
      rack: { z: rack, rx: -.03 * ring(t, HOME_AT, 1, 1.5) },
      [name]: { size: 1 + .16 * bump(t, HOME_AT - .03, HOME_AT + .13) },
      // He winds up, throws, watches it all the way, and is pleased with himself.
      hero: {
        ry: .16 * over(t, 0, .16) - .44 * over(t, .18, .36) + .28 * over(t, .74, .96),
        rz: -.05 * over(t, 0, .16) + .13 * over(t, .18, .34) - .08 * over(t, .6, .9),
        y: .1 * bump(t, .2, .42) + .15 * bump(t, .8, .98),
        high: 1 - .07 * bump(t, .02, .22) - .05 * bump(t, .38, .5) - .06 * bump(t, .74, .84),
      },
      armR: { rz: .5 * over(t, 0, .16) - (.5 + reach) * over(t, .18, .34) + (reach + ARM_DOWN.rz) * over(t, .74, .99) + .16 * bump(t, .9, 1), ry: -.5 * over(t, .18, .34) + (.5 + ARM_DOWN.ry) * over(t, .74, .99) },
      armL: { rz: .35 * bump(t, .16, .42) + .8 * bump(t, .78, 1) },
      eyes: { x: -.055 * over(t, .2, .36) + .055 * over(t, .84, .98), y: .03 * over(hy, -.4, .8) * (over(t, .24, .4) - over(t, .8, .95)), high: 1 - .85 * bump(t, .84, .93) },
    };
    for (let i = 0; i < SOCKETS; i++) {
      const size = mix(from[`lamp${i + 1}`]?.size ?? 1, 1, over(t, 0, .12));
      out[`lamp${i + 1}`] = { size: i === socket ? mix(size, LIT, glide(t, HOME_AT, HOME_AT + .06)) + .35 * bump(t, HOME_AT, HOME_AT + .16) : size };
    }
    // What an interrupted move left in anything else lets go as this one starts.
    const left = 1 - over(t, 0, .18);
    if (left > 0) for (const [part, n] of Object.entries(from)) {
      if (part.startsWith('lamp')) continue;
      const to: Nudge = (out[part] ??= {});
      for (const key of part === 'plug' ? ['high'] as const : ['x', 'y', 'z', 'rx', 'ry', 'rz', 'size', 'high'] as const) {
        const rest = key === 'size' || key === 'high' ? 1 : 0;
        if (n[key] !== undefined) to[key] = (to[key] ?? rest) + (n[key] - rest) * left;
      }
    }
    return out;
  };
  return { ms: PLUG_MS, at };
}
