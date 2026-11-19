/**
 * Find hidden blockers on What blocks what (#666). One button starts the AI
 * agent the person picked (the one this Toil project last used, shown and
 * changeable beside it); what it proposes is listed one press in, each marked
 * Suggested, with the words or files it rests on and how sure the agent is,
 * and previewed on the blocker timeline as a dotted arrow. Nothing on the
 * timeline's bars, the Summary or the critical chain moves for a suggestion. A
 * person links it on the tracker through toil's own command and the
 * connection's `writes`, which cleans up the backlog itself, or dismisses it
 * for good.
 *
 * `HiddenBlockersScope` reads the kept state once per Toil project, so the
 * panel and the timeline's preview read the same suggestions. Rumours are
 * minuted only after someone signs them.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, ListBox, ListBoxItem, Popover, Select, SelectValue } from 'react-aria-components';
import { useData } from '../data.ts';
import { fixtureHiddenBlockers } from '../fixtures/hidden-blockers.ts';
import { CONFIDENCE_LABEL, EMPTY_STATE, pending, type HiddenBlockersApi, type HiddenView, type Suggestion } from '../model/hidden-blockers.ts';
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

const EMPTY_VIEW: HiddenView = { ...EMPTY_STATE, plans: {}, agents: [], agent: null };
const NONE: ReadonlyArray<{ from: string; to: string }> = [];

/** Reads the kept state for the Toil project on screen, for the panel and the timeline's preview alike. */
export function HiddenBlockersScope({ api, children }: { api: HiddenBlockersApi | null; children: ReactNode }) {
  const { toilProject, preview } = useData();
  // Read through a ref, so a refresh of the Toil project doesn't make a new API and read the state again from nothing.
  const latest = useRef(toilProject);
  latest.current = toilProject;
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
  const ctx = useMemo<HiddenContextValue | null>(() => (chosen ? { api: chosen, view, error, set: setView } : null), [chosen, view, error]);
  return <HiddenContext value={ctx}>{children}</HiddenContext>;
}

/** The pairs waiting on a person's word, blocker first, for the timeline to preview: the same list the panel shows. */
export function useSuggestedBlockers(): ReadonlyArray<{ from: string; to: string }> {
  const view = useContext(HiddenContext)?.view ?? null;
  return useMemo(() => (view ? pending(view).map((s) => ({ from: s.blocker, to: s.blocked })) : NONE), [view]);
}

function Suggested({ s, view, busy, onDismiss, onLink }: { s: Suggestion; view: HiddenView; busy: boolean; onDismiss: () => void; onLink: () => void }) {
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
        {plan?.command ? (
          <Button className="btn" isDisabled={busy} onPress={onLink}>
            Link in {tracker}
          </Button>
        ) : null}
        <Button className="btn" isDisabled={busy} onPress={onDismiss}>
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
  const [picked, setPicked] = useState<string | null>(null);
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
  const agents = (view ?? EMPTY_VIEW).agents;
  const ready = agents.filter((a) => a.ready);
  // The person's pick, else the one this Toil project last used or Settings' default; with neither, nothing runs until they pick.
  const agent = [picked, view?.agent].find((n) => n && ready.some((a) => a.name === n)) ?? null;
  const list = view ? pending(view) : [];
  const dismissed = view ? Object.values(view.decisions).filter((d) => d.decision === 'dismissed') : [];
  const name = (id: string) => byId.get(id)?.source.key ?? id;
  return (
    <section className="hidden-blockers" aria-labelledby="hidden-blockers-title" data-hidden-blockers="">
      <h3 id="hidden-blockers-title" className="sr-only">
        Hidden blockers
      </h3>
      {ctx.error && (
        <p role="alert" className="error">
          Your hidden-blocker suggestions couldn't be read. {ctx.error}
        </p>
      )}
      <div className="control-row">
        <span className="control-row__group">
          <Button
            className="btn"
            isDisabled={busy !== null || !agent}
            onPress={() =>
              void act('find', async () => {
                const v = await ctx.api.find(toilProject.name, agent!);
                setShown(true);
                return v;
              })
            }
            data-find-hidden=""
          >
            {busy === 'find' ? 'Your AI agent is reading the items…' : 'Find hidden blockers'}
          </Button>
          {ready.length > 0 && (
            <Select className="hidden-blockers__agent" selectedKey={agent} onSelectionChange={(k) => setPicked(k === null ? null : String(k))} aria-label="Which AI agent" placeholder="Pick an AI agent" isDisabled={busy !== null}>
              <Button className="btn btn--small">
                <SelectValue />
              </Button>
              <Popover className="popover">
                <ListBox className="menu">
                  {agents.map((a) => (
                    <ListBoxItem key={a.name} id={a.name} className="menu-item" isDisabled={!a.ready} textValue={a.label}>
                      {a.label}
                      {a.problem ? ` (${a.problem})` : ''}
                    </ListBoxItem>
                  ))}
                </ListBox>
              </Popover>
            </Select>
          )}
          <Help topic="hidden-blockers" />
        </span>
      </div>
      {view && ready.length === 0 && (
        <p className="note">
          No AI agent is set up yet.{' '}
          <Button className="btn btn--small" onPress={() => void (window.location.hash = AGENT_SETTINGS_HREF)}>
            Set one up
          </Button>
        </p>
      )}
      {view && ready.length > 0 && !agent && <p className="note">Pick which AI agent reads the items. This Toil project uses it for every task from then on.</p>}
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
            {list.length > 0 ? ' The timeline below shows each as a dotted arrow until you link or dismiss it.' : ''}
          </p>
          {view.run.usage && <UsageFooter usage={view.run.usage} />}
          {view.run.warnings.length > 0 && (
            <details>
              <summary>What Toil UI's checks left out ({view.run.warnings.length})</summary>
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
                onDismiss={() => void act('dismiss', () => ctx.api.decide(toilProject.name, s.key, 'dismiss'))}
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
    </section>
  );
}
