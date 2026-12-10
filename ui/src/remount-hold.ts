/**
 * A finished sync remounts the App so every view reads the cache again (local-app.tsx). A window that is open
 * mid-task, the Install dialog with npm running in it, would vanish under that remount, its outcome unread. So
 * such a window holds the remount while it is open, and the remount runs once the last hold lets go. The data
 * still lands; only the page's fresh start waits. Like a fire drill postponed until the minutes are signed.
 */

import { createContext, useContext, useEffect } from 'react';

/** Takes a hold and returns the release. The default, outside the local app, holds nothing. */
export type RemountHold = () => () => void;

export const RemountHoldContext = createContext<RemountHold>(() => () => undefined);

/** Holds the App's remount for as long as the calling component is mounted. */
export function useHoldRemount(): void {
  const hold = useContext(RemountHoldContext);
  useEffect(() => hold(), [hold]);
}

/**
 * The bookkeeping, apart from React so a test can drive it: `request` remounts now, or once the last hold is released
 * when any are held; several requests while held come out as one remount.
 */
export function remountGate(remount: () => void): { hold: RemountHold; request: () => void } {
  let holds = 0;
  let waiting = false;
  return {
    hold: () => {
      holds += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        holds -= 1;
        if (holds === 0 && waiting) {
          waiting = false;
          remount();
        }
      };
    },
    request: () => {
      if (holds > 0) waiting = true;
      else remount();
    },
  };
}
