---
area: elasticsearch
description: Cluster health, the index list, and search and count with Query DSL or a Lucene query string on Elasticsearch
---

# Elasticsearch (`elasticsearch`)

Cluster health, indices, and searching and counting documents.

```bash
toil elasticsearch index list --pattern 'logs-*' --select 'indices[].{name: index, docs: "docs.count"}'
toil elasticsearch index search logs-app --q "level:error" --sort "@timestamp:desc" --limit 20 --select 'hits[]._source.{at: "@timestamp", message: message}'
toil elasticsearch index count logs-app --q "level:error" --select count
toil elasticsearch cluster health --select status
```

- `--q` takes a plain search string (`level:error AND service:api`). `--query` takes one Query DSL clause as JSON. Use one or the other.
- A document's own fields are under `_source`. Quote a name with a dot or an `@` in it.
- For "how many", use `index count`: it answers without sending the documents.
- `index list` returns every number as text.

## What it can do

Reading, always allowed:

- `cluster`: health
- `index`: list, search, count

| Open | For |
|------|-----|
| `elasticsearch/reference.md` | Credential, settings, and every command with its flags and what it returns |
