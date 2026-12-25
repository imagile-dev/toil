---
description: SQL Server connections, value types, how reads are kept read-only, writes
---

# SQL Server

## SQL Server connections

toil speaks TDS, SQL Server's wire protocol, in plain JavaScript (the `tedious`
driver, bundled into toil): no ODBC driver, no `sqlcmd`, nothing to install. It signs
in with a SQL Server login (user name and password), which needs the server to allow
SQL Server authentication (mixed mode), or, on Windows only, with Windows
authentication (`"auth": "windows"`, below).

| Key | Required | Meaning |
|-----|----------|---------|
| `engine` | yes | `sqlserver` |
| `host` | yes | Server host name or address |
| `port` | no | TCP port. Default `1433`. A named instance needs its own port here: toil doesn't ask the SQL Browser service. |
| `database` | yes | The database to connect to |
| `user` | for a SQL login | The SQL Server login; with `"auth": "windows"`, another domain account to sign in as |
| `password` | no | The login's password. A secret: an env var or the OS credential store, never the config file. |
| `ssl` | no | `true` encrypts the connection with TLS and verifies the server's certificate against the OS certificate store. Off by default, which sends the login and every result unencrypted, so turn it on unless the network is trusted: see [Connections without TLS](setup.md#connections-without-tls). There is no setting to trust any certificate: add the server's certificate, or your organization's CA, to the OS store instead. |
| `tlsServerName` | no | With `ssl` (env: `TOIL_DB_TLS_SERVER_NAME`): the host name the server's certificate is verified against (and sent as SNI) instead of `host`, for a server reached through an alias, a VPN name or a tunnel whose name isn't on its certificate. The connection still goes to `host` (Azure SQL's Redirect policy is the exception: use Proxy), and chain and name verification stay fully on. A DNS name only; see [Cloud and private CAs](setup.md#cloud-and-private-cas). |
| `tlsCaFile` | no | With `ssl` (env: `TOIL_DB_TLS_CA_FILE`): an absolute path to a PEM file of CA certificates (Amazon's RDS `global-bundle.pem`, say) trusted for this connection, in addition to the CAs above. Verification stays fully on. |
| `auth` | no | `sql` (a SQL Server login, the default) or `windows` (Windows authentication, Windows only) |
| `domain` | no | With `"auth": "windows"` and `user`: the account's domain |
| `writes` | no | `true` or `1` lets `db execute` change data on this connection. toil asks a person who creates the connection (`toil connections add` at a terminal, or Toil UI), and yes is the default; off otherwise; `toil connections writes <name> off` makes it read-only. |

**Environment variables**, for the default `db` connection:

```bash
export TOIL_DB_ENGINE=sqlserver
export TOIL_DB_HOST=sql.imagile.dev
export TOIL_DB_PORT=1433
export TOIL_DB_DATABASE=app
export TOIL_DB_USER=toil_reader
export TOIL_DB_PASSWORD=<the login's password>
export TOIL_DB_SSL=true
```

Or keep the connection in config and the password in the OS credential store:

```json
{
  "version": 2,
  "connections": {
    "app-sql": { "area": "db", "engine": "sqlserver", "host": "sql.imagile.dev", "database": "app", "user": "toil_reader", "ssl": true }
  },
  "defaults": { "db": { "connection": "app-sql" } }
}
```

```bash
toil connections login app-sql   # prompts for the password and stores it
```

A named connection's password can also come from `TOIL_CONN_APP_SQL_PASSWORD`.

### Windows authentication (Windows only)

`"auth": "windows"` signs in as the Windows user running toil, with no password
stored anywhere: Windows proves who you are with the Kerberos ticket (or NTLM) it
already holds from your logon.

```json
{
  "version": 2,
  "connections": {
    "app-sql": { "area": "db", "engine": "sqlserver", "host": "sql.imagile.dev", "database": "app", "auth": "windows", "ssl": true }
  }
}
```

From the environment, for the default `db` connection, as the current Windows user:

```bash
export TOIL_DB_ENGINE=sqlserver
export TOIL_DB_HOST=sql.imagile.dev
export TOIL_DB_DATABASE=app
export TOIL_DB_AUTH=windows
```

To sign in as a different domain account, add `domain` and `user` (`TOIL_DB_DOMAIN`,
`TOIL_DB_USER`), and store that account's password with `toil connections login
app-sql` (Windows Credential Manager), or set `TOIL_CONN_APP_SQL_PASSWORD`.

| Platform | `"auth": "windows"` |
|----------|---------------------|
| Windows | Supported |
| macOS, Linux | Refused before connecting (`CONFIG_INVALID`); use a SQL Server login |

How it works: Node has no way to ask Windows for a sign-in token, so for each
connection toil runs one Windows PowerShell (`powershell.exe` from the Windows
folder, `-NoProfile -NonInteractive`), which asks Windows' SSPI `Negotiate` package
for tokens for the server's SPN, `MSSQLSvc/<host>:<port>`. The script and every token
pass over the process's stdin and stdout, never its command line. Use the server's
fully qualified name in `host`, the name its SPN is registered under; with any other
name Kerberos can't find the SPN, and Windows falls back to NTLM if the server and
domain allow it.

Windows PowerShell must run in Full Language mode. Where an AppLocker or WDAC
policy puts it in Constrained Language mode, `Add-Type` is blocked, and toil says so
with `AUTH` naming the mode instead of failing the login vaguely. Windows PowerShell
5.1's `Add-Type` also compiles a small helper with `csc.exe` into `TEMP`, so `TEMP`
must be writable.

Windows authentication is `untested` against a real server: its tests run the
helper against Windows' own SSPI, and a full multi-step handshake completes, but
no run against SQL Server on a domain has happened yet, nor one under a
Constrained Language Mode policy.

**Connect with a read-only login.** SQL Server has no read-only transaction, so toil
can't ask the server to refuse writes the way it does for PostgreSQL. It rolls back
every read instead (see **SQL Server: reads**), and the login is what
makes the server itself refuse a write. A login whose database user is only in
`db_datareader` is enough:

```sql
CREATE LOGIN toil_reader WITH PASSWORD = '<a strong password>';
USE app;
CREATE USER toil_reader FOR LOGIN toil_reader;
ALTER ROLE db_datareader ADD MEMBER toil_reader;
```

Use a second connection, with a login that may write and `writes: true`, for `db
execute`.

## SQL Server: values and types

SQL Server names every result column's type as you'd write it in DDL (`int`,
`varchar(100)`, `nvarchar(max)`, `decimal(10,2)`, `datetime2(7)`). `bigint` comes back
as a number when it fits and a string when it doesn't; `bit` as true or false;
`uniqueidentifier` as a string; binary as base64. `date`, `time`, `datetime`,
`datetime2` and `smalldatetime` come back as the text of the value the server holds,
never shifted into a time zone (`2026-01-02 03:04:05.123`), to the millisecond: digits
past that are dropped. `datetimeoffset` comes back as the instant in UTC
(`2026-01-02T01:04:05.000Z`), without its original offset. `decimal`, `numeric` and
`money` come back as JSON numbers, so a value with more than about 15 significant
digits loses the rest; `CAST` it to `varchar` in the query when every digit matters.
`table preview` pages in primary-key order, or in the engine's own order for a table
without one.

## SQL Server: reads

**SQL Server** has no read-only transaction. toil runs every read in a transaction,
on a connection opened for that one call, and always rolls it back, so nothing a read
does is kept. The server reports the type of every statement it runs, and a read whose
statement the server reports as changing data or schema (`INSERT`, `UPDATE`,
`DELETE`, `MERGE`, `SELECT INTO`, `CREATE`, `ALTER`, `DROP`, `TRUNCATE`, `UPDATE
STATISTICS`, including inside `EXEC`) comes back as `WRITE_DISABLED`. With a
read-only login the server refuses the write itself, which comes back as
`WRITE_DISABLED` too. `db query` returns one result: SQL that returns a second result
is `INVALID_INPUT`. When the first result fills the page, toil stops the batch there
with a TDS attention, so anything after it in the same SQL never runs.

`COMMIT`, `ROLLBACK`, `BEGIN TRANSACTION` and `SAVE TRANSACTION` are refused on every
read with `INVALID_INPUT`, before they reach the server: a `COMMIT` would end the
transaction toil rolls back, and keep the write before it. An `OUTPUT` clause is refused
on reads too: an `INSERT`, `UPDATE`, `DELETE` or `MERGE` with `OUTPUT` sends its rows
before the server reports the change, so a full page could stop it before toil learns it
was a write. A column or alias named `output` in a plain `SELECT` is fine; in SQL that
also holds one of those words, bracket-quote it as `[output]`. A read-only login's refusal of a permission that only reads (a `sys.dm_db_*`
view needing `VIEW DATABASE STATE`, `SHOWPLAN`) comes back as `DATABASE`, naming the
permission.

Known limit: transaction control inside dynamic SQL or a procedure (an `EXEC` whose
text holds a `COMMIT`) can't be refused by name, and neither can an `OUTPUT` clause
there (`EXEC('UPDATE ... OUTPUT ...')`): its changed rows can fill a page and come back
as an ordinary result, though the change is still rolled back. A write under `SET
NOCOUNT ON` isn't reported by the server. toil notices the transaction ending and says so with
`DATABASE` ("anything it changed may have been saved"), but by then the change is
made. That is why a SQL Server connection for reads should use a read-only login:
with one, the server refuses the write whatever the SQL does.

## SQL Server: writes

The transaction statements `db execute` refuses are `BEGIN TRANSACTION`, `COMMIT`, `ROLLBACK` and `SAVE
TRANSACTION`; `BEGIN ... END` blocks, `TRY ... CATCH` and `CASE` are fine. A SQL
Server script runs as one batch, so leave out `GO`, and a statement that must start a
batch (`CREATE VIEW`, `CREATE PROCEDURE`) goes in a call of its own. `changes` counts
the rows `INSERT`, `UPDATE`, `DELETE`, `MERGE` and `SELECT INTO` reported; under `SET
NOCOUNT ON` the server reports none.

## SQL Server: time limits and cancelling

SQL Server stops the statement on the server too: on a time limit or a cancel, toil
sends a TDS attention, which ends the running batch, and the read's transaction is
rolled back when its connection closes.
