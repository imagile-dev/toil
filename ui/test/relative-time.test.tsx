// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { relativeTime } from '../src/format.ts';
import { RelativeTime } from '../src/components/relative-time.tsx';

// Tuesday 13 October 2026, 08:00 UTC: the sample's read time.
const NOW = '2026-10-13T08:00:00.000Z';

afterEach(cleanup);

describe('relativeTime (#714)', () => {
  it.each([
    ['2026-10-13T08:00:00.000Z', 'a few moments ago'],
    ['2026-10-13T07:59:00.000Z', 'a few moments ago'],
    ['2026-10-13T08:00:30.000Z', 'a few moments ago'],
    ['2026-10-13T07:30:00.000Z', '30 minutes ago'],
    ['2026-10-13T07:00:00.000Z', 'an hour ago'],
    ['2026-10-13T03:10:00.000Z', '5 hours ago'],
    ['2026-10-12T23:00:00.000Z', 'yesterday'],
    ['2026-10-09T12:00:00.000Z', 'Friday'],
    ['2026-10-07T12:00:00.000Z', 'Wednesday'],
    ['2026-10-06T12:00:00.000Z', '6 Oct'],
    ['2025-12-24T12:00:00.000Z', '24 Dec 2025'],
  ])('says %s as %s', (at, said) => {
    expect(relativeTime(at, NOW)).toBe(said);
  });

  it('counts days by the UTC calendar: a minute before midnight yesterday is yesterday, even 9 hours back', () => {
    expect(relativeTime('2026-10-12T23:59:00.000Z', NOW)).toBe('yesterday');
  });

  it('gives a time well ahead of now as its date, never "in a while"', () => {
    expect(relativeTime('2026-10-14T09:00:00.000Z', NOW)).toBe('14 Oct 2026, 09:00 UTC');
  });

  it('reads an unreadable time as unknown, never as now', () => {
    expect(relativeTime('not a time', NOW)).toBe('at an unknown time');
    expect(relativeTime('2026-10-13T07:30:00.000Z', 'not a time')).toBe('13 Oct 2026, 07:30 UTC');
  });
});

describe('RelativeTime', () => {
  it('shows the relative time, with the exact UTC time on hover and in dateTime', () => {
    const { container } = render(<RelativeTime at="2026-10-13T07:30:00.000Z" now={NOW} />);
    const time = container.querySelector('time')!;
    expect(time.textContent).toBe('30 minutes ago');
    expect(time.getAttribute('title')).toBe('13 Oct 2026, 07:30 UTC');
    expect(time.getAttribute('dateTime')).toBe('2026-10-13T07:30:00.000Z');
  });
});
