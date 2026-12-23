#!/usr/bin/env node
/**
 * Makes the 3D pictures and models a theme ships (#697), from the Python beside it:
 * `node ui/scripts/art/build.mjs [--theme <name>] [--only <parts>] [--draft <file.png>]`. Crate is the default; every theme has the
 * same parts (scenes, floor, workers, rounds, icons, rides), its own in floors/<theme>.py and sets/<theme>.py. A draft ships nothing: it puts a
 * theme's places, items and one worker's poses on one sheet, on a light and a dark ground, to look at; with `--only scenes` or
 * `--only icons` it is those instead, the icons at 160, 48 and 24 pixels, and with `--only rides` the rides a person can pick (rides.py),
 * full and then in small; with `--only rounds` the crew's poses as it walks round one (rounds.py).
 * `--only agent` draws the agent mark instead, every theme's at once (agent.py): ui/src/agent-robot/<theme>.webp.
 * It needs Blender, cwebp and ffmpeg on PATH and a Chrome, so it runs on the machine of whoever changes the art, never in CI
 * and never on a user's machine; what it makes is committed. The icons' still pictures are drawn by the same three.js code that
 * moves them (src/live-icons/studio.ts), so an icon starts moving without a flicker.
 * Allow two to three working minutes. Expedited processing is available, and is the same two to three minutes.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { build } from 'vite';
import { findChrome, openBrowser } from '../chrome.mjs';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', '..');
const flag = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
const theme = flag('--theme') ?? 'crate';
const draft = flag('--draft');
const out = join(ui, 'themes', theme, 'assets', '3d');
const only = flag('--only')?.split(',') ?? ['scenes', 'floor', 'workers', 'rounds', 'icons', 'rides'];
const raw = mkdtempSync(join(tmpdir(), 'toil-art-'));
mkdirSync(out, { recursive: true });

const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };
/** Blender leaves 0 behind even when the script threw, so what it printed decides. */
async function blender(script, ...args) {
  const { stdout, stderr } = await run('blender', ['-b', '--factory-startup', '-P', join(here, script), '--', ...args], { env, maxBuffer: 1 << 28 });
  const bad = /^Traceback[\s\S]*/m.exec(stdout + stderr);
  if (bad) throw new Error(bad[0]);
}
const webp = (from, name, size, q = 82, edge = 92) => run('cwebp', ['-quiet', '-q', String(q), '-alpha_q', String(edge), '-m', '6', '-sharp_yuv', ...(size ? ['-resize', String(size[0]), String(size[1])] : []), from, '-o', join(out, `${name}.webp`)]);

/** [picture, the width and height it ships at, and its quality and its edge's where they aren't webp()'s own] */
// Realm's passed build is its die, which the opening screen throws at twice the size, with the twenty on it and without;
// and since the app lays the die on that screen, its card in the theme picker is the same scene with the die in it.
const PASSED = theme === 'realm' ? [['event-d20', 288, 288], ['event-d20-blank', 288, 288], ['splash-card', 360, 260, 62, 70]] : [['event-passed', 160, 160]];
const SCENES = [['dock-truck', 960, 480], ['dock-row1', 960, 480], ['dock-row2', 960, 480], ['hero-happy', 300, 320], ['hero-wave', 300, 320], ['hero-worry', 300, 320], ['hero-list', 300, 320], ['splash', 720, 520], ['lost', 640, 400], ['carry', 192, 192], ...['signed', 'failed', 'cleared', 'merged', 'ended'].map((n) => [`event-${n}`, 160, 160]), ...PASSED];
const FLOOR = [...['queue', 'reading', 'building', 'checking', 'you', 'finished'].map((n) => [`station-${n}`, 400, 340]), ...['shut', 'open', 'done'].map((n) => [`item-${n}`, 96, 96])];
const pack = (list) => Promise.all(list.map(([n, w, h, q, edge]) => webp(join(raw, `${n}.png`), n, [w, h], q, edge)));

/** Whoever minds a Toil project's vehicle, walking round it (rounds.py). */
async function rounds() {
  await blender('render.py', raw, 'rounds', theme, ...(draft ? ['draft'] : []));
  const sheet = join(raw, 'sheet-rounds.png');
  await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(raw, 'rounds-%02d.png'), '-vf', 'scale=216:216:flags=lanczos,tile=6x4:color=0x00000000', '-frames:v', '1', '-pix_fmt', 'rgba', sheet]);
  if (draft) await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', sheet, '-filter_complex', GROUNDS(1296, 864), '-frames:v', '1', draft]);
  else await webp(sheet, 'crew-rounds', null, 76, 74);
}

async function worker(agent) {
  await blender('render.py', raw, `worker-${agent}`, theme);
  const sheet = join(raw, `sheet-${agent}.png`);
  await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(raw, `worker-${agent}-%02d.png`), '-vf', 'scale=144:144:flags=lanczos,tile=6x4:color=0x00000000', '-frames:v', '1', '-pix_fmt', 'rgba', sheet]);
  // 24 poses are mostly outline, and at 92 the outline alone was half the file.
  await webp(sheet, `worker-${agent}`, null, 74, 70);
}

/** Draws the still pictures of a file of models in Chrome, as three.js will: each of `strips` is [picture, how, which part of it alone]. */
async function stills(models, strips) {
  const bundle = await build({ root: ui, configFile: false, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' }, build: { write: false, minify: true, lib: { entry: join(here, 'stills.ts'), formats: ['iife'], name: 'Stills' } } });
  const browser = await openBrowser(findChrome(), { gpu: true });
  try {
    const page = await browser.newPage();
    await page.goto('about:blank');
    await page.evaluate(`${bundle[0].output[0].code};globalThis.Stills=Stills;0`);
    for (const [name, set, only] of strips) {
      const url = await page.evaluate(`Stills.strip(Uint8Array.from(atob('${readFileSync(models).toString('base64')}'), (c) => c.charCodeAt(0)).buffer, 160, '${set}', ${only ? `'${only}'` : undefined})`);
      if (!url) throw new Error('Chrome has no WebGL here, so the icons have no still pictures.');
      writeFileSync(join(raw, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
  } finally {
    await browser.close();
  }
}
async function icons(models = join(out, 'icons.bin')) {
  await blender('icons.py', models, theme);
  await stills(models, [['icons', 'icons']]);
  if (!draft) await webp(join(raw, 'icons.png'), 'icons', null, 84);
}

/** The rides (rides.py): each one's empty scene, the two parts of it a person can paint, and all six in small, the same three ways. */
const RIDES = ['train', 'ship', 'airship', 'submarine', 'dragon'];
const COATS = ['paint', 'trim'];
async function rides(models = join(out, 'rides.bin')) {
  await blender('icons.py', models, theme, 'rides');
  await stills(models, [['rides', 'rides'], ...COATS.map((c) => [`rides-${c}`, 'rides', c])]);
  if (draft) return;
  await blender('render.py', raw, 'ride', theme);
  // A coat is seen through a flat colour, which hides what it loses; its edge is what has to be right.
  const coats = COATS.flatMap((c) => ['own', ...RIDES].map((n) => [`ride-${n}-${c}`, 960, 480, 35, 78]));
  await pack([...RIDES.map((n) => [`ride-${n}`, 960, 480, 72, 82]), ...coats]);
  await webp(join(raw, 'rides.png'), 'rides', null, 86);
  await Promise.all(COATS.map((c) => webp(join(raw, `rides-${c}.png`), `rides-${c}`, null, 70, 86)));
}

/** The agent mark: one strip a theme, together beside the app's own pictures and not in the themes' folders, so it is made only when asked for by name. */
async function agent() {
  const to = join(ui, 'src', 'agent-robot');
  await blender('agent.py', raw);
  for (const f of readdirSync(raw).filter((n) => n.startsWith('agent-'))) {
    const file = join(to, `${f.slice('agent-'.length, -'.png'.length)}.webp`);
    await run('cwebp', ['-quiet', '-q', '86', '-alpha_q', '90', '-m', '6', '-sharp_yuv', join(raw, f), '-o', file]);
    console.log(`${(statSync(file).size / 1024).toFixed(1).padStart(7)} KB  src/agent-robot/${f.slice('agent-'.length, -'.png'.length)}.webp`);
  }
}

const jobs = {
  scenes: () => blender('render.py', raw, 'dock,hero,splash,lost,carry,event', theme).then(() => pack(SCENES)),
  floor: () => blender('render.py', raw, 'station,item', theme).then(() => pack(FLOOR)),
  workers: () => Promise.all(['claude', 'codex', 'copilot', 'none'].map(worker)),
  rounds,
  icons: () => icons(),
  rides: () => rides(),
  agent,
};
const GROUNDS = (w, h) => `split[x][y];color=0xe9e4da:s=${w}x${h}[l];color=0x171b23:s=${w}x${h}[d];[l][x]overlay=shortest=1[lx];[d][y]overlay=shortest=1[dy];[lx][dy]vstack=2`;
/** The icons as three.js draws them, big and at the two sizes the screens use; or every scene, the vehicle full. */
async function draftIcons() {
  await icons(join(raw, 'icons.bin'));
  await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(raw, 'icons.png'), '-filter_complex', `[0]format=rgba,split=3[a][b][c];[b]scale=672:48:flags=lanczos,pad=2240:60:0:6:color=0x00000000[m];[c]scale=336:24:flags=lanczos,pad=2240:36:0:6:color=0x00000000[s];[a][m][s]vstack=3,${GROUNDS(2240, 256)}`, '-frames:v', '1', draft]);
}
async function draftRides() {
  await rides(join(raw, 'rides.bin'));
  await blender('render.py', raw, RIDES.map((n) => `ride-${n}`).join(','), theme, 'draft');
  const rows = [1, 2].map((r) => join(out, `dock-row${r}.webp`));
  const inputs = [...RIDES.map((n) => join(raw, `ride-${n}.png`)), ...rows, join(raw, 'rides.png')].flatMap((p) => ['-i', p]);
  const load = (i) => `[${i}]scale=960:480:flags=lanczos,format=rgba[e${i}];[e${i}][r${i}]overlay[f${i}];[f${i}][s${i}]overlay,scale=480:-1:flags=lanczos[c${i}]`;
  const each = (k) => RIDES.map((_, i) => `[${k}${i}]`).join('');
  await run('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', [`[5]split=5${each('r')}`, `[6]split=5${each('s')}`, ...RIDES.map((_, i) => load(i)), `${each('c')}hstack=5[top]`, `[7]format=rgba,split=3[a][b][c]`, `[a]pad=2400:160:color=0x00000000[big]`, `[b]scale=288:48:flags=lanczos,pad=2400:60:0:6:color=0x00000000[m]`, `[c]scale=168:28:flags=lanczos,pad=2400:40:0:6:color=0x00000000[s]`, `[top][big][m][s]vstack=4,${GROUNDS(2400, 500)}`].join(';'), '-frames:v', '1', draft]);
}
async function draftScenes() {
  await blender('render.py', raw, 'dock,hero,splash,lost,carry,event', theme, 'draft');
  const names = SCENES.slice(3).map(([n]) => n);
  const inputs = [...SCENES.slice(0, 3).map(([n]) => n), ...names].flatMap((n) => ['-i', join(raw, `${n}.png`)]);
  const cell = (i) => `[${i}]scale=360:240:force_original_aspect_ratio=decrease:flags=lanczos,pad=360:240:(ow-iw)/2:oh-ih:color=0x00000000,format=rgba`;
  await run('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', [`[0][1]overlay[t]`, `[t][2]overlay,scale=720:360:flags=lanczos,pad=1800:360:color=0x00000000,format=rgba[top]`, ...names.map((_, i) => `${cell(i + 3)}[c${i}]`), ...[0, 1, 2].map((r) => `${[0, 1, 2, 3, 4].map((c) => (names[r * 5 + c] ? `[c${r * 5 + c}]` : '')).join('')}hstack=${Math.min(5, names.length - r * 5)},pad=1800:240:color=0x00000000[r${r}]`), `[top][r0][r1][r2]vstack=4,${GROUNDS(1800, 1080)}`].join(';'), '-frames:v', '1', draft]);
}
/** One sheet: the six places, the three items, then a worker's 24 poses, over both grounds. */
async function sheet() {
  await Promise.all([blender('render.py', raw, 'station,item', theme, 'draft'), blender('render.py', raw, 'worker-claude', theme, 'draft')]);
  const places = FLOOR.map(([n]) => join(raw, `${n}.png`));
  const all = ['-loglevel', 'error', '-y', ...places.flatMap((p) => ['-i', p]), '-i', join(raw, 'worker-claude-%02d.png')];
  const cell = (n, w, h) => `scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${n}:(ow-iw)/2:oh-ih:color=0x00000000,format=rgba`;
  const f = [...places.map((_, i) => `[${i}]${cell(i < 6 ? '300:255' : '200:200', i < 6 ? 300 : 200, i < 6 ? 255 : 200)}[p${i}]`), `[p0][p1][p2][p3][p4][p5]hstack=6[a]`, `[p6][p7][p8]hstack=3,pad=1800:200:color=0x00000000[b]`, `[9]scale=150:150:flags=lanczos,tile=12x2:color=0x00000000,format=rgba[c]`, `[a][b][c]vstack=3,split[x][y]`, `color=0xe9e4da:s=1800x755[l]`, `color=0x171b23:s=1800x755[d]`, `[l][x]overlay=shortest=1[lx]`, `[d][y]overlay=shortest=1[dy]`, `[lx][dy]vstack=2`].join(';');
  await run('ffmpeg', [...all, '-filter_complex', f, '-frames:v', '1', draft]);
}

try {
  if (draft) await (only.length > 1 ? sheet : { scenes: draftScenes, icons: draftIcons, rides: draftRides, rounds }[only[0]] ?? sheet)();
  // Every part is waited for, a failed one included: the folder they draw in goes when this ends.
  const failed = (await Promise.allSettled((draft ? [] : only).map((k) => jobs[k]()))).filter((r) => r.status === 'rejected');
  if (failed.length) throw failed[0].reason;
  let sum = 0;
  for (const f of draft ? [] : readdirSync(out).sort()) {
    const { size } = statSync(join(out, f));
    sum += size;
    console.log(`${(size / 1024).toFixed(1).padStart(7)} KB  ${f}`);
  }
  if (!draft) console.log(`${(sum / 1024).toFixed(1).padStart(7)} KB  in all`);
} finally {
  rmSync(raw, { recursive: true, force: true });
}
