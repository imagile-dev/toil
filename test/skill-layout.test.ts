import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GENERATED_FROM, SHORT_PAGE_BYTES, detailPages, frontmatterOf, listedPages, withGenerated } from '../scripts/skill-layout.mjs';
import { areas } from '../src/registry.js';
import { runCli } from './harness/cli.js';
import { testContext } from './harness/context.js';
import { loadFixtures, setUp, tearDown } from './harness/fixtures.js';
import { areaFiles, detailFiles, readSkill } from './harness/skill-docs.js';

/**
 * The layout every integration's documentation follows, new ones included
 * (scripts/skill-layout.mjs): a short page an agent can answer the common
 * question from, and the detail beside it, a page per kind of work.
 *
 * Every example on a short page is run here against the area's fixture, since
 * an agent copies it before it reads anything else: a `--select` that quietly
 * returns null costs more than no example at all. The sample form has been
 * filled in and submitted, to check that the office accepts it.
 */
const fixtures = await loadFixtures();
beforeAll(() => setUp(fixtures));
afterAll(() => tearDown(fixtures));

/** Null, or a list or object with nothing but nulls in it: a path that matched nothing. */
const blank = (v: unknown): boolean => v === null || v === undefined || (Array.isArray(v) ? v.every(blank) : typeof v === 'object' && Object.values(v).every(blank));

/** The arguments of a `toil …` line as a shell would pass them: quotes group words and don't reach the program. */
const argsOf = (line: string): string[] => [...line.matchAll(/(?:'[^']*'|"[^"]*"|[^\s'"])+/g)].map((m) => m[0].replace(/'([^']*)'|"([^"]*)"/g, (_, single?: string, double?: string) => single ?? double ?? '')).slice(1);

/** Where the call acts, which a person's git remote, toil project or connection says and the pages therefore leave out. */
const PLACE: Record<string, Record<string, string>> = {
  ado: { collection: 'DefaultCollection', project: 'Imagile', repo: 'imagile-api' },
  bitbucket: { project: 'PROJ', repo: 'imagile-api' },
  github: { owner: 'imagile', repo: 'toil-probe' },
};

describe.each(areas.map((a) => a.name))('%s', (area) => {
  const short = readSkill(`${area}.md`);
  const commandList = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'site', 'src', 'data', 'commands', `${area}.json`), 'utf8')) as Array<{ name: string; writes: boolean }>;

  it(`has a short page under ${SHORT_PAGE_BYTES} bytes, with a working example first and the detail beside it`, () => {
    expect(Buffer.byteLength(short, 'utf8'), 'move the detail to a page beside it').toBeLessThanOrEqual(SHORT_PAGE_BYTES);
    const body = short.replace(/^---\n[\s\S]*?\n---\n/, '');
    expect(body, 'a heading, one plain paragraph, then the examples').toMatch(/^\n# .+ \(`[a-z]+`\)\n\n[A-Z][^\n]+\.\n\n```bash\ntoil /);
    expect(detailFiles(area).length, `add skills/toil/${area}/reference.md`).toBeGreaterThan(0);
  });

  it('lists its commands and its detail pages as they are', () => {
    expect(short, `run: node scripts/skill-layout.mjs ${area}`).toBe(withGenerated(area, short, commandList, detailPages(area)));
    expect(listedPages(area, short).map((p) => `${area}/${p}.md`).sort()).toEqual(detailFiles(area));
    expect(short.indexOf(GENERATED_FROM)).toBeGreaterThan(0);
  });

  it('each detail page says what it is for, and no two pages of the area share a heading', () => {
    for (const file of detailFiles(area)) {
      const meta = frontmatterOf(readSkill(file));
      expect(Object.keys(meta), file).toEqual(['description']);
      expect(meta.description!.length, `${file}: one line for the table`).toBeLessThanOrEqual(120);
    }
    // The website shows them as one page, where a heading is also an address.
    const headings = areaFiles(area).flatMap((f) => [...readSkill(f).replace(/^```[\s\S]*?^```/gm, '').matchAll(/^## (.+)$/gm)].map((m) => m[1]!));
    expect(headings.filter((h, i) => headings.indexOf(h) !== i)).toEqual([]);
  });

  const examples = (/```bash\n([\s\S]*?)```/.exec(short)?.[1] ?? '').split('\n').filter((l) => l.startsWith('toil ')).map(argsOf);

  it('shows how to read only what is needed', () => {
    expect(examples.some((args) => args.includes('--select'))).toBe(true);
  });

  it.each(examples.map((args) => [`toil ${args.join(' ')}`, args] as const))('%s', async (_line, args) => {
    const fixture = fixtures.find((f) => f.area === area)!;
    const { context } = testContext({
      config: { ...fixture.config, [area]: { ...fixture.config[area], ...PLACE[area] } },
      // What a filter does is the parity suite's business; here a route answers for its path whatever the query says.
      routes: [...fixture.routes, ...fixture.routes.map(({ query: _query, ...route }) => route)],
      files: { 'notes.html': '<p>Shipped.</p>', ...fixture.files },
      ...(fixture.repo ? { repo: fixture.repo } : {}),
      ...(fixture.git ? { git: fixture.git } : {}),
      ...(fixture.home ? { home: fixture.home } : {}),
    });
    const { envelope: printed, files, stdout, stderr } = await runCli([...args], { commands: fixture.commands, context });
    // With --output-file the envelope is in the file, not on stdout.
    const envelope = printed ?? (JSON.parse(Object.values(files)[0] ?? 'null') as typeof printed);
    expect(envelope?.ok, stdout + stderr).toBe(true);
    if (args.includes('--select')) expect(blank(envelope!.data), `--select found nothing: ${JSON.stringify(envelope!.data)}`).toBe(false);
  });
});
