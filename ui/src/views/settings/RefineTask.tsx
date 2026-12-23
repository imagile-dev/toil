/**
 * How a toil project's items are refined (principle 13), on its AI agents settings: a guide for the interview. What a ready item holds is the toil project's ticket rules, the
 * one definition of a good item (principle 3): the page names the rule sets this toil project uses, with a button to
 * Ticket rules and one to add a rule there. A question the team always wants asked is a rule too ("Says whether it
 * ships behind a feature flag"), so Refine keeps no list of its own.
 *
 * Beside the form is the prompt Refine would send, composed live from the very code the server sends it with, the
 * toil project's rules included, so a person sees what a change does before saving it. The rules part of the prompt
 * isn't a field: a setting changes what the team asks for, never the fences, the writes on a press, or the agent
 * inventing nothing (principle 2).
 *
 * Where nothing can be saved (the sample), the fields still change the preview, and the page says nothing is saved.
 * A form with a carbon copy that shows through as you write, which is more than most forms manage.
 */

import { useEffect, useState } from 'react';
import { Help } from '../../components/help.tsx';
import { NavButton } from '../../components/nav-button.tsx';
import { SummaryChevron } from '../../components/disclosure.tsx';
import { Unread } from '../../components/unread.tsx';
import type { ConfigApi } from '../../config.ts';
import { DEFAULT_REFINE, MAX_REFINE_GUIDE, refineOf, type RefineSettings, type TaskSettings } from '../../assign/model.ts';
import { refinePreview, type RefineRule } from '../../assign/prompts.ts';
import type { StandardSummary } from '../../rules.ts';
import { RuleStrip } from '../rules-pick.tsx';
import { AreaField, OutcomeLine, type Outcome } from './parts.tsx';

/** The settings a person can change: what a save compares and sends. */
type Fields = Pick<RefineSettings, 'guide'>;
const fieldsOf = (s: RefineSettings): Fields => ({ guide: s.guide });

/** Where Ticket rules opens on this toil project, and where it opens with a new rule to write. */
export const rulesHref = (toilProject: string) => `#/settings/rules/${encodeURIComponent(toilProject)}`;
export const addRuleHref = (toilProject: string) => `${rulesHref(toilProject)}/+add`;

/** The rule sets a toil project names, as `standards list --toil-project` reads them: unknown until read, never "none" (principle 12). */
type RuleSets = { state: 'reading' } | { state: 'failed'; message: string } | { state: 'read'; standards: StandardSummary[] };

function useRuleSets(config: ConfigApi | null | undefined, toilProject: string): RuleSets {
  const [sets, setSets] = useState<RuleSets>({ state: 'reading' });
  useEffect(() => {
    if (!config) return setSets({ state: 'failed', message: "this Toil UI can't read toil's settings here." });
    let live = true;
    setSets({ state: 'reading' });
    config.run('standards list', { toilProject }).then(
      (e) => live && setSets(e.ok ? { state: 'read', standards: (e.data as { standards?: StandardSummary[] }).standards ?? [] } : { state: 'failed', message: `${e.error.message}${e.error.fix ? ` ${e.error.fix}` : ''}` }),
      (e: unknown) => live && setSets({ state: 'failed', message: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      live = false;
    };
  }, [config, toilProject]);
  return sets;
}

export function RefineTask({
  toilProject,
  task,
  config,
  canSave,
  busy,
  outcome,
  onSave,
}: {
  toilProject: string;
  task: TaskSettings;
  /** toil's config commands, for the rule sets this toil project names; absent where there are none. */
  config?: ConfigApi | null;
  canSave: boolean;
  busy: boolean;
  outcome: Outcome | null;
  /** Saves the whole of Refine's settings; resolves to what was saved, or null when it failed. */
  onSave: (next: Fields) => Promise<TaskSettings | null>;
}) {
  const [saved, setSaved] = useState<RefineSettings>(() => refineOf(task));
  const [guide, setGuide] = useState(saved.guide ?? '');
  const sets = useRuleSets(config, toilProject);

  const next: Fields = { guide: guide.trim() || null };
  const changed = JSON.stringify(next) !== JSON.stringify(fieldsOf(saved));
  const problem = guide.trim().length > MAX_REFINE_GUIDE ? `The guide is ${(guide.trim().length - MAX_REFINE_GUIDE).toLocaleString('en')} characters over the ${MAX_REFINE_GUIDE.toLocaleString('en')} it keeps.` : null;
  // The prompt as Refine would send it now, from the same code the server sends it with, on a placeholder item, with this toil project's rules.
  const rules: RefineRule[] = sets.state === 'read' ? sets.standards.flatMap((s) => s.rules.map((r) => ({ standard: s.name, rule: r.id, name: r.name, text: r.text }))) : [];
  // Whether it goes on to the plan is switched below, between the steps, and changes this prompt too.
  const { withPlan } = refineOf(task);
  const p = refinePreview(toilProject, { ...next, withPlan }, withPlan, { instructions: task.instructions, rules });
  const preview = `${p.system}\n\n${p.prompt}`;

  return (
    <section className="agent-task__part" aria-labelledby="agent-task-refine" data-refine-settings="">
      <div className="edit-head">
        <h3 id="agent-task-refine">How items are refined</h3>
        <Help topic="refine" />
      </div>
      <div className="refine-holds" data-refine-holds={sets.state === 'read' ? String(sets.standards.length) : sets.state}>
        <h4 className="refine-holds__head">What a ready item holds</h4>
        {sets.state === 'read' && sets.standards.length ? (
          <RuleStrip names={sets.standards.map((s) => s.name)} attrs={{ 'data-refine-rule-sets': '' }} />
        ) : (
        <p className="refine-holds__line">
          {sets.state === 'reading' ? (
            <>
              <Unread /> <span className="note">reading the ticket rules…</span>
            </>
          ) : sets.state === 'failed' ? (
            <span className="failure" role="alert">
              <Unread /> couldn't read the ticket rules: {sets.message}
            </span>
          ) : (
            <span data-refine-rule-sets="">No ticket rules yet: only the five readiness checks.</span>
          )}
        </p>
        )}
        <p className="control-row__group">
          <NavButton href={rulesHref(toilProject)} size="sm" data-refine-to-rules="">
            Ticket rules
          </NavButton>
          <NavButton href={addRuleHref(toilProject)} size="sm" kind="quiet" data-refine-add-rule="">
            Add a rule
          </NavButton>
        </p>
      </div>
      <div className="refine-set">
      <AreaField label="How we like items written" value={guide} onChange={setGuide} rows={4} placeholder="Always name the customer. Keep criteria to five or fewer." hint="In your words. The ticket rules still win." />
      </div>
      <details className="analyze-preview" data-refine-preview="">
        <summary>
          <SummaryChevron />
          The prompt Refine will send
        </summary>
        {/* Where nothing can be saved, the line beside Save already says so; once is enough. */}
        {canSave && (
          <p className="note" data-refine-preview-note="">
            The prompt updates as you edit. Nothing is saved until you press Save.
          </p>
        )}
        <pre className="analyze-preview__text" tabIndex={0} aria-label="The prompt Refine will send">
          {preview}
        </pre>
        <p className="note">Rules 1 to 9 are always sent and can't be changed: the item stays data, every change waits for your Apply, and nothing is invented.</p>
      </details>
      {problem && (
        <p className="failure" role="alert">
          {problem}
        </p>
      )}
      <div className="change-actions">
        <button
          type="button"
          className="btn btn--accent"
          disabled={!canSave || busy || !changed || problem !== null}
          onClick={async () => {
            const after = await onSave(next);
            if (after) setSaved(refineOf(after));
          }}
          data-save-refine=""
        >
          {busy ? 'Saving…' : 'Save how items are refined'}
        </button>
        <span className="note" data-refine-saved="">
          {!canSave ? 'Try a setting to see the prompt change; nothing is saved here.' : changed ? '' : JSON.stringify(fieldsOf(saved)) === JSON.stringify(fieldsOf(DEFAULT_REFINE)) ? 'The defaults.' : 'Saved.'}
        </span>
      </div>
      <OutcomeLine outcome={outcome} />
    </section>
  );
}
