/**
 * How anything small in 3D moves, by its name: an icon (moves.ts) or a Toil project's ride (ride-moves.ts). Apart from both, so
 * the website, which borrows the icons' moves, doesn't bring the rides along. It answers one question and has no opinions.
 */
import type { Ride } from '../rides.ts';
import { MOVES, type Move } from './moves.ts';
import { RIDE_MOVES } from './ride-moves.ts';

export const moveOf = (name: string): Move => (MOVES as Record<string, Move>)[name] ?? RIDE_MOVES[name as Ride];
