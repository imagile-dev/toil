/**
 * The themes, each a card with its own scene on its own ground, in its own
 * colours (#697), so a person chooses a place rather than a name off a list.
 * A radio group underneath: one is always chosen, the arrow keys move between
 * them, and the chosen one says so in words as well as an outline. The scenes
 * are the splash art each theme already ships, asked for only as they come
 * near the screen, so nobody downloads a farm they never visit. Its colours
 * are the theme's own from its theme.json, in whichever scheme is showing.
 * Office relocation, reduced to a single radio button and no removals firm.
 */

import type { CSSProperties } from 'react';
import { Radio, RadioGroup } from 'react-aria-components';
import { CheckIcon } from '../../components/icons.tsx';
import { assetUrl } from '../../moments/assets.ts';
import { momentsOf } from '../../moments/Moments.tsx';
import { useResolvedScheme, type SchemeChoice } from '../../theme-choice.ts';
import { THEMES, type ThemeManifest } from '../../themes.ts';

type Scheme = keyof ThemeManifest['schemes'];

/** A theme's own colours for its card, under names no stylesheet of the current theme sets. */
const coloursOf = (t: ThemeManifest, scheme: Scheme) => {
  const c = t.schemes[scheme];
  return { '--t-bg': c.bg, '--t-surface': c.surface, '--t-ink': c.ink, '--t-line': c.line, '--t-accent': c.accent, '--t-accent-ink': c.accentInk } as CSSProperties;
};

export function ThemeCards({ value, scheme, onChange }: { value: string; scheme: SchemeChoice; onChange: (name: string) => void }) {
  const showing = useResolvedScheme(scheme);
  return (
    <RadioGroup className="theme-cards" aria-label="Theme" value={value} onChange={onChange} data-theme-cards="">
      {THEMES.map((t) => {
        const scene = assetUrl(t, 'momentSplash') ?? assetUrl(t, momentsOf(t).splash?.art.art) ?? assetUrl(t, 'emptyState');
        const c = t.schemes[showing];
        return (
          <Radio key={t.name} value={t.name} className="theme-card" style={coloursOf(t, showing)} aria-label={t.label} data-theme-card={t.name}>
            {({ isSelected }) => (
              <>
                <span className="theme-card__scene" aria-hidden="true">
                  {scene && <img src={scene} alt="" width={180} height={130} loading="lazy" decoding="async" />}
                </span>
                <span className="theme-card__foot">
                  <span className="theme-card__name">{t.label}</span>
                  {isSelected ? (
                    <span className="theme-card__chosen">
                      <CheckIcon size={12} />
                      In use
                    </span>
                  ) : (
                    <span className="theme-card__colours" aria-hidden="true">
                      {[c.accent, c.ok, c.warn, c.danger].map((colour, i) => (
                        <i key={i} style={{ background: colour }} />
                      ))}
                    </span>
                  )}
                </span>
              </>
            )}
          </Radio>
        );
      })}
    </RadioGroup>
  );
}
