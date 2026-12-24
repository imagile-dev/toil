// How many themes Toil UI has, in words, counted from its own list, so a theme
// that comes or goes is never miscounted on a page again. The last census was
// taken by hand and is still under appeal.
import { THEMES } from '../../../ui/scripts/showcase.ts';

export const themeCount = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][THEMES.length] ?? String(THEMES.length);
