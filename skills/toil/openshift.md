---
area: openshift
description: Pod health, deployments, warning events, pod logs and CPU and memory usage on OpenShift and Kubernetes clusters
---

# OpenShift / Kubernetes (`openshift`)

Pods, deployments, events, logs and usage on OpenShift and Kubernetes. It never changes the cluster.

```bash
toil openshift pod list --namespace payments --select '{summary: summary, pods: pods[].{name: name, phase: phase, restarts: restartCount, reason: reason}}'
toil openshift event list --namespace payments --select 'events[].{object: object, reason: reason, message: message}'
toil openshift pod logs api-7d9f8b6c5-abcde --namespace payments --container api --lines 50 --select log
```

- Start with `pod list`: its `summary` counts crash loops, failed image pulls and pods killed for memory, and failing pods come first.
- `event list` shows warnings only; `--all` shows the rest.
- For a pod that restarted, `pod logs --previous` reads the log from before.
- `--env` and `--instance` pick the cluster when you have more than one.

## What it can do

Reading, always allowed:

- `pod`: list, logs, metrics
- `deployment`: list
- `event`: list
- `namespace`: usage
- `check-toil-project`

| Open | For |
|------|-----|
| `openshift/reference.md` | Credential, settings, and every command with its flags and what it returns |
