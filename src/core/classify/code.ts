/**
 * Classification from the code behind an item (#692): the commits a local
 * clone's history ties to it, read from `toil git log --files`, and what they
 * say about the kind of work it was. Three pure steps:
 *
 * - `readCommits` takes `git log --files` output (its envelope, or its data,
 *   from one repository or several concatenated) and keeps only well-formed
 *   commits. It is data from someone else's repository: it decides nothing on
 *   its own and is fenced as data wherever an agent reads it.
 * - `linkCode` ties commits to items: an item's key in a commit's subject (a
 *   merge's subject carries the branch name, so a key in a branch counts), and
 *   the merge commit of a pull request linked to the item.
 * - `detectCode` reads what an item's commits changed: only lockfiles, CI and
 *   config is upkeep; conventional commit prefixes that agree say which kind;
 *   new source files point to new work. Each names the commits it read, so a
 *   person can check it, and maps to the scheme's own category or says nothing.
 *
 * No file, no network and no git here: the clone was read by the caller. The
 * commit history is the only paperwork in the building that was filed at the
 * time, by the people who did the work.
 */

import type { Change, WorkItem } from '../owi/types.js';
import type { Scheme } from './types.js';

export interface CodeFile {
  status: string;
  path: string;
}

/** One commit as `git log --files` prints it, with the repository it came from where the caller says. */
export interface CodeCommit {
  hash: string;
  message: string;
  date: string | null;
  repo: string | null;
  files: CodeFile[];
}

/** The code-reading signals, by the name a verdict's source carries (`signal:code-config`). */
export const CODE_SIGNALS = ['code-config', 'code-prefix', 'code-new-files'] as const;
export type CodeSignal = (typeof CODE_SIGNALS)[number];

/** Whether a verdict was decided from the code: one of the signals above. */
export const fromCode = (source: string): boolean => (CODE_SIGNALS as readonly string[]).some((s) => source === `signal:${s}`);

/** The most commits kept for one item, newest first; an item with more is a programme, not a ticket. */
export const MAX_COMMITS_PER_ITEM = 20;
/** The most commits read from one input: a history past this is cut, and the reader says so. */
export const MAX_COMMITS = 50_000;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const HASH = /^[0-9a-f]{7,64}$/i;

/**
 * Commits from `git log --files` output: its envelope (`{ ok, data }`), its `data` array, or an array of
 * either (several repositories). An entry may carry `repo`. Anything malformed is skipped and counted.
 */
export function readCommits(value: unknown): { commits: CodeCommit[]; skipped: number; cut: boolean } {
  const out: CodeCommit[] = [];
  let skipped = 0;
  let cut = false;
  const visit = (v: unknown, repo: string | null, depth: number): void => {
    if (depth > 3 || cut) return;
    if (Array.isArray(v)) {
      for (const e of v) visit(e, repo, depth + 1);
      return;
    }
    if (!isRecord(v)) {
      skipped++;
      return;
    }
    // An envelope, or `{ repo, commits }` from a caller that read several repositories.
    if ('data' in v && Array.isArray(v.data)) return visit(v.data, repo, depth + 1);
    if (Array.isArray(v.commits)) return visit(v.commits, typeof v.repo === 'string' ? v.repo : repo, depth + 1);
    if (typeof v.hash !== 'string' || !HASH.test(v.hash) || typeof v.message !== 'string') {
      skipped++;
      return;
    }
    if (out.length >= MAX_COMMITS) {
      cut = true;
      return;
    }
    const files = Array.isArray(v.files) ? v.files.filter((f): f is CodeFile => isRecord(f) && typeof f.path === 'string' && typeof f.status === 'string').map((f) => ({ status: f.status, path: f.path })) : [];
    out.push({ hash: v.hash.toLowerCase(), message: v.message, date: typeof v.date === 'string' ? v.date : null, repo: typeof v.repo === 'string' ? v.repo : repo, files });
  };
  visit(value, null, 0);
  return { commits: out, skipped, cut };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** How a commit's subject names an item, by the item's key: a tracker key, an Azure Boards mention, or a closing keyword on GitHub. */
function keyPattern(item: WorkItem): { re: RegExp; repo: string | null } | null {
  const key = item.source.key;
  // A Jira-style key: in a subject or a branch name a merge's subject carries (`SCRUM-12-retries`), any case.
  if (/^[A-Z][A-Z0-9_]*-\d+$/i.test(key)) return { re: new RegExp(`(?<![A-Za-z0-9])${escape(key)}(?!\\d)`, 'i'), repo: null };
  // Azure DevOps: the mention Azure Boards itself reads, AB#123.
  if (/^\d+$/.test(key) && item.source.area === 'ado') return { re: new RegExp(`\\bAB#${key}(?!\\d)`, 'i'), repo: null };
  // GitHub: a bare #41 is a pull request as often as an issue, so only a closing keyword, in a commit of that repository.
  const gh = /^([^/\s]+)\/([^#\s]+)#(\d+)$/.exec(key);
  if (gh) return { re: new RegExp(`\\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\\s+#${gh[3]}(?!\\d)`, 'i'), repo: gh[2]!.toLowerCase() };
  return null;
}

const repoMatches = (commit: CodeCommit, slug: string | null) => slug === null || (commit.repo !== null && commit.repo.toLowerCase().split('/').pop() === slug);

/**
 * The commits behind each item, newest first as the log lists them: those whose subject names the item's key, and the
 * merge commit of each pull request linked to it. Items with none are absent (nothing linked), never an empty list.
 */
export function linkCode(items: readonly WorkItem[], changes: readonly Change[], commits: readonly CodeCommit[]): Record<string, CodeCommit[]> {
  const out: Record<string, CodeCommit[]> = {};
  const byHash = new Map<string, CodeCommit>();
  for (const c of commits) if (!byHash.has(c.hash)) byHash.set(c.hash, c);
  const find = (hash: string): CodeCommit | undefined => {
    const h = hash.toLowerCase();
    const exact = byHash.get(h);
    if (exact) return exact;
    if (h.length < 7) return undefined;
    for (const [k, c] of byHash) if (k.startsWith(h) || h.startsWith(k)) return c;
    return undefined;
  };
  const merged = new Map<string, string[]>();
  for (const ch of changes) {
    if (!ch.mergeCommit) continue;
    for (const id of ch.workItems ?? []) merged.set(id, [...(merged.get(id) ?? []), ch.mergeCommit]);
  }
  for (const item of items) {
    const found = new Map<string, CodeCommit>();
    for (const hash of merged.get(item.id) ?? []) {
      const c = find(hash);
      if (c) found.set(c.hash, c);
    }
    const pattern = keyPattern(item);
    if (pattern) for (const c of commits) if (repoMatches(c, pattern.repo) && pattern.re.test(c.message)) found.set(c.hash, c);
    if (found.size === 0) continue;
    // In the log's own order (newest first), whichever way each was found.
    const order = new Map(commits.map((c, i) => [c.hash, i]));
    out[item.id] = [...found.values()].sort((a, b) => (order.get(a.hash) ?? 0) - (order.get(b.hash) ?? 0)).slice(0, MAX_COMMITS_PER_ITEM);
  }
  return out;
}

// What the files say ----------------------------------------------------------

const LOCKFILES = new Set(['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'gemfile.lock', 'cargo.lock', 'poetry.lock', 'pipfile.lock', 'composer.lock', 'go.sum', 'packages.lock.json', 'gradle.lockfile', 'flake.lock', 'mix.lock', 'pubspec.lock', 'podfile.lock', 'package.resolved', 'uv.lock']);
const MANIFESTS = new Set(['package.json', 'go.mod', 'requirements.txt', 'pipfile', 'pyproject.toml', 'gemfile', 'cargo.toml', 'composer.json', 'pom.xml', 'build.gradle', 'build.gradle.kts', 'gradle.properties', 'directory.packages.props', 'global.json', 'pubspec.yaml', 'podfile', '.nvmrc', '.node-version', '.python-version', '.tool-versions', '.ruby-version']);
const CI_FILES = new Set(['.gitlab-ci.yml', 'azure-pipelines.yml', 'jenkinsfile', 'bitbucket-pipelines.yml', '.travis.yml', 'appveyor.yml', 'renovate.json', '.renovaterc', '.renovaterc.json', 'codecov.yml', '.pre-commit-config.yaml']);
const CI_DIRS = ['.github/workflows/', '.github/actions/', '.circleci/', '.buildkite/', '.azure-pipelines/', '.gitlab/'];
const CONFIG_FILES = new Set(['.editorconfig', '.gitignore', '.gitattributes', '.npmrc', '.yarnrc', '.yarnrc.yml', '.prettierrc', '.prettierignore', '.eslintignore', '.dockerignore', '.browserslistrc', 'dependabot.yml', 'codeowners', '.mailmap']);
const CONFIG_PREFIX = /^(?:\.eslintrc|\.prettierrc|\.stylelintrc|\.babelrc|tsconfig|jsconfig|eslint\.config|prettier\.config|babel\.config|jest\.config|vitest\.config|\.markdownlint|\.golangci|\.rubocop|\.flake8|setup\.cfg|tox\.ini|\.pylintrc|\.swiftlint|\.clang-format|\.terraform-version|\.tflint)/;

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1).toLowerCase();

/** Whether a path is a lockfile, a dependency manifest, CI or tool config: what a change that keeps things running touches. */
export function isUpkeepPath(path: string): boolean {
  const p = path.replace(/\\/g, '/').toLowerCase();
  const name = baseName(p);
  return LOCKFILES.has(name) || name.endsWith('.lock') || MANIFESTS.has(name) || CI_FILES.has(name) || CI_DIRS.some((d) => p.startsWith(d) || p.includes(`/${d}`)) || CONFIG_FILES.has(name) || CONFIG_PREFIX.test(name);
}

const SOURCE_EXT = /\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|kts|scala|cs|fs|vb|rb|php|swift|m|mm|c|cc|cpp|h|hpp|ex|exs|erl|clj|dart|lua|sql|graphql|proto|vue|svelte)$/i;
const TEST_PATH = /(?:^|\/)(?:tests?|__tests__|spec|specs|e2e|fixtures?|testdata|mocks?|__mocks__)\//i;
const TEST_NAME = /(?:[._-](?:test|spec)s?\.[a-z]+$|^test_.*\.py$|_test\.go$|Tests?\.(?:cs|java|kt)$)/i;

/** Whether an added file is new source: code, outside tests, docs and config. */
export function isNewSource(file: CodeFile): boolean {
  if (file.status !== 'A') return false;
  const p = file.path.replace(/\\/g, '/');
  return SOURCE_EXT.test(p) && !TEST_PATH.test(p) && !TEST_NAME.test(baseName(p)) && !isUpkeepPath(p);
}

type Kind = 'upkeep' | 'fix' | 'feature';
/** A conventional commit's type, by the kind of work it says it is; types with no clear kind (refactor, perf, docs, test, style) say nothing. */
const PREFIX_KIND: Record<string, Kind> = { feat: 'feature', feature: 'feature', fix: 'fix', bugfix: 'fix', hotfix: 'fix', chore: 'upkeep', build: 'upkeep', ci: 'upkeep', deps: 'upkeep', revert: 'upkeep' };
const PREFIX = /^\s*([a-z]+)(?:\(([^)]*)\))?!?:\s/i;

/** The category a kind of work is in this scheme, by the built-in schemes' ids; none, and the code says nothing here. */
const CATEGORY_FOR: Record<Kind, readonly string[]> = { upkeep: ['ktlo', 'debt', 'productivity'], fix: ['ktlo', 'defect'], feature: ['feature', 'new'] };

const short = (c: CodeCommit) => c.hash.slice(0, 7);
const oneLine = (s: string, max: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
const listed = (paths: string[], max = 3) => `${paths.slice(0, max).join(', ')}${paths.length > max ? ` and ${paths.length - max} more` : ''}`;

export interface CodeHit {
  name: CodeSignal;
  category: string;
  reason: string;
}

/** What an item's commits say, in the order the verdict ranks them; null when they say nothing this scheme has a category for. */
export function detectCode(commits: readonly CodeCommit[], scheme: Pick<Scheme, 'categories'>): CodeHit | null {
  if (commits.length === 0) return null;
  const ids = new Set(scheme.categories.map((c) => c.id));
  const categoryOf = (kind: Kind) => CATEGORY_FOR[kind].find((id) => ids.has(id)) ?? null;
  const hashes = (cs: readonly CodeCommit[]) => cs.slice(0, 3).map(short).join(', ') + (cs.length > 3 ? ` and ${cs.length - 3} more` : '');

  const paths = [...new Set(commits.flatMap((c) => c.files.map((f) => f.path)))];
  if (paths.length > 0 && paths.every(isUpkeepPath)) {
    const category = categoryOf('upkeep');
    if (category) return { name: 'code-config', category, reason: `Its commits (${hashes(commits)}) change only lockfiles, CI and config: ${listed(paths)}.` };
  }

  const typed = commits.flatMap((c) => {
    const m = PREFIX.exec(c.message);
    const type = m?.[1]?.toLowerCase();
    // chore(deps), build(deps): dependency work whatever the type.
    const kind = type ? (/^deps?(?:-dev)?$/i.test(m?.[2] ?? '') ? 'upkeep' : PREFIX_KIND[type]) : undefined;
    return kind ? [{ c, kind }] : [];
  });
  const kinds = new Set(typed.map((t) => t.kind));
  if (kinds.size === 1) {
    const kind = typed[0]!.kind;
    const category = categoryOf(kind);
    const first = typed[0]!.c;
    if (category) return { name: 'code-prefix', category, reason: `Its commits say so: ${short(first)} "${oneLine(first.message, 80)}"${typed.length > 1 ? ` and ${typed.length - 1} more of the same kind` : ''}.` };
  }

  const added = paths.length ? commits.flatMap((c) => c.files.filter(isNewSource).map((f) => f.path)) : [];
  if (added.length > 0 && !kinds.has('fix') && !kinds.has('upkeep')) {
    const category = categoryOf('feature');
    if (category) return { name: 'code-new-files', category, reason: `Its commits (${hashes(commits)}) add new source files: ${listed([...new Set(added)])}.` };
  }
  return null;
}
