/**
 * How the floor is drawn, in 3D or in pixels (#697): Toil UI's own setting, kept in this browser like the theme, 3D until a
 * person picks the other. `?art=pixels` or `?art=3d` in the address wins, so a link shows what its sender saw. Storage that
 * refuses only means the choice isn't remembered. Both styles have been judged fit for purpose by the same committee.
 */

import { useSyncExternalStore } from 'react';

export type FloorArt = '3d' | 'pixels';
const KEY = 'toil-ui.floor-art';
export const isFloorArt = (v: string | null): v is FloorArt => v === '3d' || v === 'pixels';

let art: FloorArt | null = null;
const listeners = new Set<() => void>();
function remembered(): FloorArt {
  try {
    const v = localStorage.getItem(KEY);
    return isFloorArt(v) ? v : '3d';
  } catch {
    return '3d';
  }
}
const current = (): FloorArt => (art ??= remembered());

export function setFloorArt(next: FloorArt) {
  art = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Not remembered; it still holds for this visit.
  }
  for (const l of listeners) l();
}

/** Forgets the cached choice, so the next read comes from storage again. For tests. */
export function resetFloorArt() {
  art = null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The art to draw the floor in: the address's, else the person's choice. */
export function useFloorArt(asked: string | null): FloorArt {
  const kept = useSyncExternalStore(subscribe, current, () => '3d' as const);
  return isFloorArt(asked) ? asked : kept;
}
