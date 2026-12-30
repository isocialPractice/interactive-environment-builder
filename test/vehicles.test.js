/**
 * The vehicle registry - what a game registers its players' vehicles in, and
 * the four answers the builder used to take from the simulator's own
 * `js/planes.js`.
 *
 * The source has no test file for this module, because the source has no such
 * module: it has five aeroplanes and `test/insert-plane.test.js`, whose first
 * eleven cases are about those aeroplanes and are flight's - their recipes,
 * their speeds, the strip each leaves the ground inside, the chase camera's
 * stand-off. None of that comes here. What comes is the shape of the question
 * the builder asked them, and the cases below are written for this module.
 *
 * The second half of the file is the seams Phases 5, 6 and 7 left open, each
 * held with a game that registered two kinds and, where it matters, a game
 * that registered none - because D2's promise is that a game with no vehicles
 * still builds a world.
 *
 * The names are placeholders throughout: a small runabout and a van. The
 * package has no vehicles of its own and never will.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    NO_VEHICLES, NO_VEHICLE_ID, VEHICLE_ID_LIMIT, VEHICLE_NAME_LIMIT,
    DEFAULT_FOOTPRINT, DEFAULT_CLEARANCE,
    isVehicleId, isVehicleKind, vehicleKind, vehicleRegistry,
    vehicleIds, vehicleById, vehicleKnown, defaultVehicleId,
    vehicleCards, vehicleFields, vehicleFootprint, vehicleClearance, vehicleStart
} from '../js/vehicles.js';
import {
    fileRow, environmentDocument, environmentText, readEnvironmentDocument
} from '../js/environment-file.js';
import {
    assetDraft, readAsset, assetForFile, offeredVehicles, assetRef, assetId, ASSET_COLOR, ASSET_HEIGHT
} from '../js/asset-fit.js';
import {
    START_HEIGHT_FEET, START_HEIGHT_LOW, START_HEIGHT_HIGH,
    cleanStartPoint, placeStartPoint, turnStartPoint, startRanges, startRowValues, startFromRows
} from '../js/start-point.js';
import { createEditorState, keepBuiltWorld, builtWorld as keptWorld } from '../js/element-editor.js';
import { getEnvironment, environmentElements } from '../js/environment/presets.js';

/** A game with two kinds registered, named the way a worked example names them. */
const twoKinds = () => vehicleRegistry([
    {
        id: 'city-car', name: 'CITY CAR', note: 'a small runabout', art: 'city-car',
        footprint: { width: 2, length: 4 }, clearance: 2,
        start: { low: 0, high: 20, default: 0 },
        fields: { topSpeed: { kind: 'scalar', low: 40, high: 180, default: 120 } }
    },
    {
        id: 'delivery-van', name: 'DELIVERY VAN', note: 'slower, and it carries things',
        footprint: { width: 2.4, length: 6 }, clearance: 3
    }
]);

// --- What a kind is ---------------------------------------------------------------------

/**
 * A game says an id and a name, and the registry fills in the rest. Everything
 * filled in is a thing the builder has to have an answer for before a person
 * presses anything: how much ground to reserve, how much room over it, what the
 * card reads and which rows the panel draws.
 */
test('a kind is an id and a name, and everything a game left out is filled in', () => {
    const bare = vehicleKind({ id: 'on-foot', name: 'ON FOOT' });
    assert.deepEqual(bare, {
        id: 'on-foot', name: 'ON FOOT', note: '', art: null,
        footprint: DEFAULT_FOOTPRINT, clearance: DEFAULT_CLEARANCE, start: null, fields: {}
    });
    assert.deepEqual(DEFAULT_FOOTPRINT, { width: 1, length: 1 }, 'a square metre: a person standing');
    assert.equal(DEFAULT_CLEARANCE, 2, 'and a couple of metres over them');

    const said = vehicleKind({
        id: 'city-car', name: '  CITY CAR  ', note: '  a small runabout ', art: 'city-car',
        footprint: { width: 2, length: 4 }, clearance: 2.5,
        start: { low: 0, high: 20, default: 4 },
        fields: { topSpeed: { kind: 'scalar', low: 40, high: 180, default: 120 } }
    });
    assert.equal(said.name, 'CITY CAR', 'a name is read without the space round it');
    assert.equal(said.note, 'a small runabout');
    assert.deepEqual(said.footprint, { width: 2, length: 4 });
    assert.equal(said.clearance, 2.5);
    assert.deepEqual(said.start, { low: 0, high: 20, default: 4 });
    assert.deepEqual(said.fields, { topSpeed: { kind: 'scalar', low: 40, high: 180, default: 120 } });

    assert.ok(Object.isFrozen(said), 'frozen, so nothing that reads it rewrites what a game declared');
    assert.ok(Object.isFrozen(said.footprint));
    assert.ok(Object.isFrozen(said.start));
    assert.ok(Object.isFrozen(said.fields));
});

/**
 * A kind that is not one is a mistake in the game's own code, so it is reported
 * where the mistake is - at the mount - rather than at the first press of a
 * tile. `js/mode-types.js` throws for a declaration that is no mode type, for
 * the same reason, and this is the same shape.
 */
test('a value that is no kind is refused where a game registers it', () => {
    const notKinds = [
        null, undefined, 'city-car', 42, [], { name: 'CITY CAR' }, { id: 'city-car' },
        { id: 'city car', name: 'CITY CAR' }, { id: 'city-car', name: '   ' },
        { id: 'city-car', name: 'C'.repeat(VEHICLE_NAME_LIMIT + 1) }
    ];
    for (const no of notKinds) {
        assert.equal(isVehicleKind(no), false, `${JSON.stringify(no ?? null)} is no kind`);
        assert.throws(() => vehicleKind(no), /Not a vehicle kind/);
        assert.throws(() => vehicleRegistry([no]), /Not a vehicle kind/);
    }
    assert.throws(
        () => vehicleRegistry([{ id: 'city-car', name: 'CITY CAR' }, { id: 'city-car', name: 'SMALL CAR' }]),
        /Two vehicle kinds called "city-car"/,
        'two kinds with one id is the mount\'s mistake, not a card that silently wins'
    );
});

/**
 * An id is a run of visible characters with no space and no colon.
 *
 * The colon is the one that matters: a colon is how this format names a thing
 * the file carries rather than a thing a game registered, so a game that
 * registered `asset:car` would have written worlds nothing could tell apart
 * from worlds naming a loaded model.
 */
test('an id has no space in it and no colon, because a colon names a model the file carries', () => {
    for (const id of ['city-car', 'cityCar', 'horse', 'a', '2cv', '1'.repeat(VEHICLE_ID_LIMIT)]) {
        assert.equal(isVehicleId(id), true, id);
    }
    const notIds = [
        null, undefined, 42, {}, [], '', ' ', 'city car', 'city\tcar', 'city\ncar',
        'asset:a-0123456789abcdef', 'game:car', '1'.repeat(VEHICLE_ID_LIMIT + 1)
    ];
    for (const no of notIds) {
        assert.equal(isVehicleId(no), false, `${JSON.stringify(no ?? null)} is no id`);
    }
    assert.equal(isVehicleId(NO_VEHICLE_ID), false, 'the empty string names no kind, so it is no id either');
    assert.equal(NO_VEHICLE_ID, '');
});

// --- What a registry answers ------------------------------------------------------------

test('the kinds answer in the order a game registered them, and the first is what a world is travelled in', () => {
    const vehicles = twoKinds();
    assert.deepEqual(vehicleIds(vehicles), ['city-car', 'delivery-van']);
    assert.equal(defaultVehicleId(vehicles), 'city-car', 'the first registered, and no kind the package named');
    assert.equal(vehicleById(vehicles, 'delivery-van')?.name, 'DELIVERY VAN');
    assert.equal(vehicleById(vehicles, 'trainer'), null);
    assert.ok(Object.isFrozen(vehicles));
});

/**
 * The game's question, which is the half of `isPlaneId` that stayed a game's.
 * A world carrying an id this answers no to is a world built in another game,
 * and the cases further down are what happens to it: it opens.
 */
test('whether this game has a kind by a name is the game\'s own question', () => {
    const vehicles = twoKinds();
    assert.equal(vehicleKnown(vehicles, 'city-car'), true);
    assert.equal(vehicleKnown(vehicles, 'trainer'), false, 'another game\'s kind');
    assert.equal(vehicleKnown(vehicles, null), false);
    assert.equal(isVehicleId('trainer'), true, 'and it is still an id, which is the package\'s own question');
});

test('a game that registered nothing knows no id, offers no card and has no first kind', () => {
    assert.deepEqual(vehicleIds(NO_VEHICLES), []);
    assert.deepEqual(vehicleCards(NO_VEHICLES), []);
    assert.equal(defaultVehicleId(NO_VEHICLES), NO_VEHICLE_ID);
    assert.equal(vehicleKnown(NO_VEHICLES, 'city-car'), false);
    assert.equal(vehicleById(NO_VEHICLES, 'city-car'), null);
    assert.equal(vehicleStart(NO_VEHICLES, 'city-car'), null);
    // And every reading answers the same with nothing passed at all, which is
    // what every caller in the package does today.
    assert.deepEqual(vehicleIds(), []);
    assert.equal(defaultVehicleId(), NO_VEHICLE_ID);
});

/**
 * The cards the section that offers vehicles draws. The shape is the palette's
 * own card, so that section is drawn with the tiles every other section is.
 * The tile that holds it is a tool a game adds, which Phase 17 opens.
 */
test('the cards are the kinds, with the world\'s own live and the label read out under it', () => {
    assert.deepEqual(vehicleCards(twoKinds(), 'delivery-van'), [
        { id: 'city-car', label: 'CITY CAR', name: 'CITY CAR - a small runabout', art: 'city-car', live: false },
        {
            id: 'delivery-van', label: 'DELIVERY VAN', name: 'DELIVERY VAN - slower, and it carries things',
            art: null, live: true
        }
    ]);
    assert.deepEqual(vehicleCards(vehicleRegistry([{ id: 'on-foot', name: 'ON FOOT' }]), 'on-foot'), [
        { id: 'on-foot', label: 'ON FOOT', name: 'ON FOOT', art: null, live: true }
    ], 'a kind with nothing read out under it reads as its label alone');
});

/**
 * The room a kind needs, which is what the builder reserves for it and what
 * says whether a roof is something it can rest on. Nothing in the package reads
 * either yet - the drawing does, in Phase 13 - so what is held here is that a
 * kind carries them and that a kind this game has not got falls back to the
 * builder's own rather than to nothing.
 */
test('the room a kind needs is its own, and the builder\'s for a kind this game has not got', () => {
    const vehicles = twoKinds();
    assert.deepEqual(vehicleFootprint(vehicles, 'delivery-van'), { width: 2.4, length: 6 });
    assert.equal(vehicleClearance(vehicles, 'delivery-van'), 3);
    assert.deepEqual(vehicleFootprint(vehicles, 'trainer'), DEFAULT_FOOTPRINT);
    assert.equal(vehicleClearance(vehicles, 'trainer'), DEFAULT_CLEARANCE);
    assert.deepEqual(
        vehicleFootprint(vehicleRegistry([{ id: 'horse', name: 'HORSE', footprint: { width: -4 } }]), 'horse'),
        { width: DEFAULT_FOOTPRINT.width, length: DEFAULT_FOOTPRINT.length },
        'a footprint of no size is no footprint'
    );
});

/**
 * The rows a game's own panel draws for one of its kinds. The package carries
 * them and reads not one of them: what a city car's top speed is, is the game's
 * business, and the only reason the registry holds the declaration at all is so
 * the game has one place to put it.
 */
test('the rows a game shows for a kind are carried and never read', () => {
    assert.deepEqual(vehicleFields(twoKinds(), 'city-car'),
        { topSpeed: { kind: 'scalar', low: 40, high: 180, default: 120 } });
    assert.deepEqual(vehicleFields(twoKinds(), 'delivery-van'), {}, 'a kind that declares none shows none');
    assert.deepEqual(vehicleFields(twoKinds(), 'trainer'), {}, 'and so does a kind this game has not got');
});

// --- The seam Phase 7 left: how high a start point may be set -----------------------------

/**
 * The question Phase 7 wrote down and left: the builder's floor is a hundred
 * feet above the ground, which is right for an aeroplane and is a hundred feet
 * of air under a car. D2 gives a registered kind the rows the panel shows for
 * it, and this is the one of them the package itself reads.
 */
test('a kind starting on the ground draws its own band, and the builder\'s floor is still the builder\'s', () => {
    const vehicles = twoKinds();
    assert.deepEqual(vehicleStart(vehicles, 'city-car'), { low: 0, high: 20, default: 0 });
    assert.equal(vehicleStart(vehicles, 'delivery-van'), null, 'a kind that says nothing leaves the builder\'s own');

    const ground = startRanges('feet', vehicleStart(vehicles, 'city-car'));
    assert.equal(ground.heightFeet.low, 0, 'a car is set from the ground up');
    assert.equal(ground.heightFeet.high, 20);
    assert.equal(ground.heightFeet.default, 0);

    const air = startRanges('feet');
    assert.equal(air.heightFeet.low, START_HEIGHT_LOW, 'and the builder\'s own band is the one it always was');
    assert.equal(air.heightFeet.high, START_HEIGHT_HIGH);
    assert.equal(air.heightFeet.default, START_HEIGHT_FEET);
    assert.deepEqual(startRanges('feet', vehicleStart(vehicles, 'delivery-van')), air);

    // The point itself, placed and held, inside whichever band it was placed in.
    assert.equal(placeStartPoint([10, 20], null, { low: 0, high: 20, default: 0 }).heightFeet, 0);
    assert.equal(placeStartPoint([10, 20]).heightFeet, START_HEIGHT_FEET);
    assert.equal(cleanStartPoint({ at: [0, 0], heightFeet: 4 }, { low: 0, high: 20 }).heightFeet, 4);
    assert.equal(turnStartPoint(placeStartPoint([0, 0], null, { low: 0, high: 20 }), 90, { low: 0, high: 20 }).heightFeet,
        0, 'turning one does not lift it back into the air');

    // A band given the wrong way round is read as the band it names.
    assert.equal(cleanStartPoint({ at: [0, 0], heightFeet: 15 }, { low: 20, high: 0 }).heightFeet, 15);
});

/**
 * And what a kind's band never touches: the file.
 *
 * `cleanStartPoint` takes the builder's own band unless it is handed another,
 * and the file reader hands it none - so a world is read back against the band
 * every world already saved was written inside, rather than against whatever
 * the game now open lets a person set. That is held here because the reader is
 * where a band would have done the damage.
 */
test('the file is held to the builder\'s own band, whatever band the game now open draws', () => {
    const point = cleanStartPoint({ at: [10, 20], heading: 90, heightFeet: 4 },
        vehicleStart(twoKinds(), 'city-car'));
    assert.equal(point.heightFeet, 4, 'set inside the car\'s band, as the panel sets one');

    const read = written({ ...builtWorld(), start: point });
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.equal(read.world.start.heightFeet, START_HEIGHT_LOW,
        'and held to the builder\'s own floor by the reader, the world still opening');
    assert.equal(read.world.start.heading, 90, 'everything else carried as it was written');

    assert.equal(startRowValues(point, 'feet').heightFeet, 4, 'the row reads what was set');
    assert.equal(startFromRows(point, { heightFeet: 9 }, 'feet', { low: 0, high: 20 }).heightFeet, 9,
        'and a row read back is held to the band it was drawn over');
});

// --- The seams Phases 5 and 6 left: the file's field, and the editor's --------------------

/**
 * A world as the builder keeps one - the smallest of each, since what these
 * cases are about is one field. The rows are built through `fileRow`, which is
 * what the reader rebuilds one as, for the reason
 * `test/environment-file.test.js` gives: the panel's row carries three words no
 * file holds.
 */
function builtWorld(base = 'highlands') {
    return {
        environment: base,
        placements: [],
        world: environmentElements(getEnvironment(base))
            .filter(placement => placement.type !== 'runway')
            .map((placement, at) => fileRow(placement.type, at, placement.config ?? {}))
    };
}

const SAVED = '2026-12-26T12:00:00.000Z';

const written = (world) => readEnvironmentDocument(environmentText(environmentDocument(world, { savedAt: SAVED })));

/**
 * The one that matters most, and the reason `isPlaneId` became two readings.
 *
 * A reader that refused an id it did not know would refuse a driving game's
 * world to a flight simulator - the whole world, its ground and its buildings,
 * over one field. So the field is held to being an id and carried, and whether
 * this game has a kind by that name is asked afterwards, by the game, of what
 * it read.
 */
test('a world naming a kind this game has not got is carried, and the game asks for itself', () => {
    const vehicles = twoKinds();

    const own = written({ ...builtWorld(), plane: 'city-car' });
    assert.equal(own.ok, true, own.problems.join('; '));
    assert.equal(own.world.plane, 'city-car');
    assert.equal(vehicleKnown(vehicles, own.world.plane), true, 'a kind this game registered');

    const other = written({ ...builtWorld(), plane: 'trainer' });
    assert.equal(other.ok, true, other.problems.join('; '));
    assert.equal(other.world.plane, 'trainer', 'another game\'s kind, kept as it was written');
    assert.equal(vehicleKnown(vehicles, other.world.plane), false,
        'and the game is what finds that out, and decides what to do about it');

    // Written out again, untouched, which is the other half of the promise:
    // this game's builder is not where another game's world loses its vehicle.
    assert.equal(written(other.world).world.plane, 'trainer');
});

/** And a world whose vehicle is not an id at all is still refused, with why. */
test('a vehicle that is no id is refused, and one naming a model the file has not got is refused by name', () => {
    const named = (plane) => JSON.stringify({ ...environmentDocument(builtWorld(), { savedAt: SAVED }), plane });

    for (const no of [42, '', ' ', 'city car', { id: 'city-car' }]) {
        const read = readEnvironmentDocument(named(no));
        assert.equal(read.ok, false, `${JSON.stringify(no)} should be refused`);
        assert.deepEqual(read.problems, [`plane: ${JSON.stringify(no)} is not a vehicle's id`]);
    }

    const missing = readEnvironmentDocument(named(assetRef('a-0123456789abcdef')));
    assert.equal(missing.ok, false);
    assert.deepEqual(missing.problems, ['plane: no vehicle is called "asset:a-0123456789abcdef"'],
        'a model is refused by name, because the file is what carries the model');
});

/** A game that registered nothing still builds a world, saves it and reads it back. */
test('a game that registered no vehicles still builds a world, with one and without', () => {
    assert.deepEqual(vehicleIds(NO_VEHICLES), [], 'nothing registered');

    const none = written(builtWorld());
    assert.equal(none.ok, true, none.problems.join('; '));
    assert.equal('plane' in none.world, false, 'a world naming no vehicle carries no field');

    // And one that does name a vehicle, which is what such a game reads when it
    // opens a world another game built.
    const some = written({ ...builtWorld(), plane: 'city-car' });
    assert.equal(some.ok, true, some.problems.join('; '));
    assert.equal(some.world.plane, 'city-car');
    assert.equal(vehicleKnown(NO_VEHICLES, 'city-car'), false, 'which it has no kind by, and opens anyway');
});

/**
 * The editor's half. The source dropped a vehicle the host had no aeroplane by;
 * what it was really doing was cleaning a value a canvas or a file handed it,
 * and that is what is left here. A value that is not an id and not a model is
 * nothing kept, exactly as before; an id is kept, whatever this game registered.
 */
test('the editor keeps the world\'s vehicle whatever this game registered, and keeps nothing that is no id', () => {
    const editor = createEditorState('highlands');

    keepBuiltWorld(editor, 'highlands', false, [], 'highlands', null, { plane: 'city-car' });
    assert.equal(keptWorld(editor).plane, 'city-car');

    keepBuiltWorld(editor, 'highlands', false, [], 'highlands', null, { plane: 'trainer' });
    assert.equal(keptWorld(editor).plane, 'trainer', 'another game\'s kind, kept with the build');

    keepBuiltWorld(editor, 'highlands', false, [], 'highlands', null, { plane: assetRef('a-0123456789abcdef') });
    assert.equal(keptWorld(editor).plane, assetRef('a-0123456789abcdef'), 'and a model the page loaded');

    for (const no of [42, '', 'city car', {}]) {
        keepBuiltWorld(editor, 'highlands', false, [], 'highlands', null, { plane: no });
        assert.equal(keptWorld(editor), null, `${JSON.stringify(no)} is nothing kept`);
    }
});

// --- The seam Phase 7 left: a loaded model offered as a vehicle ---------------------------

/** A model as the step after loading reads one: the smallest file that is one. */
const bytes = new Uint8Array([1, 2, 3, 4]);
const hash = 'f'.repeat(64);
const draftOf = (vehicles) => assetDraft(
    { fileName: 'runabout.glb', format: 'glb', raw: { x: 2, y: 1.4, z: 4 }, triangles: 900, hash, bytes },
    vehicles
);

/**
 * The answer Phase 7 could not give honestly, because it had no first kind to
 * give: what a loaded model is offered as travelling like.
 */
test('a model is offered as travelling like the first kind registered, and as no kind where none was', () => {
    assert.equal(draftOf(twoKinds()).fliesLike, 'city-car');
    assert.equal(draftOf(NO_VEHICLES).fliesLike, NO_VEHICLE_ID, 'no kind named, which is the one honest answer');
    assert.equal(draftOf(undefined).fliesLike, NO_VEHICLE_ID, 'and the answer with no registry passed at all');
});

/**
 * And the file takes both. Phase 7 recorded that the empty string would be
 * refused by the schema's `fliesLike`, which wanted at least one character; the
 * schema takes it now and says what it means, so a game with no vehicles can
 * carry a model in a world file at all.
 */
test('a model travelling like no kind is written and read back, as is one travelling like a kind', () => {
    const schema = JSON.parse(readFileSync(new URL('../schemas/environment.schema.json', import.meta.url), 'utf8'));
    assert.equal('minLength' in schema.$defs.asset.properties.fliesLike, false,
        'the empty string says that no kind is named');
    assert.match(schema.$defs.asset.properties.fliesLike.description, /empty string/);

    for (const [vehicles, expected] of [[twoKinds(), 'city-car'], [NO_VEHICLES, NO_VEHICLE_ID]]) {
        const draft = draftOf(vehicles);
        const { asset, problems } = readAsset(assetForFile({ ...draft, bytes }));
        assert.deepEqual(problems, [], `${expected}: ${problems.join('; ')}`);
        assert.equal(asset.fliesLike, expected);
        assert.equal(asset.id, assetId(hash));
        assert.equal(asset.color, ASSET_COLOR);
        assert.equal(asset.height, ASSET_HEIGHT);
    }
});

/** A model travelling like a kind this game has not got is kept, for the file's reason. */
test('a loaded model is held to travelling like an id, and carries one this game has not got', () => {
    const kept = assetForFile({ ...draftOf(twoKinds()), bytes, fliesLike: 'trainer' });
    assert.deepEqual(readAsset(kept).problems, []);
    assert.equal(readAsset(kept).asset.fliesLike, 'trainer');

    for (const no of [42, null, ' ', 'city car', 'asset:a-0123456789abcdef']) {
        const { asset, problems } = readAsset(assetForFile({ ...draftOf(twoKinds()), bytes, fliesLike: no }));
        assert.equal(asset, null, `${JSON.stringify(no)} should be refused`);
        assert.ok(problems.includes("assets[0]: fliesLike is not a vehicle's id"), problems.join('; '));
    }
});

/**
 * Every vehicle a world can be travelled in: the kinds the game registered and
 * the models its players loaded as one, in that order, which is the order the
 * cards are drawn in.
 */
test('what a world can be travelled in is the game\'s kinds and the models its players loaded', () => {
    const model = { id: 'a-0123456789abcdef', uses: { plane: true, city: false, runway: false } };
    const notOne = { id: 'a-fedcba9876543210', uses: { plane: false, city: true, runway: false } };

    assert.deepEqual(offeredVehicles([model, notOne], twoKinds()),
        ['city-car', 'delivery-van', assetRef('a-0123456789abcdef')]);
    assert.deepEqual(offeredVehicles([model], NO_VEHICLES), [assetRef('a-0123456789abcdef')],
        'a game that registered none is offered its own loaded models and nothing else');
    assert.deepEqual(offeredVehicles([], twoKinds()), ['city-car', 'delivery-van'],
        'and one whose players loaded nothing is offered its own kinds');
    assert.deepEqual(offeredVehicles(), [], 'a game with neither is offered neither');
});

// --- And nothing under js/ is named for flight --------------------------------------------

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const slash = (p) => p.split(sep).join('/');

function modulesUnder(folder) {
    const found = [];
    for (const entry of readdirSync(join(ROOT, folder))) {
        const path = join(ROOT, folder, entry);
        if (statSync(path).isDirectory()) found.push(...modulesUnder(slash(relative(ROOT, path))));
        else if (entry.endsWith('.js')) found.push(slash(relative(ROOT, path)));
    }
    return found;
}

/** The words a flight simulator would use and a driving game would not. */
const FLIGHT = /\b(aeroplanes?|planes?|aircraft|flights?|flies|flown|flying|pilots?)\b/gi;

/**
 * How many times each module says one of those words, and why. The count is
 * held rather than the lines, as `test/ported-surface.test.js` holds export
 * counts rather than names: a word that creeps in makes a number go up, and the
 * fix is either to take the word out or to raise the number and say why here.
 *
 * Every module not named below says none of them - 58 of the 82 - which is what
 * Phase 8 was for; Phase 9 brought five more modules that say none and Phase 10
 * four. Phase 11 brought one that says 31, every one of them the file's own
 * field but two. Phase 12 brought seven modules, three of which say none at
 * all: the picker, the list and the builder's own settings. Phase 13 brought
 * eleven, eight of which say none and the other three only a flat plane of
 * geometry - which is the whole of what a flight simulator's drawing said that
 * a driving game's could not. Phase 14 brought twenty, seventeen of which say
 * none and the other three the camera's own far plane.
 *
 * The figure was written `32 of the 44` from Phase 8 to Phase 10 and was one
 * too many the whole time: thirteen modules were named and forty-four read,
 * which leaves thirty-one. Counted here rather than carried on, since the
 * assertion below has always held the table itself and never this sentence.
 */
const FLIGHT_WORDS = {
    // `plane` is the field a world file writes its vehicle under, and it is one
    // of the three keys an asset's `uses` is written with. Renaming either
    // refuses every world already saved, which `docs/boundary.md` names as the
    // one outcome this port may not have. Nearly all of the three counts below
    // is that one word; the rest is the prose saying why a field in a package
    // that serves driving games is called `plane` at all, and why `isPlaneId`
    // became two readings.
    'js/environment-file.js': 28,
    'js/asset-fit.js': 24,
    'js/element-editor.js': 20,
    // The subject a game's own tool names its section with - `flight:plane`,
    // `flight:start-point` - which is the worked example of a game naming its
    // own in the builder's vocabulary. The names are that game's, quoted.
    'js/mode-types.js': 10,
    // The registry's own prose: an aeroplane, a car and a horse named together
    // as three of the things a game's players travel in, which is the whole
    // point of the module.
    'js/vehicles.js': 5,
    // A plane in the geometric sense - a field is a plane of vertices, and a
    // normal catches the light where a plane does not - and nothing to do with
    // flying.
    'js/environment/elements.js': 3,
    'js/environment/presets.js': 1,
    // Why the height band a start point is set in may be a kind's own: a
    // hundred feet up is right for an aeroplane and is a hundred feet of air
    // under a car.
    'js/start-point.js': 1,
    // The format name an earlier writer wrote, which the reader accepts by name
    // so that no world already saved is refused (D3).
    'js/support/format.js': 1,
    // Where the two field kinds were read from in the source, and - from Phase
    // 12, with cut 1's other half - where the option vocabulary was read from.
    'js/support/panel-fields.js': 2,
    // Phase 9 parked the one row of the tool table that was a host's here, with
    // the tile's id, its mark and its two mode subjects on it; Phase 17 took
    // that row off and the count fell from twenty to eight. What is left is the
    // id itself, `VEHICLE_TOOL`, which the ready-made definition still carries
    // by default - a world already saved carries it and a person's moved key is
    // stored under it - and the prose saying why. The package's own names for
    // the tool are `VEHICLE_TOOL` and `choosesVehicle`, which is why this is a
    // count in a comment and not a name on the entry - see the third case below.
    'js/build-tools.js': 8,
    // Phase 17, and the tile itself, made again out of nothing but the public
    // parts. Every one of the five is the id `plane` or a sentence about why
    // that plain id is the one the definition carries by default.
    'js/vehicle-tool.js': 5,
    // And the module the definition is made with, whose three are the one
    // sentence saying which tile the list was opened for.
    'js/custom-tools.js': 3,
    // Phase 10, and both counts are a plane of geometry rather than one that
    // flies. The pick is a ray read against the ground and not against a flat
    // surface at sea level, which is the whole reason the module exists, and a
    // cell whose four corners lie in a plane is a cell with no twist in it.
    'js/build-picking.js': 2,
    // And Phase 10's other four are the camera's own far plane - the distance
    // past which nothing is drawn - with one more geometric plane: the ground a
    // canvas's far corner rises off.
    //
    // Phase 16 adds three: one more geometric plane, which is the plane a roll
    // turns the view's own up in, and the two readings of the camera control
    // every engine calls a **fly** - a camera moved any way it faces while
    // looking, which is `js/navigation.js`'s `NAV_FLY`. That word is not flight:
    // it is the name a flythrough camera goes by in Unity, in Unreal and in
    // Godot, and `docs/navigation.md` lists it beside a walk and a look as one
    // of the eleven ways a camera is moved. A driving game's builder has a fly
    // camera for the same reason a flight simulator's does, which is that
    // somebody laying out a world has to be able to get across it.
    'js/build-camera.js': 8,
    // Phase 16, and all four are that same camera control: three schemes whose
    // note says what their right button does, and the reader that says a fly's
    // keys are only read while its press is held. The module says nothing about
    // an aeroplane and imports nothing that does: what it holds is which press
    // moves a view, for twelve programs that each move one differently.
    'js/navigation.js': 4,
    // Phase 11, and twenty-nine of the thirty-two are the one field: `plane` is
    // what a world file writes its vehicle under and what the session holds it
    // in, and `uses.plane` is the key that says a loaded model may be used as
    // one. The other two are the registry's own prose, as `js/vehicles.js`'s
    // five are - an aeroplane named beside a car and a horse as three of the
    // things a game's players travel in, and the five the source asked its one
    // question of. Phase 17 added the thirty-second, in the sentence saying
    // that a world's own data is left out while there is none, beside `plane`.
    'js/build-mode.js': 32,
    // Phase 12, at twenty-one, and thirteen after Phase 17: the four that were
    // the tile's two mode subjects went with the row, and so did the band over
    // its cards, which was the simulator's word here and is the host's own
    // heading now. Ten of the thirteen left are the tile's id, `plane`, which a
    // world file carries and a moved key is stored under: the dock's kind, its
    // section's id, and the use key that says a loaded model may be one. Two
    // are `fliesLike`, the field a model names the kind it travels like in.
    // The last is why a kind may declare a height band of its own, the same
    // sentence `js/start-point.js` carries.
    'js/build-panel.js': 13,
    // Phase 12. Three are the tile's id again, in the two rows that say what a
    // click and a drag do with it live and in the question of whether it is
    // built; the fourth is the line saying that a list of a game's own controls
    // stays with the game.
    'js/build-help.js': 4,
    // The format name an earlier writer wrote for a folder's list of worlds,
    // accepted by name for the reason D3 gives the world file's own.
    'js/starter-worlds.js': 1,
    // Where `keyLabel` was read from in the source, which is cut 2.
    'js/support/keys.js': 1,
    // Phase 13, and every one of the eight below is a flat grid of vertices
    // rather than anything that flies: a `PlaneGeometry`, and the far plane a
    // camera is drawn to. The drawing brought eleven modules and this is all
    // the census has to say about them, which is what moving the aeroplane out
    // of the builder in Phase 8 bought.
    'js/support/tiles.js': 2,
    'js/terrain.js': 4,
    'js/terrain-normals.js': 2,
    // Phase 14, and all three are the same geometric plane again: the far
    // plane a camera is drawn to, which the builder lengthens over a canvas
    // and puts back on the way out. Seventeen modules of the view layer say
    // none of these words at all - not the markup, not the dock's renderer,
    // not the keys, not the pointer, and not the screen - which is what moving
    // the aeroplane out of the builder in Phase 8 and the vehicle registry
    // bought: the layer that answers the pointer and the keyboard is the half
    // of the builder closest to a game, and it says nothing about what the
    // game is.
    'js/view/canvas.js': 1,
    'js/view/projection.js': 1,
    'js/view/session.js': 1,
    // Phase 16, and it is the fly again: the line saying that the keys a fly
    // was being made with are let go of when the press it was held under is.
    'js/view/pointer.js': 1,
    // Phase 18, and it is the one sentence the module exists because of: the
    // package has no flight and must not grow one, so a built world had nowhere
    // to be looked at from. Its own half on the screen - `js/view/explore.js` -
    // says none of these words at all, and neither does anything else the phase
    // touched: the state the simulator has in place of explore is the one thing
    // this package could not take, so the module that replaces it is the one
    // place that has to name it.
    'js/explore.js': 1,
};

test('nothing under js/ is named for flight, and every flight word left is one a world file carries', () => {
    const counts = {};
    for (const path of modulesUnder('js')) {
        const said = readFileSync(join(ROOT, path), 'utf8').match(FLIGHT) ?? [];
        if (said.length > 0) counts[path] = said.length;
    }
    assert.deepEqual(counts, FLIGHT_WORDS);
    assert.equal(modulesUnder('js').length, 93, 'and every module was read');
});

/**
 * And the cut itself: nothing under `js/` imports anything named for flight.
 *
 * This is what cut 3 in `docs/boundary.md` actually was, and the counts above
 * are not it. A flight word in a comment is a word about where something came
 * from; a flight word in an `import` is the package reaching into a game.
 * `tools/check-boundary.mjs` already refuses a path that leaves the package, so
 * the five imports of the simulator's own aeroplanes could only have come back
 * as a module of this package named for flight - and that is what this holds
 * against.
 */
test('no module under js/ imports anything named for flight', () => {
    const importing = [];
    for (const path of modulesUnder('js')) {
        for (const line of readFileSync(join(ROOT, path), 'utf8').split('\n')) {
            FLIGHT.lastIndex = 0;
            if (/^\s*(import|export)\b[^\n]*\bfrom\s/.test(line) && FLIGHT.test(line)) {
                importing.push(`${path}: ${line.trim()}`);
            }
        }
    }
    assert.deepEqual(importing, [], `these reach a module named for flight:\n  ${importing.join('\n  ')}`);
});

/**
 * And no name either entry carries is named for flight.
 *
 * The builder's entry is read through `js/entry-parts.js`, which is every name
 * it carries bar the drawing and the mount - the two that reach the renderer,
 * and so the two nothing can import on a bare checkout. `drawWorld`,
 * `mountBuilder`, `createBuilder`, `BUILDER_NEEDS` and `BUILDER_MODELS` are the
 * whole of the difference, and the test above reads `js/index.js` as text like
 * every other module under `js/`.
 */
test('no name either entry carries is named for flight', async () => {
    for (const entry of ['../js/entry-parts.js', '../js/environment/index.js']) {
        const module = await import(entry);
        const said = Object.keys(module).filter((name) => {
            FLIGHT.lastIndex = 0;
            return FLIGHT.test(name);
        });
        assert.deepEqual(said, [], `${entry} carries ${said.join(', ')}`);
    }
});
