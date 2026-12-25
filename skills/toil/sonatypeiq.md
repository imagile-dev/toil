---
area: sonatypeiq
description: Applications, organizations, policies and policy evaluations on Sonatype IQ Server
---

# Sonatype IQ Server (`sonatypeiq`)

Applications, policies, and checking dependencies against policy on Sonatype IQ Server.

```bash
toil sonatypeiq application list --select 'applications[].{id: publicId, name: name}'
toil sonatypeiq evaluate --input-file inventory.json --application-id imagile-api --select 'packages[].{name: name, version: version, issues: vulnerabilities[].{id: id, severity: severity}}'
```

- `--application-id` takes the public id (`publicId`), not the long internal one.
- `toil deps scan` writes the list of packages `evaluate` reads: pipe it in, or pass `--input-file`.
- Only security violations come back.

## What it can do

Reading, always allowed:

- `application`: list, get
- `organization`: list
- `policy`: list
- `evaluate`

| Open | For |
|------|-----|
| `sonatypeiq/reference.md` | Credential, settings, and every command with its flags and what it returns |
