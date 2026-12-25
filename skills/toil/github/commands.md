---
description: What every command shares (numbers, deletes, paging), and repositories and files
---

# GitHub: what every command shares

## Commands

Every command is `toil github <resource> <action> [ids...]`, and its MCP tool is the
path with underscores (`github_pr_get`, `github_commit_checks`). Numbers (`<number>`,
`<comment-id>`, `--line`) are read as whole numbers from the start of the text, so
`12abc` is 12. Write commands need `writes` on the connection. The
deletes (`pr delete-comment`, `pr delete-review-comment`, `issue unlabel`,
`issue unassign`, `issue unlink`, `pr remove-reviewers`) run on the CLI only and are never MCP tools.
Owner, repo, labels and refs go into request paths as typed; a value that would make a
`.` or `..` path segment is refused with `INVALID_INPUT`.

- **Repositories:** `repo create` (`--name`, `--description`, `--private`,
  `--auto-init`), and `repo file <path>` (`--ref`), one file through the contents
  API: GitHub's record plus `text`, the file decoded as UTF-8 (null, with a
  `GITHUB_FILE_NOT_INLINED` warning, over 1 MB). A folder is refused.

## Paging

Lists page 100 at a time until a short page, and stop with an error after 1,000 pages.
Every list (`pr list`, `pr files`, `pr comments`, `pr review-comments`, `pr reviews`,
`commit checks`, `issue list`, `issue search`, `issue history`, `milestone list` and the three `project`
lists) reads every page by default. `--limit <n>` stops after `n` items and sets
`meta.page.nextCursor`; pass it back as `--cursor` with the same `--limit` for the next
`n`, until `nextCursor` is `null`. On `pr list`, `--limit` counts the pull requests that
pass `--author` and the date filters, `--updated-since` included.

```bash
toil github repo file .github/CODEOWNERS
```
