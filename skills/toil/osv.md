---
area: osv
description: Known vulnerabilities for a dependency inventory, from the public OSV.dev API
---

# OSV.dev (`osv`)

Known vulnerabilities in a list of packages, from the public OSV.dev service. It needs no account.

```bash
toil osv vulns --input-file inventory.json --select 'packages[].{name: name, version: version, issues: vulnerabilities[].{id: id, severity: severity, fix: remediation.advice}}'
```

- The input is a list of packages: `[{"name":"lodash","version":"4.17.20","ecosystem":"npm"}]`. `ecosystem` is `npm`, `nuget` or `maven`.
- `toil deps scan` writes that list from a project's own files.
- Only packages with a known issue come back; `scanned` says how many were checked.

## What it can do

Reading, always allowed:

- `vulns`

| Open | For |
|------|-----|
| `osv/reference.md` | The inventory file, flags, the result, and errors |
