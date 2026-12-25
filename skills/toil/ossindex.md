---
area: ossindex
description: Known vulnerabilities for a dependency inventory, from the public Sonatype OSS Index API
---

# Sonatype OSS Index (`ossindex`)

Known vulnerabilities in a list of packages, from Sonatype OSS Index.

```bash
toil ossindex vulns --input-file inventory.json --select 'packages[].{name: name, version: version, issues: vulnerabilities[].{id: id, severity: severity}}'
```

- The input is a list of packages: `[{"name":"lodash","version":"4.17.20","ecosystem":"npm"}]`. `ecosystem` is `npm`, `nuget` or `maven`.
- `toil deps scan` writes that list from a project's own files.
- It doesn't know which version fixes an issue. `toil osv vulns` does, and needs no account.

## What it can do

Reading, always allowed:

- `vulns`

| Open | For |
|------|-----|
| `ossindex/reference.md` | Credential, settings, the inventory file, flags, the result, and errors |
