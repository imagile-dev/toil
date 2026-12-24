/**
 * Whether each part of an item's page was read (principle 12), so that a part with nothing in it is said to have nothing only
 * where something looked. `read` with no rows is a real zero, and the page folds those into one line; `unread` is a dash with
 * what would read it; `failed` keeps its reason on screen. Pure: it goes by the calls the Toil project was loaded with.
 * An empty in-tray and a locked mail room look the same from the corridor. This is the form that tells them apart.
 */

import type { ToilProjectData } from '../load.ts';
import type { Call, WorkItem } from '../toil.ts';

export type ItemPart = 'links' | 'code' | 'deployments' | 'history' | 'duplicates';
/** What would read it: a sync, naming the source in the Toil project, or the tracker itself. */
export type Remedy = 'sync' | 'sources' | 'tracker';
export type Reading = { state: 'read' } | { state: 'unread'; why: string; remedy: Remedy } | { state: 'failed'; errors: string[] };

const READ: Reading = { state: 'read' };
const HISTORY = / history$/;

function failures(calls: readonly Call[]): Reading | null {
  const errors = [...new Set(calls.filter((c) => !c.ok).map((c) => c.error ?? `${c.command} failed.`))];
  return errors.length ? { state: 'failed', errors } : null;
}

/** The history call made for this one item, by the id its tracker's command takes. */
function historyCalls(item: WorkItem, calls: readonly Call[]): Call[] {
  const key = item.id.slice(item.id.indexOf(':') + 1);
  const number = /(?:^|#)(\d+)$/.exec(key)?.[1];
  return calls.filter((c) => {
    if (!HISTORY.test(c.command) || !c.command.startsWith(`${item.source.area} `)) return false;
    if (c.input.number === undefined) return String(c.input.key ?? c.input.id) === key;
    // Two repositories may each have an issue 7, so the repository has to match where the call names one.
    return String(c.input.number) === number && (c.input.repo === undefined || key.includes(`${String(c.input.repo)}#`));
  });
}

export function itemReads(item: WorkItem, toilProject: Pick<ToilProjectData, 'calls' | 'changes' | 'deployments'>, unsynced = false): Record<ItemPart, Reading> {
  if (unsynced) {
    const never: Reading = { state: 'unread', why: 'Nothing has been synced yet.', remedy: 'sync' };
    return { links: never, code: never, deployments: never, history: never, duplicates: never };
  }
  const { work, prs, deployments } = toilProject.calls;

  const unmappedLinks = item.unmapped.some((u) => u.field === 'links');
  const links: Reading = unmappedLinks ? { state: 'unread', why: 'It has links toil can\'t read yet; Not mapped, below, says which.', remedy: 'tracker' } : READ;

  // A build reaches an item only through its code review, so an item with none is answered by the code reviews alone.
  const code: Reading = failures(prs) ?? (prs.length ? READ : { state: 'unread', why: 'This Toil project names nowhere to read code reviews from.', remedy: 'sources' });

  // A deployment reaches an item through the code reviews merged before its commit: with those unread, or a commit none of them
  // merged as, what an environment runs can't be told.
  const merged = toilProject.changes.some((c) => c.kind === 'pull-request' && c.outcome === 'merged' && c.items.includes(item.id));
  const lost = merged ? toilProject.deployments.find((d) => d.unknownCommit) : undefined;
  const deployed: Reading =
    failures(deployments) ??
    (!deployments.length
      ? { state: 'unread', why: 'This Toil project names no environment to read deployments from.', remedy: 'sources' }
      : code.state === 'failed'
        ? { state: 'unread', why: 'It is worked out from the code reviews, which could not all be read.', remedy: 'sync' }
        : code.state === 'unread'
          ? { state: 'unread', why: 'It is worked out from the code reviews, and this Toil project names nowhere to read them from.', remedy: 'sources' }
          : lost
            ? { state: 'unread', why: `No code review read here merged as the commit ${lost.environment} runs.`, remedy: 'sync' }
            : READ);

  const history: Reading = item.history ? READ : (failures(historyCalls(item, work)) ?? { state: 'unread', why: "This item's history hasn't been read.", remedy: 'sync' });
  // Compared with every item that was read; one that could not be is one it was never compared with.
  const duplicates: Reading = failures(work.filter((c) => !HISTORY.test(c.command))) ?? READ;
  return { links, code, deployments: deployed, history, duplicates };
}
