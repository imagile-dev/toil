---
description: Finding, reading, creating, updating, moving and linking work items; fields, history, attachments
---

# Azure DevOps: work items

## Work items

`<id>` is the work item id.

- `work-item get <id>`: A work item with every field and relation.
- `work-item create`: Create one (`--type`, `--title`, `--description`, `--assignee`,
  `--priority`, `--field name=value` repeatable). Server also takes `--input-file` and
  `--parent <id>`, which adds a parent link afterwards; the result is the item as
  created, and a failed link is only an `ADO_PARENT_LINK_FAILED` warning, with the item
  already created. Services takes neither.
- `work-item update <id>`: Set fields (`--field name=value` repeatable). Server also
  takes `--input-file`; Services also takes `--rev <n>`, which is deprecated: it does
  what `--if-unchanged-since` does from a revision number, still works with a
  `DEPRECATED_FLAG` warning, and goes in a later release.
- `update`, `transition` and `assign` all take `--if-unchanged-since <instant>` on both
  deployments: toil reads the item's `System.ChangedDate` and revision, refuses with
  `CHANGED_SINCE_READ` if it changed after the instant, and otherwise sends the change
  after a `test` of the revision it read (`core.md`, **Writing over a newer change**).
- `work-item transition <id>`: Set `--state`, or `--to <intent-or-status>` (`start`,
  `review`, `done`, `reopen` or a state name), resolved against the states the item's
  own type has (`core.md`, **Moving work items by intent**).
- `work-item assign <id>`: Assign to `--assignee`, a display name or email.
- `work-item link <id>`: Link it to `--target <id>`, `--type related`
  (default), `parent`, `child`, `duplicate`, `duplicate-of`, or a raw relation name.
  On Services, `--pr <id>` links a pull request in `--repo` instead (an `ArtifactLink`,
  as the web UI's Development section adds); give `--target` or `--pr`, not both
  (`--type` doesn't apply to `--pr`).
- `work-item delete-comment <id> <comment-id>` (Services): Returns
  `{ "deleted": true }`. CLI only: deletes are never exposed through MCP.
- `work-item search`: Run `--wiql`; returns the matching ids and urls, not their
  fields. `--updated-since <iso>` keeps only items changed at or after that instant: a
  date (`2026-10-01`, UTC midnight) or a date-time with its zone
  (`2026-10-01T09:00:00Z`). toil ANDs `[System.ChangedDate] >= '<instant>'` onto the
  query's own `WHERE`, in parentheses so an `OR` keeps its meaning, and asks the
  server for time precision. Time precision applies to the whole query, so with
  `--updated-since` an `=` on a date field (`[System.CreatedDate] = @Today`) matches
  one exact instant, not a day; write date conditions with `>=` and `<` instead.
  It and `--limit` work on flat queries (`FROM WorkItems`) only; a link query is
  refused. With `--limit`, each page runs the query again, so an item changed in
  between can move. A query returns at most 20,000 items, so a page can't end past
  that.
- `work-item get-many <id...>`: Several work items through the batch endpoint, 200 ids
  per request, at most 1,000 per call. Returns `{ count, value, missing }`: `value`
  holds the items found in the order asked, with every field and relation, or only
  `--fields System.Title,System.State`; `missing` lists each id that doesn't exist or
  the token can't see, with an `ADO_WORK_ITEMS_MISSING` warning.
- `work-item history <id>`: Every revision of a work item, oldest first; each is the
  whole item as it stood after that change, so neighbours show what changed and when.
- `work-item feed` (`--updated-since <iso>`, `--fields a,b`): The project's change feed, the revisions of every work
  item in the project as one feed (the reporting work item revisions API, on both
  deployments), so a sync reads what changed since a date in a few requests instead of
  one `work-item history` call per item. Each entry is `{ id, rev, fields }` with every
  reportable field, or only `--fields`; people are `Name <email>` text, long text
  fields (the description) are left out, and the revisions of one item are in order but
  not next to each other. `--updated-since` takes the same date forms as `work-item
  search` and starts the feed there (revisions from it on); without it the feed starts at
  the project's first revision. It is read batch by batch, following the continuation
  token, with `--limit` and `--cursor` like any list. A feed that starts at a date holds
  only the later revisions of an older item, so an item's whole history is the feed's
  only if its revisions run from 1 to the item's `rev`; otherwise read it with
  `work-item history`.
- `work-item link-feed` (`--updated-since <iso>`): The project's link change feed, every
  link between work items added or removed since a date (the reporting work item links
  API, on both deployments). Azure DevOps records a link change under the item's current
  revision without moving `System.ChangedDate`, so neither `work-item search
  --updated-since` nor `work-item feed` shows one; this does. Each entry is `{ rel,
  attributes: { linkType, sourceId, targetId, isActive, changedDate, changedOperation,
  changedBy, ... } }` as Azure DevOps reports it: `rel` is the link topology
  (`System.LinkTypes.Dependency`), `attributes.linkType` the direction from source to
  target (`System.LinkTypes.Dependency-Forward`), and a removed link has `isActive:
  false` and `changedOperation: "remove"`. `--updated-since` takes the same date forms as
  `work-item search`; without it the feed starts at the beginning of the project. Read batch
  by batch, with `--limit` and `--cursor` like any list.
- `work-item comments <id>`, `work-item comment <id>` (`--body`): Comments. Listing
  reads the first page only on Server; on Services it returns every comment, following
  continuation tokens, or with `--limit` at most that many and `meta.page.nextCursor`.
- `work-item tag <id>`, `work-item untag <id>`: `--tags a;b` or `a,b`, matched
  ignoring case. The tag list is read and written back: on Server with no revision
  check; on Services with a test of the revision it read, so a tag someone added in
  between makes the change fail rather than vanish, and a call that changes nothing
  sends nothing. `tag` adds to the list; `untag` replaces it with the tags that remain
  (`add` would keep the removed one), and clears the field when the last tag comes off.
- `work-item categorize` (`--input-file <path>`): Apply a classification plan: tag work items with
  their category, and set a field when the plan names one. See `ado/categorize.md`.
- `work-item attachments <id>` (Server): The attached files (id, name, url, size, dates).
- `work-item attach <id>` (Server): Upload `--input-file` (a path in the workspace), then link
  it (`--comment` optional). Returns the uploaded attachment's `{ id, url }`. If the link
  fails, the upload stays on the server.
- `work-item download <id> <attachment-id>` (Server): Save the attachment to `--dir`
  (default `.toil`) in the workspace; returns `{ saved, name, size }`. It never
  overwrites a file. A name Windows would read as another file is saved as one it
  won't: a device name such as `CON` gets a leading `_`, a `:` and what follows it is
  dropped, as are trailing dots and spaces. The token only goes to the configured host:
  an attachment URL naming another host is fetched from the configured one, with an
  `ADO_ATTACHMENT_HOST` warning.
- `work-item areas`, `work-item iterations`: The area or iteration tree,
  `--depth` (default 10), with start and finish dates on the iterations.
- `work-item types` (Server): The work item types with their states and required fields.
- `work-item states`: The states of `--type`, each `{ name, color, category }` on
  Services, in workflow order. `category` (`Proposed`, `InProgress`, `Resolved`,
  `Completed`, `Removed`) is how a custom state is classified. A type a Services project
  doesn't have answers with no states rather than an error, so toil adds an
  `ADO_TYPE_UNKNOWN` warning.
- `work-item fields` (Server): The collection's fields, or with `--type` a type's
  (those have no `type` or `readOnly`); `--custom-only` drops `System.*` and
  `Microsoft.VSTS.*`.
- `work-item schema` (Server): The `--input-file` JSON schema and an example;
  `--example-only` returns just the example as `data`. Needs no connection.

`work-item types` and `work-item fields` have no `--save`; passing it is an unknown
option. The aliases `--save` would store are the built-in ones below, which apply
anyway. `--discover` is accepted and changes nothing.

Field names in `--field` and `--input-file` resolve through the connection's
`fieldAliases`, then the built-in aliases (`title`, `state`, `assignedto`,
`description`, `areapath`, `iterationpath`, `iteration`, `tags`, `priority`,
`severity`, `effort`, `storypoints`, `remainingwork`, `remaining`,
`acceptancecriteria`, `reprosteps` and others), matched ignoring case, spaces and
dashes; anything else is sent as a reference name (`MyOrg.Team`, or
`Microsoft.VSTS.Scheduling.StoryPoints=5`). On Services values are sent as text, and the
server converts them. To add your own alias, set `fieldAliases` as a JSON object:
`toil connections add <name> --area ado` asks for it when setting up a connection;
on one that exists, add `"fieldAliases": { "effortdays": "MyOrg.EffortDays" }` to it
in `~/.toil/config.json`, or set `TOIL_ADO_FIELD_ALIASES` (or
`TOIL_CONN_<NAME>_FIELD_ALIASES`) to the JSON. A Server `--input-file` is
`{ "type": "Bug", "fields": { "Title": "...", "Description": "@desc.html" } }`: a value
starting with `@` is read from that file. Flags win over the file, with an
`ADO_INPUT_OVERRIDDEN` warning naming the keys.

```bash
toil ado --collection DefaultCollection --project Imagile work-item get 42
toil ado work-item create --type Bug --title "Login broken" --field "Story Points=3"
toil ado work-item link 42 --target 7 --type child
toil ado work-item search --wiql "SELECT [System.Id] FROM WorkItems" --updated-since 2026-10-01 --limit 200
toil ado work-item get-many 42 7 --fields System.Title,System.State
toil ado --project Imagile work-item update 42 --field state=Active --if-unchanged-since 2026-11-19T10:15:00.000Z --connection imagile-ado
toil ado --project Imagile --repo imagile-api work-item link 42 --pr 44 --connection imagile-ado
```

## Ticket the work

Before starting work no ticket covers, rank your open work items against it.
`work-item search` returns ids, so read them with `work-item get-many` and map that:

```bash
toil ado work-item search --wiql "SELECT [System.Id] FROM WorkItems WHERE [System.AssignedTo] = @Me AND [System.State] NOT IN ('Done', 'Closed', 'Removed')"
toil ado work-item get-many 42 43 47 | toil util owi map | toil util owi similar --query "Card payments time out at checkout"
```

Then ask the person, as `core.md`, **Ticket the work**, says: attach the work to a
match (nothing is written), create a sub-task under it, or create a new ticket. On a
Server connection a sub-task is
`toil ado work-item create --type Task --parent 42 --title "<text>"`. On a
Services connection `work-item create` takes no parent, so a sub-task is created with
`toil ado work-item create --type Task --title "<text>"`, then linked with
`toil ado work-item link <new id> --target 42 --type parent`. A new ticket takes the project from the toil project. Both are writes,
made only on the person's yes.
