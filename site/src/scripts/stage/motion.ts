/**
 * The easing and joining the switchboard and the write gate share (#697). A move is a pure function of time, 0 to 1, and a
 * press can arrive in the middle of one, so `mover` joins the next to it without a jump: for an eighth of a second the
 * old move runs on underneath while the new one takes over. Interruptions are therefore handled at once, by the party interrupted,
 * which is not how they are handled anywhere with a ticketing system.
 */
import type { Nudge } from '../../../../ui/src/live-icons/moves.js';

export type Pose = Record<string, Nudge>;
export type At = (t: number) => Pose;
/** What `mover` needs of the engine's Player. */
export interface Plays { play: (ms: number, at: At) => Promise<void> }

const TAU = Math.PI * 2;
/** 0 to 1 as `t` crosses from `a` to `b`, eased at both ends. */
export const over = (t: number, a: number, b: number): number => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** The same crossing, speeding up all the way: something falling, or pushed home. */
export const drop = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a))) ** 3;
/** The same crossing, fast then slow: something let go of. */
export const glide = (t: number, a: number, b: number): number => 1 - (1 - Math.min(1, Math.max(0, (t - a) / (b - a)))) ** 3;
/** Up and back once between `a` and `b`, starting and ending still. */
export const bump = (t: number, a: number, b: number): number => { const u = (t - a) / (b - a); return u > 0 && u < 1 ? Math.sin(u * Math.PI) ** 2 : 0; };
/** A knock at `a` that rings `n` times and has died away by `b`. */
export const ring = (t: number, a: number, b: number, n: number): number => { const u = (t - a) / (b - a); return u > 0 && u < 1 ? Math.sin(u * TAU * n) * (1 - u) ** 2 : 0; };
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

const AT_REST = { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0, size: 1, high: 1 } as const;
const KEYS = Object.keys(AT_REST) as Array<keyof typeof AT_REST>;

/** The pose `k` of the way from one to another; a part or a value either leaves out is at rest there. */
export function blend(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const out: Pose = {};
  for (const part of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const n: Nudge = {};
    for (const key of KEYS) {
      const from = a[part]?.[key] ?? AT_REST[key];
      const to = b[part]?.[key] ?? AT_REST[key];
      if (from !== AT_REST[key] || to !== AT_REST[key]) n[key] = mix(from, to, k);
    }
    out[part] = n;
  }
  return out;
}

/** How long an interrupted move runs on under the one that takes over. */
export const JOIN_MS = 120;
export interface Move {
  ms: number;
  at: At;
  /** The share of the move at which something out of sight changes places. A move that takes over never runs the old one past it. */
  cut?: number;
}

/**
 * Plays moves one after another on one stage. `from` is the pose it opens on. `make` is given the pose the stage is in, so a move starts from what is on the
 * screen, and a press in the middle of a move takes over at once: nothing jumps and nothing queues. Resolves true if
 * the move ran to its end, false if another took over.
 */
export function mover(player: Plays, from: Pose = {}): (make: (from: Pose) => Move) => Promise<boolean> {
  let now: Move = { ms: 1, at: () => ({}) };
  let t = 1;
  let shown = from;
  return async (make) => {
    const was = { ...now, t };
    const next = make(shown);
    const end = was.cut !== undefined && was.t < was.cut ? was.cut - 1e-6 : 1;
    const at: At = was.t >= 1 ? next.at : (u) => {
      const k = over(u * next.ms, 0, JOIN_MS);
      return k >= 1 ? next.at(u) : blend(was.at(Math.min(end, was.t + (u * next.ms) / was.ms)), next.at(u), k);
    };
    const mine: Move = { ...next, at };
    now = mine;
    t = 0;
    await player.play(next.ms, (u) => {
      const pose = at(u);
      if (now === mine) { t = u; shown = pose; }
      return pose;
    });
    return now === mine;
  };
}
