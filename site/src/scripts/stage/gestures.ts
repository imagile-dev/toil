/**
 * The small things the crate does between presses (#697), as pure functions of time added to whatever pose he is in, so a
 * test can hold them to leaving everything as they found it. When he does them is idle.ts's business. Each gesture was
 * submitted for approval as a separate form of non-verbal communication.
 */
import type { Nudge } from '../../../../ui/src/live-icons/moves.js';
import { bump, over, ring, type Move, type Pose } from './motion.js';

/** One small thing he does: what it adds to the pose he is in, and nothing at either end, so he is left as he was found. */
interface Gesture { ms: number; add: (t: number, reach: Reach) => Pose }
/** Where his free hand goes for a wave: each scene built his arm a little differently. */
export interface Reach { rx: number; ry: number; rz: number }
export const UP: Reach = { rx: -1.7, ry: .6, rz: .7 };

/** How far the hand is up, and he goes on waving for as long as it is. */
const hand = (t: number) => over(t, .06, .24) - over(t, .8, .98);

export const GESTURES = {
  wave: {
    ms: 2300,
    add: (t, reach) => ({
      armL: { rx: reach.rx * hand(t), ry: (reach.ry + .3 * Math.sin(t * 34)) * hand(t), rz: reach.rz * hand(t) },
      hero: { ry: .1 * hand(t), rz: -.05 * hand(t), y: .07 * bump(t, .02, .2), high: -.05 * bump(t, 0, .1) - .04 * bump(t, .9, 1) },
      hat: { rz: .06 * ring(t, .1, .7, 2) },
      eyes: { high: -.5 * hand(t) },
    }),
  },
  look: {
    ms: 2600,
    add: (t) => {
      const side = bump(t, .02, .5) - bump(t, .46, .96);
      return { hero: { ry: .3 * side }, eyes: { x: .04 * side, high: -.88 * (bump(t, .44, .52) + bump(t, .9, .98)) }, hat: { ry: .1 * ring(t, .1, .9, 1.5) } };
    },
  },
  hop: {
    ms: 1100,
    add: (t) => ({ hero: { y: .3 * bump(t, .16, .56) + .1 * bump(t, .6, .86), high: -.1 * bump(t, 0, .2) - .09 * bump(t, .52, .66) + .04 * bump(t, .2, .4) }, hat: { y: .1 * bump(t, .3, .64) }, armL: { rx: -.5 * bump(t, .14, .62) }, eyes: { high: -.6 * bump(t, .2, .56) } }),
  },
} satisfies Record<string, Gesture>;

/** He says hello first. After that he goes round these. */
export const ROUND = ['wave', 'look', 'hop', 'wave', 'look'] as const satisfies readonly (keyof typeof GESTURES)[];

/** A gesture on top of the pose he is in: a parcel that is waiting at the barrier goes on waiting. */
export function gesture(from: Pose, name: keyof typeof GESTURES, reach = UP): Move {
  const { ms, add }: Gesture = GESTURES[name];
  return {
    ms,
    at: (t) => {
      const pose: Pose = { ...from };
      for (const [part, more] of Object.entries(add(t, reach)) as [string, Nudge][]) {
        const n: Nudge = { ...from[part] };
        for (const key of Object.keys(more) as (keyof Nudge)[]) n[key] = (n[key] ?? (key === 'size' || key === 'high' ? 1 : 0)) + (more[key] ?? 0);
        pose[part] = n;
      }
      return pose;
    },
  };
}
