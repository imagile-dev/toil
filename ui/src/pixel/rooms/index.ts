/** Each theme's 3D room, by the theme's name (#697). A theme with none of its own is shown to the depot. */

import { crate } from './crate.ts';
import { harvest } from './harvest.ts';
import { realm } from './realm.ts';
import { sprawl } from './sprawl.ts';
import { starship } from './starship.ts';
import type { Room } from './types.ts';

export const ROOMS: Readonly<Record<string, Room>> = { crate, harvest, realm, sprawl, starship };
export const roomOf = (theme: string): Room => ROOMS[theme] ?? crate;
