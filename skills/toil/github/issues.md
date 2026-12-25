---
description: Issues, sub-issues, labels, assignees, milestones, search and history
---

# GitHub: issues

## Issues

Each issue is GitHub's own, with the issue type in `type`, sub-issue
counts in `sub_issues_summary` and the parent in `parent_issue_url`, where the server
has them.

- `issue create` (`--title`, `--body` or `--body-file <path>` with `-` for stdin,
  repeatable `--label` and `--assignee`).
- `issue update <number>` (a write: `--title`, `--body` or `--body-file <path>` with `-` for stdin,
  `--milestone <number>`, `--type <name>`; `none` takes a milestone or type off). It sends
  only what you pass, in one `PATCH`, and returns the issue. The body is replaced whole, so
  read it first and pass its `updated_at` as `--if-unchanged-since`. GitHub ignores a
  milestone or type from a user who can't push to the repository and still answers 200;
  toil then warns `GITHUB_FIELD_IGNORED`.
- `issue link <number> --target <issue>` (a write) makes the target a sub-issue of
  `<number>`, and `issue unlink` takes it off again (CLI only; both issues stay). The
  target is a number in the same repository, or `owner/repo#number` for one in
  another; GitHub decides which repositories it accepts. GitHub refuses a target that already has a parent. Both return `{ parent, subIssue, linked }`.
- `issue list` (`--state open|closed|all`, default `open`; repeatable `--label`, all
  of which must match; `--assignee`, `--type` with `none` or `*` too; `--sort
  created|updated|comments`, `--direction asc|desc`; `--updated-since <iso>`,
  GitHub's `since`). The issues endpoint mixes pull requests in; toil leaves them out
  (`pr list` has them).
- `milestone list` (`--state open|closed|all`, default `open`): the repository's milestones as GitHub returns them (`number`, `title`, `state`, `due_on`, `open_issues`, `closed_issues`), the values an issue's milestone takes.
- `issue search --query <q>` (GitHub search syntax; `--sort`, `--order`,
  `--updated-since`). toil adds `is:issue`, and `updated:>=<iso>` with
  `--updated-since`, but not `--owner` or `--repo`: scope the query with `repo:`,
  `org:` or `user:`. GitHub serves only the first 1,000 results of a search, so past
  that toil stops with a `GITHUB_SEARCH_CAPPED` warning; a search GitHub timed out
  part of gets `GITHUB_SEARCH_INCOMPLETE`.
- `issue get <number...>`, up to 100 numbers. One number returns the issue
  itself. Several return `{ issues, errors }`, read four at a time, where an issue
  GitHub can't find or answers with an error goes into `errors` as `{ number, code,
  message }`, with a `GITHUB_ISSUES_FAILED` warning; a bad token or a timeout still
  fails the call. `--sub-issues` adds `sub_issues`, each issue's sub-issues, one more
  request per issue.
- `issue history <number>`: the issue's timeline, oldest first, as GitHub returns
  it: `closed` and `reopened` (with `state_reason`), `labeled`, `assigned`,
  `issue_type_added` and `issue_type_changed`, `sub_issue_added`,
  `cross-referenced` (the PRs that mention it), `commented` and the rest.
- `--updated-since` reads a date the way `--created-after` does (a date alone is UTC
  midnight) and sends it as UTC to the second, `2025-01-31T00:00:00Z`.
- Labels and assignees, on an issue or a pull request by its number: `issue label
  <number>` (repeatable `--label`), `issue unlabel <number> --label`, `issue assign
  <number>` and `issue unassign <number>` (repeatable `--assignee`). `pr label`,
  `pr unlabel`, `pr assign` and `pr unassign` are the same commands.
- `issue close <number>` (`--reason completed|not-planned`, sent as `state_reason`; with none, GitHub's own, completed) and `issue reopen <number>`, both writes: a `PATCH` of the issue's `state`, answering with the issue as `issue get` returns it. Like the label commands they take a pull request's number too, and then close or reopen the pull request, as GitHub does (`pr close` is the same request). Merging is `pr merge`.
  Both take `--if-unchanged-since <instant>`: toil reads the issue's `updated_at` just before the `PATCH` and refuses with `CHANGED_SINCE_READ` if it is later (`core.md`, **Writing over a newer change**).
- `issue categorize --input-file <path>` (a write): applies the classification plan that `toil classify run` wrote to the issues and pull requests it names. See `github/categorize.md`.

```bash
toil github issue list --state all --sort updated --direction asc --updated-since 2025-01-31T00:00:00Z --limit 100
toil github issue get 9 10 --sub-issues
toil github issue update 9 --body-file story.md --if-unchanged-since 2026-11-19T10:15:00Z
toil github issue link 9 --target 10
```

## Ticket the work

Before starting work no ticket covers, rank your open issues against it:

```bash
toil github issue search --query "repo:imagile/payments-web is:open assignee:@me" | toil util owi map | toil util owi similar --query "Card payments time out at checkout"
```

Then ask the person, as `core.md`, **Ticket the work**, says: attach the work to a
match (nothing is written), create a sub-task under it, or create a new ticket. A
new ticket is `toil github issue create --title "<text>"`, in the repository
the toil project names. A sub-task is a new ticket too, then
`toil github issue link <parent> --target <new number>`. All are writes,
made only on the person's yes.
