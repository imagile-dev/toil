/** Settings, Appearance shows a line in each theme's voice beside the plain one, so a theme with a voice has one, short enough for its card. */
import { expect, it } from 'vitest';
import { THEMES } from '../src/themes.ts';
import { VOICE_LINE } from '../src/views/settings/Theme.tsx';

it('has a line for every theme with a voice, and none for a theme Toil UI lacks', () => {
  expect(Object.keys(VOICE_LINE).sort()).toEqual(THEMES.filter((t) => t.voice).map((t) => t.name).sort());
  for (const line of Object.values(VOICE_LINE)) expect(line.length).toBeLessThanOrEqual(20);
});
