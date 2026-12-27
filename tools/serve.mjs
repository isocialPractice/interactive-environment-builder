#!/usr/bin/env node
/**
 * Serves this repository on http://localhost:8080/ (or the port in `PORT`),
 * with no dependencies, for looking at a page of it locally.
 *
 * Three things beyond a plain static server:
 *
 * - **A folder of its own.** `root` serves somewhere other than this
 *   repository, which is how `test/demo.test.js` serves the site folder the
 *   Pages workflow assembles and asks it for `demo/`.
 * - **A second root.** `--host <folder>` mounts another folder at `/host/`,
 *   read-only, so a page can load this package's drawing and the drawing it
 *   was lifted out of side by side and compare them. Nothing is ever written
 *   to it.
 * - **A report.** A `POST` to `/report` is read, printed, and handed to
 *   whatever is waiting on it, which is how a page running in a headless
 *   browser says what it found.
 * - **A hold.** A `GET` of `/hold` is answered only when the runner lets it go,
 *   which is how `tools/shots.mjs` photographs a page at a moment of its own
 *   choosing: a headless browser takes its picture when the page has loaded, so
 *   a page with an element still loading is a page that has not been
 *   photographed yet. See `release` below.
 *
 *     node tools/serve.mjs
 *     node tools/serve.mjs --host ../some-game
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPOSITORY = fileURLToPath(new URL('../', import.meta.url));

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon'
};

/** A path held inside the folder it is being read from, however it was written. */
function inside(root, path) {
    const base = root.endsWith(sep) ? root : root + sep;
    const file = normalize(join(root, path));
    return file.startsWith(base) ? file : null;
}

/**
 * Starts the server and hands back how to reach it, how to let a held request
 * go, and how to stop it.
 *
 * `onReport` is called with whatever a page posts to `/report`, parsed as JSON
 * where it is JSON and as text where it is not.
 */
export function serve({
    port = Number(process.env.PORT) || 8080, root = REPOSITORY, host = null, onReport = null
} = {}) {
    const first = resolve(root);
    const second = host ? resolve(host) : null;

    // The requests `/hold` is keeping open, and the one pixel each is answered
    // with when it is let go. A page that asks and is never released waits for
    // as long as the browser will, which is what the hold is for.
    const holding = new Set();
    const PIXEL = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
        'base64'
    );

    const server = createServer(async (request, response) => {
        const url = new URL(request.url, 'http://localhost');

        if (request.method === 'GET' && url.pathname === '/hold') {
            holding.add(response);
            request.on('close', () => holding.delete(response));
            return;
        }

        if (request.method === 'POST' && url.pathname === '/report') {
            const chunks = [];
            for await (const chunk of request) chunks.push(chunk);
            const body = Buffer.concat(chunks).toString('utf8');
            let read = body;
            try { read = JSON.parse(body); } catch { /* text, then */ }
            response.writeHead(204).end();
            onReport?.(read);
            return;
        }

        const path = decodeURIComponent(url.pathname);
        const hosted = second && path.startsWith('/host/');
        const from = hosted ? second : first;
        const want = hosted ? path.slice('/host'.length) : path;
        const file = inside(from, want.endsWith('/') ? want + 'index.html' : want);

        if (!file) {
            response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Forbidden');
            return;
        }

        try {
            const body = await readFile(file);
            response.writeHead(200, {
                'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
                'Cache-Control': 'no-store'
            });
            response.end(body);
        } catch {
            response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
        }
    });

    // The port is read back off the server rather than echoed, so `port: 0` -
    // which is how `tools/draw-check.mjs` asks for a free one - reports the
    // port it actually got instead of the nought it asked with.
    return new Promise((ready) => {
        server.listen(port, () => {
            const open = server.address()?.port ?? port;
            ready({
                port: open,
                origin: `http://localhost:${open}`,
                /**
                 * Every held request answered, which lets a page finish loading.
                 * A runner calls it once the page has said it is ready; a page
                 * that never asked for a hold is unaffected.
                 */
                release() {
                    for (const held of holding) {
                        held.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
                        held.end(PIXEL);
                    }
                    holding.clear();
                },
                close: () => new Promise((done) => {
                    for (const held of holding) held.destroy();
                    holding.clear();
                    server.close(done);
                })
            });
        });
    });
}

const runDirectly = process.argv[1]
    && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (runDirectly) {
    const at = process.argv.indexOf('--host');
    const host = at > 0 ? process.argv[at + 1] : null;
    const { origin } = await serve({ host, onReport: (read) => console.log('report:', read) });
    console.log(`Serving the repository at ${origin}/`);
    if (host) console.log(`and ${resolve(host)} at ${origin}/host/`);
}
