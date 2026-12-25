---
area: contrast
description: Applications, vulnerability findings and libraries for a Contrast Security organization
---

# Contrast Security (`contrast`)

Applications, vulnerability findings and libraries on Contrast Security.

```bash
toil contrast app list --select 'applications[].{id: app_id, name: name}'
toil contrast app findings abc12345-0000-0000-0000-000000000000 --severity HIGH,CRITICAL --select 'traces[].{id: uuid, title: title, severity: severity, status: status}'
```

- Get the application's id from `app list` first. Every other command needs it.
- Contrast calls a finding a trace: its id is `uuid`, and `finding get <app> <trace>` reads one.
- Lists return 25 at a time: `--limit` and `--offset` read on, and `count` is the total.

## What it can do

Reading, always allowed:

- `app`: list, findings, libraries
- `finding`: get
- `library`: get

| Open | For |
|------|-----|
| `contrast/reference.md` | Credential, settings, and every command with its flags and what it returns |
