---
area: splitio
description: Split.IO feature flags, segments, environments and change requests through the Split Admin API
---

# Split.IO (`splitio`)

Feature flags, segments and change requests on Split.IO.

```bash
toil splitio flag list --ws ws-abc12345 --search checkout --select 'flags[].name'
toil splitio flag get new_checkout --environment env-abc12345 --ws ws-abc12345 --select '{killed: killed, default: defaultTreatment, traffic: trafficAllocation}'
toil splitio workspace list --select 'workspaces[].{id: id, name: name}'
```

- `--ws` and `--environment` take ids, from `workspace list` and `environment list`. Leave them out when the connection names them.
- `flag get` alone describes the flag. With `--environment` it says what the flag does there.
- Turning a flag on or off, or changing its rules, files a change request in Split, where its approvers accept or reject it.

## What it can do

Reading, always allowed:

- `workspace`: list
- `environment`: list
- `flag`: list, get
- `segment`: list, keys
- `large-segment`: list, get
- `rule-based-segment`: list, get
- `flag-set`: list, get
- `traffic-type`: list
- `attribute`: list
- `rollout-status`: list
- `change-request`: list, get

Changing, when the connection's `writes` is on:

- `flag`: update, set-rule, set-default, toggle, toggle-many, kill, restore, archive
- `segment`: add-keys, remove-keys
- `rule-based-segment`: update

| Open | For |
|------|-----|
| `splitio/reference.md` | Credential, settings, every command with its flags, and how a change request is filed |
