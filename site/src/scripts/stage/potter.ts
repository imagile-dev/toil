/**
 * The crate on a page's own ground (#697): he walks in along the line under a page's heading, puts down what he is carrying and
 * waves. On a page people look at he then potters about, there and back, with a rest between. On a page people read he
 * arrives once, inside five seconds, and stands still from then on, unless a pointer comes near enough to be waved at. He keeps to the
 * empty ground beside the words, and where there is none he does not come. He has filed no itinerary.
 */
import { mount, type Player } from './engine.ts';
import { allowed, MOTION_KEY } from './gate.ts';
import { at, carry, isAt, jump, newWalker, posture, send, settled, walk, wave, type Build, type Side, type Track, type Walker } from './walk.ts';

/** Scene units across his picture's frame (models.json's view), and how much bigger his canvas is, for hops and a raised hand. */
const FRAME = 2.027;
const ROOM = 1.7;
/** His lengths a second, strolling, and how long the walk in may take whatever the distance. */
const STROLL = 2.1;
const ENTER_S = 2.1;
const GAP = 20;

export interface Ground {
  /** How tall he is, in CSS pixels. */
  size: number;
  /** Arrives once and stands still. */
  once: boolean;
  /** The words and pictures he keeps clear of. */
  clear: () => Element[];
  /** A picture of him that already stands on the line: he takes over from it where it is, rather than walk in beside it. */
  self?: HTMLImageElement | null;
}

/** The words' own edges, not their boxes', which run on past the last word. */
function edges(el: Element): DOMRect[] {
  if (el instanceof HTMLImageElement) return [el.getBoundingClientRect()];
  const found: DOMRect[] = [];
  const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  // One run of words at a time: a range over whole blocks answers with the blocks' boxes, which are as wide as the page.
  while (words.nextNode()) {
    range.selectNodeContents(words.currentNode);
    found.push(...range.getClientRects());
  }
  return [...found, ...[...el.querySelectorAll('input, button, a, img')].map((x) => x.getBoundingClientRect())];
}

export function openPotter(floor: HTMLElement, ground: Ground): void {
  if (!allowed()) return;
  const { size, once, self } = ground;
  const box = document.createElement('div');
  box.className = 'potter';
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size}px;visibility:hidden;will-change:transform`;
  const unit = size / FRAME;

  let player: Player | null = null;
  let me: Walker | null = null;
  let build: Build | null = null;
  let track: Track | null = null;
  let foot = { x: 0, y: 0 };
  let middle = 0;
  let frame = 0;
  let last = 0;
  let timer = 0;
  let turnNo = 0;
  let here = false;
  /** He stands as the picture he took over from, until he has been seen to. */
  let held = false;
  let seen = false;

  /** The clear stretch of floor, from the last word to the edge or to the picture, or null where he would not fit. */
  function measure(): { from: number; to: number } | null {
    const f = floor.getBoundingClientRect();
    const inner = floor.querySelector('.container') ?? floor;
    const style = getComputedStyle(inner);
    let to = inner.getBoundingClientRect().right - f.left - parseFloat(style.paddingRight) - size / 2;
    let from = 0;
    for (const el of ground.clear()) if (el !== self) for (const r of edges(el)) {
      if (!r.width || r.bottom < f.bottom - size - 8 || r.top > f.bottom) continue;
      if (el instanceof HTMLImageElement) to = Math.min(to, r.left - f.left - size * .42);
      else from = Math.max(from, r.right - f.left);
    }
    from += size / 2 + GAP;
    return to - from >= size * .15 ? { from, to } : null;
  }

  function lay(): boolean {
    const room = measure();
    if (!room) return false;
    // Pottering takes him over the clear floor and no further than a stroll of it.
    const from = once ? Math.max(room.from, room.to - size * (self ? 0 : .6)) : Math.max(room.from, room.to - size * 5);
    middle = (from + room.to) / 2;
    track = { ask: (from - middle) / unit, reach: (room.to - middle) / unit, badge: 0, pace: STROLL };
    return true;
  }

  function place() {
    if (!me || !player || !build) return;
    box.style.transform = `translate(${middle + me.x * unit - foot.x}px, ${floor.clientHeight - foot.y - size * .035}px)`;
    player.pose(posture(me, build));
  }

  function turn(now: number) {
    frame = 0;
    if (!me || !track) return;
    const dt = (now - last) / 1000;
    last = now;
    const was = me.to;
    walk(me, track, dt);
    if (was && !me.to) arrive();
    place();
    if (!settled(me)) frame = requestAnimationFrame(turn);
    else rest();
  }
  function wake() {
    if (frame || held || !me || !seen) return;
    last = performance.now();
    frame = requestAnimationFrame(turn);
  }

  function arrive() {
    if (!me || !track) return;
    track.pace = STROLL;
    if (me.load !== 'none') carry(me, 'none');
    if (!here) {
      here = true;
      jump(me, .12);
      wave(me, once ? 1.3 : 2);
    }
  }

  /** What he does next, once he has stood a while. A reading page has no next. */
  function rest() {
    window.clearTimeout(timer);
    if (once || !here || !seen) return;
    timer = window.setTimeout(() => {
      if (!me || !track || !allowed()) return;
      const n = turnNo++ % 4;
      if (n === 1) wave(me);
      else if (n === 3) jump(me, .2);
      else {
        const side: Side = isAt(me, track, 'reach') ? 'ask' : 'reach';
        if (at(track, 'reach') - at(track, 'ask') < .8) wave(me);
        else {
          if (n === 2) carry(me, 'request');
          send(me, track, side);
        }
      }
      wake();
    }, 2200 + Math.random() * 1800);
  }

  function gone() {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    frame = 0;
    player = null;
    me = null;
    box.remove();
    self?.style.removeProperty('opacity');
  }

  async function start() {
    if (!measure()) return;
    floor.append(box);
    player = await mount(box, 'runner', { room: ROOM });
    const [hero, legL, legR] = ['hero', 'legL', 'legR'].map((part) => player?.built(part));
    if (!player || !hero || !legL || !legR || !lay() || !track) return gone();
    build = { face: hero.ry, legL: legL.rx, legR: legR.rx, hip: legL.y, leg: legL.reach };
    foot = player.where(0, 0, 0);
    me = newWalker(track);
    // Nothing in his hands where the picture he takes over from had nothing in them.
    if (!self || self.src.includes('/runner')) {
      carry(me, 'request');
      me.parcel = [self ? 1 : .7, 0];
    }
    if (self) {
      const r = self.getBoundingClientRect();
      me.x = Math.min(track.reach, (r.left + r.width / 2 - floor.getBoundingClientRect().left - middle) / unit);
      me.face = [self.src.includes('/runner') ? .72 : .12, 0];
    } else {
      // In from the edge of the window, with something under his arm, and quicker the further it is.
      me.x = (floor.clientWidth + size - middle) / unit;
      me.face = [-1, 0];
      track.pace = Math.max(STROLL, (me.x - track.reach) / ENTER_S);
    }
    send(me, track, once ? 'ask' : 'reach');
    // He is where he was going already, or as good as: he says hello from there.
    if (!me.to && self?.src.includes('/runner')) {
      held = true;
      window.setTimeout(() => {
        held = false;
        if (!me) return;
        arrive();
        wake();
      }, 700);
    } else if (!me.to) arrive();
    place();
    box.style.visibility = '';
    if (self) {
      self.style.transition = 'opacity 160ms';
      self.style.opacity = '0';
    }
    new IntersectionObserver((entries) => {
      seen = entries.at(-1)?.isIntersecting ?? false;
      if (seen) wake();
      else window.clearTimeout(timer);
    // The floor, not him: he starts off the edge of it, where nothing is ever seen.
    }).observe(floor);
    box.addEventListener('pointerenter', () => {
      if (!me || me.to || !here || me.waving > 0 || !allowed()) return;
      wave(me, 1.5);
      jump(me, .1);
      wake();
    });
  }

  let width = floor.clientWidth;
  new ResizeObserver(() => {
    if (floor.clientWidth === width && track) return place();
    width = floor.clientWidth;
    if (!me) return;
    // The words moved: he stands where the clear floor is now, or leaves if there is none.
    if (!allowed() || !lay() || !track) return gone();
    const side: Side = me.x < 0 ? 'ask' : 'reach';
    Object.assign(me, { x: at(track, side), v: 0, to: null });
    here = true;
    place();
  }).observe(floor);
  window.addEventListener(MOTION_KEY, () => {
    if (!allowed()) gone();
  });
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    if (e.matches) gone();
  });
  void start();
}
