---
description: Creating, updating, moving, assigning, commenting, logging work, sprints; people and rich text
---

# Jira: making changes

## Write commands

Every command also takes `--connection <name>`. Write commands (marked ✎) need
`writes: true` on the connection; over MCP they are only
listed when writes are on.

| Command | Arguments and flags | Returns |
|---------|---------------------|---------|
| `issue create` ✎ | `--project --type --summary --description --priority --assignee <user> --labels --parent --field (repeatable) --fields-file --input-file` | The created issue, read back (on Cloud plus `descriptionText`) |
| `issue update` ✎ | `<key> --summary --description --priority --assignee <user> --labels --field --fields-file --input-file --if-unchanged-since` | `{ updated }` |
| `issue transition` ✎ | `<key> --transition <name-or-id>` or `--to <intent-or-status>`, `--if-unchanged-since` | `{ transitioned, transition }`; with `--to`, `meta.transition` says what it resolved to |
| `issue comment` ✎ | `<key> --body` | The comment (on Cloud plus `bodyText`) |
| `issue log-work` ✎ | `<key> --time-spent --comment --started` | The worklog (on Cloud plus `commentText`) |
| `issue label` ✎ / `issue unlabel` ✎ | `<key> --labels a,b` | `{ updated, labelsAdded }` / `{ updated, labelsRemoved }` |
| `issue categorize` ✎ | `--input-file <path>` | `{ connection, scheme, field, changed, unchanged, failed, skipped, counts }`: applies a classification plan; see `jira/categorize.md` |
| `issue assign` ✎ | `<key> --assignee <user> --if-unchanged-since` | `{ assigned, assignee }`: a username on Data Center, an accountId on Cloud |
| `issue link` ✎ | `<key> --target --type` | `{ linked, to, type }` |
| `issue attach` ✎ | `<key> --input-file` | The attachments created |
| `issue set-sprint` ✎ | `<key> --sprint <id> --if-unchanged-since` | `{ updated, sprint }` |
| `sprint create` ✎ (Cloud) | `<name> --board <id> --start --end --goal` | The new sprint, state `future` |
| `sprint update` ✎ (Cloud) | `<sprint> --name --start --end --goal` | The sprint; only what you pass changes |
| `sprint start` ✎ (Cloud) | `<sprint> --start --end` | The now active sprint; start defaults to now, end to its planned end |
| `sprint complete` ✎ (Cloud) | `<sprint> --move-open-to <sprint\|backlog>` | `{ sprint, moved, movedTo }`; issues not done move first, then the sprint closes |

`issue update`, `transition`, `assign` and `set-sprint` take `--if-unchanged-since <instant>`: toil reads
the issue's `updated` just before the write and refuses with `CHANGED_SINCE_READ` if it is
later (`core.md`, **Writing over a newer change**).

```bash
toil jira issue create --project ABC --type Bug --summary "Login broken on Safari" --priority High
toil jira issue transition ABC-123 --transition "In Progress"
toil jira issue transition ABC-123 --to review
toil jira issue comment ABC-123 --body "Reproduced on staging."
toil jira issue log-work ABC-123 --time-spent "2h 30m" --comment "Investigated the failing build"
toil jira issue link ABC-123 --target ABC-456 --type Blocks
toil jira issue set-sprint ABC-123 --sprint 42
toil jira issue create --connection imagile-cloud --project PROJ --type Bug --summary "Login broken" --description "Open the login page in Safari; the button does nothing." --assignee 5b10ac8d82e05b22cc7d4ef5
toil jira issue log-work PROJ-123 --connection imagile-cloud --time-spent "2h 30m" --started 2026-01-15T09:00:00.000+0000
toil jira sprint create "Sprint 7" --board 1 --start 2026-11-02 --end 2026-11-16 --connection imagile-cloud
toil jira sprint start 7 --connection imagile-cloud
toil jira sprint complete 7 --move-open-to backlog --connection imagile-cloud
```

`issue create` takes its project from `--project`, then `project` in `--input-file`, then
the connection's `project`, and `meta.context.inputs.project` says which: `input` for
the flag or the file, `connection` for the setting (`TOIL_JIRA_PROJECT` and
`defaults.jira.project` both report `connection`, not `default`). The `--project` on `issue fields`,
`board list` and `sprint list` never falls back to the connection. `version list` and `component list` take `--project` the way `issue create` does: the flag, a toil project's `project`, then the connection's setting; one without a project is refused.
`--time-spent` takes Jira durations (`1d`, `2h 30m`); `--started` takes Jira's datetime
format (`2024-01-15T09:00:00.000+0000`) and defaults to now on Data Center. Cloud requires it.

## People: usernames and accountIds

On **Data Center**, `--assignee` is a username (`jsmith`). On **Cloud** it is an
**accountId**, never a username or email: Jira Cloud has no usernames in its API. Find
one with `user search --query <name or email>`. People in Cloud output (`assignee`,
`reporter`, `author`) carry `accountId` and `displayName`; an email address appears only
where the person's profile settings allow it.

## Rich text on Cloud (ADF)

On Data Center a description or comment is a string. On Cloud a description, a comment
body and a worklog comment are ADF documents. toil converts them simply, and no more:

- **In** (`--description`, `--body`, `--comment`): plain text. A blank line starts a
  new paragraph; a single line break becomes a hard break. Markdown, wiki markup and
  HTML are **not** interpreted: `**bold**` arrives as those characters. A line break
  has to be a real one: in bash, `$'one\ntwo'`; `\n` inside ordinary quotes is two
  characters.
- **In, from `--input-file`**: `fields.description` may also be an ADF document
  object (`{ "type": "doc", ... }`), sent as it is, for formatting plain text can't
  carry.
- **Out**: Jira's ADF is returned untouched (`fields.description`, `body`,
  `comment`), and a plain-text rendering sits beside it: `descriptionText` on an issue
  (`null` when it has no description), `bodyText` on each comment and `commentText` on
  a worklog. Formatting is dropped; text, mentions, emoji, links, dates, list items
  (`- `, `1. `) and table cells (`a | b`) keep their words.

## Large fields via `--input-file`

`issue create` and `issue update` take `--input-file <path>` (`-` reads stdin on the
CLI) describing the issue as `{ project, issueType, fields: { ... } }`.
`toil jira issue schema` returns its JSON Schema and an example (`--deployment cloud` for
Cloud's, whose descriptions may be ADF and whose people are accountIds). Any string value in
`fields` may be `@path/to/file` to read it from a file. Flags override matching keys from the
file, and each override is reported in `meta.warnings` (`JIRA_CLOUD_INPUT_OVERRIDDEN` on
Cloud).

```bash
toil jira issue schema --example-only > envelope.json   # the example is in .data
toil jira issue schema --deployment cloud --example-only > cloud-envelope.json
toil jira issue create --input-file issue.json --priority Low
```

Over MCP, `-` is refused because stdin carries the protocol; pass a file path.
Relative paths resolve against the directory toil runs in.

## Notes on changes

- `issue create` doesn't check for duplicates. After a timeout, search for the summary
  before retrying: the issue may already exist.
- `issue update` with nothing to change still sends an empty update and reports
  `{ updated }` on Data Center; on Cloud it is `INVALID_INPUT` and nothing is sent.
- `sprint start` refuses a sprint that isn't `future` and one with no end date (Jira
  needs both dates); `sprint complete` refuses one that isn't `active`. `complete` with
  `--move-open-to` lists the issues whose status category isn't Done, moves them (50 a
  call) to the sprint or backlog, then closes the sprint, so a failed close leaves them
  already moved. Without it the open issues stay attached to the closed sprint: Jira moves nothing when the API completes one (checked on Cloud). Jira may refuse a second
  active sprint on one board, and that message is the command's error. None of these
  deletes anything, so they are all on MCP.
- `issue transition` and `issue link` treat an all-digits value as an id and anything
  else as a name (case-insensitive), looked up first, on Cloud.
