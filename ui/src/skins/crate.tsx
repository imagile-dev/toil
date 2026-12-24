/**
 * Crate's skins: the crate in its hard hat stands in for an empty
 * state, as it does on the site's 404, and carries a crate of paperwork
 * while a view loads (#267), in 3D since #697. It is always competent; the joke is on the
 * paperwork, never on the person looking at an empty list.
 */

import type { Skins } from '../skins.tsx';

const crate = new URL('../../themes/crate/assets/3d/lost.webp', import.meta.url).href;
const hauling = new URL('../../themes/crate/assets/3d/carry.webp', import.meta.url).href;

// The message carries the meaning, so the picture is decoration to a screen reader.
export const crateSkins: Partial<Skins> = {
  EmptyState: ({ message, children }) => (
    <div className="skin-empty skin-empty--art">
      <img src={crate} alt="" width={320} height={200} />
      <p>{message}</p>
      {children}
    </div>
  ),
  Loading: ({ message }) => (
    <div className="skin-loading skin-empty--art" role="status">
      <img src={hauling} alt="" width={128} height={128} />
      <p>{message}</p>
    </div>
  ),
};
