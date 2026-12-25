---
description: Pull requests, reviews, comments, diffs, merging
---

# Bitbucket: pull requests

## Pull request commands

✎ marks a change.

| Command | Arguments and flags | Deployments and what it returns |
|---------|-------|---------|
| `pr list` | `--state --author --reviewer --created-after --created-before --query --updated-since --limit --cursor` | Pull requests in one state (`OPEN` unless `--state` says otherwise). `--author`, `--reviewer` and the dates are Data Center's, `--query` is Cloud's |
| `pr get` | `<id> --include` | The pull request, plus `included` lists on request |
| `pr create` ✎ | `--title --source --target --description --reviewers --close-source-branch --draft` | The created pull request. `--close-source-branch` and `--draft` are Cloud's |
| `pr create-many` ✎ | `--from --to --repos --title --description --reviewers` | Data Center: one pull request per repository |
| `pr update` ✎ | `<id> --title --description --reviewers --target` | The updated pull request. `--target` is Cloud's |
| `pr merge` ✎ | `<id> --strategy --message --delete-branch` | The merged pull request. `--message` is Cloud's, and a queued merge there is `{ pending, taskStatus }` |
| `pr decline` ✎ | `<id>` | The declined pull request |
| `pr current` | | The open pull request from the current git branch, or `null` (`toil git current-pr` is the same command) |
| `pr comments` | `<id> --no-with-replies --inline-only --general-only` | Comments, oldest first, replies included |
| `pr comment` ✎ | `<id> --body` | The comment |
| `pr comment-inline` ✎ | `<id> --path --line --body --line-type` | The comment |
| `pr reply` ✎ | `<id> <comment-id> --body` | The reply |
| `pr resolve` ✎ | `<id> <comment-id> --comment-version` | Data Center: `{ resolved }`, at `--comment-version`. Cloud: the resolution record |
| `pr delete-comment` ✎ | `<id> <comment-id> --comment-version` | `{ deleted }`, at `--comment-version` on Data Center |
| `pr diff` | `[id] --spec --path --context-lines` | `{ diff }`. Data Center needs `<id>`; `--spec` is Cloud's |
| `pr files` | `<id>` | Paths the pull request changes |
| `pr approve` ✎ / `pr unapprove` ✎ | `<id>` | The participant record (Cloud's `unapprove` returns `{ unapproved }`) |
| `pr needs-work` ✎ | `<id>` | The participant record; also `pr request-changes` |
| `pr reviewers` | `<id>` | Reviewers, with their status (Data Center) or `approved` and `state` (Cloud) |
| `pr add-reviewer` ✎ | `<id> --user` | Data Center: adds the user as a reviewer. On Cloud, `pr update --reviewers` takes the whole list |
| `pr builds` | `<id>` | Build statuses on the pull request |

```bash
toil bitbucket --project PROJ --repo imagile-api pr list --state OPEN --author jdoe
toil bitbucket pr get 42 --include reviews,checks
toil bitbucket pr list --updated-since 2026-10-01 --limit 20
toil bitbucket pr create --title "Add retries" --source feature/retries
toil bitbucket pr comments 42 --no-with-replies
toil bitbucket --ws imagile --repo toil pr list --state ALL --limit 20 --connection imagile-bbc
toil bitbucket --ws imagile --repo toil pr diff 42 --path src/retry.ts --connection imagile-bbc
```

## Pull requests on Data Center

- `pr list` returns every page unless `--limit` says otherwise. `--state` is `OPEN` (default),
  `MERGED`, `DECLINED` or `ALL`; `--author` and `--reviewer` take usernames; `--created-after`
  (inclusive), `--created-before` (exclusive) and `--updated-since` (inclusive, on the last
  update) take ISO 8601 dates. Bitbucket has no date filter, so toil applies them to each page as
  it reads it. A date alone is UTC midnight; a date-time without a zone is local time. With
  `--limit N` it returns at most N of the pull requests that pass, and `meta.page.nextCursor`
  resumes: pass it back as `--cursor`, with `--limit`.
- `pr get --include reviews,checks,commits,files` adds an `included` object holding only the
  lists named, each as Bitbucket returns it, every page read: `reviews` (the `APPROVED`,
  `UNAPPROVED` and `REVIEWED` activities; `REVIEWED` is needs-work), `checks` (the build
  statuses `pr builds` returns, which is one page), `commits`, and `files` (the changes, as
  Bitbucket sends them). Each list costs more requests; an unknown name is refused before any is
  sent.
- `pr create` without `--reviewers` applies Bitbucket's default-reviewer conditions. The target
  is `--target`, then the connection's `targetBranch`, then `main`.
- `pr create-many` promotes `--from` to `--to` in every repository in `--repos a,b`, one at a
  time, skipping repositories with nothing to promote. Each one reports `created`,
  `nothing_to_promote` or `error`, with counts in `summary`. The command succeeds even when
  every repository failed, so check `summary.error`; that case also carries a
  `BITBUCKET_ALL_FAILED` warning in `meta.warnings`. Its time limit is 30 minutes rather than 2,
  so a long batch still reports every repository. The title defaults to
  `Promote <from> to <to>`.
- `pr update` changes `--title`, `--description` or `--reviewers` (which replaces the whole
  list). Anything not given is resent as it is now, so nothing is cleared.
- `pr merge` merges at the current version. `--strategy` is sent as Bitbucket's merge strategy
  id (`squash`, `ff`; Bitbucket calls a merge commit `no-ff`). `--delete-branch` sets
  Bitbucket's `autoSubject` and doesn't delete the branch; the merge still succeeds, with a
  `BITBUCKET_BRANCH_NOT_DELETED` warning.
- `pr current` reads the branch from `.git` (no git needed). With no Bitbucket connection, or
  one missing its `pat`, it succeeds with `{ "message": "Requires Bitbucket config. ..." }`
  (the latter with a `CONFIG_INCOMPLETE` warning).
- `pr comments` flattens replies in, with `parentId`. `--no-with-replies` returns top-level
  comments only (replies stay nested under `comments`). `pr comment-inline` anchors the line to
  the new version of the file. `pr resolve` takes the thread's root comment and
  `--comment-version` (default `0`; `pr comments` reports each comment's `version`).
- `pr diff <id>`: `data.diff` is Bitbucket's JSON diff structure as a string, not unified diff
  text. `pr files` is one request of up to 1000 changes; an entry that Bitbucket returns as a
  path object comes back as that object in a JSON string.
- `pr needs-work` marks needs-work as the token's user, adding them as a reviewer first when
  they aren't one. That addition stays if the status change then fails. `pr add-reviewer`
  adds `--user`.
- `pr builds` and `commit status` return one page of statuses, at Bitbucket's default size
  (25), for the newest commit.

## Pull requests on Cloud

`--reviewers` takes a comma-separated list of **Atlassian account ids** (`557058:abc12345-…`),
or `{uuid}`s in braces, as `pr get` and `repo default-reviewers` show them; Bitbucket Cloud has
no usernames in its API. `pr list --query` filters with Bitbucket's query language, for example
`--query 'author.account_id = "557058:abc12345"'` or
`--query 'source.branch.name = "feature/retries"'`, where Data Center has `--author` and
`--reviewer`. `--updated-since` takes an ISO 8601 date (midnight UTC) or a date and time with a
zone, and goes to Bitbucket as `updated_on >= <instant>` in the same query, after any `--query`
in parentheses.

`pr get <id> --include reviews,checks,commits,files` adds an `included` object holding only the
lists named, each as Bitbucket returns it with every page read: `reviews` (the activity entries
holding an `approval` or `changes_requested`), `checks` (the build statuses `pr builds`
returns), `commits`, and `files` (the diffstat entries, with `lines_added` and `lines_removed`
for each file). Each list costs more requests; an unknown name is refused before any is sent.

## Notes on Cloud pull requests

- `pr diff <id>` and `pr files` read the pull request first and diff its source commit
  against its destination with `topic=true`, the three-dot diff Bitbucket shows on
  the pull request, so `--path` and `--context-lines` apply. `pr diff --spec` takes one
  commit (against its first parent) or `a..b`. Pass exactly one of an id and `--spec`.
  A pull request from a fork isn't diffed this way: use `--spec` in the fork, or `api`.
- `pr update` reads the pull request first and sends back its current title,
  description and reviewers for anything not given, so nothing is cleared by
  omission. `--reviewers` replaces the whole list.
- `pr merge --delete-branch` sends `close_source_branch`, which deletes the source
  branch after the merge. `--strategy` is one of `merge_commit`, `squash`,
  `fast_forward`, `squash_fast_forward`, `rebase_fast_forward` or `rebase_merge`; left
  out, the repository's default applies. When Bitbucket queues the merge or takes
  longer than it waits (`202`), `data` is `{ pending: true, taskStatus }` with a
  `BITBUCKET_CLOUD_MERGE_PENDING` warning: read `taskStatus` with
  `bitbucket api GET` until its `task_status` is `SUCCESS`.
- `pr needs-work` (`pr request-changes`) requests changes; `pr unapprove` withdraws an approval.
  Adding a single reviewer is `pr update --reviewers` with the whole list.
- `pr comment-inline` anchors `ADDED` and `CONTEXT` lines in the new file (`to`) and
  `REMOVED` lines in the old one (`from`).
- `pr resolve` takes the thread's root comment; one that's already resolved is
  an HTTP `409`.
- `pr current` matches the current git branch against open pull requests' source
  branch. It reads the branch from `.git`, and the workspace and repository from
  `--ws` and `--repo` or the connection, never from the remote.
