/**
 * "Floor view of the board" (#697): a beta, so Toil UI's own setting, kept in this browser like the theme and the board
 * moves, never in toil's config, and off until a person ticks it under Settings, General. On, the sprint board offers
 * the floor view beside its columns and the command palette lists it. The setting is about what is offered, not what is
 * allowed: `?view=floor` in the address draws the view either way, so a bookmark never opens on something else.
 * Storage that refuses (a private window, blocked site data) only means the choice isn't remembered.
 * A pilot programme with one participant, who may withdraw at any time without giving notice.
 */

import { useSyncExternalStore } from 'react';

const KEY = 'toil-ui.pixel-view';

/** The board's `view` in the address when it is drawn as a floor; absent, it is the columns. */
export const PIXEL = 'floor';

function remembered(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
}

let on: boolean | null = null;
const listeners = new Set<() => void>();
const current = (): boolean => (on ??= remembered());

export function setPixelView(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off');
  } catch {
    // Not remembered; it still holds for this visit.
  }
  for (const l of listeners) l();
}

/** Forgets the cached choice, so the next read comes from storage again. For tests. */
export function resetPixelView() {
  on = null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether the board offers its floor view, and the setter. */
export function usePixelView(): [boolean, (on: boolean) => void] {
  return [useSyncExternalStore(subscribe, current, () => false), setPixelView];
}
