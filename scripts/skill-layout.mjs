// The layout every integration's page in the shipped skill follows, and the
// half of it that is written by machine.
//
//   skills/toil/<area>.md          the short page: working examples, the tips
//                                  that save a second call, every command by
//                                  name, and which page has the detail
//   skills/toil/<area>/<page>.md   the detail, a page per kind of work
//
// An agent pays for every byte it opens, on every question, so the short page
// has to answer the common one by itself (SHORT_PAGE_BYTES). `toil skill
// install` puts the short pages of the connected tools straight into SKILL.md
// (src/skills/bundled.ts). A person wrote everything above GENERATED_FROM; the
// command list and the table of pages under it are made here, from the command
// lists the tests write (site/src/data/commands/) and each detail page's own
// description, and test/skill-layout.test.ts fails when they are stale.
//
// Run after adding or renaming a command or a detail page:
//   node scripts/skill-layout.mjs [area...]
//
// An index nobody has to remember to update: the records office was not consulted.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');
const skillDir = join(root, 'skills', 'toil');

/** The most a short page may weigh. Eight of them, SKILL.md's share, are about 6,000 tokens. */
export const SHORT_PAGE_BYTES = 3584;
/** Where the machine-written half of a short page starts. */
export const GENERATED_FROM = '## What it can do';

/** `key: value` frontmatter, as every reader of these files takes it. */
export function frontmatterOf(text) {
  const out = {};
  for (const line of /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)?.[1]?.split(/\r?\n/) ?? []) {
    const at = line.indexOf(': ');
    if (at > 0) out[line.slice(0, at).trim()] = line.slice(at + 2).trim();
  }
  return out;
}

/** `issue get`, `issue list` and `whoami` as one line per thing: `- `issue`: get, list`, then the lone ones. */
function byThing(names) {
  const groups = new Map();
  const alone = [];
  for (const name of names) {
    const words = name.split(' ');
    if (words.length === 1) alone.push(name);
    else {
      const thing = words[0];
      groups.set(thing, [...(groups.get(thing) ?? []), words.slice(1).join(' ')]);
    }
  }
  return [...[...groups].map(([thing, actions]) => `- \`${thing}\`: ${actions.join(', ')}`), ...(alone.length ? [`- ${alone.map((n) => `\`${n}\``).join(', ')}`] : [])];
}

/** The command list: what reads, and what changes things. `commands` is `{ name, writes }[]`, names without the area. */
export function commandList(commands) {
  // The passthrough does either, by its method, so it gets a line of its own.
  const api = commands.some((c) => c.name === 'api');
  const named = commands.filter((c) => c.name !== 'api');
  const reads = byThing(named.filter((c) => !c.writes).map((c) => c.name));
  const writes = byThing(named.filter((c) => c.writes).map((c) => c.name));
  const parts = [];
  if (reads.length) parts.push(`Reading, always allowed:\n\n${reads.join('\n')}`);
  if (writes.length) parts.push(`Changing, when the connection's \`writes\` is on:\n\n${writes.join('\n')}`);
  if (api) parts.push('`api` calls any endpoint these miss: `GET` and `HEAD` read, anything else is a change.');
  return parts.join('\n\n');
}

/** The table of detail pages. Its order is the order the website shows them in, so it is kept as it stands; a new page goes last. */
export function pageTable(area, pages) {
  return `| Open | For |\n|------|-----|\n${pages.map((p) => `| \`${area}/${p.page}.md\` | ${p.description} |`).join('\n')}`;
}

/** The detail pages a short page's table names, in order. */
export function listedPages(area, text) {
  return [...text.matchAll(new RegExp(`^\\| \`${area}/([a-z0-9-]+)\\.md\` \\|`, 'gm'))].map((m) => m[1]);
}

/** A short page with its machine-written half made again. */
export function withGenerated(area, text, commands, pages) {
  const at = text.indexOf(`\n${GENERATED_FROM}\n`);
  const written = (at < 0 ? text : text.slice(0, at)).trimEnd();
  const listed = listedPages(area, text);
  const rank = (p) => (listed.includes(p.page) ? listed.indexOf(p.page) : listed.length);
  const ordered = [...pages].sort((a, b) => rank(a) - rank(b));
  return `${written}\n\n${GENERATED_FROM}\n\n${commandList(commands)}\n\n${pageTable(area, ordered)}\n`;
}

/** The detail pages on disk for an area, each with its description. */
export function detailPages(area, dir = skillDir) {
  const folder = join(dir, area);
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => ({ page: f.slice(0, -3), description: frontmatterOf(readFileSync(join(folder, f), 'utf8')).description ?? '' }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const listDir = join(root, 'site', 'src', 'data', 'commands');
  const asked = process.argv.slice(2);
  const areas = asked.length ? asked : readdirSync(skillDir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== 'workflows').map((e) => e.name);
  for (const area of areas) {
    const file = join(skillDir, `${area}.md`);
    const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const next = withGenerated(area, text, JSON.parse(readFileSync(join(listDir, `${area}.json`), 'utf8')), detailPages(area));
    if (next !== text) {
      writeFileSync(file, next);
      console.log(`wrote skills/toil/${area}.md (${Buffer.byteLength(next)} bytes)`);
    }
  }
}
