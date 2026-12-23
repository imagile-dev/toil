/**
 * Settings (#253, item 4), each page its own address under `#/settings/`:
 * General first (notifications, applying board moves, links to learning content, then a closed
 * Advanced section, which holds Usage: how Toil is used, and what the AI agent's models used,
 * with the Codex rates), Connections, Toil projects, Ticket rules (#657), Appearance (the theme,
 * light or dark, the font and one Motion setting) and AI agent. The title is just
 * "Settings" on every page. Every change to toil's config runs one of toil's
 * own config commands through the local server (src/config.ts), never by
 * editing a file: no tracker is ever written from here. The AI agent page is
 * Toil UI's own setting. In the preview, the pages show sample data and every
 * change is turned off, with a note saying why. A form for the forms, finally
 * approved.
 */

import { useEffect, useRef } from 'react';
import { useTabInk } from '../motion.ts';
import { LiveIcon } from '../live-icons/LiveIcon.tsx';
import type { Icon3D } from '../live-icons/moves.ts';
import type { SettingsPage } from '../App.tsx';
import { AgentSettingsPanel, AgentSettingsPreview, type AgentSettingsPanelProps } from '../agent-settings.tsx';
import type { ConfigApi } from '../config.ts';
import { Failed } from '../components/empty.tsx';
import { Scroller } from '../components/layout.tsx';
import './settings.css';
import { Connections } from './settings/Connections.tsx';
import { ToilProjectSetup } from './settings/ToilProjectSetup.tsx';
import { TicketRules } from './settings/TicketRules.tsx';
import type { ClassifyApi } from '../classify-api.ts';
import type { WorkItem } from '../toil.ts';
import { Advanced, type CacheControl } from './settings/General.tsx';
import { ChartMarksSetting } from './settings/ChartMarks.tsx';
import { MotionSetting } from './settings/Motion.tsx';
import { LearningSetting } from './settings/Learning.tsx';
import { BoardMovesSetting } from './settings/BoardMoves.tsx';
import { NotifySetting } from '../components/notify.tsx';
import { ThemeSetting } from './settings/Theme.tsx';
import { usePlain } from '../plain-words.ts';
import type { ModelUsageApi } from '../server-client.ts';
import type { AssignmentsApi } from '../assign/model.ts';

/**
 * Where a link lands on a page that isn't a named thing (#416): the add-connection form, or the
 * create-toil-project form. A connection or toil project name can't start with `+`, so these never collide with one.
 */
export const ADD_CONNECTION_HREF = '#/settings/connections/+add';
export const CREATE_TOIL_PROJECT_HREF = '#/new-project';

/** Each page's 3D icon, in a theme that has them (#697). */
const PAGE_ART: Record<SettingsPage, Icon3D> = { general: 'bell', connections: 'plug', projects: 'projects', rules: 'rules', appearance: 'paint', agent: 'agent' };

export const SETTINGS_PAGES: Array<{ page: SettingsPage; label: string; plain?: { label: string } }> = [
  { page: 'general', label: 'General' },
  { page: 'connections', label: 'Connections', plain: { label: 'Connections' } },
  { page: 'projects', label: 'Toil projects', plain: { label: 'Toil projects' } },
  { page: 'rules', label: 'Ticket rules' },
  { page: 'appearance', label: 'Appearance' },
  { page: 'agent', label: 'AI agent' },
];

export function Settings({ page, at = [], config, agent, modelUsage = null, cache, classify, loadItems, assignments = null }: { page: SettingsPage; at?: string[]; config: ConfigApi | null; agent?: AgentSettingsPanelProps; modelUsage?: ModelUsageApi | null; cache?: CacheControl; classify?: ClassifyApi | undefined; loadItems?: ((toilProject: string) => Promise<WorkItem[]>) | undefined; /** A toil project's agent settings (#697) are Toil UI's own, read and saved through the assignments API. */ assignments?: AssignmentsApi | null }) {
  const form = at[0] === '+add' || at[0] === '+new';
  const plain = usePlain();
  // On a narrow screen the tabs scroll sideways, so the open one is brought into view: only sideways, never the page.
  const tabs = useRef<HTMLElement>(null);
  const row = useRef<HTMLUListElement>(null);
  useTabInk(row, page);
  useEffect(() => {
    const show = () => {
      const tab = tabs.current?.querySelector<HTMLElement>('[aria-current="page"]');
      const scroller = tab?.closest<HTMLElement>('[data-scroller]');
      if (!tab || !scroller) return;
      const [t, s] = [tab.getBoundingClientRect(), scroller.getBoundingClientRect()];
      scroller.scrollLeft += t.left + t.width / 2 - (s.left + s.width / 2);
    };
    show();
    // Once more when the theme's font is in, which makes every tab a little wider.
    void document.fonts?.ready.then(show);
  }, [page]);
  const shown = (p: (typeof SETTINGS_PAGES)[number]) => ({ label: plain.on && p.plain ? p.plain.label : p.label });
  return (
    <>
      <div className="view-head">
        {/* No eyebrow saying "Settings" over "Settings", no lede per tab repeating its cards' titles (#657), and no (i) on the heading either (#709): each card's own (i) defines the terms that need it. */}
        {/* No button to the setup wizard here either: it has one way in from the first-run checklist and the palette, and Settings is where each part is changed afterwards. */}
        <div className="view-head__row">
          <span className="control-row__group">
            <h1 tabIndex={-1}>Settings</h1>
          </span>
        </div>
      </div>
      {/* One line at any width (#657): where they don't fit, the row stops at whole tabs with an arrow at each edge that has more. */}
      <nav className="subnav" aria-label="Settings pages" ref={tabs}>
        <Scroller label="Settings tabs" tabs>
        <ul ref={row} data-tab-ink="">
          {SETTINGS_PAGES.map((p) => (
            <li key={p.page}>
              <a className="subnav__tab" href={`#/settings/${p.page}`} aria-current={p.page === page ? 'page' : undefined} title={plain.on && p.plain && p.plain.label !== p.label ? plain.title(p.label) : undefined}>
                <LiveIcon name={PAGE_ART[p.page]} size={28} on={p.page === page} className="tab-art" />
                {shown(p).label}
              </a>
            </li>
          ))}
        </ul>
        </Scroller>
      </nav>
      {config?.disabled && page !== 'agent' && page !== 'appearance' && page !== 'general' && (
        <p className="config-off">
          <strong>Changes are turned off.</strong> {config.disabled}
        </p>
      )}
      {/* One card per subject, two across where there is room (settings.css): the page itself is no box, so no card is a box in a box. */}
      <div className="settings-body" data-settings-body="" data-page={page}>
      {page === 'appearance' ? (
        <>
          <ThemeSetting />
          <MotionSetting />
          <ChartMarksSetting />
          <p className="note" data-saved-here="">Saved in this browser only.</p>
        </>
      ) : page === 'agent' ? (
        agent ? <AgentSettingsPanel {...agent} /> : <AgentSettingsPreview />
      ) : page === 'general' ? (
        <>
          <NotifySetting />
          <BoardMovesSetting />
          <LearningSetting />
          <p className="note" data-saved-here="">Saved in this browser only.</p>
          <Advanced config={config} cache={cache} modelUsage={modelUsage} usage={at[0] === 'usage' ? (at[1] === 'rates' ? 'rates' : 'open') : null} />
        </>
      ) : !config ? (
        <Failed message="This app can't change settings here, so there is nothing to show." fix="Open Toil UI from the computer it runs on to change them." />
      ) : page === 'connections' ? (
        <Connections config={config} {...(form ? { toForm: true } : at[0] ? { at: at[0] } : {})} />
      ) : page === 'rules' ? (
        <TicketRules config={config} at={at} />
      ) : page === 'projects' ? (
        <ToilProjectSetup config={config} classify={classify} loadItems={loadItems} assignments={assignments} {...(form ? { toForm: true } : at[0] ? { at: { toilProject: at[0], section: at[1] ?? null } } : {})} />
      ) : null}
      </div>
    </>
  );
}
