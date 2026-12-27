/**
 * The demo page, and the site folder the Pages workflow builds out of it.
 *
 * The page is the smallest host there can be: a renderer, a scene, a camera,
 * one `drawWorld` and one `mountBuilder`. What can go wrong with it is not that
 * the builder misbehaves - `tools/view-check.mjs` drives the real thing in a
 * browser - but that the page works here and is broken on the site, because
 * something it loads was never copied up, or is reached by an address that only
 * resolves at the root.
 *
 * So the folder is **assembled the way the workflow assembles it**, by reading
 * the workflow's own "Add the demo" step and running the copies it names. A
 * step edited to leave a folder out fails here rather than on the site, and a
 * list written out in this file instead would be a second copy of the step
 * drifting from the first.
 *
 * Then every address is followed: every `import` of every module the page
 * reaches, every file it fetches, every mark and card picture the code names,
 * and the stylesheet the mount links. Each has to be in the folder, and under
 * it - an address climbing out of `demo/` is the failure that only shows on the
 * site, where the page is not at the root.
 *
 * And then it is served and asked for `demo/`, which is where the site puts it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

import { serve } from '../tools/serve.mjs';
import { specifiersOf } from '../tools/check-boundary.mjs';
import { BUILD_TOOLS, BUILDER_ART, toolMark } from '../js/build-tools.js';
import { PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK } from '../js/build-palette.js';
import { LASSO_ART } from '../js/lasso.js';
import { EXTRUDE_ART } from '../js/extrude.js';
import { DEMO_TOOLS } from '../examples/tools/index.js';
import { sculptToolArt, TOOL_FLYOUT_MARK } from '../js/sculpt-tools.js';
import { BUILT_SCULPT_TOOLS } from '../js/environment/sculpt.js';
import { cardThumbnail } from '../js/build-picker.js';
import { BUILDER_ENVIRONMENTS } from '../js/environment/presets.js';
import { readStarterWorlds, starterWorldPath, starterWorldPicture, STARTER_WORLDS_INDEX } from '../js/starter-worlds.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const slash = (p) => p.split(sep).join('/');

const manifest = JSON.parse(read('package.json'));
const page = read('index.html');

/** Where the site puts the demo, which is the one thing the page is not told. */
const UNDER = 'demo';

// --- The folder the workflow assembles ---------------------------------------------

/**
 * The "Add the demo" step of `.github/workflows/pages.yml`, as the lines it
 * runs. Read rather than written out, so the test cannot pass while the step
 * copies something else.
 */
function demoStep() {
    const workflow = read('.github/workflows/pages.yml');
    const step = workflow.match(/\n      - name: Add the demo\n        run: \|\n([\s\S]*?)\n\n/);
    assert.ok(step, 'the Pages workflow has no "Add the demo" step');
    return step[1].split('\n').map((line) => line.trim()).filter(Boolean);
}

/**
 * Those lines, carried out in a scratch folder. Two commands are understood,
 * which are the two the step uses; anything else fails rather than being
 * skipped, because a copy nobody made is exactly what this is here to catch.
 *
 * `cp` is read the way the shell reads it: the last word is the destination,
 * and each source lands under it by its own base name.
 */
function assembleSite(into) {
    for (const line of demoStep()) {
        const words = line.split(/\s+/);
        if (words[0] === 'mkdir') {
            assert.equal(words[1], '-p', `${line}: only \`mkdir -p\` is understood`);
            for (const path of words.slice(2)) mkdirSync(join(into, path), { recursive: true });
            continue;
        }
        assert.equal(words[0], 'cp', `${line}: only \`mkdir\` and \`cp\` are understood`);
        const parts = words.slice(1).filter((word) => word !== '-r');
        const to = parts.pop();
        for (const from of parts) {
            assert.ok(existsSync(join(ROOT, from)), `${line}: ${from} is not in the repository`);
            cpSync(join(ROOT, from), join(into, to, basename(from)), { recursive: true });
        }
    }
}

/**
 * A site assembled once, for every case below, and taken away at the end. The
 * step's own paths begin `_site/`, so the scratch folder stands where the
 * workflow's working directory does and the site is `_site` inside it.
 */
const scratch = mkdtempSync(join(tmpdir(), 'ieb-site-'));
assembleSite(scratch);
const site = join(scratch, '_site');
process.on('exit', () => { try { rmSync(scratch, { recursive: true, force: true }); } catch { /* gone */ } });

const inSite = (path) => existsSync(join(site, path));

// --- Every address the page names ---------------------------------------------------

/** The bare and relative specifiers of the page's own module script. */
function pageImports() {
    const script = page.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1] ?? '';
    assert.ok(script.trim() !== '', 'the page has no module script');
    return [...script.matchAll(/\bfrom\s+'([^']+)'/g)].map((match) => match[1]);
}

/** Everything the page names that a browser would fetch: `src`, `href` and `url()`. */
function pageAddresses() {
    const found = [];
    for (const [, address] of page.matchAll(/(?:src|href)="([^"]+)"/g)) found.push(address);
    for (const [, address] of page.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) found.push(address);
    // A link is not a load. The page writes two - to the examples folder and to
    // the guide, both of which are somewhere else by design - and a check that
    // counted them as things the page fetches would be saying the page reaches
    // another site when all it does is say where to read one. Everything a
    // browser actually goes and gets is still here: every `src`, every `url()`,
    // and the stylesheet's own `href`.
    return found.filter((address) => !pageLinks().includes(address));
}

/** The addresses the page only points at: an anchor's, which nothing fetches. */
function pageLinks() {
    return [...page.matchAll(/<a\s[^>]*href="([^"]+)"/g)].map(([, address]) => address);
}

/**
 * Every module the page's own imports reach, walked. The walk is the boundary
 * checker's own reader, so an `import` written in a shape it does not see would
 * have failed `node tools/check-boundary.mjs` first.
 */
function modulesReached(from) {
    const seen = new Set();
    const walk = (path) => {
        if (seen.has(path)) return;
        seen.add(path);
        for (const { specifier } of specifiersOf(read(path))) {
            if (!specifier.startsWith('.')) continue;
            walk(slash(relative(ROOT, resolve(join(ROOT, dirname(path)), specifier))));
        }
    };
    for (const path of from) walk(path);
    return [...seen].sort();
}

/** Every drawing the builder's code names, as an address under the art folder. */
function artNamed() {
    const named = new Set([
        PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK, LASSO_ART, EXTRUDE_ART, TOOL_FLYOUT_MARK,
        ...BUILD_TOOLS.filter((tool) => !tool.bar).map((tool) => toolMark(tool.id)),
        ...BUILT_SCULPT_TOOLS.map((id) => sculptToolArt(id)),
        ...BUILDER_ENVIRONMENTS.map((environment) => cardThumbnail(environment.id)),
    ]);
    // The lasso's and Extrude's are one panel each, cut by a view of a tile's
    // own box: the file is what is before the `#`.
    return [...named].map((address) => address.split('#')[0]).sort();
}

test('the page is the smallest host there can be, and imports the package rather than its parts', () => {
    const imports = pageImports();
    assert.deepEqual(imports, [
        'three', './js/index.js', './js/environment/index.js', './examples/tools/index.js'
    ], 'the renderer, the builder, the registry and the page\'s own three tiles, and nothing else');

    // The page's own tools are the page's: three tiles that are not the
    // builder's, written out of nothing but what the package publishes. The
    // boundary check is what holds that they reach no path into `js/`.
    assert.ok(page.includes('tools: DEMO_TOOLS'), 'the page hands its own tools to the mount');

    // The claim the plan makes about this page: it writes no handler of the
    // builder's, no element of the builder's and no rule of the builder's.
    assert.ok(!/build-(palette|dock|picker|overlay|help|popup)/.test(page),
        'the page names one of the builder\'s own elements, which the package makes');
    assert.equal(page.includes('addEventListener(\'key'), false, 'the page reads no key: the builder does');
    assert.equal(page.includes('pointer'), false, 'the page reads no pointer: the builder does');
    assert.ok(page.includes('drawWorld(') && page.includes('mountBuilder('), 'one call each');
});

test('the renderer is named at the version the package asks a host for', () => {
    const map = JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
    const wanted = manifest.peerDependencies.three.replace(/^[^\d]*/, '');
    for (const [name, address] of Object.entries(map.imports)) {
        assert.match(address, /^https:\/\//, `${name} is not an address a page with no install can reach`);
        assert.ok(address.includes(`three@${wanted}`),
            `${name} is ${address}, which is not the ${wanted} \`peerDependencies\` asks for`);
    }
    // And nothing else leaves the folder: the renderer is the one thing the
    // page loads from anywhere but beside itself.
    const outside = pageAddresses().filter((address) => /^[a-z]+:|^\/\//i.test(address));
    assert.deepEqual(outside, [], 'the page loads something from another site');
});

test('every address the page writes is relative, so the one page works at the root and under demo/', () => {
    for (const address of [...pageAddresses(), ...pageImports().filter((one) => one.startsWith('.'))]) {
        assert.ok(!address.startsWith('/'), `${address} is absolute, so it would climb out of ${UNDER}/`);
        assert.ok(!address.startsWith('..'), `${address} climbs out of the folder it is served from`);
    }
});

test('every module the page reaches is in the site folder, and under it', () => {
    const entries = pageImports().filter((one) => one.startsWith('.')).map((one) => one.slice('./'.length));
    const reached = modulesReached(entries);
    assert.ok(reached.length > 80, `${reached.length} modules is too few to be the package`);

    const missing = reached.filter((path) => !inSite(join(UNDER, path)));
    assert.deepEqual(missing, [], `the demo folder is missing:\n  ${missing.join('\n  ')}`);
});

test('every drawing the builder names is in the site folder, and the stylesheet with it', () => {
    const art = artNamed();
    assert.ok(art.length > 30, `${art.length} drawings is too few to be the palette`);
    assert.ok(art.every((address) => address.startsWith(`${BUILDER_ART}/`)), 'all of it under the one folder');

    const missing = art.filter((address) => !inSite(join(UNDER, address)));
    assert.deepEqual(missing, [], `the demo folder is missing:\n  ${missing.join('\n  ')}`);

    // The sheet the mount links. Its address is worked out from the module's
    // own, so what is held here is that the file is beside `js/` in the folder
    // the way it is in the repository.
    assert.ok(inSite(join(UNDER, 'css/builder.css')), 'the builder\'s stylesheet is not in the demo folder');
    assert.equal(manifest.exports['./css/builder.css'], './css/builder.css');
});

test('every world the page offers is in the site folder, with its picture', () => {
    assert.ok(inSite(join(UNDER, STARTER_WORLDS_INDEX)), 'the list of shipped worlds is not in the demo folder');
    const list = readStarterWorlds(read(STARTER_WORLDS_INDEX));
    assert.deepEqual(list.problems, [], 'the list this repository ships is refused by its own reader');
    assert.ok(list.worlds.length > 0, 'the repository ships no world for the demo to open');

    for (const world of list.worlds) {
        assert.ok(inSite(join(UNDER, starterWorldPath(world))), `${world.id}: its file is not in the demo folder`);
        assert.ok(inSite(join(UNDER, starterWorldPicture(world))), `${world.id}: its picture is not in the demo folder`);
    }
});

// --- Served, and asked for under demo/ -----------------------------------------------

/**
 * The folder served the way the site serves it. The page answers at `demo/`,
 * the builder's entry loads from it, and every one of the addresses above comes
 * back - which is the half the reading of the folder cannot do, since a file
 * that is there and unreadable is still a broken page.
 */
test('the site answers for the demo, and the builder\'s entry loads from it', async () => {
    const server = await serve({ port: 0, root: site });
    try {
        const get = async (path) => {
            const response = await fetch(`${server.origin}/${path}`);
            return { status: response.status, text: await response.text() };
        };

        const demo = await get(`${UNDER}/`);
        assert.equal(demo.status, 200, `${UNDER}/ does not answer`);
        assert.ok(demo.text.includes('<title>'), `${UNDER}/ did not answer with the page`);
        assert.equal(demo.text, page, 'the page served is the page this repository holds');

        const entry = await get(`${UNDER}/js/index.js`);
        assert.equal(entry.status, 200, 'the builder\'s entry does not load');
        assert.match(entry.text, /export \* from '\.\/entry-parts\.js';/);
        assert.match(entry.text, /export \{ drawWorld \} from '\.\/world-view\.js';/);

        // One of each of the other kinds the page reaches, read back for real.
        for (const path of [
            `${UNDER}/js/entry-parts.js`,
            `${UNDER}/js/environment/index.js`,
            `${UNDER}/css/builder.css`,
            `${UNDER}/${toolMark('select')}`,
            `${UNDER}/${STARTER_WORLDS_INDEX}`,
            `${UNDER}/${starterWorldPath(readStarterWorlds(read(STARTER_WORLDS_INDEX)).worlds[0])}`,
        ]) {
            const got = await get(path);
            assert.equal(got.status, 200, `${path} does not answer`);
            assert.ok(got.text.length > 0, `${path} answers with nothing`);
        }

        // And nothing of the repository that the step did not copy: the site is
        // what is uploaded, so a folder that rode along is a folder published.
        for (const path of ['.support', '.claude', 'test', 'tools', 'host', 'scripts', 'port-map.json']) {
            assert.equal(inSite(join(UNDER, path)), false, `${path} was copied into the demo folder`);
        }
    } finally {
        await server.close();
    }
});

test('the page says which tiles are its own, and where the guide to making one is', () => {
    // Three of the tiles on the live page are nobody's but the page's, and a
    // visitor pressing one should be able to find out how it was made. The
    // links are the one thing on the page that is somewhere else, and they are
    // links rather than loads - see `pageAddresses`.
    const said = page.match(/<p id="ours">([\s\S]*?)<\/p>/);
    assert.ok(said, 'the page writes no line about its own tiles');
    for (const tool of DEMO_TOOLS) {
        assert.ok(said[1].includes(tool.label), `the line does not name ${tool.label}`);
    }
    assert.ok(pageLinks().some((address) => address.includes('examples/tools')), 'and does not link to them');
    assert.ok(pageLinks().some((address) => address.includes('custom-tools')), 'and does not link to the guide');
    assert.ok(pageLinks().every((address) => /^https:\/\//.test(address)),
        'a link is written in full, because the page answers at two addresses');
});
