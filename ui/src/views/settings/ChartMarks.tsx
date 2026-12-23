/**
 * "Simple chart marks" (#567), under Settings, Appearance: one card, kept
 * in this browser only. On, every chart draws its series with plain borders
 * (solid, dashed, dotted, double ...) instead of the decorative themes'
 * picture frames. Crate has no frames, so it changes nothing there,
 * and the card isn't shown rather than offering a choice that does nothing (#657).
 * A tick-box to simplify the diagrams, itself kept simple at the committee's request.
 */

import { Card } from '../../components/layout.tsx';
import { Help } from '../../components/help.tsx';
import { useSimpleMarksSetting } from '../../simple-marks.ts';
import { useTheme } from '../../theme-context.ts';
import { PictureToggle } from '../../components/picture-choice.tsx';
import './look.css';

export function ChartMarksSetting() {
  const theme = useTheme();
  const [simple, setSimple] = useSimpleMarksSetting();
  const framed = Object.values(theme.series).some((marks) => marks.some((m) => m.frame));
  if (!framed) return null;
  return (
    <Card as="section" className="panel chart-marks-setting" aria-labelledby="chart-marks">
      <div className="edit-head">
        <h2 id="chart-marks">Charts</h2>
        <Help topic="simple-marks" />
      </div>
      <div className="pic-cards look-two">
        <PictureToggle label="Simple chart marks" on={simple} onChange={setSimple} picture={<PlainBars />} />
      </div>
    </Card>
  );
}

/** Three bars told apart by a plain border each, which is all a simple mark is. */
function PlainBars() {
  return (
    <svg className="look-bars" viewBox="0 0 96 64">
      <path className="look-axis" d="M6 60H90" />
      <rect x="14" y="26" width="18" height="33" />
      <rect x="39" y="8" width="18" height="51" strokeDasharray="6 4" />
      <rect x="64" y="36" width="18" height="23" strokeDasharray="0.1 5" strokeLinecap="round" />
    </svg>
  );
}
