---
description: Data Center and Cloud differences, versions, credential, settings, toil projects
---

# Jira: setting it up

## Versions and verification

Issues, JQL search, transitions, comments, worklogs, labels, links, attachments,
custom fields, projects, users, boards and sprints on **Jira Data Center / Server**
(`/rest/api/2` and `/rest/agile/1.0`) and **Jira Cloud** (`https://<your-site>.atlassian.net`,
REST API 3 and the Agile REST API 1.0). One command tree and one set of MCP tools serve
both; each call goes to the deployment of the connection it resolves. Verification
level: `unit` for both. Data Center's behavior is the one the command contract records;
Cloud was built from Atlassian's API documentation and,
apart from a few reads, has not been run against a live site.

**Supported versions:** Jira Data Center 8.14 or later (REST API 2 and Agile REST API 1.0). toil
authenticates to Data Center with a personal access token, which Jira Data Center added in
8.14. No release has been verified yet. Jira Cloud (a connection with `deployment` cloud) is
always current: toil calls REST API 3 (`/rest/api/3`, with the enhanced JQL search at
`/rest/api/3/search/jql`) and the Agile REST API 1.0, with an Atlassian account email and API
token sent as Basic auth. A few read commands
(`issue get`, `issue search`) have been run against a live Cloud site; the rest has not yet.

## Data Center and Cloud

A connection says which one it is with `deployment`: `server` for Data Center (the
default) or `cloud`. The two keep separate API code and each returns **its own API's
shape**, unchanged; `meta.context.connection.deployment` says which one ran. What differs:

| | Data Center | Cloud |
|---|---|---|
| Credential | personal access token, `Authorization: Bearer` | account `email` + API token, Basic auth |
| People | usernames (`--assignee jsmith`, `user` fields send `{ "name": … }`) | **accountIds** (`--assignee 5b10ac8d82e05b22cc7d4ef5`, `user` fields send `{ "accountId": … }`) |
| Rich text | strings (wiki markup) | Atlassian Document Format (ADF), plain text in, `…Text` beside it out |
| `issue search` | `{ issues, total, startAt, maxResults }`, `--start-at` | `{ issues, maxResults, isLast }`, no total, no `--start-at` |
| `issue log-work --started` | optional, defaults to now | required |
| Only here | `api` | `project list`, `project get`, `user search`, `sprint get`, `sprint create`, `sprint update`, `sprint start`, `sprint complete` |

A call the connection's deployment can't serve fails **before any request** with
`UNSUPPORTED`, saying which deployment and what to do: `jira api` or `--start-at` on a
Cloud connection, `jira project list`, `user search` or `sprint create` on a Data Center one. The error
names the connections you have that can run it. `--assignee` is one flag whose value is a
username on Data Center and an accountId on Cloud.

## Credential

**Data Center:** a Jira **personal access token**: in Jira, your profile picture → Profile →
Personal Access Tokens → Create token. toil sends it as `Authorization: Bearer <token>`.
There is no username, password or browser login.

**Cloud:** an **Atlassian account API token** plus that account's **email address**. Create
the token at https://id.atlassian.com/manage-profile/security/api-tokens (Atlassian
account → Security → API tokens → Create API token). toil sends
`Authorization: Basic base64(<email>:<apiToken>)`, as Atlassian documents for scripts.
There is no password, OAuth app or browser login. The token acts with the account's own
permissions, so a read sees what that account can see.

If Jira Cloud doesn't accept the email and token, it often answers as an anonymous user
rather than refuse the call, and marks the response with `X-Seraph-LoginReason:
AUTHENTICATED_FAILED`. toil reports that as `AUTH`, with the API token fix, whatever the
status, so a wrong token doesn't show up as no projects or a `NOT_FOUND`. Check `email`
first: it must be the address of the Atlassian account that made the token.

**One token for Jira and Confluence, on Cloud only.** The Atlassian API token signs in to
Confluence Cloud on the same site too, with the same email. When a person has, or is setting
up, Confluence Cloud on the same site, tell them they need not enter the token twice:
`toil connections login <confluence-connection>` offers to reuse this connection's token
(`confluence/setup.md`, Credential). Set up Jira first: Confluence borrows from Jira, not the other
way round, so if Confluence already holds the token, the person enters it for Jira and then
runs `toil connections login <confluence-connection>` to switch Confluence to Jira's, leaving
one token to rotate. On Data Center, Jira and Confluence are separate servers with separate
personal access tokens, so each needs its own.

## Configuration

| Key | Env var | Required | Meaning |
|-----|---------|----------|---------|
| `baseUrl` | `TOIL_JIRA_BASE_URL` | yes | Data Center: the server root, e.g. `https://jira.imagile.dev` (keep any context path, e.g. `https://jira.imagile.dev/jira`). Cloud: the site root, `https://<your-site>.atlassian.net` |
| `apiToken` | `TOIL_JIRA_API_TOKEN` | yes | Data Center: personal access token. Cloud: Atlassian account API token (a secret) |
| `deployment` | `TOIL_JIRA_DEPLOYMENT` | no | `server` (Data Center, the default) or `cloud` |
| `email` | `TOIL_JIRA_EMAIL` | Cloud | Email address of the Atlassian account the token belongs to; Cloud only |
| `customFields` | `TOIL_JIRA_CUSTOM_FIELDS` (JSON) | no | Custom fields addressable by friendly name; see `jira/fields.md` |
| `project` | `TOIL_JIRA_PROJECT` | no | Default project for `issue create` |
| `issueType` | `TOIL_JIRA_ISSUE_TYPE` | no | Default issue type for `issue create` (`Task` when unset) |
| `priority` | `TOIL_JIRA_PRIORITY` | no | Default priority for `issue create` |
| `writes` | `TOIL_JIRA_WRITES` | no | `true` or `1` lets write commands run |

Environment variables (CI, or a one-off shell):

```bash
# Data Center
export TOIL_JIRA_BASE_URL=https://jira.imagile.dev
export TOIL_JIRA_API_TOKEN=<your personal access token>

# Cloud
export TOIL_JIRA_DEPLOYMENT=cloud
export TOIL_JIRA_BASE_URL=https://jira-cloud.imagile.dev
export TOIL_JIRA_EMAIL=you@example.com
export TOIL_JIRA_API_TOKEN=<your API token>
```

The examples use the placeholder hosts `jira.imagile.dev` and `jira-cloud.imagile.dev`,
which never resolve; your own is `https://<your-site>.atlassian.net`. The Cloud variables
were `TOIL_JIRA_CLOUD_*` before config version 3; those are refused now, with the name to
use instead (see **Moving from `jira-cloud`**).

Or `~/.toil/config.json`, with `project`, `issueType` and `priority` usually set once under
`defaults.jira` so every Jira connection shares them:

```json
{
  "version": 3,
  "connections": {
    "corp-jira": { "area": "jira", "baseUrl": "https://jira.imagile.dev", "writes": true },
    "imagile-cloud": { "area": "jira", "deployment": "cloud", "baseUrl": "https://jira-cloud.imagile.dev", "email": "you@example.com", "writes": true }
  },
  "defaults": { "jira": { "connection": "corp-jira", "project": "ABC", "issueType": "Story" } }
}
```

The token never goes in this file; a plaintext one there is refused with
`CONFIG_INVALID`. Run `toil connections add corp-jira --area jira` (or
`toil connections login corp-jira` for an existing connection) to keep it in the OS
credential store, which writes `"apiToken": "keychain:…"`, or set `TOIL_JIRA_API_TOKEN`.

Env vars always win over the file. Another Jira is another connection, chosen per call
with `--connection imagile-cloud`, or configured from env with
`TOIL_CONN_IMAGILE_CLOUD_AREA=jira`, `TOIL_CONN_IMAGILE_CLOUD_DEPLOYMENT=cloud` plus
`TOIL_CONN_IMAGILE_CLOUD_BASE_URL`, `TOIL_CONN_IMAGILE_CLOUD_EMAIL` and
`TOIL_CONN_IMAGILE_CLOUD_API_TOKEN`. A `defaults.jira` setting reaches the connections of
both deployments.

## Checking a toil project

`check-toil-project` checks the call's toil project: each project key it names (`project`, `projects`) exists, and each field alias in `fields` names a field id Jira has. It's `toil jira check-toil-project` (`--toil-project <name|file>`, or the toil project the folder resolves to), and it returns `{ toil project, connection, env, ok, checked, checks, unchecked }`, one check per value with its key path. The CLI exits 1 when one is missing. A failure other than not-found (a bad token, an unreachable host) fails the command. Read only.

## Moving from `jira-cloud`

Jira Cloud used to be its own area. It is `jira` with `"deployment": "cloud"` now, and the
old names are gone, not deprecated:

- **Config:** a version 1 or 2 file loads as it is: a connection with `"area": "jira-cloud"` is
  read as `"area": "jira", "deployment": "cloud"`, and `defaults.jira-cloud` folds into
  `defaults.jira` with care, because `defaults.jira` reaches every Jira connection. The
  connection default folds as is. A Cloud default for another key (`project`) moves to
  `defaults.jira` only when no Data Center connection would inherit it, and is otherwise
  written onto the Cloud connections. In the other direction, when a file has both moved
  Cloud connections and Data Center ones, each shared key `defaults.jira` already had
  (`project`, `issueType`, `priority`, `customFields`) is written onto the Data Center
  connections and leaves `defaults.jira`, so it doesn't start reaching Cloud. Any command
  that saves a connection writes the file back as version 3 (so does the welcome menu's game
  save). Keychain entries are untouched. A version 3 file that still says
  `"area": "jira-cloud"` is folded too, with a `CONFIG_RENAMED_AREA` warning naming the new form.
- **`CONFIG_DEFAULT_KEPT`:** when both areas named a default connection, `jira`'s stays the
  default and the warning names the Cloud one that was set aside. `toil connections migrate`
  saves the file as version 3 and clears the warning.
- **Toil UI and older toil:** a version 3 file is refused by toil 0.1.0-beta.2, so toil UI's pin
  moves to the toil release that has this change.
- **Commands and tools:** the `jira-cloud` command path is `jira`, the `jira_cloud_*` tools are
  `jira_*`, and `--areas jira-cloud` is `--areas jira`. The old forms fail with
  `INVALID_INPUT` naming the new one.
- **Env vars:** `TOIL_JIRA_CLOUD_*` is refused with `CONFIG_INVALID`; use `TOIL_JIRA_*` with
  `TOIL_JIRA_DEPLOYMENT=cloud`, or `TOIL_CONN_<NAME>_*` with `TOIL_CONN_<NAME>_DEPLOYMENT=cloud`.
  `TOIL_CONN_<NAME>_AREA=jira-cloud` is refused the same way, with `TOIL_CONN_<NAME>_AREA=jira`
  and `TOIL_CONN_<NAME>_DEPLOYMENT=cloud` as the fix. An empty `TOIL_JIRA_CLOUD_*` is skipped
  unless `TOIL_STRICT_ENV=true`, which refuses it too (see `core.md`, **Configuration**).
- **Old `TOIL_JIRA_*` values on a Cloud default:** `TOIL_JIRA_*` reaches jira's default
  connection. When that connection is Cloud (a migrated `jira-cloud` one, or `deployment`
  set in `defaults.jira`) and `TOIL_JIRA_DEPLOYMENT` isn't set, the call fails with
  `CONFIG_INVALID` naming the variables, so Data Center values and a token never land on a
  Cloud site by accident. Set `TOIL_JIRA_DEPLOYMENT=cloud` if the values are Cloud ones, or
  define a separate Data Center connection with `TOIL_CONN_<NAME>_*`. `TOIL_CONN_<NAME>_*`
  is never affected.
- **Toil projects:** a `jira-cloud` section is read as `jira` (also under an environment and in a
  person's `ids`), with a `TOIL_PROJECT_RENAMED_AREA` warning to rename it (`toil projects check`
  reports it). With both, `jira` wins. A toil project has one `jira` section, so it picks one Jira
  connection: a body of work that uses both a Data Center and a Cloud Jira takes two toil projects.
