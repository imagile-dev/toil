import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from '../site/src/data/token-test.json' with { type: 'json' };
import { less, pages, pile, questions, reading, ways } from '../site/src/lib/token-test.js';

/**
 * The token test on the site (/about/tokens/ and the homepage) is measured, not written, so what the pages say has to follow
 * from the numbers they hold. Should a retest move one, this says which sentence stopped being true. Auditors welcome.
 */
describe('the token test on the site', () => {
  it('adds up: the steps of the run shown are its total', () => {
    const all = [...Object.values(test.jira), ...Object.values(test.others).flatMap((s) => Object.values(s))].flatMap((q) => Object.entries(q));
    expect(all.length).toBeGreaterThan(30);
    for (const [way, r] of all) {
      expect(Math.abs(r.steps.reduce((a, b) => a + b, 0) - r.tokens), way).toBeLessThan(50);
      expect(r.low <= r.tokens && r.tokens <= r.high, way).toBe(true);
    }
  });

  it('toil reads the least of the three ways shown, on every question a reader can pick', () => {
    for (const q of questions) {
      const [toil, vendor, full] = ways.map((w) => reading(q.id, w.id).tokens);
      expect(toil, q.id).toBeLessThan(vendor!);
      expect(vendor, q.id).toBeLessThan(full!);
    }
  });

  it('draws each pile as tall as what was read, and no taller', () => {
    for (const q of questions) for (const w of ways) expect(Math.abs(pile(q.id, w.id).length * 2 - pages(reading(q.id, w.id).tokens))).toBeLessThanOrEqual(1);
  });

  it('the headings about halving and losing are still true', () => {
    for (const t of [test.jira.list, test.others.github.list, test.others.ado.list]) expect(less(t.cli.tokens, t.before.tokens)).toBeGreaterThanOrEqual(47);
    for (const q of questions) expect(test.jira[q.id].cli.sec, "It isn't the fastest").toBeGreaterThan(test.jira[q.id].vendor.sec);
    expect(test.jira.one.cli.cost, "It isn't always the cheapest").toBeGreaterThan(test.jira.one.vendor.cost);
    expect(test.jira.list.four.tokens, 'More tools narrow the gap').toBeGreaterThan(test.jira.list.cli.tokens);
  });

  it('names no other product', () => {
    const page = readFileSync(join(import.meta.dirname, '..', 'site', 'src', 'pages', 'about', 'tokens.astro'), 'utf8');
    expect(page).not.toMatch(/atlassian/i);
  });
});
