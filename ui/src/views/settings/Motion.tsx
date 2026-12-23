/**
 * "Motion" (#271, #348, #419): one choice, Full, Subtle or Off (and "Full, no
 * effects" for a theme with particles), each a card that shows how much moves (#697), where there used to be three overlapping controls. It is Toil UI's own setting, kept in this
 * browser like the theme, never in toil's config, and it is written onto the
 * stored settings those controls kept, under the same keys, so what was chosen
 * before still reads (src/motion.ts):
 *
 *  - Full: animations on, the theme's moments at full size, its particles on.
 *  - Full, no effects: the same with the theme's particles off; where a theme
 *    that starts with them off (Crate) sits until they're turned on.
 *  - Subtle: animations on, the moments shorter and smaller, the theme's
 *    particles off.
 *  - Off: nothing moves: no animations, no moments, no particles. This is the
 *    stored "reduce motion" choice. The operating system's own reduced-motion
 *    setting still wins when it asks for less, and the note says so rather
 *    than offering a choice that would do nothing.
 *
 * Under it, whether the loading screens carry a toil tip, and a look at the
 * theme's moments, which this setting plays or stops. A form to reduce the
 * forms' animations, filed in triplicate, approved at once.
 */

import { Checkbox } from 'react-aria-components';
import { motionLevel, motionLevels, setMotionLevel, useMotionAllowed, useMotionChoice, useParticlesChoice, useThemeMotionChoice, type MotionLevel } from '../../motion.ts';
import { useTipsOn } from '../../tips.ts';
import { PictureChoice } from '../../components/picture-choice.tsx';
import { Card } from '../../components/layout.tsx';
import { Help } from '../../components/help.tsx';
import { useTheme } from '../../theme-context.ts';
import { CheckIcon } from '../../components/icons.tsx';
import { MomentsPreview } from '../../moments/Preview.tsx';
import './look.css';

export function MotionSetting() {
  const theme = useTheme();
  const [choice] = useMotionChoice();
  const [themeMotion] = useThemeMotionChoice();
  const allowed = useMotionAllowed();
  // Motion is stopped though the person didn't stop it: the system did.
  const systemReduces = choice === 'full' && !allowed;
  const [tips, setTips] = useTipsOn();
  const hasParticles = !!theme.ambient?.particles;
  const [particles] = useParticlesChoice(theme.name, theme.ambient?.default !== 'off');
  const level = motionLevel(choice === 'reduced', themeMotion, hasParticles ? particles : null);
  const pick = (next: MotionLevel) => setMotionLevel(next, { name: theme.name, hasParticles });
  const levelText =
    level === 'off'
      ? 'Nothing moves: no animations, no effects behind the page.'
      : level === 'subtle'
        ? 'Shorter, smaller animations, and no moving effects behind the page.'
        : level === 'full-no-effects'
          ? "The theme's animations play as designed, with no moving effects behind the page."
          : hasParticles
            ? "The theme's animations and effects play as designed."
            : "The theme's animations play as designed."
  return (
    <Card as="section" className="panel motion-setting" aria-labelledby="motion">
      {/* What the chosen level does is the (i)'s, like every other card's sentence (#657). */}
      <div className="edit-head">
        <h2 id="motion">Motion</h2>
        <Help topic="motion" note={levelText} />
      </div>
      <PictureChoice label="Motion" hideLabel small className="look-motion" value={level} onChange={(v) => pick(v as MotionLevel)} options={motionLevels(hasParticles).map((l) => ({ ...l, picture: <Moving level={l.id} /> }))} />
      {/* The system stopping motion is a state, not an explanation, so it stays on the card (principle 4). */}
      {systemReduces && level !== 'off' && (
        <p className="note" id="motion-note">
          Your system asks for reduced motion, so nothing moves whichever way this is set.
        </p>
      )}
      <div className="look-quiet">
        <Checkbox className="check" isSelected={tips} onChange={setTips}>
          <span className="box" aria-hidden="true">
            {tips ? <CheckIcon size={14} /> : null}
          </span>
          Toil tips on loading screens
        </Checkbox>
        <MomentsPreview />
      </div>
    </Card>
  );
}

/** How far the card has come at each level: the outlines it left behind say it without anything moving, and it takes the same trip when its card is reached. */
const TRAIL: Record<MotionLevel, number[]> = { full: [12, 31], 'full-no-effects': [12, 31], subtle: [36], off: [] };

function Moving({ level }: { level: MotionLevel }) {
  return (
    <svg className="look-moving" viewBox="0 0 96 56" data-level={level}>
      {TRAIL[level].map((x) => (
        <rect key={x} className="look-ghost" x={x} y="10" width="32" height="36" rx="4" />
      ))}
      {level === 'full' && (
        <g className="look-dust">
          {[[12, 6, 2], [30, 51, 2.5], [48, 4, 1.5], [88, 12, 2.5], [90, 46, 2], [70, 52, 1.5]].map(([cx, cy, r]) => (
            <circle key={cx} cx={cx} cy={cy} r={r} />
          ))}
        </g>
      )}
      <g className="look-mover">
        <rect className="look-sheet" x={level === 'off' ? 32 : 50} y="10" width="32" height="36" rx="4" />
        <path className="look-lines" d={level === 'off' ? 'M38 20H58M38 27H52' : 'M56 20H76M56 27H70'} />
        <rect className="look-mark" x={level === 'off' ? 38 : 56} y="35" width="12" height="5" rx="2.5" />
      </g>
    </svg>
  );
}
