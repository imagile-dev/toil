/**
 * Decides whether a page may move at all (#697): the 3D is a treat for a machine and a reader that can take it, so it asks
 * first, and it asks late, once the page has loaded and gone quiet. Everything it turns away keeps the still picture, the
 * words and the buttons. Kept free of three.js and of imports, so a page can ask without fetching anything and a test can
 * ask without a browser. Applicants are assessed on arrival; the assessment is not itself an arrival.
 */

/** What the gate looks at. */
export interface Reader {
  /** The reader asked their system for less motion. */
  reducedMotion: boolean;
  /** The reader pressed "Stop motion" on this site. */
  stopped: boolean;
  /** The browser is saving data. */
  saveData: boolean;
  /** The window's width in CSS pixels. */
  width: number;
  /** Processor cores. A browser that won't say is taken to have enough. */
  cores: number | undefined;
}

/** Under this the pages are columns and the pieces small, and a tablet or a phone is spared the download. */
export const MIN_WIDTH = 1024;
export const MIN_CORES = 4;
/** How near the screen a piece is before its 3D is fetched. */
export const NEAR_PX = 200;
/** Where "Stop motion" is kept. In the reader's own browser, and nowhere else. */
export const MOTION_KEY = 'toil-motion';

/** Whether this reader gets the 3D. WebGL is asked last and elsewhere: finding out costs a graphics context. */
export function admits(r: Reader): boolean {
  return !r.reducedMotion && !r.stopped && !r.saveData && r.width >= MIN_WIDTH && (r.cores ?? MIN_CORES) >= MIN_CORES;
}

/** The reader as they are now; asked again before every move, since a setting can change under an open page. */
export function reader(): Reader {
  return {
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    stopped: motionStopped(),
    saveData: (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true || window.matchMedia('(prefers-reduced-data: reduce)').matches,
    width: window.innerWidth,
    cores: navigator.hardwareConcurrency,
  };
}

export const allowed = (): boolean => admits(reader());

export function motionStopped(): boolean {
  try {
    return localStorage.getItem(MOTION_KEY) === 'off';
  } catch {
    return false;
  }
}

/** "Stop motion", or start it again. A browser that keeps nothing still stops this page's, by the event. */
export function stopMotion(stop: boolean): void {
  try {
    if (stop) localStorage.setItem(MOTION_KEY, 'off');
    else localStorage.removeItem(MOTION_KEY);
  } catch {
    // Storage is off. The event below still reaches this page.
  }
  window.dispatchEvent(new CustomEvent(MOTION_KEY, { detail: { stop } }));
}

const loaded = () => new Promise<void>((done) => {
  if (document.readyState === 'complete') done();
  else window.addEventListener('load', () => done(), { once: true });
});

const idle = () => new Promise<void>((done) => {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => done(), { timeout: 2500 });
  else window.setTimeout(done, 400);
});

const near = (el: Element) => new Promise<void>((done) => {
  if (typeof IntersectionObserver !== 'function') return done();
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen.disconnect();
    done();
  }, { rootMargin: `${NEAR_PX}px` });
  seen.observe(el);
});

/**
 * Resolves true once `el` may be drawn in 3D: after the page's `load`, near the screen, and in an idle moment. False at once
 * for a reader the gate turns away. For a piece nobody scrolls to it never resolves, and nothing is ever fetched for it.
 */
export async function clears(el: Element): Promise<boolean> {
  if (!allowed()) return false;
  await loaded();
  await near(el);
  await idle();
  return allowed();
}
