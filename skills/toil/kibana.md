---
area: kibana
description: Kibana status, spaces, dashboards (list and NDJSON export), data views and alerting rules, read with an API key
---

# Kibana (`kibana`)

Dashboards, data views, alerting rules and spaces.

```bash
toil kibana rule list --search 'High*' --select 'rules[].{name: name, status: executionStatus, error: error}'
toil kibana dashboard list --search 'pay*' --select 'dashboards[].{id: id, title: title}'
toil kibana status --select status
```

- `--space <id>` picks the space; without it you get the connection's own, or the default one.
- Lists return one page: there are more while `page` times `perPage` is less than `total`. `--page` and `--page-size` read on.
- To search the logs behind a dashboard, use the `elasticsearch` commands.

## What it can do

Reading, always allowed:

- `space`: list
- `dashboard`: list, export
- `data-view`: list
- `rule`: list, get
- `status`

| Open | For |
|------|-----|
| `kibana/reference.md` | Credential, settings, and every command with its flags and what it returns |
