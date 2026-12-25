---
description: Every read command with its flags and result; search, paging, history, any endpoint
---

# Jira: reading

## Read commands

Every command also takes `--connection <name>`.

| Command | Arguments and flags | Returns |
|---------|---------------------|---------|
| `issue get` | `<key...>` (up to 100) | The issue as Jira returns it; registered custom fields under their friendly names. On Cloud plus `descriptionText`. With several keys, `{ issues, errors }` |
| `issue history` | `<key> --limit --cursor` | The issue's change history: `id`, `author`, `created`, `items` |
| `issue schema` | `--deployment <server\|cloud> --example-only` | `{ schema, example }` for `--input-file`, or just the example; needs no connection, so it takes the deployment as a flag (Data Center by default) |
| `issue transitions` | `<key>` | Transitions available now |
| `issue comments` | `<key> --limit --cursor` | Every comment, or a page of them (on Cloud each with `bodyText`) |
| `issue search` | `--jql` or `--jql-file`, `--limit --start-at --cursor --updated-since --changelog --fields --more-fields` | Data Center: `{ issues, total, startAt, maxResults }`. Cloud: `{ issues, maxResults, isLast }`. `--start-at` is Data Center only |
| `issue attachments` | `<key>` | Attachments (id, filename, size, mimeType, content) |
| `issue download` | `<key> <attachment-id> --dir` | `{ saved, filename, size }`; saves to `.toil/` by default |
| `issue fields` | `--discover --custom-only --project --issue-type` | Registered fields, or Jira's field list with `suggestedType` and `allowedValues` |
| `field discover` | `--project <key>` (`--per-type 1-3`, `--limit`) or `--issue <key>` (repeatable) | `{ issueTypes, fields, commands }`: per issue type, the custom fields that hold a value on the sample, each with an example, an alias and the OWI field it likely is; see **Finding custom fields** |
| `project list` (Cloud) | `--query --limit --cursor` | Every visible project, or a page of them |
| `project get` (Cloud) | `<project>` | The project |
| `user search` (Cloud) | `--query --limit --cursor` | One page of matching users, with `accountId` |
| `board list` | `--project --limit --cursor` | Boards (id, name, scrum or kanban) |
| `sprint list` | `--board` or `--project`, `--state active,future,closed`, `--limit --cursor` (with `--board`) | Sprints with dates and goal |
| `version list` | `--project --limit --cursor` | The project's versions as Jira records them (`id`, `name`, `released`, `archived`, `startDate`, `releaseDate`, `overdue`), the values a fix version can take |
| `component list` | `--project --limit --cursor` | The project's components as Jira records them (`id`, `name`, `description`, `lead`, `assigneeType`) |
| `sprint get` (Cloud) | `<sprint>` | The sprint as Jira returns it (state, dates, goal, board) |
| `api` (Data Center) | `<method> <path> --query key=value (repeatable) --body-file --content-type` | The response body; see **Any endpoint** below. ✎ for `POST`, `PUT`, `PATCH`, `DELETE` |
| `check-toil-project` | `--toil-project <name\|file>` (or the folder's toil project) | `{ toil project, connection, env, ok, checked, checks, unchecked }`: each project and field id the toil project names, found or not; exit 1 when one is missing |

Over MCP the same commands are tools named after the path, with spaces and
hyphens as underscores (`jira_issue_get`, `jira_sprint_list`,
`jira_issue_log_work`), taking camelCase fields named after the arguments and
flags (`key`, `issueType`, `limit`, `attachmentId`). Cloud has no tools of its own
(`jira_cloud_*` is gone): the same tool runs on the connection you name.

```bash
toil jira issue get ABC-123
toil jira issue search --jql 'project = ABC AND status = "In Progress"' --limit 20
toil jira issue search --jql-file query.jql --fields summary,status,"Story Points"
toil jira issue search --jql 'project = ABC' --more-fields fixVersions,components
toil jira sprint list --project ABC --state active,future
toil jira issue download ABC-123 10001 --dir downloads
toil jira field discover --project ABC --per-type 1
toil jira user search --query smith --connection imagile-cloud
toil jira project get PROJ --connection imagile-cloud
toil jira sprint list --project PROJ --state active --connection imagile-cloud
```

`issue search` without `--limit` pages through every match, so bound broad queries.

## Search and paging

```bash
toil jira issue search --jql 'project = ABC' --limit 100
toil jira issue search --jql 'project = ABC' --limit 100 --cursor 100
toil jira issue search --jql 'project = ABC ORDER BY updated' --updated-since 2026-10-01T09:30:00Z
toil jira issue history ABC-123
toil jira issue get ABC-1 ABC-2 ABC-7
toil jira issue comments ABC-123 --limit 50
```

These are what a sync needs: read everything once, then only what changed.

- **Paging.** Every list and search pages the same way. Without `--limit`, it
  returns every item. With one, it returns that many and `meta.page.nextCursor`
  says where the next page starts; pass it back as `--cursor`, unchanged. `null`
  means that was the last page. `issue transitions`, `issue attachments` and
  `issue fields` have no paging, because Jira sends each of them whole.
  `sprint list` pages only with `--board`, since `--project` gathers sprints
  from several boards. On Data Center `meta.page.nextCursor` is also the `--start-at`
  for the next page.
- **Cloud's search** is the enhanced JQL search, which pages by token and reports **no
  total**. With `--limit N` it returns at most N, `isLast` says whether that was all, and
  the cursor (with `--limit`) resumes it. `maxResults` in `data` is how many issues came
  back. `--start-at` doesn't exist there, since the API has no offsets. `--fields` takes
  field ids or registered names; the default is summary, status, priority, assignee,
  issuetype, project, created, updated, labels, reporter and every registered custom field.
  `user search` is always one page; a full page hands out a cursor, which may lead to an
  empty one.
- **`--updated-since <iso>`** on `issue search` adds `updated >= "<instant>"` to the JQL,
  before any `ORDER BY`, with your JQL in parentheses. The instant is an ISO 8601
  date (`2026-10-01`, read as midnight UTC) or a date and time with a zone
  (`2026-10-01T09:30:00Z`). JQL has no time zones, so toil reads your profile's
  zone from `/rest/api/2/myself` (`/rest/api/3/myself` on Cloud) and writes the instant
  in it, rounded down to the minute; an issue near the boundary can come back twice, never
  not at all. If Jira names no zone it knows, toil writes UTC and warns with
  `JIRA_TIME_ZONE` (`JIRA_CLOUD_TIME_ZONE` on Cloud). On its own, `--updated-since` is the
  whole query.
- **`--changelog`** on `issue search` returns each issue with its change history inline
  (`changelog: { startAt, maxResults, total, histories }`), so reading the history of many
  issues is one search instead of one `issue history` call per issue. It is Jira's own
  changelog, in the order Jira sends it (Cloud: newest first, at most 20 entries;
  `jira issue history` reads the whole history, oldest first). It sends `expand=changelog`
  (`"expand": ["changelog"]` in the Data Center POST body, `"expand": "changelog"` in
  Cloud's). A `JIRA_CHANGELOG_TRUNCATED` warning (`JIRA_CLOUD_CHANGELOG_TRUNCATED` on Cloud)
  names issues that may be cut short, how many of the issues: `total` is more than the
  entries sent, the entries fill the page, or Jira sent no `total` or `maxResults`; toil
  leaves the data as Jira sent it, and `issue history <key>` reads the whole history of one.
  Without the flag nothing changes.
- **`issue history`** returns the history entries Jira records for an issue, each
  with `id`, `author`, `created` and `items` (`field`, `fieldtype`, `from`,
  `fromString`, `to`, `toString`, and `fieldId` on Cloud). Data Center sends the history
  with the issue (`expand=changelog`), all at once, and `--limit` / `--cursor` page it. If
  Jira reports more entries than it sent, a `JIRA_CHANGELOG_TRUNCATED` warning says so.
  Cloud reads `/rest/api/3/issue/{key}/changelog`, oldest first, with `author` an
  `accountId`.
- **Several issues.** Give `issue get` several keys (up to 100) and it returns
  `{ issues, errors }`: the issues in the order you asked, and each key that couldn't
  be read as `{ key, code, message }` (`NOT_FOUND`, or `HTTP` for another refusal),
  with a `JIRA_BULK_PARTIAL` warning (`JIRA_CLOUD_BULK_PARTIAL` on Cloud). A rejected
  token or a network failure fails the whole call. Data Center has no bulk endpoint,
  so toil sends one request per key, five at a time. Cloud reads them in one
  `POST /rest/api/3/issue/bulkfetch`, with never more than one error per key: Jira
  leaves out a key it can't find or won't show, returns a moved issue under its new
  key, and names an issue it couldn't fetch only by id. A key asked for by id that Jira
  couldn't fetch is `HTTP` with Jira's message. A key with no answer is `NOT_FOUND`
  when everything else Jira sent is accounted for; otherwise it's `UNMATCHED`, with a
  message naming the issues returned under other keys and the ids Jira couldn't fetch,
  since the answer doesn't say which is which. Issues returned under another key still
  come back, after the others. One key returns the issue itself. Over MCP, `key` takes a
  string or a list.

## Notes on reading

- `issue download` never replaces a file. If one of the same name is already in the target directory, it fails with `INVALID_INPUT`; delete the file or pass a different `--dir`.
- `issue download` saves a name Windows would read as another file under one it won't: a device name such as `CON` or `nul.txt` gets a leading `_`, a `:` and what follows it is dropped, as are trailing dots and spaces, and the characters Windows forbids become `_`. `filename` is still the name Jira gave; `saved` is where the file went. The same holds on every platform.
- `issue download` only ever sends the token to `baseUrl`'s host. If Jira names
  another host for the file, toil fetches the same path from `baseUrl` and warns. On Cloud it
  asks for the bytes with `GET /rest/api/3/attachment/content/<id>?redirect=false`, so the
  request never leaves your site; `issue attach` uploads as multipart with
  `X-Atlassian-Token: no-check`.
- `sprint list --project` on Cloud reads scrum and team-managed (`simple`) boards and skips
  kanban ones. A team-managed board whose project hasn't turned sprints on answers 400;
  it's skipped with a `JIRA_CLOUD_NO_SPRINTS` warning naming it. Any other failure is
  the command's error.
- Issue keys and ids are sent as one URL path segment each, encoded, so a `/` or `?` in
  one can't change the endpoint called. A project key from `--project`, the
  connection's `project` setting, a toil project or `--input-file` that holds `/`, `\`, `?`,
  `#`, `%` or a control character is refused with `INVALID_INPUT`.
- A 429 is retried after the delay Jira asks for, as in every area.

## Any endpoint: `jira api` (Data Center)

When no command above covers an endpoint, `jira api` calls it directly. It sends
the connection's own credential, the same way every other `jira` command does,
to a path under the connection's `baseUrl`. It is Data Center only: on a Cloud
connection it fails with `UNSUPPORTED` before anything is sent.

```bash
toil jira api GET /rest/api/2/myself
toil jira api GET /rest/api/2/issue/ABC-123/remotelink
toil jira api GET /rest/agile/1.0/board/12/backlog --query fields=summary --query maxResults=20
toil jira api POST /rest/api/2/version --body-file version.json
toil jira api PUT /rest/api/2/issue/ABC-123/watchers --body-file user.json --content-type application/json
```

- **The path** is relative to `baseUrl` (a context path such as `/jira` is kept),
  with or without a leading `/` (in Git Bash on Windows, leave it off: the shell
  rewrites `/rest/...` into a file path, which is refused). A full URL, a scheme, `//host`, a leading
  backslash or a `.` / `..` segment is refused with `INVALID_INPUT` before anything
  is sent, so the token never leaves the connection's host.
- **The method decides the gate.** `GET` and `HEAD` are reads. `POST`, `PUT`,
  `PATCH` and `DELETE` are writes: they need `writes: true` on the connection. `DELETE` works only on the CLI: over MCP, `jira_api`
  refuses it with `INVALID_INPUT`.
- **`--query key=value`** adds a query parameter; repeat it for more, or to repeat
  a key. **`--body-file <path>`** sends that file (inside the workspace, or `-` for
  stdin) as the body, as `application/json` unless `--content-type` says
  otherwise.
- **Output:** a JSON body is `data`, parsed. A text body (`text/*`, XML, or no content
  type) is `data` as text. Any other body is binary: `data` is its bytes as base64,
  with an `API_BINARY` warning (use `issue download` to save an attachment).
  Text and binary are capped at 1 MB, with an `API_TRUNCATED` warning when the body
  was longer. An empty body (a `204`,
  a `HEAD`) is `null`. `meta.response` is `{ status, contentType }`. Errors use the
  usual codes (`AUTH`, `NOT_FOUND`, `HTTP`, `NETWORK`) with Jira's own message. A
  body labelled JSON that doesn't parse comes back as text, with an `API_NOT_JSON`
  warning.
- **Over MCP** it's the `jira_api` tool, with `method`, `path`, `query` (an array of
  `key=value` strings), `bodyFile` and `contentType`.

Prefer a wrapped command when one exists: it knows the endpoint's paging, custom
fields and quirks, and `jira api` doesn't.

## Ticket the work

Before starting work no ticket covers, rank your open issues against it:

```bash
toil jira issue search --jql "assignee = currentUser() AND statusCategory != Done" --fields summary,description,status,issuetype,labels,parent | toil util owi map | toil util owi similar --query "Card payments time out at checkout"
```

Then ask the person, as `core.md`, **Ticket the work**, says: attach the work to a
match (nothing is written), create a sub-task under it, or create a new ticket. A
sub-task is
`toil jira issue create --type Sub-task --parent PAY-12 --summary "<text>"`
(the project may name the type differently, `Subtask` on Cloud); a new ticket takes the project and type
from the toil project and the connection. Both are writes, made only on the person's yes.
