/**
 * A choice shown as pictures (#697), the way the theme picker shows places: a card each, with a picture of what it gives you,
 * its name, and at most one short line. `PictureChoice` is one of several (a radio group: the arrow keys move, one is always
 * chosen); `PictureToggle` is one thing on or off (a checkbox). The one in use has a tick and an edge, and a screen
 * reader hears it from the control itself. The picture is decoration, so
 * everything it shows is in the name or the line too. More than a line goes in an (i).
 * A menu with photographs. The dish still arrives as described in the small print.
 */
import type { ReactNode } from 'react';
import { Checkbox, Radio, RadioGroup } from 'react-aria-components';
import { assetUrl } from '../moments/assets.ts';
import { useTheme } from '../theme-context.ts';
import { CheckIcon } from './icons.tsx';
import './picture-choice.css';

/** A picture from the current theme's own set, by its key in theme.json's `assets`; nothing in a theme that has none. */
export function ThemeArt({ art, size }: { art: string; /** Its longest side, in pixels. */ size?: number }) {
  const src = assetUrl(useTheme(), art);
  return src ? <img className="pic-card__img" src={src} alt="" loading="lazy" decoding="async" style={size ? { maxWidth: size, maxHeight: size } : undefined} /> : null;
}

export interface PictureOption {
  id: string;
  label: string;
  picture: ReactNode;
  /** One short line under the name. */
  line?: ReactNode;
  /** Why it can't be chosen: the line it shows instead, and the card is dimmed. */
  off?: string | undefined;
  /** Attributes for the card itself (`data-…`, `title`). */
  attrs?: Record<string, string | undefined>;
}

/** A name may turn a line after a slash, never inside a word. */
const breakable = (label: string) => label.split(/(?<=\/)/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));

/** The mark in the picture's corner: a tick, or a word where the card is a switch. A screen reader hears it from the control. */
export function Mark({ word, off = false }: { word?: string | undefined; off?: boolean }) {
  return (
    <span className="pic-card__mark" aria-hidden="true" data-word={word ? '' : undefined} data-off={off || undefined}>
      {!off && <CheckIcon size={12} />}
      {word}
    </span>
  );
}

export function PictureChoice({ label, value, onChange, options, small = false, hideLabel = false, disabled = false, className, attrs }: { label: string; value: string | null; onChange: (id: string) => void; options: PictureOption[]; /** For a secondary choice: smaller cards, more to a row. */ small?: boolean; /** The question is already on screen above it. */ hideLabel?: boolean; disabled?: boolean; className?: string; attrs?: Record<string, string> }) {
  return (
    <RadioGroup className={`pic-choice${className ? ` ${className}` : ''}`} aria-label={label} value={value} onChange={onChange} isDisabled={disabled} {...attrs}>
      {!hideLabel && (
        <span className="pic-choice__label" aria-hidden="true">
          {label}
        </span>
      )}
      <div className={`pic-cards${small ? ' pic-cards--small' : ''}`}>
        {options.map((o) => (
          <Radio key={o.id} value={o.id} className="pic-card" isDisabled={o.off !== undefined} data-picture-option={o.id} {...o.attrs}>
            {({ isSelected }) => (
              <>
                <span className="pic-card__art" aria-hidden="true">
                  {o.picture}
                </span>
                {isSelected && <Mark />}
                <span className="pic-card__foot">
                  <span className="pic-card__name">{breakable(o.label)}</span>
                  {(o.off ?? o.line) && <span className="pic-card__line">{o.off ?? o.line}</span>}
                </span>
              </>
            )}
          </Radio>
        ))}
      </div>
    </RadioGroup>
  );
}

/** Several of these go in a `<div className="pic-cards">` (or `pic-cards pic-cards--small`). */
export function PictureToggle({ label, picture, line, on, onChange, disabled = false, words = ['On', 'Off'], describedBy, attrs }: { label: string; picture: ReactNode; line?: ReactNode; on: boolean; onChange: (on: boolean) => void; disabled?: boolean; /** What it says when on, and when off. No second word for one of several to pick from: it gets a tick, and nothing until then. */ words?: [string, string]; describedBy?: string; attrs?: Record<string, string | undefined> }) {
  return (
    <Checkbox className="pic-card" isSelected={on} onChange={onChange} isDisabled={disabled} aria-describedby={describedBy} {...attrs}>
      <span className="pic-card__art" aria-hidden="true">
        {picture}
      </span>
      {(on || words[1]) && <Mark word={words[1] ? words[on ? 0 : 1] : undefined} off={!on} />}
      <span className="pic-card__foot">
        <span className="pic-card__name">{breakable(label)}</span>
        {line && <span className="pic-card__line">{line}</span>}
      </span>
    </Checkbox>
  );
}
