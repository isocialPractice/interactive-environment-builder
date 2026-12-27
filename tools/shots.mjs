#!/usr/bin/env node
/**
 * The site's pictures, taken from the running builder.
 *
 * Every picture in `docs/images/` and the wide one at the top of the README is
 * a photograph of the builder on a real page in a real browser, drawn by a real
 * renderer over the world this repository ships. None of them is drawn by hand,
 * mocked up or touched afterwards, which is the one rule that keeps a
 * screenshot honest: a picture of what the builder used to look like is worse
 * than no picture at all, and the only way to be sure is to take it again.
 *
 *     node tools/shots.mjs                     every picture
 *     node tools/shots.mjs --only explore      one of them
 *     node tools/shots.mjs --browser "<path>"  where Chrome is
 *
 * It serves the repository, opens `tools/shot.html` once per scene - the page
 * that mounts the builder exactly as the demo does and then drives it into one
 * state - and lets the browser take the shot. Run by hand rather than by the
 * suite, for the reason `tools/view-check.mjs` is: it needs a browser, and
 * `npm test` must not.
 *
 * It refuses rather than passing quietly when it cannot find a browser, and
 * says how large each picture came out, because the documentation rule is that
 * no PNG is over 400 KB.
 */

import { spawn } from 'node:child_process';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

/** The browsers this looks for, in the order it tries them, as `view-check.mjs` does. */
const BROWSERS = [
    `${process.env.ProgramFiles ?? 'C:/Program Files'}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)'}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)'}/Microsoft/Edge/Application/msedge.exe`,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];

/**
 * Every picture, by the scene `tools/shot.html` arranges for it.
 *
 * The wide one is the README's and the site home page's, so it is taken at the
 * shape a page shows a banner in; the rest are the docs' own and are taken at
 * the window the builder is drawn in.
 */
export const SHOTS = Object.freeze([
    { scene: 'build',   to: 'docs/images/builder.png',  width: 1600, height: 900,
      what: 'The builder over the sample world, which is the picture at the top of the README and of the site' },
    { scene: 'explore', to: 'docs/images/explore.png',  width: 1280, height: 800,
      what: 'The same world with the tools away, which is explore' },
    { scene: 'panel',   to: 'docs/images/panel.png',    width: 1280, height: 800,
      what: 'The dock, with a tool live that has a panel of its own' },
    { scene: 'picker',  to: 'docs/images/picker.png',   width: 1280, height: 800,
      what: 'The picker, which is the builder\'s first screen' },
    { scene: 'tool',    to: 'docs/images/host-tool.png', width: 1280, height: 800,
      what: 'A tool the demo page made itself, with its cards on the dock' }
]);

/** The largest a picture in the documentation may be, in bytes. */
export const PICTURE_LIMIT = 400 * 1024;

function argumentFor(name, fallback = null) {
    const at = process.argv.indexOf(`--${name}`);
    return at > 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
}

const browser = argumentFor('browser') ?? BROWSERS.find((path) => existsSync(path));
const only = argumentFor('only');
const wait = Number(argumentFor('wait', '60000'));

if (!browser) {
    console.error('No browser found. Pass one with --browser "<path to chrome.exe>".');
    process.exit(1);
}

const wanted = only ? SHOTS.filter((shot) => shot.scene === only) : SHOTS;
if (wanted.length === 0) {
    console.error(`No such scene: ${only}. One of: ${SHOTS.map((shot) => shot.scene).join(', ')}`);
    process.exit(1);
}

// What the page says it arranged, so a picture is never taken of a state
// nobody asked for without the run saying so.
let said = null;
let arranged = null;
const server = await serve({
    port: 0,
    onReport: (report) => {
        said = report;
        // The page is where it was asked to be, so the picture it is holding is
        // let go and the browser's own load finishes - which is when the shot is
        // taken. Nothing here waits on a clock.
        server.release();
        arranged?.();
    }
});
console.log(`browser: ${browser}`);
console.log(`serving: ${server.origin}`);
console.log('');

let failed = false;

/**
 * One run of the browser: the page opened, the scene arranged, and the picture
 * taken when the page says it is ready rather than when a clock says so.
 *
 * Each run has a profile of its own. Launched against a shared one, the second
 * browser finds the first's profile and attaches to it rather than starting:
 * the shot is still taken, by the first, and everything the run was about to
 * ask of the second - the scene, and the report - goes to a page that is not
 * there. The symptom is four runs in five saying nothing at all, which is how
 * this was found.
 */
async function run(name, page, { width, height, to = null }) {
    const profile = resolve(ROOT, `.tmp/shots/${name}`);
    await rm(profile, { recursive: true, force: true });
    await mkdir(profile, { recursive: true });

    said = null;
    const waiting = new Promise((done) => { arranged = done; });

    const child = spawn(browser, [
        '--headless=new',
        `--user-data-dir=${profile}`,
        '--hide-scrollbars',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--enable-unsafe-swiftshader',
        '--use-gl=angle',
        `--window-size=${width},${height}`,
        // A budget rather than a wait: the browser runs the page's clock forward
        // as fast as it can, and the shot is taken when the page has loaded -
        // which the picture the page holds is what decides. The budget is the
        // longest a page that never arranges itself may take before it is
        // photographed anyway. SwiftShader is asked for by name because a
        // headless machine has no GPU and the default is to refuse WebGL rather
        // than fall back.
        `--virtual-time-budget=${wait}`,
        ...(to ? [`--screenshot=${to}`] : []),
        page
    ], { stdio: ['ignore', 'ignore', 'ignore'] });

    // Whichever comes first: the page saying it is arranged, or the browser
    // giving up. A page that says nothing is still photographed, and the run
    // says so rather than passing quietly.
    const finished = new Promise((done) => child.on('exit', done));
    await Promise.race([waiting, finished]);
    await finished;
    return said;
}

/**
 * How much smaller the browser's viewport is than the window it is told to
 * open, which is the black band down two edges of a picture nobody measured.
 *
 * Asked rather than written down, because the answer is the browser's own and
 * changes with its version.
 */
async function measureViewport() {
    const measured = await run('viewport', `${server.origin}/tools/viewport.html`, { width: 1280, height: 800 });
    if (measured?.ok !== true) {
        console.log('viewport: not measured, so the pictures carry whatever edge the browser leaves');
        return { across: 0, down: 0 };
    }
    return { across: 1280 - measured.width, down: 800 - measured.height };
}

const edge = await measureViewport();
console.log(`viewport: the window is ${edge.across} across and ${edge.down} down larger than the page in it`);
console.log('');

for (const shot of wanted) {
    const to = resolve(ROOT, shot.to);
    await mkdir(dirname(to), { recursive: true });

    await run(shot.scene, `${server.origin}/tools/shot.html?scene=${encodeURIComponent(shot.scene)}`, {
        width: shot.width + edge.across,
        height: shot.height + edge.down,
        to
    });

    const size = await stat(to).then((found) => found.size).catch(() => null);
    if (size == null) {
        console.error(`${shot.to}: no picture was written`);
        failed = true;
        continue;
    }

    const over = size > PICTURE_LIMIT;
    if (over) failed = true;
    if (said?.ok !== true) failed = true;
    console.log(`${shot.to.padEnd(28)} ${shot.width}x${shot.height}  ${(size / 1024).toFixed(0)} KB${over ? '  OVER 400 KB' : ''}`);
    console.log(`  ${said == null ? 'the page said nothing' : JSON.stringify(said)}`);
}

await server.close();
await rm(resolve(ROOT, '.tmp/shots'), { recursive: true, force: true });

// The record the documentation is held against, so a page naming a picture that
// was never taken fails in the suite rather than on the site.
const record = resolve(ROOT, 'docs/images/index.json');
await writeFile(record, `${JSON.stringify({
    note: 'Every picture in docs/images/ that is a photograph of the running builder, and the scene tools/shots.mjs drove it into. Written by that tool; never by hand.',
    takenBy: 'tools/shots.mjs',
    pictures: SHOTS.map((shot) => ({ scene: shot.scene, file: shot.to.replace('docs/images/', ''), what: shot.what }))
}, null, 2)}\n`);
console.log('');
console.log(`record:  docs/images/index.json`);

if (failed) {
    console.error('some pictures were not taken, or are larger than a picture in the documentation may be');
    process.exitCode = 1;
}
