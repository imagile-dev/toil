---
description: MySQL and MariaDB connections, value types, how reads are kept read-only, writes
---

# MySQL and MariaDB

## MySQL and MariaDB connections

One engine, `mysql`, covers both. toil speaks their wire protocol in plain
JavaScript (the `mysql2` driver, bundled into toil): no client library, no `mysql`
CLI, nothing to install.

| Key | Required | Meaning |
|-----|----------|---------|
| `engine` | yes | `mysql` |
| `host` | yes | Server host name or address |
| `port` | no | TCP port. Default `3306`. |
| `database` | yes | The database to connect to. It is also the default schema. |
| `user` | yes | The account |
| `password` | no | The account's password. A secret: an env var or the OS credential store, never the config file. |
| `ssl` | no | `true` connects over TLS and verifies the server's certificate and host name against Node's and the OS's certificate stores. Off by default, and every call that connects then warns `DB_CONNECTION_INSECURE` unless `host` is this machine; see [Connections without TLS](setup.md#connections-without-tls). |
| `tlsServerName` | no | With `ssl` (env: `TOIL_DB_TLS_SERVER_NAME`): the host name the server's certificate is verified against (and sent as SNI) instead of `host`, for a server reached through an alias, a VPN name or a tunnel whose name isn't on its certificate. The connection still goes to `host`, and chain and name verification stay fully on. A DNS name only; see [Cloud and private CAs](setup.md#cloud-and-private-cas). |
| `tlsCaFile` | no | With `ssl` (env: `TOIL_DB_TLS_CA_FILE`): an absolute path to a PEM file of CA certificates (Amazon's RDS `global-bundle.pem`, say) trusted for this connection, in addition to the CAs above. Verification stays fully on. |
| `writes` | no | `true` or `1` lets `db execute` change data on this connection. toil asks a person who creates the connection (`toil connections add` at a terminal, or Toil UI), and yes is the default; off otherwise; `toil connections writes <name> off` makes it read-only. |

**Environment variables**, for the default `db` connection:

```bash
export TOIL_DB_ENGINE=mysql
export TOIL_DB_HOST=db.imagile.dev
export TOIL_DB_PORT=3306
export TOIL_DB_DATABASE=app
export TOIL_DB_USER=reader
export TOIL_DB_PASSWORD=<the account's password>
export TOIL_DB_SSL=true
```

Or in config, with the password in the OS credential store:

```json
{
  "version": 2,
  "connections": {
    "app-mysql": { "area": "db", "engine": "mysql", "host": "db.imagile.dev", "database": "app", "user": "reader", "ssl": true }
  },
  "defaults": { "db": { "connection": "app-mysql" } }
}
```

```bash
toil connections login app-mysql   # prompts for the password and stores it
```

toil reads no option file (`my.cnf`, `~/.mylogin.cnf`) and no `MYSQL_*` variable. It
never sends the password in clear text (an account using `mysql_clear_password`
fails with `AUTH`), and it never uploads a local file: `LOAD DATA LOCAL` is off.

**Connect with an account that has only `SELECT`** on what the agent should see. See
the known limits under **MySQL and MariaDB: reads**.

## MySQL and MariaDB: values and types

MySQL names each result column's type from the protocol (`INT`, `BIGINT`, `VARCHAR`,
`DECIMAL`, `DATETIME`), without lengths; `table describe` gives the full column type
(`varchar(100)`). `DECIMAL` comes back as a string; dates, times and timestamps as the
text the server sent; `JSON` as JSON; `BLOB`, `BINARY` and `BIT` as base64.
`table preview` orders a table by its primary key, so pages stay stable. In
`table describe`, a foreign key's `NO ACTION` and `RESTRICT` both read as null: InnoDB
enforces them the same way, and MariaDB reports an unstated rule as `RESTRICT`.

## MySQL and MariaDB: reads

**MySQL and MariaDB** run every read on a session set to `SET SESSION TRANSACTION READ
ONLY`, inside `START TRANSACTION READ ONLY`, rolled back, on a connection opened for
that one call. Both are needed: DDL commits the transaction implicitly, and the session
setting makes the server refuse it all the same. Any write (`INSERT`, `UPDATE`, DDL,
`LOAD DATA`) fails with error 1792, which comes back as `WRITE_DISABLED`. `db query`
sends one statement with multi-statements off; several are `INVALID_INPUT`.

`SELECT ... INTO OUTFILE`, `INTO DUMPFILE` and every `SET` are refused on reads with
`INVALID_INPUT`, before they reach the server: `INTO OUTFILE` writes a server file even
in a read-only transaction, for an account with `FILE`, and `SET GLOBAL` or `SET
PERSIST` changes the server's configuration. To run them, use `db execute`.

Known limits: a stored procedure that commits and switches its own session to read-write
can still write when a read `CALL`s it, and administrative statements that aren't
writes (`KILL`, `FLUSH`, `SHUTDOWN`) run for an account allowed to. Neither can be
refused by name without refusing ordinary reads, so connect with an account that has
`SELECT` only: no `FILE`, `SUPER`, `SYSTEM_VARIABLES_ADMIN` or `CONNECTION_ADMIN`, and no
`EXECUTE` on procedures that change data.

## MySQL and MariaDB: writes

On MySQL and MariaDB, DDL (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`) commits implicitly,
so a script holding DDL isn't all or nothing: what ran before the DDL is committed
even if a later statement fails. Keep DDL in a script of its own. A server running
`read_only`, or an account whose transactions default to read-only, fails writes with
`DATABASE`, saying so.

## MySQL and MariaDB: time limits and cancelling

MySQL stops the statement on the server too, with `KILL <id>` from a second short
connection. That ends the whole session, so a cancelled `db execute` rolls back and
runs none of its remaining statements. Its protocol has no portal, so `db query` reads rows as they stream and,
once the page is full, drops the connection; the server stops at the next row it
tries to send.
