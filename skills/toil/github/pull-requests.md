---
description: Pull requests, reviews, threads, comments, checks, merging
---

# GitHub: pull requests

## Pull requests

- **Pull requests** (`<number>` is the pull request number): `pr list` (`--state
  open|closed|all`, default `open`; `--head user:branch`, `--base`; `--author` and
  `--created-after`/`--created-before`, ISO 8601, are filtered as each page comes in,
  the author case-insensitively; a date alone is UTC midnight, a date-time with no zone
  local time; `--updated-since <iso>` keeps pull requests updated at or after it, and
  asks GitHub for the most recently updated first, `sort=updated&direction=desc`, so
  reading stops after the page that reaches an older one), `pr get <number>`
  (`--include reviews,checks,commits,files`, any of them, adds `included`, an object
  holding only the lists asked for, each GitHub's own records with every page read:
  `reviews`, `checks` (the check runs on the head commit, `head.sha`), `commits` and
  `files`; each list is one more request, more to page; GitHub serves at most 250
  commits and 3000 files of a pull request, and a list that long gets a
  `GITHUB_LIST_CAPPED` warning; an unknown name is `INVALID_INPUT`), `pr create`
  (`--title`, `--head`, `--base`
  defaulting to `targetBranch` then `main`, `--body`/`--body-file`, `--draft`),
  `pr update <number>` (`--title`, `--body`, `--base`), `pr merge <number>` (`--method
  merge|squash|rebase`, default `merge`, always sent; `--commit-title`,
  `--commit-message`), `pr close <number>`, `pr reopen <number>`, `pr draft <number>`,
  `pr ready <number>`.
- **Merging:** `pr enable-auto-merge <number>` and `pr enqueue <number>` (`--method`,
  `--match-head-commit <sha>`), `pr disable-auto-merge <number>`.
- **Comments:** `pr comments <number>` and `pr comment <number> --body` (the general
  comments, which work on an issue's number too; `issue comments` and `issue comment`
  are the same commands), `pr review-comments <number>`,
  `pr comment-inline <number>` (`--commit`, `--path`, `--line`, `--body`, `--side
  LEFT|RIGHT`, default `RIGHT`), `pr reply <number> <comment-id> --body`,
  `pr delete-comment <comment-id>`, `pr delete-review-comment <comment-id>`.
- **Diff and files:** `pr diff <number>` returns `{ diff }`, the unified diff as text;
  `pr files <number>`.
- **Reviews:** `pr reviews <number>`, `pr approve <number>` (`--body` optional),
  `pr request-changes <number>` (`--body` required), `pr reviewers <number>`,
  `pr threads <number>` (thread ids for `pr resolve`; the first 100 threads with a
  `GITHUB_REVIEW_THREADS_TRUNCATED` warning past that, and the first 10 comments of
  each), `pr resolve <thread-id>`, `pr add-reviewers <number>` and
  `pr remove-reviewers <number>` (repeatable `--reviewer` and `--team-reviewer`, at
  least one).
- **Status:** `commit status <ref>` (the combined status; GitHub's first 30 statuses),
  `commit checks <ref>`, `pr status <number>` (review decision, mergeability, draft
  and auto-merge state, and the first 100 checks counted into `checks.passed`,
  `failed`, `pending` and `other`).

```bash
toil github pr list --state all --author octo-dev
toil github pr list --state all --updated-since 2025-01-31T00:00:00Z --limit 50
toil github pr get 7 --include reviews,checks
toil github --owner imagile --repo toil-probe pr status 7
toil github pr create --title "Add the probe" --head feature --body-file pr.md
```
