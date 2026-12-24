/**
 * How each ride moves when it is reached or arrives (#697), by the rules in moves.ts: a pure function of time, at rest at both
 * ends. Every theme's model of a ride has the parts named here (scripts/art/rides.py), whatever they are in that theme: a
 * shuttle has no wheels, and hovers. Timetables are advisory.
 */
import type { Ride } from '../rides.ts';
import type { Move, Nudge } from './moves.ts';

const TAU = Math.PI * 2;
const over = (t: number, a: number, b: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const swing = (t: number, n: number) => Math.sin(t * TAU * n) * (1 - t) ** 1.4;
const hop = (t: number, a: number, b: number) => { const u = (t - a) / (b - a); return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; };
/** Out and back in one breath. */
const arc = (t: number) => Math.sin(Math.min(1, t) * Math.PI);
/** Turning forward, which is to the left; whole turns only, so it stops as it was. */
const roll = (t: number, turns: number): Nudge => ({ rz: TAU * turns * over(t, 0, 1) });
/** A puff or a bubble: up and gone, and then the next one where it was. */
const rise = (t: number, from: number, by: number): Nudge => {
  const gone = from + .5;
  return t < gone ? { y: over(t, from, gone) * by, size: 1 + hop(t, from, gone) * .25 - over(t, from + .2, gone) } : { size: over(t, gone, 1) };
};
/** The rod that joins two wheels goes round with the pins it hangs from, and stays level. */
const rod = (t: number, turns: number, r: number): Nudge => { const a = TAU * turns * over(t, 0, 1); return { x: Math.sin(a) * r, y: (1 - Math.cos(a)) * r }; };

export const RIDE_MOVES: Record<Ride, Move> = {
  own: { ms: 1300, at: (t) => ({ w1: roll(t, 2), w2: roll(t, 2), body: { y: (hop(t, .05, .4) + hop(t, .4, .75) * .6) * .07, rz: swing(t, 2) * .03 }, front: { y: (hop(t, 0, .25) + hop(t, .25, .5) + hop(t, .5, .75)) * .06, rz: swing(t, 3) * .05 } }) },
  train: { ms: 1500, at: (t) => ({ w1: roll(t, 2), w2: roll(t, 2), w3: roll(t, 3), w4: roll(t, 3), rod: rod(t, 2, .1), body: { y: Math.abs(swing(t, 4)) * .025 }, puff1: rise(t, 0, .3), puff2: rise(t, .12, .3) }) },
  ship: { ms: 1500, at: (t) => ({ body: { rz: swing(t, 2) * .13, y: swing(t, 1) * .05 }, puff1: rise(t, 0, .28), puff2: rise(t, .12, .28) }) },
  airship: { ms: 1500, at: (t) => ({ body: { y: arc(t) * .24, rz: swing(t, 1) * -.07 }, prop: roll(t, 4) }) },
  submarine: { ms: 1500, at: (t) => ({ body: { y: arc(t) * -.2, rz: swing(t, 1) * .09 }, scope: { ry: TAU * over(t, .1, .9) }, prop: roll(t, 4), bub1: rise(t, 0, .4), bub2: rise(t, .1, .35), bub3: rise(t, .2, .3) }) },
  dragon: { ms: 1300, at: (t) => { const flap = Math.sin(t * TAU * 4) * arc(t) * .45; return { root: { y: hop(t, .08, .72) * .26 + hop(t, .72, .92) * .05 }, body: { high: 1 - .07 * hop(t, .7, .9) }, head: { rz: swing(t, 2) * .12 }, wing1: { rz: flap }, wing2: { rz: -flap } }; } },
};
