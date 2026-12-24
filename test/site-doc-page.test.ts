import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inlineCode, keepFlagsWhole, openingParagraph, repeatsLead, sectionsOf } from '../site/src/lib/doc-page.mjs';
import { docsLeads, docsPath, docsPlace } from '../site/src/data/docs-path.mjs';
import { remarkSkillLinks, skillDir, skillFiles } from '../site/src/lib/skill-pages.mjs';

/**
 * What a docs page works out about its own text (#697): its contents list,
 * whether it opens by repeating its lead, and the leads written for a person.
 * Every page is checked for saying things twice, a standard no form has met.
 */
describe('a docs page', () => {
  it('lists its own h2s that can be linked to, each once', () => {
    const html = '<h2 id="a">One <code>--flag</code></h2><p>x</p><h3 id="b">Small</h3><h2>No id</h2><section id="c"><h2>Commands at a glance</h2></section><section id="c"><h2>Commands at a glance</h2></section>';
    expect(sectionsOf(html)).toEqual([{ id: 'a', text: 'One --flag' }, { id: 'c', text: 'Commands at a glance' }]);
  });

  it('knows a lead its opening paragraph says again, and one it does not', () => {
    const md = '---\ndescription: x\n---\n\n# Jira (`jira`)\n\nIssues, comments and boards on **Jira**, through its REST API.\n\nMore.\n';
    expect(openingParagraph(md)).toBe('Issues, comments and boards on **Jira**, through its REST API.');
    expect(repeatsLead('Issues, comments and boards on Jira', md)).toBe(true);
    expect(repeatsLead('Tell toil once which repositories belong together', md)).toBe(false);
    expect(openingParagraph('# Title\n\n## Straight in\n\nText')).toBe('');
  });

  it('draws backticks as code and escapes everything else', () => {
    expect(inlineCode('run `toil mcp` <now> & "go"')).toBe('run <code>toil mcp</code> &lt;now&gt; &amp; "go"');
  });

  it('keeps a flag in inline code on one line, and leaves other code alone', () => {
    expect(keepFlagsWhole('<code>toil wait --until x -- a</code><code>card-payments</code>')).toBe('<code>toil wait <span class="flag">--until</span> x -- a</code><code>card-payments</code>');
    const block = '<pre><code><span class="line">toil --help</span></code></pre>';
    expect(keepFlagsWhole(block)).toBe(block);
  });

  it("every lead is for a page the skill or Toil UI's guide has, in one short plain run", () => {
    const paths = [...skillFiles.map((f) => f.path), '/docs/ui/'];
    for (const [path, lead] of Object.entries(docsLeads)) {
      expect(paths, path).toContain(path);
      expect(lead.split(' ').length, path).toBeLessThan(45);
      expect(lead, path).not.toMatch(/standing instructions|use (when|for) /i);
    }
  });

  it('no docs page shows a description written for an agent', () => {
    for (const f of skillFiles.filter((s) => s.path?.startsWith('/docs/'))) expect(docsLeads[f.path!] ?? f.description, f.path).not.toMatch(/`|standing instructions|use (when|for) /i);
  });

  it("an integration's page opens with its description once", () => {
    const jira = readFileSync(join(skillDir, 'jira.md'), 'utf8');
    expect(repeatsLead(skillFiles.find((f) => f.file === 'jira.md')!.description, jira)).toBe(true);
  });

  it('a page under one on the path takes its place from it, and every group has its picture and sentence', () => {
    expect(docsPlace('/docs/workflows/review/').parent?.href).toBe('/docs/workflows/');
    expect(docsPlace('/docs/nowhere/')).toEqual({});
    for (const g of docsPath) {
      expect(g.art).toMatch(/^docs-[a-z]+$/);
      expect(g.about).toMatch(/[.]$/);
    }
  });
});

/**
 * The site's remark plugin links each "principle N" in the rendered docs to
 * that principle's anchor on /about/principles/ (#750), and inline file names
 * in the skill to their pages, as before.
 */
describe('the docs’ links to principles', () => {
  const text = (value: string) => ({ type: 'text', value });
  const render = (children: unknown[], path = '/repo/skills/toil/core.md') => {
    const tree = { type: 'root', children };
    remarkSkillLinks({ base: '/toil' })()(tree, { path });
    return tree.children as { type: string; children?: { type: string; url?: string; value?: string; children?: { value?: string }[] }[] }[];
  };
  const links = (node?: { children?: { type: string; url?: string }[] }) => (node?.children ?? []).filter((c) => c.type === 'link').map((c) => c.url);

  it('links a principle the site lists, in running text, even across a line break', () => {
    const [para] = render([{ type: 'paragraph', children: [text('Stays honest (principle 4), and (principle\n12) too.')] }]);
    expect(links(para)).toEqual(['/toil/about/principles/#principle-4', '/toil/about/principles/#principle-12']);
    expect(para?.children?.map((c) => c.value ?? c.children?.[0]?.value).join('')).toBe('Stays honest (principle 4), and (principle\n12) too.');
  });

  it('leaves a heading, an existing link, a plural and a principle the site lacks as they are', () => {
    const [heading, para] = render([
      { type: 'heading', depth: 2, children: [text('Why principle 4')] },
      { type: 'paragraph', children: [{ type: 'link', url: 'https://example.com', children: [text('principle 4')] }, text(' principles 2 and 9, principle 99')] },
    ]);
    expect(links(heading)).toEqual([]);
    expect(links(para)).toEqual(['https://example.com']);
  });

  it('still links an inline file name in the skill, and not in Toil UI’s docs', () => {
    const code = () => ({ type: 'paragraph', children: [{ type: 'inlineCode', value: 'core.md' }] });
    expect(links(render([code()])[0])).toEqual(['/toil/docs/core/']);
    expect(links(render([code()], '/repo/ui/docs/themes.md')[0])).toEqual([]);
  });
});
