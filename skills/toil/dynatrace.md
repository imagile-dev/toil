---
area: dynatrace
description: Monitored entities, services, Kubernetes workloads, problems and distributed traces from Dynatrace
---

# Dynatrace (`dynatrace`)

Problems, services, hosts, workloads and traces from Dynatrace.

```bash
toil dynatrace problem list --from now-1d --problem-selector 'status("open")' --select 'problems[].{id: problemId, title: title, impact: impactLevel}'
toil dynatrace service list --select 'services[].{id: entityId, name: displayName}'
toil dynatrace entity list --selector 'type("HOST")' --select 'entities[].displayName'
```

- `problem list` looks back two hours unless you pass `--from`, such as `now-1d`.
- A problem id often starts with `-`. Put `--` before it: `problem get -- -1234567890123456789_1700000000000V2`.
- `--env` picks the environment when you have more than one.

## What it can do

Reading, always allowed:

- `entity`: list, get
- `service`: list
- `workload`: list
- `problem`: list, get
- `trace`: get
- `check-toil-project`

| Open | For |
|------|-----|
| `dynatrace/reference.md` | Credential, settings, and every command with its flags and what it returns |
