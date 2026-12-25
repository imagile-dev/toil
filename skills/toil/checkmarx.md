---
area: checkmarx
description: Projects, scans and scan results statistics on Checkmarx One, the cloud service
---

# Checkmarx One (`checkmarx`)

Projects, scans and result counts on Checkmarx One, the cloud service.

```bash
toil checkmarx project list --select '[].{id: id, name: name}'
toil checkmarx scan list --project abc12345-0000-0000-0000-000000000000 --last 5 --select '[].{id: id, status: status, branch: branch, at: createdAt}'
toil checkmarx scan stats abc12345-0000-0000-0000-0000000000a1
```

- Go from project, to scan, to `scan stats`, which counts the results by severity. toil reads the counts, not each finding.
- `--project` takes the project's id, not its name.
- Lists return the first 100 and say so in `meta.warnings` when there are more.

## What it can do

Reading, always allowed:

- `project`: list, get
- `scan`: list, get, stats

| Open | For |
|------|-----|
| `checkmarx/reference.md` | Credential, settings, and every command with its flags and what it returns |
