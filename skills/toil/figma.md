---
area: figma
description: Figma files and nodes from a link, comments, version history and project files
---

# Figma (`figma`)

Figma files, single frames, comments and version history.

```bash
toil figma file get abc12345 --select '{name: name, edited: lastModified}'
toil figma file comments abc12345 --select 'comments[].{by: user.handle, at: created_at, text: message, resolved: resolved_at}'
toil figma file get "https://www.figma.com/design/abc12345/Checkout?node-id=12-34" --select '{name: name, type: document.type}'
```

- Paste the link as it is: a file link or a frame link works wherever a file is asked for.
- A frame link returns everything inside that frame. `--document` returns the whole file, which can be very large.
- `resolved_at` is empty on a comment that is still open.

## What it can do

Reading, always allowed:

- `file`: get, comments, versions
- `project`: files
- `whoami`

| Open | For |
|------|-----|
| `figma/reference.md` | Credential, settings, and every command with its flags and what it returns |
