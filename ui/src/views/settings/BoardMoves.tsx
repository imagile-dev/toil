/**
 * "Apply board moves when I drop a card", on by default and kept in this
 * browser (src/board-moves.ts). On, a drop on another column changes the
 * item's status through toil, behind the connection's own writes setting. Off,
 * a drop only proposes the move, with the command to run yourself.
 *
 * And "Floor view" (#697), a beta, off by default and
 * kept in this browser too (src/pixel/pixel-view.ts): on, the board has a
 * switch between its columns and the floor view. Both are cards that show what
 * they give, the (i) in the corner of each.
 * The committee for moving cards has been dissolved, and its cards moved.
 */

import { useBoardMoves } from '../../board-moves.ts';
import { usePixelView } from '../../pixel/pixel-view.ts';
import { Card } from '../../components/layout.tsx';
import { Help } from '../../components/help.tsx';
import { PictureToggle, ThemeArt } from '../../components/picture-choice.tsx';
import './look.css';

export function BoardMovesSetting() {
  const [on, setOn] = useBoardMoves();
  const [pixel, setPixel] = usePixelView();
  return (
    <Card as="section" className="panel board-moves-setting" aria-labelledby="board-moves">
      <div className="edit-head look-head">
        <h2 id="board-moves">Board</h2>
      </div>
      <div className="pic-cards look-two">
        <div className="look-tile">
          <PictureToggle label="Floor view" line="Beta" on={pixel} onChange={setPixel} attrs={{ 'data-pixel-view-setting': '' }} picture={<Floor />} />
          <Help topic="pixel-view" />
        </div>
        <div className="look-tile">
          <PictureToggle label="Apply board moves when I drop a card" on={on} onChange={setOn} attrs={{ 'data-board-moves-setting': '' }} picture={<Drop />} />
          <Help topic="board-moves" />
        </div>
      </div>
    </Card>
  );
}

/** One of the theme's workers at the place where work is made. */
function Floor() {
  return (
    <span className="look-floor">
      <ThemeArt art="floorBuilding" />
      <ThemeArt art="crewList" />
    </span>
  );
}

/** Two columns, and a card on its way from one to the other. */
function Drop() {
  return (
    <svg className="look-drop" viewBox="0 0 120 80">
      <rect className="look-column" x="4" y="4" width="52" height="72" rx="6" />
      <rect className="look-column" x="64" y="4" width="52" height="72" rx="6" />
      <path className="look-lines" d="M12 14H32M72 14H92" />
      <rect className="look-ghost" x="10" y="24" width="40" height="20" rx="4" />
      <rect className="look-sheet" x="10" y="50" width="40" height="20" rx="4" />
      <g className="look-mover">
        <rect className="look-sheet look-sheet--held" x="70" y="24" width="40" height="20" rx="4" />
        <path className="look-lines" d="M77 31H101M77 37H93" />
      </g>
      <path className="look-arrow" d="M42 34H60M55 29L60 34L55 39" />
    </svg>
  );
}
