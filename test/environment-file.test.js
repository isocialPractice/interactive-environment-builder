/**
 * The environment file - a built world written out, read back, refused whole
 * when it is not one, and held against the schema that describes it.
 *
 * Every case of the source's own version of this file is here. What changed is
 * how the world under test is built. The source builds it through the element
 * editor (`createEditorState`, `canvasWorld`), which is the panel's; the rows
 * are built through `fileRow` here, which is the row this module itself
 * rebuilds one as. The group is a real `placeTemplate` again, since Phase 7
 * brought the templates.
 *
 * The rows are deliberately not the panel's. The panel puts a label, a note
 * and a shut mark on top of what a file carries, and this file is about what a
 * file carries: a round trip compared against the panel's rows would be
 * comparing a world against three fields no file holds. That the two halves
 * meet - a world written out of the panel, read back, and handed to the panel
 * again - is held in `test/element-editor.test.js`, where the panel is.
 *
 * Four more cases arrive with the format and live in `test/sculpt.test.js`
 * beside the group they are about, as they do in the source.
 *
 * Four cases are written here and not in the source, and each is about a
 * promise this package made that the simulator did not have to:
 *
 * - the three under `D3: the format's own name, and the old one read`;
 * - `a world written under an older format name is read back whole`, which is
 *   D3's promise held against a world the format's first writer actually
 *   wrote.
 *
 * Three more were written here while the modules that answer them were not,
 * and in Phase 7 they became the source's own: a group's figures held to the
 * template's bounds, a placement's name held to the outliner's length, and a
 * start point clamped by the start point's own reach.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
    ENVIRONMENT_VERSION, ENVIRONMENT_BASE_VERSION, ENVIRONMENT_FILE_LIMIT, ENVIRONMENT_NAME_LIMIT,
    DOCUMENT_FIELDS, DOCUMENT_REQUIRED, ROW_FIELDS, fileRow,
    placementTypes, baseIds, cleanName, defaultEnvironmentName,
    environmentDocument, environmentText, environmentFileName, readEnvironmentDocument
} from '../js/environment-file.js';
import { GROUP_TYPE, GROUP_RANGES, groupConfig, placeTemplate } from '../js/templates.js';
import { OBJECT_TYPE } from '../js/objects.js';
import { PLACEMENT_NAME_LIMIT } from '../js/outliner.js';
import { START_REACH } from '../js/start-point.js';
import {
    ENVIRONMENT_FORMAT, ENVIRONMENT_FILE_SUFFIX, READABLE_FORMATS
} from '../js/support/format.js';
import { SHADE_RANGE } from '../js/support/panel-fields.js';
import { ELEMENTS_BY_ID, getElement } from '../js/environment/elements.js';
import { BUILDER_ENVIRONMENTS, getEnvironment, environmentElements } from '../js/environment/presets.js';
import { ERASE_TYPE } from '../js/environment/erase.js';
import { SCULPT_TOOL_IDS } from '../js/environment/sculpt.js';

const schema = JSON.parse(readFileSync(new URL('../schemas/environment.schema.json', import.meta.url), 'utf8'));

/**
 * The rows an environment's own elements are kept as: every element the preset
 * lays down, bar the strip, which the panel holds apart. Built through
 * `fileRow`, which is the row this module's reader rebuilds one as, and so the
 * row a round trip has to come back to.
 */
function canvasRows(base) {
    return environmentElements(getEnvironment(base))
        .filter(placement => placement.type !== 'runway')
        .map((placement, at) => fileRow(placement.type, at, placement.config ?? {}));
}

/**
 * A strip's group, as the templates place one. `role` is one of the fields a
 * placement may carry beyond those the format names, and it is in the file
 * because a placed template carries it.
 */
function stripGroup(at = [3000, 3000], heading = 90) {
    return placeTemplate('basic-runway', at, heading);
}

/** A world as the builder keeps one: every kind of placement it commits, over the rows of an environment. */
function builtWorld(base = 'highlands') {
    const rows = canvasRows(base);
    const mountain = rows.find(row => row.type === 'mountain');
    if (mountain) mountain.config.height = [250, 600];
    // A row's id is its own, and is kept: one that is not the index it would
    // be named for shows that it is read back rather than made up.
    rows.at(-1).id = `${rows.at(-1).type}-17`;
    return {
        environment: base,
        placements: [
            { type: 'mountain', config: { count: 1, at: [1200, -800], height: [300, 700] }, seed: 301794027 },
            { type: 'water', config: { density: 1, color: { light: [0.22, 0.46, 0.74], dark: [0.05, 0.15, 0.42] } },
                footprint: { kind: 'placed', of: { kind: 'stroke', points: [[-1150, 0], [1150, 0]], stamp: { width: 900, depth: 900, corner: 0 } }, x: -2450, z: 0, angle: 0, scaleX: 1, scaleZ: 1 } },
            { type: 'grass', config: { density: 0.5 },
                footprint: { kind: 'placed', of: { kind: 'stroke', points: [[0, 0], [300, 40]], stamp: { width: 200, depth: 200, corner: 0 } }, x: 500, z: 500, angle: 0.3, scaleX: 1.2, scaleZ: 1 },
                clip: { kind: 'rect', x: 400, z: 400, width: 2000, depth: 2000, angle: 0, corner: 0 } },
            { type: 'paint', config: { color: [0, 0.8, 0.85], opacity: 1, blend: 'normal' },
                footprint: { kind: 'placed', of: { kind: 'stroke', points: [[-150, 0], [150, 0]], stamp: { width: 400, depth: 400, corner: 0 } }, x: -1250, z: -150, angle: 0, scaleX: 1, scaleZ: 1 } },
            { type: 'extrude', config: { height: 900, flatten: 1, topColor: [0.55, 0.54, 0.52], wallColor: [0.38, 0.37, 0.36], blend: 'tint' },
                footprint: { kind: 'placed', of: { kind: 'rect', x: 0, z: 0, width: 2400, depth: 2400, angle: 0, corner: 0 }, x: 0, z: 0, angle: 0, scaleX: 1, scaleZ: 1 } },
            { type: ERASE_TYPE, config: { target: 'grass', strength: 1, restore: true },
                footprint: { kind: 'stroke', points: [[0, 0], [100, 0]], stamp: { width: 100, depth: 100, corner: 0 } } },
            stripGroup()
        ],
        world: rows
    };
}

const SAVED = '2026-11-05T12:00:00.000Z';

// --- Written, and read back -----------------------------------------------------------

test('a world written and read back is the world it was', () => {
    for (const base of baseIds()) {
        const world = builtWorld(base);
        const read = readEnvironmentDocument(environmentText(environmentDocument(world, { name: 'Sample Valley', savedAt: SAVED })));
        assert.equal(read.ok, true, `${base}: ${read.problems.join('; ')}`);
        assert.deepEqual(read.world, world, `${base}: every row and every placement`);
        assert.equal(read.name, 'Sample Valley');
        assert.equal(read.savedAt, SAVED);
    }
});

test('a document is what a file holds, and shares nothing with the world it was written from', () => {
    const world = builtWorld();
    const document = environmentDocument(world, { name: 'Sample Valley', savedAt: SAVED });
    assert.deepEqual(Object.keys(document), ['format', 'version', 'name', 'savedAt', 'base', 'elements', 'placements']);
    assert.equal(document.format, ENVIRONMENT_FORMAT);
    // Version 1, not the newest the reader reads: a world with nothing of a
    // game's own in it is written exactly as it was before `host` existed, so
    // every file already saved opens wherever it opens now - see D10 and
    // `worldVersion` in `js/host-data.js`.
    assert.equal(document.version, ENVIRONMENT_BASE_VERSION);
    assert.equal(ENVIRONMENT_VERSION, 2, 'and the reader reads the newer one too');
    assert.equal(document.base, 'highlands');
    for (const row of document.elements) assert.deepEqual(Object.keys(row), ROW_FIELDS, 'a row\'s label and note are the element\'s, not the file\'s');
    document.placements[0].config.at[0] = 99;
    document.elements[0].config.height[0] = 1;
    assert.equal(world.placements[0].config.at[0], 1200);
    assert.equal(world.world[0].config.height[0], 250);
    assert.ok(environmentText(document).endsWith('}\n'), 'and its text ends as a file does');
    assert.match(environmentText(document), /\n  "format": "interactive-environment",\n/, 'indented, for a person to read');
});

test('what a footprint settled for the generator is never written, nor taken from a file', () => {
    const world = builtWorld();
    world.placements[1].config.drawn = { line: [1, 2, 3] };
    const document = environmentDocument(world, { savedAt: SAVED });
    assert.ok(!('drawn' in document.placements[1].config));

    const text = environmentText(document).replace('"density": 1,', '"density": 1, "drawn": { "line": [9] },');
    const read = readEnvironmentDocument(text);
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.ok(!('drawn' in read.world.placements[1].config));
});

// --- D3: the format's own name, and the old one read ------------------------------------

/**
 * The package cannot ship a game's name as its format and must not refuse the
 * worlds already written under one, so the reader takes a list of names and
 * the writer takes the one it writes. These three hold the three halves of
 * that: what is written by default, what is read, and what a host may change.
 */
test('the format has a name of its own, and the name an earlier writer wrote is still read', () => {
    assert.equal(ENVIRONMENT_FORMAT, 'interactive-environment');
    assert.equal(READABLE_FORMATS[0], ENVIRONMENT_FORMAT, 'the package\'s own name is what a file is written under');
    assert.ok(READABLE_FORMATS.includes('pilot-matter.environment'), 'and the name the format\'s first writer wrote is read');

    const world = builtWorld();
    for (const format of READABLE_FORMATS) {
        const read = readEnvironmentDocument(environmentText({
            ...environmentDocument(world, { name: 'Sample Valley', savedAt: SAVED }), format
        }));
        assert.equal(read.ok, true, `${format}: ${read.problems.join('; ')}`);
        assert.deepEqual(read.world, world, `${format}: the same world either way`);
    }
});

test('a host writes the format name and the suffix it chooses, and the package\'s by default', () => {
    const world = builtWorld();
    assert.equal(environmentDocument(world, { savedAt: SAVED }).format, ENVIRONMENT_FORMAT);
    assert.equal(environmentDocument(world, { savedAt: SAVED, format: 'demo-app.environment' }).format, 'demo-app.environment');

    assert.equal(environmentFileName('Sample Valley'), `sample-valley${ENVIRONMENT_FILE_SUFFIX}`);
    assert.equal(environmentFileName('Sample Valley', { suffix: '.demo-app.json' }), 'sample-valley.demo-app.json');
});

test('a host hands the reader the names it accepts, and a name on neither list is refused', () => {
    const written = environmentText({ ...environmentDocument(builtWorld(), { savedAt: SAVED }), format: 'demo-app.environment' });
    assert.equal(readEnvironmentDocument(written).ok, false, 'a name the package does not know');
    assert.match(readEnvironmentDocument(written).problems[0], /its format is not "interactive-environment" or "pilot-matter\.environment"/);

    const read = readEnvironmentDocument(written, { formats: [...READABLE_FORMATS, 'demo-app.environment'] });
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.equal(read.world.environment, 'highlands');
});

/**
 * D3's promise, held against a world the format's first writer actually wrote
 * rather than against one written here: the fixture is a copy of a world the
 * simulator this builder was lifted out of ships with its game, kept here as
 * the one proof that nothing already saved is refused. The simulator keeps the
 * original - see `port-map.json`.
 */
test('a world written under an older format name is read back whole', () => {
    const text = readFileSync(new URL('./fixtures/world-older-format.json', import.meta.url), 'utf8');
    const document = JSON.parse(text);
    assert.equal(document.format, 'pilot-matter.environment', 'the fixture is in the older format, unchanged');

    const read = readEnvironmentDocument(text);
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.equal(read.name, document.name);
    assert.equal(read.world.environment, document.base);
    assert.equal(read.world.world.length, document.elements.length);
    assert.equal(read.world.placements.length, document.placements.length);
    assert.deepEqual(
        [...new Set(read.world.placements.map(placement => placement.type))].sort(),
        [GROUP_TYPE, OBJECT_TYPE].sort(),
        'a group of members and an object standing on the ground, both read'
    );
    assert.deepEqual(read.world.start, document.start, 'and the point it is entered from');
    assert.equal(read.world.plane, document.plane, 'and the vehicle it names, carried as the id it is');
});

// --- Names --------------------------------------------------------------------------

test('a world is named as it was given, held to its length, or for the environment it was built on', () => {
    assert.equal(cleanName('  Sample   Valley  '), 'Sample Valley');
    assert.equal(cleanName('x'.repeat(80)).length, ENVIRONMENT_NAME_LIMIT);
    assert.equal(cleanName(7), '');
    assert.equal(defaultEnvironmentName('river-basin'), 'River Basin');
    assert.equal(defaultEnvironmentName('blank-canvas'), 'Blank Canvas');
    assert.equal(environmentDocument(builtWorld('dune-sea'), { savedAt: SAVED }).name, 'Dune Sea');
    assert.equal(environmentDocument({ environment: 'nowhere' }, { savedAt: SAVED }).base, 'highlands', 'an unknown base written as the default');
});

test('a world\'s file is its name in lower case with hyphens', () => {
    assert.equal(ENVIRONMENT_FILE_SUFFIX, '.environment.json');
    assert.equal(environmentFileName('Sample Valley'), 'sample-valley.environment.json');
    assert.equal(environmentFileName('  Acme Corp: North / South!  '), 'acme-corp-north-south.environment.json');
    assert.equal(environmentFileName(''), 'environment.environment.json');
    assert.equal(environmentFileName('***'), 'environment.environment.json');
});

// --- Held to what the builder allows ---------------------------------------------------

test('every range a file sets is held to its bounds, and nothing it leaves out is added', () => {
    const document = environmentDocument(builtWorld(), { savedAt: SAVED });
    document.placements[0].config.height = [-50, 99999];
    document.placements[1].config.density = 7;
    document.elements[0].config.height = [-10, 50000];
    const read = readEnvironmentDocument(JSON.stringify(document));
    assert.equal(read.ok, true, read.problems.join('; '));

    const { low, high } = getElement('mountain').ranges.height;
    assert.deepEqual(read.world.placements[0].config.height, [low, high], 'a placement\'s range');
    assert.equal(read.world.placements[1].config.density, 1);
    assert.deepEqual(read.world.world[0].config.height, [low, high], 'and a row\'s');
    assert.deepEqual(Object.keys(read.world.placements[0].config), ['count', 'at', 'height'], 'no range added that the file left out');
    assert.equal(read.world.placements.find(p => p.type === ERASE_TYPE).config.restore, true, 'and what is no range kept as it was');
});

/**
 * A group's figures were the one kind the reader let through: its branch
 * answered before the clamp every other placement goes through, so a file
 * saying `width: -5000` was read with no problem named and kept at -5000.
 * `groupConfig` holds them again when the ground is drawn, so nothing was
 * drawn wrong - but the dock, whose rows declare the group's bounds, and the
 * file saved next both still said the figure the file came with, and a world
 * loaded and saved carried it forward every time.
 *
 * The bounds were handed in while `js/templates.js` was not here; Phase 7
 * brought it, so the case is the source's again - the bounds the group declares
 * and the figures `groupConfig` builds the strip at, held equal.
 */
test('a group\'s figures are held to its bounds too, so the figure kept is the strip drawn', () => {
    const strip = getElement('runway').ranges;
    assert.deepEqual(
        [GROUP_RANGES.length.low, GROUP_RANGES.length.high, GROUP_RANGES.width.low, GROUP_RANGES.width.high],
        [strip.length.low, strip.length.high, strip.width.low, strip.width.high],
        'and the bounds a group declares are the strip element\'s own',
    );

    const document = environmentDocument(builtWorld(), { savedAt: SAVED });
    const group = document.placements.find(placement => placement.type === GROUP_TYPE);
    Object.assign(group.config, { heading: 123456, length: 1e9, width: -5000 });

    const read = readEnvironmentDocument(JSON.stringify(document));
    assert.equal(read.ok, true, read.problems.join('; '));

    const kept = read.world.placements.find(placement => placement.type === GROUP_TYPE);
    assert.equal(kept.config.length, GROUP_RANGES.length.high, 'a length past the longest strip');
    assert.equal(kept.config.width, GROUP_RANGES.width.low, 'and a width under the narrowest');
    assert.deepEqual(
        [kept.config.heading, kept.config.length, kept.config.width],
        [groupConfig(kept).heading, groupConfig(kept).length, groupConfig(kept).width],
        'the figures kept are the ones the strip is built at',
    );
});

/**
 * The bounds are the panel's, and both sides read the one pair in
 * `js/support/panel-fields.js`: a shade the panel refuses and the reader took
 * would be a world that opens holding a colour no press could have reached.
 * This was a reader option while the panel was not here; the option is gone and
 * the pair is read off the support layer by name, so the case holds the two
 * equal rather than holding what was handed in.
 */
test('a row\'s shades are held to what a shade may be', () => {
    const document = environmentDocument(builtWorld(), { savedAt: SAVED });
    const water = document.elements.find(row => row.type === 'water');
    water.shades.color = { light: 50, dark: -3 };
    const read = readEnvironmentDocument(JSON.stringify(document));
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.deepEqual(read.world.world.find(row => row.type === 'water').shades.color,
        { light: SHADE_RANGE.high, dark: SHADE_RANGE.low });
    assert.deepEqual({ light: SHADE_RANGE.high, dark: SHADE_RANGE.low }, { light: 2, dark: 0.2 },
        'and the pair is the one the panel draws a gradient end between');
});

/**
 * The length and the trimming were handed in while `js/outliner.js` was not
 * here; Phase 7 brought it, so what the reader holds a name to is the
 * outliner's own declaration.
 */
test('a placement\'s name is held to the length the outliner declares', () => {
    const named = (name) => {
        const document = environmentDocument(builtWorld(), { savedAt: SAVED });
        document.placements[0].name = name;
        return document;
    };

    const long = readEnvironmentDocument(JSON.stringify(named('x'.repeat(PLACEMENT_NAME_LIMIT + 1))));
    assert.equal(long.ok, false);
    assert.match(long.problems[0],
        new RegExp(`placements\\[0\\]: name is longer than ${PLACEMENT_NAME_LIMIT} characters`));

    const held = readEnvironmentDocument(JSON.stringify(named('  North   Peak  ')));
    assert.equal(held.ok, true, held.problems.join('; '));
    assert.equal(held.world.placements[0].name, 'North Peak');

    const blank = readEnvironmentDocument(JSON.stringify(named('   ')));
    assert.equal(blank.ok, true, blank.problems.join('; '));
    assert.equal('name' in blank.world.placements[0], false, 'a name of nothing but space is no name at all');
});

/**
 * The clamp was handed in while `js/start-point.js` was not here; Phase 7
 * brought it, so a point past the reach is held to the reach the start point
 * itself declares.
 */
/**
 * The world's vehicle is two questions, and the file answers both of its own.
 *
 * A reference to a model has to name a model this file carries, and one offered
 * as a vehicle: that is the asset's question, asked against the file's own
 * `assets`. An id that is no reference has to be an id, which is
 * `js/vehicles.js`'s `isVehicleId`. What the reader never asks is whether the
 * game reading the file has a kind by that name - that is `vehicleKnown`, and a
 * reader that asked it would refuse a driving game's world to a flight
 * simulator. Phase 8 settled it; `test/vehicles.test.js` holds the whole of it,
 * with a game that registered two kinds and a game that registered none, and
 * what is here is the file's own half.
 */
test('a world naming a model as its vehicle has to carry that model, and any other id has to be one', () => {
    const named = (plane, assets) => {
        const document = environmentDocument(builtWorld(), { savedAt: SAVED });
        return JSON.stringify({ ...document, plane, ...(assets ? { assets } : {}) });
    };

    const missing = readEnvironmentDocument(named('asset:a-0123456789abcdef'));
    assert.equal(missing.ok, false);
    assert.deepEqual(missing.problems, ['plane: no vehicle is called "asset:a-0123456789abcdef"']);

    const carried = readEnvironmentDocument(named('any-id-a-host-registered'));
    assert.equal(carried.ok, true, carried.problems.join('; '));
    assert.equal(carried.world.plane, 'any-id-a-host-registered',
        'and an id that is no reference is carried, whatever this game has registered');

    const notAnId = readEnvironmentDocument(named(42));
    assert.equal(notAnId.ok, false, 'but it still has to be an id');
    assert.deepEqual(notAnId.problems, ["plane: 42 is not a vehicle's id"]);

    const none = readEnvironmentDocument(named(null));
    assert.equal(none.ok, true, none.problems.join('; '));
    assert.equal('plane' in none.world, false, 'a world naming none carries no field');
});

test('a start point is carried, and clamped by what the start point declares', () => {
    const world = { ...builtWorld(), start: { at: [1200, -800], heading: 90, heightFeet: 1000 } };
    const read = readEnvironmentDocument(environmentText(environmentDocument(world, { savedAt: SAVED })));
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.deepEqual(read.world.start, world.start, 'a point inside the reach, carried as it was written');

    const far = { ...builtWorld(), start: { at: [START_REACH * 3, -800], heading: 450, heightFeet: 1e9 } };
    const held = readEnvironmentDocument(environmentText(environmentDocument(far, { savedAt: SAVED })));
    assert.equal(held.ok, true, held.problems.join('; '));
    assert.deepEqual(held.world.start.at, [START_REACH, -800], 'and one past it held to the reach');
    assert.equal(held.world.start.heading, 90, 'the heading wrapped onto the compass');
    assert.ok(held.world.start.heightFeet < 1e9, 'and the height held inside the band it may be set in');
});

// --- Refused whole ----------------------------------------------------------------------

/** A good document to break one thing in. */
function good() {
    return JSON.parse(JSON.stringify(environmentDocument(builtWorld(), { name: 'Sample Valley', savedAt: SAVED })));
}

const BROKEN = [
    ['not JSON', () => '{ "format": ', /not JSON/],
    ['a list', () => '[]', /holds no object/],
    ['a number', () => '7', /holds no object/],
    ['another format', () => ({ ...good(), format: 'something-else' }), /format is not "interactive-environment" or "pilot-matter\.environment"/],
    ['no format', () => { const d = good(); delete d.format; return d; }, /format/],
    ['no version', () => { const d = good(); delete d.version; return d; }, /^version/],
    ['a version of nought', () => ({ ...good(), version: 0 }), /^version/],
    ['a fractional version', () => ({ ...good(), version: 1.5 }), /^version/],
    ['a newer version', () => ({ ...good(), version: ENVIRONMENT_VERSION + 1 }), /newer builder/],
    ['an unknown field', () => ({ ...good(), weather: 'storm' }), /^weather: not a field/],
    ['no base', () => { const d = good(); delete d.base; return d; }, /^base/],
    ['an unknown base', () => ({ ...good(), base: 'atlantis' }), /^base: no environment the builder offers is called "atlantis"/],
    ['a name that is not text', () => ({ ...good(), name: 42 }), /^name: not text/],
    ['a name too long', () => ({ ...good(), name: 'x'.repeat(ENVIRONMENT_NAME_LIMIT + 1) }), /^name: longer than/],
    ['a time that is not text', () => ({ ...good(), savedAt: 12 }), /^savedAt/],
    ['elements that are no list', () => ({ ...good(), elements: {} }), /^elements: not a list/],
    ['an element of no kind', () => { const d = good(); d.elements[0].type = 'volcano'; return d; }, /^elements\[0\]: no element is called "volcano"/],
    ['an element with no config', () => { const d = good(); delete d.elements[1].config; return d; }, /^elements\[1\]: config is not an object/],
    ['an element with a stray field', () => { const d = good(); d.elements[0].label = 'MINE'; return d; }, /^elements\[0\]: label is not a field/],
    ['shades that are not shades', () => { const d = good(); d.elements.find(r => r.type === 'water').shades.color = 'blue'; return d; }, /shades\.color: not a light and a dark/],
    ['placements that are no list', () => ({ ...good(), placements: 'all of them' }), /^placements: not a list/],
    ['a placement of no kind', () => { const d = good(); d.placements[0].type = 'castle'; return d; }, /^placements\[0\]: nothing the builder places is called "castle"/],
    ['a placement with no type', () => { const d = good(); delete d.placements[0].type; return d; }, /^placements\[0\]: nothing the builder places/],
    ['a placement that is not one', () => { const d = good(); d.placements[0] = 'mountain'; return d; }, /^placements\[0\]: not a placement/],
    ['a config that is no object', () => { const d = good(); d.placements[0].config = [1, 2]; return d; }, /^placements\[0\]: config is not an object/],
    ['a footprint that is no region', () => { const d = good(); d.placements[1].footprint = { kind: 'blob' }; return d; }, /^placements\[1\]: footprint is not a region/],
    ['a clip that is no region', () => { const d = good(); d.placements[2].clip = { kind: 'rect' }; return d; }, /^placements\[2\]: clip is not a region/],
    ['a seed that is no number', () => { const d = good(); d.placements[0].seed = 'seven'; return d; }, /^placements\[0\]: seed is not a number/],
    ['a point that is no point', () => { const d = good(); d.placements[0].config.at = ['east', 3]; return d; }, /^placements\[0\]: at is not a point/],
    ['a group with no template', () => { const d = good(); delete d.placements[6].template; return d; }, /^placements\[6\]: template is not named/],
    ['a group inside a group', () => { const d = good(); d.placements[6].members.push(structuredClone(d.placements[6])); return d; }, /members\[\d+\]: a group may not stand inside a group/],
    ['a member of no kind', () => { const d = good(); d.placements[6].members[0].type = 'castle'; return d; }, /^placements\[6\]\.members\[0\]: nothing the builder places/]
];

test('a file that is not a whole environment is refused whole, its first problem named', () => {
    for (const [name, make, first] of BROKEN) {
        const made = make();
        const read = readEnvironmentDocument(typeof made === 'string' ? made : JSON.stringify(made));
        assert.equal(read.ok, false, `${name} should be refused`);
        assert.equal(read.world, null, `${name}: nothing read`);
        assert.match(read.problems[0] ?? '', first, `${name}: ${read.problems[0]}`);
    }
});

test('every problem with a file is listed, the first first', () => {
    const document = good();
    document.weather = 'storm';
    document.name = 42;
    document.placements[0].type = 'castle';
    const read = readEnvironmentDocument(JSON.stringify(document));
    assert.deepEqual(read.problems.map(problem => problem.split(':')[0]), ['weather', 'name', 'placements[0]']);
});

test('reading never throws, whatever it is handed', () => {
    for (const given of [undefined, null, 7, {}, [], '', 'null', '"text"', 'true', `${'['.repeat(5000)}${']'.repeat(5000)}`]) {
        const read = readEnvironmentDocument(given);
        assert.equal(read.ok, false, JSON.stringify(given)?.slice(0, 20));
        assert.ok(read.problems.length > 0);
    }
});

test('a file larger than an environment may be is refused before it is parsed', () => {
    assert.equal(ENVIRONMENT_FILE_LIMIT, 50 * 1024 * 1024);
    const huge = 'x'.repeat(ENVIRONMENT_FILE_LIMIT + 1);
    assert.match(readEnvironmentDocument(huge).problems[0], /larger than an environment file may be/);
});

// --- The schema ---------------------------------------------------------------------------

test('the schema names the same fields, the same required ones and the same limits as the module', () => {
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
    assert.deepEqual(Object.keys(schema.properties), DOCUMENT_FIELDS);
    assert.deepEqual(schema.required, DOCUMENT_REQUIRED);
    assert.equal(schema.additionalProperties, false);
    assert.deepEqual(schema.properties.format.enum, [...READABLE_FORMATS], 'every name the reader accepts, and no other');
    assert.equal(schema.properties.version.maximum, ENVIRONMENT_VERSION);
    assert.equal(schema.properties.name.maxLength, ENVIRONMENT_NAME_LIMIT);
    assert.deepEqual(schema.properties.base.enum, BUILDER_ENVIRONMENTS.map(environment => environment.id));
    assert.deepEqual(schema.$defs.elementType.enum, [...ELEMENTS_BY_ID.keys()]);
    assert.deepEqual(Object.keys(schema.$defs.row.properties), ROW_FIELDS);
    assert.deepEqual(
        [...schema.$defs.elementType.enum, ...schema.$defs.placement.properties.type.anyOf[1].enum],
        placementTypes()
    );
    // Not in the source's version of this case, and the one list in the schema
    // nothing held: a tool added to the group and never written here would
    // have its strokes refused by the schema and taken by the reader, which
    // only shows when a hand-made world is validated.
    assert.deepEqual(schema.$defs.placement.properties.tool.enum, [...SCULPT_TOOL_IDS]);
});

test('the schema is the package\'s own, and names no game', () => {
    assert.equal(schema.$id, 'https://isocialpractice.github.io/interactive-environment-builder/schemas/environment.schema.json');
    assert.equal(schema.title, 'Interactive environment');
    const text = JSON.stringify(schema);
    // What is left of the format's first writer, and all that may be: the name
    // a file it wrote carries, which the reader has to accept by name.
    assert.deepEqual(text.match(/pilot-matter/g), ['pilot-matter'], 'only the older format name');

    // Every word the schema says about the format, which is the part a reader
    // of any game reads. The field names themselves are exempt - `plane`,
    // `fliesLike` and the `uses` keys are what every world already written
    // carries, and renaming one refuses those worlds.
    const prose = [];
    const walk = (node) => {
        if (Array.isArray(node)) return node.forEach(walk);
        if (node == null || typeof node !== 'object') return;
        if (typeof node.description === 'string') prose.push(node.description);
        for (const [key, value] of Object.entries(node)) if (key !== 'description') walk(value);
    };
    walk(schema);
    assert.ok(prose.length > 40, `${prose.length} descriptions read`);
    for (const word of ['flight', 'flown', 'flies', 'aircraft', 'pilot', 'runway']) {
        const said = prose.filter(line => new RegExp(word, 'i').test(line));
        assert.deepEqual(said, [], `the schema still says "${word}": ${said[0]}`);
    }

    // An aeroplane may be named, and only as one example among several of what
    // a game's players travel in, because a flight simulator is one of the
    // games this package serves and not the shape of its format.
    for (const line of prose.filter(each => /plane/i.test(each))) {
        assert.match(line, /a car/, `an aeroplane named on its own: ${line}`);
    }
});

/**
 * Node has no JSON Schema validator installed, so this is one: the parts of
 * the 2020-12 vocabulary the schema uses, and nothing more. It is what lets a
 * hand-made document be read the way the schema says, rather than the way this
 * test's author thought the schema said.
 */
function valid(value, rule, root = schema) {
    if (rule === true || rule == null) return true;
    if (rule.$ref) return valid(value, rule.$ref.replace('#/', '').split('/').reduce((at, key) => at[key], root), root);
    const kind = Array.isArray(value) ? 'array' : value === null ? 'null' : Number.isInteger(value) ? 'integer' : typeof value;
    if (rule.type) {
        const types = [rule.type].flat();
        if (!types.some(type => type === kind || (type === 'number' && kind === 'integer'))) return false;
    }
    if ('const' in rule && JSON.stringify(value) !== JSON.stringify(rule.const)) return false;
    if (rule.enum && !rule.enum.some(each => JSON.stringify(each) === JSON.stringify(value))) return false;
    if (rule.minimum != null && !(value >= rule.minimum)) return false;
    if (rule.maximum != null && !(value <= rule.maximum)) return false;
    if (rule.maxLength != null && typeof value === 'string' && value.length > rule.maxLength) return false;
    if (rule.minLength != null && typeof value === 'string' && value.length < rule.minLength) return false;
    if (kind === 'array') {
        if (rule.minItems != null && value.length < rule.minItems) return false;
        if (rule.maxItems != null && value.length > rule.maxItems) return false;
        if (rule.items && !value.every(item => valid(item, rule.items, root))) return false;
    }
    if (kind === 'object') {
        for (const key of rule.required ?? []) if (!(key in value)) return false;
        for (const [key, item] of Object.entries(value)) {
            if (rule.properties && key in rule.properties) {
                if (!valid(item, rule.properties[key], root)) return false;
            } else if (rule.additionalProperties === false) {
                return false;
            } else if (typeof rule.additionalProperties === 'object' && !valid(item, rule.additionalProperties, root)) {
                return false;
            }
        }
    }
    if (rule.anyOf && !rule.anyOf.some(each => valid(value, each, root))) return false;
    if (rule.allOf && !rule.allOf.every(each => valid(value, each, root))) return false;
    if (rule.not && valid(value, rule.not, root)) return false;
    if (rule.if && valid(value, rule.if, root) && rule.then && !valid(value, rule.then, root)) return false;
    return true;
}

test('a written document is one the schema takes', () => {
    for (const base of baseIds()) {
        assert.ok(valid(environmentDocument(builtWorld(base), { name: 'Sample Valley', savedAt: SAVED }), schema), base);
    }
});

/** And the world the format's first writer wrote, unchanged, which is D3's promise again. */
test('a world written under an older format name is one the schema takes', () => {
    const document = JSON.parse(readFileSync(new URL('./fixtures/world-older-format.json', import.meta.url), 'utf8'));
    assert.ok(valid(document, schema));
});

test('a hand-made document is taken or refused the way the schema says', () => {
    const made = [good(), { format: ENVIRONMENT_FORMAT, version: 1, base: 'lakeside' },
        { ...good(), $schema: './environment.schema.json' }];
    for (const [, make] of BROKEN) {
        const document = make();
        if (typeof document !== 'string') made.push(document);
    }
    // Breaks the schema has no word for - a region's arithmetic, a point's
    // numbers - are the module's alone; every other is both's.
    const moduleOnly = new Set(['a footprint that is no region', 'a clip that is no region', 'a point that is no point']);
    let compared = 0;
    for (const document of made) {
        const name = BROKEN.find(([, make]) => JSON.stringify(make()) === JSON.stringify(document))?.[0];
        if (moduleOnly.has(name)) continue;
        assert.equal(readEnvironmentDocument(JSON.stringify(document)).ok, valid(document, schema), name ?? 'a good document');
        compared++;
    }
    assert.ok(compared >= 25, `${compared} compared`);
});
