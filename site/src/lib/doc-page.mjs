// What a docs page works out about its own text (#697): the sections its
// contents list names, whether its opening paragraph says the heading's lead
// again, and the little markup a lead may carry. Plain JavaScript with its
// types beside it, so test/site-doc-page.test.ts can hold it without the
// site's packages. A page that repeats itself is usually a form; this one
// checks first.
import { extractPage } from './search.mjs';

/** A page with fewer sections than this is short enough to scroll. */
export const CONTENTS_FROM = 5;

/** The h2s of a rendered page that can be linked to, each once, in order. */
export function sectionsOf(html) {
  const seen = new Set();
  return extractPage(`<main>${html}</main>`).headings.flatMap(({ level, id, text }) => {
    if (level !== 2 || !id || seen.has(id)) return [];
    seen.add(id);
    return [{ id, text }];
  });
}

/** The first paragraph after a Markdown file's heading, or '' when something else comes first. */
export function openingParagraph(markdown) {
  const body = markdown.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^\s*# .*\n/, '').trimStart();
  const block = body.split(/\n\s*\n/)[0] ?? '';
  return /^(#|```|\||<|[-*] |\d+\. )/.test(block) ? '' : block;
}

const contentWords = (text) => new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 3));

/**
 * Whether the body opens by saying the lead again: more than half of the
 * lead's words, the short ones aside, are in the opening paragraph. The
 * paragraph is always the fuller of the two, so the lead is the one to drop.
 */
export function repeatsLead(lead, markdown) {
  const said = contentWords(openingParagraph(markdown));
  const words = [...contentWords(lead)];
  return words.length > 0 && words.filter((w) => said.has(w)).length / words.length > 0.55;
}

/** A line of plain text as HTML, with `code` between backticks. */
export function inlineCode(text) {
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return safe.replace(/`([^`]+)`/g, '<code>$1</code>');
}

/**
 * Keeps each flag in inline code on one line. A browser may break after any
 * hyphen, which turns `--select` into `--` and a stray word on the next line.
 */
export function keepFlagsWhole(html) {
  return html.replace(/<code>([^<]*)<\/code>/g, (whole, code) => (/(^|\s)-/.test(code) ? `<code>${code.replace(/(^|\s)(--?[A-Za-z][\w-]*)/g, '$1<span class="flag">$2</span>')}</code>` : whole));
}
