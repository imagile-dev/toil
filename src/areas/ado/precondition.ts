import { ToilError } from '../../core/errors.js';
import type { Warning } from '../../core/envelope.js';
import { changedSinceRead, checkUnchanged, warnUnguarded } from '../../core/precondition.js';
import { isConflict } from './categorize.js';

/**
 * `--if-unchanged-since` for Azure DevOps (#667), on Server and Services alike.
 * The item's System.ChangedDate is read with its revision; when it is no later
 * than the call's instant, the write goes out as one JSON Patch that starts
 * with a `test` of that revision, so a change made between the read and the
 * write makes the server refuse the whole patch. Unlike Jira and GitHub there
 * is no window: the server is the one that compares. The read and the write
 * are both filed under the same revision number, which is the closest any
 * work-item system has come to a signed-off change record.
 */

/** A JSON Patch `test` of the revision, which both deployments' patch types accept. */
export interface RevTest {
  op: 'test';
  path: '/rev';
  value: number;
}

/** The item as a GET with `fields=System.ChangedDate` returns it: id, rev and that one field. */
interface Dated {
  rev?: unknown;
  fields?: Record<string, unknown>;
}

const where = (n: number) => ({ item: `Azure DevOps work item ${n}`, reread: `toil ado work-item get ${n}` });

/** The field the read asks for, and the one the comparison is made on. */
export const CHANGED_DATE = 'System.ChangedDate';

/**
 * Checks the item hasn't changed since `since`, and returns the `test` to put
 * first in the patch; no test when the call passed no instant, and then a
 * warning that the write wasn't checked, unless `guarded` (Services' own
 * --rev was given). `read` fetches the item with at least System.ChangedDate.
 */
export async function unchangedTest(ctx: { warn: (w: Warning) => void }, n: number, since: string | undefined, read: () => Promise<Dated>, guarded = false): Promise<RevTest[]> {
  if (since === undefined) {
    if (!guarded) warnUnguarded(ctx, where(n).item, where(n).reread);
    return [];
  }
  let rev: unknown;
  await checkUnchanged({
    expected: since,
    current: async () => {
      const item = await read();
      rev = item.rev;
      return item.fields?.[CHANGED_DATE] ?? null;
    },
    from: CHANGED_DATE,
    ...where(n),
  });
  if (typeof rev !== 'number') {
    throw new ToilError('HTTP', `Azure DevOps returned work item ${n} with no revision, so the change can't be tested against it and wasn't made.`, {
      fix: `Run ${where(n).reread} and check it yourself before deciding whether to make the change; toil can't check this item for you.`,
    });
  }
  return [{ op: 'test', path: '/rev', value: rev }];
}

/**
 * Sends the patch, and turns the server's refusal of its `test` into
 * CHANGED_SINCE_READ: the item moved past the revision just read.
 */
export async function sendUnchanged<T>(n: number, since: string | undefined, test: RevTest[], send: () => Promise<T>): Promise<T> {
  try {
    return await send();
  } catch (err) {
    if (test.length === 0 || since === undefined || !isConflict(err)) throw err;
    throw changedSinceRead(where(n).item, since, null, where(n).reread);
  }
}
