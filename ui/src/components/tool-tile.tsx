/**
 * The small pictures setup and Connections are read by (#697): `ToolTile`, a chunky key with a tool's one or two letters,
 * `NotNow`, the theme's own worker at rest for a step put off, and `Drawing`, a plain shape for the two kinds of server. A tile is
 * never a vendor's logo and doesn't borrow its colour, so nobody takes it for an endorsement. The palette is fixed, white on
 * each at 4.5:1 or better in every theme (test/tool-tile.test.tsx), and none of it is green, amber or red, which mean a
 * status. All of it is decoration beside the words, hidden from a screen reader.
 * Every vendor was asked for a passport photo. Two letters each was the compromise.
 */
import type { CSSProperties, ReactNode } from 'react';
import { toolName } from '../setup.ts';
import { CrewMember } from './crew.tsx';
import './tool-tile.css';

export const TILE_COLOURS = ['#2a5db0', '#6b3fa8', '#0f6a72', '#9a2f6d', '#465368', '#4a4fb5', '#7a4a2b', '#235a86'] as const;

/** The letters a tool goes by, and its colour's place in the palette, chosen so the tools people link together differ in both. */
const TILES: Record<string, [letters: string, colour: number]> = {
  jira: ['J', 1], github: ['GH', 4], ado: ['AD', 2], bitbucket: ['BB', 6], confluence: ['C', 3], sonarqube: ['SQ', 5], sonar: ['SQ', 5], jenkins: ['JK', 7], openshift: ['OS', 0],
  alation: ['AL', 1], artifactory: ['AR', 2], checkmarx: ['CX', 3], contrast: ['CS', 5], db: ['DB', 6], dynatrace: ['DT', 0], elasticsearch: ['ES', 2], figma: ['F', 1], git: ['G', 4], kibana: ['K', 3], logscale: ['LS', 7],
  ossindex: ['OI', 5], osv: ['OV', 0], saucelabs: ['SL', 6], sde: ['SD', 2], sonatypeiq: ['IQ', 7], splitio: ['S', 1],
};

/** A tool toil learns later still gets a tile: its name's first two letters, and a colour that stays the same every time. */
export function tileOf(area: string): { letters: string; colour: string } {
  const known = TILES[area];
  if (known) return { letters: known[0], colour: TILE_COLOURS[known[1]]! };
  const sum = [...area].reduce((n, c) => n + c.charCodeAt(0), 0);
  return { letters: toolName(area).slice(0, 2).toUpperCase(), colour: TILE_COLOURS[sum % TILE_COLOURS.length]! };
}

export function ToolTile({ area, size = 44 }: { area: string; /** Its side, in pixels. */ size?: number }) {
  const { letters, colour } = tileOf(area);
  return (
    <span className="tool-tile" aria-hidden="true" data-tool-tile={area} style={{ fontSize: size, '--tile': colour } as CSSProperties}>
      <span className="tool-tile__face" style={{ fontSize: letters.length > 1 ? '0.38em' : '0.48em' }}>
        {letters}
      </span>
    </span>
  );
}

/** A few tools together: what linking them looks like. */
export function ToolTiles({ areas, size }: { areas: readonly string[]; size: number }) {
  return (
    <span className="tool-tiles">
      {areas.map((a) => (
        <ToolTile key={a} area={a} size={size} />
      ))}
    </span>
  );
}

/** "Not now", on every step that can wait: nobody's worker, at rest and grey, as the AI agents' own None is. */
export function NotNow({ size = 72 }: { size?: number }) {
  return (
    <span className="not-now">
      <CrewMember adapter={null} size={size} />
    </span>
  );
}

const SHAPES = {
  cloud: <path className="drawing__body" d="M19 48a11 11 0 0 1-1-22 15 15 0 0 1 28-4 13 13 0 0 1 0 26z" />,
  server: (
    <>
      <rect className="drawing__body" x="12" y="10" width="40" height="14" rx="3" />
      <rect className="drawing__body" x="12" y="25" width="40" height="14" rx="3" />
      <rect className="drawing__body" x="12" y="40" width="40" height="14" rx="3" />
      <path className="drawing__line" d="M19 17h2M19 32h2M19 47h2M34 17h11M34 32h11M34 47h11" />
    </>
  ),
} satisfies Record<string, ReactNode>;
export type DrawingName = keyof typeof SHAPES;

export function Drawing({ name, size = 72 }: { name: DrawingName; size?: number }) {
  return (
    <svg className="drawing" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      {SHAPES[name]}
    </svg>
  );
}
