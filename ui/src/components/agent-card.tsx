/**
 * The one way an AI agent is picked (#697), in setup, in Settings and in the start dialog: a card each with its own worker,
 * its name and one line that says where it stands. What an agent still needs is on its card: Install is a button there, and one
 * that can't be picked says why in a few words, with the whole reason behind an (i) that a mouse, a finger and a keyboard all
 * reach, and read out with the choice itself. The look of a card, picked, pointed at or pressed, is picture-choice.css.
 * Three departments had each designed their own form for this. They have been thanked, and given the same form.
 */
import { useId } from 'react';
import { Button, Radio, RadioGroup } from 'react-aria-components';
import type { AssignAdapter } from '../assign/model.ts';
import { CrewMember } from './crew.tsx';
import { InfoTip } from './help.tsx';
import { CheckIcon } from './icons.tsx';
import { Mark } from './picture-choice.tsx';
import './agent-card.css';

export interface AgentCard {
  id: string;
  label: string;
  /** Whose worker stands on it. Null is nobody's, for None or Not now: a worker with no hat, at rest and grey. */
  adapter: AssignAdapter | null;
  /** Where it stands: ready has a tick, new is grey, and fix has its hand up. */
  state?: 'ready' | 'new' | 'fix' | undefined;
  /** The one line under its name. */
  line?: string | undefined;
  /** Why it can't be picked, in a few words: the line it shows instead. */
  off?: string | undefined;
  /** The whole reason, when `off` is short for it. */
  why?: string | undefined;
  /** What it needs is an install: the button on its card. */
  onInstall?: (() => void) | undefined;
  /** `data-…` for the card. */
  attrs?: Record<`data-${string}`, string | undefined>;
}

/** The cards where only agents that can answer now are offered. */
export const readyCards = (agents: ReadonlyArray<{ name: AssignAdapter; label: string }>): AgentCard[] => agents.map((a) => ({ id: a.name, label: a.label, adapter: a.name, state: 'ready', line: 'Ready', attrs: { 'data-agent-choice': a.name } }));

export function AgentCards({ label, hideLabel = false, cards, value, onChange, compact = false, disabled = false, attrs }: { label: string; /** The question is already on screen above it. */ hideLabel?: boolean; cards: readonly AgentCard[]; value: string | null; onChange: (id: string) => void; /** Shorter, for a dialog that asks other things too. */ compact?: boolean; disabled?: boolean; attrs?: Record<`data-${string}`, string> }) {
  const base = useId();
  return (
    <RadioGroup className={`pic-choice agent-tiles${compact ? ' agent-tiles--compact' : ''}`} aria-label={label} value={value} onChange={onChange} isDisabled={disabled} {...attrs}>
      {!hideLabel && (
        <span className="pic-choice__label" aria-hidden="true">
          {label}
        </span>
      )}
      <div className="pic-cards agent-tiles__row">
        {cards.map((c) => {
          const why = c.why ? `${base}-${c.id}` : undefined;
          const line = c.off ?? c.line;
          return (
            <div key={c.id} className="agent-tile" data-state={c.state} data-grey={c.off !== undefined || c.state === 'new' || c.adapter === null || undefined} {...c.attrs}>
              <Radio value={c.id} className="pic-card agent-tile__pick" isDisabled={c.off !== undefined} aria-describedby={why} data-installs={c.onInstall ? '' : undefined}>
                {({ isSelected }) => (
                  <>
                    <span className="pic-card__art" aria-hidden="true">
                      <CrewMember adapter={c.adapter} state={c.state === 'fix' ? 'needs-you' : null} size={compact ? 64 : 96} />
                    </span>
                    {isSelected && <Mark />}
                    <span className="pic-card__foot">
                      <span className="pic-card__name">{c.label}</span>{' '}
                      {line && (
                        <span className="pic-card__line agent-tile__line">
                          {c.state === 'ready' && c.off === undefined && <CheckIcon size={14} />}
                          {line}
                        </span>
                      )}
                    </span>
                  </>
                )}
              </Radio>
              {(why || c.onInstall) && (
                // Arrow keys pressed on these would reach the choice around them and pick another agent.
                <div className="agent-tile__more" onKeyDown={(e) => e.key.startsWith('Arrow') && e.stopPropagation()}>
                  {why && (
                    <>
                      <span id={why} className="sr-only">
                        {c.why}
                      </span>
                      <InfoTip label={c.label} tip={c.why!} placement="bottom end" triggerProps={{ 'data-agent-why': c.id }}>
                        <p>{c.why}</p>
                      </InfoTip>
                    </>
                  )}
                  {c.onInstall && (
                    <Button className="btn btn--accent agent-tile__install" onPress={c.onInstall} aria-label={`Install ${c.label}`} data-install={c.id}>
                      Install
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </RadioGroup>
  );
}
