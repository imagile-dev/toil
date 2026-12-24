/** What build.mjs runs in Chrome: every icon at rest, in one strip, drawn by the code that later moves it. A group photograph; attendance was mandatory. */
import { readModels } from '../../src/live-icons/model.ts';
import { ICONS_3D } from '../../src/live-icons/moves.ts';
import { RIDES } from '../../src/rides.ts';
import { openStudio, ROOM } from '../../src/live-icons/studio.ts';

/** `only` draws just the parts of each ride a person can paint, in white and with what stands before them cut out, to lay a colour under. */
export function strip(file: ArrayBuffer, size: number, set: 'icons' | 'rides' = 'icons', only?: 'paint' | 'trim'): string | null {
  const names: readonly string[] = set === 'rides' ? RIDES : ICONS_3D;
  const studio = openStudio(readModels(file));
  if (!studio) return null;
  const all = document.createElement('canvas');
  all.width = size * names.length;
  all.height = size;
  const one = document.createElement('canvas');
  one.width = one.height = Math.round(size * ROOM);
  const edge = (one.width - size) / 2;
  names.forEach((name, i) => {
    studio.draw(name, 0, one, only && { only });
    all.getContext('2d')?.drawImage(one, edge, edge, size, size, i * size, 0, size, size);
  });
  return all.toDataURL('image/png');
}
