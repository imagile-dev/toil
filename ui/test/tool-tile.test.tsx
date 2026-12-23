// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fixtureConfig } from '../src/fixtures/config.ts';
import { TILE_COLOURS, ToolTile, tileOf } from '../src/components/tool-tile.tsx';

/** A tool's tile (src/components/tool-tile.tsx): white letters that can be read on every one of its colours, and a tile for a tool nobody drew one for. */

const channel = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

describe('a tool tile', () => {
  it('reads at 4.5:1 or better, in white, on every colour it can have', () => {
    for (const c of TILE_COLOURS) expect(1.05 / (luminance(c) + 0.05), c).toBeGreaterThanOrEqual(4.5);
  });

  it('has one or two letters and one of those colours for every tool, one without a tile of its own included', async () => {
    const areas = [...(await fixtureConfig().areas()).map((a) => a.name), 'made-up-tool'];
    for (const a of areas) {
      const { letters, colour } = tileOf(a);
      expect(letters, a).toMatch(/^[A-Z0-9][A-Za-z0-9]?$/);
      expect(TILE_COLOURS, a).toContain(colour);
    }
  });

  it('is a picture beside a name, so a screen reader never hears its letters', () => {
    const { container } = render(<ToolTile area="jira" />);
    expect(container.querySelector('[data-tool-tile="jira"]')!.getAttribute('aria-hidden')).toBe('true');
  });
});
