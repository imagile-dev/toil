/**
 * What the crate does in a scene while nobody is asking anything of it (#697): he waves, looks round, hops and settles his hat,
 * a few seconds apart. A press always comes first: it takes over from whatever he was doing, and he waits a while before
 * starting again. He does none of it off the screen, and stops for good with "Stop motion" (WCAG 2.2.2). Idle time is
 * reported in units of idle time.
 */
import { allowed } from './gate.ts';
import { gesture, ROUND, UP } from './gestures.js';
import type { Move, Pose } from './motion.js';

type Play = (make: (from: Pose) => Move) => Promise<boolean>;
const HELLO_MS = 700;
const PAUSE_MS = [3200, 5200] as const;
/** After a press he leaves the stage alone this long, so what it showed can be read. */
const AFTER_MS = 6000;

/** Wraps a scene's `mover` so the crate has a life of his own between presses. What comes back is played exactly as before. */
export function lively(figure: Element, play: Play, reach = UP): Play {
  let timer = 0;
  let turn = 0;
  let seen = false;
  let busy = false;

  const later = (ms: number) => {
    window.clearTimeout(timer);
    if (seen && allowed()) timer = window.setTimeout(next, ms);
  };
  async function next() {
    if (!seen || busy || !allowed()) return;
    const name = ROUND[turn++ % ROUND.length]!;
    if (await play((from) => gesture(from, name, reach))) later(PAUSE_MS[0] + Math.random() * (PAUSE_MS[1] - PAUSE_MS[0]));
  }
  new IntersectionObserver((entries) => {
    seen = entries.at(-1)?.isIntersecting ?? false;
    if (seen) later(turn ? PAUSE_MS[0] : HELLO_MS);
    else window.clearTimeout(timer);
  }, { threshold: .5 }).observe(figure);

  return async (make) => {
    window.clearTimeout(timer);
    busy = true;
    const whole = await play(make);
    // A press that was itself taken over leaves the waiting to the one that took over.
    if (whole) {
      busy = false;
      later(AFTER_MS);
    }
    return whole;
  };
}
