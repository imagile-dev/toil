/**
 * The runner on the toil map (#697): Toil's crate carries a request along the wire from who asks, goes round behind the badge,
 * and comes back from what toil reaches with a parcel and a tag saying where the answer came from. toil-map.js tells him where
 * the wire is and which end somebody is looking at; walk.ts moves him; this puts him on the page and decides what he is carrying.
 * One small canvas travels with him, so what is drawn is never bigger than he is. His mileage is not reimbursed.
 */
import { mount, type Player } from './engine.ts';
import { allowed, MOTION_KEY } from './gate.ts';
import { carry, depth, isAt, jump, newWalker, out, posture, send, settled, walk, wave, type Build, type Side, type Track, type Walker } from './walk.ts';

/** Where the map drew the wire, in CSS pixels from its top left. */
export interface Wire {
  /** The wire's own height. */
  y: number;
  /** The middle of the badge, and half its width. */
  x: number;
  half: number;
  /** The wire's outer ends. */
  from: number;
  to: number;
  /** How tall his picture is, where the page has made room for a big one. Left out, he is as tall as the badge allows. */
  tall?: number;
}

export interface Runner {
  /** The wire was drawn again. Null where there is none for him to walk. */
  lay(wire: Wire | null): void;
  /** Somebody is looking at a node: he goes to that side, and what he brings back is tagged `tag`. */
  visit(side: Side, tag?: string): void;
  /** Somebody is, or is no longer, looking at a node. */
  look(is: boolean): void;
  /** The whole trip, there and back. Resolves true when the answer is in, false where he can't make it. */
  fetch(tag: string, on?: { out?: () => void; back?: () => void }): Promise<boolean>;
}

/** The map draws its wires for this long after it opens; he waits for one to land on. */
const WIRES_MS = 1300;
/** Scene units across his picture's frame (models.json's view), and how much bigger his canvas is for hops and an open lid. */
const FRAME = 2.027;
const ROOM = 1.9;
/** How big a big runner is by the time he is out at the far side. */
const AWAY = .46;

/** Whether to leave a place for him at all, asked before anything is fetched, so the still doesn't show and then go. */
export const expected = (): boolean => allowed();

export function openRunner(root: HTMLElement): Runner {
  const box = document.createElement('div');
  box.className = 'tmap__runner';
  box.setAttribute('aria-hidden', 'true');
  const figure = document.createElement('div');
  const label = document.createElement('span');
  box.append(figure, label);

  let wire: Wire | null = null;
  let track: Track | null = null;
  let unit = 1;
  let player: Player | null = null;
  let me: Walker | null = null;
  let build: Build | null = null;
  let foot = { x: 0, y: 0 };
  let tag = '';
  let frame = 0;
  let last = 0;
  let errand: { step: 'fetch' | 'out' | 'wait' | 'back'; tag: string; on: { out?: () => void; back?: () => void }; hold: number; done: (made: boolean) => void } | null = null;

  /** What he does by himself: a wave, then a trip, then a wave. */
  let idle = 0;
  let round = 0;
  /** Out for a walk: nobody asked, so he carries nothing out and brings nothing back that would look like an answer. */
  let strolling = false;
  let looked = false;

  const opened = performance.now();
  const mode = (is: 'live' | 'still') => {
    root.dataset.runner = is;
  };
  /** False once he is not coming, or has gone home: the still has his place from then on. */
  let hired = expected();
  mode(hired ? 'live' : 'still');

  function measure() {
    if (!wire) {
      track = null;
      return;
    }
    // Beside a small map he is as tall as fits: at FAR the badge hides him, and at full size he still looks up at it.
    const size = Math.round(wire.tall ?? wire.half * 2.4);
    unit = size / FRAME;
    // A big one stands a little further out, so what he holds up is clear of the words beside him.
    const ask = (wire.from - wire.x) / unit + (wire.tall ? .4 : .62);
    const reach = (wire.to - wire.x) / unit - .62 * (wire.tall ? AWAY : 1);
    track = { ask, reach, badge: wire.half / unit, ...(wire.tall ? { away: AWAY } : {}) };
    if (figure.style.width !== `${size}px`) figure.style.width = figure.style.height = `${size}px`;
    if (player) foot = player.where(0, 0, 0);
    // Until he is here his place is kept, since how near it is to the screen decides when he is fetched.
    else box.style.transform = `translate(${wire.from}px, ${wire.y - size}px)`;
    label.style.left = `${foot.x}px`;
  }

  function place() {
    if (!me || !track || !wire) return;
    const near = depth(me.x, track);
    const x = wire.x + me.x * unit;
    box.style.transform = `translate(${x - foot.x}px, ${wire.y - foot.y}px) scale(${near})`;
    box.style.transformOrigin = `${foot.x}px ${foot.y}px`;
    // The tag's words are only readable out on the wire, so they fade before he goes behind the badge. They stay one size, whatever size
    // he is, and where he is big there is a button under his feet, so there they go once he is home.
    label.style.opacity = me.load === 'answer' && tag && !(wire.tall && me.x < 0) ? String(Math.min(1, Math.max(0, (out(me.x, track) - .5) / .33)) * Math.min(1, me.tag[0])) : '0';
    label.style.top = `${foot.y + 15 / near}px`;
    label.style.transform = `translateX(-50%) scale(${1 / near})`;
    if (player && build) player.pose(posture(me, build));
  }

  function wake() {
    if (frame || !me || !player) return;
    last = performance.now();
    frame = requestAnimationFrame(turn);
  }

  function turn(now: number) {
    frame = 0;
    if (!me || !track) return;
    const dt = (now - last) / 1000;
    last = now;
    const was = me.to;
    walk(me, track, dt);
    if (was && !me.to) arrive(was);
    if (errand) chase(dt);
    place();
    if (errand || !settled(me)) frame = requestAnimationFrame(turn);
    else potter();
  }

  /** Left alone a few seconds, he finds something to do. Anybody's pointer or press comes first, and starts the wait again. */
  function potter(ms = 3200) {
    window.clearTimeout(idle);
    idle = window.setTimeout(() => {
      if (!me || !track || errand || frame || !allowed() || box.hidden) return;
      if (looked || !onScreen()) return potter();
      const home = isAt(me, track, 'ask');
      if (!home) {
        send(me, track, 'ask');
      } else if (round++ % 2 === 0) {
        me.open = false;
        if (me.load === 'answer') carry(me, 'none');
        wave(me, 2);
      } else {
        strolling = true;
        carry(me, 'none');
        me.open = false;
        send(me, track, 'reach');
      }
      wake();
    }, ms);
  }
  const onScreen = () => {
    const r = box.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };

  /** What happens at each end: the answer is handed over at one, and opened at the other. */
  function arrive(side: Side) {
    if (!me) return;
    if (errand) return;
    if (strolling) {
      strolling = side === 'reach';
      jump(me, .12);
    } else if (side === 'reach') take(tag);
    else if (me.load === 'answer') {
      me.open = true;
      jump(me, .1);
    }
  }

  function take(from: string) {
    if (!me) return;
    tag = from;
    label.textContent = from;
    carry(me, 'answer');
    jump(me, .16);
  }

  /** One errand, a step at a time. Each step waits for him, never for a clock, so it can't get ahead of what is on the screen. */
  function chase(dt: number) {
    if (!me || !track || !errand) return;
    const e = errand;
    e.hold -= dt;
    if (me.to || e.hold > 0) return;
    if (e.step === 'fetch') {
      carry(me, 'request');
      jump(me, .12);
      Object.assign(e, { step: 'out', hold: .28 });
    } else if (e.step === 'out') {
      if (!isAt(me, track, 'reach')) return send(me, track, 'reach');
      e.on.out?.();
      carry(me, 'none');
      Object.assign(e, { step: 'wait', hold: .3 });
    } else if (e.step === 'wait') {
      take(e.tag);
      e.on.back?.();
      Object.assign(e, { step: 'back', hold: .36 });
    } else {
      if (!isAt(me, track, 'ask')) return send(me, track, 'ask');
      errand = null;
      me.open = true;
      jump(me, .14);
      e.done(true);
    }
  }

  function drop() {
    errand?.done(false);
    errand = null;
  }

  function gone() {
    hired = false;
    window.clearTimeout(idle);
    cancelAnimationFrame(frame);
    frame = 0;
    player = null;
    me = null;
    box.remove();
    mode('still');
    drop();
  }

  async function start() {
    if (!hired) return;
    root.append(box);
    player = await mount(figure, 'runner', { room: ROOM });
    if (!player) return gone();
    await new Promise((go) => setTimeout(go, opened + WIRES_MS - performance.now()));
    if (!player) return;
    const [hero, legL, legR] = ['hero', 'legL', 'legR'].map((part) => player?.built(part));
    if (!hero || !legL || !legR) return gone();
    build = { face: hero.ry, legL: legL.rx, legR: legR.rx, hip: legL.y, leg: legL.reach };
    measure();
    box.dataset.here = '';
    if (!track) return;
    me = newWalker(track);
    // He drops in onto the wire, once, and stands there until somebody wants something.
    Object.assign(me, { hop: .4, hopSpeed: 0, still: 0 });
    place();
    wake();
  }

  window.addEventListener(MOTION_KEY, () => {
    if (!allowed()) gone();
  });
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    if (e.matches) gone();
  });
  void start();

  return {
    lay(next) {
      // A window made narrow under him puts the still in his place, and a wide one brings him back.
      wire = hired && expected() ? next : null;
      // Shown first: a hidden box has no size to measure his feet in.
      box.hidden = !wire;
      measure();
      mode(wire ? 'live' : 'still');
      if (!wire) drop();
      if (player && track && !me) me = newWalker(track);
      place();
      if (me && !me.to) wake();
    },
    look(is) {
      looked = is;
    },
    visit(side, from = '') {
      strolling = false;
      if (!me || !track || errand) return;
      if (side === 'reach') {
        if (isAt(me, track, 'reach')) {
          if (from !== tag || me.load !== 'answer') take(from);
          return wake();
        }
        tag = from;
        if (me.load !== 'request') carry(me, 'request');
        send(me, track, 'reach');
      } else if (isAt(me, track, 'ask')) {
        if (me.load !== 'request') carry(me, 'request');
        jump(me, .14);
      } else send(me, track, 'ask');
      wake();
    },
    fetch(from, on = {}) {
      if (!me || !track || box.hidden) return Promise.resolve(false);
      return new Promise((done) => {
        drop();
        errand = { step: 'fetch', tag: from, on, hold: 0, done };
        if (me && track) send(me, track, 'ask');
        wake();
      });
    },
  };
}
