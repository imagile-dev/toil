import { connectionEnvName } from '../config.js';
import type { Warning } from '../envelope.js';
import type { DbCall, DbConnection } from './provider.js';

/**
 * The warning a database call carries when it connects without TLS. A
 * connection that works is left working; the risk was accepted on the
 * reader's behalf, so it is minuted every time.
 *
 * It is raised before connecting, whatever the server then asks for: an
 * impostor picks the login it wants, and by then the password is gone.
 */

/**
 * What it takes to recover the credential from an unencrypted sign-in:
 * - `watching`: the driver sends it readable (SQL Server's login scrambles it with a fixed byte, SASL PLAIN, HTTP Basic).
 * - `tampering`: an impostor of the server can get it, by asking for clear text (PostgreSQL) or offering its own key (MySQL). Oracle's belongs here too.
 * - `neither`: it never crosses the network (Windows authentication), or there is none (`nosasl`).
 */
export type CredentialRisk = 'watching' | 'tampering' | 'neither';

const LOOPBACK = /^(localhost|127(\.\d{1,3}){3}|::1|\[::1\])$/i;

/** Whether the server is this machine: a loopback address, or the socket folder PostgreSQL's driver takes as a host. */
function isLocal(conn: DbConnection, host: string): boolean {
  return LOOPBACK.test(host) || (conn.engine === 'postgres' && host.startsWith('/'));
}

/** The host and port the call goes to, and whether that leg is encrypted. Teradata's is a URL; the rest have `ssl`. */
function route(conn: DbConnection): { host: string; where: string; encrypted: boolean } {
  if (conn.engine === 'teradata') {
    const url = new URL(conn.baseUrl!);
    return { host: url.hostname, where: url.host, encrypted: url.protocol === 'https:' };
  }
  return { host: conn.host!, where: conn.port ? `${conn.host}:${conn.port}` : conn.host!, encrypted: conn.ssl === true };
}

/** How each engine's server is set up for TLS, from its vendor's own documentation, which the link goes to. */
const SERVER: Record<string, { step: string; docs: string }> = {
  postgres: {
    step: 'turn on "ssl" in postgresql.conf, with a certificate that names the host in ssl_cert_file and its key in ssl_key_file',
    docs: 'https://www.postgresql.org/docs/current/ssl-tcp.html',
  },
  mysql: {
    step: "give it a certificate that names the host (ssl_cert and ssl_key under [mysqld]); one the server generated for itself can't be verified",
    docs: 'https://dev.mysql.com/doc/refman/8.4/en/using-encrypted-connections.html, or for MariaDB https://mariadb.com/docs/server/security/encryption/data-in-transit-encryption/securing-connections-for-client-and-server',
  },
  sqlserver: {
    step: 'install a certificate that names the host and select it for the instance in SQL Server Configuration Manager (on Linux, set network.tlscert and network.tlskey with mssql-conf), then restart it; one the server generated for itself cannot be verified',
    docs: 'https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/configure-sql-server-encryption',
  },
  oracle: {
    step: 'add a TCPS endpoint to the listener, with a certificate that names the host in its wallet',
    docs: 'https://docs.oracle.com/en/database/oracle/oracle-database/26/dbseg/configuring-transport-layer-security-encryption.html',
  },
  hive: {
    step: 'set hive.server2.use.SSL to true in hive-site.xml, with a keystore whose certificate names the host in hive.server2.keystore.path and hive.server2.keystore.password',
    docs: 'https://hive.apache.org/docs/latest/admin/setting-up-hiveserver2/',
  },
  impala: {
    step: 'start impalad with --ssl_server_certificate and --ssl_private_key, using a certificate that names the host',
    docs: 'https://impala.apache.org/docs/build/html/topics/impala_ssl.html',
  },
  teradata: {
    step: 'set the Query Service up for HTTPS ("HTTPS Connections" in its guide)',
    docs: 'https://docs.teradata.com/r/Teradata-Query-Service-Installation-Configuration-and-Upgrade-Guide-for-Customers/February-2022',
  },
};

/** The two steps that turn TLS on: the server's, then toil's. */
function howTo(conn: DbConnection): string {
  const server = SERVER[conn.engine]!;
  const env = (key: string) => connectionEnvName(conn.name, key);
  const oracle = conn.engine === 'oracle';
  const toil =
    conn.engine === 'teradata'
      ? `change "baseUrl" to its https:// address on connection ${conn.name} in toil's config file, or in ${env('baseUrl')}`
      : `set "ssl": true on connection ${conn.name} in toil's config file, or ${env('ssl')}=true${oracle ? ', and "port" to the TCPS port' : ''}. ` +
        (oracle ? "If a private CA signed the certificate, add that CA to the operating system's certificate store" : 'If a private CA signed the certificate, set "tlsCaFile" to its PEM file');
  return `To turn on TLS: (1) if the server has no certificate toil can verify yet, ${server.step}: ${server.docs} (2) In toil, ${toil}.`;
}

/** The warning, or undefined when the connection is encrypted or its server is this machine, with no network to cross. */
export function insecureWarning(conn: DbConnection, risk: CredentialRisk): Warning | undefined {
  const { host, where, encrypted } = route(conn);
  if (encrypted || isLocal(conn, host)) return undefined;
  const secret = `this account's ${conn.token !== undefined ? 'token' : 'password'}`;
  const watching = risk === 'watching' ? `recover ${secret} and read every query and result` : 'read every query and result';
  const tampering = risk === 'tampering' ? `change them and recover ${secret}` : 'change them';
  return {
    code: 'DB_CONNECTION_INSECURE',
    message:
      `INSECURE: connection ${conn.name} reaches ${where} without TLS. Anyone able to watch the network in between can ${watching}, and anyone able to tamper with it can ${tampering}. ` +
      `Until TLS is on, use it only on a network you trust. ${howTo(conn)}`,
  };
}

/** Called by every networked provider as it opens a session. */
export function warnIfInsecure(conn: DbConnection, call: DbCall, risk: CredentialRisk): void {
  const warning = insecureWarning(conn, risk);
  if (warning) call.warn(warning);
}
