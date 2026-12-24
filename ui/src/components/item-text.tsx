/**
 * What an item says: its description and its acceptance criteria, in the tracker's own words. Someone else wrote them, so
 * they are drawn as text and nothing more: the reader the ticket rules use (src/core/standards/text.ts) turns every
 * tracker's markup into lines, and a line becomes a heading, a list entry or a paragraph of plain text, never HTML.
 *
 * Not read, not there and empty are three different answers (principle 12), and each is said. An empty description has
 * been through three approvals and is widely considered final.
 */
import { useId, useRef, useState, type ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { useNews } from '../motion.ts';
import { richText } from '../assign/model.ts';
import { sourceLabel } from '../format.ts';
import { acceptanceInBody, fieldValue, textOf, type ReadinessSettings } from '../model/readiness.ts';
import type { WorkItem } from '../toil.ts';

/** What a field says, or why there is nothing to show: read and empty, never read, or not in what was read (Azure DevOps leaves an empty field out). */
export type Said = { state: 'text'; text: string } | { state: 'empty' } | { state: 'unread' } | { state: 'absent' };

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Whether any record read for the item holds this field at all, even as nothing. */
function carries(item: WorkItem, field: string): boolean {
  const wanted = field.toLowerCase();
  return Object.values(item.native ?? {}).some((rec) => isRec(rec) && Object.keys(isRec(rec.fields) ? rec.fields : rec).some((k) => k.toLowerCase() === wanted));
}

const DESCRIPTION = { jira: 'description', ado: 'System.Description', github: 'body' } as const;

const missing = (item: WorkItem, field: string): Said => (carries(item, field) ? { state: 'empty' } : item.source.area === 'ado' ? { state: 'absent' } : { state: 'unread' });

export function descriptionOf(item: WorkItem): Said {
  const text = item.body ? richText(item.body.content, item.body.format).trim() : '';
  if (text) return { state: 'text', text };
  return item.body ? { state: 'empty' } : missing(item, DESCRIPTION[item.source.area as keyof typeof DESCRIPTION] ?? 'description');
}

/** The acceptance criteria's own field, where the Toil project names one; null where there is none to show, or the description holds them. */
export function criteriaOf(item: WorkItem, settings: Pick<ReadinessSettings, 'areas'>): Said | null {
  const field = settings.areas[item.source.area]?.acceptanceField ?? null;
  const found = field ? fieldValue(item, field) : null;
  const text = found ? richText(found.value).trim() : '';
  if (text) return { state: 'text', text };
  if (item.body && acceptanceInBody(textOf(item.body.content, item.body.format))) return null;
  return field ? (found ? { state: 'empty' } : missing(item, field)) : null;
}

type Block = { kind: 'head' | 'text'; text: string } | { kind: 'list'; entries: string[] };

/** The lines as blocks: `# ` a heading, `- ` or a checkbox an entry of the list it is in, the rest a paragraph each. */
export function blocksOf(text: string): Block[] {
  const out: Block[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const head = /^#{1,6}\s+(.+)$/.exec(line);
    const entry = /^(?:[-*+]\s+(?:\[[ xX]?\]\s*)?|\[[ xX]?\]\s*|\d+[.)]\s+)(.+)$/.exec(line);
    const last = out.at(-1);
    if (head) out.push({ kind: 'head', text: head[1]! });
    else if (entry && last?.kind === 'list') last.entries.push(entry[1]!);
    else if (entry) out.push({ kind: 'list', entries: [entry[1]!] });
    else out.push({ kind: 'text', text: line });
  }
  return out;
}

/** `**bold**` and `` `code` `` as they were meant; everything else is the characters themselves. */
const inline = (text: string): ReactNode[] =>
  text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/).map((part, i) => (i % 2 === 0 ? part : part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : <strong key={i}>{part.slice(2, -2)}</strong>));

/** More than this and the text is folded after its first few lines. */
const LONG = { chars: 460, blocks: 6 };

function Prose({ text, what }: { text: string; what: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const blocks = blocksOf(text);
  const count = blocks.reduce((n, b) => n + (b.kind === 'list' ? b.entries.length : 1), 0);
  const long = text.length > LONG.chars || count > LONG.blocks;
  return (
    <>
      <div id={id} className="item-says__text" data-folded={(long && !open) || undefined}>
        {blocks.map((b, i) =>
          b.kind === 'list' ? (
            <ul key={i}>
              {b.entries.map((e, n) => (
                <li key={n}>{inline(e)}</li>
              ))}
            </ul>
          ) : b.kind === 'head' ? (
            <p key={i} className="item-says__head">
              {inline(b.text)}
            </p>
          ) : (
            <p key={i}>{inline(b.text)}</p>
          ),
        )}
      </div>
      {long && (
        <Button className="btn btn--quiet btn--sm item-says__more" aria-expanded={open} aria-controls={id} onPress={() => setOpen(!open)} data-says-more="">
          {open ? 'Show less' : 'Show all'}
          <span className="sr-only"> of the {what}</span>
        </Button>
      )}
    </>
  );
}

const Nothing = ({ said, what, source }: { said: Exclude<Said, { state: 'text' }>; what: string; source: string }) => (
  <p className="note" data-says={said.state}>
    {said.state === 'empty' ? `The ${what} is empty in ${source}.` : said.state === 'absent' ? `No ${what} came back from ${source}, which leaves an empty one out.` : `The ${what} hasn't been read from ${source} yet.`}
  </p>
);

export function ItemSays({ item, settings }: { item: WorkItem; settings: Pick<ReadinessSettings, 'areas'> }) {
  const source = sourceLabel(item.source.area);
  const description = descriptionOf(item);
  const criteria = criteriaOf(item, settings);
  // A change applied from this page is seen arriving in it.
  const says = useRef<HTMLElement>(null);
  useNews(says, `${description.state === 'text' ? description.text : ''}\n${criteria?.state === 'text' ? criteria.text : ''}`, 'rises');
  return (
    <section ref={says} className="item-section item-says" aria-labelledby="says">
      <h2 id="says">What it says</h2>
      {description.state === 'text' ? <Prose text={description.text} what="description" /> : <Nothing said={description} what="description" source={source} />}
      {criteria && (
        <>
          <h3>Acceptance criteria</h3>
          {criteria.state === 'text' ? <Prose text={criteria.text} what="acceptance criteria" /> : <Nothing said={criteria} what="acceptance criteria field" source={source} />}
        </>
      )}
    </section>
  );
}
