---
area: artifactory
description: Repositories, artifact metadata and properties, AQL search, builds, and dependency versions and licenses on JFrog Artifactory
---

# JFrog Artifactory (`artifactory`)

Repositories, artifacts, builds, and dependency versions and licenses on JFrog Artifactory.

```bash
toil artifactory artifact search --repo libs-release-local --name 'api-*.jar' --limit 10 --select 'results[].{path: path, name: name, created: created}'
toil artifactory artifact get libs-release-local dev/imagile/api/1.4.0/api-1.4.0.jar --select '{size: size, created: created, by: createdBy}'
toil artifactory repo list --type local --select '[].key'
```

- An artifact is its repository, then its path inside it. A search result's full path is `path`, `/`, `name`.
- `artifact search` needs at least one of `--repo`, `--name` and `--path`, and takes `*` and `?`.
- `package outdated` and `package license-check` read the list `toil deps scan` writes: pipe it in, or pass `--input-file`.

## What it can do

Reading, always allowed:

- `repo`: list
- `artifact`: get, properties, search
- `build`: list, runs, get
- `package`: outdated, license-check
- `ping`

Changing, when the connection's `writes` is on:

- `artifact`: set-properties

| Open | For |
|------|-----|
| `artifactory/reference.md` | Credential, settings, and every command with its flags and what it returns |
