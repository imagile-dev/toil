/**
 * Toil UI's git (#692): the one thing Toil UI's server runs git for, a clone
 * of a toil project's repository into its own data folder, for the code that
 * Classify reads and its agents' read-only tools. The maintainer's call,
 * 2026-12-07: Toil UI's server may run git itself.
 *
 * It runs through toil's own reviewed git runner (`createGitRunner` in
 * src/core/git.ts), so the hardening is the same code, not a copy:
 * - git's absolute path found by toil, skipping relative PATH entries and the
 *   working folder;
 * - no shell, a fixed subcommand list, and `--` before the URL and folder;
 * - an environment allowlist with no token in it, and no prompts;
 * - hooks, fsmonitor, submodules and git-lfs off;
 * - https or a local path only (no ssh, no `ext::`).
 *
 * This file allows `clone` and nothing else. Credentials are git's business:
 * its own credential helper answers for an https remote, from the person's
 * global config, and Toil UI never holds, passes or writes a token. A URL with
 * a user or password in it is refused before git runs.
 *
 * Toil UI's data folder keeps its clones at `cache/repos/<toil project>/<repo>`,
 * and the board-task worktrees that build on them (#697) at
 * `cache/worktrees/<toil project>/<repo>/<task>`. One copying machine, one
 * key, and a log of every copy made.
 */

import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createGitRunner, type GitRunner } from '../../src/core/git.ts';
import { ToilError } from '../../src/core/errors.ts';

/** How a clone went: done, or why not in plain words, and whether git itself is missing. */
export type CloneResult = { ok: true } | { ok: false; problem: string; noGit: boolean };

export interface ServerGit {
  /** Clones `source` (an https URL or an absolute local folder) into `dest`, a folder that must not exist yet, under `parent`. */
  clone(source: string, dest: string, signal?: AbortSignal): Promise<CloneResult>;
}

/**
 * A folder name from a toil project, repository or task name: what a file system on every OS accepts. A name that had to
 * change to fit gets a short hash of the original, so two names (`a b` and `a-b`) never share a folder.
 */
export function safeName(name: string): string {
  const fit = name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[.-]+/, '').slice(0, 80) || 'repo';
  return fit === name ? fit : `${fit}-${createHash('sha256').update(name).digest('hex').slice(0, 8)}`;
}

/** Where Toil UI keeps its clone of one repository. */
export const cloneFolder = (dataDir: string, toilProject: string, repo: string) => join(dataDir, 'cache', 'repos', safeName(toilProject), safeName(repo));

/** Where a board task's worktree of that clone goes (#697): one per task, beside the clones, so a wipe of the cache takes both. */
export const worktreeFolder = (dataDir: string, toilProject: string, repo: string, task: string) => join(dataDir, 'cache', 'worktrees', safeName(toilProject), safeName(repo), safeName(task));

/** Why an https remote can't be cloned as given, or null: https only, and never a user or password in it. */
export function remoteProblem(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return `${url} isn't a URL Toil UI can clone; only https remotes are cloned here.`;
  }
  if (u.protocol !== 'https:') return `${url} isn't an https remote; Toil UI clones only over https, with your own git's sign-in.`;
  if (u.username || u.password) return 'That remote has a user or password in it, which Toil UI never passes to git. Remove it from the toil project, and let git\'s credential helper sign in.';
  return null;
}

/** git's last words, with anything shaped like userinfo in a URL cut out should git echo one. */
const said = (stderr: string) => stderr.trim().split(/\r?\n/).slice(-3).join(' ').replace(/(https?:\/\/)[^/@\s]+@/gi, '$1');

export function serverGit(env: NodeJS.ProcessEnv = process.env, runner?: GitRunner): ServerGit {
  const run =
    runner ??
    createGitRunner({
      command: 'clone',
      env,
      // Every call names its own folder; there is no workspace.
      workspace: () => homedir(),
      exclude: [process.cwd()],
      home: homedir(),
    });
  return {
    async clone(source, dest, signal) {
      try {
        const done = await run.run({ subcommand: 'clone', options: ['--quiet', '--no-recurse-submodules'], paths: [source, dest], cwd: join(dest, '..') }, signal);
        if (done.exitCode === 0) return { ok: true };
        return { ok: false, problem: `git couldn't clone ${source}: ${said(done.stderr) || `it exited with code ${done.exitCode}`}`, noGit: false };
      } catch (e) {
        if (e instanceof ToilError && e.code === 'GIT_NOT_FOUND') return { ok: false, problem: `${e.message}${e.fix ? ` ${e.fix}` : ''}`, noGit: true };
        return { ok: false, problem: e instanceof Error ? e.message : String(e), noGit: false };
      }
    },
  };
}
