#!/usr/bin/env node
/**
 * Makes everything in site/public/3d/ (#697), from site.py beside it: `node ui/scripts/art/site-build.mjs [--only models|stills]`.
 * `models` writes the live scenes (kit.bin), the numbers the page moves them by (site/src/scripts/stage/models.json), and those
 * scenes' still pictures, drawn by the same three.js light and camera that later move them, so a scene starts without a flicker.
 * `stills` renders the pictures that never move. It needs Blender, cwebp and a Chrome, so it runs on the machine of whoever
 * changes the art, never in CI; what it makes is committed. The art department's sign-off is this command exiting 0.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { findChrome, openBrowser } from '../chrome.mjs';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', '..');
const out = join(ui, '..', 'site', 'public', '3d');
const notes = join(ui, '..', 'site', 'src', 'scripts', 'stage', 'models.json');
const at = process.argv.indexOf('--only');
const only = at > 0 ? process.argv[at + 1].split(',') : ['models', 'stills'];
const raw = mkdtempSync(join(tmpdir(), 'toil-site-art-'));
mkdirSync(out, { recursive: true });
mkdirSync(dirname(notes), { recursive: true });

/** Each live scene: the width and height its stills ship at, and picture name to pose ('' is at rest). */
const LIVE = {
  runner: { w: 480, h: 480, stills: { runner: '', 'runner-open': 'open' } },
  switchboard: { w: 1120, h: 800, stills: { switchboard: '' } },
  gate: { w: 1400, h: 1000, stills: { gate: '', 'gate-stopped': 'stopped', 'gate-passed': 'passed', 'gate-read': 'read' } },
};
const STILLS = [['lost', 640, 400], ...['start', 'use', 'connect', 'agents', 'ui', 'reference'].map((n) => [`docs-${n}`, 352, 352])];

/** Blender leaves 0 behind even when the script threw, so what it printed decides. */
async function blender(...args) {
  const { stdout, stderr } = await run('blender', ['-b', '--factory-startup', '-P', join(here, 'site.py'), '--', ...args], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 28 });
  const bad = /^(Traceback| {2}File ")[\s\S]*/m.exec(stdout + stderr);
  if (bad) throw new Error(bad[0]);
  console.log(stdout.split('\n').filter((l) => /triangles|^bytes/.test(l)).join('\n'));
}
const webp = (name, w, h, q = 82) => run('cwebp', ['-quiet', '-q', String(q), '-alpha_q', '88', '-m', '6', '-sharp_yuv', '-resize', String(w), String(h), join(raw, `${name}.png`), '-o', join(out, `${name}.webp`)]);

/** Runs in Chrome: the site's own studio draws them, so a still and the scene that takes over from it can't differ. */
const PAGE = `
import { openStudio } from '../site/src/scripts/stage/studio.ts';
export function draw(file, poses, live) {
  const studio = openStudio(file), out = {};
  if (!studio) return null;
  for (const [name, { w, h, stills }] of Object.entries(live)) for (const [still, pose] of Object.entries(stills)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: w * 2, height: h * 2 });
    if (!studio.draw(studio.rig(name), pose ? poses[name][pose] : {}, canvas, 1)) return null;
    out[still] = canvas.toDataURL('image/png');
  }
  return JSON.stringify(out);
}`;

async function models() {
  const kit = join(out, 'kit.bin');
  await blender('models', kit, notes);
  const told = JSON.parse(readFileSync(notes, 'utf8'));
  const page3d = { name: 'page', enforce: 'pre', resolveId: (id) => (id.endsWith('art-page') ? join(ui, 'art-page.js') : null), load: (id) => (id === join(ui, 'art-page.js') ? PAGE : null) };
  const bundle = await build({ root: ui, configFile: false, logLevel: 'error', plugins: [page3d], build: { write: false, minify: true, lib: { entry: join(ui, 'art-page'), formats: ['iife'], name: 'Art' } } });
  const browser = await openBrowser(findChrome(), { gpu: true });
  try {
    const page = await browser.newPage();
    await page.goto('about:blank');
    await page.evaluate(`${bundle[0].output[0].code};globalThis.Art=Art;0`);
    const drawn = await page.evaluate(`Art.draw(Uint8Array.from(atob('${readFileSync(kit).toString('base64')}'), (c) => c.charCodeAt(0)).buffer, ${JSON.stringify(told.poses)}, ${JSON.stringify(LIVE)})`);
    if (!drawn) throw new Error('Chrome has no WebGL here, so the live scenes have no still pictures.');
    for (const [name, url] of Object.entries(JSON.parse(drawn))) writeFileSync(join(raw, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
    writeFileSync(notes, `${JSON.stringify(told, null, 1)}\n`);
  } finally {
    await browser.close();
  }
  await Promise.all(Object.values(LIVE).flatMap(({ w, h, stills }) => Object.keys(stills).map((n) => webp(n, w, h, w > 1000 ? 72 : 82))));
}
const stills = () => blender('stills', raw).then(() => Promise.all(STILLS.map(([n, w, h]) => webp(n, w, h))));

try {
  const failed = (await Promise.allSettled(only.map((k) => ({ models, stills })[k]()))).filter((r) => r.status === 'rejected');
  if (failed.length) throw failed[0].reason;
  for (const f of readdirSync(out).sort()) console.log(`${(statSync(join(out, f)).size / 1024).toFixed(1).padStart(7)} KB  ${f}`);
  console.log(`${(gzipSync(readFileSync(join(out, 'kit.bin'))).length / 1024).toFixed(1).padStart(7)} KB  kit.bin, gzipped`);
} finally {
  rmSync(raw, { recursive: true, force: true });
}
