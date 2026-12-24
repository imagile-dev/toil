// @vitest-environment jsdom
/** The one picture beside an item's title (#697): where its agent's work stands. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Station } from '../src/components/stage.tsx';
import { PLACES } from '../src/pixel/where.ts';
import { ThemeProvider } from '../src/theme-context.ts';
import { themeNamed } from '../src/themes.ts';

afterEach(cleanup);

describe("an item's place on the floor", () => {
  it('is drawn for every place, and is never read out', () => {
    for (const place of PLACES) {
      const { container } = render(<Station place={place} adapter="codex" state="working" />);
      expect(container.querySelector(`[data-place="${place}"]`)?.getAttribute('aria-hidden')).toBe('true');
      cleanup();
    }
  });
});

it('is not there in a theme without the art', () => {
  const { container } = render(
    <ThemeProvider value={{ ...themeNamed('harvest')!, assets: {} }}>
      <Station place="you" adapter="claude" state="needs-you" />
    </ThemeProvider>,
  );
  expect(container.textContent).toBe('');
  expect(container.querySelector('img')).toBeNull();
});
