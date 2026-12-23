/**
 * The floor's pictures, for a theme that lists them among its assets (#697): fetched when the floor is first
 * opened, once a theme. Until they are here the room is drawn without them, for the blink that takes. A picture that will not
 * load leaves the room as it is; every item and worker is still a link with its name. Deliveries are at the rear.
 */
import { useEffect, useMemo, useState } from 'react';
import { assetUrl } from '../../moments/assets.ts';
import type { ThemeManifest } from '../../theme-pack.ts';
import type { FloorArt } from '../floor-art.ts';
import type { Pictures } from '../picture.ts';
import { roomOf } from '../rooms/index.ts';
import type { PictureArt } from './types.ts';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const KEYS = {
  workers: { of: ['claude', 'codex', 'copilot', 'none'], key: (n: string) => `floorWorker${cap(n)}` },
  stations: { of: ['queue', 'reading', 'building', 'checking', 'you', 'finished'], key: (n: string) => `floor${cap(n)}` },
  items: { of: ['shut', 'open', 'done'], key: (n: string) => `floorItem${cap(n)}` },
} as const;

/** Whether a theme draws its floor with pictures: it lists every one of them. */
export const hasPictures = (theme: Pick<ThemeManifest, 'name' | 'assets'>): boolean => Object.values(KEYS).every(({ of, key }) => of.every((n) => assetUrl(theme, key(n))));

const loaded = new Map<string, Promise<Pictures | null>>();
function load(theme: ThemeManifest): Promise<Pictures | null> {
  const had = loaded.get(theme.name);
  if (had) return had;
  const one = async (key: string) => {
    const img = new Image();
    img.src = assetUrl(theme, key)!;
    await img.decode();
    return img;
  };
  const set = async ({ of, key }: (typeof KEYS)[keyof typeof KEYS]) => Object.fromEntries(await Promise.all(of.map(async (n) => [n, await one(key(n))] as const)));
  const p = Promise.all([set(KEYS.workers), set(KEYS.stations), set(KEYS.items)]).then(
    ([workers, stations, items]) => ({ workers, stations, items }) as unknown as Pictures,
    () => (loaded.delete(theme.name), null),
  );
  loaded.set(theme.name, p);
  return p;
}

/** The theme's picture art, its pictures null until they are fetched; null where the floor is drawn in pixels: chosen, or all the theme has. */
export function usePictureArt(theme: ThemeManifest, style: FloorArt): PictureArt | null {
  const has = style === '3d' && hasPictures(theme);
  const [got, setGot] = useState<{ name: string; pictures: Pictures } | null>(null);
  useEffect(() => {
    if (!has) return;
    let on = true;
    void load(theme).then((pictures) => on && pictures && setGot({ name: theme.name, pictures }));
    return () => {
      on = false;
    };
  }, [has, theme]);
  const pictures = got?.name === theme.name ? got.pictures : null;
  return useMemo(() => (has ? { pictures, room: roomOf(theme.name) } : null), [has, pictures, theme.name]);
}
