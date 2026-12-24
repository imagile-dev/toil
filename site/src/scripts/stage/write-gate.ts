/**
 * The write gate (#697): what happens to a read, to a change that is missing a yes, and to one that has both. The three moves are
 * pure functions of time from the same resting stage, and each is led by a short clear-up when something is still standing on
 * the belt. `verdict` is toil's own rule in one line, and WriteGate.astro's words follow it
 * whether or not anything moves.
 * Appeals against the barrier are heard by the barrier.
 */
import type { Nudge } from '../../../../ui/src/live-icons/moves.js';
import models from './models.json' with { type: 'json' };
import { blend, bump, drop, glide, mix, over, ring, type At, type Move, type Pose } from './motion.js';

export type Outcome = 'read' | 'noFlag' | 'writesOff' | 'neither' | 'written';

/** toil's own order (src/core/run.ts): a read asks nothing, then the connection, then the call. */
export function verdict(kind: 'read' | 'change', writes: boolean, flag: boolean): Outcome {
  if (kind === 'read') return 'read';
  if (writes) return flag ? 'written' : 'noFlag';
  return flag ? 'writesOff' : 'neither';
}

const AT = models.poses.gate as unknown as Record<'stopped' | 'passed' | 'read', Record<string, Nudge>>;
const LIT = models.shown;
const PITCH = models.beltPitch;
const STOP = AT.stopped.parcel!.x!;
const OUT = AT.passed.parcel!.x!;
const SENT = AT.read.letter!.x!;
const SHUT = AT.stopped.barrier!.rx!;
/** How far the stamp falls to meet the parcel, and how far it is raised first. */
const FALL = Math.abs(models.stampDrop);
const RAISE = .16;
/** How far the scanner's bar comes down to look inside a parcel. */
const SCAN = Math.abs(models.scanDrop);

const lamp = (t: number, at: number): Nudge => ({ size: mix(1, LIT, glide(t, at, at + .05)) + .4 * bump(t, at, at + .14) });
/** The belt turns under what it carries; one slat is like the next, so it never runs out. */
const belt = (moved: number): Nudge => ({ x: moved % PITCH });
/** Steps out of the way while the belt runs, and back when it is done. */
const aside = (t: number, back: number): Nudge => ({ size: Math.max(.001, 1 - over(t, 0, .12) + over(t, back, back + .1) + .18 * bump(t, back + .02, back + .12)), y: .12 * bump(t, 0, .14) });

/** A read goes over the belt like a paper plane, and nothing stands in its way. `VERDICT.read` is when the lamp turns green. */
const read: Move = {
  ms: 1000,
  at: (t) => {
    const go = over(t, .12, .74);
    return {
      letter: { x: SENT * go - .12 * bump(t, 0, .2), y: .34 * bump(t, .08, .78), rz: .16 * bump(t, 0, .2) - .22 * bump(t, .16, .5) + .16 * bump(t, .5, .8), rx: .3 * ring(t, .14, .8, 2), high: 1 - .12 * bump(t, .7, .84) },
      scanner: { y: -.7 * SCAN * bump(t, .2, .56) },
      lampG: lamp(t, VERDICT.read),
      hero: { ry: -.2 * bump(t, .1, .7), y: .12 * bump(t, .72, .92), high: 1 - .05 * bump(t, .66, .76) - .05 * bump(t, .9, 1) },
      eyes: { x: -.05 * (over(t, .02, .14) - over(t, .4, .74)), high: 1 - .88 * bump(t, .78, .88) },
      armL: { rz: .5 * bump(t, .7, .98) },
    };
  },
};

/** A change missing a yes: the barrier drops, the parcel runs into it, and the crate shakes his head. */
const stopped: Move = {
  ms: 1150,
  at: (t) => {
    const go = drop(t, .06, .44) * .35 + over(t, .06, .5) * .65;
    const slam = drop(t, .16, .32);
    const hit = bump(t, .42, .62);
    return {
      parcel: { x: STOP * go - .07 * bump(t, 0, .14) + .1 * hit, rz: .05 * bump(t, .02, .2) - .15 * hit + .03 * ring(t, .6, .8, 1), high: 1 - .07 * hit },
      belt: belt(STOP * go),
      letter: aside(t, .8),
      scanner: { y: -SCAN * bump(t, .1, .42) },
      barrier: { rx: SHUT * slam - .12 * bump(t, 0, .18) - .1 * bump(t, .31, .42), rz: .07 * ring(t, .48, .8, 2) },
      lampR: lamp(t, VERDICT.stopped),
      hero: { ry: .34 * ring(t, .52, 1, 2.5) - .1 * bump(t, .1, .5), high: 1 - .06 * bump(t, .46, .6) },
      eyes: { x: -.05 * (over(t, .02, .12) - over(t, .4, .54)), high: 1 - .7 * bump(t, .52, .9) },
    };
  },
};

/** A change with both: it stops under the stamp, the stamp comes down with all its weight, and it goes on its way. */
const passed: Move = {
  ms: 1450,
  at: (t) => {
    const go = over(t, .04, .32);
    const off = over(t, .62, .88);
    const fall = drop(t, .37, .46);
    const thump = bump(t, .445, .56);
    return {
      parcel: {
        x: mix(STOP * go, OUT, off) - .07 * bump(t, 0, .1) + .05 * bump(t, .3, .38) - .06 * bump(t, .56, .68) + .07 * bump(t, .86, .97),
        rz: .05 * bump(t, .02, .14) - .06 * bump(t, .28, .38) + .07 * bump(t, .6, .74) - .05 * bump(t, .84, .96),
        high: 1 - .24 * thump + .09 * bump(t, .54, .64) - .04 * bump(t, .62, .7),
      },
      mark: { size: mix(1, LIT, glide(t, .46, .52)) + .25 * bump(t, .47, .62) },
      belt: belt(mix(STOP * go, OUT, off)),
      letter: aside(t, .88),
      scanner: { y: -SCAN * bump(t, .06, .3) },
      stamp: { y: RAISE * over(t, .22, .36) - (RAISE + FALL) * fall - .1 * thump + (FALL) * over(t, .54, .68) + .03 * ring(t, .68, .86, 1), rz: -.05 * bump(t, .24, .4), high: 1 + .06 * bump(t, .38, .46) - .1 * thump },
      barrier: { rx: .05 * ring(t, .46, .7, 2) },
      lampG: lamp(t, VERDICT.written),
      hero: { y: .05 * bump(t, .46, .54) + .2 * bump(t, .7, .86), ry: -.16 * bump(t, .06, .6), high: 1 - .07 * bump(t, .46, .56) - .06 * bump(t, .64, .72) - .07 * bump(t, .84, .93) },
      eyes: { x: -.05 * (over(t, .02, .12) - over(t, .6, .84)), y: .02 * bump(t, .22, .5), high: 1 - .88 * bump(t, .455, .53) },
      armL: { rz: .45 * bump(t, .68, .92) },
    };
  },
};

/** When each outcome is decided, as a share of its move: the lamp lights and the words arrive together. */
export const VERDICT = { read: .62, stopped: .46, written: .5 } as const;
export const MOVES = { read, stopped, passed };

/** How long the clear-up takes. The thing standing on the belt is gone at its middle, which is when it changes places. */
export const CLEAR_MS = 280;
const ITEMS = ['parcel', 'letter'] as const;
const still = (from: Pose) => Object.entries(from).every(([part, n]) => part === 'belt' || Object.entries(n).every(([key, v]) => Math.abs((v ?? 0) - (key === 'size' || key === 'high' ? 1 : 0)) < .002));

/** From wherever the stage is to rest: what was sent vanishes and is back at the start, and the rest eases home. */
export function clearing(from: Pose): At {
  return (t) => {
    const pose = blend(from, {}, over(t, 0, 1));
    for (const item of ITEMS) {
      const was = from[item];
      if (!was) continue;
      const moved = Math.abs(was.x ?? 0) > .01 || (was.size ?? 1) < .9;
      pose[item] = !moved ? (pose[item] ?? {}) : t < .5
        ? { ...was, size: Math.max(.001, (was.size ?? 1) * (1 - over(t, .05, .46))) }
        : { size: Math.max(.001, over(t, .54, .9) + .16 * bump(t, .66, 1)) };
    }
    // Stamped is stamped until it is out of sight.
    if (from.mark && Math.abs(from.parcel?.x ?? 0) > .01) pose.mark = { size: t < .5 ? from.mark.size ?? 1 : 1 };
    return pose;
  };
}

/** A move from the stage as it stands, and when its verdict falls, in milliseconds. */
export function send(outcome: Outcome, from: Pose): Move & { verdict: number } {
  const [move, at] = outcome === 'read' ? [read, VERDICT.read] : outcome === 'written' ? [passed, VERDICT.written] : [stopped, VERDICT.stopped];
  if (still(from)) return { ...move, verdict: at * move.ms };
  const first = clearing(from);
  const ms = CLEAR_MS + move.ms;
  return { ms, cut: CLEAR_MS / 2 / ms, verdict: CLEAR_MS + at * move.ms, at: (t) => (t * ms < CLEAR_MS ? first((t * ms) / CLEAR_MS) : move.at((t * ms - CLEAR_MS) / move.ms)) };
}
