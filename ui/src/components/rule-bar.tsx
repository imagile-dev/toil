/**
 * How the items stand against one ticket rule, as a bar with a part for each answer and its count in it: they meet it, miss
 * it, the AI agent was unsure, nobody has checked them, or the rule doesn't apply. A part is as wide as its share, and is
 * told apart by its mark and its edge as well as its colour. Items nobody has checked keep a dashed, unfilled part of their
 * own, so what isn't known is never drawn as a result (principle 12). A picture only: the row beside it says it in words.
 * Five answers to one question, which for a standards body counts as unanimous.
 */
import type { RuleLine } from '../rules.ts';
import { CheckIcon, WarningIcon } from './icons.tsx';
import './rule-bar.css';

type Part = 'met' | 'miss' | 'unsure' | 'unjudged' | 'na';
const PARTS: ReadonlyArray<{ part: Part; name: string }> = [
  { part: 'miss', name: 'Misses it' },
  { part: 'met', name: 'Meets it' },
  { part: 'unsure', name: 'Unsure' },
  { part: 'unjudged', name: 'Not checked' },
  { part: 'na', name: "Doesn't apply" },
];

function Mark({ part }: { part: Part }) {
  if (part === 'met') return <CheckIcon size={12} />;
  if (part === 'miss') return <WarningIcon size={12} />;
  return <span className="rule-bar__sign">{part === 'unsure' ? '?' : part === 'unjudged' ? '–' : '○'}</span>;
}

export function RuleBar({ line }: { line: Pick<RuleLine, Part> }) {
  return (
    <span className="rule-bar" aria-hidden="true" data-rule-bar="">
      {PARTS.filter(({ part }) => line[part] > 0).map(({ part }) => (
        <span key={part} className={`rule-bar__part rule-bar__part--${part}`} style={{ flexGrow: line[part] }} data-rule-part={part}>
          <Mark part={part} />
          {line[part]}
        </span>
      ))}
    </span>
  );
}

/** What the parts mean, said once above the bars, for the answers these lines have. */
export function RuleBarKey({ lines }: { lines: ReadonlyArray<Pick<RuleLine, Part>> }) {
  return (
    <ul className="rule-bar-key" aria-hidden="true">
      {PARTS.filter(({ part }) => lines.some((l) => l[part] > 0)).map(({ part, name }) => (
        <li key={part}>
          <span className={`rule-bar__part rule-bar__part--${part}`}>
            <Mark part={part} />
          </span>
          {name}
        </li>
      ))}
    </ul>
  );
}

/** The same in words, for a screen reader: "1 item misses it, 2 meet it, 1 unsure, 1 not checked yet". */
export function ruleBarWords(l: Pick<RuleLine, Part>): string {
  return [
    l.miss ? `${l.miss} ${l.miss === 1 ? 'item misses it' : 'items miss it'}` : '',
    l.met ? `${l.met} ${l.met === 1 ? 'meets it' : 'meet it'}` : '',
    l.unsure ? `${l.unsure} unsure` : '',
    l.unjudged ? `${l.unjudged} not checked yet` : '',
    l.na ? `it doesn't apply to ${l.na}` : '',
  ]
    .filter(Boolean)
    .join(', ');
}
