/**
 * Never a stripe of colour along one side of anything, in Toil UI, its themes or the website (principle 11, #697): what is
 * active has an outline all the way round. This reads the stylesheets, so a stripe is caught wherever it is written: a border
 * on one side, a shadow pushed in from one edge, or a thin bar drawn with ::before or ::after.
 *
 * A plain hairline that parts two things is not a stripe, and neither is a card's own flat shadow below it. The form for
 * requesting an exemption is a list of three, each with its reason, and is not accepting new entries.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');

/** Drawings, not marks on a surface: the selector says which. */
const DRAWN: ReadonlyArray<[RegExp, string]> = [
  [/\.key-swatch/, "a chart legend's sample of the line it names"],
  [/\.aging-bar > i/, 'the tick on a gauge that says where the limit is'],
  [/(\.ag-|\.dx-step|__join|\.pm-story__bubble)/, "a diagram's arrow, or a speech bubble's tail"],
];

/** A one-pixel line is a divider unless it is in a colour that means something. */
const TONE = /var\(--(?!(?:line|edge|edge-strong|muted|t-line|color-line|color-line-strong)\))/;
const COLOUR = /var\(--|#[0-9a-f]{3,8}|rgb|hsl|color-mix/i;
const px = (v: string) => (v.endsWith('rem') || v.endsWith('em') ? parseFloat(v) * 16 : parseFloat(v));

/** The stripes in one stylesheet, as `selector { declaration }`. */
export function stripes(css: string): string[] {
  const found: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, before, body] of text.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const selector = before!.split(';').at(-1)!.trim().replace(/\s+/g, ' ');
    if (DRAWN.some(([re]) => re.test(selector))) continue;
    const say = (d: string) => found.push(`${selector} { ${d.trim().replace(/\s+/g, ' ')} }`);
    const declared = body!.split(';').map((d) => d.trim());
    for (const d of declared) {
      const [prop = '', ...rest] = d.split(':');
      const value = rest.join(':').trim();
      // The flat side under a raised thing is a shadow while it is neutral; in a colour it is a stripe along its foot.
      if (/^--under$/.test(prop.trim()) && /--(?!ink\b|bg\b|surface\b)[\w-]+/.test(value.replace(/^var\(--under\)$/, ''))) say(d);
      if (/^border-(?:left|right|top|bottom|(?:inline|block)-(?:start|end))(?:-color)?$/.test(prop.trim())) {
        const wide = Number(/(?:^|\s)([\d.]+)px/.exec(value)?.[1] ?? 1) > 1;
        if ((wide ? COLOUR : TONE).test(value) && !/transparent/.test(value)) say(d);
      }
      // A shadow pushed in from one edge, in a colour: `inset 0 -3px 0 var(--accent)`. White or black light on a solid thing is shading.
      if (/shadow$|^--/.test(prop.trim())) for (const [whole, x, y, blur, colour] of value.matchAll(/inset\s+(-?[\d.]+(?:px|r?em)?)\s+(-?[\d.]+(?:px|r?em)?)\s+(-?[\d.]+(?:px|r?em)?)\s+(var\(--[\w-]+\)|#\w+)/g)) if ((px(x!) !== 0) !== (px(y!) !== 0) && px(blur!) === 0 && !/--(?:ink|under)\b/.test(colour!)) say(`${prop}: ${whole}`);
    }
    // A thin bar drawn on a pseudo-element, pinned to an edge.
    const get = (p: RegExp) => declared.find((d) => p.test(d));
    const thin = get(/^(?:height|width|block-size|inline-size):\s*(?:[1-5](?:\.\d+)?px|0?\.[0-2]\d*rem)$/);
    if (/::(?:before|after)/.test(selector) && thin && get(/^background(?:-color)?:.*var\(--(?!line|edge|color-line)/)) say(thin);
  }
  return found;
}

describe('a stripe of colour along one side', () => {
  it('is what this looks for, and a full outline, a hairline or a flat shadow is not', () => {
    expect(stripes('.a { border-left: 3px solid var(--warn); }')).toHaveLength(1);
    expect(stripes('.a { border-bottom-color: var(--accent); }')).toHaveLength(1);
    expect(stripes('.a { --under: color-mix(in srgb, var(--accent) 30%, var(--bg)); }')).toHaveLength(1);
    expect(stripes('@media (x) { .a[aria-current] { box-shadow: inset 0 -3px 0 var(--accent); } }')).toHaveLength(1);
    expect(stripes('.a::after { content: ""; bottom: 0; height: 2px; background: var(--accent); }')).toHaveLength(1);
    expect(stripes('.a { border: 2px solid var(--accent); } .b { border-top: 1px solid var(--line); } .c { box-shadow: 0 3px 0 var(--under); } .d { box-shadow: inset 0 0 0 2px var(--accent); }')).toEqual([]);
  });

  it('is nowhere in Toil UI, its themes or the website', () => {
    const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'ui/src', 'ui/themes', 'site/src'], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter((f) => /\.(?:css|astro)$/.test(f));
    expect(files.length).toBeGreaterThan(50);
    const found = files.flatMap((f) => {
      const text = readFileSync(join(ROOT, f), 'utf8');
      const css = f.endsWith('.astro') ? [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n') : text;
      return stripes(css).map((s) => `${f}: ${s}`);
    });
    expect(found).toEqual([]);
  });
});
