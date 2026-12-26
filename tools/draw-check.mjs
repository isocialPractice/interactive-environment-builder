#!/usr/bin/env node
/**
 * The drawing, checked in a browser.
 *
 * Six modules of the drawing layer name `three`, which a host supplies and
 * this package neither installs nor ships. Nothing in `npm test` can load
 * them, so what `test/drawing.test.js` holds is their text. This is the other
 * half: a real browser, the real modules, `three` from the CDN the host's own
 * page takes it from, and a world actually drawn.
 *
 *     node tools/draw-check.mjs
 *     node tools/draw-check.mjs --host ../some-game
 *     node tools/draw-check.mjs --world broken-country --shot .tmp/drawn.png
 *
 * Given a `--host`, the same world is drawn a second time through that
 * folder's own drawing and the two frames are compared pixel by pixel, which
 * is what says the copy changed nothing about the picture. The folder is
 * served read-only and never written to.
 *
 * Run by hand rather than by the suite, for the reason the art sync tool is:
 * it needs a browser and a network, and `npm test` may need neither. It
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
 * The browsers this looks for, in the order it tries them.
 *
 * Written with forward slashes, which Windows takes as readily as backslashes
 * and which no shell, heredoc or editor can halve on the way into the file.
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
const host = argumentFor('host');
const world = argumentFor('world', 'highlands');
const phase = argumentFor('phase', '0.5');
const shot = resolve(ROOT, argumentFor('shot', '.tmp/draw-check.png'));
const wait = Number(argumentFor('wait', '90000'));

if (!browser) {
    console.error('No browser found. Pass one with --browser "<path to chrome.exe>".');
    process.exit(1);
}
if (host && !existsSync(resolve(host))) {
    console.error(`No folder at ${resolve(host)} to compare against.`);
    process.exit(1);
}

await mkdir(dirname(shot), { recursive: true });

let settle;
const reported = new Promise((resolve_) => { settle = resolve_; });
const server = await serve({ port: 0, host, onReport: settle });
const page = `${server.origin}/tools/draw-check.html?world=${encodeURIComponent(world)}&phase=${phase}`;

console.log(`browser: ${browser}`);
console.log(`page:    ${page}`);
if (host) console.log(`against: ${resolve(host)}`);

// `--virtual-time-budget` is what makes this wait: the browser runs the page's
// clock forward as fast as it can and exits with the shot once the budget is
// spent or the page goes quiet, which is the one way to drive it with no
// debugging protocol client. SwiftShader is asked for by name because a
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
    '--window-size=660,840',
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
// report rather than being killed the moment one arrives - which is a check
// that passes and leaves no picture behind.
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
    console.error('the drawing check did not pass');
    process.exitCode = 1;
}
