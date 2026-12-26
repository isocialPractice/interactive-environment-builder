#!/usr/bin/env node
/**
 * The view layer, checked in a browser.
 *
 * `npm test` drives nineteen of the layer's twenty modules against a
 * standing-in page - see `test/builder.test.js` - and that is most of what the
 * layer does. What it cannot do is the half that needs a real one: the real
 * renderer, a real canvas with a real 2D context, a real pointer event with a
 * real capture, a real stylesheet with a real cascade, and a camera whose
 * projection is the renderer's own rather than a stand-in's.
 *
 * This is that half. It serves the repository, loads a scratch page that makes
 * a real renderer and draws a real world, mounts the builder over it, and works
 * it: open the picker, start a canvas, read every surface off the page, choose a
 * tool by its key and by a click, draw a stroke, step the history back, move the
 * camera by each press the gesture table names, save a world, and dispose -
 * then says whether the page is the page it was found on.
 *
 *     node tools/view-check.mjs
 *     node tools/view-check.mjs --shot .tmp/built.png
 *
 * Run by hand rather than by the suite, for the reason `tools/draw-check.mjs`
 * is: it needs a browser and a network, and `npm test` may need neither. It
 * refuses rather than passing quietly when it cannot find a browser.
 */

import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

/**
 * The browsers this looks for, in the order it tries them. Written with
 * forward slashes, which Windows takes as readily as backslashes and which no
 * shell, heredoc or editor can halve on the way into the file.
 */
const BROWSERS = [
    `${process.env.ProgramFiles ?? 'C:/Program Files'}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)'}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)'}/Microsoft/Edge/Application/msedge.exe`,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];

function argumentFor(name, fallback = null) {
    const at = process.argv.indexOf(`--${name}`);
    return at > 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
}

const browser = argumentFor('browser') ?? BROWSERS.find((path) => existsSync(path));
const world = argumentFor('world', 'highlands');
const shot = resolve(ROOT, argumentFor('shot', '.tmp/view-check.png'));
const wait = Number(argumentFor('wait', '90000'));

if (!browser) {
    console.error('No browser found. Pass one with --browser "<path to chrome.exe>".');
    process.exit(1);
}

await mkdir(dirname(shot), { recursive: true });

let settle;
const reported = new Promise((resolve_) => { settle = resolve_; });
const server = await serve({ port: 0, onReport: settle });
const page = `${server.origin}/tools/view-check.html?world=${encodeURIComponent(world)}`;

console.log(`browser: ${browser}`);
console.log(`page:    ${page}`);

// `--virtual-time-budget` is what makes this wait: the browser runs the page's
// clock forward as fast as it can and exits with the shot once the budget is
// spent or the page goes quiet. SwiftShader is asked for by name because a
// headless machine has no GPU and the default is to refuse WebGL rather than
// fall back.
const child = spawn(browser, [
    '--headless=new',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--window-size=1280,860',
    `--virtual-time-budget=${wait}`,
    `--screenshot=${shot}`,
    page
], { stdio: ['ignore', 'ignore', 'pipe'] });

const noise = [];
child.stderr.on('data', (chunk) => noise.push(String(chunk)));

const finished = new Promise((done) => child.on('exit', done));
const report = await Promise.race([
    reported,
    finished.then(() => reported),
    new Promise((_, no) => setTimeout(() => no(new Error('the page said nothing')), wait + 30000))
]).catch((error) => ({ ok: false, errors: [error.message] }));

// The report is posted from the page and the picture is written when the
// browser closes, so the browser is given its own time to close after the
// report rather than being killed the moment one arrives.
await Promise.race([
    finished,
    new Promise((done) => setTimeout(done, 30000))
]);

child.kill();
await server.close();

console.log('');
console.log(JSON.stringify(report, null, 2));
console.log('');
console.log(`picture: ${shot}`);

if (report?.ok !== true) {
    for (const line of noise.join('').split('\n').filter((l) => /error|fail/i.test(l)).slice(0, 10)) {
        console.error(line);
    }
    console.error('the view check did not pass');
    process.exitCode = 1;
}
