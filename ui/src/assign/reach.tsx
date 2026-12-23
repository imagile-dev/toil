/**
 * What an agent can reach on this computer, drawn (#697): the picture beside each sentence of the consent screen and of the
 * switches that allow a run. Each is decoration in the theme's own colours: the words beside it are what is agreed to.
 * The picture of the unlimited run was sent back twice for looking too relaxed. It now has an open padlock.
 */
import type { ReactNode } from 'react';

export type Reach = 'commands' | 'folder' | 'network' | 'everything' | 'asks';

const DRAWN: Record<Reach, ReactNode> = {
  commands: (
    <>
      <path className="place__page" d="M6 9h44v38H6z" />
      <path className="place__front" d="M6 9h44v9H6z" />
      <path className="place__clip" d="m13 26 6 5-6 5M24 37h10" />
    </>
  ),
  folder: (
    <>
      <path className="place__back" d="M6 13h17l5 6h22v26H6z" />
      <path className="place__front" d="M6 24h44v22H6z" />
    </>
  ),
  network: (
    <>
      <circle className="place__front" cx="28" cy="28" r="20" />
      <path className="place__clip" d="M8 28h40M28 8c10 9 10 31 0 40M28 8c-10 9-10 31 0 40" />
    </>
  ),
  everything: (
    <>
      <path className="place__clip" d="M18 27V17a9 9 0 0 1 17-4" />
      <path className="place__warn" d="M11 26h34v22H11z" />
      <path className="place__clip" d="M28 34v6" />
    </>
  ),
  asks: (
    <>
      <path className="place__page" d="M6 9h44v29H27L16 48V38H6z" />
      <path className="place__clip" d="M28 16v9M28 31v.5" />
    </>
  ),
};

export function ReachArt({ kind, size = 48 }: { kind: Reach; size?: number }) {
  return (
    <svg className="place" viewBox="0 0 56 56" width={size} height={size} aria-hidden="true" data-reach={kind}>
      {DRAWN[kind]}
    </svg>
  );
}
