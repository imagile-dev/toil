/**
 * The visitor's shift (#697): four small things to try on this site, and which of them they have done. It is kept in the
 * reader's own browser, sent nowhere, and says nothing until the first one is done. There is no manager's copy, and nobody
 * is asked to countersign it.
 */

export const STAMPS = ['read', 'plug', 'stopped', 'passed'] as const;
export type Stamp = (typeof STAMPS)[number];

const KEY = 'toil-shift';
/** This page's own record, for a browser that keeps nothing. */
let here: Stamp[] = [];

/** What a stored value holds: only stamps this file knows, each once, whatever somebody wrote there. */
export function parseShift(text: string | null): Stamp[] {
  let kept: unknown;
  try {
    kept = JSON.parse(text ?? '[]');
  } catch {
    return [];
  }
  return Array.isArray(kept) ? STAMPS.filter((s) => (kept as unknown[]).includes(s)) : [];
}

export function withStamp(done: readonly Stamp[], id: Stamp): Stamp[] {
  return STAMPS.filter((s) => s === id || done.includes(s));
}

function read(): Stamp[] {
  try {
    return here.reduce<Stamp[]>(withStamp, parseShift(localStorage.getItem(KEY)));
  } catch {
    return here;
  }
}

type Hear = (done: number, of: 4, stamps: readonly Stamp[]) => void;
const listeners = new Set<Hear>();
const tell = () => {
  const done = read();
  for (const cb of listeners) cb(done.length, 4, done);
};

/** Marks one thing done. Doing it again changes nothing and says nothing. */
export function stampShift(id: Stamp): void {
  const before = read();
  if (before.includes(id)) return;
  here = withStamp(before, id);
  try {
    localStorage.setItem(KEY, JSON.stringify(here));
  } catch {
    // Storage is off: this page still knows, in `here`.
  }
  tell();
}

/** Calls `cb` now with how many are done and which, and again each time that changes, in another tab too. */
export function onShift(cb: Hear): void {
  if (!listeners.size) window.addEventListener('storage', (e) => { if (e.key === KEY) tell(); });
  listeners.add(cb);
  const done = read();
  cb(done.length, 4, done);
}
