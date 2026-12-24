/**
 * A tab's own pages (Team's People, Stand-up and What happened; the Backlog's four), at the end of the tabs' row rather than in
 * a second strip under it (principle 11, #697). The shell keeps the place (`PageSectionsPlace`) and the page fills it, so the
 * page that knows its counts still draws them. Where the row has no room for all of them they fold into one button that says
 * which is shown and opens the rest as a menu.
 *
 * The room is worked out from the row and the tabs, never from the place itself, which would change its own answer: a
 * committee that sets the size of the meeting room by who turned up last time.
 */

import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import { usePressedTab, useTabInk } from '../motion.ts';
import { CheckIcon, ChevronDownIcon } from './icons.tsx';
import { NavButton } from './nav-button.tsx';
import { Unread } from './unread.tsx';
import './page-sections.css';

export interface PageSection {
  id: string;
  label: string;
  href: string;
  title?: string;
  /** What it holds: a number, `null` where nobody has read it (a dash), or nothing at all. */
  count?: number | null;
}

/** Where the shell wants them: an element in the tabs' row, `null` until it is on the page, `undefined` with no shell (they are drawn in place). */
export const PageSectionsPlace = createContext<HTMLElement | null | undefined>(undefined);

const Count = ({ n }: { n: number | null | undefined }) => (n === null ? <Unread className="segmented__count" /> : n === undefined ? null : <span className="segmented__count">{n}</span>);

/** Whether the row is too narrow for the tabs and every section side by side. */
function useFolded(place: HTMLElement | null | undefined, track: React.RefObject<HTMLElement | null>, key: string): boolean {
  const [folded, setFolded] = useState(false);
  // How wide the tabs and the sections are side by side, kept from the last time they were, and what the sections said then.
  // The tabs too: folded, they drop their counts, and measured then they would make the room that unfolds the row, which
  // brings the counts back and folds it again, for ever.
  const needs = useRef<{ key: string; width: number } | null>(null);
  useLayoutEffect(() => {
    const row = place?.parentElement;
    if (!place || !row) return;
    if (needs.current?.key !== key && !track.current) return setFolded(false);
    const fit = () => {
      if (track.current) needs.current = { key, width: track.current.scrollWidth + (row.querySelector<HTMLElement>('[data-tab-ink]')?.scrollWidth ?? 0) };
      // A row with no width isn't drawn yet, which says nothing about its room.
      if (!needs.current || !row.clientWidth) return;
      setFolded(needs.current.width + 16 > row.clientWidth);
    };
    fit();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(fit);
    watch.observe(row);
    const tabs = row.querySelector('[data-tab-ink]');
    if (tabs) watch.observe(tabs);
    return () => watch.disconnect();
  }, [place, track, key, folded]);
  return folded;
}

export function PageSections({ name, sections, current }: { /** The tab they belong to. */ name: string; sections: readonly PageSection[]; current: string }) {
  const place = useContext(PageSectionsPlace);
  const track = useRef<HTMLDivElement>(null);
  const key = sections.map((s) => `${s.label} ${s.count}`).join();
  // The one pressed is the chosen one from the press on, as a tab is, while what it holds is still being drawn.
  const [chosen, press] = usePressedTab(current, current);
  const folded = useFolded(place, track, key);
  useTabInk(track, `${chosen}:${key}:${folded}:${Boolean(place)}`);
  const shown = sections.find((s) => s.id === chosen) ?? sections[0]!;
  let drawn: ReactNode;
  if (folded) {
    drawn = (
      <MenuTrigger>
        <Button className="btn btn--secondary page-sections__pick" data-page-sections-pick="">
          <span className="page-sections__of">{name}: </span>
          <span className="page-sections__shown">{shown.label}</span> <Count n={shown.count} />
          <ChevronDownIcon size={14} />
        </Button>
        <Popover className="popover menu-popover" placement="bottom end" offset={6}>
          <Menu className="menu" aria-label={name}>
            {sections.map((s) => (
              <MenuItem key={s.id} id={s.id} href={s.href} className="menu-item page-sections__item" textValue={s.label} data-current={s.id === current || undefined} data-page-section={s.id}>
                <span>
                  {s.label}
                  {s.id === current && <span className="sr-only"> (current)</span>}
                </span>
                <Count n={s.count} />
                <span aria-hidden="true" className="page-sections__check">
                  {s.id === current && <CheckIcon size={14} />}
                </span>
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
    );
  } else {
    drawn = (
      <div className="segmented page-sections" role="group" aria-label={name} ref={track} data-tab-ink="" data-page-sections="">
        {sections.map((s) => (
          <NavButton key={s.id} href={s.href} {...press(s.id)} kind="quiet" size="sm" className="segmented__item" aria-current={s.id === chosen ? 'page' : undefined} title={s.title || undefined} data-page-section={s.id}>
            {s.label}
            {s.count !== undefined && ' '}
            <Count n={s.count} />
          </NavButton>
        ))}
      </div>
    );
  }
  if (place === undefined) return drawn;
  return place && createPortal(drawn, place);
}
