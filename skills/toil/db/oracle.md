---
description: Oracle connections, value types, how reads are kept read-only, writes
---

# Oracle

## Oracle connections

toil speaks Oracle Net in plain JavaScript (the `oracledb` driver in Thin mode, bundled
into toil): no Instant Client, no `sqlplus`, no native library, nothing to install.
toil never switches the driver to Thick mode.

| Key | Required | Meaning |
|-----|----------|---------|
| `engine` | yes | `oracle` |
| `host` | yes | Listener host name or IP address. Nothing else: no port, scheme or descriptor. |
| `port` | no | Listener port. Default `1521`. |
| `database` | yes | The **service name** (`FREEPDB1`, `ORCLPDB1`). Not a SID, and not a TNS alias. |
| `user` | yes | The user. Unquoted, it's read in upper case, as Oracle does; wrap it in double quotes for a case-sensitive one. |
| `password` | no | The user's password. A secret: an env var or the OS credential store, never the config file. |
| `ssl` | no | `true` connects over TCPS and verifies the server's certificate, and that its name matches `host`, against the OS certificate store. Off by default: see [Connections without TLS](setup.md#connections-without-tls). |
| `writes` | no | `true` or `1` lets `db execute` change data on this connection. toil asks a person who creates the connection (`toil connections add` at a terminal, or Toil UI), and yes is the default; off otherwise; `toil connections writes <name> off` makes it read-only. |

```bash
export TOIL_DB_ENGINE=oracle
export TOIL_DB_HOST=db.imagile.dev
export TOIL_DB_PORT=1521
export TOIL_DB_DATABASE=ORCLPDB1
export TOIL_DB_USER=reader
export TOIL_DB_PASSWORD=<the user's password>
```

```json
{
  "version": 2,
  "connections": {
    "app-ora": { "area": "db", "engine": "oracle", "host": "db.imagile.dev", "database": "ORCLPDB1", "user": "reader" }
  },
  "defaults": { "db": { "connection": "app-ora" } }
}
```

```bash
toil connections login app-ora   # prompts for the password and stores it
```

toil builds the connect descriptor itself from `host`, `port` and `database`, so it
reads no `tnsnames.ora`, `sqlnet.ora`, `TNS_ADMIN` or wallet. Thin mode needs the
user's password to have an 11G or 12C verifier; an older one fails with `AUTH`,
saying so.

**Connect with a read-only account**: a user granted `SELECT` (or `READ`) on what the
agent should see, and nothing that writes. On Oracle this matters more than on the
other engines; see the known limit under **Oracle: reads**.

## Oracle: values and types

Oracle names each result column's type (`NUMBER`, `VARCHAR2`, `DATE`), and
`table describe` gives the declared form (`NUMBER(10,2)`, `VARCHAR2(100)`). A `NUMBER`
is a JSON number when that's exactly its value, and a string otherwise, so no digits
are lost. `CLOB` comes back as text, `BLOB` and `RAW` as base64, `BOOLEAN` as a
boolean, and `BINARY_DOUBLE`'s NaN and infinities as strings. Dates and
timestamps come back exactly as stored, in the shape PostgreSQL and MySQL use, never
through the local time zone of the machine running toil: `DATE` as
`2026-01-02 03:04:05`, `TIMESTAMP` with every fractional digit it holds
(`2026-01-02 03:04:05.123456`), and `TIMESTAMP WITH TIME ZONE` with its offset
(`2026-01-02 03:04:05+02`, `+05:30`). A value stored with a named region
(`Europe/Paris`) and `TIMESTAMP WITH LOCAL TIME ZONE` come back as the same instant in
UTC (`+00`).

## Oracle: reads

**Oracle** runs every read in a transaction begun with `SET TRANSACTION READ ONLY` and
rolled back, on a connection opened for that one call. The server refuses `INSERT`,
`UPDATE`, `DELETE`, `MERGE` and `SELECT ... FOR UPDATE` with ORA-01456, which comes
back as `WRITE_DISABLED`, as do a read-only user or session (ORA-28193) and a database
open read-only (ORA-16000). `db query` runs one statement; several are `INVALID_INPUT`.

That transaction doesn't hold everything, so some statements are refused on every read
before they reach the server:

- **DDL** (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`, `RENAME`, `GRANT`, `REVOKE`,
  `COMMENT`, `ANALYZE`, `PURGE`, `FLASHBACK`, `NOAUDIT`, `ASSOCIATE`,
  `DISASSOCIATE`) is `WRITE_DISABLED`: Oracle commits before and after DDL, so it runs,
  and stays, inside a read-only transaction.
- **PL/SQL** (`BEGIN`, `DECLARE`, `CALL`, and `WITH FUNCTION` or `WITH PROCEDURE`) is
  `INVALID_INPUT`: a block can `COMMIT`, `EXECUTE IMMEDIATE` DDL, or run an autonomous
  transaction, and `CALL` reaches built-ins such as `DBMS_UTILITY.EXEC_DDL_STATEMENT`.

To run any of them, use `db execute`.

Known limit: a stored function that runs an autonomous transaction (`PRAGMA
AUTONOMOUS_TRANSACTION`) still writes when a `SELECT` calls it, and a function can't be
refused by name. **Connect with an account that can't write**: then nothing a query
calls can either. `AUDIT` isn't refused either: it needs the audit privileges an
ordinary account doesn't have. A trigger or stored function with an autonomous
transaction commits on its own; toil can't see it, so "nothing was applied" after a
failed `db execute` covers only the script's own transaction.

## Oracle: writes

On Oracle, a script's statements are separated by semicolons, and a PL/SQL unit (a
`BEGIN` or `DECLARE` block, `CREATE FUNCTION`, `PROCEDURE`, `PACKAGE`, `TRIGGER` or
`TYPE`) runs to a line holding only `/`, as in SQL*Plus, or to the end of the script.
`COMMIT`, `ROLLBACK`, `SAVEPOINT` and `SET TRANSACTION` are refused before any of it
runs. Two things Oracle does break all-or-nothing, and toil can't stop them: **DDL
commits** everything before it, and itself, as it runs, and a PL/SQL block can commit
inside. When a script fails after Oracle has committed part of it (a DDL statement
that ran, or failed after parsing), the error says which
statements stayed committed (`Oracle committed statements 1 to 2 of 4`). After a
PL/SQL block or a `CALL` ran, toil can't see whether it committed, so the error says the statements
up to the failure may have committed; check before running the script again. Only when
nothing in the script could have committed does it say nothing was applied (an
autonomous-transaction trigger or function is the exception; see the known limit above). Keep DDL in a
script of its own, or first.

## Oracle: time limits and cancelling

Oracle is sent a break (`connection.break()`) on a time limit or a cancel, which stops
the statement on the server at its next check: a long join or sort stops at once.
Thin mode's break travels in the data stream, so a session parked in
`DBMS_SESSION.SLEEP` hears it only when the sleep ends; toil still answers straight
away. `db query` reads rows a batch at a time from a server-side cursor.
