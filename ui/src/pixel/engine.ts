/**
 * What moves in the floor view (#697), and the loop that draws it. `Floor` holds the workers and moves them on by a
 * number of seconds, with no canvas and no clock of its own, so a test can walk one across the room. `startScene` draws
 * it: a still picture of the walls and racks painted once, then the furniture, the workers and their sparks over it.
 *
 * It moves only to say something. A worker walks when what its agent is doing changes, comes from its item's place on the
 * rack when a run starts, and carries the item back when the run is over. It stays put a moment before it sets off again:
 * an agent reads, writes and reads again within a second, and a worker that followed every line would only ever be walking.
 * With motion unwelcome (the OS, Settings, or Pause) nothing moves: each change is one new still picture, everyone in place.
 *
 * It draws 30 frames a second while somebody walks and 12 while everybody stands, stops when the tab is hidden or the
 * scene is scrolled away, and asks for no overtime.
 */

import type { PictureArt, ThemeArt, Scheme } from './art/types.ts';
import { CRATE, WORKER, route, type Layout, type Point } from './layout.ts';
import { Painter, type Grid, type Palette } from './paint.ts';
import { drawPictures, paintRoom } from './picture.ts';
import { PLACES, type Mood, type Place, type Worker } from './where.ts';
import type { AssignAdapter } from '../assign/model.ts';
import type { StatusCategory } from '../toil.ts';

/** Pixels a second, how long a worker stays before it leaves again, and how long it takes to appear or go. */
const SPEED = 38;
const STAY = 1.6;
const FADE = 0.35;
/** A walk is hurried when the way is long, so nobody is on the road for more than about this many seconds. */
const LONGEST_WALK = 5.5;
/** It sets off and pulls up over about this many seconds and pixels, never from standing to full speed in one frame. */
const OFF = 0.18;
const UP = 6;
/** How long the light over a place takes to come on or go out. */
const LAMP = 0.25;

/** An item on its rack, as the scene draws it. */
export interface CrateView {
  id: string;
  category: StatusCategory;
  at: Point;
  /** It needs action now (blocked, failing, aging): the flag the board's card is tinted for. */
  flagged: boolean;
  /** A worker has it: only its outline is on the rack. */
  out: boolean;
}

export interface Actor {
  id: string;
  adapter: AssignAdapter | null;
  category: StatusCategory;
  x: number;
  y: number;
  /** Where it stands or is walking to, its seat there, and where it should go next once it has stayed a moment. */
  place: Place;
  seat: number;
  next: Place;
  path: Point[];
  left: boolean;
  mood: Mood;
  /** How its run came out, until it has got where that is shown. */
  news?: 'done' | 'failed' | null;
  /** Seconds in this pose, seconds alive, and a number of its own so no two move in step. */
  since: number;
  age: number;
  beat: number;
  /** Its run is over: it walks its item back to the rack and is gone. */
  leaving: boolean;
  /** The item it has with it, which is off its rack for as long. */
  item?: string;
  gone: number;
  speed: number;
  /** Seconds you have been looking at it, or null: it stops what it is doing and faces you. */
  watched: number | null;
  /** How far it has walked, which is what moves its feet: hurried or not, they never slide. */
  walked: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: 'spark' | 'dust' | 'smoke' | 'cheer';
}

const hash = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Who is drawn at a place. With more than it seats, the last seat is left for the way to the rest ("+3"), never a crowd on one spot. */
export function seated(workers: readonly Worker[], l: Layout, place: Place): Worker[] {
  const here = workers.filter((w) => w.place === place);
  const seats = l.stations[place].seats.length;
  return here.length > seats ? here.slice(0, seats - 1) : here;
}

export class Floor {
  readonly actors = new Map<string, Actor>();
  readonly sparks: Spark[] = [];
  private layout: Layout;
  private crates: ReadonlyMap<string, CrateView> = new Map();
  private opened = false;
  /** Places with one worker, who stands in the middle of it. */
  private alone: ReadonlySet<Place> = new Set();
  /** How far on the light over each place is, 0 to 1. */
  readonly lamps = new Map<Place, number>();

  /** Told when a worker has put its item back, so the rack can show it there. */
  home: (() => void) | null = null;

  constructor(
    layout: Layout,
    /** Whether anything may move. */
    public moving: boolean,
    private readonly rand: () => number = Math.random,
  ) {
    this.layout = layout;
  }

  /** The plan changed (the window was resized): everyone is put in place in the new one. */
  resize(layout: Layout) {
    // Painted again for another reason (a crate changed): nobody has anywhere new to be, and whoever is on the way keeps walking.
    if (layout === this.layout) return;
    this.layout = layout;
    for (const a of this.actors.values()) {
      if (a.leaving) this.actors.delete(a.id);
      else this.put(a, a.next);
    }
    this.home?.();
  }

  /** Whether a worker still has this item, on its way back to the rack included. */
  carries(item: string): boolean {
    return [...this.actors.values()].some((a) => a.item === item && (!a.leaving || a.path.length > 0));
  }

  private freeSeat(place: Place, but: string): number {
    const taken = new Set([...this.actors.values()].filter((a) => a.id !== but && !a.leaving && a.place === place).map((a) => a.seat));
    const n = this.layout.stations[place].seats.findIndex((_, i) => !taken.has(i));
    return Math.max(0, n);
  }

  private spot(a: Actor): Point {
    const st = this.layout.stations[a.place];
    return this.alone.has(a.place) ? { x: st.stand.x, y: st.seats[0]!.y } : st.seats[a.seat]!;
  }

  private put(a: Actor, place: Place) {
    a.place = place;
    a.next = place;
    a.seat = this.freeSeat(place, a.id);
    const at = this.spot(a);
    a.x = at.x;
    a.y = at.y;
    a.path = [];
    a.since = 0;
    this.face(a);
  }

  /** At its place it turns to the furniture, so what it holds points at the work and not at the empty floor. */
  private face(a: Actor) {
    const mid = this.layout.stations[a.place].stand.x;
    if (Math.abs(a.x - mid) > 1) a.left = a.x > mid;
  }

  private send(a: Actor, path: Point[]) {
    a.path = path;
    a.since = 0;
    let far = 0;
    let at: Point = a;
    for (const p of path) {
      far += Math.hypot(p.x - at.x, p.y - at.y);
      at = p;
    }
    a.speed = Math.max(SPEED, far / LONGEST_WALK);
  }

  private go(a: Actor, place: Place) {
    a.place = place;
    a.seat = this.freeSeat(place, a.id);
    this.send(a, route(this.layout, a, this.spot(a)));
    this.burst(a.x, a.y, 'dust', 3);
  }

  /** The rack an item is on: where its worker comes from and goes back to. An item on no rack here is by the door. */
  private rack(item: string): Point {
    const c = this.crates.get(item);
    return c ? { x: c.at.x + CRATE.w / 2, y: this.layout.bays[0]!.lane } : { x: 8, y: this.layout.bays[0]!.lane };
  }

  /** What the board says now. The first time everyone is simply where they are; after that, changes are walked. */
  set(workers: readonly Worker[], crates: readonly CrateView[], categoryOf: (item: string) => StatusCategory) {
    this.crates = new Map(crates.map((c) => [c.id, c]));
    const shown = PLACES.flatMap((p) => seated(workers, this.layout, p));
    const here = new Set(shown.map((w) => w.id));
    this.alone = new Set(PLACES.filter((p) => shown.filter((w) => w.place === p).length === 1));
    for (const w of shown) {
      let a = this.actors.get(w.id);
      const fresh = !a || a.leaving;
      if (fresh) {
        const beat = (hash(w.id) % 97) / 97;
        a = { id: w.id, adapter: w.adapter, category: 'UNKNOWN', x: 0, y: 0, place: w.place, seat: 0, next: w.place, path: [], left: hash(w.id) % 2 === 0, mood: w.mood, since: 0, age: this.opened && this.moving ? 0 : FADE, beat, leaving: false, gone: 0, speed: SPEED, walked: 0, watched: null };
        this.actors.set(w.id, a);
        // A run already known had no room to be drawn until now (the window grew): it is where it was, and did not just start.
        if (this.opened && this.moving && !this.itemOf.has(w.id)) {
          Object.assign(a, this.rack(w.item));
          this.go(a, w.place);
        } else this.put(a, w.place);
      }
      a!.item = w.item;
      a!.adapter = w.adapter;
      a!.category = categoryOf(w.item);
      a!.next = w.place;
      if (a!.mood !== w.mood) {
        a!.mood = w.mood;
        // What came of it is shown where it is taken, not over the floor on the way there.
        a!.news = this.moving && !fresh && (w.mood === 'failed' || w.mood === 'done') ? w.mood : null;
        // Its work is over, or it needs you: it turns round where it is rather than finish a walk to a desk it has no use for.
        if (this.moving && !fresh && over(w.mood) && a!.path.length && a!.place !== a!.next) this.go(a!, a!.next);
      }
      if (!this.moving && a!.place !== a!.next) this.put(a!, a!.next);
    }
    for (const a of this.actors.values()) {
      if (here.has(a.id) || a.leaving) continue;
      if (!this.moving) {
        this.actors.delete(a.id);
        continue;
      }
      a.leaving = true;
      a.mood = 'none';
      const w = [...this.crates.values()].find((c) => c.id === this.itemOf.get(a.id));
      this.send(a, route(this.layout, a, w ? this.rack(w.id) : { x: 8, y: this.layout.bays[0]!.lane }));
    }
    // Somebody came or went, so whoever stays steps over: to a seat, or to the middle now it is alone.
    for (const a of this.actors.values()) {
      if (a.leaving || a.path.length || a.next !== a.place) continue;
      const to = this.spot(a);
      if (to.x === a.x && to.y === a.y) continue;
      if (this.moving) this.send(a, [to]);
      else this.put(a, a.place);
    }
    const now = new Set(workers.map((w) => w.id));
    for (const id of this.itemOf.keys()) if (!now.has(id)) this.itemOf.delete(id);
    for (const w of workers) this.itemOf.set(w.id, w.item);
    this.opened = true;
  }
  private readonly itemOf = new Map<string, string>();

  /** Motion was switched off part way: everyone is where they were going, and nothing is in the air. */
  still() {
    this.moving = false;
    this.sparks.length = 0;
    for (const a of this.actors.values()) {
      if (a.leaving) this.actors.delete(a.id);
      else {
        a.age = FADE;
        this.put(a, a.next);
      }
    }
  }

  burst(x: number, y: number, color: Spark['color'], n: number) {
    if (!this.moving || this.sparks.length > 80) return;
    for (let i = 0; i < n; i++) {
      const up = color === 'smoke' ? 14 : color === 'dust' ? 6 : 34;
      const out = color === 'cheer' ? 60 : color === 'spark' ? 44 : 16;
      this.sparks.push({ x, y, vx: (this.rand() - 0.5) * out, vy: -up * (0.4 + this.rand() * 0.8), life: 0.35 + this.rand() * (color === 'cheer' ? 0.7 : 0.35), color });
    }
  }

  /** You are looking at this one, or at nobody. Whoever you look at stops and faces you, and goes back to work when you look away. */
  watch(id: string | null) {
    for (const a of this.actors.values()) a.watched = a.id === id ? (a.watched ?? 0) : null;
  }

  /** Whether anything crosses the floor: a walk, someone coming or going, sparks, a jump. Breathing and tapping don't. */
  get lively(): boolean {
    return this.sparks.length > 0 || [...this.actors.values()].some((a) => a.path.length > 0 || a.leaving || a.age < FADE || startled(a));
  }

  /** Whether anybody stands at a place. */
  busy(place: Place): boolean {
    return [...this.actors.values()].some((a) => a.place === place && !a.path.length && !a.leaving);
  }

  step(dt: number) {
    if (!this.moving) return;
    for (const a of this.actors.values()) {
      a.age += dt;
      a.since += dt;
      if (a.watched !== null) a.watched += dt;
      if (held(a)) continue;
      if (a.path.length) {
        const end = a.path[a.path.length - 1]!;
        const togo = Math.hypot(end.x - a.x, end.y - a.y);
        let left = a.speed * dt * Math.min(1, 0.35 + a.since / OFF, 0.35 + togo / UP);
        while (left > 0 && a.path.length) {
          const to = a.path[0]!;
          const dx = to.x - a.x;
          const dy = to.y - a.y;
          const d = Math.hypot(dx, dy);
          if (Math.abs(dx) > 0.5) a.left = dx < 0;
          const by = Math.min(d, left);
          a.walked += by;
          left -= by;
          if (by === d) {
            a.x = to.x;
            a.y = to.y;
            a.path.shift();
          } else {
            a.x += (dx / d) * by;
            a.y += (dy / d) * by;
          }
        }
        if (!a.path.length) {
          a.since = 0;
          if (!a.leaving) this.face(a);
          else this.home?.();
        }
      } else if (a.leaving) {
        a.gone += dt;
        if (a.gone > FADE) this.actors.delete(a.id);
      } else if (a.next !== a.place && (a.since > STAY || over(a.mood))) this.go(a, a.next);
      else if (a.news) {
        if (a.news === 'done') this.burst(a.x, a.y - 14, 'cheer', 12);
        else this.burst(a.x, a.y - 12, 'smoke', 6);
        a.news = null;
      }
      else if (a.place === 'building' && beatOf(a, 2.5) === 1 && beatOf({ ...a, since: a.since - dt }, 2.5) === 0) this.burst(a.x + (a.left ? -8 : 8), a.y - 7, 'spark', 3);
    }
    for (const place of PLACES) {
      const was = this.lamps.get(place) ?? 0;
      this.lamps.set(place, Math.max(0, Math.min(1, was + (this.busy(place) ? dt : -dt) / LAMP)));
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.color !== 'smoke') s.vy += 90 * dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
  }
}

/** Whether it is calling you over: to answer something, or to look at something. */
export const calls = (mood: Mood): boolean => mood === 'asks' || mood === 'reviews';

/** Whether its run has stopped, for good or until somebody answers: nothing keeps it at its desk. */
const over = (mood: Mood): boolean => calls(mood) || mood === 'done' || mood === 'failed';

/** Caught at it: it stands where it is for as long as you look. One with something to tell you goes on telling you. */
export const held = (a: Pick<Actor, 'watched' | 'leaving' | 'mood'>): boolean => a.watched !== null && !a.leaving && !over(a.mood);
/** The moment it sees you. */
export const startled = (a: Pick<Actor, 'watched' | 'leaving'>): boolean => a.watched !== null && a.watched < 0.42 && !a.leaving;

/** Which of two frames an actor is on, at about so many changes a second: each starts at its own moment and keeps its own pace, so a row of them never falls into step. */
export const beatOf = (a: Pick<Actor, 'since' | 'beat'>, rate: number): 0 | 1 => (Math.floor((a.since + a.beat) * rate * (0.85 + a.beat * 0.3)) % 2 === 1 ? 1 : 0);

/** Each agent's own colour, and its light: a hat, a hood, a lamp, whatever the theme's worker wears. The name is always in words beside it. */
export const AGENT_COLOR: Record<AssignAdapter | 'none', { A: string; a: string; d: string }> = {
  claude: { A: '#e2814f', a: '#ffb88c', d: '#a8532b' },
  codex: { A: '#23b594', a: '#7ff0d2', d: '#12705c' },
  copilot: { A: '#9a7bf0', a: '#cdbcff', d: '#5f45ab' },
  none: { A: '#f2c230', a: '#ffe58a', d: '#a87c10' },
};

const BUBBLE: Grid = ['.ooooooooo.', 'owwwwwwwwwo', 'owwwwwwwwwo', 'owwwwwwwwwo', 'owwwwwwwwwo', 'owwwwwwwwwo', 'owwwwwwwwwo', 'owwwwwwwwwo', '.ooooowooo.', '.....owo...', '......o....'];
const GLYPH: Record<'asks' | 'reviews' | 'failed' | 'done' | 'dots', Grid> = {
  asks: ['.ggg.', 'gg.gg', '...gg', '..gg.', '.....', '..gg.', '.....'],
  // A page with writing on it: something to read, where the question mark is something to answer.
  reviews: ['gggg.', 'ggggg', 'g...g', 'ggggg', 'g...g', 'ggggg', 'ggggg'],
  failed: ['.....', 'gg.gg', '.ggg.', '..g..', '.ggg.', 'gg.gg', '.....'],
  done: ['.....', '....g', '...gg', 'g.gg.', 'ggg..', '.g...', '.....'],
  dots: ['.....', '.....', '.....', 'g.g.g', '.....', '.....', '.....'],
};
const GLYPH_COLOR = { asks: '#1b56b8', reviews: '#7a3aa8', failed: '#b32a10', done: '#1c7a3a', dots: '#4a5160' } as const;

/** A flag on an item that needs action now. */
const FLAG: Grid = ['ooooo', 'ofwfo', 'ofwfo', 'offfo', 'ofwfo', 'ooooo'];

const DUST = { dust: '#b9ad9b', smoke: '#7c7c86' } as const;
const CHEER = ['#ffd23f', '#5ad48a', '#6fb7ff', '#ff8a5c'] as const;

/** One worker, its feet at its point: its shadow, legs, body, what it holds, and what is over its head. */
function drawActor(p: Painter, art: ThemeArt, a: Actor, scheme: Scheme, moving: boolean) {
  const seen = moving && held(a);
  const jump = moving && startled(a);
  const walking = a.path.length > 0 && !seen;
  const working = !walking && !seen && !a.leaving && (a.place === 'reading' || a.place === 'building' || a.place === 'checking');
  const step = walking ? Math.floor(a.walked / 5) % 4 : 0;
  const beat = moving ? beatOf(a, working ? 2.5 : 1.1) : 0;
  const legs = walking ? (step === 1 ? 'stepA' : step === 3 ? 'stepB' : 'stand') : 'stand';
  const alpha = Math.max(0, Math.min(1, a.leaving ? 1 - a.gone / FADE : a.age / FADE));
  const x = Math.round(a.x) - WORKER.w / 2;
  const y = Math.round(a.y) - WORKER.h;
  // It breathes: the body sinks a pixel on the off beat, and bobs as it walks. The feet stay where they are.
  const bob = jump ? -2 : walking ? (step % 2 ? -1 : 0) : beat;
  const who = AGENT_COLOR[a.adapter ?? 'none'];
  const pal: Palette = { ...art.worker.palette, ...who };
  const key = `w|${a.adapter ?? 'none'}`;
  const o = { flip: a.left, alpha };
  p.r(x + 2, y + WORKER.h - 1, 12, 2, '#000000', 0.28 * alpha);
  p.stamp(art.worker.legs[legs], pal, `${key}|${legs}`, x, y + 14, o);
  const blink = moving && (a.age + a.beat * 5) % 4.2 < 0.13;
  p.stamp(blink ? art.worker.blink : art.worker.body, pal, `${key}|${blink ? 'blink' : 'body'}`, x, y + bob, o);
  const hand = (hx: number, hy: number) => p.r(x + (a.left ? WORKER.w - hx - 2 : hx), y + bob + hy, 2, 3, art.worker.hand, alpha);
  if (walking) {
    // On the move it carries its item in front of it, except on the way to somebody's desk, where the item stays under its arm all the same.
    p.stamp(art.items[a.category], art.itemPalette(scheme), `i|${a.category}|${scheme}`, x + (a.left ? -8 : 12), y + 7 + bob, { alpha });
    hand(12, 10);
  } else if (working) {
    const hx = x + (a.left ? -1 : WORKER.w - 1);
    hand(14, beat ? 6 : 9);
    hand(0, 9);
    art.tool(p, a.place, hx, y + bob + (beat ? 5 : 8), beat, a.left);
  } else {
    // Asking for somebody, it waves; otherwise its hands are by its sides.
    // Seen at it, both go up.
    hand(14, jump || (calls(a.mood) && beat) ? 3 : 9);
    hand(0, jump ? 3 : 9);
  }
  if (walking || a.leaving) return;
  const glyph = a.mood === 'none' ? (a.place === 'queue' ? 'dots' : null) : a.mood;
  if (!glyph) return;
  const by = y - 11 + ((glyph === 'asks' || glyph === 'reviews') && moving && beatOf(a, 2.2) ? -1 : 0);
  p.stamp(BUBBLE, { o: '#1a1e26', w: '#ffffff' }, 'bubble', x + 3, by, { alpha });
  p.stamp(GLYPH[glyph], { g: GLYPH_COLOR[glyph] }, `g|${glyph}`, x + 6, by + 1, { alpha });
}

export interface SceneInput {
  layout: Layout;
  crates: readonly CrateView[];
  scheme: Scheme;
  art: ThemeArt | PictureArt;
  /** Canvas pixels to one of the plan's: 1 for pixel art, which the page scales up whole; the screen's own for pictures. */
  res: number;
}

const drawn = (art: SceneInput['art']): art is PictureArt => 'pictures' in art;

/** A pool of light on the floor: an oval of whole pixels. */
function pool(p: Painter, x: number, y: number, rx: number, ry: number, color: string, alpha: number) {
  for (let dy = -ry; dy < ry; dy += 2) {
    const half = Math.round(Math.max(4, rx) * Math.sqrt(1 - ((dy + 1) / ry) ** 2));
    p.r(x - half, y + dy, half * 2, 2, color, alpha);
  }
}

/** One frame over the painted backdrop. */
export function drawFrame(p: Painter, back: HTMLCanvasElement, floor: Floor, s: SceneInput, t: number) {
  const { layout: l, art, scheme } = s;
  if (drawn(art)) {
    p.ctx.setTransform(1, 0, 0, 1, 0, 0);
    p.ctx.drawImage(back, 0, 0);
    p.ctx.setTransform(s.res, 0, 0, s.res, 0, 0);
    drawPictures(p.ctx, floor, s, art, t);
    return;
  }
  p.ctx.drawImage(back, 0, 0);
  const actors = [...floor.actors.values()].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const place of PLACES) {
    const st = l.stations[place];
    const busy = floor.busy(place);
    // Someone is there, so the light over it is on, and brightest where somebody waits on you: that place is found first from across the room.
    const lit = place === 'you' ? (scheme === 'dark' ? 0.2 : 0.36) : scheme === 'dark' ? 0.07 : 0.13;
    const deep = Math.floor((st.y + st.h - st.stand.y) / 4) * 2;
    if (busy) for (const inset of [2, 9]) pool(p, st.stand.x, st.stand.y + deep, st.w / 2 - inset - 3, deep - inset, art.glow, lit);
    p.r(st.stand.x - 15, st.stand.y - 1, 30, 2, '#000000', 0.22);
    art.station(p, st, { t, busy, scheme });
  }
  for (const a of actors) drawActor(p, art, a, scheme, floor.moving);
  for (const k of floor.sparks) {
    const color = k.color === 'spark' ? art.spark : k.color === 'cheer' ? CHEER[Math.abs(Math.round(k.vx)) % CHEER.length]! : DUST[k.color];
    p.r(k.x, k.y, k.color === 'smoke' ? 2 : 1, k.color === 'smoke' ? 2 : 1, color, Math.min(1, k.life * 4));
  }
}

/** The backdrop: the theme's room, then every item on its rack, an outline for each one a worker has. */
export function paintBack(s: SceneInput): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(s.layout.w * s.res);
  c.height = Math.round(s.layout.h * s.res);
  const g = c.getContext('2d');
  if (!g) return c;
  if (drawn(s.art)) {
    g.imageSmoothingQuality = 'high';
    g.scale(s.res, s.res);
    paintRoom(g, s, s.art);
    return c;
  }
  const p = new Painter(g);
  s.art.back(p, s.layout, s.scheme);
  const pal = s.art.itemPalette(s.scheme);
  for (const k of s.crates) {
    const { x, y } = k.at;
    if (k.out) {
      // Checked out: a dashed outline where it goes back.
      const line = s.art.gap[s.scheme];
      for (let i = 0; i < CRATE.w; i += 3) {
        p.r(x + i, y, 2, 1, line);
        p.r(x + i, y + CRATE.h - 1, 2, 1, line);
      }
      for (let i = 1; i < CRATE.h - 1; i += 3) {
        p.r(x, y + i, 1, 2, line);
        p.r(x + CRATE.w - 1, y + i, 1, 2, line);
      }
      continue;
    }
    p.r(x + 1, y + CRATE.h, CRATE.w - 1, 1, '#000000', 0.25);
    p.stamp(s.art.items[k.category], pal, `i|${k.category}|${s.scheme}`, x, y);
    if (k.flagged) p.stamp(FLAG, { o: '#3b1204', f: '#d9430f', w: '#ffffff' }, 'flag', x + CRATE.w - 4, y - 1);
  }
  return c;
}

const FRAME_MS = 1000 / 30;
/** With nobody on the move, the furniture and the breathing need no more than this. */
const QUIET_MS = 1000 / 12;
const MAX_DT = 0.15;

export interface Scene {
  /** What to draw from now on; the backdrop is painted again. */
  update(input: SceneInput): void;
  /** Draws one frame now: for a still scene, after its workers changed. */
  redraw(): void;
  run(on: boolean): void;
  stop(): void;
}

/** Draws the floor on a canvas until it is stopped; `onFrame` is told after each frame, so what is laid over the picture can follow it. */
export function startScene(canvas: HTMLCanvasElement, floor: Floor, first: SceneInput, onFrame: () => void): Scene | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let input = first;
  let back = paintBack(first);
  let painter = new Painter(ctx);
  let t = 0;
  let last = 0;
  let raf = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let wanted = false;
  let seen = true;

  const size = () => {
    canvas.width = Math.round(input.layout.w * input.res);
    canvas.height = Math.round(input.layout.h * input.res);
    ctx.imageSmoothingEnabled = drawn(input.art);
    ctx.imageSmoothingQuality = 'high';
  };
  const draw = () => {
    drawFrame(painter, back, floor, input, floor.moving ? t : 0);
    onFrame();
  };
  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, MAX_DT) : 0;
    last = now;
    t += dt;
    floor.step(dt);
    draw();
    timer = setTimeout(book, Math.max(0, (floor.lively ? FRAME_MS : QUIET_MS) - 4 - (performance.now() - now)));
  };
  const book = () => {
    timer = undefined;
    raf = requestAnimationFrame(frame);
  };
  const halt = () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    raf = 0;
    timer = undefined;
  };
  const settle = () => {
    const should = wanted && seen && !document.hidden;
    const running = raf !== 0 || timer !== undefined;
    if (should && !running) {
      last = 0;
      book();
    } else if (!should && running) halt();
  };
  document.addEventListener('visibilitychange', settle);
  const watch = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => ((seen = e?.isIntersecting ?? true), settle())) : null;
  watch?.observe(canvas);

  size();
  draw();
  return {
    update(next) {
      const resized = next.layout.w !== input.layout.w || next.layout.h !== input.layout.h || next.res !== input.res || drawn(next.art) !== drawn(input.art);
      if (next.art !== input.art) painter = new Painter(ctx);
      input = next;
      back = paintBack(next);
      if (resized) size();
      draw();
    },
    redraw: draw,
    run(on) {
      wanted = on;
      settle();
    },
    stop() {
      wanted = false;
      halt();
      watch?.disconnect();
      document.removeEventListener('visibilitychange', settle);
    },
  };
}
