---
description: Hive and Impala connections, value types, how reads are kept read-only, writes
---

# Hive and Impala

## Hive and Impala connections

One provider covers both, because both speak HiveServer2's Thrift protocol: Hive
natively, and Impala on its HiveServer2 port. toil speaks it in plain JavaScript (the
`thrift` runtime and the HiveServer2 client generated with `hive-driver`, both bundled
into toil): no ODBC or JDBC driver, no `beeline` or `impala-shell`, nothing to install.

| Key | Required | Meaning |
|-----|----------|---------|
| `engine` | yes | `hive` or `impala` |
| `host` | yes | The HiveServer2 host: a HiveServer2 instance, or an Impala coordinator |
| `port` | no | Its HiveServer2 port. Default `10000` for Hive, `21050` for Impala. |
| `database` | no | The database to start in, and the default schema. Default `default`. |
| `user` | yes, unless `auth` is `nosasl` | The account to sign in as. **It must be a read-only account**; see below. |
| `password` | no | The account's password (its LDAP password, on a cluster that checks one). A secret: an env var or the OS credential store, never the config file. |
| `ssl` | no | `true` connects over TLS and verifies the server's certificate, and that its name matches `host`, against Node's CAs, `NODE_EXTRA_CA_CERTS` and the OS certificate store. Off by default, which sends the password and every result unencrypted: see [Connections without TLS](setup.md#connections-without-tls). |
| `tlsServerName` | no | With `ssl` (env: `TOIL_DB_TLS_SERVER_NAME`): the host name the server's certificate is verified against (and sent as SNI) instead of `host`, for a server reached through an alias, a VPN name or a tunnel whose name isn't on its certificate. The connection still goes to `host`, and chain and name verification stay fully on. A DNS name only; see [Cloud and private CAs](setup.md#cloud-and-private-cas). |
| `tlsCaFile` | no | With `ssl` (env: `TOIL_DB_TLS_CA_FILE`): an absolute path to a PEM file of CA certificates (Amazon's RDS `global-bundle.pem`, say) trusted for this connection, in addition to the CAs above. Verification stays fully on. |
| `auth` | no | `nosasl` for a server that runs without authentication (Impala's default, or Hive's `NOSASL` mode): no sign-in, and `user` goes only into the session. Leave it out to sign in with `user` and `password` (SASL PLAIN), which is what LDAP authentication, and Hive's default `NONE` mode, expect. |
| `writes` | no | `true` or `1` lets `db execute` change data on this connection. toil asks a person who creates the connection (`toil connections add` at a terminal, or Toil UI), and yes is the default; off otherwise; `toil connections writes <name> off` makes it read-only. |

```bash
export TOIL_DB_ENGINE=hive
export TOIL_DB_HOST=hive.imagile.dev
export TOIL_DB_PORT=10000
export TOIL_DB_DATABASE=sales
export TOIL_DB_USER=toil_reader
export TOIL_DB_PASSWORD=<the account's LDAP password>
export TOIL_DB_SSL=true
```

```json
{
  "version": 2,
  "connections": {
    "lake-hive": { "area": "db", "engine": "hive", "host": "hive.imagile.dev", "database": "sales", "user": "toil_reader", "ssl": true },
    "lake-impala": { "area": "db", "engine": "impala", "host": "impala.imagile.dev", "database": "sales", "user": "toil_reader", "ssl": true }
  },
  "defaults": { "db": { "connection": "lake-hive" } }
}
```

```bash
toil connections login lake-hive   # prompts for the password and stores it
```

**Connect with a read-only account. toil can't make Hive or Impala refuse a write.**
Neither engine has a read-only session or transaction, and neither has anything to
roll back: a statement that writes has written by the time it returns. SQL Server has
no read-only transaction either, but toil still rolls back every read there; on Hive
and Impala there is nothing to roll back. toil doesn't parse SQL to decide whether a
statement writes, so `db query` on these engines is read-only only because the account
is. Use an account whose role grants `SELECT` and nothing else: a Ranger policy, a
Sentry role, or Hive's SQL standard authorization (`GRANT SELECT ON TABLE ... TO USER
toil_reader`). The account must also be refused Hive's non-SQL commands (`dfs`, `add`,
`delete`, `compile`, `reload`), which Ranger and SQL standard authorization refuse to
anyone who isn't an administrator. When the account is refused a write, toil reports
`WRITE_DISABLED`; see **Hive and Impala: reads** for what toil does when a
write gets through.

Use a second connection, with an account that may write and `writes: true`, for `db
execute`.

**Kerberos isn't supported.** Signing in with Kerberos needs a native GSSAPI library,
which toil doesn't ship, so a cluster that accepts only Kerberos can't be reached: it
refuses toil's sign-in with `AUTH`, saying the server expects Kerberos (the server's
own words are usually `Unsupported mechanism type PLAIN`). Many clusters run an LDAP
HiveServer2 endpoint beside the Kerberos one (another port, or a gateway); point the
connection at that. HiveServer2's HTTP transport (`hive.server2.transport.mode=http`,
often behind a gateway) isn't supported either: toil connects to the binary port only.
Nor is ZooKeeper service discovery: `host` names one HiveServer2 or one coordinator.

## Hive and Impala: values and types

Hive and Impala name each result column's type as HiveQL writes it (`INT`, `BIGINT`,
`VARCHAR(100)`, `DECIMAL(10,2)`, `TIMESTAMP`), and an untyped `NULL` as null. `BIGINT`
comes back as a number when it fits and a string when it doesn't; `DECIMAL` as a
string, so no digit is lost; `BOOLEAN` as true or false; `BINARY` as base64.
`TIMESTAMP` and `DATE` come back as the text the server sent
(`2026-01-02 03:04:05.123456`), never shifted into a time zone, and `ARRAY`, `MAP` and
`STRUCT` as the server's JSON-like text (`[1,2]`, `{"k":1}`), not parsed. In `table
describe`, `indexes` is always empty, because neither engine has indexes; the primary
and foreign keys are the informational ones the table declares (`DISABLE NOVALIDATE`),
which neither engine enforces, so `onUpdate` and `onDelete` are null. Neither reports
`NOT NULL` or `DEFAULT` through the protocol, so `nullable` is true and `default` null
for every column outside the primary key. Impala reports no keys for an Iceberg table.
Hive renames a second result column with the same name (`id`, `id_1`); Impala keeps both
names. `table preview` reads with a `LIMIT` that covers the page, in the engine's own
order: a table with no `ORDER BY` can come back in a different order next time, so use
`db query` with `ORDER BY` to page through a large one.

## Hive and Impala: reads

**Hive and Impala** have no read-only mode, and toil can't enforce one on them: reads
there are read-only only because the account is. That is why their connections require
a read-only account (see "Hive and Impala connections"). Unlike SQL Server, where toil
still rolls back every read, there is nothing to roll back: a statement that writes has
written when it returns. Within that:

- A write the account is refused (`INSERT`, `UPDATE`, `DELETE`, DDL; Hive's SQL
  standard authorization, Ranger and Impala each word the refusal their own way) comes
  back as `WRITE_DISABLED`, and nothing was changed.
- The pre-flight lint refuses the obvious write on `db query` before anything is sent
  (the `read-only-write` rule, which also knows Hive's `LOAD`, `MSCK`, `EXPORT`,
  `IMPORT`, `ANALYZE`, `KILL`, `ABORT` and multi-insert `FROM ... INSERT`, and Impala's
  `UPSERT`, `LOAD`, `COMPUTE STATS`, `INVALIDATE METADATA` and `REFRESH`). It isn't a guard: toil doesn't parse SQL to decide whether it writes.
- A read the server reports as having changed rows comes back as `DATABASE`, saying the
  change has been made: Hive 4.0 and later report the rows a statement changed when it
  finishes (Hive 3.1 doesn't, so there it goes unreported), and Impala when it's closed.
  With a read-only account this can't happen.

`db query` runs exactly one statement; SQL holding several is refused with
`INVALID_INPUT` before anything is sent. A trailing semicolon and comments are fine.

## Hive and Impala: writes

On Hive and Impala, `db execute` runs **one statement per call**. Neither engine has a
transaction to hold several together, so a script that failed halfway would leave its
first half applied; SQL holding more than one statement is refused with
`INVALID_INPUT` before any of it runs. Send each statement in its own call, in order.
Hive can `UPDATE`, `DELETE` and `MERGE` only transactional (ACID) tables, and Impala
only Iceberg and Kudu tables; elsewhere the server refuses them with `DATABASE`.
`changes` is the row count the server reports: Hive's for the statement (from 4.0;
Hive 3.1 reports none, so it's 0 there), Impala's from closing it. For an Iceberg `UPDATE`, which Impala counts as rows deleted and written
again, it's the rows updated.

## Hive and Impala: time limits and cancelling

Hive and Impala are sent CancelOperation for the running statement on a time limit or
a cancel, which stops it on the server (Hive kills its job), and the session is closed.
The cancel goes out on a second connection as well as the call's own, because the
server answers one request per connection at a time and the call's own may be waiting
on a fetch. `db query` fetches rows a batch at a time and closes the statement once the
page is full, so the server stops producing more.
