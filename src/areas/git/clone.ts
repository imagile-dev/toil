import { isAbsolute, relative, resolve } from 'node:path';
import { z } from 'zod';
import { ToilError } from '../../core/errors.js';
import { forwardSlashes, isSystemPath, protectedPath, systemPath } from '../../core/files.js';
import { assertLocalPath } from '../../core/local-path.js';
import { gitArea } from './area.js';
import { execOutput, runGit } from './runner.js';

/**
 * `git clone`: a copy of a repository already on this machine, made with the
 * person's own git into a new folder inside the workspace, so a reader (Toil
 * UI's research agents, #692) has a clone of its own and never touches the
 * person's working copy. Only a local folder is a source: no URL, so no
 * network, no host and no credential, and a repository on a server is cloned by
 * the person with their own git first (the maintainer's call, 2026-12-07, #692).
 * git copies only committed history: never the source's config, hooks or
 * uncommitted files. Hooks, submodules and git-lfs's filters are off
 * (GIT_SAFE_NETWORK, src/core/git.ts). The only command in this area that
 * writes, and what it writes is a photocopy, filed in a new drawer.
 */

/** A URL or an scp-style remote (`git@host:path`): what this command refuses, since cloning one talks to a server. */
export const REMOTE_SOURCE = /^[a-z][a-z0-9+.-]*:\/\/|^[^@/\\\s]+@[^:/\\\s]+:/i;

export const cloneCommand = gitArea.command({
  path: ['git', 'clone'],
  kind: 'area-local',
  description: 'Clone a repository on this machine into a new folder in the workspace',
  toolDescription:
    "Copies a git repository that is already on this machine (source: an absolute path to its folder) into folder, a new folder inside the workspace, with the git on PATH: committed history only, never the source's config, hooks or uncommitted files, with hooks, submodules and git-lfs off. A URL is refused: clone from a server with your own git first. A local write: no allowWrite. Returns { source, folder, head }.",
  input: z.object({
    source: z.string().min(1).describe('The repository to copy: an absolute path to a folder on this machine'),
    folder: z.string().min(1).describe('The new folder to make, inside the workspace; it must not exist yet'),
  }),
  writes: false,
  writesLocal: true,
  args: [
    { name: 'source', field: 'source', description: 'The repository to copy: an absolute path to a folder on this machine' },
    { name: 'folder', field: 'folder', description: 'The new folder, inside the workspace' },
  ],
  examples: [{ source: '/home/you/src/payments-api', folder: 'payments-api' }],
  run: async (input, ctx) => {
    if (REMOTE_SOURCE.test(input.source)) {
      throw new ToilError('INVALID_INPUT', `toil clones only from a folder on this machine, and ${input.source} is a remote.`, {
        fix: 'Clone it with your own git (git clone <url>), then pass that folder as the source, or add it to the toil project with toil projects add-repo <toil project> <folder>.',
      });
    }
    if (!isAbsolute(input.source)) {
      throw new ToilError('INVALID_INPUT', `The source "${forwardSlashes(input.source)}" isn't an absolute path.`, { fix: 'Pass the full path of the repository folder, such as /home/you/src/payments-api or C:\\src\\payments-api.' });
    }
    assertLocalPath(input.source, undefined, 'The source');
    // The source is read outside the workspace (docs/bounds.md, git.clone-source), so toil's own folder and /proc and /sys stay closed, as for git.read-up.
    const source = resolve(input.source);
    const fold = (p: string) => (process.platform === 'win32' ? p.toLowerCase() : p);
    if ((ctx.ownFiles ?? []).some((own) => { const rel = relative(fold(resolve(own)), fold(source)); return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel)); })) throw protectedPath(input.source);
    if (isSystemPath(source)) throw systemPath(input.source);
    const folder = ctx.files.resolve(input.folder);
    if (await ctx.files.exists(input.folder)) {
      throw new ToilError('INVALID_INPUT', `${forwardSlashes(folder)} already exists, and toil clones only into a new folder.`, { fix: 'Pass a folder that does not exist yet, or remove that one first.' });
    }
    const cloned = await runGit(ctx, { subcommand: 'clone', options: ['--quiet', '--no-recurse-submodules'], paths: [source, folder] });
    if (cloned.exitCode !== 0) {
      const said = cloned.stderr.trim().split(/\r?\n/).slice(-3).join(' ');
      throw new ToilError('INVALID_INPUT', `git couldn't clone ${forwardSlashes(input.source)}: ${said || `it exited with code ${cloned.exitCode}`}`, {
        fix: 'Check that the source is a git repository on this machine (its folder holds .git), then try again.',
      });
    }
    const head = execOutput('git rev-parse', await runGit(ctx, { subcommand: 'rev-parse', revisions: ['HEAD'], cwd: folder }));
    return { source: forwardSlashes(source), folder: forwardSlashes(folder), head: /^[0-9a-f]{40,64}$/.test(head) ? head : null };
  },
});

export const cloneCommands = [cloneCommand];
