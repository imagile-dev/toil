/**
 * "Apply board moves when I drop a card", on by default and kept in this
 * browser (src/board-moves.ts). On, a drop on another column changes the
 * item's status through toil, behind the connection's own writes setting. Off,
 * a drop only proposes the move, with the command to run yourself.
 *
 * And "Offer the floor view of the board" (#697), a beta, off by default and
 * kept in this browser too (src/pixel/pixel-view.ts): on, the board has a
 * switch between its columns and the floor view.
 */

import { Checkbox } from 'react-aria-components';
import { useBoardMoves } from '../../board-moves.ts';
import { usePixelView } from '../../pixel/pixel-view.ts';
import { Card } from '../../components/layout.tsx';
import { Help } from '../../components/help.tsx';
import { CheckIcon } from '../../components/icons.tsx';

export function BoardMovesSetting() {
  const [on, setOn] = useBoardMoves();
  const [pixel, setPixel] = usePixelView();
  return (
    <Card as="section" className="panel board-moves-setting" aria-labelledby="board-moves">
      <h2 id="board-moves">Board</h2>
      <div className="theme-setting__row">
        <Checkbox className="check" isSelected={on} onChange={setOn} data-board-moves-setting="">
          <span className="box" aria-hidden="true">
            {on ? <CheckIcon size={14} /> : null}
          </span>
          Apply board moves when I drop a card
        </Checkbox>
        <Help topic="board-moves" />
      </div>
      <div className="theme-setting__row">
        <Checkbox className="check" isSelected={pixel} onChange={setPixel} data-pixel-view-setting="">
          <span className="box" aria-hidden="true">
            {pixel ? <CheckIcon size={14} /> : null}
          </span>
          Offer the floor view of the board <span className="beta">Beta</span>
        </Checkbox>
        <Help topic="pixel-view" />
      </div>
    </Card>
  );
}
