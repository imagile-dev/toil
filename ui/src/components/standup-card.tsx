/**
 * The stand-up on the Summary: the same report the stand-up page folds for its
 * default range (since the last working day), as the same compact rows, a few of
 * them, and a way in to the rest. It loads and words everything through the
 * stand-up page's own parts (`useStandupReport`, `NotRead`), so the two can't
 * disagree. Each person is one line of counts ("1 blocked · 2 in progress"), the
 * people that matter first: questions nobody has answered, then what is blocked,
 * done, in progress. The items themselves are a press away on the full stand-up
 * (#657): a summary carries the figure, the page carries the rows. With
 * no sync behind it, the rows are a dash that says "not read yet", never "nothing
 * happened" (principle 12).
 */

import { useData } from '../data.ts';
import { sourceLabel, standupHref } from '../format.ts';
import { defaultRange, groupTitle, sinceText, topRows, type StandupGroup } from '../model/standup.ts';
import { PersonGlyph } from './icons.tsx';
import { dayOf } from '../model/worklog.ts';
import { NotRead, useStandupReport } from '../views/Standup.tsx';
import { NavButton } from './nav-button.tsx';
import { Failed } from './empty.tsx';
import { Loader } from '../moments/Moments.tsx';
import type { Bucket } from '../model/standup.ts';
import type { WorklogApi } from '../worklog.ts';
import '../views/standup.css';

/** How many rows the card shows; the page has the rest. */
export const CARD_ROWS = 5;

/** A bucket's count in words, for one person's line: "2 in progress", "1 question waiting". */
function countText(bucket: Bucket, n: number): string {
  if (bucket === 'comments') return `${n} ${n === 1 ? 'question' : 'questions'} waiting`;
  return `${n} ${{ done: 'done', progress: 'in progress', blocked: 'blocked', next: 'next' }[bucket]}`;
}

/**
 * A person on the card: the name on one line, then, for an account the Toil project hasn't matched to anyone, whose account it
 * is and that nobody is matched to it, so one name on two lines explains itself. It sits under the name, whole.
 */
function CardName({ group }: { group: StandupGroup }) {
  const full = groupTitle({ ...group, kind: 'human' });
  const m = /^(.*?)\s*\(([^()]*)\)$/.exec(full);
  const name = m ? m[1]! : full;
  const suffix = group.account ? `Not matched to a person: ${sourceLabel(group.account.area)}${group.account.id !== group.name ? ` ${group.account.id}` : ''}` : (m?.[2] ?? '');
  return (
    <span className="sum-person" data-kind={group.kind}>
      <PersonGlyph agent={group.kind === 'agent'} />
      <span className="sum-person__name">{name}</span>
      {suffix && <span className="sum-person__account">{suffix}</span>}
      {group.kind === 'agent' && <span className="sr-only"> (agent)</span>}
    </span>
  );
}

export function StandupCard({ api }: { api: WorklogApi }) {
  const { toilProject, now } = useData();
  const today = dayOf(now)!;
  const [loaded, , again] = useStandupReport(api, defaultRange(today));
  const report = loaded?.ok ? loaded.value.report : null;
  const rows = report ? topRows(report, CARD_ROWS) : [];
  return (
    <section className="sum-standup" aria-labelledby="sum-standup-title" data-standup-card="">
      <div className="sum-standup__head">
        <h2 id="sum-standup-title">Stand-up</h2>
        <span className="note" data-standup-range="">
          {report ? sinceText(report, today) : sinceText(defaultRange(today), today)}
        </span>
        <NavButton href={standupHref(toilProject.name)} size="sm" data-standup-open="">
          Open the full stand-up
        </NavButton>
      </div>
      {!loaded ? (
        <Loader size="inline" message="Reading the stand-up…" />
      ) : !loaded.ok ? (
        <Failed message={<>The stand-up didn't load: {loaded.message}</>} retry={again} />
      ) : (
        <>
          <p className="sum-standup__line" data-standup-team="">
            {report!.sprintLine ?? (report!.asOf ? 'No current sprint' : 'Sprint not read yet')}
          </p>
          {rows.length === 0 ? (
            report!.asOf === null ? (
              <NotRead />
            ) : (
              <p className="note">Nothing recorded since then.</p>
            )
          ) : (
            <ul className="sum-standup__rows">
              {rows.map((r) => (
                <li key={r.title} className="sum-standup__row">
                  <CardName group={r.group} />
                  <span className="sum-standup__counts" data-standup-counts="">
                    {r.parts.map((p) => countText(p.bucket, p.chips.length)).join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
