/**
 * The theme, and how deep it goes (#283), at the top of Settings, Appearance:
 * a card for each theme (theme-cards.tsx), then Light or dark (it lives here
 * and in the command palette, not the header, #507), "Themed wording" (the theme's own microcopy) and
 * "Themed agent voice" (its voice in the agent's prompt), both off by default
 * (#552; the team's copy review, 2026-12-14, turned wording back off), and the font. Each is a
 * picture of what it gives (#697): a window in the theme's own colours, the
 * words themselves, a letter in its own face. All are kept in this browser
 * beside the theme. A theme with no wording or voice of its own leaves that
 * one off and says so on its card. The (i) links the documentation, which says
 * what each changes and what it never changes (#346). A theme's particles follow Motion (Motion.tsx).
 * Two boxes, neither pre-ticked: opting in is a form, and nobody is made to fill one in.
 */

import { useEffect, type CSSProperties } from 'react';
import { Card } from '../../components/layout.tsx';
import { Help, InfoTip } from '../../components/help.tsx';
import { PictureChoice, PictureToggle, ThemeArt } from '../../components/picture-choice.tsx';
import { loadFonts, pairProperties, useFont } from '../../fonts.ts';
import { useTheme, useThemeChoiceContext } from '../../theme-context.ts';
import type { ThemeManifest } from '../../themes.ts';
import { STANDARD, wordFor } from '../../wording.ts';
import { ThemeCards } from './theme-cards.tsx';
import './look.css';

/** A line as each theme's agent would say it, beside the plain one: a taste of the voice in theme.json, which is a prompt and not something to print on a card. */
const PLAIN_LINE = 'One is blocked.';
export const VOICE_LINE: Record<string, string> = {
  crate: 'Pallet in the aisle.',
  harvest: 'A fence is down.',
  starship: 'Hazard ahead.',
  realm: 'A road is broken.',
  sprawl: 'Hit black ICE.',
};

export function ThemeSetting() {
  const theme = useTheme();
  const choice = useThemeChoiceContext();
  const noWording = theme.lexicon === undefined;
  const noVoice = theme.voice === undefined;
  const none = `${theme.label} has none`;
  const wording = choice.wording && !noWording;
  const voice = choice.voice && !noVoice;
  return (
    <Card as="section" className="panel theme-setting" aria-labelledby="theme-setting">
      {/* Each card's sentences are its (i) (#657): the theme's own description, and where to ask for a new one. */}
      <div className="edit-head">
        <h2 id="theme-setting">Theme</h2>
        <InfoTip label={theme.label} tip={theme.description} triggerProps={{ 'data-theme-about': theme.name }}>
          <p>{theme.description}</p>
          <p>To ask for a new theme, send a feature request from Feedback.</p>
        </InfoTip>
      </div>
      <ThemeCards value={theme.name} scheme={choice.scheme} onChange={choice.setTheme} />
      <div className="look-fields">
        <PictureChoice
          label="Light or dark"
          small
          className="look-three"
          value={choice.scheme}
          onChange={(v) => choice.setScheme(v as typeof choice.scheme)}
          options={[
            { id: 'light', label: 'Light', picture: <Window theme={theme} scheme="light" /> },
            { id: 'dark', label: 'Dark', picture: <Window theme={theme} scheme="dark" /> },
            { id: 'system', label: 'System', picture: <Window theme={theme} scheme="system" /> },
          ]}
        />
        <div className="pic-choice" role="group" aria-labelledby="look-words">
          <span className="look-label">
            <span className="pic-choice__label" id="look-words">
              Words
            </span>
            <Help topic="themed-wording" />
          </span>
          <div className="pic-cards pic-cards--small look-two">
            <PictureToggle
              label="Themed wording"
              on={wording}
              onChange={choice.setWording}
              disabled={noWording}
              line={noWording ? none : undefined}
              picture={<Says plain={STANDARD['empty.column']} themed={noWording ? undefined : wordFor(theme.lexicon, true, 'empty.column')} on={wording} />}
            />
            <PictureToggle label="Themed agent voice" on={voice} onChange={choice.setVoice} disabled={noVoice} line={noVoice ? none : undefined} picture={<Says who plain={PLAIN_LINE} themed={noVoice ? undefined : VOICE_LINE[theme.name]} on={voice} />} />
          </div>
        </div>
        <FontSetting />
      </div>
    </Card>
  );
}

/** The plain words and the theme's, each in a bubble, the pair in use filled in. `who` puts the crew beside them: it is the one talking. */
function Says({ plain, themed, on, who = false }: { plain: string; themed: string | undefined; on: boolean; who?: boolean }) {
  return (
    <span className="look-says">
      {who && <ThemeArt art="crewWave" />}
      <span className="look-says__lines">
        <span className="look-bubble" data-used={on ? undefined : ''}>
          {plain}
        </span>
        {themed && (
          <span className="look-bubble" data-used={on ? '' : undefined}>
            {themed}
          </span>
        )}
      </span>
    </span>
  );
}

/** A small window of Toil UI in one of the theme's own schemes, or in both, half and half, for the one that follows the computer. */
function Window({ theme, scheme }: { theme: ThemeManifest; scheme: 'light' | 'dark' | 'system' }) {
  return (
    <svg className="look-window" viewBox="0 0 96 60">
      <WindowIn colours={theme.schemes[scheme === 'dark' ? 'dark' : 'light']} />
      {/* A nested svg cuts what it holds at its own edge, so the dark half needs no clip and no id. */}
      {scheme === 'system' && (
        <svg x="48" width="48" height="60" viewBox="48 0 48 60">
          <WindowIn colours={theme.schemes.dark} />
        </svg>
      )}
    </svg>
  );
}

function WindowIn({ colours: c }: { colours: ThemeManifest['schemes']['light'] }) {
  return (
    <>
      <rect x="1" y="1" width="94" height="58" rx="6" fill={c.bg} stroke={c.muted} strokeWidth="1.5" />
      <path d="M1.75 15V7A5.25 5.25 0 0 1 7 1.75H89A5.25 5.25 0 0 1 94.25 7V15Z" fill={c.surface} />
      <path d="M1.75 15H94.25" stroke={c.line} strokeWidth="1.5" />
      <circle cx="9" cy="8.5" r="2.5" fill={c.accent} />
      <rect x="15" y="7" width="20" height="3" rx="1.5" fill={c.ink} />
      <rect x="9" y="22" width="34" height="29" rx="3" fill={c.raised} stroke={c.line} />
      <rect x="53" y="22" width="34" height="29" rx="3" fill={c.raised} stroke={c.line} />
      {[14, 58].map((x) => (
        <g key={x}>
          <rect x={x} y="28" width="22" height="3" rx="1.5" fill={c.ink} />
          <rect x={x} y="34" width="16" height="3" rx="1.5" fill={c.muted} />
          <rect x={x} y="42" width="12" height="5" rx="2.5" fill={c.accent} />
        </g>
      ))}
    </>
  );
}

/**
 * Font: "The theme's own" first, then the pairings built only from fonts Toil UI
 * already bundles (src/fonts.ts), each a letter in its heading face over a word
 * in its text face. Colour, shape and art stay the theme's.
 */
function FontSetting() {
  const theme = useTheme();
  const font = useFont(theme);
  // The faces the cards show are bundled files; loading them reaches no network.
  useEffect(() => {
    for (const p of font.pairs) loadFonts(p).catch(() => undefined);
  }, [font.pairs]);
  return (
    <PictureChoice
      label="Font"
      small
      className="look-fonts"
      value={font.picked}
      onChange={font.setFont}
      options={font.pairs.map((p) => {
        const faces = pairProperties(theme, p) ?? { '--font-display': theme.fonts.display, '--font-body': theme.fonts.body };
        return {
          id: p.id,
          label: p.label,
          picture: (
            <span className="look-type" style={{ '--look-display': faces['--font-display'], '--look-body': faces['--font-body'] } as CSSProperties}>
              <b>Aa</b>
              <span>42 items</span>
            </span>
          ),
        };
      })}
    />
  );
}
