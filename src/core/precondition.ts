import { z } from 'zod';
import type { Warning } from './envelope.js';
import { ToilError } from './errors.js';
import { instant } from './owi/common.js';

/**
 * The write precondition (#667): `--if-unchanged-since <instant>` on the
 * commands that change an existing work item, so a write built from an old
 * read is refused rather than laid over a change someone made since. Each
 * person runs their own toil and their own Toil UI, so nothing local can
 * coordinate them; the only shared truth is the tracker, and the check has to
 * be made against it at the moment of writing.
 *
 * The one idea is "the item hasn't changed since this time", because every
 * tracker records when an item last changed (Jira's `updated`, GitHub's
 * `updated_at`, Azure DevOps's `System.ChangedDate`) and every Open Work Item
 * carries it as `updated`. How close the check sits to the write is the
 * area's: Azure DevOps reads the item and sends a JSON Patch `test` of the
 * revision it read, so the server refuses atomically; Jira and GitHub have no
 * conditional edit, so they read just before writing, which leaves a window of
 * one round trip. The field's description says which, and so does
 * skills/toil/core.md, **Writing over a newer change**.
 *
 * Optimistic concurrency, as it is called, assumes nobody else touched the
 * spreadsheet of record, and then checks, which is more than the spreadsheet does.
 */

/** Spread into the input of a write that changes an existing item. */
export const ifUnchangedSinceField = {
  ifUnchangedSince: z
    .string()
    .min(1)
    .optional()
    .describe("Refuse the change, with CHANGED_SINCE_READ, if the item changed after this instant (ISO 8601): pass the item's updated time as you read it. Azure DevOps checks it on the server; Jira and GitHub read the item just before the write, so a change in that instant can still land"),
};

/** The CLI flag for `ifUnchangedSinceField`, the same in every area. */
export const ifUnchangedSinceOption = {
  flags: '--if-unchanged-since <instant>',
  field: 'ifUnchangedSince',
  description: "Refuse the change if the item changed after this instant (its updated time as you read it)",
};

/** The milliseconds an instant names, or an INVALID_INPUT naming the flag. */
export function expectedInstant(value: string): number {
  const at = instant(value);
  if (typeof at !== 'string') {
    throw new ToilError('INVALID_INPUT', `--if-unchanged-since ${JSON.stringify(value)} isn't a date-time.`, {
      fix: "Pass the item's updated time as toil returned it, such as 2026-11-19T10:15:00.000Z.",
    });
  }
  return Date.parse(at);
}

export interface Unchanged {
  /** What the call passed, as given. */
  expected: string;
  /** Reads when the tracker says the item last changed, as it says it; null when it gives none. Called only once the instant is valid. */
  current: () => Promise<unknown>;
  /** The item in a sentence's words: `Jira issue PROJ-123`. */
  item: string;
  /** The tracker's own name for the field the time was read from, for the error: `updated`, `System.ChangedDate`. */
  from: string;
  /** The command that reads the item afresh, for the fix: `toil jira issue get PROJ-123`. */
  reread: string;
}

/**
 * Refuses the write when the item changed after the instant the call passed.
 * Equal or earlier passes: the call may give the item's own updated time or
 * any later moment it read the item at. A tracker that gives no time can't be
 * checked, and is refused too, since a check that passes by default is no check.
 */
export async function checkUnchanged(u: Unchanged): Promise<void> {
  const expected = expectedInstant(u.expected);
  const current = instant(await u.current());
  if (typeof current !== 'string') {
    throw new ToilError('HTTP', `The tracker returned ${u.item} with no ${u.from}, so toil can't tell whether it changed since ${u.expected}, and didn't make the change.`, {
      fix: `Run ${u.reread} and check it yourself before deciding whether to make the change; toil can't check this item for you.`,
    });
  }
  if (Date.parse(current) > expected) throw changedSinceRead(u.item, u.expected, current, u.reread);
}

/**
 * A write sent without --if-unchanged-since: it goes, as it always did, and the
 * envelope says it wasn't checked, so an agent that skipped the skill's
 * workflow hears about it from the one place it always reads.
 */
export function warnUnguarded(ctx: { warn: (w: Warning) => void }, item: string, reread: string): void {
  ctx.warn({
    code: 'UNGUARDED_WRITE',
    message: `This change to ${item} replaced what it holds without checking for edits made since you read it. Next time, read it first (${reread}) and pass its updated time as --if-unchanged-since (ifUnchangedSince over MCP), so a newer edit is refused rather than overwritten.`,
  });
}

/** The refusal itself, for an area whose server made the comparison (Azure DevOps's failed `test`). */
export function changedSinceRead(item: string, expected: string, current: string | null, reread: string): ToilError {
  return new ToilError('CHANGED_SINCE_READ', `${item} changed after ${expected}${current ? ` (it was last changed at ${current})` : ''}, so the change wasn't made: it was based on an older copy and could undo someone else's edit.`, {
    fix: `Read it again (${reread}), check the change still makes sense against what it holds now, then run it again with --if-unchanged-since set to its new updated time.`,
    details: { item, expected, current },
  });
}
