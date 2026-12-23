/**
 * Two things a press can go wrong by (#697): being two presses, and taking its own button away.
 *
 * An answer turns the page under the pointer: the next question, or the next item, lands where the last one was. The second
 * half of a double click then answers something nobody has read. And a button that goes with its press leaves the keyboard
 * on nothing, which a browser files under "body" and a person using the keyboard files under lost property.
 */
import { useEffect, useRef, type RefObject } from 'react';

/** As long as a slow double click takes. */
const DOUBLE_MS = 400;
/** As far as a hand holding still moves. */
const STILL_PX = 4;

let last: { at: number; x: number; y: number } | null = null;
/** Forgets the last press. For tests: without layout every press lands at 0, 0, so one test's last press makes the next test's first a double. */
export function resetPresses(): void {
  last = null;
}

/**
 * Whether this press is the second half of a double press on something that turns over as it is answered, so it answers
 * nothing. The first is remembered by asking. A press somewhere else is a new one however soon it comes, and the keyboard
 * is never held to it: K, F, U in a row is three answers.
 */
export function isSecondPress(e: { pointerType: string; target: Element; x: number; y: number }): boolean {
  if (e.pointerType !== 'mouse' && e.pointerType !== 'touch' && e.pointerType !== 'pen') return false;
  const box = e.target.getBoundingClientRect();
  const now = { at: performance.now(), x: box.left + e.x, y: box.top + e.y };
  if (last && now.at - last.at < DOUBLE_MS && Math.hypot(now.x - last.x, now.y - last.y) < STILL_PX) return true;
  last = now;
  return false;
}

/** Where a press inside `box` takes its own button away, the keyboard goes to `to`; one that was somewhere else is left alone. */
export function useKeptFocus(box: RefObject<HTMLElement | null>, to: () => HTMLElement | null | undefined): void {
  const where = useRef(to);
  where.current = to;
  useEffect(() => {
    const el = box.current;
    if (!el || typeof MutationObserver !== 'function') return;
    let inside = el.contains(document.activeElement);
    let frame = 0;
    const came = (e: FocusEvent) => (inside = el.contains(e.target as Node));
    // A press on nothing in particular lets go of the focus on purpose; one on a control takes it again a moment later.
    const pressed = () => (inside = false);
    const look = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (inside && document.activeElement === document.body) where.current()?.focus({ preventScroll: true });
      });
    };
    document.addEventListener('focusin', came);
    document.addEventListener('pointerdown', pressed, true);
    const watch = new MutationObserver(look);
    watch.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      document.removeEventListener('focusin', came);
      document.removeEventListener('pointerdown', pressed, true);
    };
  }, [box]);
}
