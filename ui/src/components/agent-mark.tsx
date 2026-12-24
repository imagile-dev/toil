/**
 * The agent mark (principle 11, #657): the one picture on every control that starts an AI agent run, so a person can
 * tell at a glance which buttons hand work to an agent and which only read. It is the agent robot's head, the
 * same model in every theme, so what it means is learned once, in that theme's own materials (#697). Each picture brings
 * its own dark outline and light rim, so it reads on any fill, in light and dark, without taking the button's colour. It is a machine, not a
 * character: no name, no mouth, no moods. When its control is hovered or has the keyboard's focus its lamp lights and its eyes go
 * to the label, once (agent-mark.css, which also holds its sizes).
 * It is decoration: the button's label already says what it does, so the mark is `aria-hidden`, and what the agent
 * reads goes in the control's (i), never beside it.
 * One badge for every agent, issued centrally, so nobody has to fill in a form to recognise one.
 */

import type { CSSProperties } from 'react';
import './agent-mark.css';

/** The mark, before a control's label. It sizes itself by where it stands; `size`, in pixels, is for a place of its own. */
export function AgentMark({ size }: { size?: number }) {
  return <span className="agent-mark" aria-hidden="true" data-agent-mark="" style={size ? ({ '--agent-mark': `${size}px` } as CSSProperties) : undefined} />;
}
