// @vitest-environment node
// A test, never shipped: it builds a scratch repository with the real git, as the person's own clone would be.
// eslint-disable-next-line no-restricted-imports
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execute as toil } from '@imagile-dev/toil/api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findGit } from '../../src/core/git.ts';
import { ClassifyService, type ClassifyAgents } from '../server/classify.ts';
import { CodeService } from '../server/code.ts';
import { codeTools, globRe, inside } from '../server/agents/code-tools.ts';
import type { ToolSpec } from '../server/agents/tools.ts';
import type { Execute, WorkItem } from '../src/toil.ts';

/**
 * Classify from the code (#692), on toil's own commands and the real git: Toil UI reads the history of the person's
 * clone, ties commits to items by key, makes a clone of its own for the AI agent, and gives the agent read-only tools
 * that can't leave that clone. The person's clone is only ever read.
 */

const execute = toil as unknown as Execute;
// Only to find git, as toil's own tests do.
// eslint-disable-next-line no-restricted-properties
const realGit = findGit({ env: process.env }).found;

let home = '';
let data = '';
let repo = '';

const git = (...args: string[]) =>
  execFileSync(realGit!, ['-c', 'user.name=Ada Lovelace', '-c', 'user.email=you@example.com', '-c', 'core.autocrlf=false', ...args], { cwd: repo, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: join(home, '.gitconfig'), HOME: home } });

function item(key: string, title = 'Some work', created = '2026-09-01T00:00:00Z'): WorkItem {
  return { owi: '0.2', id: `sample-jira:${key}`, source: { area: 'jira', connection: 'sample-jira', key, command: 'jira issue search' }, url: null, type: 'TASK', typeName: 'Task', title, body: null, labels: [], reporter: null, links: [], parent: null, children: [], native: {}, created, status: 'Done', statusCategory: 'DONE', assignee: null, estimate: null, updated: created, history: null } as unknown as WorkItem;
}

beforeEach(() => {
  home = realpathSync.native(mkdtempSync(join(tmpdir(), 'toil-ui-code-')));
  data = join(home, '.toil-ui');
  repo = join(home, 'src', 'shop');
  vi.stubEnv('HOME', home);
  vi.stubEnv('USERPROFILE', home);
  mkdirSync(repo, { recursive: true });
  writeFileSync(join(home, '.gitconfig'), '');
  mkdirSync(join(home, '.toil', 'projects'), { recursive: true });
  writeFileSync(join(home, '.toil', 'projects', 'team.json'), JSON.stringify({ name: 'team', repos: [{ name: 'shop', path: repo }, { name: 'web', remotes: ['https://github.com/imagile-dev/web.git'] }] }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(home, { recursive: true, force: true });
});

/** A dependency bump for SCRUM-1, a feature for SCRUM-2 on a merged branch, a tidy-up for SCRUM-4 that says nothing of its kind, and nothing for SCRUM-3. */
function history() {
  git('init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'package.json'), '{"name":"shop"}\n');
  writeFileSync(join(repo, 'package-lock.json'), '{}\n');
  mkdirSync(join(repo, 'src'));
  writeFileSync(join(repo, 'src', 'index.ts'), 'export const shop = 1;\n');
  git('add', '.');
  git('commit', '-q', '-m', 'Start the shop');
  writeFileSync(join(repo, 'package-lock.json'), '{"lockfileVersion":3}\n');
  git('commit', '-q', '-am', 'Bump undici (SCRUM-1)');
  git('checkout', '-q', '-b', 'SCRUM-2-basket');
  writeFileSync(join(repo, 'src', 'basket.ts'), 'export function basket() { return []; }\n');
  git('add', 'src/basket.ts');
  git('commit', '-q', '-m', 'Add the basket');
  git('checkout', '-q', 'main');
  git('merge', '-q', '--no-ff', '-m', "Merge branch 'SCRUM-2-basket'", 'SCRUM-2-basket');
  writeFileSync(join(repo, 'src', 'index.ts'), 'export const shop = 2;\n');
  git('commit', '-q', '-am', 'Tidy the shop (SCRUM-4)');
}

describe.skipIf(!realGit)('the code behind the work (skipped where git is not installed)', () => {
  it('reads the history of the person\'s clone and ties commits to items by key; a repository with only a remote says how to add it', async () => {
    history();
    const reading = await new CodeService({ execute, dataDir: data }).read('team', [item('SCRUM-1'), item('SCRUM-2'), item('SCRUM-3')], []);
    expect(Object.keys(reading.links!).sort()).toEqual(['sample-jira:SCRUM-1', 'sample-jira:SCRUM-2']);
    // SCRUM-4 wasn't asked about, so its commit ties to nothing here.
    expect(reading.links!['sample-jira:SCRUM-1']!.map((c) => c.message)).toEqual(['Bump undici (SCRUM-1)']);
    expect(reading.links!['sample-jira:SCRUM-2']!.map((c) => c.message)).toEqual(["Merge branch 'SCRUM-2-basket'"]);
    expect(reading.links!['sample-jira:SCRUM-2']![0]!.files).toEqual([{ status: 'A', path: 'src/basket.ts' }]);
    expect(reading.notes).toEqual([expect.stringContaining('web has no clone on this machine')]);
    expect(reading.notes[0]).toContain('toil projects add-repo team <folder>');
  });

  it("makes a clone of its own under the cache, keeps it while the person's clone stays put, and makes it again when it moves", async () => {
    history();
    writeFileSync(join(repo, 'uncommitted.txt'), 'only in the working copy\n');
    const code = new CodeService({ execute, dataDir: data });
    const first = await code.ownClones('team');
    expect(first.notes).toEqual([]);
    expect(first.clones).toEqual([{ repo: 'shop', root: join(data, 'cache', 'repos', 'team', 'shop'), head: expect.stringMatching(/^[0-9a-f]{40}$/) }]);
    expect(existsSync(join(first.clones[0]!.root, 'src', 'basket.ts'))).toBe(true);
    expect(existsSync(join(first.clones[0]!.root, 'uncommitted.txt'))).toBe(false);
    writeFileSync(join(first.clones[0]!.root, 'marker'), 'kept');
    expect((await code.ownClones('team')).clones[0]!.head).toBe(first.clones[0]!.head);
    expect(existsSync(join(first.clones[0]!.root, 'marker'))).toBe(true);
    git('commit', '-q', '--allow-empty', '-m', 'fix: later');
    const moved = await code.ownClones('team');
    expect(moved.clones[0]!.head).not.toBe(first.clones[0]!.head);
    expect(existsSync(join(first.clones[0]!.root, 'marker'))).toBe(false);
    // The person's clone was only read.
    expect(readFileSync(join(repo, 'uncommitted.txt'), 'utf8')).toBe('only in the working copy\n');
  });

  it('asks the agent with each item\'s commits in the prompt and read-only code tools over its own clone, and says which answers had code', async () => {
    history();
    let seen: { prompt: string; system: string; tools: ToolSpec[] } | null = null;
    const agents: ClassifyAgents = {
      list: async () => [{ name: 'scripted', label: 'Scripted', ready: true, problem: null }],
      run: async ({ prompt, system, tools }) => {
        seen = { prompt, system, tools: tools ?? [] };
        return { text: JSON.stringify([{ id: 'sample-jira:SCRUM-4', category: 'ktlo', reason: 'Its commit only edits src/index.ts.' }, { id: 'sample-jira:SCRUM-3', category: 'unsure', reason: 'No code, and the ticket says little.' }]), by: 'Scripted' };
      },
    };
    // SCRUM-2's new file settles it from the code before anyone asks; SCRUM-4's commit says nothing of its kind.
    const items = [item('SCRUM-2', 'Basket'), item('SCRUM-4', 'Tidy'), item('SCRUM-3', 'Vague')];
    const s = new ClassifyService({ execute, dataDir: data, agents, code: new CodeService({ execute, dataDir: data }), synced: () => ({ items, changes: [] }) });
    const got = await s.ask('team', items, undefined, new AbortController().signal);
    expect(got.withCode).toEqual(['sample-jira:SCRUM-4']);
    expect(seen!.prompt).toContain('Tidy the shop (SCRUM-4)');
    expect(seen!.prompt).toContain('M src/index.ts');
    expect(seen!.prompt).toContain('code: none linked');
    expect(seen!.prompt).not.toContain('SCRUM-2');
    expect(seen!.system).toContain('read-only tools');
    expect(seen!.tools.map((t) => t.name)).toEqual(['code_files', 'code_read', 'code_search', 'code_commits']);
    const read = seen!.tools.find((t) => t.name === 'code_read')!;
    expect(await read.run({ path: 'src/basket.ts' })).toMatchObject({ repo: 'shop', lines: ['1: export function basket() { return []; }'] });
    expect(await read.run({ path: '../../.toil/projects/team.json' })).toEqual({ error: expect.stringContaining('outside the repository') });
    // The staged commits file is gone once the question is answered.
    expect(existsSync(join(data, 'classify')) ? readdirSync(join(data, 'classify')).filter((n) => n.startsWith('commits-')) : []).toEqual([]);
    // The ledger the page reads carries the same links.
    const view = await s.ledger('team');
    expect(Object.keys(view.code!.links).sort()).toEqual(['sample-jira:SCRUM-2', 'sample-jira:SCRUM-4']);
    expect(view.code!.repos).toEqual([{ repo: 'shop', commits: 5, problem: null }, { repo: 'web', commits: null, problem: expect.stringContaining('no clone') }]);
  });
});

describe('the code tools stay inside the clone', () => {
  it('refuses an absolute path, a way out by .., a symlink out, and git\'s own folder', () => {
    const root = join(home, 'clone');
    mkdirSync(join(root, '.git'), { recursive: true });
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'src', 'a.ts'), 'a\n');
    writeFileSync(join(root, '.git', 'config'), '[core]\n');
    writeFileSync(join(home, 'secret.txt'), 'no\n');
    expect(inside(root, 'src/a.ts')).toMatchObject({ rel: 'src/a.ts' });
    expect(inside(root, join(home, 'secret.txt'))).toEqual({ error: expect.stringContaining('absolute path') });
    expect(inside(root, '../secret.txt')).toEqual({ error: expect.stringContaining('outside the repository') });
    expect(inside(root, '.git/config')).toEqual({ error: expect.stringContaining("git's own folder") });
    try {
      symlinkSync(join(home, 'secret.txt'), join(root, 'src', 'out.txt'));
      expect(inside(root, 'src/out.txt')).toEqual({ error: expect.stringContaining('outside the repository') });
    } catch (e) {
      // Windows without the right to make symlinks: nothing to follow.
      if ((e as NodeJS.ErrnoException).code !== 'EPERM') throw e;
    }
  });

  it('lists, searches and reads only the clone, and never writes: no tool takes content to write', async () => {
    const root = join(home, 'clone');
    mkdirSync(join(root, 'src'), { recursive: true });
    mkdirSync(join(root, 'node_modules', 'dep'), { recursive: true });
    writeFileSync(join(root, 'src', 'a.ts'), 'export const retry = 3;\n');
    writeFileSync(join(root, 'node_modules', 'dep', 'index.js'), 'retry\n');
    const tools = codeTools([{ repo: 'shop', root, head: null }]);
    const by = (n: string) => tools.find((t) => t.name === n)!;
    expect(await by('code_files').run({ glob: '*.ts' })).toEqual({ repo: 'shop', files: ['src/a.ts'], total: 1, cut: false });
    expect(await by('code_search').run({ pattern: 'retry' })).toEqual({ repo: 'shop', matches: [{ path: 'src/a.ts', line: 1, text: 'export const retry = 3;' }], cut: false });
    expect(await by('code_read').run({ repo: 'other', path: 'src/a.ts' })).toEqual({ error: expect.stringContaining('no repository other') });
    for (const t of tools) expect(Object.keys(t.inputSchema.properties)).not.toEqual(expect.arrayContaining(['content']));
  });

  it('has no tools at all without a clone', () => {
    expect(codeTools([])).toEqual([]);
  });

  it('reads globs the way most tools do', () => {
    expect(globRe('*.ts').test('src/deep/a.ts')).toBe(true);
    expect(globRe('src/*.ts').test('src/deep/a.ts')).toBe(false);
    expect(globRe('src/**/*.ts').test('src/deep/a.ts')).toBe(true);
    expect(globRe('src/**/*.ts').test('src/a.ts')).toBe(true);
  });
});
