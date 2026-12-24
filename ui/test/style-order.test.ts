/**
 * Both entries load the shared styles last (#697). At equal weight the later rule wins, and depth.css is written to win, so an
 * entry that loads it first ships a different look from the one everybody approved. Two copies of one form, reconciled.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('the order the styles load in', () => {
  it.each(['main.tsx', 'local.tsx'])('src/%s imports app.css then views.css, after every other import', (file) => {
    const source = readFileSync(fileURLToPath(new URL(`../src/${file}`, import.meta.url)), 'utf8');
    const imports = [...source.matchAll(/^import .*?'([^']+)';$/gm)].map((m) => m[1]);
    expect(imports.length).toBeGreaterThan(3);
    expect(imports.slice(-2)).toEqual(['./app.css', './views.css']);
  });
});
