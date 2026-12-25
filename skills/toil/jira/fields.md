---
description: Custom fields by a friendly name, and finding their ids
---

# Jira: custom fields

## Custom fields

`--field Name=value` (repeatable), `--fields-file` and `--input-file` accept a raw field
id (`customfield_10032`) or a standard field name (`fixVersions`) with no setup.
`Name=@file.json` reads the value from a file: JSON when it parses, text otherwise, which
also avoids shell quoting trouble in PowerShell.

To use a **friendly name** in flags, JQL and output, register the field on the
connection:

```json
"customFields": [{ "id": "customfield_10016", "name": "Story Points", "type": "number" }]
```

`type` shapes a `--field` value: `string`, `number`, `date`, `datetime`, `select`
(`{value}`), `multi-select`, `option-id` (`{id}`), `cascading-select` (`parent` or
`parent:child` ids), `user` (`{name}` on Data Center, `{accountId}` on Cloud), `multi-user`
(Cloud only: comma-separated accountIds, `[{accountId}]`), `labels`, `url`, `textarea` (on
Cloud, plain text sent as ADF, since a multi-line text field takes ADF there). Omit it to send
the raw string; a value in `--fields-file` or `--input-file` is sent untouched, so a
multi-line text field there needs ADF on Cloud. `toil jira issue fields --discover` lists
Jira's fields with a `suggestedType`; add `--project ABC` to see each select field's
`allowedValues`. A select field that only accepts option ids needs `"type": "option-id"`.
**Sprint is not a custom field**: use `issue set-sprint` after the issue exists; on Cloud the sprints themselves are made and run with `sprint create`, `start` and `complete`.

**Finding custom fields.** `toil jira field discover --project ABC` reads the most recently
updated issue of each issue type (at most 12 types, one search each, `--limit` fewer;
`--per-type` up to 3 issues of each) and reports, per issue type, the custom fields that
hold a value on it: id, name, schema, an example of at most 80 characters (a person shows
as `(a person)`, rich text as `(rich text)`), a suggested camelCase `alias`, and `owi`, the
Open Work Item field it likely is (`iteration` for Jira Software's Sprint, `estimate` for
Story Points or Story point estimate, `team`, `dueDate`) with `confidence` `high` or
`medium` and why. `--issue ABC-123 --issue ABC-456` reads those issues instead. An issue
type with no issue to read has `status: "no-sample"` and `fields: null`: that is unknown,
not "no custom fields" (`[]`). More types than `--limit` allows give a
`JIRA_DISCOVER_TRUNCATED` warning naming the ones left out. `commands` holds the
`toil projects field` lines for the high-confidence fields: the alias, then the OWI key
(`estimate`, `iteration`) pointed at the same id with `--replace`. It reads only and never
runs them: copy the ones you want, or tick them in Toil UI's **Find the fields**. Naming a
field in a toil project does not make `issue search` return it; that still takes the field
in the connection's `customFields`, or `--fields`.

A **toil project** can name fields too (`"jira": { "fields": { "storyPoints": "customfield_10016" } }`,
or `toil projects field <toil project> jira storyPoints customfield_10016`). Then
`issue create` and `issue update` take `--field storyPoints=5` in any folder the toil project
applies to. An alias takes the type the connection registers for that id. A name the
connection already uses keeps the connection's meaning.
