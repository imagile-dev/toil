import { describe, expect, it } from 'vitest';
import { listSchemas } from '../../src/areas/db/index.js';
import type { Settings } from '../../src/core/config.js';
import { insecureWarning } from '../../src/core/db/insecure.js';
import { providers } from '../../src/core/db/engines.js';
import type { DbConnection } from '../../src/core/db/provider.js';
import { credentialRisk } from '../../src/core/db/sqlserver/index.js';
import { execute } from '../../src/core/run.js';
import { testContext } from '../harness/context.js';

/**
 * The DB_CONNECTION_INSECURE warning, on every engine that crosses a network.
 * 0.0.0.0 is this machine to a socket and not a loopback name to the check,
 * so a call can fail to connect without anything leaving it. Port 1 is where
 * connections go to be declined.
 */

const base = { name: 'db', area: 'db', engine: 'mysql', host: 'db.imagile.dev', port: 3306, database: 'app', user: 'reader', password: 'from-toil' } as unknown as DbConnection;
const make = (over: Record<string, unknown>) => ({ ...base, ...over }) as DbConnection;

const socket = { host: '0.0.0.0', port: 1, database: 'app', user: 'reader', password: 'from-toil' };
const WATCHING = /watch the network in between can recover this account's password and read every query and result, and anyone able to tamper with it can change them\./;
const TAMPERING = /watch the network in between can read every query and result, and anyone able to tamper with it can change them and recover this account's password\./;
const NEITHER = /watch the network in between can read every query and result, and anyone able to tamper with it can change them\./;

const engines: Record<string, { plain: Settings; secure: Settings; says: RegExp }> = {
  postgres: { plain: socket, secure: { ...socket, ssl: true }, says: TAMPERING },
  mysql: { plain: socket, secure: { ...socket, ssl: true }, says: TAMPERING },
  sqlserver: { plain: socket, secure: { ...socket, ssl: true }, says: WATCHING },
  oracle: { plain: socket, secure: { ...socket, ssl: true }, says: TAMPERING },
  hive: { plain: socket, secure: { ...socket, ssl: true }, says: WATCHING },
  impala: { plain: { host: '0.0.0.0', port: 1, auth: 'nosasl' }, secure: { host: '0.0.0.0', port: 1, auth: 'nosasl', ssl: true }, says: NEITHER },
  teradata: {
    plain: { baseUrl: 'http://teradata.imagile.dev:1080', system: 'prod', user: 'reader', password: 'from-toil' },
    secure: { baseUrl: 'https://teradata.imagile.dev:1443', system: 'prod', user: 'reader', password: 'from-toil' },
    says: WATCHING,
  },
};

describe('a database connection without TLS', () => {
  it('is covered here for every engine but SQLite, which is a file', () => {
    expect(Object.keys(engines).sort()).toEqual(providers.map((p) => p.engine).filter((e) => e !== 'sqlite').sort());
  });

  for (const [engine, { plain, secure, says }] of Object.entries(engines)) {
    it(`${engine}: warns once in meta.warnings, on a failed call too, and not at all over TLS`, async () => {
      const warnings = async (settings: Settings) => {
        // No route answers, so Teradata's request fails before it leaves the test.
        const { context } = testContext({ config: { db: { engine, ...settings } } });
        const envelope = await execute(listSchemas, {}, context);
        expect(envelope.ok).toBe(false);
        expect(envelope.error?.code).not.toBe('CONFIG_INVALID');
        return (envelope.meta.warnings ?? []).filter((w) => w.code === 'DB_CONNECTION_INSECURE');
      };
      const found = await warnings(plain);
      expect(found).toHaveLength(1);
      expect(found[0]!.message).toMatch(/^INSECURE: connection db reaches /);
      expect(found[0]!.message).toMatch(says);
      expect(found[0]!.message).not.toContain('from-toil');
      expect(await warnings(secure)).toEqual([]);
    });
  }

  it('names where it goes', () => {
    expect(insecureWarning(base, 'tampering')!.message).toContain('reaches db.imagile.dev:3306 without TLS');
    expect(insecureWarning(make({ port: undefined }), 'tampering')!.message).toContain('reaches db.imagile.dev without TLS');
  });

  // The server's own setting and its vendor's page, for every engine: a new engine without them fails here.
  const server: Record<string, [setting: string, docs: string]> = {
    postgres: ['ssl_cert_file', 'https://www.postgresql.org/'],
    mysql: ['ssl_cert', 'https://dev.mysql.com/'],
    sqlserver: ['SQL Server Configuration Manager', 'https://learn.microsoft.com/'],
    oracle: ['TCPS endpoint', 'https://docs.oracle.com/'],
    hive: ['hive.server2.use.SSL', 'https://hive.apache.org/'],
    impala: ['--ssl_server_certificate', 'https://impala.apache.org/'],
    teradata: ['HTTPS', 'https://docs.teradata.com/'],
  };

  it.each(Object.keys(engines))('%s: says how to turn TLS on, on the server and in toil', (engine) => {
    const message = insecureWarning(make({ engine, name: 'corp-db', ...(engine === 'teradata' ? { host: undefined, baseUrl: 'http://teradata.imagile.dev:1080/api/query', token: 'made-up' } : {}) }), 'watching')!.message;
    for (const part of server[engine]!) expect(message).toContain(part);
    if (engine === 'teradata') {
      expect(message).toContain('change "baseUrl" to its https:// address on connection corp-db');
      expect(message).toContain('TOIL_CONN_CORP_DB_BASE_URL');
      expect(message).toContain("recover this account's token");
      expect(message).not.toContain('made-up');
    } else {
      expect(message).toContain('set "ssl": true on connection corp-db');
      expect(message).toContain('TOIL_CONN_CORP_DB_SSL=true');
    }
    // Oracle and Teradata refuse tlsCaFile, so neither may be told to set it.
    expect(message.includes('tlsCaFile')).toBe(providers.find((p) => p.engine === engine)!.tlsSettings?.includes('tlsCaFile') ?? false);
  });

  // Windows authentication can't be configured off Windows, so its risk is asked directly.
  it('says SQL Server exposes a login to anyone watching, and no password with Windows authentication', () => {
    expect(credentialRisk({ auth: 'windows' })).toBe('neither');
    for (const auth of ['sql', undefined] as const) expect(credentialRisk({ auth })).toBe('watching');
  });

  it("isn't silenced or misdirected by a baseUrl, which only Teradata uses", () => {
    for (const baseUrl of ['https://teradata.imagile.dev', 'http://localhost:1080']) {
      const message = insecureWarning(make({ baseUrl }), 'tampering')!.message;
      expect(message).toContain('reaches db.imagile.dev:3306');
      expect(message).toContain('"ssl": true');
    }
  });

  it("reads a PostgreSQL host starting with / as a socket on this machine", () => {
    expect(insecureWarning(make({ engine: 'postgres', host: '/var/run/postgresql' }), 'tampering')).toBeUndefined();
  });

  it('treats ssl false as off, and a server on this machine as no network to cross', () => {
    expect(insecureWarning(make({ ssl: false }), 'watching')).toBeDefined();
    for (const host of ['localhost', '127.0.0.1', '127.1.2.3', '::1', '[::1]']) expect(insecureWarning(make({ host }), 'watching'), host).toBeUndefined();
    expect(insecureWarning(make({ engine: 'teradata', host: undefined, baseUrl: 'http://[::1]:1080' }), 'watching')).toBeUndefined();
    for (const host of ['localhost.imagile.dev', '127.0.0.1.imagile.dev', '10.0.0.1']) expect(insecureWarning(make({ host }), 'watching'), host).toBeDefined();
  });
});
