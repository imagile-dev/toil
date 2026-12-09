/**
 * What this browser remembers about the toil projects (#342), beside the theme:
 * when each toil project's dashboard was last opened here, so its card can say
 * what changed since, and which was opened most recently, so it can lead the
 * Toil projects view. Kept in localStorage, per browser, never sent anywhere; a
 * browser that keeps nothing (a private window, blocked storage) gets cards
 * that say nothing about "since". Renaming a toil project carries its entry over.
 * The sign-in sheet at the front desk, minus the clipboard.
 */

const KEY = 'toil-ui:looked';
/** When the data on screen at that look was read (its last sync), which is what "changed since" has to count from. */
const READ_KEY = 'toil-ui:looked-read';

type Looked = Record<string, string>;

function read(key = KEY): Looked {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? '{}') as unknown;
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string' && !Number.isNaN(Date.parse(e[1]))));
  } catch {
    return {};
  }
}

function write(looked: Looked, key = KEY) {
  try {
    window.localStorage.setItem(key, JSON.stringify(looked));
  } catch {
    // Storage is off or full: the cards just won't say what changed since.
  }
}

/** When this browser last opened the toil project's dashboard, or null. */
export const lastLooked = (toilProject: string): string | null => read()[toilProject] ?? null;

/** The toil project opened most recently in this browser, of those named. */
export function lastOpened(names: string[]): string | null {
  const looked = read();
  return names.filter((n) => looked[n]).sort((a, b) => (looked[a]! < looked[b]! ? 1 : -1))[0] ?? null;
}

/**
 * When "changed since you last looked" counts from: the time the data last seen was read, else the time it was seen.
 * Counting from the look alone missed every change made between the last sync and the look, which the next sync then
 * read: the card said nothing had moved over data the person had never seen (principle 12).
 */
export const lookedSince = (toilProject: string): string | null => read(READ_KEY)[toilProject] ?? lastLooked(toilProject);

/** Records a look at the dashboard, with when the data it showed was read where that is known (its last sync). */
export function markLooked(toilProject: string, at = new Date().toISOString(), readAt: string | null = null) {
  write({ ...read(), [toilProject]: at });
  const rest = read(READ_KEY);
  delete rest[toilProject];
  // The earlier of the two, so a read time stamped ahead of this browser's clock can't hide changes made after the look.
  write(readAt && !Number.isNaN(Date.parse(readAt)) ? { ...rest, [toilProject]: readAt < at ? readAt : at } : rest, READ_KEY);
}

/** A renamed toil project keeps what this browser knew about it. */
export function renameLooked(from: string, to: string) {
  for (const key of [KEY, READ_KEY]) {
    const { [from]: was, ...rest } = read(key);
    if (was !== undefined) write({ ...rest, [to]: was }, key);
  }
}
