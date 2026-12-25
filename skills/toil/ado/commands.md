---
description: What every command shares (ids, paging, output), projects, and any other endpoint
---

# Azure DevOps: what every command shares

## Commands

Commands are `toil ado <resource> <action> [ids...] [--flags]`. Ids are positional:
the resource's id first, then a sub-item's (attachment, thread, comment). Every command
also takes `--connection <name>`. Write commands need `writes: true` on the connection. The tables and lists below say which deployment has
each command or flag.

Server and projects:

- `whoami`: The connection data: the authenticated user (`authenticatedUser.id` is the
  identity id the vote commands use), the instance and the deployment. On Server it is
  the collection's, on Services the organization's.
- `connection-data` (Server): The same as `whoami`.
- `collection list` (Server): The server's project collections.
- `project list`: Every team project in the collection (Server) or organization
  (Services).
- `project get <name>`: One team project by name (Services also by id).

## Paging

`project list`, `pipeline list`, `run list`, `pr list`, `pr builds`,
`work-item search`, `work-item history`, `work-item feed`, `work-item link-feed` and (Services) `work-item comments` return the
whole list by default. With `--limit <n>` they return at most that many and set
`meta.page.nextCursor`; pass it back as `--cursor`, with the same `--limit`, for the
next page, until it's `null`. `run list` takes `--limit` or `--top`, not both. Every
list except `work-item search` (one request) reads page by page and stops with an
`HTTP` error after 1,000 pages, naming the list.

Over MCP the same commands are tools named after the path, with spaces and
hyphens as underscores (`ado_work_item_get`, `ado_pr_comment_inline`), and a
positional id is the `id` field.

## Output, Server and Services

`data` is the server's own JSON, so each deployment returns its own API's shape, and
where they agree it is the same one. `toil util owi map` reads `work-item get`,
`work-item get-many`, `work-item history` and `work-item iterations` output from either
into Open Work Items, with `source.deployment` saying which. The differences, for anything
that reads both:

- **Work items** have the same shape: `id`, `rev`, `fields` keyed by reference name,
  `relations`, `url`. On Services every `url` is under the organization
  (`https://dev.azure.com/<org>/_apis/...`) with no collection segment.
- **Identities** (`System.AssignedTo`, `System.CreatedBy`, `createdBy`, `reviewers`)
  are the same object, `{ displayName, id, uniqueName, url, imageUrl, descriptor }`,
  but on Services `uniqueName` is the user's sign-in email, `descriptor` starts with
  `aad.` (or `msa.`), and `url` is on `vssps.dev.azure.com`. On Server `uniqueName` is
  often `DOMAIN\user`.
- **Warning codes** are the same where the idea is: `ADO_WORK_ITEMS_MISSING` on both.
  `ADO_TYPE_UNKNOWN` and `ADO_DEFAULT_TEAM` are Services'.

## Any endpoint: `ado api` (Services)

When no command above covers an endpoint on a Services connection, `ado api` calls it
directly. It sends the connection's own token, the same way every other `ado` command
does, to a path under the organization URL. Add `api-version` yourself:

```bash
toil ado api GET _apis/projects --query api-version=7.1 --connection imagile-ado
toil ado api GET Imagile/_apis/wit/workitemtypes --query api-version=7.1 --query '$expand=states' --connection imagile-ado
toil ado api PATCH _apis/wit/workitems/42 --query api-version=7.1 --body-file patch.json --content-type application/json-patch+json --connection imagile-ado
```

- **The path** is relative to `baseUrl`, with or without a leading `/` (in Git Bash
  on Windows, leave it off: the shell rewrites `/_apis/...` into a file path, which is
  refused). A full URL, a scheme, `//host`, a leading backslash or a `.` / `..`
  segment is refused with `INVALID_INPUT` before anything is sent, so the token never
  leaves the connection's host.
- **The method decides the gate.** `GET` and `HEAD` are reads. `POST`, `PUT`,
  `PATCH` and `DELETE` are writes: they need `writes: true` on the connection. `DELETE` works only on the CLI: over MCP,
  `ado_api` refuses it with `INVALID_INPUT`.
- **`--query key=value`** adds a query parameter; repeat it for more, or to repeat
  a key. **`--body-file <path>`** sends that file (inside the workspace, or `-` for
  stdin) as the body, as `application/json` unless `--content-type` says otherwise.
  A work item change is `application/json-patch+json`.
- **Output:** a JSON body is `data`, parsed. A text body (`text/*`, XML, or no content
  type) is `data` as text. Any other body is binary: `data` is its bytes as base64,
  with an `API_BINARY` warning. Text and binary are capped at 1 MB, with an
  `API_TRUNCATED` warning when the body was longer. An empty body (a `204`, a `HEAD`)
  is `null`. `meta.response` is `{ status, contentType }`. Errors use the usual codes
  (`AUTH`, `NOT_FOUND`, `HTTP`, `NETWORK`) with Azure DevOps's own message. A body
  labelled JSON that doesn't parse comes back as text, with an `API_NOT_JSON` warning.
- **Over MCP** it's the `ado_api` tool, with `method`, `path`, `query` (an array
  of `key=value` strings), `bodyFile` and `contentType`.

Prefer a wrapped command when one exists: it knows the endpoint's paging and quirks,
and `ado api` doesn't. On a Server connection it fails with `UNSUPPORTED`.
