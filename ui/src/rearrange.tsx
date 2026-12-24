/**
 * A list that changes under your eyes, moving so you can see what happened (#697): what stays slides from where it was,
 * what is new fades up into its place, and what left fades where it stood. A filter pressed, an item sorted, a panel
 * opened beside the page: the change itself is made at once, and this only shows the way there, so nothing waits for it
 * and with motion stopped there is nothing to see (principle 11).
 *
 * It is a component and not a hook because React tells only a class where everything was before it moves it. Put one
 * anywhere on the page, with `on` changing when the list does. Seating plans used to go out a week ahead.
 */
import { Component, type RefObject } from 'react';
import { leaveBehind, motionWelcome, MOTION_MS, EASE } from './motion.ts';

interface Props {
  /** What the list depends on: a new value is a change to show. */
  on: unknown;
  /** What holds the items: they are looked for inside it, and what leaves fades inside it. */
  within: RefObject<HTMLElement | null> | string;
  /** The items, as a selector. None may be inside another. */
  items: string;
  /** The attribute an item is known by, for one that React draws afresh in another list; without it, the element itself. */
  known?: string;
  /** Whether what left is seen leaving. Off inside something that scrolls, which could not cut it off. */
  leaves?: boolean;
  /** Whether what stays is seen moving. */
  moves?: boolean;
}
interface Seen {
  el: HTMLElement;
  at: DOMRect;
}
type Was = Map<string | HTMLElement, Seen>;

/** More than this at once is a new page and not a change: it simply appears. */
const MOST = 80;
/** A slide longer than this is a flight. */
const FAR = 900;
/** Room for a card's shadow around what is shown of it. */
const SHADOW = 24;
/** How far up or down is another row, not the same one nudged by what is above it settling. */
const ROW = 48;
const running = new WeakMap<HTMLElement, Animation>();

const onScreen = (r: DOMRect) => r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;

export class Rearrange extends Component<Props> {
  private home(): HTMLElement | null {
    const { within } = this.props;
    return typeof within === 'string' ? document.querySelector<HTMLElement>(within) : within.current;
  }
  private look(): Was {
    const found = [...(this.home()?.querySelectorAll<HTMLElement>(this.props.items) ?? [])].filter((el) => !el.closest('[data-leaving-behind]'));
    return new Map(found.map((el) => [(this.props.known && el.getAttribute(this.props.known)) || el, { el, at: el.getBoundingClientRect() }]));
  }
  override shouldComponentUpdate(next: Props) {
    return next.on !== this.props.on;
  }
  override getSnapshotBeforeUpdate(): Was | null {
    if (!motionWelcome() || typeof HTMLElement.prototype.animate !== 'function') return null;
    const was = this.look();
    return was.size > MOST ? null : was;
  }
  override componentDidUpdate(_: Props, __: unknown, was: Was | null) {
    const home = this.home();
    if (!was || was.size === 0 || !home) return;
    const now = this.look();
    if (now.size > MOST) return;
    const { leaves = true, moves = true } = this.props;
    for (const [id, { el, at }] of now) {
      if (!onScreen(at)) continue;
      const from = was.get(id)?.at;
      const appear = (seen = 0) => void el.animate([{ opacity: seen, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: MOTION_MS.expand, easing: EASE });
      if (!from || from.width === 0) {
        appear();
        continue;
      }
      // Read after a move that was still running: the place it was going to, and where it had got to, are both in `from`.
      running.get(el)?.cancel();
      const to = el.getBoundingClientRect();
      const x = from.left - to.left;
      const y = from.top - to.top;
      if (!moves || (Math.abs(x) < 1 && Math.abs(y) < 1) || Math.hypot(x, y) > FAR) continue;
      // Off to another row and another column at once, it would cross the others on the way: it leaves here and turns up there.
      if (Math.abs(x) > from.width / 2 && Math.abs(y) > ROW) {
        // Not from nothing: it was in view all along, and must not seem to blink.
        appear(0.4);
        continue;
      }
      // One that is larger now grows into it: shown at its old size where it was, or it would lie over its neighbours on the way.
      const wide = Math.max(0, to.width - from.width);
      const tall = Math.max(0, to.height - from.height);
      // Only what has a surface of its own: loose text has no edge to grow, and would look cut off.
      const grows = (wide > 1 || tall > 1) && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)';
      const cut = (right: number, bottom: number) => `inset(-${SHADOW}px ${right - (right ? 0 : SHADOW)}px ${bottom - (bottom ? 0 : SHADOW)}px -${SHADOW}px)`;
      running.set(
        el,
        el.animate([{ transform: `translate(${x}px, ${y}px)`, ...(grows ? { clipPath: cut(wide, tall) } : {}) }, { transform: 'none', ...(grows ? { clipPath: cut(0, 0) } : {}) }], { duration: MOTION_MS.expand, easing: EASE }),
      );
    }
    if (!leaves) return;
    for (const [id, { el, at }] of was) {
      const still = now.get(id);
      if ((still && still.at.width > 0) || !onScreen(at)) continue;
      leaveBehind(el, at, home, [{ opacity: 1 }, { opacity: 0 }], MOTION_MS.press);
    }
  }
  override render() {
    return null;
  }
}
