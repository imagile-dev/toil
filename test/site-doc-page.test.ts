import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inlineCode, keepFlagsWhole, openingParagraph, repeatsLead, sectionsOf } from '../site/src/lib/doc-page.mjs';
import { docsLeads, docsPath, docsPlace } from '../site/src/data/docs-path.mjs';
import { skillDir, skillFiles } from '../site/src/lib/skill-pages.mjs';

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

  it("an integration's page opens with its own plain line, and the hero doesn't say the agent's description over it", () => {
    const jira = readFileSync(join(skillDir, 'jira.md'), 'utf8');
    expect(openingParagraph(jira)).toMatch(/^Issues, .* Jira Cloud\.$/);
    expect(readFileSync(join(import.meta.dirname, '..', 'site', 'src', 'components', 'SkillPage.astro'), 'utf8')).toContain('doc.details.length > 0 || repeatsLead(');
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
