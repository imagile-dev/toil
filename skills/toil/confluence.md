---
area: confluence
description: Pages, spaces, CQL search, comments, labels and attachments on Confluence Data Center and Confluence Cloud
---

# Confluence (`confluence`)

Pages, spaces, comments and attachments, on Confluence Data Center and Confluence Cloud.

```bash
toil confluence page find --space DOCS --title "Release notes" --select '{id: id, title: title, body: body.storage.value}'
toil confluence page search --cql 'space=DOCS AND type=page' --limit 10 --select 'results[].content.{id: id, title: title}'
toil confluence page get 12345 --select '{title: title, version: version.number, body: body.storage.value}'
toil confluence page comments 12345 --select '[].body.storage.value'
toil confluence page update 12345 --body-file notes.html
```

- A page is known by its id: `page find` turns a space and an exact title into one, `page search` finds pages by CQL.
- `body.storage.value` is Confluence's storage format, which is XHTML. `--body` and `--body-file` take the same.
- Read a page before you update it: the body is replaced whole.
- Data Center and Cloud share these commands, but a few exist on one only: the detail pages say which.

## What it can do

Reading, always allowed:

- `page`: get, find, list, children, history, search, comments, labels, attachments
- `space`: list, get
- `attachment`: download
- `check-toil-project`

Changing, when the connection's `writes` is on:

- `page`: create, update, delete, comment, label, unlabel, attach
- `space`: create
- `attachment`: delete

| Open | For |
|------|-----|
| `confluence/setup.md` | Data Center and Cloud differences, versions, credential, settings |
| `confluence/read.md` | Every read command with its flags and result, and paging |
| `confluence/write.md` | Creating, updating and deleting pages, comments, labels, attachments, spaces; the body format |
