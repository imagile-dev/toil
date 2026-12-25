---
description: Every command and what it returns, paging, the check before SQL is sent, writes, time limits, errors
---

# Databases: commands

## Commands

| Command | MCP tool | Returns |
|---------|----------|---------|
| `toil db schema list` | `db_schema_list` | `{ schemas: [{ name }] }`. For SQLite, the attached databases (`main`); for PostgreSQL, the schemas, without `pg_*` and `information_schema`; for MySQL, the databases the account can see, without `mysql`, `sys`, `performance_schema` and `information_schema`; for SQL Server, the schemas, without `sys`, `INFORMATION_SCHEMA`, `guest` and the `db_*` role schemas; for Oracle, the users the login can see that Oracle doesn't maintain; for Teradata, the databases and users in `DBC.DatabasesV`, without the ones Teradata maintains (`DBC`, `SYSLIB`, `TD_SYSFNLIB` and the like), which you can still name with `--schema`; for Hive and Impala, the databases the account can see, without Hive's `sys` and `information_schema` and Impala's `_impala_builtins`. |
| `toil db table list [--schema <name>]` | `db_table_list` | `{ schema, tables: [{ name, type }] }`, `type` being `table` or `view` |
| `toil db table describe <table> [--schema <name>]` | `db_table_describe` | `{ schema, name, type, columns, primaryKey, indexes, foreignKeys }` |
| `toil db table preview <table> [--schema] [--limit] [--cursor]` | `db_table_preview` | A page of rows: `{ columns, rows }` |
| `toil db query <sql> [--limit] [--cursor] [--no-lint]` | `db_query` | A page of rows from one read-only statement: `{ columns, rows }` |
| `toil db execute <sql> [--no-lint]` | `db_execute` | `{ changes }`: rows inserted, updated or deleted |
| `toil db lint <sql> [--engine <engine>] [--as <command>]` | `db_lint` | `{ engine, as, errors, warnings, findings }`: what the pre-flight lint finds in the SQL, without running it |

Every command takes `--connection <name>`. `--schema` defaults to the engine's
default schema (`main` for SQLite, `public` for PostgreSQL, the connection's database
for MySQL, where a schema is a database, `dbo` for SQL Server, and the user's own
schema for Oracle, the connection's `database` or else the user's own for Teradata, and the connection's `database`, else `default`, for Hive and Impala).
PostgreSQL names are case-sensitive as stored: an unquoted
`CREATE TABLE People` is stored as `people`. MySQL table names are case-sensitive on
most Linux servers. Oracle stores an unquoted name in upper case and reports names as
stored (`PEOPLE`, `ID`); a schema or table you name that doesn't exist as written is
looked up again in upper case, so `table describe people` finds `PEOPLE`. A quoted
mixed-case name (`"People"`) must be typed exactly. Teradata compares names without
regard to case, as it does itself, and reports them as stored.
Hive and Impala store names in lower case, and a name you type is looked up in lower
case.

Rows come back as arrays in the order of `columns`, so a join's two `id` columns both
survive:

```json
{ "columns": [{ "name": "id", "type": "INTEGER" }, { "name": "name", "type": "TEXT" }],
  "rows": [[1, "Ada"], [2, "Grace"]] }
```

`type` is the column's declared type, or null for an expression. Integers too large
for JavaScript come back as strings, and binary values as base64.

## Paging and row caps

`table preview` and `query` return 100 rows per page unless you pass `--limit`
(1 to 1000). When there are more, `meta.page.nextCursor` holds a cursor; pass it
back with `--cursor`, along with the same SQL or table, to get the next page. A
cursor only works with the query it came from. Use `ORDER BY` in a query you page
through, so the pages are stable. On Teradata the Query Service skips and caps the
rows itself (`row_offset` and `row_limit`), so each page runs the query again.

## Pre-flight lint

Before `db query` or `db execute` sends anything, toil checks the SQL against the
connection's engine, with no network and no model. An **error** refuses the
statement before a connection is even opened, with a fix in that engine's own form;
a **warning** lets it run and lands in `meta.warnings` (code `LINT`). `meta.lint`
names the engine and every rule that ran, on success and failure alike.

| Rule | Severity | Engines | Trips on |
|------|----------|---------|----------|
| `unterminated` | error | all | A string, quoted name or block comment that is never closed (SQLite lets a block comment run to the end, so only its strings and names) |
| `multiple-statements` | error | all but SQL Server, on `db query` | More than one statement. SQL Server is left to its own check, which refuses SQL that returns more than one result, so `DECLARE @n int = 1; SELECT @n` still runs |
| `read-only-write` | error (`WRITE_DISABLED`) | all, on `db query` | A statement that starts with `INSERT`, `UPDATE`, `DELETE`, `MERGE`, `REPLACE`, `CREATE`, `ALTER`, `DROP`, `TRUNCATE`, `GRANT`, `REVOKE`, `RENAME` or `COMMENT` (on Teradata also `INS`, `UPD`, `DEL`, `COLLECT` and `MODIFY`; on Hive `LOAD`, `MSCK`, `EXPORT`, `IMPORT`, `ANALYZE`, `KILL`, `ABORT` and a multi-insert `FROM ... INSERT`; on Impala `UPSERT`, `LOAD`, `COMPUTE`, `INVALIDATE` and `REFRESH`), or a `WITH` holding a data change |
| `dialect-limit` | error | SQL Server, Oracle, Teradata | `LIMIT n`: use `TOP (n)` or `OFFSET ... FETCH NEXT n ROWS ONLY` on SQL Server, `FETCH FIRST n ROWS ONLY` on Oracle (`ROWNUM <= n` on 11g), `TOP n` (or `SAMPLE n`) on Teradata. A PL/SQL block's own `BULK COLLECT ... LIMIT n` is left alone |
| `dialect-top` | error | all but SQL Server and Teradata | `SELECT TOP n`: use `LIMIT n`, or `FETCH FIRST n ROWS ONLY` on Oracle |
| `dialect-backtick` | error; warning on SQLite | all but MySQL, Hive and Impala | `` `name` ``: use `"name"`, or `[name]` on SQL Server. SQLite accepts backticks for MySQL compatibility, so there it only warns |
| `dialect-function` | warning | all | A function another engine has: `NOW()`, `GETDATE()`, `SYSDATETIME()`, two-argument `ISNULL()`, `NVL()`, `IFNULL()`, `LEN()`, `LENGTH()`, `CHARINDEX()`, `SUBSTR()`, where the engine lacks it |
| `dialect-concat` | warning | all | `\|\|` on SQL Server (use `+` or `CONCAT()`) or MySQL (a logical OR there; use `CONCAT()`), and `+` beside a text literal elsewhere (use `\|\|`, or `CONCAT()` on MySQL, Hive and Impala) |
| `select-star` | warning | all, on `db query` | `SELECT *` at the top of a query, whose rows are capped at `--limit` |
| `implicit-cross-join` | warning | all | A comma between tables in `FROM` with no `WHERE`, which pairs every row with every row |

Every finding has its rule, a message, a fix, and its position in the SQL: `offset`
from the start, and 1-based `line` and `column`. An error's `error.details.lint`
lists them.

`--no-lint` (`lint: false` over MCP) skips the warnings for one call. Errors always
run: `--no-lint` can't send a write through `db query`, and it can't send SQL the
engine would refuse anyway.

`toil db lint <sql>` runs the same lint without running anything, and returns the
findings as `data`. With `--engine`, it uses no connection at all: none is looked up
and no secret is read, so it works with nothing set up. Without it, it takes the
engine from the connection. `--as execute` checks the SQL as `db execute` would (a
script of changes) instead of as `db query` would (the default).

```bash
toil db lint "SELECT TOP 10 * FROM people" --engine postgres
```

The lint is a check, not a guard. It refuses a write on `db query` a little earlier,
but what keeps a read read-only is the engine (**Reads are read-only at the engine**), and that still holds for any
SQL the lint lets through. A table's size isn't known locally, so the lint has no
rule for a missing `WHERE` on a large table.

## Reads are read-only at the engine

`db query`, `table preview` and the listing commands never change data, and what holds them to it is the
engine, not toil's reading of the SQL. How, and the known limits, differ by engine: each engine's page has
both under its own **reads** heading. SQL Server, Teradata, Hive and Impala have no read-only transaction, so
those need an account that can only read.

## Writes

`db execute` is the only command that changes data. It needs `writes: true` on the
connection, which is the person's who owns the config. A connection they created with
`toil connections add` or in Toil UI has it on unless they answered no, and
`toil connections writes <name> off` turns it off. One an agent set up (`--set`), imported
(`toil connections import`) or made by env vars starts without it (`TOIL_DB_WRITES=true`,
or `TOIL_CONN_<NAME>_WRITES=true`, turns it on there).

Without it the command fails with `WRITE_DISABLED` and changes nothing. It runs one or more
statements, separated by semicolons, in one transaction that commits only if every
statement succeeds. A script that starts or ends a transaction of its own (`BEGIN`,
`COMMIT`, `END`, `ROLLBACK`, `SAVEPOINT`, `RELEASE`, and for PostgreSQL also `START`,
`ABORT` and `PREPARE TRANSACTION`; for MySQL also `START TRANSACTION`, `XA`, `LOCK` and
`UNLOCK TABLES`, and `SET autocommit`) is refused with `INVALID_INPUT` before any of it runs.

## Time limits and cancelling

Every command stops at `TOIL_TIMEOUT_MS` (default 120000) with `TIMEOUT`, and on
Ctrl+C or an MCP cancel with `CANCELLED`. The answer comes back straight away.

## Examples

```bash
toil db table list
toil db table describe people
toil db table preview people --limit 20
toil db query "SELECT id, name FROM people WHERE active = 1 ORDER BY id" --limit 50
toil db query "SELECT id, name FROM people WHERE active = 1 ORDER BY id" --limit 50 --cursor <meta.page.nextCursor>
toil db execute "UPDATE people SET active = 0 WHERE id = 7" --connection scratch
```

Over MCP:

```json
{ "name": "db_query", "arguments": { "sql": "SELECT id, name FROM people ORDER BY id", "limit": 50 } }
```

## Errors

| Code | Means |
|------|-------|
| `NOT_CONFIGURED` | No db connection set up (`db lint` needs one only without `--engine`) |
| `CONFIG_INVALID` | A connection is missing `engine` or a key its engine needs (`path`; `host`, `database`, `user`; for Teradata `baseUrl`, `system`, and `user` or `token`), `path` is relative, the file isn't a SQLite database, `"auth": "windows"` is set off Windows, an Oracle `host` or `database` holds more than a host name or service name, or a Teradata connection has both `user` and `token`, or `token` without `database`, or a Hive or Impala connection has another engine's `auth`, or a `password` with `"auth": "nosasl"` |
| `AUTH` | The server refused the login: check `user` and `password` (for SQL Server, also that SQL Server logins are allowed; for Oracle, also a locked or expired account, or a password verifier too old for Thin mode; for Teradata, also `logMech`, or a `token` that has expired; for Hive and Impala, also a server that accepts only Kerberos); or Windows authentication couldn't start (Constrained Language mode, SSPI refused) |
| `HTTP` | Teradata only: the Query Service refused a new session because the user already has as many as it's allowed (429 Too Many Sessions), or was too busy to run the request (412). Both say so and can be retried later (`error.details.retryable`) |
| `NETWORK` | The server or listener couldn't be reached, didn't answer, or its TLS certificate wasn't trusted; or SQL Server requires encryption and `ssl` is off; or Hive or Impala ended the connection during sign-in, usually because `auth` doesn't match the server (`nosasl` for one with no authentication) |
| `NOT_FOUND` | The file, database, Oracle service, Teradata system alias, schema or table doesn't exist |
| `WRITE_DISABLED` | A write was refused: by `db query` (by the pre-flight lint before it ran, or by the engine; DDL included, on Oracle; on Hive and Impala, by the read-only account), or by the write gate on `db execute` |
| `INVALID_INPUT` | Bad flags, a cursor from another query, SQL the pre-flight lint refused (another engine's syntax, an unclosed quote), several statements in `db query` (or in `db execute`, on Hive and Impala), or on a read `VACUUM` (SQLite), `COPY` and `DO` (PostgreSQL), `INTO OUTFILE` and `SET` (MySQL), transaction control and `OUTPUT` (SQL Server), PL/SQL (Oracle), or transaction control (Teradata) |
| `DATABASE` | The engine refused or failed the statement: bad SQL, a constraint, a lock, a permission; on SQL Server, also SQL that ended toil's transaction itself; on Hive and Impala, also a read the server reports as having changed rows, and a server older than HiveServer2 protocol V6 |
| `TIMEOUT`, `CANCELLED` | Stopped waiting; for `db execute`, check whether the change was made before retrying |
