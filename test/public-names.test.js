/**
 * The public names, held against the record.
 *
 * Phase 17 opened the tool list, and the owner's ask with it was that a game
 * make a tool of its own "using the source code, methods, properties,
 * classses, objects, etc." of this package. That turns every name on the
 * entries into a promise: a name dropped or renamed is a game's own tool that
 * stops loading, and the game's author finds out at a press rather than at a
 * version number.
 *
 * So the names are recorded in `docs/api/names.json` and compared here. A name
 * that is gone fails; a name that is new fails too, which is deliberate - a
 * phase that adds names on purpose records them with
 * `node tools/public-names.mjs --write`, in the same commit, so the record is
 * always what the entries actually carry.
 *
 * **From this phase a public name is dropped only with a major version.**
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    ENTRIES,
    RECORD,
    RENDERER_MODULES,
    RENDERER_NAMES,
    namesDeclaredIn,
    publicNames,
    recordedNames,
} from '../tools/public-names.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('every name the entries publish is one the record holds, and the other way round', async () => {
    const now = await publicNames();
    const recorded = recordedNames();

    assert.deepEqual(Object.keys(now), Object.keys(recorded), 'the entries are not the subpaths the record names');

    for (const [subpath, names] of Object.entries(now)) {
        const was = recorded[subpath] ?? [];
        const gone = was.filter((name) => !names.includes(name));
        assert.deepEqual(gone, [], `${subpath}: dropped or renamed, which a game's own tool imports:\n  ${gone.join('\n  ')}`);

        const added = names.filter((name) => !was.includes(name));
        assert.deepEqual(added, [],
            `${subpath}: published and not recorded. Run \`node tools/public-names.mjs --write\`:\n  ${added.join('\n  ')}`);
    }
});

test('the record counts what it holds, and the counts are not a rounding of them', async () => {
    const record = JSON.parse(read(RECORD));
    for (const [subpath, names] of Object.entries(record.names)) {
        assert.equal(record.counted[subpath], names.length, `${subpath}: the count is not the list's length`);
        assert.deepEqual([...names].sort(), names, `${subpath}: the list is not sorted`);
        assert.equal(new Set(names).size, names.length, `${subpath}: a name is in the list twice`);
    }
});

test('what reaches the renderer is on the entry and named in the record', async () => {
    // None of it can be imported where `three` is not installed, which is why
    // the record reads it off the source - see `tools/public-names.mjs`.
    //
    // Five of them the entry names: the drawing's one call and the mount's
    // four. The rest arrive under two stars, and what holds each of those is
    // the module it is declared in: a name the record carries and no module
    // declares is a name nothing publishes.
    const entry = read('js/index.js');
    for (const name of ['drawWorld', 'mountBuilder', 'createBuilder', 'BUILDER_NEEDS', 'BUILDER_MODELS']) {
        assert.ok(entry.includes(name), `js/index.js does not name ${name}`);
    }
    for (const path of ['./world-view.js', './view/mount.js']) {
        assert.ok(entry.includes(`export * from '${path}';`), `js/index.js does not star ${path}`);
    }

    const declared = new Set(RENDERER_MODULES.flatMap((path) => [...namesDeclaredIn(path)]));
    for (const name of RENDERER_NAMES) {
        assert.ok(declared.has(name), `${name} is recorded and declared by no module of the renderer's half`);
    }

    const recorded = recordedNames()['.'];
    for (const name of RENDERER_NAMES) assert.ok(recorded.includes(name), `the record is missing ${name}`);
    assert.ok(RENDERER_NAMES.length > 60, `and there are more than the five there were: ${RENDERER_NAMES.length}`);
});

test('every name a tool of a game\'s own is made of is on the package\'s own entry', async () => {
    // The plan's own list, read as the promise it is: a host's tool imports
    // these from the package and never by a path into `js/`, so every one of
    // them has to be reachable from `.`.
    const MADE_OF = [
        // How a tool is defined at all, and the mount's whole list.
        'defineTool', 'toolSet', 'BUILTIN_TOOLS', 'ToolRefused', 'TOOL_FIELDS', 'TOOL_HANDLERS', 'SECTION_FIELDS',
        'TOOL_KEY_POOL', 'TOOLS_ALWAYS', 'SECTION_VEHICLE', 'SECTION_START_POINT', 'SECTION_ROLES',
        // And the tile made again out of them, which is the proof.
        'vehicleTool', 'VEHICLE_TOOL_ID', 'VEHICLE_TOOL_MARK',
        // What a handler is handed.
        'toolContext', 'hostStep', 'runHostHandler', 'TOOL_STOPPED',
        // The element registry and its ranges.
        'scalar', 'choice', 'toggle', 'color', 'getElement', 'isElementId', 'resolveConfig', 'ELEMENTS_BY_ID',
        // The placements: objects, recipes, prefabs, groups and templates.
        'OBJECT_TYPE', 'placeObject', 'objectConfig', 'GROUP_TYPE', 'placeTemplate', 'groupConfig',
        'prefabById', 'prefabsIn', 'readRecipe',
        // The brushes and stamps, the footprints and snapping.
        'COVER_BRUSH', 'PAINT_BRUSH', 'coverStamp', 'paintStamp', 'strokeStamp',
        'isFootprint', 'footprintBounds', 'footprintWeight', 'moveFootprint', 'combineFootprints',
        'SNAP_GRID', 'SNAP_ANGLE', 'buildSnapSteps',
        // The lasso's region, the gumball's arithmetic.
        'LASSO_TOOLS', 'lassoTool', 'lassoRows', 'gumballHit', 'pressHandle',
        // The typed values and the panel's rows.
        'panelRows', 'typedCharacter', 'startsTypedValue', 'writeRowValue',
        // The mode types, and the vehicle registry.
        'mode', 'modeIs', 'modeType', 'MODE_VERBS', 'MODE_KINDS', 'vehicleRegistry', 'vehicleCards',
        // And the part of the file a tool keeps what it makes in.
        'HOST_FIELD', 'hostDataOf', 'withHostData', 'hostPlacements'
    ];
    const names = (await publicNames())['.'];
    const missing = MADE_OF.filter((name) => !names.includes(name));
    assert.deepEqual(missing, [], `the plan says a host's tool is made of these, and the entry has not got them:\n  ${missing.join('\n  ')}`);
});

test('the page says where the list is, and the record says what it is for', () => {
    const page = read('docs/api/index.md');
    assert.ok(page.includes('names.json'), 'the page does not name the record');
    const record = JSON.parse(read(RECORD));
    assert.match(record.note, /major version/, 'the record does not say what dropping a name costs');
    for (const subpath of Object.keys(ENTRIES)) {
        assert.ok(page.includes(`\`${subpath}\``) || page.includes(subpath), `the page does not name the ${subpath} entry`);
    }
});
