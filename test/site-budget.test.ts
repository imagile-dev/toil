import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

/**
 * What the site's 3D may weigh (#697). GitHub Pages serves every byte to every
 * phone, so the models and their stills have a ceiling here, not a good
 * intention. Requests for an exception are filed under the ceiling.
 */

const KB = 1024;
const folder = join(import.meta.dirname, '..', 'site', 'public', '3d');
const files = readdirSync(folder).filter((name) => !name.startsWith('.'));
const stills = files.filter((name) => name.endsWith('.webp'));

describe("the site's 3D stays small", () => {
  it('ships one set of models and WebP stills, nothing else', () => {
    expect(stills.length).toBeGreaterThan(0);
    expect(files.filter((name) => !stills.includes(name))).toEqual(['kit.bin']);
  });
  it('sends the models in 260 KB, compressed as Pages sends them', () => {
    expect(gzipSync(readFileSync(join(folder, 'kit.bin'))).length).toBeLessThanOrEqual(260 * KB);
  });
  it('keeps each still under 48 KB, and all of them under 360 KB', () => {
    const sizes = stills.map((name) => ({ name, size: statSync(join(folder, name)).size }));
    expect(sizes.filter(({ size }) => size > 48 * KB)).toEqual([]);
    expect(sizes.reduce((sum, { size }) => sum + size, 0)).toBeLessThanOrEqual(360 * KB);
  });
});
