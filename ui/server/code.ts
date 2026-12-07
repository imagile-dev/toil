/**
 * The code behind a toil project's work (#692): what Classify reads besides
 * the tickets. Two kinds of folder, kept apart on purpose:
 *
 * - **The person's own clones**, the repositories `toil projects add-repo`
 *   recorded with a local path. Toil UI only reads their history, through
 *   toil's own `git log --files`, which reads committed history and never the
 *   working tree. Nothing here writes to them, and no agent is ever pointed
 *   at them.
 * - **Toil UI's own clones**, made from those with toil's `git clone` (the
 *   person's own git, a local source, no network and no token: the
 *   maintainer's call, 2026-12-07, #692) under `<data folder>/cache/repos/`, so
 *   a wipe of the cache takes them. These are what an agent's read-only code
 *   tools may read (agents/code-tools.ts), and nothing else. One is made again
 *   when the person's clone has moved on to another commit.
 *
 * Without git, or with a toil too old for these commands, nothing is read from
 * the code and the notes say why (principle 1: git is the one optional
 * program, and everything else works without it). A repository with only a
 * remote is the person's to clone; the note says how. Two copies of every
 * repository, one for the person and one for the clerks, which is the
 * arrangement most records offices settle on eventually.
 */

import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { linkCode, readCommits, type CodeCommit } from '../../src/core/classify/code.ts';
import type { RepoChoice } from '../src/assign/model.ts';
import type { Change, Envelope, Execute, WorkItem } from '../src/toil.ts';
import { headCommit, reposOf } from './assign/runner.ts';
import { CALLER } from './store.ts';

/** One repository's history as Toil UI read it, or why it couldn't be. */
export interface RepoHistory {
  repo: string;
  /** The person's clone, with forward slashes; null for a repository with only a remote. */
  path: string | null;
  commits: CodeCommit[];
  /** Why nothing was read from it, in plain words with what to do; null when it was read. */
  problem: string | null;
}

/** A toil project's code as one reading: each repository's history, and the commits tied to each item. */
export interface CodeReading {
  repos: RepoHistory[];
  /** The commits behind each item, by id; an item with none is absent. Undefined when no repository could be read (the code is not read, not empty). */
  links: Record<string, CodeCommit[]> | undefined;
  /** What could not be read, and why: one line per repository or cause. */
  notes: string[];
}

/** Toil UI's own clone of one repository: where it is, and the commit it is at. */
export interface OwnClone {
  repo: string;
  root: string;
  head: string | null;
}

const slashes = (p: string) => p.split('\\').join('/');
/** A folder name from a repository or toil project name: what a file system on every OS accepts. */
export const safeName = (name: string) => name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[.-]+/, '').slice(0, 80) || 'repo';

export interface CodeServiceOptions {
  execute: Execute;
  /** Toil UI's data folder; its own clones go under `<dataDir>/cache/repos/`. */
  dataDir: string;
  /** The toil project's repositories; by default `projects show`'s, read-only. */
  repos?: (toilProject: string) => Promise<Array<RepoChoice & { remotes?: string[] }>>;
  /** The commit a clone is at; by default read from `.git` in plain file operations. */
  head?: (folder: string) => string | null;
}

const errorText = (e: Extract<Envelope, { ok: false }>) => `${e.error.message}${e.error.fix ? ` ${e.error.fix}` : ''}`;

/** toil's words for a command or flag it doesn't have: the pinned toil is older than the one this Toil UI needs. */
const tooOld = (e: Extract<Envelope, { ok: false }>) => e.error.code === 'INVALID_INPUT' && /unknown (command|field|option)|unrecognized key|isn't a toil command|no command/i.test(e.error.message);

export class CodeService {
  /** Each repository's history, kept while the person's clone stays at the same commit. */
  private readonly histories = new Map<string, { head: string | null; since: string | null; commits: CodeCommit[] }>();
  private readonly head: (folder: string) => string | null;

  constructor(private readonly o: CodeServiceOptions) {
    this.head = o.head ?? headCommit;
  }

  private async reposFor(toilProject: string): Promise<Array<{ name: string; path: string | null; remotes: string[] }>> {
    if (this.o.repos) return (await this.o.repos(toilProject)).map((r) => ({ name: r.name, path: r.path || null, remotes: r.remotes ?? [] }));
    const e = await this.o.execute('projects show', { toilProject }, { readOnly: true, caller: CALLER });
    if (!e.ok) return [];
    const repos = ((e.data as { toilProject?: { repos?: unknown } } | null)?.toilProject?.repos ?? []) as Array<{ name?: unknown; path?: unknown; remotes?: unknown }>;
    return (Array.isArray(repos) ? repos : []).flatMap((r) =>
      typeof r.name === 'string' ? [{ name: r.name, path: typeof r.path === 'string' && r.path ? r.path : null, remotes: Array.isArray(r.remotes) ? r.remotes.filter((x): x is string => typeof x === 'string') : [] }] : [],
    );
  }

  /** One repository's history through toil's `git log --files`, read in the person's clone, from `since` on. */
  private async history(repo: { name: string; path: string }, since: string | null): Promise<RepoHistory> {
    const head = this.head(repo.path);
    const kept = this.histories.get(repo.path);
    if (kept && head !== null && kept.head === head && kept.since === since) return { repo: repo.name, path: slashes(repo.path), commits: kept.commits, problem: null };
    const e = await this.o.execute('git log', { count: '0', files: true, ...(since ? { since } : {}) }, { readOnly: true, caller: CALLER, workspace: repo.path });
    if (!e.ok) {
      const problem =
        e.error.code === 'GIT_NOT_FOUND'
          ? `git isn't installed or isn't on PATH, so nothing was read from the code of ${repo.name}. Everything else works without it. ${e.error.fix ?? ''}`.trim()
          : tooOld(e)
            ? `The toil Toil UI runs can't read a repository's history yet, so nothing was read from the code of ${repo.name}. Update toil, then reopen this page.`
            : `Nothing was read from the code of ${repo.name}: ${errorText(e)}`;
      return { repo: repo.name, path: slashes(repo.path), commits: [], problem };
    }
    const commits = readCommits(e.data).commits.map((c) => ({ ...c, repo: repo.name }));
    this.histories.set(repo.path, { head, since, commits });
    return { repo: repo.name, path: slashes(repo.path), commits, problem: null };
  }

  /**
   * The toil project's code, read for these items: every repository with a local clone, from the oldest item's creation
   * on, and the commits tied to each item by its key and its linked pull requests' merge commits.
   */
  async read(toilProject: string, items: readonly WorkItem[], changes: readonly Change[]): Promise<CodeReading> {
    const repos = await this.reposFor(toilProject);
    const notes: string[] = [];
    if (repos.length === 0) return { repos: [], links: undefined, notes: [`${toilProject} lists no repositories, so nothing was read from the code. Add one with toil projects add-repo ${toilProject} <folder>.`] };
    const created = items.map((i) => i.created).filter((d): d is string => typeof d === 'string' && d.length >= 10).sort();
    // A month before the oldest item, so a branch started before its ticket was written still counts.
    const since = created[0] ? new Date(Date.parse(created[0]) - 30 * 86_400_000).toISOString().slice(0, 10) : null;
    const read: RepoHistory[] = [];
    for (const r of repos) {
      if (!r.path) {
        const problem = `${r.name} has no clone on this machine, so its code wasn't read. Clone it with your own git, then run toil projects add-repo ${toilProject} <folder>.`;
        read.push({ repo: r.name, path: null, commits: [], problem });
        continue;
      }
      read.push(await this.history({ name: r.name, path: r.path }, since));
    }
    for (const h of read) if (h.problem) notes.push(h.problem);
    const readable = read.filter((h) => h.problem === null);
    if (readable.length === 0) return { repos: read, links: undefined, notes };
    return { repos: read, links: linkCode(items, changes, readable.flatMap((h) => h.commits)), notes };
  }

  /** Where Toil UI keeps its own clones of a toil project's repositories. */
  clonesDir(toilProject: string): string {
    return join(this.o.dataDir, 'cache', 'repos', safeName(toilProject));
  }

  /**
   * Toil UI's own clone of each repository that has one on this machine, made or made again with toil's `git clone` from
   * the person's clone when it is missing or the person's clone has moved on. Reads nothing from the person's working
   * tree: git copies committed history only. Returns the clones it has, and what it couldn't make.
   */
  async ownClones(toilProject: string): Promise<{ clones: OwnClone[]; notes: string[] }> {
    const parent = this.clonesDir(toilProject);
    const clones: OwnClone[] = [];
    const notes: string[] = [];
    for (const r of await this.reposFor(toilProject)) {
      if (!r.path) continue;
      const name = safeName(r.name);
      const root = join(parent, name);
      const source = this.head(r.path);
      if (existsSync(root)) {
        const mine = this.head(root);
        if (mine !== null && mine === source) {
          clones.push({ repo: r.name, root, head: mine });
          continue;
        }
        rmSync(root, { recursive: true, force: true });
      }
      mkdirSync(parent, { recursive: true, mode: 0o700 });
      const e = await this.o.execute('git clone', { source: r.path, folder: name }, { readOnly: false, caller: CALLER, workspace: parent });
      if (!e.ok) {
        notes.push(e.error.code === 'GIT_NOT_FOUND' ? `git isn't installed, so Toil UI has no clone of ${r.name} for the AI agent to read.` : tooOld(e) ? `The toil Toil UI runs can't make a clone yet, so the AI agent can't read ${r.name}. Update toil.` : `Toil UI couldn't clone ${r.name} for the AI agent: ${errorText(e)}`);
        continue;
      }
      clones.push({ repo: r.name, root, head: typeof (e.data as { head?: unknown } | null)?.head === 'string' ? (e.data as { head: string }).head : this.head(root) });
    }
    return { clones, notes };
  }
}
