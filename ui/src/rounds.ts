/**
 * The crew minding a Toil project's vehicle (#697): it walks round it, looks it over, writes something down and gives it a tap, by
 * itself, until somebody looks. Then it has been caught: it jumps, turns to face you and stands there until you look away. All of
 * it is a function of time, so it can be tested without a screen; components/crew.tsx draws it, and never where motion is off.
 * The poses are a sheet each theme ships (scripts/art/rounds.py), read by their place in it.
 * Findings are recorded on every lap. The findings are that it is still a truck.
 */

/** The sheet: six across, four down. */
export const POSES = { walk: 0, look: [8, 9], close: [10, 11], write: [12, 13], tap: [14, 15], startled: 16, stand: 17, blink: 18, wave: 19, worried: 20, pleased: 21, reading: 22, glance: 23 } as const;
export type Mood = 'wave' | 'worried' | 'pleased' | 'reading';

export interface Stand {
  /** How far from home, in its own widths: home is 0, at the vehicle's back, and the far end is left of it. */
  x: number;
  /** How far away: 0 where the vehicle stands, less in front of it, 1 behind. */
  depth: number;
  behind: boolean;
  pose: number;
  /** The picture is turned over: they walk to the right on the sheet. */
  flip: boolean;
  /** How far off the ground, in its own heights. */
  hop: number;
  /** Leaning, in degrees: it cranes its neck to look up. */
  lean: number;
  /** The vehicle has just been tapped, and shows it. */
  tapped: boolean;
}

/** What eight walking pictures cover, in widths, so feet stay where they are put; and how fast it goes, seen and unseen. */
const STRIDE = 0.55;
const PACE = 0.5;
/** Nobody can see it round the back, so that part goes quicker. */
const HURRY = 1.5;
/** Past the vehicle's front, where it can go round without crossing it. The page says how far that is (crew.tsx); this is about right. */
export const FRONT = -3.8;

type Does = 'home' | 'walk' | 'look' | 'close' | 'tap' | 'write' | 'turn' | 'back';
interface Part { does: Does; from: number; to: number; at: number; s: number }
const partsTo = (front: number): readonly Part[] => {
  const parts: Part[] = [];
  let at = 0;
  let x = 0;
  const add = (does: Does, to: number, s: number) => {
    parts.push({ does, from: x, to, at, s });
    at += s;
    x = to;
  };
  const walk = (to: number, does: Does = 'walk', pace = PACE) => add(does, to, Math.abs(to - x) / pace);
  add('home', 0, 6);
  walk(front * 0.25);
  add('look', x, 2);
  walk(front * 0.48);
  add('close', x, 2.6);
  add('tap', x, 1.5);
  walk(front * 0.72);
  add('write', x, 2.8);
  walk(front);
  add('turn', x, 0.6);
  walk(0, 'back', HURRY);
  return parts;
};
const lengthOf = (parts: readonly Part[]) => parts.reduce((s, p) => s + p.s, 0);
const partOf = (parts: readonly Part[], does: Does) => parts.find((p) => p.does === does)!;
const PARTS = partsTo(FRONT);
/** One time round, in seconds, for a vehicle of the usual length. */
export const ROUND = lengthOf(PARTS);
/** The vehicle gives a start a quarter of a second into being tapped, for as long as its move takes (ride-picker.css). */
const TAPPED = { from: 0.25, for: 0.7 };

const beat = (t: number, rate: number) => (Math.floor(t * rate) % 2) as 0 | 1;
const stride = (from: number, x: number) => POSES.walk + (Math.floor((Math.abs(x - from) / STRIDE) * 8) % 8);
/** In front of the vehicle it is a little nearer, once it has stepped away from its back. */
const near = (x: number) => -0.5 * Math.min(1, Math.abs(x) / 0.5);

/** Where it is and what it is doing, `t` seconds into its rounds. */
export function roundAt(t: number, mood: Mood, parts: readonly Part[] = PARTS): Stand {
  const round = lengthOf(parts);
  const now = ((t % round) + round) % round;
  const p = [...parts].reverse().find((q) => now >= q.at)!;
  const into = now - p.at;
  const x = p.from + (p.to - p.from) * (into / p.s);
  const s: Stand = { x, depth: near(x), behind: false, pose: POSES.stand, flip: false, hop: 0, lean: 0, tapped: p.does === 'tap' && into >= TAPPED.from && into < TAPPED.from + TAPPED.for };
  switch (p.does) {
    case 'home':
      return { ...s, pose: into < 0.5 ? POSES.stand : into > p.s - 0.7 ? POSES.glance : POSES[mood] };
    case 'walk':
      return { ...s, pose: stride(0, x), flip: true };
    // Clear of the front, it turns its back and steps round.
    case 'turn':
      return { ...s, pose: POSES.look[0], flip: true, depth: -0.5 + 1.5 * (into / p.s), behind: into > p.s / 2 };
    case 'back':
      return { ...s, pose: stride(p.from, x), depth: x > -0.4 ? -x / 0.4 : 1, behind: x < 0 };
    case 'look':
      return { ...s, pose: POSES.look[beat(into, 1.3)], flip: true, lean: Math.sin((into / p.s) * Math.PI * 2) * 6 };
    case 'close':
      return { ...s, pose: POSES.close[beat(into, 1.2)] };
    case 'tap':
      return { ...s, pose: POSES.tap[beat(into, 3.4)] };
    case 'write':
      return { ...s, pose: POSES.write[beat(into, 1.8)] };
  }
}

/** Long enough to jump and land; then how long it takes to be sure you have gone. */
const JUMP = 0.42;
const SURE = 0.7;
const hopAt = (since: number) => (since < JUMP ? Math.sin((since / JUMP) * Math.PI) * 0.16 : 0);
const ease = (k: number) => 1 - (1 - Math.min(1, k)) ** 3;

/** What it does with you looking at it, `since` seconds after you did: a jump, then its best behaviour, a look at the vehicle, and a wave. */
export function seenAt(since: number): { pose: number; hop: number } {
  if (since < JUMP) return { pose: POSES.startled, hop: hopAt(since) };
  const t = (since - JUMP) % 6;
  const pose = t < 1 ? POSES.stand : t < 1.14 ? POSES.blink : t < 1.9 ? POSES.stand : t < 2.5 ? POSES.glance : t < 3.1 ? POSES.stand : t < 4.3 ? POSES.wave : t < 5.2 ? POSES.stand : t < 5.34 ? POSES.blink : POSES.stand;
  return { pose, hop: 0 };
}

/** One of the crew on its rounds: told how much time has passed and whether you are looking, it says where it stands. */
export class Rounds {
  private since: number | null = null;
  private left = 0;
  private looking = false;
  private from: Stand | null = null;
  private parts = PARTS;
  front = FRONT;
  constructor(public mood: Mood, /** Seconds into its rounds: no two on a page start together. */ private t = 0) {}

  /** How far it is to walk clear of this vehicle's front, in its own widths, left of home. It keeps its place in the round. */
  reach(front: number) {
    if (front === this.front) return;
    const was = lengthOf(this.parts);
    this.front = front;
    this.parts = partsTo(front);
    this.t *= lengthOf(this.parts) / was;
  }

  look(on: boolean) {
    if (on === this.looking) return;
    this.looking = on;
    this.left = SURE;
    if (!on || this.since !== null) return;
    this.since = 0;
    this.from = roundAt(this.t, this.mood, this.parts);
    // Behind the vehicle nobody would see its face, so it comes out at whichever end is nearer, clear of the vehicle, and goes on from there.
    if (this.from.behind) this.t = this.from.x < this.front / 2 ? partOf(this.parts, 'turn').at : 0;
  }

  step(dt: number): Stand {
    if (this.since === null) return roundAt((this.t = (this.t + dt) % lengthOf(this.parts)), this.mood, this.parts);
    this.since += dt;
    if (!this.looking && this.since > JUMP) this.left -= dt;
    if (!this.looking && this.left <= 0) {
      this.since = null;
      return roundAt(this.t, this.mood, this.parts);
    }
    const to = roundAt(this.t, this.mood, this.parts);
    const from = this.from!;
    const k = from.behind ? ease(this.since / 0.3) : 1;
    const { pose, hop } = seenAt(this.since);
    return { x: from.x + (to.x - from.x) * k, depth: from.depth + (to.depth - from.depth) * k, behind: from.behind && k < 0.95, pose, hop, lean: 0, flip: false, tapped: false };
  }
}

/** Someone who has a place to be, not a vehicle to mind: it looks about, blinks, and waves now and then. */
export function idleAt(t: number): number {
  const n = t % 9;
  return n < 1.6 ? POSES.wave : n < 3.4 ? POSES.stand : n < 3.54 ? POSES.blink : n < 5.2 ? POSES.stand : n < 6 ? POSES.glance : n < 7.6 ? POSES.stand : n < 7.74 ? POSES.blink : POSES.stand;
}

/** An AI agent's worker (scripts/art/render.py, FRAMES), by what its run is doing: two pictures it goes between. */
export const WORKER = { idle: [0, 1], blink: 2, working: [11, 12], 'needs-you': [17, 18], failed: [19, 20], done: [21, 22], startled: 23 } as const;
export type Doing = 'idle' | 'working' | 'needs-you' | 'failed' | 'done';

/** The picture of an agent's worker, `t` seconds in; `since` is how long you have been looking at it, or null. One already facing you goes on with what it was telling you. */
export function workerAt(t: number, doing: Doing, since: number | null): { pose: number; hop: number } {
  if (since !== null && since < JUMP) return { pose: WORKER.startled, hop: hopAt(since) };
  const facing = since !== null && doing === 'working' ? 'idle' : doing;
  if (facing === 'idle') return { pose: t % 4.1 < 0.14 ? WORKER.blink : WORKER.idle[beat(t, 0.9)], hop: 0 };
  return { pose: WORKER[facing][beat(t, facing === 'working' ? 1.3 : 1.7)], hop: 0 };
}
