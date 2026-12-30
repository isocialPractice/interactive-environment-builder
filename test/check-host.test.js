import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
    LEFTOVER_KINDS,
    PACKAGE,
    PORT_MAP,
    checkHost,
    importMapOf,
    methodRuns,
    report,
    versionIn,
} from '../host/check-host.mjs';
import { writeHostTree } from './fixtures/host-trees.js';

/**
 * Each of the two games written out, read, and taken away again. They are
 * written rather than kept as files for the reason `host-trees.js` gives.
 */
function readingOf(which) {
    const folder = writeHostTree(which);
    try {
        return checkHost(folder);
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
}

/*
 * The switch a game makes when it stops carrying the builder and starts
 * depending on it is six commits, and the one thing none of them can prove is
 * that nothing was left behind. A deleted module still imported, a method
 * lifted out and left in a second copy, a panel's id still styled by a page
 * that no longer makes it: each of those loads, runs and says nothing.
 *
 * `check-host` is the reading that says it. These two fixtures are a game on
 * either side of the switch, cut down to one file for each of the six things
 * the reading looks for - `host-before` holding every one of them, `host-after`
 * holding none. They stand in for the copy of the simulator the switch was
 * rehearsed on, which was deleted when the rehearsal ended: a test that needed
 * that copy could only be run once, and this one is run by every suite from
 * here on, in this repository and in any game that imports `./check-host`.
 */

test('a game that still carries the builder is read as carrying it', () => {
    const found = readingOf('before');
    assert.equal(found.clean, false);
    for (const kind of Object.keys(LEFTOVER_KINDS)) {
        assert.ok(found.counts[kind] > 0, `nothing read as \`${kind}\`:\n${report(found)}`);
    }
    const paths = found.leftovers.map((one) => one.path);
    assert.ok(paths.includes('js/build-mode.js'), 'the editor module it kept a copy of');
    assert.ok(paths.includes('js/environment/elements.js'), 'and the runtime module under it');
    assert.ok(paths.includes('js/main.js#restoreAssets'), 'a method the package carries now');
    assert.ok(paths.includes('js/aircraft.js'), 'an import that still reaches a removed module');
    assert.ok(paths.includes('index.html#build-palette'), "a panel's id still in the page");
    assert.ok(paths.includes('js/units.js#altitudeTo'), 'a name still written rather than passed on');
});

test('a game that finished the switch is read as having nothing left', () => {
    const found = readingOf('after');
    assert.deepEqual(found.leftovers, [], report(found));
    assert.equal(found.clean, true);
    assert.deepEqual(found.counts, {});
});

/**
 * An import written across lines, which is how every import of more than two or
 * three names is written and how all twenty of the simulator's imports of
 * removed modules are written. The reading had been taken a line at a time, so
 * an `import` at the head of a list and a `from` at its foot were two lines with
 * no specifier on either, and `import-of-removed` found none of them.
 */
test('an import written across lines is still an import of a removed module', () => {
    const folder = writeHostTree('after');
    try {
        writeFileSync(
            join(folder, 'js', 'cockpit.js'),
            [
                '// Every shape an import can be written in, two of them reaching a module',
                '// the port map removes.',
                "import { mountBuilder } from '@isocialpractice/interactive-environment-builder';",
                'import {',
                '    BUILD_MODE,',
                '    // with a comment in the list, which is where a game writes one',
                '    MODE_NAMES',
                "} from './build-mode.js';",
                'export {',
                '    BUILD_MODE as MODE',
                "} from './build-mode.js';",
                '',
                'export const used = [mountBuilder, BUILD_MODE, MODE_NAMES];',
                '',
            ].join('\n'),
        );

        const found = checkHost(folder);
        const reached = found.leftovers.filter((one) => one.kind === 'import-of-removed');
        assert.deepEqual(
            reached.map((one) => [one.path, one.line, one.detail]),
            [
                ['js/cockpit.js', 4, './build-mode.js'],
                ['js/cockpit.js', 9, './build-mode.js'],
            ],
            'both of them, each at the line its own statement begins on',
        );
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

test('and a specifier is never read across the end of a statement', () => {
    const folder = writeHostTree('after');
    try {
        // The first statement names nothing of a path, so a reader matching from
        // its `import` to the next quoted string would take the second
        // statement's specifier and report it against the wrong line - or, where
        // the second named the package, report a leftover that is not there.
        writeFileSync(
            join(folder, 'js', 'cockpit.js'),
            [
                'import defaultExport, * as everything from',
                "    '@isocialpractice/interactive-environment-builder';",
                "import { Weather } from '@isocialpractice/interactive-environment-builder/drawing';",
                '',
                'export const used = [defaultExport, everything, Weather];',
                '',
            ].join('\n'),
        );

        assert.deepEqual(checkHost(folder).leftovers, [], 'nothing here reaches a removed module');
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

/**
 * And the reading is safe to run anywhere, which is what lets a game keep it in
 * its suite for good: a folder that never carried the builder has nothing of it
 * to find, so it comes back clean rather than coming back with a list of files
 * it never had.
 */
test('a folder that never carried the builder comes back clean', () => {
    const folder = mkdtempSync(join(tmpdir(), 'ieb-host-'));
    try {
        assert.deepEqual(checkHost(folder).leftovers, []);
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

test('the report says what it found, and says so when it found nothing', () => {
    assert.match(report(readingOf('after')), /^Nothing of the builder is left in /);
    const dirty = report(readingOf('before'));
    assert.match(dirty, /^13 left in /);
    assert.match(dirty, /moved-method {2}js\/main\.js#restoreAssets:\d+/);
});

/**
 * And a file the map marks `rewire` is reported in neither tree, however much
 * of its own it holds.
 *
 * `rewire` says the file stays and calls the package instead of carrying a copy
 * of it, so code of its own is the whole point of the disposition. Both trees
 * hold a `js/environment-file.js` that declares the format name its game writes
 * and binds it to the package's writer, which is what Phase 20 found a host has
 * to do - a name a game writes into its worlds cannot be passed on from a
 * package that does not know it. A reading that called that a leftover would be
 * telling every game to stop writing its own name.
 */
test('a file the map says rewires is no leftover, whatever of its own it holds', () => {
    for (const tree of ['before', 'after']) {
        const found = readingOf(tree).leftovers.filter(one => one.path.startsWith('js/environment-file.js'));
        assert.deepEqual(found, [], `${tree}: ${found.map(one => `${one.kind} ${one.detail}`).join('; ')}`);
    }
});

test('every leftover carries the path it was found at and one of the six kinds', () => {
    for (const one of readingOf('before').leftovers) {
        assert.ok(Object.hasOwn(LEFTOVER_KINDS, one.kind), `\`${one.kind}\` is not one of the six`);
        assert.equal(typeof one.path, 'string');
        assert.ok(one.path.length > 0);
        assert.equal(typeof one.detail, 'string');
        if (one.line !== null) assert.ok(Number.isInteger(one.line) && one.line > 0);
    }
});

// --- The readings the six rest on ----------------------------------------------------

/**
 * The method hash, which is the one reading the port map records that cannot be
 * taken from a file's own blob. Held to the recipe the map's `rowShape` names,
 * and to a method's run reaching the line before the next method's signature -
 * the doc comment of the method after it included, which is where it ends.
 */
test('a method hash is the sha1 of its own run of lines', () => {
    const source = [
        'class Game {',
        '    first() {',
        '        return 1;',
        '    }',
        '',
        '    /** The second, with a comment of its own. */',
        '    second() {',
        '        return 2;',
        '    }',
        '}',
    ].join('\n');
    const runs = methodRuns(source);
    assert.deepEqual([...runs.keys()], ['first', 'second']);
    assert.equal(runs.get('first').from, 2);
    assert.equal(runs.get('first').to, 6, "the first run ends where the second's comment begins");
    assert.equal(runs.get('second').from, 7);
    assert.match(runs.get('first').hash, /^[0-9a-f]{40}$/);
    assert.notEqual(runs.get('first').hash, runs.get('second').hash);
});

test('an async method, a getter and a private one are all methods', () => {
    const runs = methodRuns(
        ['class Game {', '    async one() {}', '    get two() {}', '    #three() {}', '    *four() {}', '}'].join('\n'),
    );
    assert.deepEqual([...runs.keys()], ['one', 'two', '#three', 'four']);
});

test('the import map is read off a page, and a broken one reads as none', () => {
    const page = '<script type="importmap">{"imports":{"three":"https://example.com/three.js"}}</script>';
    assert.deepEqual(importMapOf(page), { imports: { three: 'https://example.com/three.js' } });
    assert.equal(importMapOf('<script type="importmap">{ not json </script>'), null);
    assert.equal(importMapOf('<body></body>'), null);
});

test('a version is read off whatever address names the package', () => {
    assert.equal(versionIn(`https://cdn.example.com/npm/${PACKAGE}@1.2.3/js/index.js`), '1.2.3');
    assert.equal(versionIn(`https://cdn.example.com/npm/${PACKAGE}@1.0.0-alpha.0.0.0/js/index.js`), '1.0.0-alpha.0.0.0');
    assert.equal(versionIn(`./node_modules/${PACKAGE}/js/index.js`), null, 'an install names no version');
    assert.equal(versionIn('https://cdn.example.com/npm/three@0.160.0/build/three.module.js'), null);
    assert.equal(versionIn(null), null);
});

// --- What it is read from ------------------------------------------------------------

/**
 * The reading is the port map's and nothing else. A row added to the map is a
 * thing the check looks for in the next commit, with nothing here to change -
 * which is the whole reason the switch is worked from that file.
 */
test('the port map is read from the package, so an install carries it', () => {
    assert.equal(PORT_MAP.format, 'interactive-environment-builder.port-map');
    assert.ok(PORT_MAP.rows.length > 0);
    const dispositions = new Set(PORT_MAP.rows.map((row) => row.disposition));
    for (const named of ['remove', 're-export', 'rewire', 'keep', 'new']) assert.ok(dispositions.has(named));
});

test('the package names the check as a subpath of its own', async () => {
    const { default: manifest } = await import('../package.json', { with: { type: 'json' } });
    assert.equal(manifest.exports['./check-host'], './host/check-host.mjs');
    assert.ok(manifest.files.includes('host/'), 'and ships the folder it is in');
    assert.ok(manifest.files.includes('port-map.json'), 'and the map it reads');
});
