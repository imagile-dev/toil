// Toil UI's reference: every file in ui/docs/reference/, each its own page
// under /docs/ui/. A file gets a page by existing, and its frontmatter holds
// its title and the lines about it. No form is required.
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

interface Doc {
  frontmatter: { title: string; description: string; lead: string };
  Content: AstroComponentFactory;
  getHeadings: () => Array<{ depth: number; slug: string; text: string }>;
}

const files = import.meta.glob<Doc>('../../../ui/docs/reference/*.md', { eager: true });

export const uiReference = Object.entries(files).map(([key, doc]) => {
  const name = key.replace(/^.*\//, '').replace(/\.md$/, '');
  return { name, path: `/docs/ui/${name}/`, file: `ui/docs/reference/${name}.md`, ...doc.frontmatter, Content: doc.Content, headings: doc.getHeadings().filter((h) => h.depth > 1) };
});
