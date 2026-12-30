#!/usr/bin/env node
/**
 * What is left of the builder in a game that used to carry it.
 *
 * A game that took these modules into itself and later switched to the package
 * has to put six things down, and each of them is easy to half-finish: a file
 * deleted in one commit and still imported in another, a method lifted out of
 * the game's own `main.js` and left behind in a second copy, a panel's id still
 * styled by the page's stylesheet long after nothing makes it. None of those
 * stop the game loading. They sit there, and a later reader cannot tell which
 * copy is the live one.
 *
 * So the switch is not finished by reading the diff. It is finished by this,
 * which reads `port-map.json` - the record of what this repository took and
 * what the game was to do with each original - and reports every one it can
 * still find:
 *
 * 1. a file the map marks `remove` that is still there;
 * 2. a file the map marks `re-export` that holds anything besides the names it
 *    passes on;
 * 3. a method the map marks as moved that is still a method of the game's own
 *    `main.js`;
 * 4. an import, anywhere in the game, that still reaches a removed module;
 * 5. a builder panel's id still made or styled in the game's page;
 * 6. an import map and a `package.json` naming two different versions of this
 *    package.
 *
 * It only reads. It changes nothing, and it is Node's alone: nothing in the
 * browser imports it. Run it on a folder:
 *
 *     node host/check-host.mjs ../my-game
 *
 * or, from the game's own suite, so a copy can never come back unnoticed:
 *
 *     import { checkHost } from '@isocialpractice/interactive-environment-builder/check-host';
 *     assert.deepEqual(checkHost(gameFolder).leftovers, []);
 *
 * A folder that never carried the builder comes back clean, which is the
 * honest answer: there is nothing of it left there to find.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** This package's own name, which is what a host's import map and dependency name. */
export const PACKAGE = '@isocialpractice/interactive-environment-builder';

/** The port map, read from this package wherever it is installed. */
export const PORT_MAP = JSON.parse(
    readFileSync(fileURLToPath(new URL('../port-map.json', import.meta.url)), 'utf8'),
);

/** The six readings, each with the one sentence that says what it found. */
export const LEFTOVER_KINDS = Object.freeze({
    'removed-file': 'A file the port map marks `remove` is still there.',
    're-export-holds-more': 'A file the port map marks `re-export` holds more than the names it passes on.',
    'moved-method': 'A method the port map marks as moved is still a method of the host.',
    'import-of-removed': 'An import still reaches a module the port map marks `remove`.',
    'builder-id-in-page': "A builder panel's id is still made or styled in the host's page.",
    'version-disagrees': 'The import map and `package.json` name different versions of the package.',
});

/** The folders a host keeps code in, read for imports. One that is not there is skipped. */
const CODE_FOLDERS = Object.freeze(['js', 'test', 'tools', 'examples', 'user-scripts']);

/** The extensions those folders are read for. */
const CODE_FILES = Object.freeze(['.js', '.mjs', '.cjs']);

const slash = (p) => p.split(sep).join('/');

function exists(path) {
    try {
        statSync(path);
        return true;
    } catch {
        return false;
    }
}

function read(path) {
    try {
        return readFileSync(path, 'utf8');
    } catch {
        return null;
    }
}

/** The file a row comes from, which is its `from` up to the `#`. */
const fileOf = (where) => (where ?? '').split('#')[0];

/** The part a row names, which is what follows the `#`, or null for a whole file. */
function partOf(where) {
    const at = (where ?? '').indexOf('#');
    return at === -1 ? null : where.slice(at + 1);
}

/**
 * The names a part row passes on, as the source wrote them, separated by
 * commas. A row whose part is prose rather than a list - the weather row's
 * "the rain, the deck, the strikes" - contributes the words that read as
 * identifiers and nothing else, so prose never becomes a false reading.
 */
const namesOf = (part) =>
    (part ?? '')
        .split(',')
        .map((name) => name.trim())
        .filter((name) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name));

/**
 * The method hash the port map records, so a row can be told from the method a
 * host has now: the sha1 of a method's own run of lines, from its signature
 * through the line before the next method's signature. A method's doc comment
 * belongs to the run above it, which is why the hash of a method nothing
 * touched still moves when the method after it gains a line of prose.
 *
 * Exported because the switch is worked from the port map twice - once to see
 * what moved in the host since a row was taken, and once to see what is left -
 * and both readings have to hash a method the same way.
 */
export function methodRuns(source) {
    const lines = source.split('\n');
    const signature = /^ {4}(?:static\s+)?(?:async\s+)?(?:\*\s*)?(?:get\s+|set\s+)?(#?[A-Za-z_$][\w$]*)\s*\(/;
    const starts = [];
    for (let line = 0; line < lines.length; line += 1) {
        const found = signature.exec(lines[line]);
        if (found) starts.push({ name: found[1], line });
    }
    const runs = new Map();
    for (let at = 0; at < starts.length; at += 1) {
        const from = starts[at].line;
        const to = at + 1 < starts.length ? starts[at + 1].line : lines.length;
        const text = lines.slice(from, to).join('\n');
        runs.set(starts[at].name, {
            from: from + 1,
            to,
            hash: createHash('sha1').update(text).digest('hex'),
        });
    }
    return runs;
}

/** Every code file under a host's folder, as paths relative to it, with `/`. */
function codeFiles(folder) {
    const found = [];
    const walk = (dir) => {
        let entries;
        try {
            entries = readdirSync(dir);
        } catch {
            return;
        }
        for (const entry of entries.sort()) {
            if (entry === 'node_modules' || entry.startsWith('.')) continue;
            const path = join(dir, entry);
            if (statSync(path).isDirectory()) walk(path);
            else if (CODE_FILES.some((end) => entry.endsWith(end))) found.push(slash(relative(folder, path)));
        }
    };
    for (const name of CODE_FOLDERS) walk(join(folder, name));
    return found;
}

/**
 * Every specifier a file imports or re-exports, with the line its statement
 * begins on.
 *
 * **Read over the whole file, and not a line at a time.** An import naming more
 * than two or three things is written across lines, with the `import` at the
 * head of the list and the `from` at its foot, and a reader that matches inside
 * one line sees neither. Phase 20's rehearsal of the switch found this the hard
 * way: all twenty of the simulator's imports of modules the port map removes are
 * written that way, so `import-of-removed` was reporting none of them. A host
 * could have been told that nothing of the builder was still imported while
 * every one of those twenty statements was still in its main file.
 *
 * `;` is left out of the gap between the keyword and the `from` for the same
 * reason the quote characters are: a statement ends at one, so a run that
 * crosses a semicolon is the tail of one import and the head of the next, and a
 * specifier matched across it belongs to neither.
 */
function specifiers(source) {
    const found = [];
    const patterns = [
        /(?:^|[\s;}])(?:import|export)\s[^'";]*?\sfrom\s*['"]([^'"]+)['"]/g,
        /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
        /^[ \t]*import\s*['"]([^'"]+)['"]/gm,
    ];

    // Which line an index falls on. The line starts are gathered once for the
    // file rather than counted again at every match: a host's main file is seven
    // thousand lines and carries two hundred imports.
    const starts = [0];
    for (let at = source.indexOf('\n'); at !== -1; at = source.indexOf('\n', at + 1)) starts.push(at + 1);
    const lineAt = (index) => {
        let low = 0;
        let high = starts.length - 1;
        while (low < high) {
            const middle = (low + high + 1) >> 1;
            if (starts[middle] <= index) low = middle;
            else high = middle - 1;
        }
        return low + 1;
    };

    for (const pattern of patterns) {
        for (const match of source.matchAll(pattern)) {
            // The keyword itself, and not the character before it: the first
            // pattern takes the space, newline or brace that precedes `import`
            // into its own match.
            const keyword = match.index + (/^[\s;}]/.test(match[0]) ? 1 : 0);
            found.push({ specifier: match[1], line: lineAt(keyword) });
        }
    }

    // In the order they are written, which is the order a report reads best in
    // and is no longer the order they are found in, now that each of the three
    // patterns sweeps the whole file.
    found.sort((one, other) => one.line - other.line);
    return found;
}

/**
 * Where a relative specifier lands, as a path from the host's folder. A bare
 * specifier and a URL land nowhere: neither can reach a file the map removed.
 */
function resolveSpecifier(from, specifier) {
    if (!specifier.startsWith('.')) return null;
    const dir = from.split('/').slice(0, -1);
    for (const part of specifier.split('/')) {
        if (part === '.' || part === '') continue;
        else if (part === '..') dir.pop();
        else dir.push(part);
    }
    return dir.join('/');
}

/**
 * The import map a page carries, as the object its JSON holds, or null where
 * the page has none. A page whose map will not parse reads as none: this is a
 * reading of two versions agreeing, not of whether the page works.
 */
export function importMapOf(page) {
    const block = page.match(/<script[^>]*type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
    if (!block) return null;
    try {
        return JSON.parse(block);
    } catch {
        return null;
    }
}

/** The version an address names for this package, or null where it names none. */
export function versionIn(address) {
    if (typeof address !== 'string') return null;
    const at = address.indexOf(PACKAGE + '@');
    if (at === -1) return null;
    const rest = address.slice(at + PACKAGE.length + 1);
    const version = rest.split('/')[0];
    return version || null;
}

/**
 * The statements in a file that are not an `export ... from` naming this
 * package. A file the map marks `re-export` holds nothing else: it is there so
 * that a game's own published names do not change, and anything it still
 * defines itself is the second copy the switch was meant to put down.
 *
 * Comments, blank lines, a module's opening directive and the braces and names
 * of a multi-line export list are not statements.
 */
function holdsMoreThanReExports(source) {
    const other = [];
    const lines = source.split('\n');
    let inBlockComment = false;
    let inExportList = false;
    for (let at = 0; at < lines.length; at += 1) {
        let line = lines[at];
        if (inBlockComment) {
            const ends = line.indexOf('*/');
            if (ends === -1) continue;
            line = line.slice(ends + 2);
            inBlockComment = false;
        }
        for (;;) {
            const opens = line.indexOf('/*');
            if (opens === -1) break;
            const ends = line.indexOf('*/', opens + 2);
            if (ends === -1) {
                line = line.slice(0, opens);
                inBlockComment = true;
                break;
            }
            line = line.slice(0, opens) + line.slice(ends + 2);
        }
        const bare = line.replace(/\/\/.*$/, '').trim();
        if (!bare) continue;
        if (/^['"]use \w+['"];?$/.test(bare)) continue;
        if (inExportList) {
            if (/\bfrom\s*['"]/.test(bare)) {
                inExportList = false;
                const named = bare.match(/\bfrom\s*['"]([^'"]+)['"]/)[1];
                if (named !== PACKAGE && !named.startsWith(PACKAGE + '/')) other.push({ line: at + 1, text: bare });
            }
            continue;
        }
        if (/^export\s*\{[^}]*$/.test(bare)) {
            inExportList = true;
            continue;
        }
        if (/\bfrom\s*['"]/.test(bare)) {
            const named = bare.match(/\bfrom\s*['"]([^'"]+)['"]/)[1];
            if (named !== PACKAGE && !named.startsWith(PACKAGE + '/')) other.push({ line: at + 1, text: bare });
            continue;
        }
        other.push({ line: at + 1, text: bare });
    }
    return other;
}

/** Whether a file passes a name on from this package rather than writing it. */
function passesOn(source, name) {
    const lists = [...source.matchAll(/export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)]
        .filter(([, , named]) => named === PACKAGE || named.startsWith(PACKAGE + '/'))
        .map(([, listed]) => listed)
        .join(',');
    if (new RegExp('(?:^|[\\s,])' + name + '(?:\\s+as\\s+[\\w$]+)?(?:[\\s,]|$)').test(lists)) return true;
    for (const [, named] of source.matchAll(/export\s*\*\s*(?:as\s+[\w$]+\s*)?from\s*['"]([^'"]+)['"]/g)) {
        if (named === PACKAGE || named.startsWith(PACKAGE + '/')) return true;
    }
    return false;
}

/** The line a file still writes a name on itself, or null where it does not. */
function writesItself(source, name) {
    const written = new RegExp('^\\s*(?:export\\s+)?(?:const|let|var|function|async function|class)\\s+' + name + '\\b');
    const lines = source.split('\n');
    for (let line = 0; line < lines.length; line += 1) if (written.test(lines[line])) return line + 1;
    return null;
}

/**
 * Every leftover of the builder in a host's folder.
 *
 * `folder` is where the game is. The reading is the port map's, so a game that
 * carried a different set of files than the one this package was lifted out of
 * is read against that set, and comes back clean for everything it never had.
 */
export function checkHost(folder, { map = PORT_MAP, mainJs = 'js/main.js', pages = ['index.html'] } = {}) {
    const root = resolve(folder);
    const at = (path) => join(root, ...path.split('/'));
    const leftovers = [];
    const add = (kind, path, detail, line = null) => leftovers.push({ kind, path, detail, line });

    // 1. A file marked `remove` that is still there.
    const removedFiles = new Set();
    for (const row of map.rows) {
        if (row.disposition !== 'remove' || !row.from || partOf(row.from)) continue;
        removedFiles.add(row.from);
    }
    for (const path of [...removedFiles].sort()) {
        if (exists(at(path))) add('removed-file', path, 'the port map says the package carries this now');
    }

    // 2. A file marked `re-export` holding anything besides the names it passes on.
    const wholeReExports = new Set();
    const partReExports = new Map();
    for (const row of map.rows) {
        if (row.disposition !== 're-export' || !row.from) continue;
        // A re-export row names its part on `to`, not on `from`: the `#` there
        // is the names it brought, where several of a host's files were gathered
        // into one of the package's. A row with none brought the whole file, so
        // the host's copy passes the package on and holds nothing else.
        const part = partOf(row.to);
        const file = fileOf(row.from);
        if (!part) {
            wholeReExports.add(file);
            continue;
        }
        if (!partReExports.has(file)) partReExports.set(file, new Set());
        for (const name of namesOf(part)) partReExports.get(file).add(name);
    }
    for (const path of [...wholeReExports].sort()) {
        // A file that is not there holds no second copy, so it is not a
        // leftover. Whether a game that deleted one outright still gives every
        // name it published is its own suite's reading, not this one's, and
        // keeping it out is what lets a folder that never carried the builder
        // come back clean.
        const source = read(at(path));
        if (source === null) continue;
        // One leftover for the file rather than one for each line of it. A file
        // that still holds its own code holds all of it, and 600 lines of
        // report say no more than the first line and the count do.
        const other = holdsMoreThanReExports(source);
        if (!other.length) continue;
        const more = other.length === 1 ? '' : ` (${other.length} statements, the first)`;
        add('re-export-holds-more', path, `${other[0].text}${more}`, other[0].line);
    }
    for (const [path, names] of [...partReExports].sort()) {
        // A file the map marks `remove` as well is already reported as one, and
        // reporting each of its names again says nothing more. The map carries
        // both rows where a file went and one of its names stayed in the
        // package under a new home.
        if (removedFiles.has(path)) continue;
        const source = read(at(path));
        if (source === null) continue;
        for (const name of [...names].sort()) {
            if (passesOn(source, name)) continue;
            const written = writesItself(source, name);
            if (!written) continue;
            add('re-export-holds-more', path + '#' + name, 'still written here rather than passed on from the package', written);
        }
    }

    // 3. A method marked as moved still a method of the host's own main.js.
    const movedMethods = new Set();
    for (const row of map.rows) {
        if (row.kind !== 'method' || row.disposition !== 'remove') continue;
        const name = partOf(row.from);
        if (name) movedMethods.add(name);
    }
    const main = read(at(mainJs));
    if (main !== null && movedMethods.size) {
        const runs = methodRuns(main);
        for (const name of [...movedMethods].sort()) {
            const run = runs.get(name);
            if (run) add('moved-method', mainJs + '#' + name, 'the package carries this now', run.from);
        }
    }

    // 4. An import that still reaches a removed module.
    for (const file of codeFiles(root)) {
        const source = read(at(file));
        if (source === null) continue;
        for (const { specifier, line } of specifiers(source)) {
            const lands = resolveSpecifier(file, specifier);
            if (lands && removedFiles.has(lands)) add('import-of-removed', file, specifier, line);
        }
    }

    // 5. A builder panel's id still made or styled in the host's page.
    const builderIds = new Set();
    for (const row of map.rows) {
        if (row.kind !== 'markup' || row.disposition !== 'remove') continue;
        const id = partOf(row.from);
        if (id) builderIds.add(id);
    }
    for (const page of pages) {
        const source = read(at(page));
        if (source === null) continue;
        const lines = source.split('\n');
        for (const id of [...builderIds].sort()) {
            const made = new RegExp('id=["\']' + id + '["\']');
            const styled = new RegExp('#' + id + '(?![-\\w])');
            for (let line = 0; line < lines.length; line += 1) {
                if (made.test(lines[line])) add('builder-id-in-page', page + '#' + id, 'still made here', line + 1);
                else if (styled.test(lines[line])) add('builder-id-in-page', page + '#' + id, 'still styled here', line + 1);
            }
        }
    }

    // 6. The import map and `package.json` naming different versions.
    let declared = null;
    const manifest = read(at('package.json'));
    if (manifest !== null) {
        try {
            const parsed = JSON.parse(manifest);
            for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
                if (parsed[field]?.[PACKAGE]) declared = parsed[field][PACKAGE];
            }
        } catch {
            declared = null;
        }
    }
    for (const page of pages) {
        const source = read(at(page));
        if (source === null) continue;
        for (const [name, address] of Object.entries(importMapOf(source)?.imports ?? {})) {
            if (name !== PACKAGE && name !== PACKAGE + '/') continue;
            const mapped = versionIn(address);
            if (!mapped) continue;
            if (declared === null) {
                add('version-disagrees', page, 'the import map names ' + mapped + ' and `package.json` names the package nowhere');
                continue;
            }
            const bare = declared.replace(/^[\^~=v]+/, '');
            if (bare !== mapped) {
                add('version-disagrees', page, 'the import map names ' + mapped + ' and `package.json` names ' + declared);
            }
        }
    }

    const counts = {};
    for (const one of leftovers) counts[one.kind] = (counts[one.kind] ?? 0) + 1;
    return { folder: root, leftovers, counts, clean: leftovers.length === 0 };
}

/** One line for each leftover, for a terminal or a test's message. */
export function report({ folder, leftovers }) {
    if (!leftovers.length) return `Nothing of the builder is left in ${folder}.`;
    const lines = [`${leftovers.length} left in ${folder}:`];
    for (const one of leftovers) {
        lines.push(`  ${one.kind}  ${one.path}${one.line ? `:${one.line}` : ''}  - ${one.detail}`);
    }
    return lines.join('\n');
}

const runDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (runDirectly) {
    const folder = process.argv[2];
    if (!folder) {
        console.error("Usage: node host/check-host.mjs <the game's folder>");
        process.exit(2);
    }
    const found = checkHost(folder);
    console.log(report(found));
    process.exit(found.clean ? 0 : 1);
}
