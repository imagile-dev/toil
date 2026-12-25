/**
 * The token test the homepage and /about/tokens/ show: the same questions asked of the same Jira, by the same assistant,
 * three ways. Every number is measured and lives in data/token-test.json; this file only words them. Paper is the unit people
 * can picture, so a pile here is as tall as what was read. No forms were completed in triplicate; two copies sufficed.
 */
import test from '../data/token-test.json' with { type: 'json' };

export { test };

/** About 500 words fill a page, and a word is about 1.33 tokens. */
export const TOKENS_A_PAGE = 670;
export const pages = (tokens: number) => Math.round(tokens / TOKENS_A_PAGE);
/** To the nearest hundred: the runs differ by more than that. */
export const about = (tokens: number) => (Math.round(tokens / 100) * 100).toLocaleString('en-US');
export const less = (a: number, b: number) => Math.round((1 - a / b) * 100);

export type Way = 'cli' | 'vendor' | 'vendorFull';
export type QuestionId = 'list' | 'one' | 'multi';

export const ways: Array<{ id: Way; name: string; note: string }> = [
  { id: 'cli', name: 'toil', note: 'One short page about Jira, then one command.' },
  { id: 'vendor', name: "Jira's own MCP server", note: 'Finds the right tools by name, then uses one.' },
  { id: 'vendorFull', name: 'The same server, every tool up front', note: 'What an app does when it loads the whole tool list first.' },
];

export const questions: Array<{ id: QuestionId; short: string; ask: string; answer: string; command: string }> = [
  {
    id: 'list', short: 'What is in progress?', ask: 'Which issues are In Progress, and how many are there?', answer: '17 issues, listed by key.',
    command: `toil jira issue search --jql 'project = SCRUM AND status = "In Progress" ORDER BY key' --fields status --select 'issues[].key'`,
  },
  {
    id: 'one', short: 'Who has this ticket?', ask: 'What are the status, priority and assignee of SCRUM-15?', answer: 'In Progress, High, and who has it.',
    command: "toil jira issue get SCRUM-15 --select '{key: key, status: fields.status.name, priority: fields.priority.name, assignee: fields.assignee.displayName}'",
  },
  {
    id: 'multi', short: 'What are people saying?', ask: 'Which open issues have two or more comments, and what does the latest one say?', answer: 'Three issues, each summed up in a sentence.',
    command: "toil jira issue search --jql 'project = SCRUM AND statusCategory != Done' --fields summary,status,comment --select 'issues[].{key: key, status: fields.status.name, total: fields.comment.total, returned: length(fields.comment.comments || `[]`), latest: fields.comment.comments[-1].{at: created, by: author.displayName, text: bodyText || body}}'",
  },
];

/** What one way read for one question, split into the assistant's own instructions, which every way pays at every step, and the rest. */
export function reading(q: QuestionId, way: Way) {
  const { tokens, steps } = test.jira[q][way];
  const own = Math.min(tokens, test.base * steps.length);
  return { tokens, steps, own, tool: tokens - own, pages: pages(tokens), ownPages: pages(own) };
}

/** A sheet of the drawn pile is two pages, so the tallest pile is 70-odd sheets. */
export const PAGES_A_SHEET = 2;
export const SHEET = 3;
export const PILE = { width: 200, height: 300, floor: 248 };

export interface Sheet { x: number; y: number; tool: boolean; n: number }
/** The pile, from the floor up. Each sheet sits a little off true, the same way every time, so it draws alike on the server and in the page. */
export function pile(q: QuestionId, way: Way): Sheet[] {
  const r = reading(q, way);
  return Array.from({ length: Math.round(r.pages / PAGES_A_SHEET) }, (_, n) => ({
    n, tool: n * PAGES_A_SHEET >= r.ownPages, x: PILE.width / 2 + (((n * 7) % 11) - 5) / 2, y: PILE.floor - n * SHEET,
  }));
}
