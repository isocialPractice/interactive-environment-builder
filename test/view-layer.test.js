/**
 * The view layer read as a whole: the boundary page's own method table held
 * against what arrived, and the shape the layer is in.
 *
 * `docs/boundary.md` names all 241 methods of the one class this layer was cut
 * out of, and says of each whether it moves, splits or stays. `port-map.json`
 * says where each one landed. Nothing else holds the two together, and a method
 * the table marked as moving that nobody brought is exactly the failure a port
 * has: it is not missing from any module, because no module was ever going to
 * declare it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { specifiersOf, PEERS } from '../tools/check-boundary.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(`${ROOT}${path}`, 'utf8');
const map = JSON.parse(read('port-map.json'));
const boundary = read('docs/boundary.md');

/** Every row of the boundary page's method table: the name, the lines, the side. */
function methodTable() {
    const rows = [];
    for (const line of boundary.split(/\r?\n/)) {
        const found = line.match(/^\| `([A-Za-z_$][\w$]*)` \| ([\d,]+) \| (Moves|Splits|Stays) \| (.*) \|$/);
        if (found) rows.push({ name: found[1], lines: Number(found[2].replace(/,/g, '')), side: found[3] });
    }
    return rows;
}

/** Every row of the port map that brought a method of that class. */
function methodRows() {
    return map.rows.filter((row) => row.kind === 'method' && String(row.from).startsWith('js/main.js#'));
}

const TABLE = methodTable();
const BROUGHT = methodRows();

test('the boundary page still names every method of the host\'s class, and the three sides still total them', () => {
    // 241 when Phase 14 carried the table out, 243 since the simulator made the
    // flyout a menu on 12.30.2026 - `flyoutMenuKey` and `focusFlyoutTile` - and
    // 244 since it gave the press the wrap lays over the toggle back to the
    // wedge on 01.02.2027 - `flyoutPressOnWedge`. All three are the builder's and
    // all three move. A method the simulator adds to its builder is a row of
    // this table before it is a row of the port map, or the switch leaves it
    // behind with nothing saying it should have gone.
    assert.equal(TABLE.length, 244);
    const by = (side) => TABLE.filter((row) => row.side === side);
    assert.equal(by('Moves').length, 152);
    assert.equal(by('Splits').length, 41);
    assert.equal(by('Stays').length, 51);
});

test('every method the table marked as moving has a row saying where it landed', () => {
    const landed = new Set(BROUGHT.map((row) => row.from.slice('js/main.js#'.length)));
    const missing = TABLE.filter((row) => row.side === 'Moves' && !landed.has(row.name)).map((row) => row.name);
    assert.deepEqual(missing, [],
        `the table says these move and nothing says where they went:\n  ${missing.join('\n  ')}`);
});

test('every method a row names is one the table knows, on the side the row implies', () => {
    const side = Object.fromEntries(TABLE.map((row) => [row.name, row.side]));
    for (const row of BROUGHT) {
        const name = row.from.slice('js/main.js#'.length);
        assert.ok(Object.hasOwn(side, name), `${row.to}: the table says nothing about \`${name}\``);
        assert.equal(
            row.disposition,
            side[name] === 'Moves' ? 'remove' : 'rewire',
            `${row.to}: a method that ${side[name].toLowerCase()} is ${side[name] === 'Moves' ? 'removed' : 'rewired'}`
        );
    }
});

test('no method the table marked as staying was brought', () => {
    const stays = new Set(TABLE.filter((row) => row.side === 'Stays').map((row) => row.name));
    const taken = BROUGHT
        .map((row) => row.from.slice('js/main.js#'.length))
        .filter((name) => stays.has(name));
    assert.deepEqual(taken, [], 'a method the table read as the game\'s came across anyway');
});

test('every landing a row names is a module of this repository that is there', () => {
    const modules = new Set();
    for (const entry of readdirSync(`${ROOT}js/view`)) if (entry.endsWith('.js')) modules.add(`js/view/${entry}`);
    modules.add('js/world-view.js');
    // And the handle that call hands back, which Phase 20 split out of it: the
    // one method of the host's own wiring that moved into the drawing - the day
    // a world names, applied once - is a decision the handle makes and went with
    // it. See `js/drawn-world.js`.
    modules.add('js/drawn-world.js');

    for (const row of BROUGHT) {
        const file = row.to.split('#')[0];
        assert.ok(modules.has(file), `${row.from} landed in ${file}, which is not a module of this layer`);
        assert.match(row.to, /#.+/, `${row.from}: a row that shares a file says which part of it is its own`);
    }
});

// --- The shape of the layer -------------------------------------------------

/** Every module of the layer, as paths under `js/view/`. */
const LAYER = readdirSync(`${ROOT}js/view`).filter((name) => name.endsWith('.js')).map((name) => `js/view/${name}`);

test('the layer is split by surface, and no module of it is the size of the original', () => {
    assert.ok(LAYER.length >= 18, 'one file would have been the thing the method table was written to avoid');
    const original = 6872;
    for (const module of LAYER) {
        const lines = read(module).split('\n').length;
        assert.ok(lines < original / 5,
            `${module} is ${lines} lines, which is not a readable size against the original's ${original}`);
    }
});

test('one module of the layer names the renderer, and it is the one that fills in the model reader', () => {
    const naming = LAYER.filter((module) =>
        specifiersOf(read(module)).some(({ specifier }) => PEERS.includes(specifier.split('/')[0])));
    assert.deepEqual(naming, [], 'no module of the layer imports the renderer by its bare name');

    const reaching = LAYER.filter((module) =>
        specifiersOf(read(module)).some(({ specifier }) => specifier.endsWith('asset-loader.js')));
    assert.deepEqual(reaching, ['js/view/mount.js'],
        'the model reader is reached through `view.models` everywhere else, which is what lets the rest be driven in a plain runtime');
});

test('every module of the layer but the mount is imported by the suite and runs', async () => {
    for (const module of LAYER) {
        if (module === 'js/view/mount.js') continue;
        const loaded = await import(`../${module}`);
        assert.ok(Object.keys(loaded).length > 0, `${module} declares nothing`);
    }
});

test('no surface names a tool list of its own, so a game may add to it', () => {
    // Phase 17 lets a game define a tool, and a surface that read `BUILD_TOOLS`
    // rather than the list the mount is holding would have to be written again.
    for (const module of LAYER) {
        const source = read(module);
        const names = source.includes('BUILD_TOOLS');
        assert.equal(names, false, `${module} names the tool table rather than the list it is handed`);
    }
    // The palette is the one surface the list reaches at all, and it takes it
    // as a parameter whose default is the mount's own set - which is what every
    // other surface reads through `view.tools`.
    assert.match(read('js/view/palette.js'), /export function drawPalette\(view, built = view\.tools\?\.built \?\? BUILT_TOOLS\)/);
});

test('every surface that asks about a tool asks the mount, not the module', () => {
    // The other half of the rule above, which the one before it cannot see: a
    // surface may not call one of `js/build-tools.js`'s row readers with no list
    // behind it, because the answer would then be the package's own fifteen on a
    // mount whose palette is not those fifteen.
    const READERS = ['buildTool', 'toolName', 'toolModes', 'toolKey', 'toolKeys', 'toolForKey', 'isBuiltTool', 'isChoosableTool'];
    for (const module of LAYER) {
        const source = read(module);
        for (const reader of READERS) {
            const called = new RegExp(String.raw`(?<![.\w])` + reader + String.raw`\(`).test(source);
            assert.equal(called, false, `${module} calls ${reader}() on the module's own list rather than the mount's`);
        }
    }
    // And the three that do take a list are handed one.
    const palette = read('js/view/palette.js');
    for (const call of ['paletteTools(built, view.tools?.rows)', 'isPaletteBar(tool.id, view.tools?.rows)', 'toolMark(tool.id, view.tools?.rows)']) {
        assert.ok(palette.includes(call), `the palette does not read the mount's list for ${call}`);
    }
});

test('the calls the surfaces make of each other are handed over rather than imported', () => {
    const session = read('js/view/session.js');
    const builder = read('js/view/builder.js');

    // Every slot the session declares is one the builder fills in, and the
    // other way round: a slot nobody fills is a call that quietly does nothing.
    const declared = [...session.matchAll(/^        ([a-zA-Z]+): \((?:[^)]*)\) => /gm)].map((found) => found[1]);
    const filled = [...builder.matchAll(/^    view\.([a-zA-Z]+) = /gm)].map((found) => found[1]);

    assert.ok(declared.length >= 20, 'the one class made all of these through `this`');
    const unfilled = declared.filter((name) => !filled.includes(name));
    assert.deepEqual(unfilled, [], `declared on the session and filled in by nobody:\n  ${unfilled.join('\n  ')}`);
    // The four below are fields the builder fills in rather than calls the
    // surfaces make of each other, and the session declares each of them where
    // what it holds is described.
    const FIELDS = ['vectors', 'overlayContext', 'loadedWorld', 'dockView'];
    const unknown = filled.filter((name) => !declared.includes(name) && !FIELDS.includes(name));
    assert.deepEqual(unknown, [], `filled in by the builder and declared by nobody:\n  ${unknown.join('\n  ')}`);
});
