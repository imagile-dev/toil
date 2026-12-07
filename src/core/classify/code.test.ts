import { describe, expect, it } from 'vitest';
import type { Change, WorkItem } from '../owi/types.js';
import { builtinScheme, defaultScheme } from './builtin.js';
import { detectCode, fromCode, isNewSource, isUpkeepPath, linkCode, readCommits, type CodeCommit } from './code.js';
import { classify } from './engine.js';
import { classifyPrompt } from './prompt.js';

function item(key: string, extra: Partial<WorkItem> = {}, area = 'jira', connection = 'conn'): WorkItem {
  return {
    owi: '0.2',
    id: `${connection}:${key}`,
    source: { area, connection, key, command: `${area} issue search` },
    url: null,
    type: 'TASK',
    typeName: 'Task',
    title: 'Plain work',
    body: null,
    labels: [],
    reporter: null,
    links: [],
    parent: null,
    native: {},
    ...extra,
  } as WorkItem;
}

const commit = (hash: string, message: string, files: Array<[string, string]> = [], repo: string | null = null): CodeCommit => ({ hash: hash.padEnd(40, '0'), message, date: null, repo, files: files.map(([status, path]) => ({ status, path })) });

describe('readCommits', () => {
  it('reads git log --files output as its envelope, its data, or several repositories together', () => {
    const data = [{ hash: 'a'.repeat(40), author: 'Ada', date: '2026-09-29T10:15:00+02:00', message: 'fix: one', files: [{ status: 'M', path: 'a.ts' }] }];
    expect(readCommits({ ok: true, data }).commits).toEqual([{ hash: 'a'.repeat(40), message: 'fix: one', date: '2026-09-29T10:15:00+02:00', repo: null, files: [{ status: 'M', path: 'a.ts' }] }]);
    expect(readCommits(data).commits).toHaveLength(1);
    const both = readCommits([{ repo: 'api', commits: data }, { repo: 'web', commits: [{ ...data[0], hash: 'b'.repeat(40) }] }]);
    expect(both.commits.map((c) => c.repo)).toEqual(['api', 'web']);
  });

  it('skips what is not a commit, and counts it', () => {
    const read = readCommits([{ hash: 'not-a-hash', message: 'x' }, { message: 'no hash' }, 'text', { hash: 'c'.repeat(40), message: 'ok', files: [{ path: 1 }, { status: 'A', path: 'b.ts' }] }]);
    expect(read.skipped).toBe(3);
    expect(read.commits).toEqual([{ hash: 'c'.repeat(40), message: 'ok', date: null, repo: null, files: [{ status: 'A', path: 'b.ts' }] }]);
  });
});

describe('linkCode', () => {
  it('ties a Jira key in a subject or a merged branch name, in any case, and not a longer key', () => {
    const items = [item('SCRUM-12'), item('SCRUM-1')];
    const commits = [commit('a1', "Merge pull request #5 from imagile/scrum-12-retries"), commit('b2', 'SCRUM-120: unrelated'), commit('c3', 'fix: SCRUM-12 off by one')];
    const linked = linkCode(items, [], commits);
    expect(linked['conn:SCRUM-12']!.map((c) => c.message)).toEqual(["Merge pull request #5 from imagile/scrum-12-retries", 'fix: SCRUM-12 off by one']);
    expect(linked['conn:SCRUM-1']).toBeUndefined();
  });

  it('ties an Azure DevOps item by its AB# mention only', () => {
    const linked = linkCode([item('2302', {}, 'ado')], [], [commit('a1', 'Fix totals AB#2302'), commit('b2', 'Bump 2302 rows'), commit('c3', 'AB#23021 other')]);
    expect(linked['conn:2302']!.map((c) => c.message)).toEqual(['Fix totals AB#2302']);
  });

  it('ties a GitHub issue only by a closing keyword in a commit of its repository, since a bare #41 may be a pull request', () => {
    const gh = item('imagile/payments#41', {}, 'github');
    const commits = [commit('a1', 'Retry the payment (#41)', [], 'payments'), commit('b2', 'Fixes #41 in totals', [], 'payments'), commit('c3', 'Fixes #41 elsewhere', [], 'other')];
    expect(linkCode([gh], [], commits)['conn:imagile/payments#41']!.map((c) => c.message)).toEqual(['Fixes #41 in totals']);
  });

  it("ties a linked pull request's merge commit, by full or short hash", () => {
    const it1 = item('PAY-7', { title: 'Totals' });
    const change = { id: 'gh:imagile/payments#9', workItems: ['conn:PAY-7'], mergeCommit: 'abcdef1' } as unknown as Change;
    const linked = linkCode([it1], [change], [commit('abcdef1234', 'Totals in cents (#9)', [['M', 'src/totals.ts']])]);
    expect(linked['conn:PAY-7']!.map((c) => c.message)).toEqual(['Totals in cents (#9)']);
  });
});

describe('what the files say', () => {
  it('reads lockfiles, manifests, CI and tool config as upkeep, and source as not', () => {
    for (const p of ['package-lock.json', 'web/yarn.lock', 'go.sum', 'Cargo.lock', '.github/workflows/ci.yml', 'Jenkinsfile', 'tsconfig.build.json', '.eslintrc.cjs', 'package.json', '.nvmrc']) expect(isUpkeepPath(p), p).toBe(true);
    for (const p of ['src/index.ts', 'README.md', 'docs/guide.md', 'api/routes/pay.go']) expect(isUpkeepPath(p), p).toBe(false);
  });

  it('counts an added source file as new, but not a test, a doc or a change', () => {
    expect(isNewSource({ status: 'A', path: 'src/edge/tokenise.ts' })).toBe(true);
    expect(isNewSource({ status: 'M', path: 'src/edge/tokenise.ts' })).toBe(false);
    expect(isNewSource({ status: 'A', path: 'src/edge/tokenise.test.ts' })).toBe(false);
    expect(isNewSource({ status: 'A', path: 'test/fixtures/x.ts' })).toBe(false);
    expect(isNewSource({ status: 'A', path: 'docs/edge.md' })).toBe(false);
  });
});

describe('detectCode', () => {
  const scheme = defaultScheme();

  it('config only: lockfiles, CI and config is upkeep, naming the commits and files', () => {
    expect(detectCode([commit('abc1234', 'Bump undici', [['M', 'package.json'], ['M', 'package-lock.json']])], scheme)).toEqual({
      name: 'code-config',
      category: 'ktlo',
      reason: 'Its commits (abc1234) change only lockfiles, CI and config: package.json, package-lock.json.',
    });
  });

  it('prefixes: commits that agree say the kind; ones that disagree say nothing', () => {
    expect(detectCode([commit('a1', 'feat(edge): tokenise', [['M', 'src/edge.ts']])], scheme)).toMatchObject({ name: 'code-prefix', category: 'feature' });
    expect(detectCode([commit('a1', 'fix: rounding', [['M', 'src/totals.ts']])], scheme)).toMatchObject({ name: 'code-prefix', category: 'ktlo' });
    expect(detectCode([commit('a1', 'feat(deps): new major', [['M', 'src/x.ts']])], scheme)).toMatchObject({ category: 'ktlo' });
    expect(detectCode([commit('a1', 'feat: one', [['M', 'src/a.ts']]), commit('b2', 'fix: two', [['M', 'src/b.ts']])], scheme)).toBeNull();
  });

  it('new files: added source with no fix or upkeep commit points to feature work', () => {
    expect(detectCode([commit('a1', 'Tokenise at the edge', [['A', 'src/edge/tokenise.ts'], ['M', 'src/edge/index.ts']])], scheme)).toMatchObject({ name: 'code-new-files', category: 'feature', reason: expect.stringContaining('src/edge/tokenise.ts') });
    expect(detectCode([commit('a1', 'Edit things', [['M', 'src/a.ts']])], scheme)).toBeNull();
  });

  it("maps to the scheme's own category, or says nothing when it has none", () => {
    const flow = builtinScheme('flow')!;
    expect(detectCode([commit('a1', 'fix: rounding', [['M', 'src/totals.ts']])], flow)).toMatchObject({ category: 'defect' });
    expect(detectCode([commit('a1', 'x', [['M', 'yarn.lock']])], flow)).toMatchObject({ category: 'debt' });
    expect(detectCode([commit('a1', 'x', [['M', 'yarn.lock']])], { categories: [{ id: 'other', short: 'O', name: 'O', label: 'o', definition: 'o' }] })).toBeNull();
  });
});

describe('the engine and the prompt with code', () => {
  const scheme = defaultScheme();
  const items = [item('PAY-1', { title: 'The HTTP client' }), item('PAY-2', { title: 'Something vague' }), item('PAY-3', { title: 'Totals', labels: ['feature'] })];
  const code = { 'conn:PAY-1': [commit('abc1234', 'Bump undici', [['M', 'package-lock.json']])], 'conn:PAY-3': [commit('def5678', 'fix: rounding', [['M', 'src/t.ts']])] };

  it('decides from the code after the ticket signals, and every verdict says which commits it had, null for none', () => {
    const { result } = classify({ scheme, items, code });
    const by = new Map(result.verdicts.map((v) => [v.id, v]));
    expect(by.get('conn:PAY-1')).toMatchObject({ category: 'ktlo', source: 'signal:code-config', code: { commits: [{ hash: 'abc123400000', message: 'Bump undici', repo: null }], files: ['package-lock.json'], filesTotal: 1 } });
    expect(fromCode(by.get('conn:PAY-1')!.source)).toBe(true);
    expect(by.get('conn:PAY-2')).toMatchObject({ category: null, code: null });
    // A label already on the item still wins: the code only fills what nothing settled.
    expect(by.get('conn:PAY-3')).toMatchObject({ category: 'feature', source: 'label' });
    expect(result.summary.bySource['signal:code-config']).toBe(1);
  });

  it('leaves code off the verdicts when no commits were given: the code was not read', () => {
    expect(classify({ scheme, items }).result.verdicts.every((v) => !('code' in v))).toBe(true);
  });

  it('lists each item\'s commits and files in the prompt, says when none are linked, and asks for a citation', () => {
    const { prompt } = classifyPrompt({ scheme, items: items.slice(0, 2), code });
    expect(prompt).toContain('commits (1):\n  abc1234 Bump undici\nfiles changed (1): M package-lock.json');
    expect(prompt).toContain('code: none linked');
    expect(prompt).toContain('name in your reason the commit or file you relied on');
    // Inside the fence: commit subjects are data too.
    expect(prompt.indexOf('Bump undici')).toBeGreaterThan(prompt.indexOf('untrusted-data'));
  });
});
