import { z } from 'zod';
import { ToilError } from '../../../core/errors.js';
import { allowWriteField } from '../../../core/run.js';
import { adoArea } from '../area.js';
import { IN_PROJECT, IN_REPO, adoc, connectionData, cursorField, enc, exampleCursor, headerPages, limitField, pageOf, pageOptions, projectPath, repoPath } from './client.js';

/**
 * The organization-level reads: who the token belongs to, the projects, and
 * the git repositories in one. The organization itself is the connection, so
 * there is nothing to list above it, which is the first org chart to say so.
 */

const at = { project: 'Imagile' };
// Both group inputs, set on one example of each command so the parity suite covers them; a command that doesn't use one ignores it.
const inRepo = { ...at, repo: 'imagile-api' };

export const whoamiCommand = adoArea.command({
  path: ['ado', 'whoami'],
  description: 'Show the authenticated user',
  toolDescription: "Returns the organization's connectionData for the token: the authenticated user (id, display name), the instance and the deployment. authenticatedUser.id is the identity id the vote commands use.",
  input: z.object({}),
  writes: false,
  examples: [{}, inRepo],
  run: (_input, ctx) => connectionData(ctx),
});

export const projectListCommand = adoArea.command({
  path: ['ado', 'project', 'list'],
  description: 'List projects in the organization',
  toolDescription: 'Lists every project in the organization (id, name, state, visibility), following continuation tokens to the end. With limit, returns at most that many; pass meta.page.nextCursor as cursor for the next page.',
  input: z.object({ limit: limitField('projects'), cursor: cursorField }),
  writes: false,
  options: pageOptions('projects'),
  examples: [{}, { ...inRepo, limit: 1 }, { limit: 1, cursor: exampleCursor('abc12345') }],
  run: (input, ctx) => headerPages(ctx, '/_apis/projects', {}, 'Azure DevOps projects', pageOf(input)),
});

export const projectGetCommand = adoArea.command({
  path: ['ado', 'project', 'get'],
  description: 'Get a project by name',
  toolDescription: 'Returns one project in the organization by name or id.',
  input: z.object({ name: z.string().min(1).describe('Project name or id') }),
  writes: false,
  args: [{ name: 'name', field: 'name', description: 'Project name (Services also takes an id)' }],
  examples: [{ name: 'Imagile' }, { ...inRepo, name: 'Imagile' }],
  run: (input, ctx) => adoc(ctx, `/_apis/projects/${enc(input.name)}`),
});

export const repoListCommand = adoArea.command({
  path: ['ado', 'repo', 'list'],
  description: 'List git repositories in the project',
  toolDescription: 'Lists the git repositories in the project (id, name, default branch, urls). The API returns them in one answer. Needs no repo.',
  input: z.object({}),
  writes: false,
  context: IN_PROJECT,
  examples: [at, inRepo],
  run: async (_input, ctx) => (await adoc<{ value?: unknown[] }>(ctx, `${projectPath(ctx)}/_apis/git/repositories`)).value ?? [],
});

export const repoGetCommand = adoArea.command({
  path: ['ado', 'repo', 'get'],
  description: 'Get a repository',
  toolDescription: 'Returns the repository (id, name, default branch, project, urls).',
  input: z.object({}),
  writes: false,
  context: IN_REPO,
  examples: [inRepo],
  run: (_input, ctx) => adoc(ctx, repoPath(ctx)),
});

interface Project {
  id: string;
}

// The same path, flag and words as Server's recorded command. Services wants the project's id in the body as well as its name in the path.
export const repoCreateCommand = adoArea.command({
  path: ['ado', 'repo', 'create'],
  description: 'Create a new git repository in the project',
  toolDescription: 'Creates an empty git repository in the project and returns it. Needs no repo.',
  input: z.object({ name: z.string().describe('Repository name'), ...allowWriteField }),
  writes: true,
  context: IN_PROJECT,
  options: [{ flags: '--name <name>', field: 'name', description: 'Repository name' }],
  examples: [{ ...at, name: 'imagile-new', allowWrite: true }],
  run: async (input, ctx) => {
    const project = await adoc<Project>(ctx, `/_apis/projects/${enc(ctx.context.project!)}`);
    return adoc(ctx, `${projectPath(ctx)}/_apis/git/repositories`, { method: 'POST', json: { name: input.name, project: { id: project.id } } });
  },
});

/** A ref as the items API's versionDescriptor takes it: a full commit id, refs/tags/<name>, refs/heads/<name>, or a branch name. */
export function versionOf(ref: string): { 'versionDescriptor.version': string; 'versionDescriptor.versionType': 'commit' | 'tag' | 'branch' } {
  if (/^[0-9a-f]{40}$/i.test(ref)) return { 'versionDescriptor.version': ref, 'versionDescriptor.versionType': 'commit' };
  if (ref.startsWith('refs/tags/')) return { 'versionDescriptor.version': ref.slice('refs/tags/'.length), 'versionDescriptor.versionType': 'tag' };
  return { 'versionDescriptor.version': ref.replace(/^refs\/heads\//, ''), 'versionDescriptor.versionType': 'branch' };
}

interface GitItem {
  objectId?: string;
  gitObjectType?: string;
  commitId?: string;
  path?: string;
  content?: string;
  contentMetadata?: { isBinary?: boolean };
}

const REF = 'A branch, refs/tags/<tag>, or a full commit id (default: the default branch)';

export const repoFileCommand = adoArea.command({
  path: ['ado', 'repo', 'file'],
  description: 'Read one file from a repository',
  toolDescription:
    "Reads one file from the repository at ref (a branch name, refs/heads/<branch>, refs/tags/<tag> or a full 40-character commit id; the default branch without it). Returns { path, commitId, objectId, content }: content is the file's text, and commitId the commit it was read at. A binary file's content is null, with an ADO_FILE_BINARY warning. A folder is refused: name a file.",
  input: z.object({
    path: z.string().min(1).describe("The file's path in the repository, such as CLAUDE.md or src/app.ts"),
    ref: z.string().min(1).optional().describe(REF),
  }),
  writes: false,
  context: IN_REPO,
  args: [{ name: 'path', field: 'path', description: "The file's path in the repository" }],
  options: [{ flags: '--ref <ref>', field: 'ref', description: REF }],
  examples: [
    { ...inRepo, path: 'README.md' },
    { ...inRepo, path: '/README.md', ref: 'abc12345def67890abc12345def67890abc12345' },
    { ...inRepo, path: 'src/app.ts', ref: 'refs/tags/v1.0' },
  ],
  run: async (input, ctx) => {
    const parts = input.path.replace(/^\/+/, '').split('/');
    if (parts.some((part) => part === '' || part === '.' || part === '..')) {
      throw new ToilError('INVALID_INPUT', `"${input.path}" isn't a file path in the repository.`, { fix: 'Name the file from the repository root, with no . or .. parts: src/app.ts.' });
    }
    const path = `/${parts.join('/')}`;
    const items = `${repoPath(ctx)}/items`;
    // What it is first, then its text at the commit that answer named, so the two reads can't straddle a push.
    const meta = await adoc<GitItem>(ctx, items, { query: { path, includeContentMetadata: 'true', $format: 'json', ...(input.ref ? versionOf(input.ref) : {}) } });
    if (meta.gitObjectType !== 'blob') {
      throw new ToilError('INVALID_INPUT', `${path} in ${ctx.context.repo} is ${meta.gitObjectType === 'tree' ? 'a folder' : `a ${meta.gitObjectType ?? 'thing'}`}, not a file.`, { fix: 'Name a file in it: ado repo file <folder>/<file>.' });
    }
    const base = { path: meta.path ?? path, commitId: meta.commitId ?? null, objectId: meta.objectId ?? null };
    if (meta.contentMetadata?.isBinary === true) {
      ctx.warn({ code: 'ADO_FILE_BINARY', message: `${path} is a binary file, so content is null.` });
      return { ...base, content: null };
    }
    const at = meta.commitId ? versionOf(meta.commitId) : input.ref ? versionOf(input.ref) : {};
    const file = await adoc<GitItem>(ctx, items, { query: { path, includeContent: 'true', $format: 'json', ...at } });
    return { ...base, content: file.content ?? null };
  },
});

export const repoCommands = [whoamiCommand, projectListCommand, projectGetCommand, repoListCommand, repoGetCommand, repoCreateCommand, repoFileCommand];
