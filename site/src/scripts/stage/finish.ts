/**
 * What the crate does when all four things on the shift card have been tried (#697): he crouches, jumps, throws the parcel
 * open in the air, and lands on the picture the card shows anyway. Once, in about a second and a half, and then he
 * is a picture again. The card has no other reward, no total and no league table, which management has been told is a phase.
 */
import models from './models.json' with { type: 'json' };
import { bump, glide, mix, over, ring, type Pose } from './motion.js';

export const CHEER_MS = 1500;
const OPEN = models.poses.runner.open;

/** The move, 0 to 1. It starts from him standing with the parcel shut and ends on the still, `runner-open`. */
export function cheer(t: number): Pose {
  const up = bump(t, .16, .5);
  const again = bump(t, .56, .78);
  const air = over(t, .16, .24) * (1 - over(t, .42, .5));
  return {
    hero: {
      y: .62 * up + .2 * again,
      // Once round, in the air, and a little past it.
      ry: Math.PI * 2 * over(t, .14, .5) + .12 * ring(t, .5, .8, 1),
      rz: .05 * ring(t, .5, .95, 2),
      high: 1 - .16 * bump(t, .02, .2) + .07 * up - .12 * bump(t, .46, .6) - .06 * bump(t, .75, .86),
    },
    legL: { rx: -.5 * air },
    legR: { rx: .5 * air },
    hat: { y: .16 * bump(t, .3, .56) + .06 * bump(t, .66, .84) },
    lid: { rz: OPEN.lid.rz * glide(t, .3, .46) - .22 * ring(t, .46, .85, 2) },
    goods: { y: mix(0, OPEN.goods.y, glide(t, .32, .5)) + .3 * bump(t, .34, .62) },
    tag: { rz: OPEN.tag.rz * over(t, .3, .5) + .5 * ring(t, .5, 1, 3) },
  };
}
