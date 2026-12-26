/**
 * Builder art - every drawing the package names, held against the list of what
 * Phase 15 is to bring.
 *
 * The drawings are not here yet. They are copied out of a designer's own source
 * folder, which resolves through a link on one machine, and what ships is the
 * copy under `assets/builder/` - D5. Phase 15 brings those copies and the tool
 * that refreshes them, and its own version of this file asks **git** whether
 * each is tracked rather than asking the disk, because through that link every
 * file is present on the machine the art is drawn on and absent everywhere else.
 *
 * What this phase can hold, and what the plan asks of it, is the other half:
 * **every address the code writes is a file that list has a line for.** A mark
 * named here and never drawn is an empty tile on the palette, and the name is
 * written months before the drawing arrives - so the check that the two agree is
 * worth having now, in the phase that writes the names, rather than in the phase
 * that would find them missing.
 *
 * These assertions of the host's own version wait on Phase 15, which brings the
 * files, or on Phase 12, which brings the picker that names the thumbnails:
 *
 * - that git tracks the folder, and tracks every file on the copy step's list;
 * - that each tile's mark draws the artwork's white rounded square under its
 *   figure, and on the artwork's own 31.13 or 31.1 square;
 * - that a mark drawn here rather than copied is on neither list twice;
 * - that no drawing links anything outside itself, and that nothing shipped
 *   names the source folder behind the link;
 * - that each canvas has its thumbnail, named for the canvas.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
import { BUILD_TOOLS, BUILDER_ART, toolMark, toolName, isBuildTool, isPaletteBar } from '../js/build-tools.js';
import { PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK, BUILDER_SETTINGS_NAME } from '../js/build-palette.js';
import { LASSO_ART } from '../js/lasso.js';
import { EXTRUDE_ART } from '../js/extrude.js';
import { sculptToolArt, TOOL_FLYOUT_MARK } from '../js/sculpt-tools.js';
import { BUILT_SCULPT_TOOLS } from '../js/environment/sculpt.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const slash = (p) => p.split(sep).join('/');

/**
 * The drawings Phase 15 is listed to bring, as the host's folder holds them at
 * the commit `port-map.json` records: thirty-nine files, of which this package
 * names thirty-three today and the picker names the other six in Phase 12.
 *
 * Written out rather than read from the host's folder, which is a path that
 * leaves the package and a machine this suite may not be running on. Phase 15
 * holds this list against what actually arrives.
 */
const PHASE_15_ART = Object.freeze([
    'accept.svg', 'builder-settings.svg', 'city.svg', 'erase.svg',
    'extrude-tools.svg', 'extrude.svg', 'grass.svg', 'lasso-tools.svg', 'lasso.svg',
    'mountain.svg', 'paint.svg', 'palette-folded.svg', 'plane.svg', 'runway.svg', 'sand.svg',
    'sculpt-coastline.svg', 'sculpt-dig.svg', 'sculpt-dunes.svg', 'sculpt-flatten.svg',
    'sculpt-hills.svg', 'sculpt-noise.svg', 'sculpt-pinch.svg', 'sculpt-plateau.svg',
    'sculpt-raise.svg', 'sculpt-smooth.svg', 'sculpt-smudge.svg', 'sculpt-terrace.svg',
    'sculpt-thermal.svg', 'sculpt.svg', 'select.svg', 'snow.svg',
    'thumb-blank-canvas.png', 'thumb-canyon-country.png', 'thumb-dune-sea.png',
    'thumb-highlands.png', 'thumb-lakeside.png', 'thumb-river-basin.png',
    'tool-flyout.svg', 'water.svg',
]);

/**
 * The six of them nothing names yet: the six starter canvases' thumbnails, which
 * `cardThumbnail` in `js/build-picker.js` names, and that module arrives in
 * Phase 12.
 */
const NAMED_IN_PHASE_12 = Object.freeze([
    'thumb-blank-canvas.png', 'thumb-canyon-country.png', 'thumb-dune-sea.png',
    'thumb-highlands.png', 'thumb-lakeside.png', 'thumb-river-basin.png',
]);

/** Every `.js` file under `js/`, which is where an address could be written. */
function modulesUnder(folder) {
    const found = [];
    for (const entry of readdirSync(join(ROOT, folder))) {
        const path = join(ROOT, folder, entry);
        if (statSync(path).isDirectory()) found.push(...modulesUnder(slash(relative(ROOT, path))));
        else if (entry.endsWith('.js')) found.push(slash(relative(ROOT, path)));
    }
    return found;
}

/**
 * Every drawing the package names, as the file's own name under the art folder.
 *
 * Read off the exports rather than off the source, because not one address is
 * written down: every one is built from `BUILDER_ART` and a tool's id, which is
 * the arrangement that makes this check worth making at all - a name arrives by
 * a tool joining a list, with no line anywhere that says a drawing was wanted.
 */
function namedArt() {
    const addresses = [
        ...BUILD_TOOLS.filter(tool => !tool.bar).map(tool => toolMark(tool.id)),
        ...BUILT_SCULPT_TOOLS.map(id => sculptToolArt(id)),
        PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK, LASSO_ART, EXTRUDE_ART, TOOL_FLYOUT_MARK,
    ];
    const named = new Set();
    for (const address of addresses) {
        assert.ok(address.startsWith(`${BUILDER_ART}/`), `${address} is not under the art folder`);
        // The lasso's and Extrude's are one panel each, cut by a view of a
        // tile's own box: the file is what is before the `#`.
        named.add(address.slice(`${BUILDER_ART}/`.length).split('#')[0]);
    }
    return named;
}

// --- Every address the code writes is on the list -----------------------------------

test('the art is read from one folder beside the scripts, and nowhere else', () => {
    assert.equal(BUILDER_ART, 'assets/builder');
    for (const address of [PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK, LASSO_ART, EXTRUDE_ART, TOOL_FLYOUT_MARK]) {
        assert.ok(address.startsWith(`${BUILDER_ART}/`), `${address} is not under the art folder`);
    }
    assert.equal(BUILDER_SETTINGS_NAME, 'Builder settings');
});

test('every tool has its mark named for the tool, and the bar has none - it is its words', () => {
    for (const tool of BUILD_TOOLS.filter(each => !each.bar)) {
        assert.equal(isPaletteBar(tool.id), false);
        assert.equal(toolMark(tool.id), `assets/builder/${tool.id}.svg`);
    }
    for (const tool of BUILD_TOOLS.filter(each => each.bar)) {
        assert.equal(isPaletteBar(tool.id), true);
        assert.equal(toolMark(tool.id), null);
    }
    assert.equal(toolMark('hammer'), null);
    assert.equal(isBuildTool('hammer'), false);
});

test('every built sculpt tool has a mark of its own, named for the tool', () => {
    for (const id of BUILT_SCULPT_TOOLS) {
        assert.equal(sculptToolArt(id), `assets/builder/sculpt-${id}.svg`);
    }
    assert.equal(sculptToolArt('hammer'), null);
});

/**
 * The check the plan asks of this phase, both ways round.
 *
 * One way: nothing the code names is missing from the list, so a mark named here
 * cannot arrive as an empty tile. The other: nothing on the list is unnamed by
 * the code, except the six the picker names in Phase 12 - so a drawing brought
 * for nothing, or a name that was quietly dropped, is a failure here rather than
 * a file nobody reads.
 */
test('every drawing the package names is one Phase 15 is listed to bring, and every one it brings is named', () => {
    const named = namedArt();
    assert.ok(named.size > 30, `${named.size} addresses is too few to be the whole palette`);

    for (const name of [...named].sort()) {
        assert.ok(PHASE_15_ART.includes(name), `the code names ${name}, which Phase 15 is not listed to bring`);
    }

    const unnamed = PHASE_15_ART.filter(name => !named.has(name)).sort();
    assert.deepEqual(unnamed, [...NAMED_IN_PHASE_12].sort(),
        'the only drawings on the list that nothing names yet are the picker\'s thumbnails');

    assert.equal(PHASE_15_ART.length, 39, 'and the list is the thirty-nine the host\'s folder holds');
    assert.equal(new Set(PHASE_15_ART).size, PHASE_15_ART.length, 'with nothing on it twice');
});

/**
 * And the folder itself is written down once. Every address is built from
 * `BUILDER_ART`, so a module that wrote the path out again would be a second
 * place to change when the art moves - and a place this check would not see,
 * since it reads the exports.
 */
test('the art folder is written down in one module, and built from there everywhere else', () => {
    // The comments come off first: a docstring saying where a tool's mark is
    // kept is a description of the folder rather than a second address for it.
    const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ 	]*\/\/.*$/gm, '');
    const writing = modulesUnder('js')
        .filter(path => code(readFileSync(join(ROOT, path), 'utf8')).includes('assets/builder'));
    assert.deepEqual(writing, ['js/build-tools.js'], 'only where BUILDER_ART is declared');
    assert.equal(namedArt().size, PHASE_15_ART.length - NAMED_IN_PHASE_12.length);
});

test('a tool is named in a sentence\'s case', () => {
    assert.equal(toolName('select'), 'Select');
    assert.equal(toolName('accept'), 'Accept and exit');
    assert.equal(toolName('hammer'), '');
});
