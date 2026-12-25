---
area: db
description: Schemas, tables, describe, row previews, read-only queries with paging, and gated writes on databases (SQLite, PostgreSQL, MySQL/MariaDB, SQL Server, Oracle, Teradata, Hive, Impala)
---

# Databases (`db`)

One set of commands for SQLite, PostgreSQL, MySQL and MariaDB, SQL Server, Oracle, Teradata, Hive and Impala.

```bash
toil db table list --select 'tables[].name'
toil db table describe people --select 'columns[].{name: name, type: type}'
toil db table preview people --limit 5
toil db query "SELECT id, name FROM people ORDER BY id" --limit 20
toil db lint "SELECT TOP 10 * FROM people" --engine postgres
```

- Look at a table with `table describe` before you query it: names and types come back as the engine stores them.
- Rows are lists in the order of `columns`: `{ columns, rows: [[1, "Ada"]] }`.
- `query` runs one read-only statement, 100 rows a page (`--limit` up to 1000). More rows set `meta.page.nextCursor`: pass it back as `--cursor` with the same SQL. `execute` runs changes.
- Write the SQL in the connection's own dialect. toil checks it first and says what to use instead, and `lint` does that without running anything.

## What it can do

Reading, always allowed:

- `schema`: list
- `table`: list, describe, preview
- `query`, `lint`

Changing, when the connection's `writes` is on:

- `execute`

| Open | For |
|------|-----|
| `db/setup.md` | The engines and versions tested, TLS, private and cloud certificates |
| `db/commands.md` | Every command and what it returns, paging, the check before SQL is sent, writes, time limits, errors |
| `db/sqlite.md` | SQLite connections, how reads are kept read-only, writes |
| `db/postgres.md` | PostgreSQL connections, value types, how reads are kept read-only, writes |
| `db/mysql.md` | MySQL and MariaDB connections, value types, how reads are kept read-only, writes |
| `db/sqlserver.md` | SQL Server connections, value types, how reads are kept read-only, writes |
| `db/oracle.md` | Oracle connections, value types, how reads are kept read-only, writes |
| `db/teradata.md` | Teradata connections, value types, how reads are kept read-only, writes |
| `db/hive.md` | Hive and Impala connections, value types, how reads are kept read-only, writes |
