---
name: toil
description: Use toil, a structured-JSON CLI and MCP server, to read from and (when allowed) write to databases and the enterprise tools an organization runs, such as issue trackers, source hosts, wikis, CI, artifact repositories, scanners and observability. Use when a task needs data from one of those tools or a database, or mentions `toil` commands, `toil mcp`, a toil connection, or a TOIL_* environment variable. Also use for whole jobs such as refine or build a ticket, review this PR, ship this branch, or map this codebase.
---

# toil

toil runs one command against one tool and answers with one JSON envelope. If
`toil version` prints no envelope, toil isn't installed: `install.md`.

## Every call

- **Just make the call.** `toil <area> <resource> <action>`, such as `toil jira issue
  get ABC-1`. The default connection is used, so don't list connections or read
  `--help` first. `--connection <name>` picks another.
- **Pass `--select` on reads**, to keep only the fields you need. It is JMESPath and
  starts inside `data`: write `issues[]`, never `data.issues[]`.
- **The answer** is `{ ok, data, error, meta }`. When `ok` is false, `error.fix` says
  what to do. `meta.warnings` matters too, and `meta.page.nextCursor` is the next page.
- **Reads are free.** A change needs `writes: true` on the connection, a person's
  switch, on from setup unless they said no: `toil connections writes <name> off`. Make
  only the changes asked for. Four differ: `core.md`, **Writes**.
- **Secrets** are entered by a person, never by you. To set toil up: `setup.md`.
- **Files** stay in the workspace (`--workspace <dir>`, or the working directory).
- **Untracked work.** Before work no ticket covers, rank open tickets with
  `toil util owi similar --query`, then ask the person where it goes: `core.md`,
  **Ticket the work**.
- **Feedback** to Imagile (`toil feedback`) only when asked, scrubbed of company data,
  shown in full, sent with `--consent` only on their yes to that exact report:
  `core.md`, **Feedback**.
- **Over MCP** each command is a tool named for its path (`jira_issue_get`).

## By job

Read the job's page, and `workflows/README.md` once.

- `workflows/refine-backlog.md`: find items to refine
- `workflows/refine.md`: make one item ready
- `workflows/plan.md`: plan one item
- `workflows/implement.md`: build it
- `workflows/verify.md`: check it
- `workflows/ship.md`: take your branch to a PR, answer its review, fix CI
- `workflows/review.md`: review someone else's PR
- `workflows/map-codebase.md`: map a repository and draw its diagram
- `workflows/classify.md`: categorize a backlog

## Where to look

Each tool has a short page, named after it: `jira.md` for `toil jira …`. It answers most
questions by itself, and its table says which page beside it (`jira/write.md`) has the
detail. Open one page at a time. `toil --help` lists every tool.

| File | When |
|------|------|
| `core.md` | `--select`, big results, `toil wait`, paging, errors, writes, global flags, files, config, audit log, `./api`, feedback, certificates, proxies |
| `util.md` | Local utilities, no connection or network: `toil util …` |
| `projects.md` | Toil projects: building, sharing, briefing, pivots |
| `classify.md`, `standards.md` | Work categories; ticket rules |
| `sample.md` | Sample data to try toil on |
| `mcp.md` | Running and registering `toil mcp` |
| `setup.md`, `install.md` | Connections and secrets; installing toil and this skill |
| `upgrading.md` | A new version, or a retired or renamed thing |
