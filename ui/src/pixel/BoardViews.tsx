/**
 * The switch between the board's columns and its floor view, and between the floor's two styles (#697). It is a file of its own so the board can offer the
 * floor view without loading it. Selecting one does not constitute an endorsement of either.
 */

import { Button } from 'react-aria-components';
import { withQuery } from '../address.ts';
import { useAddress } from '../insights-data.ts';
import { NavButton } from '../components/nav-button.tsx';
import { setFloorArt, type FloorArt } from './floor-art.ts';
import { PIXEL } from './pixel-view.ts';

/** The two ways to see the board, as one segmented control: each is its own address, so a view can be linked to. */
export function BoardViews({ pixel }: { pixel: boolean }) {
  const page = typeof window === 'undefined' ? '' : window.location.hash;
  return (
    <div className="segmented" role="group" aria-label="Board view" data-board-views="">
      <NavButton href={withQuery(page, (q) => q.delete('view'))} kind="quiet" size="sm" className="segmented__item" aria-current={pixel ? undefined : 'page'}>
        Columns
      </NavButton>
      <NavButton href={withQuery(page, (q) => q.set('view', PIXEL))} kind="quiet" size="sm" className="segmented__item" aria-current={pixel ? 'page' : undefined}>
        Floor <span className="beta">Beta</span>
      </NavButton>
    </div>
  );
}

const ARTS: readonly (readonly [FloorArt, string])[] = [['3d', '3D'], ['pixels', 'Pixel']];
/** How the floor is drawn, there only while it is: a press is remembered, and takes the address's own `art` with it. */
export function FloorArtSwitch({ art }: { art: FloorArt }) {
  const { go } = useAddress();
  return (
    <div className="segmented" role="group" aria-label="Floor drawn in" data-floor-art={art}>
      {ARTS.map(([id, name]) => (
        <Button
          key={id}
          className="btn btn--quiet btn--sm segmented__item"
          aria-pressed={art === id}
          onPress={() => {
            setFloorArt(id);
            go((q) => q.delete('art'));
          }}
        >
          {name}
        </Button>
      ))}
    </div>
  );
}
