/**
 * The ticket rules a new Toil project starts with (principle 13): the recommended three, User story, Acceptance
 * criteria as a checklist and Bug repro, each a picture that starts on, for the person to keep or turn off before
 * anything is made. toil applies none on its own (src/core/standards/builtin.ts); this is the person's choice, made on
 * the same press that creates the Toil project. A team that writes Given/When/Then swaps the checklist for it later,
 * under Ticket rules. `RuleArt` is a rule as the ticket it asks for, drawn here once and shown wherever a rule set is
 * chosen or named; the name beside it says the same, so the drawing is hidden from a screen reader.
 * Three cards, already on, which is the most paperwork any new team should be handed on its first day.
 */

import type { ReactNode } from 'react';
import { Help } from '../components/help.tsx';
import { PictureToggle } from '../components/picture-choice.tsx';
import { RECOMMENDED_STANDARDS, standardTitle } from '../rules.ts';
import './settings/project-tiles.css';

/** A line of writing nobody has to read: `w` long, starting at `x`, `y`. */
const line = (x: number, y: number, w: number) => <rect key={`${x} ${y}`} className="rule-art__line" x={x} y={y} width={w} height={4} rx={2} />;

/** The words at the left of each line of a user story, and of a scenario. */
const STORY: Array<[string, number]> = [['As a', 24], ['I want', 31], ['so that', 33]];
const STEPS = ['Given', 'When', 'Then'];

const INSIDE: Record<string, ReactNode> = {
  'user-story': STORY.map(([word, w], i) => (
    <g key={word}>
      <rect className="rule-art__tag" x={22} y={27 + i * 18} width={w} height={13} rx={4} />
      {/* Held to its tag, whatever width the theme's face is. */}
      <text x={22 + w / 2} y={36.5 + i * 18} textLength={w - 7} lengthAdjust="spacingAndGlyphs">{word}</text>
      {line(27 + w, 31.5 + i * 18, 67 - w - (i === 2 ? 12 : 0))}
    </g>
  )),
  gherkin: STEPS.map((word, i) => (
    <g key={word}>
      <rect className="rule-art__step" x={21} y={25 + i * 19} width={78} height={15} rx={4} />
      <text x={37} y={35.5 + i * 19}>{word}</text>
      {line(56, 30.5 + i * 19, 36 - i * 7)}
    </g>
  )),
  'acceptance-checklist': [0, 1, 2].map((i) => (
    <g key={i}>
      <rect className="rule-art__tag" x={22} y={27 + i * 18} width={13} height={13} rx={3} />
      <path className="rule-art__tick" d={`M25 ${33.5 + i * 18}l2.8 2.8 4.6-5.2`} />
      {line(41, 31.5 + i * 18, 54 - i * 9)}
    </g>
  )),
  'bug-repro': (
    <>
      {/* Low on the right, clear of the card's own mark in the top corner. */}
      <g className="rule-art__bug" transform="translate(0 49)">
        <path d="M84 12l3 3M96 12l-3 3M80 21h4M96 21h4M81 27l4-2M99 27l-4-2" />
        <ellipse cx={90} cy={21} rx={6} ry={7.5} />
      </g>
      {[1, 2, 3].map((n, i) => (
        <g key={n}>
          <circle className="rule-art__tag" cx={28.5} cy={37 + i * 17} r={6.5} />
          <text x={28.5} y={40 + i * 17}>{n}</text>
          {line(41, 35 + i * 17, 50 - i * 8)}
        </g>
      ))}
    </>
  ),
  none: null,
};

/** A set the team wrote: plain writing and the pen it was written with. */
const OWN = (
  <>
    {line(22, 30, 70)}
    {line(22, 40, 62)}
    {line(22, 50, 44)}
    <path className="rule-art__pen" d="M66 76l3-10 22-22 7 7-22 22z" />
  </>
);

/** The ticket a rule set asks for, drawn small; `none` is a ticket nothing is asked of. */
export function RuleArt({ name }: { name: string }) {
  const blank = name === 'none';
  return (
    <svg className={`rule-art${blank ? ' rule-art--none' : ''}`} viewBox="8 0 104 90" aria-hidden="true" focusable="false">
      <rect className="rule-art__card" x={12} y={4} width={96} height={82} rx={7} />
      {!blank && <rect className="rule-art__title" x={22} y={13} width={42} height={5} rx={2.5} />}
      {name in INSIDE ? INSIDE[name] : OWN}
    </svg>
  );
}

/** Rule sets as small cards, the frame every choice has: what is asked for, to read and not to press, so nothing lifts or points. */
export function RuleStrip({ names, attrs }: { names: readonly string[]; attrs?: Record<string, string> }) {
  return (
    <ul className="pic-cards pic-cards--small rule-strip" {...attrs}>
      {names.map((n) => (
        <li key={n} className="pic-card">
          <span className="pic-card__art" aria-hidden="true">
            <RuleArt name={n} />
          </span>
          <span className="pic-card__foot">
            <span className="pic-card__name">{standardTitle(n)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A card a recommended set; `attr` marks the fieldset for a test or a screenshot. */
export function RulesPick({ value, onChange, attr }: { value: readonly string[]; onChange: (use: string[]) => void; attr: string }) {
  return (
    <fieldset className="setup__tools rules-pick" {...{ [attr]: '' }}>
      <legend>
        Ticket rules its items are held to <Help topic="ticket-rules" note="The recommended ones. Change them any time under Settings, Ticket rules." />
      </legend>
      <div className="pic-cards">
        {RECOMMENDED_STANDARDS.map((n) => (
          <PictureToggle key={n} label={standardTitle(n)} picture={<RuleArt name={n} />} on={value.includes(n)} onChange={(on) => onChange(on ? RECOMMENDED_STANDARDS.filter((x) => x === n || value.includes(x)) : value.filter((x) => x !== n))} attrs={{ 'data-rules-pick': n }} />
        ))}
      </div>
    </fieldset>
  );
}
