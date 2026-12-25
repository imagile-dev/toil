---
area: alation
description: Data sources, schemas, tables, columns, catalog search and Document Hub folders and documents on Alation
---

# Alation (`alation`)

The data catalog: data sources, schemas, tables, columns and Document Hub pages.

```bash
toil alation search customer --select 'results[].{type: otype, id: id, name: name, title: title}'
toil alation table list --search orders --select 'tables[].{id: id, name: name, key: key}'
toil alation table get 7 --columns --select '{title: title, about: description, columns: columns[].name}'
```

- Everything is known by its number. `search` finds one from a word, and `--otype table,column` narrows it.
- `key` is the full name of a table or column: data source, schema, then table.
- Lists return one page: `--limit` (default 100) and `--offset`.
- Creating or updating a document returns a job id. `job get <id>` says when it is done.

## What it can do

Reading, always allowed:

- `token`: status
- `datasource`: list, get
- `schema`: list, get
- `table`: list, get
- `column`: list, get
- `folder`: list, get
- `document`: list, get, schema
- `job`: get
- `search`

Changing, when the connection's `writes` is on:

- `document`: create, update

| Open | For |
|------|-----|
| `alation/reference.md` | Credential, settings, and every command with its flags and what it returns |
