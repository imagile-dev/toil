---
area: sonar
description: Quality gate status, issues, security hotspots, measures and projects on SonarQube Server
---

# SonarQube Server (`sonar`)

Quality gates, issues, security hotspots and measures on SonarQube Server.

```bash
toil sonar quality-gate get --project imagile-api --select 'projectStatus.{status: status, failed: conditions[?status==`ERROR`].metricKey}'
toil sonar issue list --project imagile-api --severities BLOCKER,CRITICAL --resolved false --select 'issues[].{file: component, line: line, message: message}'
toil sonar measure list --project imagile-api --metrics coverage,bugs --select 'component.measures[].{metric: metric, value: value}'
```

- `--project` takes the project's key. Leave it out when the connection or the toil project names one.
- Pass `--resolved false`, or fixed issues come back too.
- Lists return one page of 100. `--all` reads every page and returns a bare list, so `--select` then starts at `[]`.
- `--branch` asks about a branch other than the main one.

## What it can do

Reading, always allowed:

- `quality-gate`: get
- `issue`: list
- `measure`: list
- `project`: list
- `hotspot`: list
- `check-toil-project`

| Open | For |
|------|-----|
| `sonar/reference.md` | Credential, settings, and every command with its flags and what it returns |
