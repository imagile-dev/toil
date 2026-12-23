/**
 * Where passing messages stand: one bar at the foot of the window, for the agents that need you (notify.tsx) and for
 * what the last press did, with its Undo ("PAY-107 is Feature. Undo"). It is out of the page's flow, so nothing being
 * read moves as it comes and goes, and while it is there the window is simply that much shorter: it runs from edge to
 * edge of the page, stops where a panel beside the page starts, and where a panel fills the screen that panel ends
 * above it (passing.css). The page keeps room at its end, so its last line scrolls clear too.
 *
 * A message with nothing to decide goes by itself after `PASSING_MS`. The time stops while it is pointed at, holds the
 * focus, or can't be seen (another tab, a dialog over it). What it undoes can always be changed back by hand. A failure
 * `stays` until it is dismissed (principle 4). A notice board where the notices take themselves down: Facilities is
 * reviewing the precedent.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motionWelcome, MOTION_MS } from '../motion.ts';
import './passing.css';

/** How long a message with an Undo stays once it can be seen. */
export const PASSING_MS = 10_000;
const TICK_MS = 250;
/** The least room beside a panel the bar is worth standing in; with less, the panel ends above the bar instead. */
const BESIDE_PX = 320;

let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
const setSlot = (el: HTMLElement | null) => {
  slot = el;
  for (const f of [...listeners]) f();
};
const placers = new Set<() => void>();

const heights = new Set<() => void>();
let height = 0;
const setHeight = (px: number) => {
  if (px === height) return;
  height = px;
  for (const f of [...heights]) f();
};

/** Where the window ends for what stands in it: its own foot, or the bar's top while the bar is there. */
export const windowFoot = (): number => window.innerHeight - height;

/** Calls `f` when the bar comes, goes or changes its height. */
export function onWindowFoot(f: () => void): () => void {
  heights.add(f);
  return () => void heights.delete(f);
}

/** Says a panel opened, closed or changed its width, so the bar makes way for it. */
export function passingMakesWay(): void {
  for (const place of placers) place();
}

/** The bar itself, once per app. `children` are the notices that wait for a person; `Passing` puts its messages above them. */
export function PassingDock({ children, inert = false }: { children?: ReactNode; inert?: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  const place = useCallback(() => {
    const el = bar.current;
    if (!el) return;
    const root = document.documentElement;
    const tall = el.offsetHeight;
    if (!tall) {
      setHeight(0);
      delete root.dataset.passing;
      root.style.removeProperty('--passing-h');
      // The room at the page's end goes only when nobody is standing on it, or the page would move under them.
      if (window.scrollY + window.innerHeight < root.scrollHeight - 200) root.style.removeProperty('--passing-room');
      return;
    }
    // Measured by its width, not its box: a panel sliding in is not yet where it is going.
    const panel = document.querySelector<HTMLElement>('.toil-project-body > :is(.item-drawer, .agents-side)');
    const width = root.clientWidth;
    let left = width;
    if (panel) left = (getComputedStyle(panel).position === 'fixed' ? width : panel.parentElement!.getBoundingClientRect().right) - panel.offsetWidth;
    const beside = panel !== null && left >= BESIDE_PX;
    el.style.right = beside ? `${Math.max(0, Math.round(width - left))}px` : '0px';
    root.dataset.passing = panel && !beside ? 'under' : 'beside';
    root.style.setProperty('--passing-h', `${el.offsetHeight}px`);
    root.style.setProperty('--passing-room', `${el.offsetHeight}px`);
    setHeight(el.offsetHeight);
  }, []);
  useLayoutEffect(() => {
    placers.add(place);
    place();
    window.addEventListener('resize', place);
    const seen = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (bar.current) seen?.observe(bar.current);
    return () => {
      placers.delete(place);
      window.removeEventListener('resize', place);
      seen?.disconnect();
      setHeight(0);
      delete document.documentElement.dataset.passing;
      document.documentElement.style.removeProperty('--passing-h');
      document.documentElement.style.removeProperty('--passing-room');
    };
  }, [place]);
  return (
    <div className="passing" ref={bar} data-passing-dock="" inert={inert} aria-hidden={inert || undefined}>
      <div className="passing__slot" ref={setSlot} />
      {children}
    </div>
  );
}

/** Whether something stands over it: a dialog, or a sheet that fills the screen. */
function covered(el: HTMLElement): boolean {
  if (typeof document.elementFromPoint !== 'function') return false;
  const r = el.getBoundingClientRect();
  const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return top !== null && !el.contains(top);
}

/**
 * One passing message, drawn in the bar; with no bar on the page it is drawn where it stands. `message` is what it says
 * now: a new one starts the time again. `onGone` takes it away.
 */
export function Passing({ message, stays = false, onGone, children }: { message: unknown; stays?: boolean; onGone: () => void; children: ReactNode }) {
  const where = useSyncExternalStore(subscribe, () => slot, () => null);
  const el = useRef<HTMLDivElement>(null);
  const over = useRef(false);
  const gone = useRef(onGone);
  gone.current = onGone;
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    setLeaving(false);
    if (stays) return;
    let shown = 0;
    let last: ReturnType<typeof setTimeout> | undefined;
    const tick = setInterval(() => {
      const box = el.current;
      if (!box || over.current || box.contains(document.activeElement) || document.visibilityState === 'hidden' || covered(box)) return;
      shown += TICK_MS;
      if (shown < PASSING_MS) return;
      clearInterval(tick);
      setLeaving(true);
      last = setTimeout(() => gone.current(), motionWelcome() ? MOTION_MS.expand : 0);
    }, TICK_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(last);
    };
  }, [message, stays]);
  const box = (
    <div
      className="passing__message"
      ref={el}
      onPointerEnter={(e) => {
        // A finger has no hover: a tap that lands on it must not hold it for good.
        over.current = e.pointerType !== 'touch';
      }}
      onPointerLeave={() => {
        over.current = false;
      }}
      data-passing-message=""
      data-leaving={leaving || undefined}
    >
      {children}
    </div>
  );
  return where ? createPortal(box, where) : box;
}
