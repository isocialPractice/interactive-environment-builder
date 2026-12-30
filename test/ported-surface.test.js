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
import * as objects from '../js/objects.js';
import * as templates from '../js/templates.js';
import * as prefabs from '../js/prefabs.js';
import * as roads from '../js/roads.js';
import * as shapes from '../js/shapes.js';
import * as outliner from '../js/outliner.js';
import * as startPoint from '../js/start-point.js';
import * as assetFit from '../js/asset-fit.js';
import * as conditions from '../js/world-conditions.js';
import * as modeTypes from '../js/mode-types.js';
import * as buildTools from '../js/build-tools.js';
import * as buildPalette from '../js/build-palette.js';
import * as lasso from '../js/lasso.js';
import * as extrude from '../js/extrude.js';
import * as sculptTools from '../js/sculpt-tools.js';
import * as gumball from '../js/gumball.js';
import * as buildSelect from '../js/build-select.js';
import * as buildPicking from '../js/build-picking.js';
import * as buildOverlay from '../js/build-overlay.js';
import * as buildCamera from '../js/build-camera.js';
import * as buildClipboard from '../js/build-clipboard.js';
import * as buildHistory from '../js/build-history.js';
import * as buildMode from '../js/build-mode.js';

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
    elements: 62, footprints: 23, footprinted: 9, erase: 10, sculpt: 41, presets: 15,
    file: 20, io: 5, panel: 38, typed: 11, editor: 69,
    objects: 19, templates: 16, prefabs: 31, roads: 11, shapes: 9, outliner: 8,
    startPoint: 20, assetFit: 54, conditions: 18, modeTypes: 7,
    buildTools: 58, buildPalette: 10, lasso: 25, extrude: 21, sculptTools: 20, gumball: 30,
    buildSelect: 25, buildPicking: 8, buildOverlay: 49, buildCamera: 51, buildClipboard: 5, buildHistory: 15,
    buildMode: 208,
};

/**
 * The names written here that the host module had none of: the answers a
 * module takes as a parameter because the module that gives it is not here
 * yet, and the one name a host option needed. Each is counted apart from the
 * surface above, so closing one in a later phase is a number going down here
 * rather than a count that silently fits.
 */
const STANDING_IN = {
    // Phase 7 closed the four this held before it - the erase's lock, the
    // sculpt's reading of a drag, and the presets' group and object. Phase 8
    // closed the last two, both called `STAND_INS`: what a vehicle is, which
    // the document and the element editor each took as an option. There is no
    // stand-in left anywhere in the package, and every module here but two is
    // exactly the surface the host module had.
    //
    // `fileRow` is the half of a row a file carries. The source builds the
    // whole row in the element editor and imports it here; the layers forbid
    // that, so the document builds its own half and the panel decorates it -
    // which is one name more on this module and none fewer on the editor,
    // whose `elementRow` is still its own.
    // Phase 17 adds the second, for D10: the source writes one version and
    // reads one, so the version a world is written as was the version, full
    // stop. With `host` there are two - 1 for a world carrying nothing of a
    // game's own, which is every world the builder's own tools make, and 2 for
    // one that does - and `ENVIRONMENT_VERSION` had to stay the newest the
    // reader reads, because that is what every caller of it means by it.
    file: ['fileRow', 'ENVIRONMENT_BASE_VERSION'],
    io: ['ENVIRONMENT_FILE_DESCRIPTION', 'environmentFileTypes'],
    // `js/asset-fit.js` had a stand-in table of its own and never exported it,
    // which is why it was never named here: the runtime entry re-exports it and
    // the document whole, and two tables called `STAND_INS` would have left one
    // of them unreachable in silence. Its three answers are the registry's now,
    // and `js/vehicles.js` is a module with no host original at all, so it has
    // no count above: `test/entry.test.js` is what holds every name of it
    // reachable, and `test/vehicles.test.js` what holds the answers themselves.
    //
    // Phase 10 adds the third, and it is a host option rather than a stand-in
    // for a module still to come: how far a game draws its own world, which the
    // source imports from its own tile grid. The grid itself is the package's
    // and comes with the drawing, but the reach over it is a view distance and
    // so the game's - `docs/host.md` carries the row - which is why this one
    // does not close in a later phase the way the six above did.
    // Phase 16 adds thirteen more, and not one is a stand-in either: they are
    // the arithmetic the source's one fixed table of presses never needed. The
    // source orbits, pans and zooms and does nothing else, so a look, a fly, a
    // roll, a dolly, a drag's travel, a frame of the whole canvas, an aim at a
    // new point, the camera's own up and the four readers a scheme is asked
    // through had nowhere in it to be. They do not close in a later phase: a
    // program the builder follows is a program whose controls this package has
    // to be able to answer, which is what the module gained them for.
    //
    // Phase 18 adds the last two, and they are the clamps the source wrote into
    // each gesture read back off the state instead. The source has one camera
    // over a canvas and holds it over what is being built; the package has a
    // second state, explore, which is the same arithmetic read under wider
    // limits - level and up, and off the ground. A range the state carries is
    // what lets one function serve both, which is the whole of how explore adds
    // no second camera. They do not close in a later phase.
    buildCamera: [
        'DEFAULT_TILE_REACH',
        'DEFAULT_SCHEME', 'cameraOrbitStyle',
        'buildCameraUp', 'aimBuildCamera', 'lookBuildCamera', 'flyBuildCamera',
        'rollBuildCamera', 'dollyBuildCamera', 'dragPixels', 'frameAllBuildCamera',
        'flyIntent', 'isFlyKey', 'isFrameAllKey',
        'pitchRange', 'heightRange',
    ],
    // Phase 11, and both are the registry handed to a session rather than a
    // stand-in for a module still to come. The source reads its own five
    // aeroplanes straight out of a module it imports; a package cannot, so the
    // kinds a game registered are handed in the way the loaded models and the
    // shipped worlds already were, with a getter beside the setter. Neither
    // closes in a later phase: what a car is stays the game's.
    //
    // Phase 17 adds three more, and they are the tool list handed to a session
    // for the same reason: the source declares its tools in one frozen table
    // and reads it by name, so a game adding one of its own had nowhere in it
    // to put it. A session now carries the list it was mounted with, and a game
    // that earns a tool part way through, or has one for one kind of level
    // only, says so through the other two. They do not close in a later phase:
    // what a game's own tool is stays the game's.
    buildMode: [
        'setRegisteredVehicles', 'registeredVehicles',
        'sessionTools', 'addSessionTool', 'removeSessionTool',
    ],
    // Phase 15, and a host option rather than a stand-in: where a game keeps
    // the art. The source's art is beside its own page, so it never had to ask;
    // a package's is beside the package, which is somewhere else the moment a
    // game loads it from a CDN. `artAddress` is the one substitution that
    // answers it, declared beside the one place the folder is written down.
    // It does not close in a later phase - where a game serves art from stays
    // the game's - and `docs/host.md` carries the row.
    // Phase 17, and the four are what opening the list took: the two roles a
    // section may declare, the table that says which kind each role has to be,
    // and the reader that finds a tool's section in a role. The source needs
    // none of them, because the one tool that asks these questions is its own
    // and is declared on its own list under its own words - so both questions
    // could be asked of the mode subject. With the subject back in a host's
    // hands a question asked of it would be a question only that one host could
    // answer yes to. They do not close in a later phase: a role is how the
    // builder knows which of its own pieces of machinery runs a host's section.
    buildTools: ['artAddress', 'SECTION_VEHICLE', 'SECTION_START_POINT', 'SECTION_ROLES', 'sectionInRole'],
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
    // `js/support/format.js`. `CONDITION_FIELDS` was a reader option while
    // `js/world-conditions.js` was not here; Phase 7 brought it, so the name is
    // back on this module reading that module's own list.
    file: ['ENVIRONMENT_FORMAT', 'ENVIRONMENT_FILE_SUFFIX'],
};

test('every export the host module had came across', () => {
    const brought = {
        elements, footprints, footprinted, erase, sculpt, presets, file, io, panel, typed, editor,
        objects, templates, prefabs, roads, shapes, outliner, startPoint, assetFit, conditions, modeTypes,
        buildTools, buildPalette, lasso, extrude, sculptTools, gumball,
        buildSelect, buildPicking, buildOverlay, buildCamera, buildClipboard, buildHistory, buildMode,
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
    for (const entry of ['../js/entry-parts.js', '../js/environment/index.js']) {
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

/**
 * A field carries its strips under a name a reader of any game understands, and
 * the port map says so.
 *
 * The map records renamed names, which are what an import has to be pointed at.
 * A renamed property is the same rename with the same consequence and nothing to
 * point anywhere: Phase 20 rehearsed the switch and the host read `undefined` off
 * every field it built, its own test saying a fresh field had no strips on it. So
 * the entry is written under `field.runways`, which is not a name this module
 * exports and is not read as one.
 */
test('a field records the strips cut into it as strips, and the port map records the rename', () => {
    const field = elements.createField({ size: 1000, segments: 10 });
    assert.deepEqual(field.strips, []);
    assert.equal('runways' in field, false);
    assert.deepEqual(elements.cloneField(field).strips, []);

    const map = JSON.parse(readFileSync(fileURLToPath(new URL('../port-map.json', import.meta.url)), 'utf8'));
    const entry = map.renames['js/environment/elements.js']['field.runways'];
    assert.ok(entry?.startsWith('strips'), 'the map says what the property is called now');
    assert.equal('field.runways' in elements, false, 'and the key is a property rather than an export');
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
    assert.equal(map.rows.filter((row) => row.phase === 7).length, 21,
        'and the placements: ten modules, three cuts into the support layer and eight test files');
    assert.equal(map.rows.filter((row) => row.phase === 8).length, 1,
        'and the vehicle registry: one module, written new');
    assert.equal(map.rows.filter((row) => row.phase === 9).length, 14,
        'and the tools: six modules and eight test files');
    assert.equal(map.rows.filter((row) => row.phase === 10).length, 15,
        'and the pointer, the view and the history: six modules and nine test files');
    for (const row of brought) {
        assert.notEqual(row.from, null, `${row.to} says nothing about where it came from`);
        assert.match(row.version, /^[0-9a-f]{40}$/);
    }

    for (const [path, module] of [
        ['js/environment/elements.js', elements], ['js/element-editor.js', editor],
        ['js/templates.js', templates], ['js/prefabs.js', prefabs],
        ['js/asset-fit.js', assetFit], ['js/world-conditions.js', conditions],
        ['js/build-tools.js', buildTools],
    ]) {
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

/**
 * And nothing the placements export is named for flight either. Of the ten
 * modules this phase brought, six were renamed in nothing at all; the four
 * names below are the whole of what changed, and each is a name a reader sees
 * rather than a word a world file carries.
 */
test('nothing the placements export is named for flight any more', () => {
    for (const [module, name, kind] of [
        [templates, 'STRIP_TEMPLATES', 'object'], [templates, 'stripTemplate', 'function'],
        [assetFit, 'STRIP_LENGTH_LIMIT', 'number'], [assetFit, 'placeAssetStrip', 'function'],
        [assetFit, 'offeredVehicles', 'function'],
        [conditions, 'playedDay', 'function'], [conditions, 'playedFog', 'function'],
        [conditions, 'playedWeather', 'function'],
    ]) {
        assert.equal(typeof module[name], kind, `${name} should be exported`);
    }
    for (const [module, name] of [
        [templates, 'RUNWAY_TEMPLATES'], [templates, 'runwayTemplate'],
        [assetFit, 'RUNWAY_LENGTH_LIMIT'], [assetFit, 'placeAssetRunway'], [assetFit, 'flyablePlanes'],
        [conditions, 'flownDay'], [conditions, 'flownFog'], [conditions, 'flownWeather'],
    ]) {
        assert.equal(name in module, false, `${name} is the name this package left behind`);
    }

    // And the six that were renamed in nothing: their surface is the host
    // module's, name for name, which the count above holds and this says out
    // loud for the words a search would find.
    for (const module of [objects, roads, shapes, outliner, startPoint, modeTypes]) {
        for (const name of Object.keys(module)) {
            assert.ok(!/plane|aircraft|flight|flown|runway|airport|pilot/i.test(name),
                `${name} is named for flight`);
        }
    }
});

/**
 * The words that are still flight's, on purpose, because a world file carries
 * every one of them: the element a strip is placed as, the three roles a loaded
 * model may be put to, the field a model's vehicle is named under, and the four
 * template ids. Renaming any of them would refuse a world already saved.
 */
test('the words a world file carries are untouched, flight and all', () => {
    assert.deepEqual([...assetFit.ASSET_USES], ['plane', 'city', 'runway']);
    for (const format of Object.values(assetFit.ASSET_FORMATS)) {
        for (const use of format.uses) assert.ok(assetFit.ASSET_USES.includes(use), use);
    }
    assert.ok(assetFit.ASSET_FIELDS.includes('fliesLike'));
    assert.deepEqual(templates.STRIP_TEMPLATES.map((each) => each.id),
        ['basic-runway', 'commercial', 'basic-airport', 'commercial-airport']);
    assert.deepEqual([...new Set(templates.STRIP_TEMPLATES.flatMap((each) => each.members.map((m) => m.role)))],
        ['strip', 'apron', 'hangar', 'terminal', 'tower']);
    assert.ok(templates.STRIP_TEMPLATES.every((each) => each.members[0].type === 'runway'));
    assert.deepEqual(file.START_FIELDS, ['at', 'heading', 'heightFeet']);
});

/**
 * The three segment counts the prefabs renamed are not about flight: the field a
 * world is drawn on declares a `DEFAULT_SEGMENTS` of its own - the grid it is
 * sampled at - and the runtime entry re-exports both modules whole, where a
 * star export drops a name two of them declare and drops it in silence. The
 * entry's own check holds that nothing is dropped; this says which collision it
 * was, and that a part's own field is untouched.
 */
test('a part\'s segments and a field\'s are two names, since one entry carries both', () => {
    assert.equal(prefabs.DEFAULT_PART_SEGMENTS, 12);
    assert.equal(elements.DEFAULT_SEGMENTS, 200);
    for (const name of ['DEFAULT_SEGMENTS', 'MIN_SEGMENTS', 'MAX_SEGMENTS']) {
        assert.equal(name in prefabs, name === 'DEFAULT_SEGMENTS' ? false : false,
            `${name} is the name this package left behind on the prefabs`);
    }
    assert.ok(prefabs.PART_FIELDS.includes('segments'), 'and a part is still written with `segments` on it');
    assert.deepEqual(prefabs.readRecipe({ parts: [{ shape: 'cylinder', at: [0, 0, 0], color: 0, radius: 2, height: 2, segments: 2 }] }).problems,
        [`recipe.parts[0]: segments is not ${prefabs.MIN_PART_SEGMENTS} to ${prefabs.MAX_PART_SEGMENTS} sides`]);
});
