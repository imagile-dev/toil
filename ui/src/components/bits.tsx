/**
 * Small pieces the views share: a person's avatar, a status chip in the
 * status category's colour, and an item's insight chips. Colour never carries
 * meaning alone: every chip says its word, and the avatar sits beside the
 * person's name or carries it as its label. Name tags, colour-coded, with no
 * lanyard.
 */

import { Button, Tooltip, TooltipTrigger } from 'react-aria-components';
import { groupInsights, INSIGHT_LABEL, type Insight, type InsightCode, type InsightGroup } from '../model/insights.ts';
import { STATUS_CATEGORY_LABEL } from '../format.ts';
import { usePlain } from '../plain-words.ts';
import { useSkins } from '../skins.tsx';
import type { ChangeRef, StatusCategory } from '../toil.ts';
import type { AvatarProps } from './avatar.tsx';

export { hueOf, initials } from './avatar.tsx';

/** A person's avatar, through the active theme's `Avatar` skin. */
export function Avatar(props: AvatarProps) {
  const { Avatar: Skin } = useSkins();
  return <Skin {...props} />;
}

export function StatusChip({ category, status, inColumn = false }: { category: StatusCategory; status: string | null; inColumn?: boolean }) {
  const label = STATUS_CATEGORY_LABEL[category];
  // On the board the column already says the category, so a status that only repeats it ("To Do" under To do) says nothing:
  // the chip shows only when the tracker's word adds something ("In Review" under In progress).
  if (inColumn && (!status || status.toLowerCase() === label.toLowerCase())) return null;
  return (
    <span className={`chip chip--${category.toLowerCase()}`}>
      {status ?? label}
      {!inColumn && status && status.toLowerCase() !== label.toLowerCase() && <span className="chip-cat"> · {label}</span>}
    </span>
  );
}

/**
 * One stroked glyph per insight, drawn on a 16-unit grid in the chip's own
 * colour, for the board's compact chips. Each path is decoration: the chip's
 * word travels beside it as text, so nothing rests on the drawing alone.
 */
const INSIGHT_ICON: Record<InsightCode, string> = {
  blocked: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2ZM3.8 12.2l8.4-8.4',
  'failing-build': 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2ZM5.5 5.5l5 5m0-5-5 5',
  aging: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2ZM8 4.5V8l2.5 1.5',
  'deployed-not-closed': 'M8 13V3m-4 4 4-4 4 4M3 14h10',
  carried: 'M3 9a5 5 0 0 1 9-3m0-3v3H9M13 7v6H3',
  'pr-no-build': 'M5 3v10M5 3a1.5 1.5 0 1 0 0 .01M11 13V7a2 2 0 0 0-2-2H7m0 0 1.5-1.5M7 5l1.5 1.5',
  stale: 'M4 2h8M4 14h8M5 2c0 4 6 4 6 6s-6 2-6 6M11 2c0 4-6 4-6 6s6 2 6 6',
  blocking: 'M5.5 2h5L14 5.5v5L10.5 14h-5L2 10.5v-5ZM5 8h6',
  'built-not-deployed': 'M2.5 5 8 2l5.5 3v6L8 14l-5.5-3ZM2.5 5 8 8l5.5-3M8 8v6',
  unestimated: 'M6 6a2 2 0 1 1 3 1.7c-.6.4-1 .8-1 1.5V10M8 12.5v.5',
  added: 'M8 3v10M3 8h10',
};

/**
 * An item's insights, most pressing first, up to `max` chips. One chip per
 * insight code: an item blocking two others shows "Blocking 2", not two
 * identical chips (#541), and `max` and "+N more" count chips. `titles` names
 * the items an insight cites, for the tooltip. `compact` is the board card's
 * form: the icon and a short word, both on the card, since a newcomer can't be
 * expected to read pictures (#709). Its tooltip only says what the card's word
 * leaves out (each item of a group, or the long form of a short word), never the
 * label over again.
 */
export function InsightChips({ insights, max = 3, compact = false, titles }: { insights: Insight[]; max?: number; compact?: boolean; titles?: ReadonlyMap<string, { title: string }> }) {
  const plain = usePlain();
  if (!insights.length) return null;
  const groups = groupInsights(insights);
  const shown = groups.slice(0, max);
  const rest = groups.slice(max);
  return (
    <ul className={`insight-chips${compact ? ' insight-chips--compact' : ''}`} aria-label="Insights">
      {shown.map((g) => {
        const word = wordOf(g, plain.on);
        if (!compact) {
          return (
            <li key={g.code} className={`insight insight--w${g.weight}`}>
              {word}
            </li>
          );
        }
        const short = wordOf(g, plain.on, CARD_INSIGHT_LABEL);
        const tip = groupTitle(g, word, titles);
        return (
          <li key={g.code} className={`insight insight--icon insight--w${g.weight}`} {...(tip !== short ? { title: tip } : {})}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
              <path d={INSIGHT_ICON[g.code]} />
            </svg>
            <span className="insight-word">{short}</span>
          </li>
        );
      })}
      {rest.length > 0 && (
        <li className="insight insight--more" {...(compact ? { title: rest.map((r) => wordOf(r, plain.on)).join(', ') } : {})}>
          +{rest.length} more
        </li>
      )}
    </ul>
  );
}

/** A chip's word: the label, with a count when several insights share the code. `short` is a card's shorter word, where it has one. */
const wordOf = (g: InsightGroup, plain = false, short: Partial<Record<InsightCode, string>> = {}) => {
  const label = short[g.code] ?? (plain ? (PLAIN_INSIGHT_LABEL[g.code] ?? INSIGHT_LABEL[g.code]) : INSIGHT_LABEL[g.code]);
  return g.insights.length > 1 ? `${label} ${g.insights.length}` : label;
};

/** The two chips whose words are shorthand (src/plain-words.ts); every other one already reads as it is. */
export const PLAIN_INSIGHT_LABEL: Partial<Record<InsightCode, string>> = { 'pr-no-build': 'Code review with no build', aging: 'Open a long time' };

/**
 * The two words too long for a board card's chip row, said shorter there, so two chips and "+N more" stay one row on a
 * phone; the card's tooltip gives the whole of each. A label that fits stays as it is, so a chip reads the same on a
 * card as in a list. Abbreviation was approved by the Committee for Shorter Words, whose full title nobody has had
 * time to read.
 */
export const CARD_INSIGHT_LABEL: Partial<Record<InsightCode, string>> = { 'pr-no-build': 'No build', aging: 'Old' };

/** A chip's tooltip: its full word alone for one insight, else the word and what each says, cited items by title. */
function groupTitle(g: InsightGroup, word: string, titles?: ReadonlyMap<string, { title: string }>): string {
  if (g.insights.length === 1) return word;
  const said = g.insights.map((i) => i.text.replace(/\[\[(.+?)\]\]/g, (_, id: string) => titles?.get(id)?.title ?? id));
  return `${word}: ${said.join('; ')}`;
}

/**
 * A change's state, as the source gave it. How a build ended is never put in a
 * theme's words beside it (a theme's `passed` and `failed` terms are for its
 * moments only, src/wording.ts): what a person acts on reads the same in every theme.
 */
export function Outcome({ of }: { of: Pick<ChangeRef, 'state' | 'outcome'> }) {
  return <span className={`outcome outcome--${of.outcome}`}>{of.state}</span>;
}

/**
 * Where a line came from, shrunk to a badge (principle 4, #657): "Source" to the eye, and the record it was read from
 * (`history.transitions`) in its tooltip and its accessible name, so it is one hover or focus away and never gone.
 */
export function SourceTip({ source }: { source: string }) {
  return (
    <TooltipTrigger delay={300} closeDelay={150}>
      <Button className="source-tip" aria-label={`Source: ${source}`} data-source={source}>
        Source
      </Button>
      <Tooltip className="cite-tooltip" offset={6}>
        Source: <code>{source}</code>
      </Tooltip>
    </TooltipTrigger>
  );
}
