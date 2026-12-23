/**
 * "Links to learning content" (#418), on by default and kept in this browser
 * (src/learning.ts). Off, the (i) popovers keep only toil's own words, Help
 * is the plain docs link again, and the agent's empty state has no Learn.
 * The checkbox for declining enrichment, checked by default, as enrichment prefers.
 */

import { useLearningLinks } from '../../learning.ts';
import { Card } from '../../components/layout.tsx';
import { InfoTip } from '../../components/help.tsx';
import { PictureToggle, ThemeArt } from '../../components/picture-choice.tsx';
import './look.css';

const LEARNING_TIP = "With this on, Help, the agent's chat and the (i) beside AI terms link to Context Overflow's glossary and modules.";

export function LearningSetting() {
  const [on, setOn] = useLearningLinks();
  return (
    <Card as="section" className="panel learning-setting" aria-labelledby="learning">
      {/* What it does is its (i) (#657); "Saved in this browser" is said once, under the page's cards. */}
      <div className="edit-head">
        <h2 id="learning">Learning</h2>
        <InfoTip label="learning content" tip={LEARNING_TIP}>
          <p>{LEARNING_TIP}</p>
        </InfoTip>
      </div>
      <div className="pic-cards look-two">
        <PictureToggle label="Links to learning content" on={on} onChange={setOn} attrs={{ 'data-learning-setting': '' }} picture={<ThemeArt art="floorReading" />} />
      </div>
    </Card>
  );
}
