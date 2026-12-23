/**
 * What every section of the Backlog opens with: one plain sentence saying where it stands, one button for the next
 * useful thing, and the rest of what can be done in one menu beside it (principle 11). Under the sentence, at most one
 * quiet note, then what the last press came to. It keeps its place whatever it says, so nothing under it jumps as the
 * sentence changes. The menu's items say what they do in a line of their own, since a menu has no room for a tooltip and
 * no patience for one. Beside them stands one picture from the theme, saying at a glance what the sentence says in words.
 * An executive summary that is the length executives read.
 */

import { createContext, useContext, type ReactNode } from 'react';
import { Button, Menu, MenuItem, MenuTrigger, Popover, Text } from 'react-aria-components';
import { AgentMark } from './agent-mark.tsx';
import { ChevronDownIcon } from './icons.tsx';
import { LiveIcon } from '../live-icons/LiveIcon.tsx';
import type { Icon3D } from '../live-icons/moves.ts';

/** The picture for every lead inside, for a section whose own page has no reason to know it has one. */
export const LeadPicture = createContext<Icon3D | null>(null);
/** What every section's lead says and offers alike, so the tab needs no heading row of its own: when the records were read, and the way to the board. */
export const LeadShared = createContext<{ source: ReactNode; way: ReactNode } | null>(null);

export function BacklogLead({
  label,
  line,
  note,
  help,
  action,
  menu,
  held = false,
  picture,
  children,
}: {
  /** The region's name, for a screen reader. */
  label: string;
  line: ReactNode;
  note?: ReactNode;
  help?: ReactNode;
  action?: ReactNode;
  menu?: ReactNode;
  /** Something else has the actions for now (the bar for picked items): they go out of sight, and their place is kept. */
  held?: boolean;
  /** What the sentence looks like. Decoration, so never the only place anything is said. */
  picture?: Icon3D;
  /** What the last press came to, and anything else under the sentence. */
  children?: ReactNode;
}) {
  const around = useContext(LeadPicture);
  const icon = picture ?? around;
  const shared = useContext(LeadShared);
  return (
    <section className="backlog-lead" aria-label={label} data-backlog-lead="" data-icon-host="">
      {icon && <LiveIcon name={icon} size={88} className="backlog-lead__picture" />}
      <div className="backlog-lead__words">
        <p className="backlog-lead__line" aria-live="polite">
          <span data-lead-line="">{line}</span>
          {help}
        </p>
        {note && (
          <p className="note backlog-lead__note" data-lead-note="">
            {note}
          </p>
        )}
        {shared && <p className="note backlog-lead__source">{shared.source}</p>}
      </div>
      {(action || menu || shared) && (
        <div className="backlog-lead__actions" data-held={held || undefined}>
          {action}
          {menu}
          {shared && <span className="backlog-lead__way">{shared.way}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export interface LeadMenuItem {
  id: string;
  label: string;
  /** One short line under the label: what pressing it does. */
  detail?: string;
  /** It starts an AI agent, so it carries the agent mark. */
  agent?: boolean;
  /** Where it goes, for one that is a step to another page. */
  href?: string;
  disabled?: boolean;
}

/** The menu beside a lead's button: every other step, in words. Nothing where there is no other. */
export function LeadMenu({ name, items, onAction }: { name: string; items: LeadMenuItem[]; onAction: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <MenuTrigger>
      <Button className="btn btn--secondary" aria-label={`Other steps for ${name}`} data-lead-menu="">
        Other steps
        <ChevronDownIcon size={14} />
      </Button>
      <Popover className="popover" placement="bottom end">
        <Menu className="menu lead-menu" aria-label={`Other steps for ${name}`} onAction={(k) => onAction(String(k))} disabledKeys={items.filter((i) => i.disabled).map((i) => i.id)}>
          {items.map((i) => (
            <MenuItem key={i.id} id={i.id} className="menu-item lead-menu__item" textValue={i.label} {...(i.href ? { href: i.href } : {})} data-lead-item={i.id}>
              {/* Both lines are the item's name: what is read out holds every word on it (WCAG 2.5.3). */}
              <Text slot="label" className="lead-menu__text">
                <span className="lead-menu__label">
                  {i.agent && <AgentMark />}
                  {i.label}
                </span>
                {i.detail && <span className="note lead-menu__detail"> {i.detail}</span>}
              </Text>
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
