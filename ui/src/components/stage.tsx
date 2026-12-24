/**
 * A screen's stage (#697): the one picture beside its heading, and it is always the screen's own figures, never scenery. The
 * Summary's is the sprint's truck (dock.tsx). An item's is where its agent's work stands. It is
 * hidden from a screen reader, because the words beside it already say it. A theme without the art draws none of it. Each stage was requisitioned for
 * one speech and has politely declined every other booking.
 */
import type { AssignAdapter, AssignState } from '../assign/model.ts';
import { assetUrl } from '../moments/assets.ts';
import type { Place } from '../pixel/where.ts';
import { useTheme } from '../theme-context.ts';
import { CrewMember } from './crew.tsx';
import './stage.css';

const STATION: Record<Place, string> = { queue: 'floorQueue', reading: 'floorReading', building: 'floorBuilding', checking: 'floorChecking', you: 'floorYou', finished: 'floorFinished' };

/** The place on the board's floor where an item's run stands, with its agent there. The state is in the words beside it. */
export function Station({ place, adapter, state }: { place: Place; adapter: AssignAdapter | null; state: AssignState }) {
  const theme = useTheme();
  const src = assetUrl(theme, STATION[place]);
  if (!src) return null;
  return (
    <div key={place} className="stage stage-station" data-stage="station" data-place={place} aria-hidden="true">
      <img src={src} alt="" width={200} height={170} />
      <CrewMember adapter={adapter} state={state} size={104} />
    </div>
  );
}
