/**
 * What each working agent is doing right now (#697): the last telling line of its transcript, kept by run. A run's
 * record is read once when it is first seen working, and after that its lines come from the one event stream every view
 * shares (assign/live.ts), so a floor of six workers opens no stream of its own. Where nothing streams (the sample, an
 * older server), the working runs are read again every few seconds instead.
 * Attendance is taken by observation. Nobody is asked to fill in a timesheet.
 */

import { useEffect, useState } from 'react';
import { useData } from '../data.ts';
import { POLL_MS, listenToAssignments, streams } from '../assign/live.ts';
import type { Assignment } from '../assign/model.ts';
import { activityOf, latestActivity, type Activity } from './where.ts';

export function useActivities(assignments: readonly Assignment[] | null): ReadonlyMap<string, Activity> {
  const { assignments: api } = useData();
  const [known, setKnown] = useState<ReadonlyMap<string, Activity>>(new Map());
  const working = (assignments ?? [])
    .filter((a) => a.state === 'working')
    .map((a) => a.id)
    .sort()
    .join('\n');

  useEffect(() => {
    if (!api || !working) return;
    const ids = working.split('\n');
    let live = true;
    // A line heard while the record was still being read is newer than anything the record says.
    const heard = new Set<string>();
    const set = (id: string, a: Activity | null) => a && setKnown((m) => (m.get(id) === a ? m : new Map(m).set(id, a)));
    const read = () => {
      for (const id of ids)
        api.get(id).then(
          (r) => live && !heard.has(id) && set(id, latestActivity(r.transcript)),
          // Unread, it stands where its step starts; the drawer says what went wrong reading it.
          () => undefined,
        );
    };
    read();
    const stop = listenToAssignments(api, (e) => {
      if (e.kind !== 'line' || !e.line || !ids.includes(e.id)) return;
      const a = activityOf(e.line.entry);
      if (!a) return;
      heard.add(e.id);
      set(e.id, a);
    });
    const poll = streams(api) ? undefined : setInterval(read, POLL_MS);
    return () => {
      live = false;
      stop();
      clearInterval(poll);
    };
  }, [api, working]);

  return known;
}
