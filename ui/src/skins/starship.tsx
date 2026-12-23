/**
 * Starship's skins (#209): a bridge console. The header gets HUD corner
 * brackets, the agent speaks as the ship's computer, the ship's robot carries
 * a canister while something loads, and looks for a signpost where a list is
 * empty (#267), both in 3D since #697. The art is hidden from screen readers;
 * the words beside it say what it shows.
 * The robot is authorised to carry one canister at a time, pending a second form.
 */

import type { ReactNode } from 'react';
import type { Skins } from '../skins.tsx';
import { useTerm } from '../theme-context.ts';

const art = (file: string) => new URL(`../../themes/starship/assets/${file}`, import.meta.url).href;

/** Four corner brackets, laid over the header and out of the way of everything in it. */
function Corners() {
  return (
    <span className="hud-corners" aria-hidden="true">
      <i className="hud-corner hud-corner--tl" />
      <i className="hud-corner hud-corner--tr" />
      <i className="hud-corner hud-corner--bl" />
      <i className="hud-corner hud-corner--br" />
    </span>
  );
}

function Computer({ children }: { children: ReactNode }) {
  const term = useTerm();
  return (
    <div className="bubble bubble--agent starship-computer">
      <p className="starship-voice">
        <img src={art('computer.svg')} alt="" width={24} height={24} loading="lazy" decoding="async" />
        {term('agent', 'Agent')}
      </p>
      {children}
    </div>
  );
}

export const starshipSkins: Partial<Skins> = {
  Header: ({ children }) => (
    <>
      <Corners />
      {children}
    </>
  ),
  ChatMessage: ({ from, children }) => (from === 'agent' ? <Computer>{children}</Computer> : <div className="bubble bubble--you">{children}</div>),
  EmptyState: ({ message, children }) => (
    <div className="skin-empty skin-empty--art">
      <img src={new URL('../../themes/starship/assets/3d/lost.webp', import.meta.url).href} alt="" width={320} height={200} />
      <p>{message}</p>
      {children}
    </div>
  ),
  Loading: ({ message }) => (
    <div className="skin-loading skin-empty--art starship-carry" role="status">
      <img src={new URL('../../themes/starship/assets/3d/carry.webp', import.meta.url).href} alt="" width={128} height={128} />
      <p>{message}</p>
    </div>
  ),
};
