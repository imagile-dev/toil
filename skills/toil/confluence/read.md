---
description: Every read command with its flags and result, and paging
---

# Confluence: reading

## Read commands

Every command also takes `--connection <name>`.

| Command | Arguments and flags | Returns |
|---------|---------------------|---------|
| `page get` | `<id>`, `--expand` (Data Center) | The page. Data Center: default expand `body.storage,version,space,ancestors`. Cloud: the storage body plus `bodyText` |
| `page find` | `--space --title` | The page with that exact title (Cloud adds `bodyText`), or `NOT_FOUND` |
| `page list` | `--space --limit`, `--offset` (Data Center), `--cursor` (Cloud) | Every page in the space (or `--limit` of them); Cloud returns no bodies |
| `page children` | `<id>` | Every child page; Cloud lists folders, whiteboards, databases and embeds too, each with its `type` |
| `page history` | `<id>` | Data Center: the history metadata. Cloud: every version |
| `page search` | `--cql --limit --expand`, `--offset` (Data Center), `--cursor` (Cloud) | Confluence's search result, one page (25 by default) |
| `page comments` | `<id>` | Top-level comments, with storage bodies (Cloud: footer comments, plus `bodyText`) |
| `page labels` | `<id>` | Every label |
| `space list` | `--type --limit`, `--cursor` (Cloud) | Every space (or `--limit` of them) |
| `space get` | `<key>` | The space, with its plain-text description |
| `page attachments` | `<id>` | Every attachment on the page |
| `attachment download` | `<attachment-id> --dir` | `{ saved, filename, size }`; saves to `.toil/` by default |
| `check-toil-project` (Data Center) | `--toil-project <name\|file>` (or the folder's toil project) | `{ toil project, connection, env, ok, checked, checks, unchecked }`: each space the toil project names (`space`, `spaces`), found or not; exit 1 when one is missing |

Ids, space keys and labels go into URL paths encoded, each as one segment, so a `/`,
`\`, `?`, `#` or `%` in one is part of the name (label `a/b` is sent as `a%2Fb`). One
that is a `.` or `..` segment, bare or between slashes (`../space/DOCS`), is refused
with `INVALID_INPUT` before anything is sent. On Cloud an id containing `/`, `\`, `?` or `#`
is refused the same way.

Over MCP the same commands are tools named after the path, with spaces and hyphens
as underscores (`confluence_page_get`, `confluence_attachment_download`), taking
camelCase fields named after the arguments and flags (`id`, `bodyFile`, `parentId`).

```bash
toil confluence page get 12345
toil confluence page find --space DOCS --title "Release notes"
toil confluence page search --cql 'space=DOCS AND type=page AND text~"runbook"' --limit 10
toil confluence page list --space DOCS --limit 50
toil confluence attachment download 98765 --dir downloads
toil confluence page list --space DOCS --limit 50 --connection imagile-wiki
toil confluence page search --cql 'space=DOCS AND type=page' --limit 10 --connection imagile-wiki
toil confluence attachment download att98765 --dir downloads --connection imagile-wiki
```

On a Cloud connection an attachment id starts with `att`, and a list pages with `--cursor`.

## Paging

**Data Center** lists page through everything, 25 at a time: `page list` and `space list`
without `--limit`, and the other lists always. `--limit` caps the total and `--offset`
(`page list`, `page search`) says where to start. A `--limit` that isn't a positive whole
number (`abc`, `0`) usually returns an empty list, with a `CONFLUENCE_LIMIT_INVALID` warning.
`page search` returns one page, as Confluence returns it: raise `--limit` or advance
`--offset` for more.

**Cloud** lists page by cursor. Without `--limit`, `page list` and `space list` read every
page of results. With `--limit N` they return at most N, and `meta.page.nextCursor` resumes:
pass it back as `--cursor` with `--limit`. Every other list (`page children`, `page history`,
`page comments`, `page labels`, `page attachments`) is read in full. Paging stops after 1,000
requests with an error naming the list. `page search` returns one page, as Confluence returns
it (`results`, `size`, `totalSize`, `_links`), 25 results unless `--limit` says otherwise.
When there are more, `meta.page.nextCursor` is the cursor from its `_links.next`: pass it as
`--cursor` (with the same `--cql`) for the next page.

## Notes on reading

- Cloud `page children` uses v2's direct children, which lists folders, whiteboards, databases
  and embeds beside child pages; each result's `type` says which.
- Cloud `page comments` reads footer comments only, top level only: no replies and no inline
  comments. `page comment` adds a footer comment.
- `attachment download` never replaces a file: one of the same name in the target directory
  fails with `INVALID_INPUT`. The file name is the attachment title's last path segment, made
  safe to save on any platform: a device name such as `CON` gets a leading `_`, a `:` and what
  follows it is dropped, as are trailing dots and spaces, and the characters Windows forbids
  become `_`. The token only ever goes to `baseUrl`'s host: a Data Center download link naming
  another host is fetched from `baseUrl` instead, with a `CONFLUENCE_ATTACHMENT_HOST` warning
  (`CONFLUENCE_CLOUD_ATTACHMENT_HOST` on Cloud). On Cloud the attachment is read first, then
  its `downloadLink` is fetched under `baseUrl/wiki` with the credential. Confluence answers
  with a redirect to a signed URL on Atlassian's media host; toil follows it with **every
  header dropped**, so the credential stays on your site.
- A 429 is retried after the delay Confluence asks for, as in every area.
