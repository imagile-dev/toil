---
description: The engines and versions tested, TLS, private and cloud certificates
---

# Databases: engines, versions and TLS

## Versions and verification

One set of commands for every database engine. Each connection says which engine it
uses, and the commands work the same way on all of them.

| Engine | `engine` value | Status |
|--------|----------------|--------|
| SQLite | `sqlite` | `live`: automated tests run against the real engine (Node's built-in `node:sqlite`) |
| PostgreSQL | `postgres` | `live`: automated tests run against PostgreSQL 17 (the official `postgres:17` image) |
| MySQL / MariaDB | `mysql` | `live`: automated tests run against MySQL 8.4 and MariaDB 11.8 (the official `mysql:8.4` and `mariadb:11.8` images) |
| SQL Server | `sqlserver` | `live`: automated tests run against SQL Server 2022 (the official `mcr.microsoft.com/mssql/server:2022-CU27-ubuntu-22.04` image) |
| Oracle | `oracle` | `live`: automated tests run against Oracle Database 23ai Free (the `gvenzl/oracle-free:23.26.3-slim-faststart` image) |
| Teradata | `teradata` | `unit`: tested against a stubbed Teradata Query Service only. It has never been run against a live Query Service or database |
| Apache Hive | `hive` | `live`: automated tests run against Hive 4.2 (the official `apache/hive:4.2.1` image), with a read-only account under SQL standard authorization |
| Apache Impala | `impala` | `live`: the same tests were run against Impala 4.5 (the official `apache/impala:4.5.3` quickstart images) on a developer's machine; CI doesn't run them |

**Supported versions:** The oldest SQLite version toil supports hasn't been established. toil
uses the SQLite built into Node, so the version is whichever your Node ships.
PostgreSQL is tested against 17; the catalog columns toil reads need 11 or later.
MySQL is tested against 8.4 and MariaDB against 11.8; the oldest versions toil
supports haven't been established.
SQL Server is tested against 2022; the catalog views and `OFFSET ... FETCH` toil uses
need 2012 or later. Azure SQL Database speaks the same protocol but hasn't been tested.
Oracle is tested against 23ai; Thin mode and the dictionary columns toil reads need
12.1 or later. No release older than 23ai has been run.
Teradata goes through version 1.0 of the Teradata Query Service's REST API; no Query
Service release or database version has been run yet.
Hive is tested against 4.2 and Impala against 4.5; both need HiveServer2 protocol V6
(Hive 0.13) or later, and the oldest releases toil supports haven't been established.
Hive 3.1, the release most clusters run, was also run (the official `apache/hive:3.1.3`
image) on a developer's machine: everything works, except that Hive 3.1 reports no row
count for a write, so `db execute`'s `changes` is 0 there, and a read that wrote goes
unreported. Impala reports keys only from 4.0.

## Connections without TLS

toil connects without TLS when that is how the connection is set up, and says so: every
call that connects to a server on another machine carries a `DB_CONNECTION_INSECURE`
warning in `meta.warnings`, failed calls included. **Tell the user when you see it**, and pass
on its two steps for turning TLS on. There is no warning when the server is this machine
(`localhost`, `127.x.x.x`, `::1`, or a PostgreSQL socket folder, a `host`
starting with `/`), or for SQLite, which is a file.

Without TLS, anyone able to watch the network can read every query and result, and anyone
able to tamper with it can change them. What it takes to get the password differs:

| Engine | The password or token | Turning TLS on at the server |
|--------|-----------------------|------------------------------|
| SQL Server | Readable by anyone watching. With `"auth": "windows"` it isn't sent. | [Encrypt connections](https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/configure-sql-server-encryption), [on Linux](https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-encrypted-connections) |
| Hive, Impala | Readable by anyone watching. With `"auth": "nosasl"` there is none. | [Hive](https://hive.apache.org/docs/latest/admin/setting-up-hiveserver2/), [Impala](https://impala.apache.org/docs/build/html/topics/impala_ssl.html) |
| Teradata, over `http://` | Readable by anyone watching. | [Query Service guide](https://docs.teradata.com/r/Teradata-Query-Service-Installation-Configuration-and-Upgrade-Guide-for-Customers/February-2022), **HTTPS Connections** |
| PostgreSQL | Recoverable by tampering: an impostor can ask for it in clear text. Readable by anyone watching if the server itself uses `password` authentication. | [Secure connections with SSL](https://www.postgresql.org/docs/current/ssl-tcp.html) |
| MySQL, MariaDB | Recoverable by tampering: MySQL 8's default login (`caching_sha2_password`) encrypts it with a key the server hands over, and without TLS toil can't tell the server's key from an impostor's. An impostor can ask for that login at a MariaDB address too. | [MySQL](https://dev.mysql.com/doc/refman/8.4/en/using-encrypted-connections.html), [MariaDB](https://mariadb.com/docs/server/security/encryption/data-in-transit-encryption/securing-connections-for-client-and-server) |
| Oracle | Recoverable by tampering. | [Transport Layer Security](https://docs.oracle.com/en/database/oracle/oracle-database/26/dbseg/configuring-transport-layer-security-encryption.html) |

Someone watching can also record a sign-in and try guesses against it offline, on any engine
that doesn't send the password readable, so a weak password is at risk there too.

Then, in toil, set `"ssl": true` on the connection, or `TOIL_CONN_<NAME>_SSL=true` (Oracle
also needs `port` set to its TCPS port; Teradata takes an `https://` `baseUrl` instead). toil
always verifies the certificate, so it must name the host. A certificate MySQL, MariaDB
or SQL Server generated for itself can't be verified. For one signed by a private CA, see the next section.

## Cloud and private CAs

A TLS connection (`"ssl": true`) trusts Node's bundled CAs, `NODE_EXTRA_CA_CERTS` and the OS
certificate store. A managed database's certificate is usually signed by its cloud's own CA,
which is in none of them, so the connection fails with a `NETWORK` error about an untrusted
certificate. Add the CA by any one of three routes; none of them turns verification off.

1. **For one connection: `tlsCaFile`.** Download Amazon's global bundle
   (`https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem`) and point the connection
   at it with an absolute path. toil adds its certificates to what that connection trusts, for that
   connection only, and says so under `--debug`
   (`TLS, trusting 108 certificate(s) from /etc/ssl/rds/global-bundle.pem`). It works for
   PostgreSQL, MySQL and MariaDB, SQL Server, Hive and Impala; Oracle, Teradata and SQLite refuse it.
   The path must be absolute (on Windows, with a drive letter; no `~`, no network or device path, nothing
   under `~/.toil`), the file at most 1 MB, and PEM.

   ```bash
   export TOIL_DB_SSL=true
   export TOIL_DB_TLS_CA_FILE=/etc/ssl/rds/global-bundle.pem
   ```

   ```powershell
   $env:TOIL_DB_SSL = "true"
   $env:TOIL_DB_TLS_CA_FILE = "C:\certs\global-bundle.pem"
   ```

   In the config file's JSON, write the Windows path with forward slashes: `"tlsCaFile": "C:/certs/global-bundle.pem"`.

2. **For every toil and Node program you run: `NODE_EXTRA_CA_CERTS`.** Set it to the path of the PEM
   file before starting toil (or the agent that starts `toil mcp`). Node reads it only at startup,
   so a change needs a new process, and an MCP client must be restarted to pick it up.
   - **Windows (PowerShell):** `$env:NODE_EXTRA_CA_CERTS = "C:\certs\global-bundle.pem"` for this
     session, or `[Environment]::SetEnvironmentVariable("NODE_EXTRA_CA_CERTS", "C:\certs\global-bundle.pem", "User")`
     to keep it, then open a new terminal.
   - **macOS and Linux:** `export NODE_EXTRA_CA_CERTS=/etc/ssl/rds/global-bundle.pem`, and put the
     line in your shell profile (`~/.zshrc`, `~/.bashrc`) to keep it.

3. **Machine-wide: the OS certificate store.** Install the CA there (an administrator's job on a
   managed machine) and every program that reads the store, toil included, trusts it.

### Reaching a server by another name: `tlsServerName`

Sometimes the name you can reach the server by isn't the name on its certificate: a VPN's DNS
alias, an SSH or SSM tunnel on `127.0.0.1`, a proxy in front of a managed endpoint whose
certificate names the canonical host. Set `host` to the address that works and `tlsServerName` to
the name the certificate carries:

```json
"app-pg": { "area": "db", "engine": "postgres", "host": "pg-alias.imagile.dev", "tlsServerName": "app.cluster-abc12345.us-east-1.rds.amazonaws.com", "database": "app", "user": "reader", "ssl": true }
```

toil opens the socket to `host` and `port`, sends `tlsServerName` as the TLS server name, and verifies the
certificate's chain and that it names `tlsServerName`. Nothing is relaxed: a certificate that
doesn't name it is refused exactly as one that doesn't name `host` would be, and there is no
setting that skips the name check. It needs `"ssl": true`, and takes a DNS name, never an IP
address, wildcard, scheme or port. PostgreSQL, MySQL and MariaDB, SQL Server, Hive and Impala support it. Oracle,
Teradata and SQLite refuse it. `--debug` shows `TLS, verifying <name>`.

**Azure SQL:** with `tlsServerName`, use the **Proxy** connection policy. Under the default Redirect
policy the gateway sends the client to a worker node on another address, and tedious verifies that
node's certificate against `tlsServerName` too, so the redirect is refused (it fails closed, with a
certificate error) rather than trusted. That redirect is also the one case where SQL Server's socket
goes to an address other than `host`.
