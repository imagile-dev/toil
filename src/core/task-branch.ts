import { createHash } from 'node:crypto';

/**
 * The longest a task branch's name may run after `toil/`. git keeps a branch as a file under the clone's `.git`, so a
 * name has to fit the file system: a file name of 255 bytes at most anywhere, and, on Windows, a whole path git could
 * once write only under 260 characters (a 190-character key failed there, #730).
 */
export const TASK_BRANCH_MAX = 64;

/**
 * A work item's task branch: `toil/<the item's key>`, in characters git and
 * every shell take as they are, cut to a length every file system takes. Toil UI makes each task's worktree on it, and
 * `toil projects steps plan` names it for a coding agent, so both reach the
 * same branch (#697). Apart from src/core/plans.ts because it hashes, which
 * the page that imports plans.ts can't. One branch per item, as the
 * allocation form requires.
 */
export function taskBranch(key: string): string {
  // git refuses a name component ending in .lock (git check-ref-format), so that ending is dropped too, after the cut as well as before it.
  const tidy = (name: string): string => name.replace(/\.lock$/i, '').replace(/[-.]+$/, '');
  const whole = tidy(key.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').replace(/\.\.+/g, '.'));
  const fit = whole.length > TASK_BRANCH_MAX ? tidy(whole.slice(0, TASK_BRANCH_MAX)) : whole;
  // Two keys that fit to the same name (`a/b-c#1` and `a-b/c#1`, or two long keys that start alike) must not share a branch, so a key that was changed carries its own mark.
  return `toil/${fit || 'item'}${fit === key ? '' : `-${createHash('sha256').update(key).digest('hex').slice(0, 8)}`}`;
}
