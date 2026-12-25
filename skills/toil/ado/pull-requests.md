---
description: Pull requests, reviews, threads, repositories, files and commits
---

# Azure DevOps: pull requests and repositories

## Pull requests

`<id>` is the pull request id.

- `pr list`: Every pull request, `--state active` (default), `abandoned`,
  `completed` or `all`. `--creator` and `--reviewer` are sent as identity id filters,
  so pass an id (from `whoami`), not an alias. `--created-after` and
  `--created-before` take ISO 8601 dates; a date alone is UTC midnight, a date-time
  without a zone is local time (Services also takes a date-time with its zone).
  `--updated-since <iso>` (the same date forms) keeps every pull request that is still
  active, plus those created or closed at or after that instant. Azure DevOps records no
  last-updated time on a pull request (only `creationDate` and `closedDate`), so this is
  a superset of what changed: a sync that merges by `pullRequestId` misses nothing. It
  combines with the other filters, and `--limit` counts the pull requests it keeps.
- `pr get <id>`: One pull request. `--include <list>` adds `data.included`, holding
  only the lists asked for (comma-separated, any case), each every page of Azure
  DevOps' own records: `reviews` (the comment threads, where each vote change is a
  system comment in a thread whose `properties.CodeReviewThreadType` is `VoteUpdate`,
  beside each reviewer's comments with `publishedDate`), `checks` (the pull request's
  statuses), `commits`, and `files` (the `changeEntries` of the latest iteration).
  Each list costs one or more extra requests; an unknown name is refused before any
  request.
- `pr create`: `--title`, `--source`, `--target` (default `main`), `--description`,
  `--reviewers <id,id>` (identity ids), `--draft`, and on Services `--work-item <id>`
  (repeatable), linked to it as it opens. Give branch names without
  `refs/heads/`, which toil adds. On Server a full ref gets it twice; on Services a full
  ref (`refs/heads/x`, `refs/tags/x`) is sent as given.
- `pr update <id>`: `--title`, `--description`, `--draft true|false`, in one PATCH; on
  Server also `--reviewers`, on Services also `--target`. Services doesn't change
  reviewers: the API doesn't take them on that call.
- `pr merge <id>`: Ask the server to complete it, `--strategy noFastForward`
  (default), `squash`, `rebase` or `rebaseMerge`, `--delete-source`. Completion is
  asynchronous; check `data.status`. Services also takes `--message`, reads the pull
  request for its source commit first (one with no source commit yet is refused with
  `INVALID_INPUT` before anything is changed), and its `data.mergeStatus` stays `queued`
  while policies or conflicts hold it.
- `pr abandon <id>`: Abandon it.
- `pr threads <id>` (Services): The comment threads, as the server returns them,
  system ones included.
- `pr comments <id>`: Every comment of every thread, oldest first, with `threadId` and
  `threadContext` (null for a general comment). Server includes system comments;
  Services leaves them out unless `--include-system`. `--inline-only` or
  `--general-only` narrows it.
- `pr comment <id>` (`--body`), `pr comment-inline <id>` (`--path /src/a.ts`,
  `--line 12`, `--body`, `--line-type left|right`, default `right`; a path without a
  leading `/` gets one on Services), `pr reply <id> <thread-id>` (`--body`),
  `pr resolve <id> <thread-id>` (status `fixed`; Services takes `--status`: `fixed`
  by default, `wontFix`, `closed`, `byDesign`, `pending`, or `active` to reopen).
- `pr delete-comment <id> <thread-id> <comment-id>` (Server): Returns
  `{ "deleted": true }`. CLI only: deletes are never exposed through MCP.
- `pr files <id>`: Changed files of the latest iteration: at most 100 on Server, every
  one on Services.
- `pr diff <id>`: Changed files (folders included) with change types and ahead/behind
  counts. Server diffs the last merge target commit against the last merge source
  commit, tip against tip, at most 100 changes; Services diffs the source from their
  common commit, every change. `--path` keeps one file (a leading `/` is added). It
  lists files, not lines: on Services, read a file at either side with
  `repo file <path> --ref <commit>` (`lastMergeSourceCommit.commitId` and
  `lastMergeTargetCommit.commitId` from `pr get`). A Services pull request whose merge
  isn't computed yet returns `changes: null` with an `ADO_PR_NO_MERGE_COMMITS` warning.
- `pr reviewers <id>`: Reviewers and their votes.
- `pr approve <id>`, `pr unapprove <id>`, `pr wait-for-author <id>`: Vote 10, 0 or -5
  as the token's own user.
- `pr builds <id>`: On Server, builds of the pull request's source branch (not of its
  merge ref); on Services, builds of its merge ref (`refs/pull/<id>/merge`), the
  validation builds its branch policies run. `--limit` and `--cursor` page it.

## Repositories

- `repo list`, `repo get`: Repositories in the project. `repo create --name <name>`
  makes an empty one.
- `commit create` (Services): Commit workspace files to `--branch` in one commit, with
  `--message`, needing no git. Each `--input-file <path>` (repeatable) is relative to the
  workspace and is committed at the same path in the repository, replacing a file
  already there. A branch that doesn't exist is created from `--from <branch>` (the
  repository's default branch without it), or, in an empty repository, as its first
  commit. Returns the push (`pushId`, `commits`, `refUpdates`).
- `repo file <path>` (Services): One file's text at `--ref`: a branch name,
  `refs/heads/<branch>`, `refs/tags/<tag>` or a full 40-character commit id (the default
  branch without it). Returns `{ path, commitId, objectId, content }`, `commitId` being
  the commit it was read at. A binary file's `content` is null, with an
  `ADO_FILE_BINARY` warning; a folder is refused with `INVALID_INPUT`.
- `repo default-reviewers` (Server): Required reviewers policies covering the repository.
- `commit status <commit>` (Server): Statuses posted to a commit.

```bash
toil ado --repo imagile-api pr list --state all
toil ado --repo imagile-api pr list --state all --updated-since 2026-10-01T00:00:00Z --limit 100
toil ado --repo imagile-api pr get 42 --include reviews,checks,commits,files
toil ado pr comment-inline 42 --path /src/app.ts --line 12 --body "Off by one?"
toil ado --project Imagile --repo imagile-api pr merge 42 --strategy squash --delete-source --connection imagile-ado
toil ado --project Imagile --repo imagile-api commit create --branch fix/retries --from main --message "Add retries" --input-file src/retry.js --connection imagile-ado
```
