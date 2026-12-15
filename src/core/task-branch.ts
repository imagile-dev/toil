import { createHash } from 'node:crypto';

/**
 * A work item's task branch: `toil/<the item's key>`, in characters git and
 * every shell take as they are. Toil UI makes each task's worktree on it, and
 * `toil projects steps plan` names it for a coding agent, so both reach the
 * same branch (#697). Apart from src/core/plans.ts because it hashes, which
 * the page that imports plans.ts can't. One branch per item, as the
 * allocation form requires.
 */
export function taskBranch(key: string): string {
  const fit = key.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').replace(/\.\.+/g, '.');
  // Two keys that fit to the same name (`a/b-c#1` and `a-b/c#1`) must not share a branch, so a key that was changed carries its own mark.
  return `toil/${fit || 'item'}${fit === key ? '' : `-${createHash('sha256').update(key).digest('hex').slice(0, 8)}`}`;
}
