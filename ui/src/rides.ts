/**
 * What carries each Toil project's work (#697): the theme's own vehicle, or one the person picked for that project, in the
 * colours they picked. It is a picture and nothing more, so it is this person's to choose and is kept in this browser, like the
 * order of the cards; the Toil project's file never hears of it. Every theme draws every ride in its own materials, so a pick survives a change of theme.
 * The company car scheme, without the scheme, the company or the car.
 */
import { useSyncExternalStore } from 'react';

/** Every ride, in the order the chooser shows them and the small pictures sit in a theme's `rides` strip. `own` is the theme's. */
export const RIDES = ['own', 'train', 'ship', 'airship', 'submarine', 'dragon'] as const;
export type Ride = (typeof RIDES)[number];
/** Its name on screen; the theme's own is named by what it is there. */
export const RIDE_NAMES: Record<Exclude<Ride, 'own'>, string> = { train: 'Train', ship: 'Ship', airship: 'Airship', submarine: 'Submarine', dragon: 'Dragon' };
const OWN_NAMES: Record<string, string> = { crate: 'Truck', harvest: 'Market cart', starship: 'Shuttle', realm: 'Ox wagon', sprawl: 'Hauler' };
export const rideName = (ride: Ride, theme: string): string => (ride === 'own' ? (OWN_NAMES[theme] ?? 'Truck') : RIDE_NAMES[ride]);

/** The key of a ride's empty scene in a theme's `assets`. */
export const rideScene = (ride: Ride): string => (ride === 'own' ? 'dockTruck' : `ride${RIDE_NAMES[ride]}`);

/** The colours a ride can be painted, the same in every theme and scheme, each a name a person would use. */
export const COLOURS = { blue: '#2f7fe0', teal: '#1fa89a', green: '#4aa552', yellow: '#f5bd35', orange: '#f07c33', red: '#d9463d', pink: '#e76aa5', violet: '#8c68dc', white: '#f4f5f7', charcoal: '#5b6678' } as const;
export type Colour = keyof typeof COLOURS;
/** The two parts of every ride that take a colour. */
export type Part = 'paint' | 'trim';
export const PARTS: readonly Part[] = ['paint', 'trim'];
/** One Toil project's picture: what carries it, and a colour for either part; without one the part is as the theme made it. */
export interface Look { ride: Ride; paint?: Colour; trim?: Colour }
export const PLAIN: Look = Object.freeze({ ride: 'own' });
/** The key of the layer a colour is laid on, in a theme's `assets`. */
export const rideLayer = (ride: Ride, part: Part): string => `ride${ride === 'own' ? 'Own' : RIDE_NAMES[ride]}${part === 'paint' ? 'Paint' : 'Trim'}`;

const KEY = 'toil-ui:rides';
type Looks = Record<string, Look>;
const listeners = new Set<() => void>();
/** What this page picked and the browser would not keep; empty where it keeps them. */
let held: Looks = {};
/** The sample's own picks, so its projects are told apart at a glance; whatever a person picks comes first. */
let given: Looks = {};
let cached: { raw: string | null; looks: Looks } | null = null;

const stored = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const has = <T extends object>(set: T, v: unknown): v is keyof T => typeof v === 'string' && Object.hasOwn(set, v);
/** Only what is known: a look from a later version, or an edited one, loses the part that isn't. */
function lookFrom(v: unknown): Look | null {
  if (!v || typeof v !== 'object') return null;
  const { ride, paint, trim } = v as Record<string, unknown>;
  if (typeof ride !== 'string' || !(RIDES as readonly string[]).includes(ride)) return null;
  return { ride: ride as Ride, ...(has(COLOURS, paint) ? { paint } : {}), ...(has(COLOURS, trim) ? { trim } : {}) };
}

/** Read again only when what is stored changed, so a view gets the same object until then. */
function read(): Looks {
  const raw = stored();
  if (cached?.raw === raw) return cached.looks;
  let value: unknown = null;
  try {
    value = JSON.parse(raw ?? '{}');
  } catch {
    // Unreadable: nothing was picked.
  }
  const looks = value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).flatMap(([k, v]) => { const l = lookFrom(v); return l ? [[k, l]] : []; })) : {};
  cached = { raw, looks };
  return looks;
}

export function lookOf(project: string): Look {
  for (const from of [held, read(), given]) if (Object.hasOwn(from, project)) return from[project]!;
  return PLAIN;
}

/** Changes part of a project's picture; `undefined` for a colour puts the theme's own back. */
export function setLook(project: string, change: { [K in keyof Look]?: Look[K] | undefined }): void {
  const look = lookFrom({ ...lookOf(project), ...change }) ?? PLAIN;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...held, [project]: look }));
    held = {};
  } catch {
    // Full or blocked: it lasts for this page.
    held = { ...held, [project]: look };
  }
  for (const l of listeners) l();
}

export function giveLooks(looks: Looks): void {
  given = looks;
}

const subscribe = (l: () => void) => {
  const other = (change: StorageEvent) => { if (change.key === KEY) l(); };
  listeners.add(l);
  window.addEventListener('storage', other);
  return () => { listeners.delete(l); window.removeEventListener('storage', other); };
};
export const useLook = (project: string): Look => useSyncExternalStore(subscribe, () => lookOf(project), () => PLAIN);
