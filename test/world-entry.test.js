/**
 * The world\'s own entry - where a game on a built world starts, and which of
 * the kinds the game registered it is travelled in.
 *
 * Five of `test/insert-plane.test.js`\'s fifty-three cases: the ones the session
 * answers, which is the vehicle tile\'s half of that file. The other forty-eight
 * are elsewhere or are not this package\'s at all, and each is accounted for:
 *
 * - **Six** came across in Phase 7, to `test/start-point.test.js`: what a start
 *   point is, moving one, and the rows it is written out as.
 * - **Two** came across in Phase 8, to `test/vehicles.test.js`: the shape of a
 *   registered kind and the height band one declares.
 * - **One** came across in Phase 9, to `test/build-tools.test.js`: that the
 *   vehicle tile does both of its mode types.
 * - **Nine** are the dock, the editor\'s panel and the overlay drawn for them,
 *   and wait for `js/build-panel.js` and `js/panel-view.js` in Phase 12 and the
 *   page\'s own handlers in Phase 14.
 * - **Thirty** are flight: the five aeroplanes\'s recipes and figures, the
 *   flight model they are flown on, the crash rules, the speeds a start opens
 *   at and the chase camera behind them. Those stay with the game, which is
 *   what `js/vehicles.js` exists for.
 *
 * **Two cases read differently here from the source, and both for one reading.**
 * The source asks its own five aeroplanes whether an id names a vehicle, and so
 * asks one question where this package asks two - see the note at the top of
 * `js/build-mode.js`, and the table in `js/vehicles.js`. Choosing a kind is held
 * to what the game registered, as the source held it to its five; reading a
 * kept world\'s field is held only to the field\'s own shape and carries whatever
 * it says, as `js/environment-file.js` and `js/element-editor.js` already do,
 * so a world built in one game opens in another.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SIZE } from '../js/environment/elements.js';
import { environmentDocument, environmentText, readEnvironmentDocument } from '../js/environment-file.js';
import { START_HEIGHT_FEET } from '../js/start-point.js';
import { vehicleRegistry, vehicleIds, NO_VEHICLES } from '../js/vehicles.js';
import { VEHICLE_TOOL } from '../js/build-tools.js';
import { WITH_VEHICLE_TILE } from './fixtures/vehicle-tile.js';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, loadCanvas,
    buildStartPoint, setBuildStartPoint, turnBuildStartPoint, writeBuildStartPoint, clearBuildStartPoint,
    buildVehicle, chooseBuildVehicle, setRegisteredVehicles, registeredVehicles,
    sessionWorld, replacesBuild, requestLoad, requestLeave, answerConfirm,
    dropDraft, layStroke, acceptDraft, committedPlacements, chooseStripTemplate, insertTemplate,
    setWorldConditions, worldConditionValues, buildConditions, buildModeEnvironment,
    REPLACE_WORLD, CONFIRM_YES, CONFIRM_NO, BUILD_FROM_TITLE
} from '../js/build-mode.js';

/**
 * Three kinds a game registered, standing where the source\'s five aeroplanes
 * stand. Driving kinds rather than flying ones, because the whole of what this
 * port is for is that the builder does not know which it is serving.
 */
const KINDS = () => vehicleRegistry([
    { id: 'city-car', name: 'CITY CAR', note: 'a small runabout', footprint: { width: 2, length: 4 } },
    { id: 'delivery-van', name: 'DELIVERY VAN', footprint: { width: 2.4, length: 6 }, clearance: 3 },
    { id: 'tractor', name: 'TRACTOR', footprint: { width: 2.2, length: 4.4 } }
]);

/** A canvas with the vehicle tile live and those three kinds registered. */
function vehicleCanvas(environment = 'highlands') {
    const state = createBuildState(WITH_VEHICLE_TILE);
    setRegisteredVehicles(state, KINDS());
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, environment);
    assert.equal(chooseBuildTool(state, VEHICLE_TOOL), true, 'the vehicle tile can be chosen');
    return state;
}

test('a session is handed the kinds a game registered, and one handed none knows no kind', () => {
    const bare = createBuildState(WITH_VEHICLE_TILE);
    assert.equal(registeredVehicles(bare), NO_VEHICLES, 'a session starts with none');

    const state = vehicleCanvas();
    assert.deepEqual(vehicleIds(registeredVehicles(state)), ['city-car', 'delivery-van', 'tractor']);
    assert.equal(chooseBuildVehicle(state, 'city-car'), true);

    // A game that registers nothing still builds a world: it is the card that
    // goes, not the canvas.
    const none = createBuildState(WITH_VEHICLE_TILE);
    openBuildMode(none, BUILD_FROM_TITLE);
    beginCanvas(none, 'highlands');
    chooseBuildTool(none, VEHICLE_TOOL);
    assert.equal(chooseBuildVehicle(none, 'city-car'), false, 'no kind is registered, so no card is offered');
    assert.equal(buildVehicle(none), null);
    assert.equal(setBuildStartPoint(none, [0, 0]), true, 'and the start point is placed as it always was');

    assert.equal(setRegisteredVehicles(bare, null), NO_VEHICLES, 'nothing handed in is no registry');
});

test('a click puts the one start point down, a second moves it, and its knob and rows turn and write it', () => {
    const state = vehicleCanvas();
    assert.equal(buildStartPoint(state), null);
    assert.equal(setBuildStartPoint(state, [100, 200]), true);
    assert.deepEqual(buildStartPoint(state), { at: [100, 200], heading: 0, heightFeet: START_HEIGHT_FEET });

    assert.equal(turnBuildStartPoint(state, 135), true);
    assert.equal(turnBuildStartPoint(state, 135), false, 'a turn to where it already points is no turn');
    assert.equal(setBuildStartPoint(state, [500, 600]), true);
    assert.deepEqual(buildStartPoint(state), { at: [500, 600], heading: 135, heightFeet: START_HEIGHT_FEET }, 'moved, still pointing the same way');

    assert.equal(writeBuildStartPoint(state, { at: [1, 2], heading: 10, heightFeet: 3000 }), true);
    assert.deepEqual(buildStartPoint(state), { at: [1, 2], heading: 10, heightFeet: 3000 });
    assert.equal(writeBuildStartPoint(state, { at: 'nowhere' }), false);
    assert.equal(setBuildStartPoint(state, null), false);

    assert.equal(clearBuildStartPoint(state), true);
    assert.equal(buildStartPoint(state), null, 'CLEAR takes it away');
    assert.equal(clearBuildStartPoint(state), false, 'and there is then nothing to take');
    assert.equal(turnBuildStartPoint(state, 90), false, 'nor anything to turn');
    assert.equal(writeBuildStartPoint(state, { at: [1, 2] }), false, 'nor to write');
});

test('a kind is chosen from the ones the game registered, and none is chosen until one is', () => {
    const state = vehicleCanvas();
    assert.equal(buildVehicle(state), null);
    assert.equal(chooseBuildVehicle(state, 'hovercraft'), false, 'a kind this game has not got offers no card');
    assert.equal(chooseBuildVehicle(state, 'delivery-van'), true);
    assert.equal(chooseBuildVehicle(state, 'delivery-van'), false, 'the kind already chosen is no change');
    assert.equal(buildVehicle(state), 'delivery-van');
});

test('the world\'s own entry is not changed off a canvas, or under a question', () => {
    const off = createBuildState(WITH_VEHICLE_TILE);
    setRegisteredVehicles(off, KINDS());
    assert.equal(setBuildStartPoint(off, [0, 0]), false);
    assert.equal(chooseBuildVehicle(off, 'city-car'), false);
    assert.equal(buildStartPoint(off), null);
    assert.equal(buildVehicle(off), null);

    const asking = vehicleCanvas();
    setBuildStartPoint(asking, [0, 0]);
    requestLeave(asking);
    assert.equal(setBuildStartPoint(asking, [9, 9]), false);
    assert.equal(turnBuildStartPoint(asking, 90), false);
    assert.equal(clearBuildStartPoint(asking), false);
    assert.equal(chooseBuildVehicle(asking, 'city-car'), false);
    assert.deepEqual(buildStartPoint(asking).at, [0, 0]);
});

test('the start point and the vehicle go with the world: saved, kept on the way out, and a load asks before taking them', () => {
    const state = vehicleCanvas();
    assert.equal('start' in sessionWorld(state) || 'plane' in sessionWorld(state), false, 'a world with neither carries neither');
    assert.equal(replacesBuild(state), false);

    setBuildStartPoint(state, [100, 200]);
    assert.equal(replacesBuild(state), true, 'a start point placed is something a load would take away');
    assert.deepEqual(requestLoad(state), { confirm: REPLACE_WORLD });
    answerConfirm(state, CONFIRM_NO);

    chooseBuildVehicle(state, 'tractor');
    const world = sessionWorld(state);
    assert.deepEqual(world.start, { at: [100, 200], heading: 0, heightFeet: START_HEIGHT_FEET });
    assert.equal(world.plane, 'tractor', 'written under the word every world file already carries');
    world.start.at[0] = 9;
    assert.equal(buildStartPoint(state).at[0], 100, 'a copy, sharing nothing with the canvas');

    requestLeave(state);
    const answered = answerConfirm(state, CONFIRM_YES);
    assert.equal(answered.keep, true);
    assert.deepEqual(answered.start, { at: [100, 200], heading: 0, heightFeet: START_HEIGHT_FEET });
    assert.equal(answered.plane, 'tractor');

    const chosen = vehicleCanvas();
    chooseBuildVehicle(chosen, 'city-car');
    assert.equal(replacesBuild(chosen), true, 'and so is a kind chosen');
});

/**
 * A canvas opens with the entry it was kept or saved with - and carries a kind
 * this game has not registered, where the source dropped one it had no
 * aeroplane by.
 *
 * That is the one reading in this file that is not the source\'s, and it is the
 * same reading `keepBuiltWorld` took in Phase 6 and the document\'s reader in
 * Phase 5: a world names its kind by an id, and a builder that refused an id it
 * did not know would refuse a driving game\'s whole world - its ground, its
 * buildings and all - to a flight simulator, over one field. So the field is
 * held to being an id and carried, and a game that wants the simulator\'s
 * strictness asks `vehicleKnown` of what it read. What the tile *offers* is
 * still only what the game registered, which the case above holds.
 */
test('a canvas opens with the entry it was kept or saved with, and carries a kind it does not know', () => {
    const state = createBuildState(WITH_VEHICLE_TILE);
    setRegisteredVehicles(state, KINDS());
    openBuildMode(state, undefined, {
        environment: 'lakeside', placements: [], world: [],
        start: { at: [10, 20], heading: 90, heightFeet: 800 }, plane: 'city-car'
    });
    assert.deepEqual(buildStartPoint(state), { at: [10, 20], heading: 90, heightFeet: 800 });
    assert.equal(buildVehicle(state), 'city-car');
    assert.equal(replacesBuild(state), false, 'what it opened with is not a change');

    const loading = vehicleCanvas();
    assert.equal(loadCanvas(loading, { environment: 'dune-sea', placements: [], world: [], start: { at: [5, 6] }, plane: 'delivery-van' }), true);
    assert.deepEqual(buildStartPoint(loading).at, [5, 6]);
    assert.equal(buildVehicle(loading), 'delivery-van');
    assert.equal(loadCanvas(loading, { environment: 'dune-sea', placements: [], world: [] }), true);
    assert.equal(buildStartPoint(loading), null, 'a world loaded without one has none');
    assert.equal(buildVehicle(loading), null);

    // A world another game built, naming a kind this one has not registered.
    const stranger = vehicleCanvas();
    assert.equal(loadCanvas(stranger, { environment: 'dune-sea', placements: [], world: [], plane: 'biplane' }), true);
    assert.equal(buildVehicle(stranger), 'biplane', 'carried, so the world is not refused over one field');
    assert.equal(chooseBuildVehicle(stranger, 'biplane'), false, 'and still no card to press for it');

    // What is not an id at all is dropped, as a start point that is no start
    // point is.
    const odd = createBuildState(WITH_VEHICLE_TILE);
    setRegisteredVehicles(odd, KINDS());
    openBuildMode(odd);
    beginCanvas(odd, 'highlands', [], [], { start: { at: 'there' }, plane: 'a car' });
    assert.equal(buildStartPoint(odd), null);
    assert.equal(buildVehicle(odd), null, 'a name with a space in it is no id');
});

// --- A whole small world, built through the session and read back ------------------

/**
 * The phase\'s own case, and the one check the plan asks for that is not a
 * count: a small world built the way somebody would build it - a mountain
 * dropped, a cover stroke laid, a strip placed from a card, the start point set
 * and turned, a kind chosen and the world\'s conditions named - then written as
 * a file and read back whole.
 *
 * Every other case in this port holds one door of the session. This one holds
 * that the doors compose: that what six tools wrote into one session is a world
 * the document writer accepts and the reader gives back, placement for
 * placement, which is the one thing a port of a state machine can get wrong
 * without any single door being wrong.
 */
test('a small world built through the session is saved and read back whole', () => {
    const state = vehicleCanvas('blank-canvas');

    // A mountain, dropped and kept.
    chooseBuildTool(state, 'mountain');
    assert.equal(dropDraft(state, { x: 1200, y: 0, z: -800 }), true);
    assert.ok(acceptDraft(state));

    // A cover stroke across it, laid as a batch and kept.
    chooseBuildTool(state, 'grass');
    assert.equal(layStroke(state, [[-2000, 0], [2000, 0]], { width: 900, depth: 900, corner: 400 }, { size: DEFAULT_SIZE }), true);
    assert.equal(layStroke(state, [[2000, 0], [2600, 600]], { width: 900, depth: 900, corner: 400 }, { size: DEFAULT_SIZE }), true);
    assert.ok(acceptDraft(state), 'two strokes, one placement');

    // A strip from the tile\'s own card, placed at a click.
    chooseBuildTool(state, 'runway');
    assert.equal(chooseStripTemplate(state, 'basic-runway'), true);
    assert.equal(insertTemplate(state, { x: 0, z: 2000 }, 90, { size: DEFAULT_SIZE }), true);
    assert.ok(acceptDraft(state));

    // Where the world is entered from, and what in.
    chooseBuildTool(state, VEHICLE_TOOL);
    assert.equal(setBuildStartPoint(state, [0, 2000]), true);
    assert.equal(turnBuildStartPoint(state, 90), true);
    assert.equal(chooseBuildVehicle(state, 'delivery-van'), true);

    // And the conditions the world names, which outrank the game\'s own.
    assert.equal(setWorldConditions(state, { ...worldConditionValues(state), setHour: true, hour: 7 }), true);

    const world = sessionWorld(state);
    assert.equal(world.environment, 'blank-canvas');
    assert.deepEqual(world.placements.map(placement => placement.type), ['mountain', 'grass', 'group']);
    assert.equal(world.plane, 'delivery-van');
    assert.deepEqual(world.start, { at: [0, 2000], heading: 90, heightFeet: START_HEIGHT_FEET });
    assert.deepEqual(world.conditions, { hour: 7 });

    const read = readEnvironmentDocument(environmentText(environmentDocument(world, { name: 'Sample Valley' })));
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.equal(read.name, 'Sample Valley');
    assert.deepEqual(read.world.placements, world.placements, 'every placement back as it went in');
    assert.equal(read.world.environment, world.environment);
    assert.equal(read.world.plane, world.plane);
    assert.deepEqual(read.world.start, world.start);
    assert.deepEqual(read.world.conditions, world.conditions);

    // And the world read back opens as a canvas, which is what a load does with
    // it: the same three placements, the same entry and the same conditions.
    const again = vehicleCanvas('highlands');
    assert.equal(loadCanvas(again, read.world, read.name), true);
    assert.deepEqual(committedPlacements(again), world.placements);
    assert.equal(buildVehicle(again), 'delivery-van');
    assert.deepEqual(buildStartPoint(again), world.start);
    assert.deepEqual(buildConditions(again), world.conditions);
    assert.equal(buildModeEnvironment(again), 'blank-canvas');
});
