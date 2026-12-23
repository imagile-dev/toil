/**
 * The crew where the words are about them (#697): someone at the door of the Toil projects page, and each AI agent's own
 * worker, in its own hat, beside its name and its runs. A worker's pose is its run's state, which the words beside it say
 * too, so all of it is hidden from a screen reader and none of it is there in a theme that ships no crew.
 * Name badges were ordered. They arrived with everyone's name spelled "Visitor".
 */
import { assetUrl } from '../moments/assets.ts';
import { useTheme } from '../theme-context.ts';
import type { AssignAdapter, AssignState } from '../assign/model.ts';
import './crew.css';

/** The picture of a worker (scripts/art/render.py, FRAMES) for each state a run can be in. */
const POSE: Partial<Record<AssignState, number>> = { working: 11, 'needs-you': 17, failed: 19, done: 21 };
const ACROSS = 6;
const DOWN = 4;

export function CrewMember({ adapter, state = null, size }: { adapter: AssignAdapter | null; state?: AssignState | null; size: number }) {
  const theme = useTheme();
  const who = adapter ?? 'none';
  const sheet = assetUrl(theme, `floorWorker${who.charAt(0).toUpperCase()}${who.slice(1)}`);
  if (!sheet) return null;
  const n = (state && POSE[state]) ?? 0;
  return (
    <span
      className="crew-member"
      aria-hidden="true"
      data-crew={who}
      style={{ width: size, height: size, backgroundImage: `url("${sheet}")`, backgroundSize: `${ACROSS * size}px ${DOWN * size}px`, backgroundPosition: `${-(n % ACROSS) * size}px ${-Math.floor(n / ACROSS) * size}px` }}
    />
  );
}

/** Whoever is on the door: beside a page's heading. */
export function CrewGreeter() {
  const src = assetUrl(useTheme(), 'crewWave');
  return src ? <img className="crew-greeter" src={src} alt="" width={90} height={96} /> : null;
}
