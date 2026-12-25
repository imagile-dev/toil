---
description: Sprints, backlogs and boards on Services
---

# Azure DevOps: sprints, backlogs and boards

## Sprints, backlogs and boards

Services only. All but `sprint update` read a team's settings, which is where
Azure DevOps keeps what its boards are built from. Each returns the server's own JSON (a
list's `value`, or the whole body).

- `sprint list`: The sprints the team has selected, in the team's order: `id`, `name`,
  `path` and `attributes { startDate, finishDate, timeFrame }`. `timeFrame` is `past`,
  `current` or `future`, and the team settings set it even when the sprint has no dates,
  so this is how to tell which sprint is current; the iteration tree
  (`work-item iterations`) carries dates only where someone set them. `--state current`
  (or a comma-separated list of `past`, `current`, `future`) keeps only those; anything
  else is `INVALID_INPUT`.
- `sprint update <sprint>`: Change a sprint's `--name`, `--start` or `--end` (ISO 8601
  dates, kept as days at midnight UTC; a date-time keeps only its calendar date, with an `ADO_SPRINT_DAY` warning) and return the iteration. `<sprint>` is its `id`,
  `path` or `name` from `sprint list`; a name two sprints share is refused. Azure DevOps
  sets a start and an end together, so given one, the other is kept from the sprint. It
  changes the project's iteration tree, so every team that selected the sprint sees it.
- `sprint items <id>`: Takes a sprint's `id` from `sprint list` and returns
  `workItemRelations`: each `{ rel, source, target: { id, url } }`, with `rel` and
  `source` null for a top-level item and `System.LinkTypes.Hierarchy-Forward` with the
  parent as `source` for a child. Ids only: fetch fields with `work-item get-many`.
- `backlog list`: The backlog levels: `id` (a category reference name such as
  `Microsoft.RequirementCategory`), `name`, `rank`, `type`, `workItemTypes`,
  `defaultWorkItemType`, `columnFields` and `isHidden`. `backlog items <id>` returns that
  level's `workItems` in backlog (priority) order, each `{ rel, source, target: { id }
  }`.
- `board list`: The boards, one per backlog level (`id`, `name`, `url`). `board get <id>`
  takes the id or the name and returns the board's `columns`, each `{ id, name,
  itemLimit, columnType, stateMappings, isSplit }`, its `rows` (swimlanes),
  `allowedMappings` and `fields`. A team can rename its columns (To Do, Doing, Testing,
  Done over New, Approved, Committed, Done), so the column an item sits in can't be
  worked out from its state: `stateMappings` (`{ "<work item type>": "<state>" }`) says
  which state each column holds.

```bash
toil ado --project Imagile sprint list --state current --connection imagile-ado
toil ado --project Imagile sprint update "Sprint 1" --start 2026-11-16 --end 2026-11-27 --connection imagile-ado
toil ado --project Imagile board get "Backlog items" --team "Imagile Team" --connection imagile-ado
```
