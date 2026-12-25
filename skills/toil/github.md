---
area: github
description: Pull requests, reviews, comments, checks, labels, assignees, issues and projects on GitHub and GitHub Enterprise Server
---

# GitHub and GitHub Enterprise Server (`github`)

Issues, pull requests, checks and project boards, on GitHub and GitHub Enterprise Server.

```bash
toil github issue get 9 --select '{title: title, state: state, labels: labels[].name, body: body}'
toil github issue list --state all --limit 20 --select '[].{number: number, title: title, state: state}'
toil github pr status 7
toil github pr list --owner imagile --repo toil-probe --select '[].{number: number, title: title, by: user.login, draft: draft}'
toil github issue comments 9 --select '[].{by: user.login, at: created_at, text: body}'
toil github issue comment 9 --body "Reproduced on main."
```

- The repository comes from the folder's git remote or the toil project. `--owner` and `--repo` name another.
- `pr status <number>` answers most questions about a pull request in one call: review decision, mergeability, and checks counted into passed, failed and pending.
- `issue list` leaves pull requests out; `pr list` has them. `issue search --query` uses GitHub's search syntax and ignores `--owner` and `--repo`, so put `repo:owner/name` in the query.
- Lists read every page: pass `--limit <n>` unless you want them all.

## What it can do

Reading, always allowed:

- `repo`: file
- `issue`: list, search, get, history
- `milestone`: list
- `project`: list, fields, items
- `pr`: list, get, diff, files, status, comments, review-comments, reviews, reviewers, threads
- `commit`: status, checks
- `check-toil-project`

Changing, when the connection's `writes` is on:

- `repo`: create
- `issue`: create, label, unlabel, assign, unassign, close, reopen, update, link, unlink, categorize
- `project`: status, add
- `pr`: create, update, merge, close, reopen, enable-auto-merge, disable-auto-merge, enqueue, draft, ready, comment, comment-inline, reply, delete-comment, delete-review-comment, approve, request-changes, resolve, add-reviewers, remove-reviewers

| Open | For |
|------|-----|
| `github/setup.md` | Versions, credential and its scopes, settings, how owner and repo are found |
| `github/issues.md` | Issues, sub-issues, labels, assignees, milestones, search and history |
| `github/pull-requests.md` | Pull requests, reviews, threads, comments, checks, merging |
| `github/boards.md` | Projects (v2) boards, their fields and items, moving a card |
| `github/commands.md` | What every command shares (numbers, deletes, paging), and repositories and files |
| `github/categorize.md` | Applying a `toil classify run` plan to issues and pull requests |
