import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { commands } from '../src/registry.js';
import { runCli } from './harness/cli.js';
import { testContext } from './harness/context.js';
import { fixture } from './fixtures/jira.fixture.js';

/**
 * The write gate on the site (WriteGate.astro, #697) shows what toil prints when an agent reads, when a change is
 * stopped and when it goes through. A page that quotes an error from memory is wrong the day the error improves, so this test runs
 * the four calls through the real CLI against the Jira fixture and writes what came back to site/src/data/runs.json, cut to what a
 * reader needs. `npx vitest run -u` rewrites it. The exhibit is a certified copy; the original remains in triplicate.
 */

const READ = ['jira', 'issue', 'get', 'PROJ-123'];
const CHANGE = ['jira', 'issue', 'transition', 'PROJ-123', '--to', 'done'];

/** One real call, with the connection's `writes` as given, and every request it sent. */
async function call(argv: string[], writes: boolean) {
  const { context, http } = testContext({ config: { jira: { ...fixture.config!.jira, writes } }, routes: fixture.routes ?? [] });
  const { envelope } = await runCli(argv, { commands, context });
  if (!envelope) throw new Error(`toil ${argv.join(' ')} printed no envelope.`);
  return { command: `toil ${argv.join(' ')}`, envelope, sent: http.calls.map((c) => c.method) };
}

const failed = ({ command, envelope }: Awaited<ReturnType<typeof call>>) => ({
  command,
  envelope: { ok: envelope.ok, data: envelope.data, error: { code: envelope.error!.code, message: envelope.error!.message, fix: envelope.error!.fix } },
});

const read = await call(READ, false);
const writesOff = await call([...CHANGE, '--allow-write'], false);
const noFlag = await call(CHANGE, true);
const neither = await call(CHANGE, false);
const written = await call([...CHANGE, '--allow-write'], true);

/** The issue as a reader wants it: which one, what it is, and where it stands. */
function brief(data: unknown) {
  const [issue] = [data].flat() as Array<{ key: string; fields: { summary: string; status: { name: string } } }>;
  return { key: issue!.key, fields: { summary: issue!.fields.summary, status: { name: issue!.fields.status.name } } };
}

const runs = {
  read: { command: read.command, envelope: { ok: read.envelope.ok, data: brief(read.envelope.data) } },
  writesOff: failed(writesOff),
  noFlag: failed(noFlag),
  written: { command: written.command, envelope: { ok: written.envelope.ok, data: written.envelope.data, meta: { transition: written.envelope.meta.transition } } },
};

describe('the runs the site shows', () => {
  it('site/src/data/runs.json is what toil prints', async () => {
    await expect(`${JSON.stringify(runs, null, 2)}\n`).toMatchFileSnapshot(join(import.meta.dirname, '..', 'site', 'src', 'data', 'runs.json'));
  });

  it('a read passes with changes off, and only reads', () => {
    expect(read.envelope.ok).toBe(true);
    expect(read.sent).toEqual(['GET']);
  });

  it('a change missing either yes is refused before anything is sent', () => {
    for (const run of [writesOff, noFlag, neither]) {
      expect(run.envelope).toMatchObject({ ok: false, error: { code: 'WRITE_DISABLED' } });
      expect(run.envelope.error!.fix).toBeTruthy();
      expect(run.sent).toEqual([]);
    }
  });

  it('with both missing, toil names the connection first, so the page shows that answer', () => {
    expect(neither.envelope.error).toEqual(writesOff.envelope.error);
  });

  it('a change with both goes through', () => {
    expect(written.envelope.ok).toBe(true);
    expect(written.sent).toContain('POST');
  });

  it('holds placeholders only', () => {
    expect(JSON.stringify(runs)).not.toMatch(/token|https?:\/\//i);
  });
});
