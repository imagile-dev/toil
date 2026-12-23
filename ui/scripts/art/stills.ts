/** What build.mjs runs in Chrome: every icon at rest, in one strip, drawn by the code that later moves it. A group photograph; attendance was mandatory. */
import { readModels } from '../../src/live-icons/model.ts';
import { ICONS_3D } from '../../src/live-icons/moves.ts';
import { openStudio, ROOM } from '../../src/live-icons/studio.ts';

export function strip(file: ArrayBuffer, size: number): string | null {
  const studio = openStudio(readModels(file));
  if (!studio) return null;
  const all = document.createElement('canvas');
  all.width = size * ICONS_3D.length;
  all.height = size;
  const one = document.createElement('canvas');
  one.width = one.height = Math.round(size * ROOM);
  const edge = (one.width - size) / 2;
  ICONS_3D.forEach((name, i) => {
    studio.draw(name, 0, one);
    all.getContext('2d')?.drawImage(one, edge, edge, size, size, i * size, 0, size, size);
  });
  return all.toDataURL('image/png');
}
