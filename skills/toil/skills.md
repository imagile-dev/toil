---
area: skills
description: Agent skills from git-hosted marketplaces, installed into the folders Codex, GitHub Copilot and Claude Code read, and switched on and off
---

# Skills marketplaces (`skills`)

Agent skills from a git-hosted marketplace, installed for Codex, GitHub Copilot and Claude Code.

```bash
toil skills status --agent codex
toil skills marketplace list --select 'marketplaces[].{name: name, writes: writes}'
toil skills marketplace plugins skills --select 'plugins[].{name: name, about: description}'
toil skills marketplace sync review --claude
```

- A marketplace is a git repository of plugins, and a plugin holds skills. `sync <plugin>` installs or updates one, and `sync` alone updates what is installed.
- Name the agent with `--claude`, `--agent <name>` or `--all-agents`. `--scope project` installs into this repository, not your home folder.
- Installing changes files on this machine, so it needs `writes` on. Only a person adds a marketplace: `toil skills marketplace add <url>`.

## What it can do

Reading, always allowed:

- `marketplace`: list, plugins, remove
- `status`

Changing, when the connection's `writes` is on:

- `marketplace`: sync, enable, disable, add

| Open | For |
|------|-----|
| `skills/reference.md` | Where skills go, setting a marketplace up, every command with its flags, and the toil skill itself |
