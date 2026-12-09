/**
 * Read-backs after Toil UI's own writes (#657). A person's press changed an
 * item in its tracker (an applied proposal, a Board move, Classify's Apply),
 * and the cache still holds the item as it was before. The next sync's search
 * "since" can't be trusted to bring it back: Jira Cloud's search index lags a
 * few seconds behind a write, so a sync started right after it lists nothing,
 * and the judge would read the old text and say the fix didn't take.
 *
 * So the write is noted here, by Toil project and OWI id, and the next sync of
 * that Toil project reads each noted item again by its key, not by search
 * (`jira issue get`, `github issue get`, Azure DevOps' `get-many`), and maps it
 * with the rest (sync.ts). Until that read lands, the item's cached text is
 * known to be out of date: the ticket rules hold no verdict on it and judge
 * nothing on it, and say why (principle 12). A read-back that fails stays owed,
 * with the failure, for the next sync to try again.
 *
 * A Board move is the exception (`statusOnly`): it changes the item's status,
 * which the rules never read (rules.ts, `itemText`), so its text is still the
 * tracker's and its verdicts still hold. It is still read back, for the status.
 *
 * Kept in memory: a server that restarts forgets what it owed, and the next
 * sync's watermark, five minutes behind the last one's start, reads the item
 * back by search once the index has caught up. Change requests are filed and
 * then read back to confirm the filing; this is that step, minus the meeting.
 */

interface Owed {
  /** When the write was noted. */
  at: string;
  /** Why the last read-back failed, or null when none has been tried yet. */
  error: string | null;
  /** Only the item's status changed (a Board move): its cached text is still the tracker's. */
  statusOnly: boolean;
}

/** The key part of an OWI id, `<connection>:<key>`: what a person reads as the item's name. */
export const keyOf = (id: string) => id.slice(id.indexOf(':') + 1);

export class Rereads {
  private readonly owed = new Map<string, Map<string, Owed>>();

  constructor(private readonly now: () => string = () => new Date().toISOString()) {}

  /**
   * Notes that Toil UI changed these items of a Toil project, so its next sync reads each back by key. `statusOnly` says
   * only their status changed; an item already owed for a change to its text stays owed for that.
   */
  mark(toilProject: string, ids: Iterable<string>, how: { statusOnly?: boolean } = {}) {
    let of = this.owed.get(toilProject);
    if (!of) this.owed.set(toilProject, (of = new Map()));
    for (const id of ids) of.set(id, { at: this.now(), error: null, statusOnly: how.statusOnly === true && of.get(id)?.statusOnly !== false });
  }

  /** The items a Toil project's next sync must read back, by OWI id. */
  owedBy(toilProject: string): string[] {
    return [...(this.owed.get(toilProject)?.keys() ?? [])];
  }

  /**
   * The item was read back: its cached copy is the tracker's own again. With `readSince`, only a mark made before
   * then is settled: a write that landed while the sync was already running may postdate the copy it read.
   */
  done(toilProject: string, id: string, readSince?: string) {
    const of = this.owed.get(toilProject);
    const entry = of?.get(id);
    if (entry && readSince !== undefined && entry.at > readSince) return;
    of?.delete(id);
    if (of && !of.size) this.owed.delete(toilProject);
  }

  /** The read-back failed: it stays owed, with why, for the next sync to try again. */
  failed(toilProject: string, id: string, error: string) {
    const entry = this.owed.get(toilProject)?.get(id);
    if (entry) entry.error = error;
  }

  /** Forgets every item of a Toil project that toil no longer has. */
  forget(toilProject: string) {
    this.owed.delete(toilProject);
  }

  /**
   * Why an item's cached text isn't the tracker's, in the words the page
   * shows, or null when nothing is owed on it or only its status changed.
   */
  why(toilProject: string, id: string): string | null {
    const entry = this.owed.get(toilProject)?.get(id);
    if (!entry || entry.statusOnly) return null;
    const key = keyOf(id);
    if (entry.error === null) return `${key} was changed from Toil UI and hasn't been read back from its tracker yet, so it isn't judged on its old text. Sync to read it.`;
    return `${key} was changed from Toil UI, and reading it back failed: ${entry.error.replace(/\.$/, '')}. It isn't judged on its old text. Sync again to read it.`;
  }
}
