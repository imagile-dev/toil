import { apiPath } from '../../core/api-path.js';
import { z } from 'zod';
import { ToilError } from '../../core/errors.js';
import { checkUnchanged, ifUnchangedSinceField, ifUnchangedSinceOption, warnUnguarded } from '../../core/precondition.js';
import { allowWriteField } from '../../core/run.js';
import { githubArea } from './area.js';
import { github, target, type GitHubContext } from './client.js';
import { bodyOf, intText, itemNumber, itemNumberArg, parseIntText } from './input.js';
import { repeatedFlag } from '../../core/schema.js';

/**
 * Repositories, issues, and the labels and assignees GitHub shares between
 * issues and pull requests. A label is the cheapest form of governance, and
 * the hardest to remove.
 */

export const createRepoCommand = githubArea.command({
  path: ['github', 'repo', 'create'],
  description: 'Create a new repository (personal or org)',
  input: z.object({
    name: z.string().describe('Repository name'),
    description: z.string().optional().describe('Repository description'),
    private: z.boolean().optional().describe('Create as a private repository'),
    autoInit: z.boolean().optional().describe('Initialize with a README'),
    ...allowWriteField,
  }),
  writes: true,
  options: [
    { flags: '--name <name>', field: 'name', description: 'Repository name' },
    { flags: '--description <desc>', field: 'description', description: 'Repository description' },
    { flags: '--private', field: 'private', description: 'Create as a private repository' },
    { flags: '--auto-init', field: 'autoInit', description: 'Initialize with a README' },
  ],
  examples: [
    { name: 'toil-probe', allowWrite: true },
    { owner: 'imagile', repo: 'unused', name: 'toil-probe', description: 'A probe', private: true, autoInit: true, allowWrite: true },
  ],
  run: async (input, ctx) => {
    // Only an explicit --owner counts, and always as an org (suspected bug,
    // #72 item 6); the git remote and defaults.github are never read, so the
    // report drops whatever core found there.
    const inputs = ctx.resolved.inputs ?? {};
    const org = inputs.owner?.source === 'input' ? ctx.context.owner : undefined;
    if (inputs.owner?.source !== 'input') delete inputs.owner;
    delete inputs.repo;
    return github(ctx, org ? apiPath`/orgs/${org}/repos` : '/user/repos', {
      method: 'POST',
      json: {
        name: input.name,
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.private !== undefined ? { private: input.private } : {}),
        ...(input.autoInit !== undefined ? { auto_init: input.autoInit } : {}),
      },
    });
  },
});

export const createIssueCommand = githubArea.command({
  path: ['github', 'issue', 'create'],
  description: 'Create a GitHub issue',
  input: z.object({
    title: z.string().describe('Issue title'),
    body: z.string().optional().describe('Issue body (markdown)'),
    bodyFile: z.string().optional().describe('Read issue body from a file (use - for stdin); overridden by --body'),
    label: repeatedFlag('Label to apply (repeatable) (default: [])'),
    assignee: repeatedFlag('Assignee login (repeatable) (default: [])'),
    ...allowWriteField,
  }),
  writes: true,
  options: [
    { flags: '--title <title>', field: 'title', description: 'Issue title' },
    { flags: '--body <body>', field: 'body', description: 'Issue body (markdown)' },
    { flags: '--body-file <path>', field: 'bodyFile', description: 'Read issue body from a file (use - for stdin); overridden by --body' },
    { flags: '--label <label>', field: 'label', description: 'Label to apply (repeatable) (default: [])' },
    { flags: '--assignee <login>', field: 'assignee', description: 'Assignee login (repeatable) (default: [])' },
  ],
  examples: [
    { owner: 'imagile', repo: 'toil-probe', title: 'Probe failed', body: 'Details.', label: ['bug', 'area/api'], assignee: ['octo-dev'], allowWrite: true },
    { owner: 'imagile', repo: 'toil-probe', title: 'Probe failed', bodyFile: 'issue-body.md', allowWrite: true },
  ],
  run: async (input, ctx) => {
    const { owner, repo } = target(ctx);
    const body = await bodyOf(ctx, input.body, input.bodyFile);
    return github(ctx, apiPath`/repos/${owner}/${repo}/issues`, {
      method: 'POST',
      json: {
        title: input.title,
        ...(body !== undefined ? { body } : {}),
        ...(input.label?.length ? { labels: input.label } : {}),
        ...(input.assignee?.length ? { assignees: input.assignee } : {}),
      },
    });
  },
});

export const addLabelsCommand = githubArea.command({
  path: ['github', 'issue', 'label'],
  // It takes a pull request's number or an issue's, so it is reachable from both.
  aliases: [['github', 'pr', 'label']],
  description: 'Add labels to an issue or pull request',
  input: z.object({ number: itemNumber, label: repeatedFlag('Label to add (repeatable) (default: [])'), ...allowWriteField }),
  writes: true,
  args: [itemNumberArg],
  options: [{ flags: '--label <label>', field: 'label', description: 'Label to add (repeatable) (default: [])' }],
  examples: [{ owner: 'imagile', repo: 'toil-probe', number: '7', label: ['bug', 'needs-review'], allowWrite: true }],
  run: async (input, ctx) => {
    const { owner, repo } = target(ctx);
    if (!input.label?.length) throw new ToilError('INVALID_INPUT', 'At least one --label is required', { fix: 'Pass --label <label>; repeat it for more than one.' });
    return github(ctx, apiPath`/repos/${owner}/${repo}/issues/${parseIntText(input.number)}/labels`, { method: 'POST', json: { labels: input.label } });
  },
});

export const removeLabelCommand = githubArea.command({
  path: ['github', 'issue', 'unlabel'],
  // It takes a pull request's number or an issue's, so it is reachable from both.
  aliases: [['github', 'pr', 'unlabel']],
  description: 'Remove a label from an issue or pull request',
  input: z.object({ number: itemNumber, label: z.string().describe('Label name to remove'), ...allowWriteField }),
  writes: true,
  // A delete: never served over MCP (CLAUDE.md, Writes).
  mcp: false,
  args: [itemNumberArg],
  options: [{ flags: '--label <label>', field: 'label', description: 'Label name to remove' }],
  examples: [{ owner: 'imagile', repo: 'toil-probe', number: '7', label: 'needs review', allowWrite: true }],
  run: async (input, ctx) => {
    const { owner, repo } = target(ctx);
    // The label is one path segment, encoded, so `area/api` or `needs-info?`
    // names that label (#72 item 4).
    await github(ctx, apiPath`/repos/${owner}/${repo}/issues/${parseIntText(input.number)}/labels/${input.label}`, { method: 'DELETE' });
    return { removed: true, label: input.label };
  },
});

function assignees(ctx: GitHubContext, number: number | string, assignee: string[] | undefined, method: 'POST' | 'DELETE') {
  const { owner, repo } = target(ctx);
  if (!assignee?.length) throw new ToilError('INVALID_INPUT', 'At least one --assignee is required', { fix: 'Pass --assignee <login>; repeat it for more than one.' });
  return github(ctx, apiPath`/repos/${owner}/${repo}/issues/${parseIntText(number)}/assignees`, { method, json: { assignees: assignee } });
}

export const addAssigneesCommand = githubArea.command({
  path: ['github', 'issue', 'assign'],
  // It takes a pull request's number or an issue's, so it is reachable from both.
  aliases: [['github', 'pr', 'assign']],
  description: 'Add assignees to an issue or pull request',
  input: z.object({ number: itemNumber, assignee: repeatedFlag('Assignee login (repeatable) (default: [])'), ...allowWriteField }),
  writes: true,
  args: [itemNumberArg],
  options: [{ flags: '--assignee <login>', field: 'assignee', description: 'Assignee login (repeatable) (default: [])' }],
  examples: [{ owner: 'imagile', repo: 'toil-probe', number: '7', assignee: ['octo-dev', 'octo-ops'], allowWrite: true }],
  run: async (input, ctx) => assignees(ctx, input.number, input.assignee, 'POST'),
});

export const removeAssigneesCommand = githubArea.command({
  path: ['github', 'issue', 'unassign'],
  // It takes a pull request's number or an issue's, so it is reachable from both.
  aliases: [['github', 'pr', 'unassign']],
  description: 'Remove assignees from an issue or pull request',
  input: z.object({ number: itemNumber, assignee: repeatedFlag('Assignee login to remove (repeatable) (default: [])'), ...allowWriteField }),
  writes: true,
  // A delete: never served over MCP (CLAUDE.md, Writes).
  mcp: false,
  args: [itemNumberArg],
  options: [{ flags: '--assignee <login>', field: 'assignee', description: 'Assignee login to remove (repeatable) (default: [])' }],
  examples: [{ owner: 'imagile', repo: 'toil-probe', number: '7', assignee: ['octo-ops'], allowWrite: true }],
  run: async (input, ctx) => assignees(ctx, input.number, input.assignee, 'DELETE'),
});

/** --if-unchanged-since: GitHub has no conditional edit, so updated_at is read just before the PATCH (#667). */
async function unchangedSince(ctx: GitHubContext, owner: string, repo: string, n: number, since: string | undefined): Promise<void> {
  const item = `GitHub issue ${owner}/${repo}#${n}`;
  const reread = `toil github issue get ${n} --owner ${owner} --repo ${repo}`;
  if (since === undefined) return warnUnguarded(ctx, item, reread);
  await checkUnchanged({
    expected: since,
    current: async () => (await github<{ updated_at?: unknown }>(ctx, apiPath`/repos/${owner}/${repo}/issues/${n}`)).updated_at ?? null,
    item,
    from: 'updated_at',
    reread,
  });
}

/**
 * `issue close` and `issue reopen`: the issue endpoint's own PATCH, the one
 * `pr close` and `pr reopen` send to a pull request's number, because GitHub
 * keeps both on one address. GitHub answers with the issue as `issue get`
 * reads it, so that is `data`. A pull request's number is accepted, as
 * `issue label` accepts it, and closes the pull request, which GitHub treats
 * as an issue with ideas above its station. Merging is `pr merge`, never this.
 *
 * Written from https://docs.github.com/en/rest/issues/issues#update-an-issue
 * (state, state_reason). Run against a real GitHub on 12 November 2026, on a
 * sandbox issue: close without --allow-write was refused, then close (with
 * --reason not-planned) and reopen each answered 200 with the state changed.
 */
async function setIssueState(ctx: GitHubContext, number: number | string, state: 'open' | 'closed', since: string | undefined, stateReason?: 'completed' | 'not_planned') {
  const { owner, repo } = target(ctx);
  const n = parseIntText(number);
  await unchangedSince(ctx, owner, repo, n, since);
  return github(ctx, apiPath`/repos/${owner}/${repo}/issues/${n}`, { method: 'PATCH', json: { state, ...(stateReason !== undefined ? { state_reason: stateReason } : {}) } });
}

const closeReasonText = 'Why it is closed (choices: "completed", "not-planned"; default: left to GitHub, which says completed)';

export const closeIssueCommand = githubArea.command({
  path: ['github', 'issue', 'close'],
  description: "Close an issue (a pull request's number closes the pull request)",
  input: z.object({ number: itemNumber, reason: z.enum(['completed', 'not-planned']).optional().describe(closeReasonText), ...ifUnchangedSinceField, ...allowWriteField }),
  writes: true,
  args: [itemNumberArg],
  options: [{ flags: '--reason <reason>', field: 'reason', description: closeReasonText }, ifUnchangedSinceOption],
  examples: [
    { owner: 'imagile', repo: 'toil-probe', number: '9', allowWrite: true },
    { owner: 'imagile', repo: 'toil-probe', number: '9', reason: 'not-planned', allowWrite: true },
    { owner: 'imagile', repo: 'toil-probe', number: '9', ifUnchangedSince: '2026-11-01T00:00:00Z', allowWrite: true },
  ],
  run: async (input, ctx) => setIssueState(ctx, input.number, 'closed', input.ifUnchangedSince, input.reason === undefined ? undefined : input.reason === 'not-planned' ? 'not_planned' : 'completed'),
});

export const reopenIssueCommand = githubArea.command({
  path: ['github', 'issue', 'reopen'],
  description: "Reopen a closed issue (a pull request's number reopens the pull request)",
  input: z.object({ number: itemNumber, ...ifUnchangedSinceField, ...allowWriteField }),
  writes: true,
  args: [itemNumberArg],
  options: [ifUnchangedSinceOption],
  examples: [
    { owner: 'imagile', repo: 'toil-probe', number: '9', allowWrite: true },
    { owner: 'imagile', repo: 'toil-probe', number: '9', ifUnchangedSince: '2026-11-01T00:00:00Z', allowWrite: true },
  ],
  run: async (input, ctx) => setIssueState(ctx, input.number, 'open', input.ifUnchangedSince),
});

const milestoneText = 'New milestone, by its number (see github milestone list); none takes it off';
const typeText = "New issue type, by its name (Bug, Feature, Task, or one the organization added); none takes it off";

/**
 * `issue update`: the fields of an issue no other command sets, in the one
 * PATCH `issue close` sends. Labels, assignees and the state have commands of
 * their own. GitHub drops a milestone or a type from a caller without the
 * right to set it and still answers 200, so the answer is compared with what
 * was asked: a form accepted and quietly not actioned is still not actioned.
 *
 * Written from https://docs.github.com/en/rest/issues/issues#update-an-issue
 * (title, body, milestone, type; null clears the last two).
 */
export const updateIssueCommand = githubArea.command({
  path: ['github', 'issue', 'update'],
  description: "Change an issue's title, body, milestone or type (a pull request's number changes the pull request)",
  toolDescription:
    "Changes an issue's title, body (markdown, replaces the whole body), milestone (a number, or none) or issue type (a name, or none) and returns the issue. Only the fields you pass are sent. Pass ifUnchangedSince, the updated_at you read, so an edit someone made since is not overwritten. Use github_issue_label and github_issue_assign for labels and assignees, and github_issue_close or github_issue_reopen for its state.",
  input: z.object({
    number: itemNumber,
    title: z.string().min(1).optional().describe('New title'),
    body: z.string().optional().describe('New body (markdown); replaces the whole body'),
    bodyFile: z.string().optional().describe('Read the new body from a file (use - for stdin); overridden by --body'),
    milestone: z.union([z.number().int().positive(), z.string().regex(/^(?:none|[1-9]\d*)$/, 'a milestone number, or none')]).optional().describe(milestoneText),
    type: z.string().min(1).optional().describe(typeText),
    ...ifUnchangedSinceField,
    ...allowWriteField,
  }),
  writes: true,
  args: [itemNumberArg],
  options: [
    { flags: '--title <title>', field: 'title', description: 'New title' },
    { flags: '--body <body>', field: 'body', description: 'New body (markdown); replaces the whole body' },
    { flags: '--body-file <path>', field: 'bodyFile', description: 'Read the new body from a file (use - for stdin); overridden by --body' },
    { flags: '--milestone <number>', field: 'milestone', description: milestoneText },
    { flags: '--type <name>', field: 'type', description: typeText },
    ifUnchangedSinceOption,
  ],
  examples: [
    { owner: 'imagile', repo: 'toil-probe', number: '9', title: 'Probe fails on a cold start', body: 'Details.', milestone: '1', type: 'Bug', allowWrite: true },
    { owner: 'imagile', repo: 'toil-probe', number: '9', bodyFile: 'issue-body.md', ifUnchangedSince: '2026-11-01T00:00:00Z', allowWrite: true },
    { owner: 'imagile', repo: 'toil-probe', number: '9', milestone: 'none', type: 'none', allowWrite: true },
  ],
  run: async (input, ctx) => {
    const { owner, repo } = target(ctx);
    const n = parseIntText(input.number);
    const body = await bodyOf(ctx, input.body, input.bodyFile);
    const milestone = input.milestone === undefined ? undefined : input.milestone === 'none' ? null : Number(input.milestone);
    const type = input.type === undefined ? undefined : input.type === 'none' ? null : input.type;
    const json = {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(body !== undefined ? { body } : {}),
      ...(milestone !== undefined ? { milestone } : {}),
      ...(type !== undefined ? { type } : {}),
    };
    if (Object.keys(json).length === 0) {
      throw new ToilError('INVALID_INPUT', 'Nothing to update: pass at least one field to change.', { fix: 'Pass --title, --body, --body-file, --milestone or --type.' });
    }
    await unchangedSince(ctx, owner, repo, n, input.ifUnchangedSince);
    const issue = await github<{ milestone?: { number?: unknown } | null; type?: { name?: unknown } | null }>(ctx, apiPath`/repos/${owner}/${repo}/issues/${n}`, { method: 'PATCH', json });
    const ignored = [
      ...(milestone !== undefined && (issue.milestone?.number ?? null) !== milestone ? ['milestone'] : []),
      ...(type !== undefined && String(issue.type?.name ?? '').toLowerCase() !== (type ?? '').toLowerCase() ? ['type'] : []),
    ];
    if (ignored.length > 0) {
      ctx.warn({
        code: 'GITHUB_FIELD_IGNORED',
        message: `GitHub accepted the change but left the ${ignored.join(' and ')} of ${owner}/${repo}#${n} as it was. It does that when the token's user can't push to the repository, or the server has no issue types.`,
      });
    }
    return issue;
  },
});

const subIssueText = 'The issue to make a sub-issue: a number in this repository, or owner/repo#number';

/** A sub-issue is named to GitHub by its database id, which nobody has ever seen written down, so its number is looked up first. */
async function subIssueId(ctx: GitHubContext, value: number | string): Promise<{ id: number; name: string }> {
  const at = target(ctx);
  const m = /^(?:([A-Za-z0-9][A-Za-z0-9-]*)\/([A-Za-z0-9._-]+)#|#)?([1-9]\d*)$/.exec(String(value));
  if (!m) {
    throw new ToilError('INVALID_INPUT', `--target ${JSON.stringify(String(value))} isn't an issue.`, { fix: 'Pass an issue number (12), or owner/repo#number for one in another repository.' });
  }
  const owner = m[1] ?? at.owner;
  const repo = m[2] ?? at.repo;
  const { id } = await github<{ id: number }>(ctx, apiPath`/repos/${owner}/${repo}/issues/${m[3]!}`);
  return { id, name: `${owner}/${repo}#${m[3]}` };
}

/** Sends a sub-issue change. The target was just read, so a 404 is the parent, or a server with no sub-issues. */
async function changeSubIssue(ctx: GitHubContext, number: number | string, child: number | string, method: 'POST' | 'DELETE') {
  const { owner, repo } = target(ctx);
  const n = parseIntText(number);
  const { id, name } = await subIssueId(ctx, child);
  const path = method === 'POST' ? apiPath`/repos/${owner}/${repo}/issues/${n}/sub_issues` : apiPath`/repos/${owner}/${repo}/issues/${n}/sub_issue`;
  try {
    await github(ctx, path, { method, json: { sub_issue_id: id } });
  } catch (err) {
    if (err instanceof ToilError && err.code === 'NOT_FOUND') {
      throw new ToilError('NOT_FOUND', `GitHub has no issue ${owner}/${repo}#${n} to change the sub-issues of, ${name} isn't one of its sub-issues, or this server has no sub-issues API.`, {
        fix: `Run toil github issue get ${n} --sub-issues --owner ${owner} --repo ${repo}, which says which.`,
      });
    }
    throw err;
  }
  return { parent: `${owner}/${repo}#${n}`, subIssue: name, linked: method === 'POST' };
}

export const linkIssueCommand = githubArea.command({
  path: ['github', 'issue', 'link'],
  description: 'Make one issue a sub-issue of another',
  toolDescription:
    "Makes target a sub-issue of number, the parent, and returns { parent, subIssue, linked }. target is a number in the same repository, or owner/repo#number for one in another; GitHub decides which repositories it accepts. GitHub refuses an issue that already has a parent. github_issue_get with subIssues lists an issue's sub-issues.",
  input: z.object({ number: intText.describe('The parent issue number'), target: intText.describe(subIssueText), ...allowWriteField }),
  writes: true,
  args: [{ name: 'number', field: 'number', description: 'The parent issue number' }],
  options: [{ flags: '--target <issue>', field: 'target', description: subIssueText }],
  examples: [
    { owner: 'imagile', repo: 'toil-probe', number: '9', target: '10', allowWrite: true },
    { owner: 'imagile', repo: 'toil-probe', number: '9', target: 'imagile/toil-probe#10', allowWrite: true },
  ],
  run: async (input, ctx) => changeSubIssue(ctx, input.number, input.target, 'POST'),
});

export const unlinkIssueCommand = githubArea.command({
  path: ['github', 'issue', 'unlink'],
  description: 'Take a sub-issue off its parent issue; both issues stay',
  input: z.object({ number: intText.describe('The parent issue number'), target: intText.describe('The sub-issue to take off: a number in this repository, or owner/repo#number'), ...allowWriteField }),
  writes: true,
  // A delete: never served over MCP (CLAUDE.md, Writes).
  mcp: false,
  args: [{ name: 'number', field: 'number', description: 'The parent issue number' }],
  options: [{ flags: '--target <issue>', field: 'target', description: 'The sub-issue to take off: a number in this repository, or owner/repo#number' }],
  examples: [{ owner: 'imagile', repo: 'toil-probe', number: '9', target: '10', allowWrite: true }],
  run: async (input, ctx) => changeSubIssue(ctx, input.number, input.target, 'DELETE'),
});

export const issueCommands = [createRepoCommand, createIssueCommand, addLabelsCommand, removeLabelCommand, addAssigneesCommand, removeAssigneesCommand, closeIssueCommand, reopenIssueCommand, updateIssueCommand, linkIssueCommand, unlinkIssueCommand];
