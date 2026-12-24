/**
 * The Backlog's one sentence and one step (src/model/backlog-next.ts): which comes first, what each says, and that a count
 * nobody has read never turns into a claim of nothing. One applicant, one form, one window, in that order.
 */

import { describe, expect, it } from 'vitest';
import { type BacklogCounts, backlogNext } from '../src/model/backlog-next.ts';

const counts = (over: Partial<BacklogCounts> = {}): BacklogCounts => ({ scope: 10, ruled: true, unchecked: 0, thin: 0, answers: 0, changes: 0, working: 0, toRefine: 0, toStart: 0, further: 0, blocked: 0, unsure: 0, ...over });

describe('backlogNext', () => {
  it('starts with the check where nothing has been checked, whatever else the built-in checks say', () => {
    expect(backlogNext(counts({ unchecked: 10, thin: 4, toRefine: 4 }))).toEqual({ step: 'find', line: 'None of the 10 items is checked against your ticket rules yet.' });
  });

  it('puts an AI agent waiting on the person before anything new', () => {
    const c = counts({ thin: 4, answers: 1, changes: 1, toRefine: 2 });
    expect(backlogNext(c)).toEqual({ step: 'answers', line: '1 item is waiting on your answers.' });
    expect(backlogNext({ ...c, answers: 0 })).toEqual({ step: 'changes', line: '1 item has changes for you to review.' });
    expect(backlogNext({ ...c, answers: 0, changes: 0 })).toEqual({ step: 'refine', line: '4 items need more detail.' });
  });

  it('then says what is left to check, what is ready, and last what is blocked', () => {
    expect(backlogNext(counts({ unchecked: 2, toStart: 4 }))).toMatchObject({ step: 'find' });
    expect(backlogNext(counts({ toStart: 4, blocked: 1 }))).toEqual({ step: 'plan', line: '4 items are ready to start.' });
    expect(backlogNext(counts({ further: 1, blocked: 1 }))).toEqual({ step: 'further', line: 'The one ready item is with an AI agent already.' });
    expect(backlogNext(counts({ blocked: 1 }))).toEqual({ step: 'blocked', line: '1 item is blocked.' });
    expect(backlogNext(counts({ scope: 0 }))).toEqual({ step: 'nothing', line: 'Nothing is waiting to start.' });
  });

  it('never says nothing is waiting while an item is short of detail, even one its owner or an AI agent has already', () => {
    expect(backlogNext(counts({ thin: 2, blocked: 1 }))).toEqual({ step: 'detail', line: '2 items need more detail.' });
    expect(backlogNext(counts({ thin: 2, toStart: 1 }))).toMatchObject({ step: 'plan' });
    expect(backlogNext(counts({ thin: 1 }), 'thin')).toEqual({ step: 'detail', line: '1 item needs more detail.' });
  });

  it('is about the verdict the list shows once one is picked', () => {
    const c = counts({ thin: 4, toRefine: 4, toStart: 3, blocked: 2 });
    expect(backlogNext(c, 'ready')).toMatchObject({ step: 'plan' });
    expect(backlogNext(c, 'blocked')).toEqual({ step: 'blocked', line: '2 items are blocked.' });
    expect(backlogNext(counts(), 'ready')).toEqual({ step: 'nothing', line: 'Nothing is ready to start.' });
    expect(backlogNext(counts(), 'blocked', true).line).toBe('No item matching these filters is blocked.');
    expect(backlogNext(counts({ unchecked: 3 }), 'thin')).toEqual({ step: 'nothing', line: 'No item needs more detail so far.' });
  });

  it("claims nothing while the AI agents' work isn't read (principle 12)", () => {
    for (const focus of [null, 'ready'] as const) {
      const next = backlogNext(counts({ toStart: null, further: 2 }), focus);
      expect(next.step).toBe('runs-unread');
      expect(next.line).not.toMatch(/^Nothing|^No /);
    }
  });
});
