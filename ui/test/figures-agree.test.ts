import { describe, expect, it } from 'vitest';
import { brief, standardSettings } from '../../src/core/brief/brief.ts';
import { previewOf } from '../src/model/preview.ts';
import { waitBreakdown } from '../src/model/prs.ts';
import { health, sprintPoints } from '../src/model/sprint.ts';
import { sprintStories } from '../src/model/sprints-history.ts';
import { releaseKind, releaseKindShown, releaseSentence } from '../src/model/work-insights.ts';
import type { ToilProjectData } from '../src/load.ts';
import type { StatusCategory, WorkItem } from '../src/toil.ts';

/**
 * One sprint, read the same way on every screen (#685). A demo with Jira, Azure DevOps and GitHub each holding a
 * "Sprint 45" showed 35 of 189 points on the card, 111 of 146 left on the Summary (the briefing kept one tracker's
 * copy), 10 done on the Stand-up and 9 on Sprints (which wanted a resolved date). These hold the screens to one count.
 * Three trackers, one sprint, four sets of figures: the steering committee called it a healthy diversity of views.
 */

const NOW = '2026-12-07T15:00:00.000Z';
const pts = (value: number) => ({ value, unit: 'points' as const, field: 'Story Points' });
const done = { status: 'Done', statusCategory: 'DONE' as StatusCategory };
const JIRA = { id: '45', name: 'Sprint 45', path: null, start: '2026-11-30T09:00:00.000Z', end: '2026-12-11T17:00:00.000Z', state: 'current' as const };
const ADO = { id: 'it-45', name: 'Sprint 45', path: 'Toil Sandbox\\Sprint 45', start: '2026-11-30T00:00:00.000Z', end: '2026-12-11T00:00:00.000Z', state: null };
const GITHUB = { id: '5', name: 'Sprint 45', path: null, start: '2026-11-27T00:00:00.000Z', end: '2026-12-10T00:00:00.000Z', state: null };

function item(id: string, area: string, over: Partial<WorkItem> = {}): WorkItem {
  return {
    owi: '0.2', source: { area, connection: area, key: id, command: `${area} search` }, url: null, type: 'STORY', typeName: 'Story',
    title: `Title of ${id}`, body: null, status: 'To Do', statusCategory: 'TODO' as StatusCategory, resolution: null, assignee: null, reporter: null, priority: null, estimate: null, labels: [], team: null,
    iteration: null, parent: null, children: [], links: [], created: '2026-11-20T09:00:00.000Z', updated: NOW, resolved: null, dueDate: null, history: { transitions: [], iterations: [] }, unmapped: [], native: {},
    ...over,
    id: `${area}:${id}`,
  };
}

const items: WorkItem[] = [
  item('SCRUM-1', 'jira', { iteration: JIRA, estimate: pts(8), ...done, resolved: '2026-12-02T10:00:00.000Z' }),
  item('SCRUM-2', 'jira', { iteration: JIRA, estimate: pts(5) }),
  // Azure DevOps' copy has dates of its own; the sprint is still one sprint by name.
  item('176', 'ado', { iteration: ADO, estimate: pts(3), ...done, resolved: '2026-12-04T14:00:00.000Z' }),
  item('177', 'ado', { iteration: ADO, estimate: pts(13) }),
  // Closed with no resolved date read: done now, so done in the sprint that is running.
  item('o/r#5', 'github', { iteration: GITHUB, estimate: pts(2), ...done, releases: [{ id: '5', name: 'Sprint 45', released: false, date: '2026-12-10' }] }),
  item('o/r#11', 'github', { iteration: GITHUB, releases: [{ id: '5', name: 'Sprint 45', released: false, date: '2026-12-10' }] }),
];

const data = (over: Partial<ToilProjectData> = {}) => ({ name: 'payments-team', items, changes: [], pullRequests: [], people: [], ...over }) as unknown as ToilProjectData;

describe('one sprint across three trackers (#685)', () => {
  it('has the same points on the card, the Summary and the briefing', () => {
    const card = previewOf(data(), NOW, null).sprint!;
    const summary = brief({ items, changes: [], asOf: NOW, settings: standardSettings(2) }).sprint!;
    expect([card.done, card.scope]).toEqual([13, 31]);
    expect([summary.points.done, summary.points.total]).toEqual([card.done, card.scope]);
    expect(summary.points.left).toBe(sprintPoints(health(items, [], NOW)!)!.left);
  });

  it('has the same items done on the Stand-up and on Sprints while it runs', () => {
    const h = health(items, [], NOW)!;
    const story = sprintStories(items, NOW).find((s) => s.name === 'Sprint 45')!;
    expect(story.done).toEqual(h.items.filter((i) => i.statusCategory === 'DONE').map((i) => i.id).sort());
    expect([story.done.length, story.all.length]).toEqual([h.done.count, h.items.length]);
  });

  it('counts an undated done item only while its sprint runs: once it has ended nobody can say it was done by then', () => {
    const later = '2026-12-20T09:00:00.000Z';
    const ended = sprintStories(items, later).find((s) => s.name === 'Sprint 45')!;
    expect(ended.closed).toBe(true);
    expect(ended.done).toEqual(['ado:176', 'jira:SCRUM-1']);
    // The page names them either way, so the count changing at the end is visible.
    expect(ended.undatedDone).toEqual(['github:o/r#5']);
    expect(sprintStories(items, NOW).find((s) => s.name === 'Sprint 45')!.undatedDone).toEqual(['github:o/r#5']);
  });
});

describe("the card's past week (#685)", () => {
  it('is unknown, not a flat zero, when no done item and no merged pull request has a date', () => {
    const undated = items.map((i) => ({ ...i, resolved: null }));
    const merged = { id: 'github:o/r#29', kind: 'pr', repo: 'o/r', state: 'MERGED', mergedAt: null, created: '2026-11-20T09:00:00.000Z', updated: null, author: { id: 'sam', name: 'Sam Rivera', email: null }, reviewers: [], reviews: [], workItems: [], source: { area: 'github', connection: 'github', key: 'o/r#29', command: 'github pr get' } };
    const p = previewOf(data({ items: undated, pullRequests: [merged] as never }), NOW, null);
    expect(p.trend).toEqual({ closed: null, merged: null, undated: { closed: 0, merged: 0 } });
  });

  it('counts the dated done items by day, and leaves an undated one out of a dated week', () => {
    const p = previewOf(data(), NOW, null);
    expect(p.trend.closed).toEqual([0, 1, 0, 1, 0, 0, 0]);
    // The undated one is counted as left out, so the card marks the figure as not complete.
    expect(p.trend.undated).toEqual({ closed: 1, merged: 0 });
    expect(p.trend.merged).toBeNull();
  });
});

describe('what the code reviews wait on (#685)', () => {
  it('says how the "waiting on a review" figure sits among the rest', () => {
    expect(waitBreakdown([{ on: 'checks' }, { on: 'review' }, { on: 'review' }, { on: 'draft' }])).toBe('2 waiting on a review, 1 waiting on its checks, 1 draft');
    expect(waitBreakdown([{ on: 'merge' }, { on: 'changes' }, { on: 'changes' }])).toBe('1 waiting to be merged, 2 waiting on changes from their author');
  });
});

describe('a release says whose it is (#685)', () => {
  it('names a GitHub milestone as one, and says it keeps no start date', () => {
    const release = { name: 'Sprint 45', date: '2026-12-10', start: null, released: false, areas: ['github'] };
    expect(releaseKind(release)).toBe('GitHub milestone');
    const scope = { start: null, total: 14, added: null, addedItems: null, done: 0, open: 14, unknownStatus: 0, pastDue: [], carriedIn: null };
    expect(releaseSentence({ release, scope, doneShare: 0, daysLeft: 3 })).toMatch(/^Sprint 45 \(GitHub milestone\) due .*: 0% done, GitHub milestones keep no start date, so what was added since is not known$/);
    expect(releaseKind({ areas: ['jira'] })).toBe('Jira fix version');
    expect(releaseKind({ areas: ['ado', 'jira'] })).toBe('release in Azure DevOps and Jira');
    // A plain Jira fix version is what the page's source line says already, so it shows no kind.
    expect([releaseKindShown({ areas: ['jira'] }), releaseKindShown({ areas: ['github'] }), releaseKindShown({ areas: ['ado', 'jira'] })]).toEqual([null, 'GitHub milestone', 'release in Azure DevOps and Jira']);
  });
});
