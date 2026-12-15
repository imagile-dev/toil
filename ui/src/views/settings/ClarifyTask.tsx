/**
 * How a toil project's items are clarified (principle 13), on its AI agents settings: the formats Clarify writes the
 * story and its acceptance criteria in, the questions the team always asks, a guide for the interview, and whether
 * Clarify goes on to the plan in the same run. Every field starts on the default, which gives a good result alone.
 *
 * Beside the form is the prompt Clarify would send, composed live from the very code the server sends it with, so a
 * person sees what a change does before saving it. The rules part is in it, and isn't a field: a setting changes what
 * the team asks for, never the fences, the writes on a press, or the agent inventing nothing (principle 2). Which ticket
 * rules an item is held to stays with the toil project's ticket rules, one press away.
 *
 * Where nothing can be saved (the sample), the fields still change the preview, and the page says nothing is saved.
 * A form with a carbon copy that shows through as you write, which is more than most forms manage.
 */

import { useState } from 'react';
import { Checkbox } from 'react-aria-components';
import { Help } from '../../components/help.tsx';
import { CheckIcon } from '../../components/icons.tsx';
import { NavButton } from '../../components/nav-button.tsx';
import { SummaryChevron } from '../../components/disclosure.tsx';
import { dateTime } from '../../format.ts';
import {
  CRITERIA_FORMATS,
  DEFAULT_CLARIFY,
  CRITERIA_FORMAT_INFO,
  MAX_ALWAYS,
  MAX_ALWAYS_LINE,
  MAX_CLARIFY_GUIDE,
  STORY_FORMATS,
  STORY_FORMAT_INFO,
  clarifyOf,
  type ClarifySettings,
  type CriteriaFormat,
  type StoryFormat,
  type TaskSettings,
} from '../../assign/model.ts';
import { clarifyPreview } from '../../assign/prompts.ts';
import { AreaField, ChoiceRadios, OutcomeLine, type Outcome } from './parts.tsx';

/** The questions box as lines: one a question, blank lines dropped. */
const linesOf = (text: string) =>
  text
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

/** The settings a person can change, without when they were saved: what a save compares and sends. */
type Fields = Omit<ClarifySettings, 'at'>;
const fieldsOf = (s: ClarifySettings): Fields => ({ story: s.story, criteria: s.criteria, always: s.always, guide: s.guide, withPlan: s.withPlan });

export function ClarifyTask({
  toilProject,
  task,
  canSave,
  busy,
  outcome,
  onSave,
}: {
  toilProject: string;
  task: TaskSettings;
  canSave: boolean;
  busy: boolean;
  outcome: Outcome | null;
  /** Saves the whole of Clarify's settings; resolves to what was saved, or null when it failed. */
  onSave: (next: Fields) => Promise<TaskSettings | null>;
}) {
  const [saved, setSaved] = useState<ClarifySettings>(() => clarifyOf(task));
  const [story, setStory] = useState<StoryFormat>(saved.story);
  const [criteria, setCriteria] = useState<CriteriaFormat>(saved.criteria);
  const [always, setAlways] = useState(saved.always.join('\n'));
  const [guide, setGuide] = useState(saved.guide ?? '');
  const [withPlan, setWithPlan] = useState(saved.withPlan);

  const lines = linesOf(always);
  const next: Fields = { story, criteria, always: lines, guide: guide.trim() || null, withPlan };
  const changed = JSON.stringify(next) !== JSON.stringify(fieldsOf(saved));
  const problem =
    lines.length > MAX_ALWAYS
      ? `That is ${lines.length} questions; a Toil project keeps at most ${MAX_ALWAYS}.`
      : lines.some((l) => l.length > MAX_ALWAYS_LINE)
        ? `A question is at most ${MAX_ALWAYS_LINE} characters.`
        : guide.trim().length > MAX_CLARIFY_GUIDE
          ? `The guide is ${(guide.trim().length - MAX_CLARIFY_GUIDE).toLocaleString('en')} characters over the ${MAX_CLARIFY_GUIDE.toLocaleString('en')} it keeps.`
          : null;
  // The prompt as Clarify would send it now, from the same code the server sends it with, on a placeholder item.
  const p = clarifyPreview(toilProject, { ...next, at: null }, withPlan, { instructions: task.instructions });
  const preview = `${p.system}\n\n${p.prompt}`;

  return (
    <section className="agent-task__part" aria-labelledby="agent-task-clarify" data-clarify-settings="">
      <div className="edit-head">
        <h4 id="agent-task-clarify">How items are clarified</h4>
        <Help topic="clarify" />
      </div>
      <p className="explain">Clarify asks what an item leaves out, then rewrites it. The defaults work as they are.</p>
      <ChoiceRadios
        label="The story"
        field="clarify-story"
        compact
        selected={story}
        options={STORY_FORMATS.map((f) => ({ key: f, label: STORY_FORMAT_INFO[f].label, aside: f === DEFAULT_CLARIFY.story ? 'default' : undefined, note: STORY_FORMAT_INFO[f].does }))}
        onChange={(k) => setStory(k as StoryFormat)}
      />
      <ChoiceRadios
        label="Acceptance criteria"
        field="clarify-criteria"
        compact
        selected={criteria}
        options={CRITERIA_FORMATS.map((f) => ({ key: f, label: CRITERIA_FORMAT_INFO[f].label, aside: f === DEFAULT_CLARIFY.criteria ? 'default' : undefined, note: CRITERIA_FORMAT_INFO[f].does }))}
        onChange={(k) => setCriteria(k as CriteriaFormat)}
      />
      <AreaField label="Questions we always ask" value={always} onChange={setAlways} rows={3} placeholder="Does this need a feature flag?" hint={`One a line, asked whenever the item doesn't already answer it. ${lines.length} of ${MAX_ALWAYS}.`} />
      <AreaField label="How we like items written" value={guide} onChange={setGuide} rows={4} placeholder="Always name the customer. Keep criteria to five or fewer." hint="In your words. The agent follows it; its safety rules still win." />
      <Checkbox className="check" isSelected={withPlan} onChange={setWithPlan} data-clarify-with-plan="">
        <span className="box" aria-hidden="true">
          {withPlan ? <CheckIcon size={14} /> : null}
        </span>
        Also write the build plan
      </Checkbox>
      <p className="note clarify-rules">
        The rewrite follows your ticket rules.{' '}
        <NavButton href="#/settings/rules" size="sm">
          Ticket rules
        </NavButton>
      </p>
      <details className="analyze-preview" data-clarify-preview="">
        <summary>
          <SummaryChevron />
          The prompt Clarify will send
        </summary>
        {/* Where nothing can be saved, the line beside Save already says so; once is enough. */}
        {canSave && (
          <p className="note" data-clarify-preview-note="">
            The prompt updates as you edit. Nothing is saved until you press Save.
          </p>
        )}
        <pre className="analyze-preview__text" tabIndex={0} aria-label="The prompt Clarify will send">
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
            if (after) setSaved(clarifyOf(after));
          }}
          data-save-clarify=""
        >
          {busy ? 'Saving…' : 'Save'}
          <span className="sr-only"> how items are clarified</span>
        </button>
        <span className="note" data-clarify-saved="">
          {!canSave ? 'Try a setting to see the prompt change; nothing is saved here.' : changed ? '' : saved.at ? `Saved ${dateTime(saved.at)}.` : 'The defaults.'}
        </span>
      </div>
      <OutcomeLine outcome={outcome} />
    </section>
  );
}
