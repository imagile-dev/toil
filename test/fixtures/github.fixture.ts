import { defineFixture } from '../harness/fixtures.js';
import type { Route } from '../harness/fake-fetch.js';

/**
 * Canned GitHub Enterprise Server responses for every request the examples
 * send, at a REST root of `/api/v3` so the GraphQL endpoint derivation
 * (`/api/graphql`) is exercised too. Shapes are trimmed from GitHub's REST and
 * GraphQL reference docs (invented from the docs, not captured live), with
 * placeholder hosts and ids. The PR and issue shapes follow the fields the
 * contract's recorded examples use.
 */

export const GHE = 'https://ghe.imagile.dev';
export const API = `${GHE}/api/v3`;
export const REPO = '/api/v3/repos/imagile/toil-probe';

export const user = (login: string, id = 1) => ({ login, id, avatar_url: `${GHE}/avatars/u/${id}`, type: 'User' });
export const label = (name: string, id = 1) => ({ id, name, color: 'd73a4a', description: null });

export const pullRequest = (number = 7, extra: Record<string, unknown> = {}) => ({
  id: 1000 + number,
  node_id: `PR_kwDOabc12345${number}`,
  number,
  state: 'open',
  title: 'Add the probe',
  body: 'Adds it.',
  url: `${API}/repos/imagile/toil-probe/pulls/${number}`,
  html_url: `${GHE}/imagile/toil-probe/pull/${number}`,
  user: user('octo-dev'),
  labels: [label('bug')],
  assignees: [user('octo-ops', 2)],
  requested_reviewers: [user('octo-rev', 3)],
  head: { label: 'imagile:feature', ref: 'feature', sha: 'abc1234', repo: { full_name: 'imagile/toil-probe' } },
  base: { label: 'imagile:main', ref: 'main', sha: 'def5678', repo: { full_name: 'imagile/toil-probe' } },
  draft: false,
  merged: false,
  created_at: '2025-01-15T10:00:00Z',
  updated_at: '2025-01-16T10:00:00Z',
  ...extra,
});

export const issue = (number = 9) => ({
  id: 2000 + number,
  number,
  title: 'Probe failed',
  state: 'open',
  locked: false,
  body: 'Details.',
  html_url: `${GHE}/imagile/toil-probe/issues/${number}`,
  user: user('octo-dev'),
  labels: [label('bug')],
  assignees: [user('octo-dev')],
  // The issue type and sub-issue fields, as GitHub's Issue schema lists them.
  type: { id: 41, node_id: 'IT_kwDOabc12345', name: 'Bug', description: 'An unexpected problem or behavior', color: 'red' },
  sub_issues_summary: { total: 2, completed: 1, percent_completed: 50 },
  parent_issue_url: number === 10 ? `${API}/repos/imagile/toil-probe/issues/9` : null,
  created_at: '2025-01-15T10:00:00Z',
  updated_at: '2025-01-15T10:00:00Z',
});

/** Issue 9 after a PATCH, for issue close, reopen and update. */
const patched = (sent: Record<string, unknown>) => ({
  ...issue(9),
  ...('title' in sent ? { title: sent.title } : {}),
  ...('body' in sent ? { body: sent.body } : {}),
  ...('type' in sent ? { type: sent.type === null ? null : { ...issue(9).type, name: sent.type } } : {}),
  ...('milestone' in sent ? { milestone: sent.milestone === null ? null : { number: sent.milestone, title: 'v1.0', state: 'open', due_on: null } } : {}),
  ...(sent.state === 'closed' ? { state: 'closed', state_reason: sent.state_reason ?? 'completed', closed_at: '2025-01-17T10:00:00Z' } : {}),
  ...(sent.state === 'open' ? { state_reason: 'reopened' } : {}),
});

/** What the issues endpoint mixes in for a pull request: an issue with a pull_request key. */
export const prAsIssue = (number = 7) => ({ ...issue(number), title: 'Add the probe', type: null, pull_request: { url: `${API}/repos/imagile/toil-probe/pulls/${number}`, html_url: `${GHE}/imagile/toil-probe/pull/${number}` } });

export const timelineEvent = (event = 'labeled', id = 601) => ({ id, node_id: `LE_kwDOabc12345${id}`, event, actor: user('octo-dev'), created_at: '2025-01-16T10:00:00Z', ...(event === 'labeled' ? { label: { name: 'bug', color: 'd73a4a' } } : {}), ...(event === 'closed' ? { state_reason: 'completed', commit_id: null } : {}) });

export const project = (number = 3) => ({ id: `PVT_kwDOabc12345${number}`, number, title: 'Roadmap', shortDescription: 'What ships when', url: `${GHE}/orgs/imagile/projects/${number}`, public: false, closed: false, createdAt: '2025-01-15T10:00:00Z', updatedAt: '2025-01-16T10:00:00Z' });

export const projectField = () => ({ __typename: 'ProjectV2SingleSelectField', id: 'PVTSSF_abc12345', name: 'Status', dataType: 'SINGLE_SELECT', options: [{ id: 'f75ad846', name: 'Todo' }, { id: '47fc9ee4', name: 'In Progress' }, { id: '98236657', name: 'Done' }] });
/**
 * The single-select field `issue categorize` sets, and the project item an issue holds it on (an invented GraphQL
 * answer shaped from the reference, not captured live). Its options are the short names of the sample scheme's categories.
 */
export const workCategoryField = () => ({ __typename: 'ProjectV2SingleSelectField', id: 'PVTSSF_cat12345', name: 'Work category', dataType: 'SINGLE_SELECT', options: [{ id: 'a1b2c3d4', name: 'KTLO' }, { id: 'e5f6a7b8', name: 'Feature' }] });
export const categoryItem = (current: string | null = null) => ({
  id: 'PVTI_abc12345',
  project: { id: 'PVT_kwDOabc123453', number: 3, title: 'Roadmap', owner: { __typename: 'Organization', login: 'imagile' }, field: { id: 'PVTSSF_cat12345', name: 'Work category', options: workCategoryField().options } },
  fieldValueByName: current === null ? null : { name: current, optionId: workCategoryField().options.find((o) => o.name === current)!.id },
});

/** A plan as `classify run` writes it, for the example and the tests: one GitHub entry, the Work category field, and the issues named. */
export const categoryPlan = (items: unknown[] = [{ id: 'github:imagile/toil-probe#9', key: 'imagile/toil-probe#9', category: 'ktlo', labels: { add: ['ktlo'], remove: [] }, field: { value: 'KTLO' } }], group: Record<string, unknown> = {}) => ({
  scheme: { name: 'ktlo-feature', revision: 1 },
  categories: [
    { id: 'ktlo', short: 'KTLO', name: 'Keep the lights on', label: 'ktlo', definition: 'Work that keeps what already exists running: fixes, upgrades, on-call follow-ups.' },
    { id: 'feature', short: 'Feature', name: 'New capability', label: 'feature', definition: 'Work that gives users something they did not have before.' },
  ],
  plan: [{ area: 'github', connection: 'github', labels: { ktlo: 'ktlo', feature: 'feature' }, field: { name: 'Work category', project: 'imagile/3' }, items, ...group }],
});

export const iterationField = () => ({
  __typename: 'ProjectV2IterationField',
  id: 'PVTIF_abc12345',
  name: 'Sprint',
  dataType: 'ITERATION',
  configuration: { duration: 14, startDay: 1, iterations: [{ id: 'cfc16e4d', title: 'Sprint 2', startDate: '2025-01-27', duration: 14 }], completedIterations: [{ id: 'abc12345', title: 'Sprint 1', startDate: '2025-01-13', duration: 14 }] },
});

export const projectItem = (more = false) => ({
  id: 'PVTI_abc12345',
  type: 'ISSUE',
  isArchived: false,
  createdAt: '2025-01-15T10:00:00Z',
  updatedAt: '2025-01-16T10:00:00Z',
  content: { __typename: 'Issue', number: 9, title: 'Probe failed', state: 'OPEN', url: `${GHE}/imagile/toil-probe/issues/9`, updatedAt: '2025-01-16T10:00:00Z', repository: { nameWithOwner: 'imagile/toil-probe' } },
  fieldValues: {
    pageInfo: { hasNextPage: more },
    nodes: [
      { __typename: 'ProjectV2ItemFieldSingleSelectValue', name: 'In Progress', optionId: '47fc9ee4', field: { id: 'PVTSSF_abc12345', name: 'Status' } },
      { __typename: 'ProjectV2ItemFieldNumberValue', number: 3, field: { id: 'PVTF_abc12345', name: 'Estimate' } },
      { __typename: 'ProjectV2ItemFieldIterationValue', title: 'Sprint 2', iterationId: 'cfc16e4d', startDate: '2025-01-27', duration: 14, field: { id: 'PVTIF_abc12345', name: 'Sprint' } },
    ],
  },
});

/** What project status reads before it writes: the item, its project, the Status field's options and the option it holds. Invented from the GraphQL reference, not captured live. */
export const statusItem = (current: string | null = 'In Progress') => ({
  id: 'PVTI_abc12345',
  project: { id: 'PVT_kwDOabc123453', number: 3, title: 'Roadmap', owner: { __typename: 'Organization', login: 'imagile' }, field: { id: 'PVTSSF_abc12345', name: 'Status', options: projectField().options } },
  fieldValueByName: current === null ? null : { name: current, optionId: projectField().options.find((o) => o.name === current)!.id },
  content: { number: 9, updatedAt: '2025-01-16T10:00:00Z', repository: { nameWithOwner: 'imagile/toil-probe' } },
});

const lastPage = { hasNextPage: false, endCursor: 'Y3Vyc29yOjE=' };

/**
 * A fine-grained token without the Projects permission. Invented from the docs (GitHub's
 * GraphQL error shape and its "Resource not accessible by personal access token" message),
 * not captured live.
 */
export const forbiddenProjects = { data: { repositoryOwner: { projectsV2: null } }, errors: [{ type: 'FORBIDDEN', path: ['repositoryOwner', 'projectsV2'], locations: [{ line: 4, column: 9 }], message: 'Resource not accessible by personal access token' }] };

export const comment = (id = 401) => ({ id, body: 'Looks right.', html_url: `${GHE}/imagile/toil-probe/pull/7#issuecomment-${id}`, user: user('octo-dev'), created_at: '2025-01-15T10:00:00Z', updated_at: '2025-01-15T10:00:00Z' });
export const review = (state = 'APPROVED') => ({ id: 80, state, body: '', commit_id: 'abc1234', html_url: `${GHE}/imagile/toil-probe/pull/7#pullrequestreview-80`, user: user('octo-rev', 3) });
export const file = (filename = 'src/probe.ts') => ({ sha: 'abc1234', filename, status: 'modified', additions: 3, deletions: 1, changes: 4 });
/** A pull request's commit as GET /pulls/{n}/commits lists it, trimmed from the docs' example (not captured live). */
export const prCommit = (sha = 'abc1234') => ({
  sha,
  node_id: `C_kwDOabc12345${sha}`,
  url: `${API}/repos/imagile/toil-probe/commits/${sha}`,
  html_url: `${GHE}/imagile/toil-probe/commit/${sha}`,
  commit: {
    author: { name: 'Octo Dev', email: 'you@example.com', date: '2025-01-15T10:00:00Z' },
    committer: { name: 'Octo Dev', email: 'you@example.com', date: '2025-01-15T10:00:00Z' },
    message: 'Add the probe',
    tree: { sha: 'def5678', url: `${API}/repos/imagile/toil-probe/git/trees/def5678` },
    comment_count: 0,
  },
  author: user('octo-dev'),
  committer: user('octo-dev'),
  parents: [{ sha: 'def5678', url: `${API}/repos/imagile/toil-probe/commits/def5678` }],
});
export const checkRun = (id = 1) => ({ id, name: `build-${id}`, status: 'completed', conclusion: 'success', html_url: `${GHE}/imagile/toil-probe/runs/${id}` });
export const thread = (id = 'PRT_kwDOabc12345') => ({ id, isResolved: false, isOutdated: false, path: 'src/probe.ts', line: 12, comments: { nodes: [{ id: 'PRRC_1', databaseId: 501, body: 'Off by one?', author: { login: 'octo-rev' }, createdAt: '2025-01-15T10:00:00Z' }] } });
export const repository = () => ({ id: 3000, name: 'toil-probe', full_name: 'imagile/toil-probe', private: true, owner: user('imagile', 9), html_url: `${GHE}/imagile/toil-probe`, clone_url: `${GHE}/imagile/toil-probe.git`, ssh_url: 'git@ghe.imagile.dev:imagile/toil-probe.git', default_branch: 'main', created_at: '2025-01-15T10:00:00Z', updated_at: '2025-01-15T10:00:00Z' });

export const DIFF = 'diff --git a/src/probe.ts b/src/probe.ts\n--- a/src/probe.ts\n+++ b/src/probe.ts\n@@ -1 +1 @@\n-old\n+new\n';

const pr = `${REPO}/pulls/7`;
const autoMerge = { number: 7, autoMergeRequest: { mergeMethod: 'SQUASH', enabledAt: '2025-01-15T10:00:00Z', enabledBy: { login: 'octo-dev' } } };

/** GraphQL answers, picked by the operation the query names. */
function graphql(body: string | undefined) {
  const query = (JSON.parse(body ?? '{}') as { query: string }).query;
  if (query.includes('enablePullRequestAutoMerge')) return { data: { enablePullRequestAutoMerge: { pullRequest: autoMerge } } };
  if (query.includes('disablePullRequestAutoMerge')) return { data: { disablePullRequestAutoMerge: { pullRequest: { number: 7, autoMergeRequest: null } } } };
  if (query.includes('addPullRequestToMergeQueue')) return { data: { addPullRequestToMergeQueue: { mergeQueue: { url: `${GHE}/imagile/toil-probe/queue/main` } } } };
  if (query.includes('convertPullRequestToDraft')) return { data: { convertPullRequestToDraft: { pullRequest: { number: 7, isDraft: true } } } };
  if (query.includes('markPullRequestReadyForReview')) return { data: { markPullRequestReadyForReview: { pullRequest: { number: 7, isDraft: false } } } };
  if (query.includes('resolveReviewThread')) return { data: { resolveReviewThread: { thread: { ...thread(), isResolved: true } } } };
  // project add: the lookup of the project and the issue (on no project yet), then the mutation. Written from the GraphQL reference, not captured live.
  if (query.includes('addProjectV2ItemById')) return { data: { addProjectV2ItemById: { item: { id: 'PVTI_new12345' } } } };
  if (query.includes('projectV2(number: $project) { id number title url }')) return { data: { repositoryOwner: { projectV2: { id: 'PVT_kwDOabc123453', number: 3, title: 'Roadmap', url: `${GHE}/orgs/imagile/projects/3` } }, repository: { issueOrPullRequest: { __typename: 'Issue', id: 'I_kwDOabc12345', number: 9, title: 'Fix the probe', url: `${GHE}/imagile/toil-probe/issues/9`, projectItems: { nodes: [] } } } } };
  if (query.includes('updateProjectV2ItemFieldValue')) return { data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'PVTI_abc12345' } } } };
  if (query.includes('issueOrPullRequest') && query.includes('Work category')) return { data: { repository: { issueOrPullRequest: { __typename: 'Issue', projectItems: { nodes: [categoryItem()] } } } } };
  if (query.includes('issueOrPullRequest')) return { data: { repository: { issueOrPullRequest: { __typename: 'Issue', projectItems: { nodes: [statusItem()] } } } } };
  if (query.includes('node(id')) return { data: { node: { __typename: 'ProjectV2Item', ...statusItem() } } };
  if (query.includes('projectsV2(')) return { data: { repositoryOwner: { projectsV2: { pageInfo: lastPage, nodes: [project()] } } } };
  if (query.includes('fields(first')) return { data: { repositoryOwner: { projectV2: { fields: { pageInfo: lastPage, nodes: [{ __typename: 'ProjectV2Field', id: 'PVTF_abc12345', name: 'Estimate', dataType: 'NUMBER' }, projectField(), workCategoryField(), iterationField()] } } } } };
  if (query.includes('items(first')) return { data: { repositoryOwner: { projectV2: { items: { pageInfo: lastPage, nodes: [projectItem()] } } } } };
  if (query.includes('reviewThreads')) return { data: { repository: { pullRequest: { reviewThreads: { pageInfo: { hasNextPage: false }, nodes: [thread()] } } } } };
  return { data: { repository: { pullRequest: prStatusNode() } } };
}

export const prStatusNode = (nodes: unknown[] = [{ __typename: 'CheckRun', name: 'build', status: 'COMPLETED', conclusion: 'SUCCESS' }, { __typename: 'StatusContext', context: 'ci/legacy', state: 'PENDING' }]) => ({
  number: 7,
  title: 'Add the probe',
  state: 'OPEN',
  isDraft: false,
  merged: false,
  mergeable: 'MERGEABLE',
  mergeStateStatus: 'CLEAN',
  reviewDecision: 'APPROVED',
  autoMergeRequest: null,
  commits: { nodes: [{ commit: { statusCheckRollup: { contexts: { nodes } } } }] },
});

const routes: Route[] = [
  // check-toil-project's lookups: the owner, and the repository under it.
  { path: '/api/v3/users/imagile', respond: { json: { login: 'imagile', id: 9, type: 'Organization' } } },
  { path: REPO, respond: { json: repository() } },
  { method: 'POST', path: '/api/v3/user/repos', respond: { status: 201, json: repository() } },
  { method: 'POST', path: '/api/v3/orgs/imagile/repos', respond: { status: 201, json: repository() } },
  { method: 'POST', path: `${REPO}/issues`, respond: { status: 201, json: issue() } },
  // The issues endpoint answers with pull requests mixed in; issue list drops them.
  { path: `${REPO}/issues`, respond: { json: [issue(9), prAsIssue(7)] } },
  // Written from the vendor's Milestones documentation, not captured from a server.
  {
    path: `${REPO}/milestones`,
    respond: {
      json: [
        { url: `${API}/repos/imagile/toil-probe/milestones/1`, id: 3001, node_id: 'MI_kwDOabc12345', number: 1, title: 'v1.0', description: 'First release', state: 'open', open_issues: 4, closed_issues: 2, created_at: '2025-01-01T00:00:00Z', updated_at: '2025-01-15T10:00:00Z', closed_at: null, due_on: '2025-03-01T08:00:00Z' },
        { url: `${API}/repos/imagile/toil-probe/milestones/2`, id: 3002, node_id: 'MI_kwDOabc12346', number: 2, title: 'v1.1', description: null, state: 'open', open_issues: 1, closed_issues: 0, created_at: '2025-01-02T00:00:00Z', updated_at: '2025-01-15T10:00:00Z', closed_at: null, due_on: null },
      ],
    },
  },
  { path: `${REPO}/issues/9`, respond: { json: issue(9) } },
  { path: `${REPO}/issues/10`, respond: { json: issue(10) } },
  { path: `${REPO}/issues/9/sub_issues`, respond: { json: [issue(10)] } },
  { path: `${REPO}/issues/10/sub_issues`, respond: { json: [] } },
  { path: `${REPO}/issues/9/timeline`, respond: { json: [timelineEvent('labeled'), timelineEvent('closed', 602)] } },
  { path: '/api/v3/search/issues', respond: { json: { total_count: 1, incomplete_results: false, items: [issue(9)] } } },
  { path: `${REPO}/pulls`, respond: { json: [pullRequest(7), pullRequest(8, { user: user('someone-else', 4), created_at: '2024-12-01T00:00:00Z' })] } },
  { method: 'POST', path: `${REPO}/pulls`, respond: { status: 201, json: pullRequest(7) } },
  { method: 'PATCH', path: pr, respond: { json: pullRequest(7) } },
  { method: 'PUT', path: `${pr}/merge`, respond: { json: { sha: 'abc1234', merged: true, message: 'Pull Request successfully merged' } } },
  // GET /pulls/7 answers both pr get (JSON) and pr diff (the diff media type).
  { path: pr, respond: (request) => (request.headers.accept === 'application/vnd.github.v3.diff' ? { text: DIFF } : { json: pullRequest(7) }) },
  { path: `${pr}/files`, respond: { json: [file()] } },
  { path: `${pr}/commits`, respond: { json: [prCommit()] } },
  { path: `${REPO}/issues/7/comments`, respond: { json: [comment()] } },
  { path: `${REPO}/issues/9/comments`, respond: { json: [comment()] } },
  { method: 'POST', path: `${REPO}/issues/9/comments`, respond: { status: 201, json: comment() } },
  { method: 'POST', path: `${REPO}/issues/7/comments`, respond: { status: 201, json: comment() } },
  { path: `${pr}/comments`, respond: { json: [comment(501)] } },
  { method: 'POST', path: `${pr}/comments`, respond: { status: 201, json: comment(502) } },
  { method: 'POST', path: `${pr}/comments/501/replies`, respond: { status: 201, json: comment(503) } },
  { method: 'DELETE', path: `${REPO}/issues/comments/401`, respond: { status: 204 } },
  { method: 'DELETE', path: `${REPO}/pulls/comments/501`, respond: { status: 204 } },
  { path: `${pr}/reviews`, respond: { json: [review()] } },
  { method: 'POST', path: `${pr}/reviews`, respond: (request) => ({ json: review(request.body?.includes('REQUEST_CHANGES') ? 'CHANGES_REQUESTED' : 'APPROVED') }) },
  { path: `${pr}/requested_reviewers`, respond: { json: { users: [user('octo-rev', 3)], teams: [] } } },
  // GitHub answers a reviewer request with the pull request itself.
  { method: 'POST', path: `${pr}/requested_reviewers`, respond: { status: 201, json: pullRequest(7) } },
  { method: 'DELETE', path: `${pr}/requested_reviewers`, respond: { json: pullRequest(7) } },
  { path: `${REPO}/commits/main/status`, respond: { json: { state: 'success', sha: 'abc1234', total_count: 1, statuses: [{ context: 'ci/legacy', state: 'success', created_at: '2025-01-15T10:00:00Z', updated_at: '2025-01-15T10:00:00Z' }] } } },
  { path: `${REPO}/commits/abc1234/check-runs`, respond: { json: { total_count: 1, check_runs: [checkRun()] } } },
  // GitHub answers with the issue's labels as a bare array.
  { method: 'POST', path: `${REPO}/issues/7/labels`, respond: { json: [label('bug'), label('needs-review', 2)] } },
  { method: 'DELETE', path: `${REPO}/issues/7/labels/needs%20review`, respond: { json: [label('bug')] } },
  // issue categorize: the label is there, and GitHub answers an added label with the issue's labels as a bare array.
  { path: `${REPO}/labels/ktlo`, respond: { json: label('ktlo', 3) } },
  { method: 'POST', path: `${REPO}/issues/9/labels`, respond: { json: [label('bug'), label('ktlo', 3)] } },
  // issue close, reopen and update: GitHub answers the PATCH with the issue as it now is (written from the docs, not captured live).
  { method: 'PATCH', path: `${REPO}/issues/9`, respond: (request) => ({ json: patched(JSON.parse(request.body ?? '{}') as Record<string, unknown>) }) },
  // issue link and unlink: GitHub answers with the parent issue, which toil doesn't pass on.
  { method: 'POST', path: `${REPO}/issues/9/sub_issues`, respond: { status: 201, json: issue(9) } },
  { method: 'DELETE', path: `${REPO}/issues/9/sub_issue`, respond: { json: issue(9) } },
  { method: 'POST', path: `${REPO}/issues/7/assignees`, respond: { status: 201, json: issue(7) } },
  { method: 'DELETE', path: `${REPO}/issues/7/assignees`, respond: { json: issue(7) } },
  { method: 'POST', path: '/api/graphql', respond: (request) => ({ json: graphql(request.body) }) },
  // repo file: a file's contents, base64 as GitHub sends them, at the default branch and at a ref.
  { path: `${REPO}/contents/.github/CODEOWNERS`, respond: { json: { type: 'file', encoding: 'base64', size: 12, name: 'CODEOWNERS', path: '.github/CODEOWNERS', content: Buffer.from('* @octo-dev\n').toString('base64'), sha: 'c0de0e5', html_url: `${GHE}/imagile/toil-probe/blob/main/.github/CODEOWNERS` } } },
  { path: `${REPO}/contents/docs/CODEOWNERS`, query: { ref: 'release/1.4' }, respond: { json: { type: 'file', encoding: 'base64', size: 22, name: 'CODEOWNERS', path: 'docs/CODEOWNERS', content: Buffer.from('docs/ @imagile/writers\n').toString('base64'), sha: 'c0de0e6', html_url: `${GHE}/imagile/toil-probe/blob/release/1.4/docs/CODEOWNERS` } } },
];

export const fixture = defineFixture({
  area: 'github',
  routes,
  config: { github: { baseUrl: API, token: 'test-token', writes: true } },
  files: { 'pr-body.md': 'Body from a file.\n', 'issue-body.md': 'Issue body from a file.\n', 'classify-plan.json': JSON.stringify(categoryPlan()) },
  // For check-toil-project: per repo, and no example's folder is that repo, so no other example reads it.
  toilProject: { name: 'payments', github: { owner: { 'toil-probe': 'imagile' }, repo: { 'toil-probe': 'toil-probe' } } },
});
