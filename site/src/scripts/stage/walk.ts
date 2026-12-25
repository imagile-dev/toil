/**
 * How the runner moves along the map's wire (#697), with no page and no 3D in it, so a test can walk him all day. He is not a
 * set of recorded moves: he has a place, a speed and somewhere to be, and is stepped forward a moment at a time. So a pointer
 * that changes its mind twice a second only changes where he is going: he brakes, turns and sets off again from where he is,
 * nothing queues, and nothing jumps. He is the only party in the building whose status is always his actual status.
 */
import type { Nudge } from '../../../../ui/src/live-icons/moves.ts';

export type Side = 'ask' | 'reach';
/** What is in his hands: nothing, the request going out, or the answer coming back. */
export type Load = 'none' | 'request' | 'answer';

/** The wire in his own lengths, measured from the middle of the badge: where he stands each side, and half the badge. With `away` he is
 * near you on the asking side and that much smaller out on the other, so a big runner fits where there is only room for one. */
export interface Track {
  ask: number;
  reach: number;
  badge: number;
  away?: number;
  /** A level floor with nothing in the middle: he stays one size, and walks at this many of his lengths a second. */
  pace?: number;
}

/** A value on a spring: where it is and how fast it is going. The springs are what give him weight. */
type Spring = [at: number, speed: number];

export interface Walker {
  x: number;
  v: number;
  /** Where he is off to, or null when he is where he should be. */
  to: Side | null;
  /** Seconds left of the crouch before he sets off. */
  wind: number;
  /** Where he is in a stride, in radians. */
  phase: number;
  /** How much of a stride he is taking, 0 standing to 1 at a run. */
  gait: number;
  /** Which way he faces: -1 left, 0 at you, 1 right. */
  face: Spring;
  lean: Spring;
  /** His height, 1 at rest: crouched before a start, stretched in a hop. */
  tall: Spring;
  hop: number;
  hopSpeed: number;
  /** The parcel: its size, how far it lags behind him, its lid and its tag. */
  parcel: Spring;
  sway: Spring;
  lid: Spring;
  tag: Spring;
  load: Load;
  open: boolean;
  /** How far his hand is up, how long he will go on waving, and where he is in the wave, both in seconds. */
  hand: Spring;
  waving: number;
  wag: number;
  /** Seconds since he last had anything to do. */
  still: number;
}

/** He leaves the crouch after this long: enough to read as a decision, not enough to read as lag. */
const WIND = .13;
const START = 26;
const STOP = 30;
/** A stride, both feet, in his own lengths. */
const STRIDE = 2.3;
const GRAVITY = 26;
/** How big he is behind the badge: he is walking away from you and round it. On a small map that hides him whole; a big one's hat still shows over it. */
export const FAR = .4;
const STEP = 1 / 120;
const TAU = Math.PI * 2;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const ease = (u: number) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };

/** `stiff` is how fast it goes, `damp` how soon it settles: 1 never overshoots, .5 does so twice. */
function pull(s: Spring, to: number, stiff: number, damp: number, dt: number): void {
  s[1] += ((to - s[0]) * stiff * stiff - 2 * damp * stiff * s[1]) * dt;
  s[0] += s[1] * dt;
}

export function newWalker(track: Track): Walker {
  return {
    x: track.ask, v: 0, to: null, wind: 0, phase: 0, gait: 0, face: [1, 0], lean: [0, 0], tall: [1, 0], hop: 0, hopSpeed: 0,
    parcel: [0, 0], sway: [0, 0], lid: [0, 0], tag: [0, 0], load: 'none', open: false, hand: [0, 0], waving: 0, wag: 0, still: 0,
  };
}

/** How far out from behind the badge he is at `x`: 0 while he is behind it or about to be, 1 on the open wire. */
export function out(x: number, track: Track): number {
  if (track.pace) return 1;
  const leg = Math.min(-track.ask, track.reach);
  const gone = track.away ? leg * .52 : track.badge + .5;
  const room = track.away ? leg * .44 : Math.max(.6, leg - .3 - gone);
  return ease((Math.abs(x) - gone) / Math.min(room, 2.2));
}

/** How big he is at `x`, from FAR behind the badge to full size on the open wire, or to `away` on the far side. */
export const depth = (x: number, track: Track): number => track.pace ? 1 : FAR + ((x > 0 ? track.away ?? 1 : 1) - FAR) * out(x, track);

/** Top speed for this wire: a leg takes about 900 ms, however long the wire is, and the whole wire a little less than two. */
function top(track: Track, far: number): number {
  if (track.pace) return track.pace;
  const leg = Math.max(-track.ask, track.reach);
  return clamp(leg / .7, 2.4, 9) * (1 + .5 * ease((far - leg * .6) / leg));
}

export const at = (track: Track, side: Side): number => track[side];
/** True while he is at that end, or as good as. */
export const isAt = (w: Walker, track: Track, side: Side): boolean => Math.abs(w.x - at(track, side)) < .02 && w.v === 0;

/** Sends him to one end. From standing he crouches first; already on his way, he only changes his mind. */
export function send(w: Walker, track: Track, side: Side): void {
  if (w.to === side || (w.to === null && isAt(w, track, side))) return;
  if (w.to === null) w.wind = WIND;
  w.to = side;
  w.waving = 0;
  w.open = false;
  w.still = 0;
}

export function jump(w: Walker, height = .22): void {
  if (w.hop > 0) return;
  w.hopSpeed = Math.sqrt(2 * GRAVITY * height);
  w.hop = 1e-4;
  w.tall[1] += 1.4;
  w.still = 0;
}

/** He turns to you and waves for this many seconds. A walk that starts meanwhile ends it. */
export function wave(w: Walker, seconds = 1.7): void {
  w.waving = seconds;
  w.wag = 0;
  w.still = 0;
}

/** Puts something in his hands, with a pop. The same thing again is only a nudge. */
export function carry(w: Walker, load: Load): void {
  if (load !== 'none') {
    if (w.load !== load) w.parcel[0] = Math.min(w.parcel[0], .35);
    w.parcel[1] += 5;
    w.sway[1] += 2;
  }
  if (load === 'answer') w.tag = [Math.min(w.tag[0], .2), 9];
  w.load = load;
  w.open = false;
  w.still = 0;
}

/** Steps him `seconds` on. A tab that slept comes back to him where he was, not where he would have been. */
export function walk(w: Walker, track: Track, seconds: number): void {
  let left = Math.min(.05, Math.max(0, seconds));
  while (left > 1e-6) {
    step(w, track, Math.min(STEP, left));
    left -= STEP;
  }
}

function step(w: Walker, track: Track, dt: number): void {
  const before = w.v;
  w.still += dt;
  if (w.wind > 0) {
    w.wind -= dt;
  } else if (w.to) {
    const goal = at(track, w.to);
    const way = goal - w.x;
    // As fast as still lets him stop on the mark.
    const want = Math.sign(way) * Math.min(top(track, Math.abs(way)), Math.sqrt(2 * STOP * .62 * Math.abs(way)));
    const slowing = Math.sign(want - w.v) !== Math.sign(w.v) && w.v !== 0;
    w.v += clamp(want - w.v, -(slowing ? STOP : START) * dt, (slowing ? STOP : START) * dt);
    w.x += w.v * dt;
    if (Math.abs(goal - w.x) < .012 || (Math.sign(goal - w.x) !== Math.sign(way) && Math.abs(w.v) < 1.2)) {
      w.x = goal;
      w.v = 0;
      w.to = null;
      // The last of his speed goes into his knees.
      w.tall[1] -= 1.6;
      w.still = 0;
    }
  } else {
    // The wire moved under him (a window resized): he stands where that end is now.
    w.x = w.x < 0 ? track.ask : track.reach;
  }
  const pushed = clamp((w.v - before) / dt / START, -1.2, 1.2);
  const speed = Math.abs(w.v) / top(track, 0);
  const going = w.to ? Math.sign(at(track, w.to) - w.x) || 1 : 0;

  w.gait += (clamp(speed * 1.25, 0, 1) - w.gait) * Math.min(1, dt * (w.to ? 16 : 11));
  w.phase = (w.phase + (Math.abs(w.v) / STRIDE / depth(w.x, track)) * TAU * dt * .8) % TAU;
  // He looks where he is going, and once there, back along the wire, turned to you.
  if (w.waving > 0) {
    w.waving -= dt;
    w.wag += dt;
    w.still = 0;
  }
  pull(w.hand, w.waving > 0 ? 1 : 0, 13, .62, dt);
  pull(w.face, going || (w.waving > 0 ? .12 : w.x < 0 ? .72 : -.72), going ? 17 : 11, going ? .78 : .7, dt);
  // Into the start, back against the stop, and through upright once before he settles. The crouch leans the other way first.
  pull(w.lean, w.wind > 0 ? going * .16 : -(w.v / top(track, 0)) * .1 - pushed * (pushed * w.v < 0 ? .26 : .17), 19, .42, dt);
  pull(w.tall, w.wind > 0 ? .86 : 1, 26, .4, dt);
  if (w.hop > 0) {
    w.hopSpeed -= GRAVITY * dt;
    w.hop += w.hopSpeed * dt;
    if (w.hop <= 0) {
      w.tall[1] -= Math.min(3.4, -w.hopSpeed * .8);
      w.hop = 0;
      w.hopSpeed = 0;
    }
  }
  pull(w.parcel, w.load === 'none' ? 0 : w.load === 'request' ? .7 : 1, 20, .46, dt);
  pull(w.sway, -pushed * .3 + w.hopSpeed * .02, 15, .3, dt);
  pull(w.lid, w.open ? 1 : 0, w.open ? 13 : 24, w.open ? .42 : .8, dt);
  pull(w.tag, w.load === 'answer' ? 1 : 0, 20, .4, dt);
}

/** True once nothing about him is moving, so the page can stop drawing him. */
export function settled(w: Walker): boolean {
  if (w.to || w.waving > 0 || w.hop > 0 || w.gait > .01 || w.still < .3) return false;
  const quiet = (s: Spring, to: number) => Math.abs(s[0] - to) < .01 && Math.abs(s[1]) < .05;
  return quiet(w.hand, 0) && quiet(w.lean, 0) && quiet(w.tall, 1) && quiet(w.sway, 0) && quiet(w.face, w.x < 0 ? .72 : -.72) && Math.abs(w.lid[1]) < .03 && Math.abs(w.parcel[1]) < .03 && Math.abs(w.tag[1]) < .03;
}

/** How the runner was built, read off the model (engine.ts, `built`), so a change to the art never puts his feet in the air. */
export interface Build {
  /** The way he was modelled facing, and each leg's own angle, in radians. */
  face: number;
  legL: number;
  legR: number;
  /** How high his hips are, and how long his legs. */
  hip: number;
  leg: number;
}

const SIDE_ON = 64 * TAU / 360;
/** The widest his legs go from straight down. */
const REACH = .82;
/** From holding out in front to hanging at his side. */
const DOWN = 1.2;
/** And up beside his hat, and how far out to the side, for a wave. */
const UP = -1.65;
const OUT = -.62;

/** How his parts sit at this moment, for the engine. */
export function posture(w: Walker, b: Build): Record<string, Nudge> {
  const s = Math.sin(w.phase);
  const g = w.gait;
  const held = clamp(w.parcel[0], 0, 1);
  const free = 1 - ease(held * 1.6);
  const stance = .1 * (1 - g);
  const left = -s * REACH * g + stance;
  const right = s * REACH * g - stance;
  // His hips are as high as the straighter leg holds them, so a foot is always on the wire, but for the moment at the widest
  // of each stride when both have left it. That is the bob, and it is his weight.
  const hips = b.leg * Math.max(Math.cos(left), Math.cos(right)) - b.hip + g * .2 * s * s;
  const knock = Math.sin(w.phase * 2 - .9) * g;
  const size = Math.max(.001, w.parcel[0]);
  const ry = w.face[0] * SIDE_ON;
  // The lean is along the wire whichever way he faces: some of it from his feet, most of it from the hips.
  const bend = w.lean[0] * .75;
  // One hand up beside the hat, going from side to side, whatever the other is holding.
  const up = Math.max(0, w.hand[0]);
  const wag = Math.sin(w.wag * 13) * up;
  const arm = (1 - free) * (w.sway[0] * .4 + knock * .05);
  return {
    hero: { ry: ry - b.face, rz: w.lean[0] * .4, y: hips * (1 - Math.max(0, 1 - w.tall[0])) + w.hop, high: w.tall[0] + g * .03 * Math.cos(w.phase * 2 + .5) },
    body: { rx: -bend * Math.sin(ry), rz: bend * Math.cos(ry) },
    // He is pleased to see you, which closes his eyes a little.
    eyes: { high: 1 - .45 * Math.min(1, up) },
    // The hat is a size too big and always a moment behind him.
    hat: { y: Math.max(0, (1 - w.tall[0]) * .3 + knock * .018), rx: clamp(w.sway[0] * .22 + knock * .03, -.12, .12) },
    legL: { rx: left - b.legL },
    legR: { rx: right - b.legR },
    armL: { rx: free * (DOWN + s * .95 * g) + arm, ry: free * .25 },
    armR: { rx: (free * (DOWN - s * .95 * g) + arm) * (1 - up) + UP * up, ry: free * -.25 * (1 - up) + OUT * up + .3 * wag, rz: -.8 * up },
    parcel: { size, rx: w.sway[0] * .7 + knock * .05, y: knock * .035 + (1 - Math.min(1, size)) * .12, z: (1 - Math.min(1, size)) * -.1 },
    lid: { rz: -1.95 * w.lid[0] },
    goods: { y: .42 * Math.max(0, w.lid[0]) },
    tag: { size: Math.max(.001, w.tag[0]), rz: w.sway[0] * 1.6 + w.lid[0] * .25 },
  };
}
