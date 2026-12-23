import type { AssignMode } from './model.ts';

/**
 * Each step as a picture from the theme's own set (#697): where on the floor its work is done, and what an agent holds
 * while it plans or looks into something. The start dialog, the strip on an item and the step switches draw the same
 * ones. Five stock photographs of people working, minus the people and the stock.
 */
export const STEP_ART: Record<AssignMode, string> = {
  refine: 'floorReading',
  plan: 'crewList',
  implement: 'floorBuilding',
  verify: 'floorChecking',
  investigate: 'floorItemOpen',
};
