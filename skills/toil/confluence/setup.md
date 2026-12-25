---
description: Data Center and Cloud differences, versions, credential, settings
---

# Confluence: setting it up

## Versions and verification

Pages, spaces, CQL search, comments, labels and attachments on **Confluence Data Center /
Server** (the Server REST API under `/rest/api`) and **Confluence Cloud**
(`https://<your-site>.atlassian.net`, REST API v2, with v1 where v2 has no endpoint). One
command tree and one set of MCP tools serve both; each call goes to the deployment of the
connection it resolves. Verification level: `unit` for both. Data Center's behavior is the
one the command contract records; Cloud was built from Atlassian's API documentation, and its
common commands have since been run against a live site (see Supported versions).

**Supported versions:** Confluence Data Center 7.9 or later (Server REST API). toil authenticates to Data Center with a personal access token, which Confluence Data Center added in 7.9. No release has been verified yet. Confluence Cloud (a connection with `deployment` cloud) is always current: toil calls REST API v2 (`/wiki/api/v2`) and, where v2 has no endpoint, v1 (`/wiki/rest/api`: CQL search, adding and removing labels, attachment uploads), with an Atlassian account email and API token sent as Basic auth. Run live against a Confluence Cloud site on 16 November 2026: space create and get, page create, update, find and list, page labels, label and unlabel, and connections test. Data Center has not been run.

## Data Center and Cloud

A connection says which one it is with `deployment`: `server` for Data Center (the
default) or `cloud`. The two keep separate API code and each returns **its own API's
shape**, unchanged; `meta.context.connection.deployment` says which one ran. What differs:

| | Data Center | Cloud |
|---|---|---|
| Credential | personal access token, `Authorization: Bearer` | account `email` + API token, Basic auth |
| Page ids, spaces | numeric content ids; a space key goes straight into the request | page ids in text; attachment ids start `att`; a space key is looked up to the numeric id v2 wants (one more request) |
| Bodies out | the page as the Server API returns it, `--expand` picks fields | `body.storage` always, plus `bodyText` beside it (plain text, with the entities Cloud saves typography as, such as `&minus;`, decoded); no `--expand` on `page get` |
| Markdown in | `--markdown` converts it to storage format on your machine | none: write storage XHTML, or wiki markup with `--representation wiki` |
| Paging `page list` | `--limit`, `--offset` (a position) | `--limit`, `--cursor` (an opaque token from `meta.page.nextCursor`) |
| Paging `page search` | `--limit`, `--offset` | `--limit`, `--cursor` |
| Paging `space list` | `--limit` | `--limit`, `--cursor` |
| `page history` | the history object | every version (`number`, `createdAt`, `authorId`, `message`, `minorEdit`) |
| `page update` with no body | sends none | sends the current body back unchanged (v2 requires one) |
| Comments | top-level comments | footer comments only, top level, plus `bodyText` |
| Only here | `check-toil-project` | |

A call the connection's deployment can't serve fails **before any request** with
`UNSUPPORTED`, saying which deployment and what to do: `--expand` on `page get`,
`--markdown` on `page create` or `page update`, `--offset` or `--cursor` on the other
deployment, or `check-toil-project` on a Cloud connection. The error names the connections you
have that can run it. Paging stays two flags because they are two ideas: an offset is where
to start counting, a cursor is a token only the server can read.

## Credential

**Data Center:** a Confluence **personal access token**: in Confluence, your profile picture →
Settings → Personal Access Tokens → Create token. toil sends it as `Authorization: Bearer
<token>`. There is no username, password or browser login.

**Cloud:** an **Atlassian account API token** plus that account's **email address**. Create
the token at https://id.atlassian.com/manage-profile/security/api-tokens (Atlassian
account → Security → API tokens → Create API token). toil sends
`Authorization: Basic base64(<email>:<apiToken>)`, as Atlassian documents for scripts. There
is no password, OAuth app or browser login. The token acts with the account's own
permissions, so a read sees what that account can see.

**The Jira token works too, on Cloud.** An Atlassian API token belongs to the account, not
to one product, so the token a Jira Cloud connection uses also signs in to Confluence Cloud on
the same site (`https://<your-site>.atlassian.net`), with the same email. On Data Center it
doesn't: Jira and Confluence are separate servers, each issuing its own personal access
tokens, so a Confluence server always needs its own.

So when you set up, or find, a Jira Cloud connection and a Confluence Cloud connection on the
same site, tell the person they can use one token for both, and that
`toil connections login <confluence-connection>` will offer to reuse the Jira connection's
(`Use the apiToken from corp-jira (jira) instead of entering one? y/n`), with Jira's email as
the default answer. A yes writes `"apiTokenFrom": "<jira-connection>"` and stores no secret;
the token stays with Jira. `toil connections add` asks the same question, and Toil UI's
Settings shows it as a choice between the connection's own token and Jira's. It is only
offered when both connections are `deployment` cloud, both base URLs are on the same host,
and the Jira token resolves. `toil connections add --set` never sets `apiTokenFrom` (an agent
never moves a secret, so it's refused); when the reuse applies, its `SECRET_NEEDED` warning
says so and `data.secretReusable` names the Jira connection (`{ "apiToken": "corp-jira" }`),
for you to pass on. If the person types a different email, the question says the token won't
work with it: the email must be the address of the account the token belongs to.

The same pairing can be set by hand on any Confluence connection: `"apiTokenFrom":
"corp-jira"` borrows that Jira connection's token, env or stored. And the default Confluence
connection, with no token of its own in env (`TOIL_CONFLUENCE_API_TOKEN`), uses
`TOIL_JIRA_API_TOKEN`, the default Jira connection's, but only from a Jira of the same
deployment: a Data Center Jira's token is never lent to the Atlassian cloud, nor a Cloud
Jira's to a server. `meta.context.shared` says when the token came from Jira, never the
value. Only the token is borrowed: on Cloud `email` is always this connection's own, and must
be the address the token belongs to.

## Configuration

| Key | Env var | Required | Meaning |
|-----|---------|----------|---------|
| `baseUrl` | `TOIL_CONFLUENCE_BASE_URL` | yes | Data Center: server root, e.g. `https://confluence.imagile.dev` (keep any context path, e.g. `https://confluence.imagile.dev/confluence`). Cloud: site root without `/wiki`, `https://<your-site>.atlassian.net` |
| `deployment` | `TOIL_CONFLUENCE_DEPLOYMENT` | no | `server` (Data Center, the default) or `cloud` |
| `email` | `TOIL_CONFLUENCE_EMAIL` | Cloud | Email address of the Atlassian account the token belongs to |
| `apiToken` | `TOIL_CONFLUENCE_API_TOKEN` | yes, unless borrowed from Jira | Personal access token (Data Center) or Atlassian account API token (Cloud) |
| `apiTokenFrom` | `TOIL_CONFLUENCE_API_TOKEN_FROM` | no | A Jira connection whose token this connection uses |
| `writes` | `TOIL_CONFLUENCE_WRITES` | no | `true` or `1` lets write commands run |

toil adds `/wiki/api/v2` and `/wiki/rest/api` itself on Cloud, so `baseUrl` is the site root. A
Cloud `baseUrl` ending in `/wiki` (as the browser shows it) is refused with `CONFIG_INVALID`
before anything is sent: drop the `/wiki`. There is no CI fallback variable. The examples use
the placeholder `https://confluence-cloud.imagile.dev`, which never resolves; your own site
is `https://<your-site>.atlassian.net`.

Environment variables (CI, or a one-off shell), Data Center:

```bash
export TOIL_CONFLUENCE_BASE_URL=https://confluence.imagile.dev
export TOIL_CONFLUENCE_API_TOKEN=<your personal access token>
```

Cloud:

```bash
export TOIL_CONFLUENCE_DEPLOYMENT=cloud
export TOIL_CONFLUENCE_BASE_URL=https://confluence-cloud.imagile.dev
export TOIL_CONFLUENCE_EMAIL=you@example.com
export TOIL_CONFLUENCE_API_TOKEN=<your API token>
```

Or `~/.toil/config.json`, one connection of each:

```json
{
  "version": 3,
  "connections": {
    "corp-wiki": { "area": "confluence", "baseUrl": "https://confluence.imagile.dev", "apiTokenFrom": "corp-jira" },
    "imagile-wiki": { "area": "confluence", "deployment": "cloud", "baseUrl": "https://confluence-cloud.imagile.dev", "email": "you@example.com", "writes": true }
  },
  "defaults": { "confluence": { "connection": "corp-wiki" } }
}
```

The token never goes in this file; a plaintext one there is refused with
`CONFIG_INVALID`. Run `toil connections add imagile-wiki --area confluence` (or
`toil connections login imagile-wiki`) to keep it in the OS credential store, or set
`TOIL_CONFLUENCE_API_TOKEN`. Env vars always win over the file.

## Moving from `confluence-cloud`

Confluence Cloud used to be its own area. It is `confluence` with `"deployment": "cloud"`
now, and the old names are gone, not deprecated:

- **Config:** a connection with `"area": "confluence-cloud"` is read as `"area": "confluence",
  "deployment": "cloud"`, and `defaults.confluence-cloud` folds into `defaults.confluence`,
  with the same care as Jira's (a default for another key is written onto the Cloud
  connections when a Data Center connection would otherwise inherit it, and the other way
  round). The fold runs for every config version, so a version 3 file that still says
  `confluence-cloud` is folded too, with a `CONFIG_RENAMED_AREA` warning naming the new
  form. Any command that saves a connection writes the file back with the new form. Keychain
  entries are untouched. When both areas named a default connection, `confluence`'s stays the
  default and `CONFIG_DEFAULT_KEPT` names the Cloud one that was set aside.
- **Commands and tools:** the `confluence-cloud` command path is `confluence`, the
  `confluence_cloud_*` tools are `confluence_*`, and `--areas confluence-cloud` is `--areas
  confluence`. The old forms fail with `INVALID_INPUT` naming the new one.
- **Flags:** Cloud's `--cursor` and Data Center's `--offset` stay as they were, each refused
  on the other deployment with `UNSUPPORTED`.
- **Env vars:** `TOIL_CONFLUENCE_CLOUD_*` is refused with `CONFIG_INVALID`; use
  `TOIL_CONFLUENCE_*` with `TOIL_CONFLUENCE_DEPLOYMENT=cloud`, or `TOIL_CONN_<NAME>_*` with
  `TOIL_CONN_<NAME>_DEPLOYMENT=cloud`. `TOIL_CONN_<NAME>_AREA=confluence-cloud` is refused the
  same way. An empty `TOIL_CONFLUENCE_CLOUD_*` is skipped unless `TOIL_STRICT_ENV=true`.
- **Old `TOIL_CONFLUENCE_*` values on a Cloud default:** `TOIL_CONFLUENCE_*` reaches the
  default connection. When that connection is Cloud and `TOIL_CONFLUENCE_DEPLOYMENT` isn't set,
  the call fails with `CONFIG_INVALID` naming the variables, so Data Center values and a token
  never land on a Cloud site by accident.
- **Toil projects:** a `confluence-cloud` section is read as `confluence` (also under an
  environment and in a person's `ids`), with a `TOIL_PROJECT_RENAMED_AREA` warning to rename it.
  With both, `confluence` wins. A toil project has one `confluence` section, so it picks one
  Confluence connection.
