---
area: sde
description: Projects, countermeasures (tasks), threats and users on SD Elements, read through its REST API v2
---

# SD Elements (`sde`)

Projects, security countermeasures and threats on SD Elements. It only reads.

```bash
toil sde project list --search api --select 'results[].{id: id, name: name}'
toil sde task list --project 42 --select 'results[].{id: id, title: title, status: status.name, priority: priority}'
toil sde task get 42-T21 --project 42 --select '{title: title, text: text}'
```

- SD Elements calls a countermeasure a task.
- Pass a task's full `id` (`42-T21`), not its `task_id` (`T21`).
- Lists return one page as `{ count, results }`. `--all` reads every page and returns a bare list, so `--select` then starts at `[]`.

## What it can do

Reading, always allowed:

- `user`: list
- `project`: list, get
- `task`: list, get
- `threat`: list
- `server-info`, `whoami`

| Open | For |
|------|-----|
| `sde/reference.md` | Credential, settings, and every command with its flags and what it returns |
