/**
 * Sprawl's skins (#412): a terminal in a rain-soaked megacity. The header
 * gets a notched corner, the agent answers in a
 * terminal window whose title bar names it as the netrunner, who carries a
 * locked shard while a view loads and stands at a dead signpost in an empty
 * list, in 3D since #697. The art is made for this theme and hidden from
 * screen readers; the words beside it say what it shows.
 * The corner was cut to spec; the spec was cut from a smaller corner.
 */

import type { ReactNode } from 'react';
import type { Skins } from '../skins.tsx';
import { useTerm } from '../theme-context.ts';

const art = (file: string) => new URL(`../../themes/sprawl/assets/${file}`, import.meta.url).href;

/** The notch, laid over the header and out of the way of everything in it. */
function Notch() {
  return <span className="sprawl-notch" aria-hidden="true" />;
}

function Terminal({ children }: { children: ReactNode }) {
  const term = useTerm();
  return (
    <div className="bubble bubble--agent sprawl-term">
      <p className="sprawl-term__bar">
        <img src={art('netrunner.svg')} alt="" width={20} height={20} loading="lazy" decoding="async" />
        {term('agent', 'Agent')}
      </p>
      <div className="sprawl-term__body">{children}</div>
    </div>
  );
}

export const sprawlSkins: Partial<Skins> = {
  Header: ({ children }) => (
    <>
      <Notch />
      {children}
    </>
  ),
  ChatMessage: ({ from, children }) => (from === 'agent' ? <Terminal>{children}</Terminal> : <div className="bubble bubble--you">{children}</div>),
  EmptyState: ({ message, children }) => (
    <div className="skin-empty skin-empty--art sprawl-art">
      <img src={new URL('../../themes/sprawl/assets/3d/lost.webp', import.meta.url).href} alt="" width={320} height={200} loading="lazy" decoding="async" />
      <p>{message}</p>
      {children}
    </div>
  ),
  Loading: ({ message }) => (
    <div className="skin-loading skin-empty--art sprawl-art sprawl-loading" role="status">
      <img src={new URL('../../themes/sprawl/assets/3d/carry.webp', import.meta.url).href} alt="" width={128} height={128} loading="lazy" decoding="async" />
      <p>{message}</p>
    </div>
  ),
};
