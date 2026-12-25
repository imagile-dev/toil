---
description: Projects (v2) boards, their fields and items, moving a card
---

# GitHub: Projects

## Projects (v2)

GitHub's boards, over GraphQL (read, except `project status` and `project add`). They belong to an owner, so
only `--owner` is read; `<project>` is the number in the project's URL.

- `project list`: the owner's projects (`id`, `number`, `title`, `url`, `closed`, …).
- `project fields <project>`: each field's `id`, `name` and `dataType`, a
  single-select field's `options` (Status), and an iteration field's
  `configuration` with its `iterations` and `completedIterations`.
- `project items <project>`: each item's `id`, `type` (`ISSUE`,
  `PULL_REQUEST`, `DRAFT_ISSUE`), `content` (number, title, state, url and
  repository) and `fieldValues`, each with its `field.name` and value (`text`,
  `number`, `date`, a single-select `name`, or an iteration's `title` and
  `startDate`). An item's first 100 values are read, with a
  `GITHUB_PROJECT_VALUES_TRUNCATED` warning past that.
- `project status <project> <number> --to <status>` (a write): sets the Status of an
  issue or pull request on the project, by the option's name, case-insensitive
  (`--to "in progress"`). `--owner` owns the project and `--repo` holds the issue.
  `--item <id>` (the item `id` from `project items`) names the item instead of
  `<project> <number>`, and needs neither. An unknown status is `INVALID_INPUT` listing the
  project's own options; an issue that is not on the project is `NOT_FOUND`, whose fix names
  `project add`: this command never adds an item as a side effect. It reads the item and the project's Status field, then sends one
  `updateProjectV2ItemFieldValue`, unless the item already holds that status. `data` is
  `{ item, project: { number, title, owner }, field, from, to, changed }`. It needs
  `writes` on the connection, and is served over MCP (it deletes nothing).
  `--if-unchanged-since <instant>` compares the issue's or pull request's own `updatedAt`
  from that read, the `updated` every other read returns, and refuses with
  `CHANGED_SINCE_READ` if it is later. Whether GitHub moves that time when only the Status
  changes is not documented, so another person's Status move may not be caught.
- `project add <project> <number>` (a write): puts an issue or pull request on a project, the
  board's way of giving it a Status. `--owner` owns the project and `--repo` holds the issue, so
  a project owned by someone other than the repository's owner can't be added to from here;
  use the project's page. It reads the project and the issue in one request, then sends one
  `addProjectV2ItemById`, unless the issue is already on the project: then it sends nothing and
  says `added: false`. The item has no Status until `project status` sets one (`--item` takes the
  `item` this returns). `data` is `{ item, content: { type, number, title, url }, project: { number,
  title, owner, url }, added }`, where `item` is the project item id, as `project status` calls it.
  A project that isn't there is `NOT_FOUND`; the same token scopes as `project status` apply. It
  needs `writes` on the connection, and is served over MCP (it deletes nothing).

```bash
toil github --owner imagile project items 3
toil github --owner imagile --repo toil-probe project status 3 9 --to "In Progress"
toil github project status --item PVTI_abc12345 --to Done
toil github --owner imagile --repo toil-probe project add 3 9
```
