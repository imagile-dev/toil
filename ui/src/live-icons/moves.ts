/**
 * How each 3D icon moves (#697). A move is a pure function of time: `t` runs from 0 to 1 over the move's length, and it nudges
 * the named parts from where they rest. Every move starts and ends at rest, so an icon can stop on its still picture. Parts
 * that arrive late are required to say so in advance.
 */

/** What a move may do to a part: turn it (radians), shift it, or size it. All zero, or 1 for `size`, is at rest. */
export interface Nudge { rx?: number; ry?: number; rz?: number; x?: number; y?: number; z?: number; size?: number; high?: number }
export interface Move { ms: number; at: (t: number) => Record<string, Nudge> }

const TAU = Math.PI * 2;
/** 0 to 1 while `t` crosses from `a` to `b`, eased at both ends. */
const over = (t: number, a: number, b: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** A swing that dies away: `n` swings over the move. */
const swing = (t: number, n: number) => Math.sin(t * TAU * n) * (1 - t) ** 1.6;
/** A hop: up and down once between `a` and `b`. */
const hop = (t: number, a: number, b: number) => { const u = (t - a) / (b - a); return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; };
/** A landing: a small give in the height as a hop ends at `at`. */
const land = (t: number, at: number) => 1 - .06 * hop(t, at, at + .12);
/** The whole icon leans to look at you and settles. */
const turn = (t: number, by = .35): Nudge => ({ ry: Math.sin(t * TAU) * by * (1 - t * .5) });

/** Every icon, in the order the still pictures sit in the theme's `icons` strip (scripts/art/build.mjs). */
export const ICONS_3D = ['risk', 'blocked', 'review', 'rules', 'ready', 'clear', 'summary', 'backlog', 'team', 'bell', 'plug', 'projects', 'paint', 'agent'] as const;
export type Icon3D = (typeof ICONS_3D)[number];

export const MOVES: Record<Icon3D, Move> = {
  risk: { ms: 1200, at: (t) => ({ root: turn(t, .18), sign: { rz: swing(t, 3) * .32, y: hop(t, 0, .35) * .12 } }) },
  blocked: { ms: 1100, at: (t) => ({ root: { rz: swing(t, 5) * .035 }, lock: { rz: swing(t, 3) * .5 }, chain: { size: 1 + Math.abs(swing(t, 5)) * .02 } }) },
  review: { ms: 1500, at: (t) => ({ root: turn(t, .15), hand: { rz: -TAU * over(t, .05, .85) }, clock: { rz: t > .8 ? Math.sin(t * 90) * .1 * (1 - t) * 5 : 0, y: hop(t, .8, 1) * .06 } }) },
  rules: { ms: 1200, at: (t) => ({ stamp: { y: (over(t, 0, .28) - over(t, .34, .44) + over(t, .52, .7) - over(t, .8, 1)) * .42, rx: (over(t, 0, .28) - over(t, .3, .42)) * -.25 }, mark: { size: t < .42 ? 1 - over(t, 0, .2) * .98 : .02 + over(t, .42, .5) * .98 } }) },
  ready: { ms: 1000, at: (t) => ({ root: turn(t, .15), cone: { y: hop(t, 0, .45) * .4 + hop(t, .45, .75) * .12, rz: swing(t, 2) * .2 } }) },
  clear: { ms: 1500, at: (t) => ({ cup: { ry: TAU * over(t, 0, .9), y: hop(t, 0, .8) * .16 } }) },
  summary: { ms: 1300, at: (t) => ({ root: turn(t, .2), needle: { rz: over(t, 0, .3) * 1.6 - over(t, .35, .75) * 1.75 + over(t, .75, 1) * .15 } }) },
  backlog: { ms: 1200, at: (t) => ({ a: { y: hop(t, .1, .5) * .12, high: land(t, .5) }, b: { y: hop(t, .2, .6) * .12, high: land(t, .6) }, c: { y: hop(t, 0, .62) * .4 + hop(t, .62, .8) * .06, ry: TAU / 4 * over(t, .05, .6) } }) },
  team: { ms: 1200, at: (t) => ({ a: { y: hop(t, 0, .4) * .22, high: land(t, .4) }, c: { y: hop(t, .2, .62) * .26, ry: swing(t, 1) * .3, high: land(t, .62) }, b: { y: hop(t, .45, .85) * .22, high: land(t, .85) } }) },
  bell: { ms: 1400, at: (t) => ({ bell: { rz: swing(t, 3) * .55 }, clap: { rz: -swing(Math.max(0, t - .05), 3) * .5 } }) },
  plug: { ms: 1100, at: (t) => ({ plug: { x: -.3 * over(t, 0, .35) + .3 * over(t, .5, .68), y: hop(t, 0, .5) * .06 }, root: { x: hop(t, .66, .8) * .04 } }) },
  projects: { ms: 1100, at: (t) => ({ a: { y: hop(t, 0, .45) * .16, high: land(t, .45) }, b: { y: hop(t, .12, .57) * .16, high: land(t, .57) }, c: { y: hop(t, .2, .8) * .3, ry: TAU / 4 * over(t, .2, .8), high: land(t, .8) } }) },
  paint: { ms: 1300, at: (t) => ({ roller: { y: (over(t, 0, .35) - over(t, .45, 1)) * .62 }, stripe: { high: 1 - (over(t, 0, .35) - over(t, .45, 1)) * .95 } }) },
  agent: { ms: 1200, at: (t) => ({ body: { rz: swing(t, 2) * .16, y: hop(t, 0, .4) * .22 + hop(t, .4, .7) * .08, ry: swing(t, 1) * .3 } }) },
};
