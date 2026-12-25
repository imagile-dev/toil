---
description: Teradata connections, value types, how reads are kept read-only, writes
---

# Teradata

## Teradata connections

toil reaches Teradata through the **Teradata Query Service**, Teradata's REST service
for SQL over HTTPS: no driver, no native library, no `bteq`, nothing to install. Each
request goes through toil's own HTTP stack, so it uses `HTTPS_PROXY` and `NO_PROXY`,
trusts the OS certificate store, and shows in `--verbose` and the audit log like any
other HTTP integration.

**Check your site has the Query Service.** It is hosted for you on VantageCloud
Enterprise and VantageCloud Lake. An on-premises VantageCore site has to install it,
so ask whoever runs your Teradata whether it's there, and for its URL and the
system's alias.

| Key | Required | Meaning |
|-----|----------|---------|
| `engine` | yes | `teradata` |
| `baseUrl` | yes | The Query Service's base URL, everything before `/systems/...`: `https://teradata.imagile.dev:1443`, or with the path your site serves it under, such as `https://teradata.imagile.dev/api/query`. No default: toil only talks to the host you give it. An `http://` address sends the password or token and every result unencrypted: see [Connections without TLS](setup.md#connections-without-tls). |
| `system` | yes | The system's alias in the Query Service, as its administrator named it (`prod`) |
| `user` | with `password` | The database user. Leave it out when you use `token`. |
| `password` | no | The user's password. A secret: an env var or the OS credential store, never the config file. Sent as HTTP Basic authentication. |
| `token` | instead of `user` | A bearer token for the Query Service, such as a JWT for a database that accepts JWT logons. A secret, like `password`. toil doesn't issue or refresh it: when it expires, the service refuses it with `AUTH`, and you store a new one. |
| `database` | with `token` | The default database: unqualified names resolve in it, and it's what `--schema` defaults to. Without it, the user's own database. |
| `logMech` | no | The session's logon mechanism: `TD2`, `LDAP` (a directory account) or `JWT`. Default: the system's own default. |
| `writes` | no | `true` or `1` lets `db execute` change data on this connection. toil asks a person who creates the connection (`toil connections add` at a terminal, or Toil UI), and yes is the default; off otherwise; `toil connections writes <name> off` makes it read-only. |

```bash
export TOIL_DB_ENGINE=teradata
export TOIL_DB_BASE_URL=https://teradata.imagile.dev:1443
export TOIL_DB_SYSTEM=prod
export TOIL_DB_USER=toil_reader
export TOIL_DB_PASSWORD=<the user's password>
export TOIL_DB_DATABASE=sales
export TOIL_DB_LOG_MECH=LDAP
```

With a token instead of a user and password:

```bash
export TOIL_DB_TOKEN=<the bearer token>
```

```json
{
  "version": 2,
  "connections": {
    "warehouse": { "area": "db", "engine": "teradata", "baseUrl": "https://teradata.imagile.dev:1443", "system": "prod", "user": "toil_reader", "database": "sales" }
  },
  "defaults": { "db": { "connection": "warehouse" } }
}
```

```bash
toil connections login warehouse   # prompts for the password (or token) and stores it
```

The base path differs between Query Service releases and sites, which is why
`baseUrl` is the whole of it: toil adds `systems/<system>/sessions` and
`systems/<system>/queries` to the end. A 404 naming the system means the alias or
the base path is wrong.

**Connect as a read-only user.** toil can't make Teradata refuse writes: the
database has no read-only transaction, and the Query Service has no read-only
session. `db query` relies on the user, and toil doesn't parse your SQL to decide
what writes, so create a user that can only read:

```sql
CREATE USER toil_reader FROM sales_admin AS PERM = 0, PASSWORD = "<a strong password>";
GRANT SELECT ON sales TO toil_reader;
```

What toil does do is roll back. Every read runs in a session of its own, opened in
ANSI mode with auto-commit off, and ends with `ROLLBACK` and the session closed (see
**Teradata: reads**). Use a second connection, with a user that may
write and `writes: true`, for `db execute`.

## Teradata: values and types

Teradata reports each result column's type as the Query Service names it, and
`table describe` gives the declared form from `DBC.ColumnsV` (`VARCHAR(100)`,
`DECIMAL(10,2)`, `TIMESTAMP(6)`). A `BIGINT` too large for JavaScript, and a
`DECIMAL` or `NUMBER` with more than 15 significant digits, come back as strings, so
no digits are lost; dates and timestamps come back as the text the service sends.
`table describe` takes the primary key from a `PRIMARY KEY` constraint, or, when
there is none, from a unique primary index, which is what Teradata makes of a
`PRIMARY KEY` declared without a primary index; the primary index is listed with the
other indexes, named `primary index` when it has no name. A foreign key's columns come
from `DBC.All_RI_ChildrenV`, and Teradata has no `ON UPDATE` or `ON DELETE` actions,
so both are null. `table preview` pages in primary-key order, or in the engine's own
order for a table without one.

## Teradata: reads

**Teradata** has no read-only transaction, and the Query Service has no read-only
session, so **toil can't enforce read-only on Teradata**, as on SQL Server: `db query`
relies on a read-only user (see "Teradata connections"). What toil adds is a rollback.
Each read opens an explicit Query Service session of its own with `transaction_mode`
`ANSI` and `auto_commit` off. In ANSI mode a transaction stays open from the first
statement until a `COMMIT` or `ROLLBACK`, and logging off rolls back whatever is still
open, so toil ends every read with `ROLLBACK` and closes the session: anything the
read changed is undone. A result the service reports as an update count instead of
rows (an `INSERT`, `UPDATE`, `MERGE`, DDL, a macro or procedure that writes) comes back
as `WRITE_DISABLED`, rolled back with the rest, and so does a read-only user's refusal
of a write ("does not have INSERT access"). `db query` runs one statement; several, or
SQL that returns more than one result, are `INVALID_INPUT`.

`COMMIT`, `ROLLBACK`, `ABORT`, `BT`, `ET`, `BEGIN TRANSACTION` and `END TRANSACTION`
are refused on every read with `INVALID_INPUT`, before anything is sent: each would end
the transaction toil rolls back.

Known limits: this is built from the session settings Teradata documents and has
been tested only against a stubbed Query Service, never a live one. A stored procedure
can `COMMIT` inside itself in ANSI mode, and work outside the transaction (an external
procedure, a `CALL` that reaches another system) isn't undone by a rollback. ANSI mode
also changes some semantics from Teradata mode, the default in tools such as BTEQ: for
example how string comparisons treat case, and whether a value too long for its column
is an error or silently truncated. A query that answers differently here than in your
usual tool may be meeting that difference.

## Teradata: writes

On Teradata, the script is sent as one request in the call's own ANSI-mode session,
and toil sends `COMMIT` only after every statement succeeded; otherwise it sends
`ROLLBACK`. Several statements in one request are a Teradata multi-statement request,
and the database runs them as one. Teradata doesn't allow DDL in a multi-statement
request, so a DDL statement goes in a call of its own. `BT`, `ET`, `BEGIN
TRANSACTION`, `END TRANSACTION`, `COMMIT`, `ROLLBACK` and `ABORT` are refused before
any of it runs, anywhere in the script, a procedure body included; a temporary
table's `ON COMMIT PRESERVE ROWS` or `ON COMMIT DELETE ROWS` is fine. `changes` adds up
the update counts the service reports.

## Teradata: time limits and cancelling

Teradata is asked to stop the statement too: on a time limit or a cancel, toil lists
the queries running in the call's session (`GET /systems/<system>/queries?session=<id>`),
asks the Query Service to abort each one (`DELETE /systems/<system>/queries/<id>`), and
then closes the session, which rolls back anything still open. Those requests go out
after toil has already answered, each with a 10-second limit of its own. Each page is
answered in one response, so there is no server-side cursor to stop early. Known
limit: a cancel that lands while the session is still being opened leaves toil without
its id, so it can't close it; the session counts against the user's session limit
until the Query Service's idle timeout closes it.
