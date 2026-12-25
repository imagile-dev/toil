---
area: logscale
description: Query Language searches and repository lists on Falcon LogScale
---

# Falcon LogScale (`logscale`)

Searching logs on Falcon LogScale.

```bash
toil logscale repository list --select 'repositories[].name'
toil logscale repository query imagile-app --query 'level=error' --start 1h --limit 20 --select 'events[].{at: "@timestamp", message: "@rawstring"}'
```

- It looks back one hour unless you pass `--start`: `15m`, `24hours` and an ISO 8601 date all work.
- To count or group, let LogScale do it: end the query with `| count()` or `| groupBy(service)`.
- End a query with `| tail(20)` to stop LogScale sending more than you need.
- `@timestamp` is in epoch milliseconds.

## What it can do

Reading, always allowed:

- `repository`: list, query

| Open | For |
|------|-----|
| `logscale/reference.md` | Credential, settings, and every command with its flags and what it returns |
