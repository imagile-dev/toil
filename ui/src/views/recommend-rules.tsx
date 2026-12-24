/**
 * The Backlog's offer where a Toil project names no ticket rules (principle 13): the recommended three, User story,
 * Acceptance criteria as a checklist and Bug repro, as one press a person makes. The press runs the same
 * `projects standards set` Settings, Ticket rules runs, through toil's config commands, which toil serves to Toil UI only
 * for a person; toil itself never picks rules for a team (src/core/standards/builtin.ts). "Choose others" goes to that
 * page. Once chosen, the rules are read again, so the Rules section shows them, not yet judged.
 * The standard operating procedure for adopting a standard operating procedure: one button.
 */

import { useState } from 'react';
import { Button } from 'react-aria-components';
import { Empty, EmptyLink } from '../components/empty.tsx';
import { useData } from '../data.ts';
import { RECOMMENDED_STANDARDS } from '../rules.ts';
import { RuleStrip } from './rules-pick.tsx';
import { OutcomeLine, failedOutcome, outcomeOf, type Outcome } from './settings/parts.tsx';

/** The press that holds a toil project to the recommended rules, wherever it is offered. */
function useRecommended() {
  const { toilProject, config, refresh, rules } = useData();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const off = !config ? "This view can't change toil's settings." : config.disabled;
  const use = async () => {
    if (!config) return;
    setBusy(true);
    setOutcome(null);
    try {
      const e = await config.run('projects standards set', { toilProject: toilProject.name, use: [...RECOMMENDED_STANDARDS] });
      setOutcome(outcomeOf(e, `${toilProject.name}'s items are held to the recommended rules now. Check them with your AI agent to see which items meet them.`));
      if (e.ok) {
        rules?.reload?.();
        refresh?.();
      }
    } catch (e) {
      setOutcome(failedOutcome(e));
    } finally {
      setBusy(false);
    }
  };
  return { off, busy, outcome, use, toilProject, rules };
}

export function RecommendRules() {
  const { off, busy, outcome, use, toilProject } = useRecommended();
  return (
    <div data-rules-recommend="">
      <RuleStrip names={RECOMMENDED_STANDARDS} />
      <Empty
        message="No ticket rules yet. These three are a good start."
        action={
          <>
            <Button className="btn btn--small btn--accent" onPress={() => void use()} isDisabled={busy || Boolean(off)} data-rules-recommend-use="">
              {busy ? 'Choosing…' : 'Use the recommended rules'}
            </Button>
            <EmptyLink href={`#/settings/rules/${encodeURIComponent(toilProject.name)}`}>Choose others</EmptyLink>
          </>
        }
        help="ticket-rules"
      />
      {off && !outcome && (
        <p className="note" data-rules-recommend-off="">
          {off}
        </p>
      )}
      <OutcomeLine outcome={outcome} />
    </div>
  );
}

const NUDGE_KEY = 'toil-ui.standards-nudge';
const nudged = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(NUDGE_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

/** Where an agent is about to refine or plan and the toil project names no rules: one line, one press, and gone for good once someone says not now. It never holds anything up. */
export function StandardsNudge() {
  const { off, busy, outcome, use, toilProject, rules } = useRecommended();
  const [gone, setGone] = useState(() => nudged().includes(toilProject.name));
  const none = rules?.reading.state === 'read' && rules.reading.standards.length === 0;
  if (outcome) return <OutcomeLine outcome={outcome} />;
  if (gone || off || !none) return null;
  const dismiss = () => {
    setGone(true);
    try {
      localStorage.setItem(NUDGE_KEY, JSON.stringify([...nudged(), toilProject.name]));
    } catch {
      // No storage here: it is gone for this form, and may be offered again.
    }
  };
  return (
    <div className="agent-notice" data-standards-nudge="">
      <p>
        <strong>Say what a good story has first.</strong> Every story is then checked for it before anyone plans or builds it.
      </p>
      <Button className="btn btn--sm" onPress={() => void use()} isDisabled={busy} data-standards-use="">
        {busy ? 'Choosing…' : 'Use the recommended rules'}
      </Button>
      <Button className="btn btn--sm btn--quiet" onPress={dismiss} data-standards-later="">
        Not now
      </Button>
    </div>
  );
}
