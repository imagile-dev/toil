/**
 * Find hidden blockers on What blocks what (#666). One button starts the AI
 * agent; what it proposes is listed one press in, each marked Suggested, with
 * the words or files it rests on and how sure the agent is. Nothing on the
 * timeline, the Summary or the critical chain moves for a suggestion. A
 * person keeps one as a note (from then on read by every view as a `blocks`
 * link named "noted in Toil UI"), links it on the tracker through toil's own
 * command and the connection's `writes`, or dismisses it for good.
 *
 * `HiddenBlockersScope` is what makes a note count: it reads the kept state
 * once per Toil project and hands every view below it the items with the
 * noted links added, so no view needs to know notes exist. Rumours are
 * minuted only after someone signs them.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { DataContext, useData } from '../data.ts';
import { fixtureHiddenBlockers } from '../fixtures/hidden-blockers.ts';
import { CONFIDENCE_LABEL, EMPTY_STATE, noted, pending, withNotes, type HiddenBlockersApi, type HiddenView, type Suggestion } from '../model/hidden-blockers.ts';
import { AGENT_SETTINGS_HREF, dateTime } from '../format.ts';
import { Help } from './help.tsx';
import { ItemLink } from './items.tsx';
import { UsageFooter } from './usage.tsx';
import './hidden-blockers.css';

interface HiddenContextValue {
  api: HiddenBlockersApi;
  view: HiddenView | null;
  error: string | null;
  set(view: HiddenView): void;
}

const HiddenContext = createContext<HiddenContextValue | null>(null);

const EMPTY_VIEW: HiddenView = { ...EMPTY_STATE, plans: {}, agents: [] };

/** Reads the kept state for the Toil project on screen and gives the views below it the items with every note added. */
export function HiddenBlockersScope({ api, children }: { api: HiddenBlockersApi | null; children: ReactNode }) {
  const data = useData();
  const { toilProject, preview } = data;
  const raw = toilProject;
  // Read through a ref, so a refresh of the Toil project doesn't make a new API and read the notes again from nothing.
  const latest = useRef(raw);
  latest.current = raw;
  // The sample has no server to keep state: its script runs here, on the items as they were loaded.
  const chosen = useMemo(() => api ?? (preview ? fixtureHiddenBlockers(() => ({ items: latest.current.items, pullRequests: latest.current.pullRequests ?? [] })) : null), [api, preview]);
  const [view, setView] = useState<HiddenView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!chosen) return;
    let live = true;
    setError(null);
    chosen.view(toilProject.name).then(
      (v) => live && setView(v),
      (e: unknown) => live && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, [chosen, toilProject.name]);
  const notes = useMemo(() => (view ? noted(view) : []), [view]);
  const merged = useMemo(() => withNotes(raw, notes), [raw, notes]);
  const value = useMemo(() => (merged === raw ? data : { ...data, toilProject: merged, byId: new Map(merged.items.map((i) => [i.id, i])) }), [data, merged, raw]);
  const ctx = useMemo<HiddenContextValue | null>(() => (chosen ? { api: chosen, view, error, set: setView } : null), [chosen, view, error]);
  // If the notes can't be read, say so above every view rather than draw figures that quietly miss them (principles 4
  // and 12). The read is a local call, so the moment before it answers is not worth unmounting the page for.
  return (
    <HiddenContext value={ctx}>
      {error && (
        <p role="alert" className="error" data-notes-unread="">
          Your hidden-blocker notes couldn't be read, so the figures here leave them out. {error}
        </p>
      )}
      <DataContext value={value}>{children}</DataContext>
    </HiddenContext>
  );
}

function Suggested({ s, view, busy, onDecide, onLink }: { s: Suggestion; view: HiddenView; busy: boolean; onDecide: (d: 'note' | 'dismiss') => void; onLink: () => void }) {
  const plan = view.plans[s.key];
  const { byId } = useData();
  const tracker = plan?.command?.startsWith('jira') ? 'Jira' : plan?.command?.startsWith('ado') ? 'Azure DevOps' : 'the tracker';
  return (
    <li className="hidden-blocker" data-suggestion={s.key}>
      <p className="hidden-blocker__pair">
        <span className="hidden-blocker__badge">Suggested</span> <ItemLink id={s.blocked} withTitle /> <span className="hidden-blocker__verb">may wait on</span> <ItemLink id={s.blocker} withTitle />
      </p>
      <p className="hidden-blocker__how">
        <strong>{CONFIDENCE_LABEL[s.confidence]}</strong>, from {s.source === 'text and code' ? 'the items’ text and their code' : s.source === 'code' ? 'their code' : 'the items’ text'}, by {s.by}.
      </p>
      <p className="hidden-blocker__reason">{s.reason}</p>
      <ul className="hidden-blocker__evidence" aria-label="Evidence">
        {s.evidence.map((e, n) =>
          e.kind === 'text' ? (
            <li key={n}>
              <ItemLink id={e.item} /> says <q>{e.quote}</q>
            </li>
          ) : (
            <li key={n}>
              <ItemLink id={e.change} /> changes {e.files.map((f, i) => (
                <span key={f}>
                  {i ? ', ' : ''}
                  <code>{f}</code>
                </span>
              ))}
            </li>
          ),
        )}
      </ul>
      <div className="control-row hidden-blocker__actions">
        <Button className="btn" isDisabled={busy} onPress={() => onDecide('note')}>
          Keep as a note
        </Button>
        {plan?.command ? (
          <Button className="btn" isDisabled={busy} onPress={onLink}>
            Link in {tracker}
          </Button>
        ) : null}
        <Button className="btn" isDisabled={busy} onPress={() => onDecide('dismiss')}>
          Dismiss
        </Button>
      </div>
      {!plan?.command && plan?.unavailable ? <p className="note">{plan.unavailable}</p> : null}
      {!byId.has(s.blocker) || !byId.has(s.blocked) ? <p className="note">One of these items is no longer synced.</p> : null}
    </li>
  );
}

/** The button and what it found: the What blocks what drill-in's agent run. Renders nothing where nothing can run it. */
export function HiddenBlockersPanel() {
  const ctx = useContext(HiddenContext);
  const { toilProject, byId } = useData();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);
  // The list opens after a press of Find, and stays folded on a later visit: the timeline is the page's focus.
  const [shown, setShown] = useState(false);
  const view = ctx?.view ?? null;
  const act = useCallback(
    async (what: string, run: () => Promise<HiddenView | void>) => {
      if (!ctx) return;
      setBusy(what);
      setProblem(null);
      setOutcome(null);
      try {
        const v = await run();
        if (v) ctx.set(v);
      } catch (e) {
        setProblem(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [ctx],
  );
  if (!ctx) return null;
  const ready = (view ?? EMPTY_VIEW).agents.some((a) => a.ready);
  const list = view ? pending(view) : [];
  const notes = view ? noted(view) : [];
  const dismissed = view ? Object.values(view.decisions).filter((d) => d.decision === 'dismissed') : [];
  const name = (id: string) => byId.get(id)?.source.key ?? id;
  return (
    <section className="hidden-blockers" aria-labelledby="hidden-blockers-title" data-hidden-blockers="">
      <h3 id="hidden-blockers-title" className="sr-only">
        Hidden blockers
      </h3>
      <div className="control-row">
        <span className="control-row__group">
          <Button className="btn" isDisabled={busy !== null || !ready} onPress={() => void act('find', async () => {
              const v = await ctx.api.find(toilProject.name);
              setShown(true);
              return v;
            })} data-find-hidden="">
            {busy === 'find' ? 'Your AI agent is reading the items…' : 'Find hidden blockers'}
          </Button>
          <Help topic="hidden-blockers" />
        </span>
      </div>
      {view && !ready && (
        <p className="note">
          No AI agent is set up yet.{' '}
          <Button className="btn btn--small" onPress={() => void (window.location.hash = AGENT_SETTINGS_HREF)}>
            Set one up
          </Button>
        </p>
      )}
      {problem && (
        <p role="alert" className="error">
          {problem}
        </p>
      )}
      {outcome && (
        <p role={outcome.ok ? 'status' : 'alert'} className={outcome.ok ? 'note' : 'error'}>
          {outcome.text}
        </p>
      )}
      {view?.run && (
        <div className="hidden-blockers__run">
          <p className="note">
            {view.run.found === 0 ? 'Found none' : `Found ${view.run.found}`}{view.run.read !== undefined && view.run.open !== undefined && view.run.read < view.run.open ? ` in the first ${view.run.read} of ${view.run.open} open items` : ''} on {dateTime(view.run.at)}, by {view.run.by}.{list.length < view.run.found ? ` ${view.run.found - list.length} decided since.` : ''}
          </p>
          {view.run.usage && <UsageFooter usage={view.run.usage} />}
          {view.run.warnings.length > 0 && (
            <details>
              <summary>
                What Toil UI's checks left out ({view.run.warnings.length})
              </summary>
              <ul>
                {view.run.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      {list.length > 0 && (
        <details className="hidden-blockers__found" open={shown} onToggle={(e) => setShown(e.currentTarget.open)}>
          <summary>
            {list.length} suggested {list.length === 1 ? 'blocker' : 'blockers'} to review
          </summary>
        <ul className="hidden-blockers__list" aria-label="Suggested blockers">
          {list.map((s) => (
            <Suggested
              key={s.key}
              s={s}
              view={view!}
              busy={busy !== null}
              onDecide={(d) => void act(d, () => ctx.api.decide(toilProject.name, s.key, d))}
              onLink={() =>
                void act('link', async () => {
                  const r = await ctx.api.link(toilProject.name, s.key);
                  setOutcome({ ok: r.ok, text: r.ok ? r.message : `Nothing was linked: ${r.message}${r.fix ? ` ${r.fix}` : ''}` });
                  return r.view;
                })
              }
            />
          ))}
        </ul>
        </details>
      )}
      {dismissed.length > 0 && (
        <details className="hidden-blockers__notes">
          <summary>{dismissed.length} dismissed</summary>
          <ul>
            {dismissed.map((d) => (
              <li key={`${d.blocker}>${d.blocked}`}>
                <ItemLink id={d.blocked} /> waits on <ItemLink id={d.blocker} />{' '}
                <Button className="btn btn--small" isDisabled={busy !== null} onPress={() => void act('undo', () => ctx.api.decide(toilProject.name, `${d.blocker}>${d.blocked}`, 'undo'))} aria-label={`Take back dismissing that ${name(d.blocked)} waits on ${name(d.blocker)}`}>
                  Take back
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {notes.length > 0 && (
        <details className="hidden-blockers__notes">
          <summary>
            {notes.length} noted by you, counted as blockers
          </summary>
          <ul>
            {notes.map((d) => (
              <li key={`${d.blocker}>${d.blocked}`}>
                <ItemLink id={d.blocked} /> waits on <ItemLink id={d.blocker} />{' '}
                <Button className="btn btn--small" isDisabled={busy !== null} onPress={() => void act('undo', () => ctx.api.decide(toilProject.name, `${d.blocker}>${d.blocked}`, 'undo'))} aria-label={`Take back the note that ${name(d.blocked)} waits on ${name(d.blocker)}`}>
                  Take back
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
