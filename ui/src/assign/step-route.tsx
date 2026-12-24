/**
 * How far an agent goes before it stops for the person (the maintainer's call, 2026-12-23): the steps in a row, and
 * between each two a switch that says whether one goes straight on to the next or waits to be looked at first. Every
 * switch starts off, so each step is started by hand until someone says otherwise, and any combination works. The start
 * dialog shows the steps from the one being started and remembers what was chosen for the Toil project; its settings
 * show all four. A switch only decides who presses Start next: what an agent suggests for the ticket, and a commit or a
 * push, wait for a person either way.
 *
 * On a phone the steps run down the page, each switch on a row of its own between the two it joins.
 * A level crossing, except the barrier is down by default and the train is grateful for the rest.
 */

import { ToggleButton } from 'react-aria-components';
import { InfoTip } from '../components/help.tsx';
import { ExternalLink } from '../components/external-link.tsx';
import { ThemeArt } from '../components/picture-choice.tsx';
import { HELP, helpHref } from '../help.ts';
import { usePlain } from '../plain-words.ts';
import { STEPS, modeInfo, stepsNamed, straightOn, type AssignMode, type GoOn, type Handover, type Step } from './model.ts';
import { STEP_ART } from './step-art.ts';
import './step-route.css';

/** What the switches come to, in one sentence: how far it goes, or where it stops. */
export function routeWords(from: Step, goOn: GoOn, name: (m: AssignMode) => string): string {
  const shown = STEPS.slice(STEPS.indexOf(from));
  const stops = shown.slice(0, -1).filter((s) => !goOn[s as Handover]);
  if (!stops.length) return `Goes through to ${name('verify')} without stopping.`;
  if (stops.length === shown.length - 1) return 'Stops for you after each step.';
  return `Stops for you after ${stepsNamed(stops, name)}.`;
}

export function StepRoute({ from, goOn, onChange, toilProject, remembers, off = {}, disabled = false, heading = false, note = null }: { from: Step; goOn: GoOn; onChange: (next: GoOn) => void; toilProject: string; /** Whether a choice is kept for the next run; the sample keeps none. */ remembers: boolean; /** Why a step can't go straight on, by the step that would hand over. */ off?: Partial<Record<Handover, string>>; disabled?: boolean; /** On a page of its own parts, its name is a heading. */ heading?: boolean; /** Said under the row, such as why its switches can't be changed. */ note?: string | null }) {
  const plain = usePlain();
  const name = (m: AssignMode) => modeInfo(m, plain.on).label;
  const shown = STEPS.slice(STEPS.indexOf(from));
  if (shown.length < 2) return null;
  const reached = new Set<Step>([from, ...straightOn(from, goOn)]);
  const what = `A step that goes straight on starts the next one without waiting for you to look. It still stops if the agent has a question or something goes wrong. Changes to the ticket, a commit and a push always wait for you.${remembers ? ` Your choice is kept for ${toilProject}.` : ''}`;
  return (
    <div className="route" role="group" aria-label="When it stops for you" data-step-route={from}>
      <div className="edit-head">
        {heading ? (
          <h3>When it stops for you</h3>
        ) : (
          <span className="agent-label" aria-hidden="true">
            When it stops for you
          </span>
        )}
        <InfoTip label="when it stops for you" tip={what} triggerProps={{ 'data-route-tip': '' }}>
          <p>{what}</p>
          <p>
            <ExternalLink href={helpHref(HELP['straight-on'])}>
              Read more<span className="sr-only"> about going straight on in the docs</span>
            </ExternalLink>
          </p>
        </InfoTip>
      </div>
      <ol className="route__steps">
        {shown.map((s, i) => {
          const before = shown[i - 1] as Handover | undefined;
          const on = before !== undefined && goOn[before];
          return (
            <li key={s} className="route__step" data-route-step={s} data-reached={reached.has(s) || undefined}>
              {before && (
                <ToggleButton className="route__join" isSelected={on} isDisabled={disabled || off[before] !== undefined} onChange={(v) => onChange({ ...goOn, [before]: v })} aria-label={`${on ? 'Straight on' : 'Waits for you'}, ${name(before)} to ${name(s)}`} data-route-join={before}>
                  <svg className="route__sign" viewBox="0 0 24 24" width={22} height={22} aria-hidden="true">
                    {on ? <path d="M4 12h15M13 6l6 6-6 6" /> : <path d="M9 6v12M15 6v12" />}
                  </svg>
                  <span className="route__word" aria-hidden="true">
                    {on ? 'Straight on' : 'Waits for you'}
                  </span>
                </ToggleButton>
              )}
              <span className="route__tile">
                <span className="route__art" aria-hidden="true">
                  <ThemeArt art={STEP_ART[s]} />
                </span>
                <span className="route__name">{name(s)}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="note" role="status" data-route-words="">
        {routeWords(from, goOn, name)}
      </p>
      {note && <p className="note">{note}</p>}
      {shown.map((s) => (off[s as Handover] ? (
        <p key={s} className="note" data-route-off={s}>
          {off[s as Handover]}
        </p>
      ) : null))}
    </div>
  );
}
