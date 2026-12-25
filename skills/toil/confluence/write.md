---
description: Creating, updating and deleting pages, comments, labels, attachments, spaces; the body format
---

# Confluence: making changes

## Write commands

Every command also takes `--connection <name>`. Write commands (marked ✎) need
`writes: true` on the connection. `page delete` and `attachment delete` run on the CLI only; they are
not MCP tools.

| Command | Arguments and flags | Returns |
|---------|---------------------|---------|
| `page create` ✎ | `--space --title --body or --body-file --parent-id --representation`, `--markdown` (Data Center) | The created page (Cloud adds `bodyText`) |
| `page update` ✎ | `<id> --title --body or --body-file --status --representation`, `--markdown` (Data Center) | The updated page (Cloud adds `bodyText`) |
| `page delete` ✎ | `<id>` | `{ deleted }` |
| `page comment` ✎ | `<id> --body --representation` | The comment (Cloud adds `bodyText`) |
| `page label` ✎ | `<id> --labels a,b` | The labels Confluence reports |
| `page unlabel` ✎ | `<id> --label` | `{ removed, from }` |
| `space create` ✎ | `<key> --name --description` | The created global space; Cloud adds `homepageId`. Confluence makes the homepage itself |
| `page attach` ✎ | `<id> --input-file --comment` | The attachments created |
| `attachment delete` ✎ | `<attachment-id>` | `{ deleted }`; the attachment goes to the trash |

```bash
toil confluence space create KW --name "Kettlewell Engineering" --description "How we build and run payments."
toil confluence page create --space DOCS --title "Runbook" --body-file runbook.html --parent-id 12345
toil confluence page update 12345 --body-file runbook.html
toil confluence page label 12345 --labels runbook,ops
toil confluence page attach 12345 --input-file diagram.png
```

## Body format

Bodies are Confluence **storage format** (XHTML), both ways.

- **Data Center:** `--representation wiki` sends the value under `body.storage` with
  `representation: "wiki"`. `--markdown` converts Markdown to storage format on your
  machine first, with the converter `toil util md --to storage` runs, so the body sent is
  well-formed XHTML; anything storage format can't hold comes back as an `MD_LOSSY`
  warning in `meta.warnings`, and the page is still written. When Confluence rejects a body,
  the error adds the offending line of an XML parse error, and known storage-format
  mistakes behind an HTTP 500 (`<ac:parameter name=…>`, a macro with no `ac:macro-id`).
- **Cloud:** every page and comment is read with `body-format=storage`, so `body.storage.value`
  is the XHTML. Beside it, `bodyText` is a plain-text rendering: tags dropped, blocks on their
  own lines, list items as `- `, table cells joined with ` | `, code macro text kept, macro
  parameters dropped. It's for reading, not for writing back. In (`--body`, `--body-file`)
  is storage-format XHTML, or wiki markup with `--representation wiki`, which Confluence
  converts to storage. Atlassian Document Format isn't offered, and `--markdown` isn't offered
  on Cloud yet: convert with `toil util md --to storage` and pass the result with `--body-file`.
- `--body-file -` reads the body from stdin on the CLI. Over MCP, `-` is refused because
  stdin carries the protocol; pass a file path. Files resolve inside the workspace.

## Notes on changes

- `page update` reads the current version and sends the next one, keeping the title unless
  `--title` is given. Data Center sends no body when none is given. Cloud requires a body on
  every update, so with no `--body` or `--body-file` the current storage body is sent back
  unchanged (a rename). Cloud's `--status draft` sends version 1, as Atlassian documents for a
  change to draft, and deletes any draft the page already has. `--representation` without a
  body is `INVALID_INPUT` on Cloud.
- Cloud `page create` without `--parent-id` puts the page under the space's homepage, as the
  API does.
- Cloud `page label` and `page unlabel` use v1, since v2 can't write labels. Labels are added
  with the `global` prefix. `page unlabel` sends the label as a query parameter, so any label
  can be removed.
- `page attach` always creates a new attachment; a file name already on the page isn't added
  as a new version. On Cloud it uses v1 multipart with `X-Atlassian-Token: nocheck`, and the
  file name is the path's last segment, with `/` or `\` splitting it on every platform.
- `page delete` and `attachment delete` move the item to the trash; neither purges.
