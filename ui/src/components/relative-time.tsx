/**
 * A time, said the way a person says it ("35 minutes ago", "yesterday", "Tuesday"), with the exact UTC time a hover
 * away and in the element's own `dateTime` for anything that reads it (#714). `now` is the view's clock, so sample data
 * and tests read the same every time. Precision was requested to the minute; the minute was found to be "a few moments ago".
 */
import { useEffect, useState } from 'react';
import { dateTime, relativeTime } from '../format.ts';
import { useData } from '../data.ts';

/**
 * The moment a relative time is read against: the view's own `viewedAt` where it sets one (the preview's data stands
 * still, so its clock does too), else the wall clock, moved on each minute so "a few moments ago" doesn't stay true for ever.
 */
export function useViewedAt(): string {
  const { viewedAt } = useData();
  const [wall, setWall] = useState(() => new Date().toISOString());
  useEffect(() => {
    if (viewedAt) return;
    const t = setInterval(() => setWall(new Date().toISOString()), 60_000);
    return () => clearInterval(t);
  }, [viewedAt]);
  return viewedAt ?? wall;
}

export function RelativeTime({ at, now, className }: { at: string; now: string; className?: string }) {
  return (
    <time dateTime={at} title={dateTime(at)} className={className}>
      {relativeTime(at, now)}
    </time>
  );
}
