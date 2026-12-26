import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as elements from '../js/environment/elements.js';
import * as footprints from '../js/environment/footprints.js';
import * as footprinted from '../js/environment/footprinted.js';
import * as erase from '../js/environment/erase.js';
import * as sculpt from '../js/environment/sculpt.js';
import * as presets from '../js/environment/presets.js';
import * as file from '../js/environment-file.js';
import * as io from '../js/environment-io.js';
import * as panel from '../js/properties-panel.js';
import * as typed from '../js/typed-value.js';
import * as editor from '../js/element-editor.js';

/**
 * What arrived, counted rather than trusted.
 *
 * A module ported by copying can lose an export to a bad merge or a hand edit
 * without anything else noticing: the tests that came with it only name what
 * they happen to read. So the surface of each ported module is held to the
 * count the host's own module had at the commit `port-map.json` records, read
 * there with:
 *
 *     node -e "import('./js/environment/elements.js').then(m => console.log(Object.keys(m).length))"
 *
 * A count rather than a list because the names themselves are held below, where
 * they changed, and because what this is for is the one failure a copy has: a
 * name that did not come across at all.
 */
const COUNTED = {
    elements: 62, footprints: 23, footprinted: 9, erase: 10, sculpt: 40, presets: 15,
    file: 20, io: 5, panel: 38, typed: 11, editor: 69,
};

/**
 * The names written here that the host module had none of: the answers a
 * module takes as a parameter because the module that gives it is not here
 * yet, and the one name a host option needed. Each is counted apart from the
 * surface above, so closing one in a later phase is a number going down here
 * rather than a count that silently fits.
 */
const STANDING_IN = {
    erase: ['NOTHING_LOCKED'],
    sculpt: ['NO_SHAPES'],
    presets: ['NO_GROUPS', 'NO_OBJECTS'],
    // `fileRow` is the half of a row a file carries. The source builds the
    // whole row in the element editor and imports it here; the layers forbid
    // that, so the document builds its own half and the panel decorates it -
    // which is one name more on this module and none fewer on the editor,
    // whose `elementRow` is still its own.
    file: ['STAND_INS', 'fileRow'],
    io: ['ENVIRONMENT_FILE_DESCRIPTION', 'environmentFileTypes'],
    editor: ['STAND_INS'],
};

/**
 * And the names that came across into another module rather than into the one
 * they were in. The count above is the host module's own, so a name that moved
 * is counted here and subtracted there, which keeps both numbers readable
 * against the source: `node -e "import('...').then(m => console.log(Object.keys(m).length))"`.
 */
const MOVED = {
    // D3 puts the format's name and suffix in the support layer, because both
    // entries want them and neither may import the other - see
    // `js/support/format.js`. `CONDITION_FIELDS` was `CONDITION_NAMES` read
    // off `js/world-conditions.js`, which is not here: it is a part the reader
    // takes until that module arrives.
    file: ['ENVIRONMENT_FORMAT', 'ENVIRONMENT_FILE_SUFFIX', 'CONDITION_FIELDS'],
};

test('every export the host module had came across', () => {
    const brought = {
        elements, footprints, footprinted, erase, sculpt, presets, file, io, panel, typed, editor,
    };
    for (const [name, module] of Object.entries(brought)) {
        const standing = STANDING_IN[name] ?? [];
        const moved = MOVED[name] ?? [];
        for (const added of standing) assert.ok(added in module, `${name} should export ${added}`);
        for (const gone of moved) assert.equal(gone in module, false, `${name} still exports ${gone}`);
        assert.equal(Object.keys(module).length - standing.length + moved.length, COUNTED[name],
            `${name} is not the surface the host module had`);
    }
});

/** And the two names that moved into the support layer are reachable from both entries. */
test('the format\'s name and suffix are the support layer\'s, and both entries carry them', async () => {
    const support = await import('../js/support/format.js');
    assert.equal(support.ENVIRONMENT_FORMAT, 'interactive-environment');
    assert.equal(support.ENVIRONMENT_FILE_SUFFIX, '.environment.json');
    for (const entry of ['../js/index.js', '../js/environment/index.js']) {
        const module = await import(entry);
        assert.equal(module.ENVIRONMENT_FORMAT, support.ENVIRONMENT_FORMAT, entry);
        assert.equal(module.ENVIRONMENT_FILE_SUFFIX, support.ENVIRONMENT_FILE_SUFFIX, entry);
    }
});

/**
 * The strip is a strip here, which is the rule for everything this package
 * takes: nothing that reaches a reader is named for flight, because a game
 * using the builder may be a driving game, an RPG, an adventure or a first
 * person game. `port-map.json` carries the whole table of what was renamed.
 */
test('nothing the strip exports is named for flight any more', () => {
    for (const name of [
        'STRIP_FREEBOARD', 'clearStripGround', 'startingStrip', 'stripDirection',
        'stripPoint', 'stripOffsets', 'isOnStrip', 'stripEnds', 'nearestStrip',
    ]) {
        assert.equal(typeof elements[name], name.toUpperCase() === name ? 'number' : 'function',
            `${name} should be exported`);
    }

    for (const name of [
        'RUNWAY_FREEBOARD', 'clearRunwayGround', 'flightStrip', 'runwayDirection',
        'runwayPoint', 'runwayOffsets', 'isOnRunway', 'runwayThresholds', 'nearestRunway',
    ]) {
        assert.equal(name in elements, false, `${name} is the name this package left behind`);
    }
});

/**
 * And the one thing that is still named for flight, on purpose: the element's
 * id. It is the word every world file already written uses, so changing it
 * would refuse those files, which D3 and this phase both say it must not.
 */
test('the strip element keeps the id the files already written use', () => {
    assert.equal(elements.isElementId('runway'), true);
    assert.equal(elements.getElement('runway').label, 'Strip');
    assert.ok(elements.ELEMENT_ORDER.includes('runway'));

    const names = Object.keys(elements.getElement('runway').ranges);
    assert.deepEqual(names, [
        'length', 'width', 'heading', 'band', 'apron', 'separation', 'color', 'mark', 'centreline',
    ], 'and the keys its configuration is written under, for the same reason');
});

/** A field carries its strips under a name a reader of any game understands. */
test('a field records the strips cut into it as strips', () => {
    const field = elements.createField({ size: 1000, segments: 10 });
    assert.deepEqual(field.strips, []);
    assert.equal('runways' in field, false);
    assert.deepEqual(elements.cloneField(field).strips, []);
});

/**
 * The port map is what the switch is worked from, so the rows this phase wrote
 * have to say what actually happened: every module under `js/` that came from
 * the host names the file it came from and the version it came at.
 */
test('every module this phase brought is recorded with where it came from', () => {
    const ROOT = fileURLToPath(new URL('../', import.meta.url));
    const map = JSON.parse(readFileSync(`${ROOT}port-map.json`, 'utf8'));
    const brought = map.rows.filter((row) => row.phase === 3);

    assert.equal(brought.length, 13, 'six modules and seven test files');
    assert.equal(map.rows.filter((row) => row.phase === 4).length, 8,
        'and the passes over the base: three modules, four test files and the fixture');
    assert.equal(map.rows.filter((row) => row.phase === 5).length, 5,
        'and the format: two modules, the schema, its test file and the older world it is held against');
    assert.equal(map.rows.filter((row) => row.phase === 6).length, 9,
        'and the panel: three modules, three test files and the three primitives gathered into the support layer');
    for (const row of brought) {
        assert.notEqual(row.from, null, `${row.to} says nothing about where it came from`);
        assert.match(row.version, /^[0-9a-f]{40}$/);
    }

    for (const [path, module] of [['js/environment/elements.js', elements], ['js/element-editor.js', editor]]) {
        const renamed = map.renames[path];
        assert.ok(renamed, `the renames for ${path} are written down`);
        for (const [was, now] of Object.entries(renamed)) {
            // `note` is the table's own prose rather than a name that moved,
            // and every table carries one.
            if (was === 'note' || !/^[A-Za-z_]+$/.test(was)) continue;
            assert.equal(was in module, false, `${path}: ${was} is still exported`);
            assert.ok(now in module, `${path}: ${now} is not`);
        }
    }
});

/**
 * And nothing the panel exports is named for flight either. The family that was
 * `flown` is what a game does with a world once it is built - where it starts on
 * it, what it travels in, in what conditions, and which world it is - and a game
 * using this package may be a drive, an adventure or a flight.
 */
test('nothing the panel exports is named for flight any more', () => {
    for (const name of [
        'playedEnvironment', 'playedStartPoint', 'playedVehicle', 'playedConditions',
        'keptPlay', 'heldOffStrip',
    ]) {
        assert.equal(typeof editor[name], 'function', `${name} should be exported`);
    }
    for (const name of [
        'flownEnvironment', 'flownStartPoint', 'flownPlane', 'flownConditions',
        'keptFlight', 'heldOffRunway',
    ]) {
        assert.equal(name in editor, false, `${name} is the name this package left behind`);
    }
    assert.equal(editor.EDITOR_CLEARED_NOTE, 'held off the strip');
});

/**
 * And the one word that is still flight's, for the reason the strip's id is:
 * `plane` is the field a world file writes a vehicle under, so the state that
 * writes the file holds it under that word too. What it holds is whichever id
 * the host registered, which Phase 8's registry says.
 */
test('the vehicle is held under the word the file writes it under', () => {
    const state = editor.createEditorState('highlands');
    assert.equal('plane' in state, true, 'the state carries the word the file writes');
    assert.equal(state.plane, null, 'and nothing until a world names one');

    editor.keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, { plane: 'anything-at-all' });
    assert.equal(state.plane, 'anything-at-all', 'an opaque host id, carried as it was written');
    assert.equal(editor.playedVehicle(state, 'highlands'), 'anything-at-all');
    assert.deepEqual(editor.keptPlay(state, 'highlands'), { plane: 'anything-at-all' },
        'and handed back under the word the file writes');
});
