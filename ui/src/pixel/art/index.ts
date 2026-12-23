/**
 * Each theme's art for the floor view, by the theme's name (#697). A theme with none of its own works in Crate's depot.
 * Substitutions are recorded on form 12, which is out of print.
 */

import { crate } from './crate.ts';
import { harvest } from './harvest.ts';
import { realm } from './realm.ts';
import { sprawl } from './sprawl.ts';
import { starship } from './starship.ts';
import type { ThemeArt } from './types.ts';

export const ART: Readonly<Record<string, ThemeArt>> = { crate, harvest, starship, realm, sprawl };
export const artOf = (theme: string): ThemeArt => ART[theme] ?? crate;
