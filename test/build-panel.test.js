/**
 * The dock - what the panel down the right of a canvas shows.
 *
 * Twenty-two of the source's twenty-four cases, with nine of the package's own
 * after them. The two not here read `rowKey` and `fieldFigure`, which are the
 * dock's own renderer's and arrive with the view layer in Phase 14: one holds a
 * typed figure in the units its row reads in, and one holds a row of a section
 * keyed by that section so two elements of a kind are two rows. Both are
 * drawing rather than deciding, which is the line this file is on the other
 * side of.
 *
 * The nine written here are the seams this phase opened: the vehicle tile's
 * cards read off the registry and the kind chosen among them, the band they
 * sit under, the line an empty section carries, the height band a registered
 * kind declares, the strip tile's dock, the shipped worlds' section, the bar
 * that belongs to the session, and the tool table's own conformance walk -
 * which `test/properties-panel.test.js` has been owed since Phase 6.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    dockContent, dockBar, barSnap, draftHolderFor, canvasElements, strokeRanges,
    DOCK_SELECT, DOCK_DRAFT, DOCK_ACCEPT, DOCK_CANCEL, SELECT_HEADING,
    DOCK_WORLD, PICK_SECTION, worldSection, DOCK_TOOL, DOCK_OUTLINER, OUTLINER_SECTION,
    DOCK_UNDO, DOCK_REDO, DOCK_SNAP_GRID, DOCK_SNAP_ANGLE,
    DOCK_VEHICLE, VEHICLE_SECTION, VEHICLE_SECTION_HEADING, VEHICLE_NONE_HINT, START_SECTION, START_HINT,
    DOCK_STRIP, DOCK_FILES, STARTERS_SECTION, DOCK_LOAD_STARTER,
    BAR_NOTHING_TITLES, BAR_EDIT_TITLE
} from '../js/build-panel.js';
import {
    createBuildState, openBuildMode, beginCanvas, startDraft, acceptDraft, BUILD_FROM_TITLE,
    selectPlacement, chooseBuildTool, dropDraft, requestLeave, answerConfirm, worldRows, CONFIRM_YES,
    setRegisteredVehicles, chooseBuildVehicle, setBuildStartPoint, setStarterWorlds, chooseStarterWorld,
    toggleBuildSnap
} from '../js/build-mode.js';
import {
    createEditorState, canvasWorld, keepBuiltWorld, editorPlacements, builtWorld
} from '../js/element-editor.js';
import {
    createBuildCamera, orbitBuildCamera, zoomBuildCamera, buildCameraPosition, readCameraFields,
    writeCameraField, cameraFieldRanges, nudgeBuildCamera, wrapDegrees, CAMERA_NUDGES,
    DEFAULT_FOV, FOV_LOW, FOV_HIGH, MIN_PITCH, MAX_PITCH, CANVAS_PITCH
} from '../js/build-camera.js';
import {
    BUILD_TOOLS, VEHICLE_TOOL, SCULPT_TOOL, toolForElement, toolPlacement, buildTool, isBuiltTool
} from '../js/build-tools.js';
import { toolSet } from '../js/custom-tools.js';
import { vehicleTool } from '../js/vehicle-tool.js';
import { WITH_VEHICLE, WITH_VEHICLE_TILE } from './fixtures/vehicle-tile.js';
import { vehicleRegistry, NO_VEHICLES } from '../js/vehicles.js';
import { ERASE_TYPE, ERASE_RANGES } from '../js/environment/erase.js';
import { SCULPT_TYPE, SCULPT_TOOL_IDS, sculptRanges } from '../js/environment/sculpt.js';
import { rangeRows, rangeStep, stepRow, rowValue } from '../js/properties-panel.js';
import { getElement, isElementId } from '../js/environment/elements.js';
import { getEnvironment, buildEnvironment, environmentElements } from '../js/environment/presets.js';
import { DEFAULT_SIZE } from '../js/environment/elements.js';

function onCanvas(tools = undefined) {
    const state = createBuildState(tools);
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, 'highlands');
    return state;
}

const POOL = { type: 'water', config: { level: 300, flatten: 1 }, footprint: { kind: 'disc', x: 0, z: 0, radius: 900 } };
const near = (a, b, within = 1e-6) => Math.abs(a - b) <= within;

// --- What the dock shows -----------------------------------------------------------

test('there is no dock off a canvas', () => {
    const state = createBuildState();
    assert.equal(dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE) }), null);

    openBuildMode(state, BUILD_FROM_TITLE);
    assert.equal(dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE) }), null, 'and none on the picker');
});

/**
 * Select's own panel is the camera written out, under its own tile's
 * heading, with the rows that slide the view and nothing to accept.
 */
test('with Select live the dock is the camera written out', () => {
    const shown = dockContent(onCanvas(), { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV });

    assert.equal(shown.kind, DOCK_SELECT);
    assert.equal(shown.heading, 'SELECTION MODE');
    assert.equal(SELECT_HEADING, 'SELECTION MODE');
    assert.deepEqual(shown.rows.map(entry => entry.row.label), [
        'CAMERA X', 'CAMERA Y', 'CAMERA Z', 'TARGET X', 'TARGET Y', 'TARGET Z',
        'ROTATE X', 'ROTATE Y', 'ZOOM', 'FIELD OF VIEW'
    ]);
    assert.deepEqual(shown.nudges.map(nudge => nudge.label), ['PAN X', 'PAN Y', 'MOVE FORWARD', 'MOVE RIGHT']);
    assert.deepEqual(shown.actions, [], 'the camera is never pending, so there is nothing to accept');
    assert.ok(shown.rows.every(entry => entry.live));
});

test('with an edit in hand the dock is that edit, headed as its tool\'s panel, with its accept and cancel', () => {
    const state = onCanvas();
    startDraft(state, POOL);
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE) });

    assert.equal(shown.kind, DOCK_DRAFT);
    assert.equal(shown.heading, 'BUILD WATER');
    assert.deepEqual(shown.rows.map(entry => entry.row.label), ['COLOR LIGHT', 'COLOR DARK', 'DENSITY'],
        'drawn water rests at its own line and is always a sheet, so its level and flatten are not its panel\'s');
    assert.deepEqual(shown.actions, [DOCK_ACCEPT, DOCK_CANCEL]);
    assert.equal(shown.rows.find(entry => entry.name === 'density').value, 1, 'reading what the edit holds');

    const sea = onCanvas();
    startDraft(sea, { type: 'water', config: { level: 300 } });
    assert.deepEqual(dockContent(sea, {}).rows.map(entry => entry.row.label), ['LEVEL', 'COLOR LIGHT', 'COLOR DARK', 'FLATTEN', 'DENSITY'],
        'where a sea, with no footprint, shows every range it reads');
    assert.equal(dockContent(sea, {}).rows.find(entry => entry.name === 'level').value, 300);
});

test('an edit of an element no tool places yet is headed by the element', () => {
    const state = onCanvas();
    startDraft(state, { type: 'forest', config: {} });
    assert.equal(dockContent(state, {}).heading, 'BUILD FOREST');
});

test('a live tool with no panel yet still shows the bar, which belongs to the session', () => {
    // Every tool has a panel now; a name that is no tool stands for one.
    const state = onCanvas();
    state.tool = 'hammer';
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE) });

    assert.equal(shown.kind, DOCK_TOOL);
    assert.deepEqual(shown.rows, [], 'it has no rows of its own');
    assert.deepEqual(shown.sections, []);
    assert.deepEqual(shown.actions, [], 'and nothing to settle');
    assert.deepEqual(shown.bar.map(answer => answer.id),
        [DOCK_UNDO.id, DOCK_REDO.id, DOCK_SNAP_GRID.id, DOCK_SNAP_ANGLE.id],
        'the two histories and the two snaps are there whatever the tool is');
});

/**
 * A gradient is stepped along its own hue, as the element editor steps one: its
 * ends are held as shades of the colours the edit began with.
 */
test('an edit is held with its gradients as shades of the colours it began with', () => {
    const holder = draftHolderFor(POOL);
    assert.equal(holder.config.level, 300);
    assert.deepEqual(holder.shades.color, { light: 1, dark: 1 });
    assert.deepEqual(holder.base.color, holder.config.color);

    const [, darker] = rangeRows('color', getElement('water').ranges.color);
    stepRow(holder, 'color', darker, 5);
    assert.ok(holder.config.color.dark[2] > holder.base.color.dark[2], 'stepped lighter along the dark end\'s own hue');
    assert.equal(draftHolderFor({ type: 'nothing' }), null);
});

/**
 * The canvas is drawn from the environment's own placements and what has been
 * built on it, the edit in hand shown where it stands - so a value moved on
 * the panel is the ground moving under it.
 */
test('the canvas is drawn from the environment and what was built on it', () => {
    const state = onCanvas();
    const environment = getEnvironment('highlands');
    assert.deepEqual(canvasElements(environment, state), environment.elements);

    startDraft(state, POOL);
    assert.deepEqual(canvasElements(environment, state), [...environment.elements, POOL], 'with the edit shown');

    acceptDraft(state);
    assert.deepEqual(canvasElements(environment, state), [...environment.elements, POOL], 'and kept once accepted');
});

// --- The camera written out ---------------------------------------------------------

test('the fields read what the camera is doing', () => {
    const hold = createBuildCamera(DEFAULT_SIZE);
    const fields = readCameraFields(hold, DEFAULT_FOV);
    const { position } = buildCameraPosition(hold);

    assert.deepEqual([fields.cameraX, fields.cameraY, fields.cameraZ], [position.x, position.y, position.z]);
    assert.deepEqual([fields.targetX, fields.targetY, fields.targetZ], [0, 0, 0]);
    assert.equal(fields.rotateX, CANVAS_PITCH);
    assert.equal(fields.zoom, 100, 'the hold is 100% - the whole canvas');
    assert.equal(fields.fieldOfView, 100);
});

/** Select's panel is a readout of the gestures as much as an entry for them. */
test('the fields read back what a gesture just did', () => {
    const turned = orbitBuildCamera(createBuildCamera(DEFAULT_SIZE), 1600, -40);
    const fields = readCameraFields(turned);
    assert.equal(fields.rotateY, wrapDegrees(turned.yaw), 'the yaw, brought round into -180 to 180');
    assert.ok(fields.rotateY >= -180 && fields.rotateY <= 180);
    assert.equal(fields.rotateX, turned.pitch);

    const closer = zoomBuildCamera(createBuildCamera(DEFAULT_SIZE), -300);
    assert.ok(near(readCameraFields(closer).zoom, closer.furthest / closer.distance * 100));
});

test('a field written is the camera moved, held to what the view allows', () => {
    const hold = createBuildCamera(DEFAULT_SIZE);

    assert.equal(writeCameraField(hold, DEFAULT_FOV, 'targetX', 2000).state.target.x, 2000);
    assert.equal(writeCameraField(hold, DEFAULT_FOV, 'targetZ', 99999).state.target.z, DEFAULT_SIZE / 2, 'the target stays over the canvas');
    assert.equal(writeCameraField(hold, DEFAULT_FOV, 'rotateX', 95).state.pitch, MAX_PITCH);
    assert.equal(writeCameraField(hold, DEFAULT_FOV, 'rotateX', 2).state.pitch, MIN_PITCH);
    assert.equal(writeCameraField(hold, DEFAULT_FOV, 'rotateY', 270).state.yaw, -90);
    assert.ok(near(writeCameraField(hold, DEFAULT_FOV, 'zoom', 200).state.distance, hold.furthest / 2), '200% is twice as close');
    assert.equal(writeCameraField(hold, DEFAULT_FOV, 'zoom', 50).state.distance, hold.furthest, 'and no further out than the hold');
    assert.ok(near(writeCameraField(hold, DEFAULT_FOV, 'fieldOfView', 120).fov, 84));
    assert.ok(near(writeCameraField(hold, DEFAULT_FOV, 'fieldOfView', 500).fov, FOV_HIGH / 100 * DEFAULT_FOV));
    assert.ok(near(writeCameraField(hold, DEFAULT_FOV, 'fieldOfView', 1).fov, FOV_LOW / 100 * DEFAULT_FOV));
    assert.equal(writeCameraField(hold, DEFAULT_FOV, 'targetX', 'east').state, hold, 'a figure that is no number moves nothing');
});

/**
 * Where the camera stands is written by keeping the point it turns about and
 * working the orbit out again, so the camera lands where it was asked for.
 */
test('writing where the camera stands keeps the target and stands it there', () => {
    const hold = createBuildCamera(DEFAULT_SIZE);
    const { state } = writeCameraField(hold, DEFAULT_FOV, 'cameraY', 6000);
    const { position, target } = buildCameraPosition(state);

    assert.deepEqual(target, hold.target, 'the target is where it was');
    assert.ok(near(position.y, 6000, 1e-6), `the camera stands at ${position.y}`);
    assert.ok(near(position.z, buildCameraPosition(hold).position.z, 1e-6), 'and the other axes are where they were');
});

test('every camera field draws a row that moves, as any element\'s range does', () => {
    const camera = zoomBuildCamera(createBuildCamera(DEFAULT_SIZE), -200);
    const ranges = cameraFieldRanges(camera);

    for (const [name, range] of Object.entries(ranges)) {
        const rows = rangeRows(name, range);
        assert.equal(rows.length, 1, `${name} is one row`);
        const holder = { config: readCameraFields(camera) };
        const was = rowValue(holder, name, rows[0]);
        assert.ok(stepRow(holder, name, rows[0], 1) || stepRow(holder, name, rows[0], -1), `${name} moves`);
        assert.notEqual(rowValue(holder, name, rows[0]), was);
    }
});

test('the PAN and MOVE rows slide the view a tenth at a press', () => {
    for (const yaw of [0, 90, -135]) {
        const start = { ...createBuildCamera(DEFAULT_SIZE), yaw };
        const walked = nudgeBuildCamera(start, 'moveForward', 1);
        const went = Math.hypot(walked.target.x - start.target.x, walked.target.z - start.target.z);
        assert.ok(near(went, start.distance * 0.1, 1e-6), `MOVE FORWARD at a yaw of ${yaw} went ${went}`);
    }

    const start = createBuildCamera(DEFAULT_SIZE);
    assert.ok(nudgeBuildCamera(start, 'moveRight', 1).target.x > 0);
    assert.ok(nudgeBuildCamera(start, 'moveRight', -1).target.x < 0);
    assert.ok(nudgeBuildCamera(start, 'panX', 1).target.x !== 0);
    assert.ok(nudgeBuildCamera(start, 'panY', 1).target.z !== 0);
    assert.equal(nudgeBuildCamera(start, 'moveForward', 0), start, 'no press is no slide');
    assert.equal(nudgeBuildCamera(start, 'sideways', 1), start);
    assert.deepEqual(CAMERA_NUDGES.map(nudge => nudge.id), ['panX', 'panY', 'moveForward', 'moveRight']);
});

// --- The split and the headings -------------------------------------------------------

test('a tool\'s panel values split into the element\'s config and the footprint it drew', () => {
    const drawn = { kind: 'stroke', points: [[0, 0], [100, 0]], stamp: { width: 300, depth: 120, corner: 0 } };

    assert.deepEqual(toolPlacement(buildTool('grass'), { density: 0.5, buildWidth: 60, buildHeight: 40, cornerRadius: 10 }, drawn), {
        type: 'grass',
        config: { density: 0.5 },
        footprint: drawn
    }, 'the brush is how the pointer drew, in pixels, and the gesture already made it the footprint');
    assert.deepEqual(toolPlacement({ element: 'water' }, { level: 30 }), { type: 'water', config: { level: 30 } },
        'a tool that drew nothing makes no footprint');
});

test('the panels the artwork heads are headed the artwork\'s way', () => {
    const headings = Object.fromEntries(BUILD_TOOLS.filter(tool => tool.heading).map(tool => [tool.id, tool.heading]));
    assert.deepEqual(headings, {
        select: 'SELECTION MODE', mountain: 'BUILD MOUNTAINS', grass: 'BUILD GRASS', sand: 'BUILD SAND',
        water: 'BUILD WATER', snow: 'BUILD SNOW', runway: 'INSERT RUNWAY', paint: 'FREE PAINT', erase: 'ERASE',
        extrude: 'EXTRUDE SHAPE', sculpt: 'SCULPT TERRAIN', city: 'INSERT CITY',
        files: 'SAVE / LOAD'
    });
    // And the vehicle tile's, which Phase 17 handed back to the game: it is
    // headed whatever the definition says, and the simulator's definition says
    // the word its artwork draws.
    assert.equal(WITH_VEHICLE.row(VEHICLE_TOOL).heading, 'INSERT PLANE');
    assert.equal(toolForElement('water').id, 'water');
    assert.equal(toolForElement('forest'), null);
});

// --- Select shows what is selected ---------------------------------------------------

/** A canvas on Highlands opened the way the builder opens one: with the world's own rows. */
function onWorld(environment = 'highlands', kept = []) {
    const state = createBuildState();
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, environment, kept, canvasWorld(createEditorState(environment), environment));
    return state;
}

const DROPPED = { type: 'mountain', config: { count: 1, height: [300, 500], at: [100, 200] }, seed: 7 };

test('with nothing picked, Select\'s panel is the camera and then each of the world\'s own elements, folded', () => {
    const state = onWorld();
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV });

    assert.equal(shown.kind, DOCK_SELECT, 'the camera is still its first part');
    assert.equal(shown.rows[0].row.label, 'CAMERA X');
    assert.equal(shown.sections[0].id, OUTLINER_SECTION, 'the outliner comes first, above what is looked at');
    const world = shown.sections.slice(1);
    assert.deepEqual(world.map(section => section.heading),
        state.world.map(row => `WORLD: ${row.label}`), 'one section an element, in the world\'s own order');
    assert.ok(world.every(section => section.kind === DOCK_WORLD && section.folds && !section.open));
    assert.ok(world.every(section => section.rows.length === 0), 'folded, they draw no rows');
    assert.deepEqual(shown.actions, [], 'and there is nothing to accept');
});

test('an element of the world opened draws its ranges, written to the session\'s own row', () => {
    const state = onWorld();
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV, open: [0] });
    const opened = shown.sections[1];

    assert.equal(opened.id, worldSection(0));
    assert.equal(opened.holder, state.world[0], 'its holder is the row the session holds, not a copy of it');
    assert.deepEqual(opened.rows.map(entry => entry.name).filter((name, i, all) => all.indexOf(name) === i),
        Object.keys(getElement(state.world[0].type).ranges));
    assert.ok(opened.rows.every(entry => entry.section === opened.id));
    assert.ok(shown.sections.slice(2).every(section => section.rows.length === 0), 'and only it');
});

test('a row stepped on an element of the world changes the ground the canvas is drawn from', () => {
    const state = onWorld();
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV, open: [0] });
    const mountains = shown.sections[1];
    const entry = mountains.rows.find(each => each.name === 'height' && each.row.part === 'max');

    const before = structuredClone(canvasElements(getEnvironment('highlands'), state)[0].config.height);
    assert.equal(stepRow(mountains.holder, entry.name, entry.row, 1), true);
    const after = canvasElements(getEnvironment('highlands'), state)[0].config.height;
    assert.ok(after[1] > before[1], 'the world\'s mountains reach higher');
    assert.deepEqual(worldRows(state)[0].config.height, after, 'and it is the session\'s row that holds it');
});

test('with a placement picked, Select\'s panel is the camera and then the pick, with its accept and cancel', () => {
    const state = onWorld('highlands', [DROPPED]);
    selectPlacement(state, 0);
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV, open: [0] });

    assert.equal(shown.kind, DOCK_SELECT);
    assert.equal(shown.heading, 'SELECTION MODE', 'the camera fields stay on top');
    assert.deepEqual(shown.sections.map(section => [section.id, section.kind, section.heading]),
        [[OUTLINER_SECTION, DOCK_OUTLINER, 'OUTLINER (1)'], [PICK_SECTION, DOCK_DRAFT, 'SELECTED MOUNTAIN']],
        'the world\'s elements give way to what is picked, under the outliner');
    assert.ok(shown.sections[1].rows.some(entry => entry.name === 'height'));
    assert.ok(!shown.sections[1].rows.some(entry => entry.name === 'count'), 'less the count its click settled');
    assert.deepEqual(shown.actions, [DOCK_ACCEPT, DOCK_CANCEL]);
});

test('another tool\'s edit in hand is still the whole dock', () => {
    const state = onWorld();
    chooseBuildTool(state, 'mountain');
    dropDraft(state, { x: 0, z: 0 });
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV });
    assert.equal(shown.kind, DOCK_DRAFT);
    assert.equal(shown.heading, 'BUILD MOUNTAINS');
    assert.deepEqual(shown.sections, []);
});

/**
 * The world's own rows are the preset with its configuration filled in, so
 * a canvas drawn from them is the canvas drawn from the preset - nothing about
 * the ground moves for being opened this way.
 */
test('a canvas drawn from the world\'s own rows is the ground the preset draws', () => {
    for (const id of ['highlands', 'lakeside', 'blank-canvas']) {
        const environment = getEnvironment(id);
        const withRows = buildEnvironment(environment, { elements: canvasElements(environment, onWorld(id)) });
        const preset = buildEnvironment(environment, { elements: canvasElements(environment, onCanvas()) });
        assert.deepEqual(Array.from(withRows.height), Array.from(preset.height), `${id}: the same heights`);
        assert.deepEqual(Array.from(withRows.color), Array.from(preset.color), `${id}: and the same colours`);
    }
});

test('the world\'s rows as changed go out with the way out, and come back with the built world', () => {
    const state = onWorld('lakeside', [DROPPED]);
    state.world[0].config.height = [200, 260];
    requestLeave(state);
    const left = answerConfirm(state, CONFIRM_YES);
    assert.deepEqual(left.world[0].config.height, [200, 260], 'handed back with what was built');

    const editor = createEditorState('lakeside');
    keepBuiltWorld(editor, 'lakeside', false, left.placements, 'lakeside', left.world);
    assert.deepEqual(editorPlacements(editor)[0].config.height, [200, 260], 'which a game is drawn from');
    assert.deepEqual(canvasWorld(editor, 'lakeside')[0].config.height, [200, 260], 'and the next canvas opens with');

    const back = createBuildState();
    openBuildMode(back, BUILD_FROM_TITLE, builtWorld(editor));
    assert.deepEqual(back.world[0].config.height, [200, 260], 'straight onto the built world too');

    keepBuiltWorld(editor, 'lakeside', true, left.placements, 'lakeside', left.world);
    assert.equal(editorPlacements(editor).filter(row => row.type === 'runway').length, 1, 'with the strip after them when the start wants one');
    assert.ok(!canvasWorld(editor, 'lakeside').some(row => row.type === 'runway'), 'which a canvas never draws');
    assert.deepEqual(canvasWorld(editor, 'highlands').map(row => row.type).sort(),
        environmentElements(getEnvironment('highlands'), false).map(row => row.type).sort(),
        'and another world opens on its own preset');
});

// --- The package's own: the registry, the strip, the shipped worlds and the bar ------

/** Two kinds, neither of them a plane, which is the whole of what D2 is for. */
const CARS = vehicleRegistry([
    { id: 'city-car', name: 'CITY CAR', note: 'a small runabout', art: 'city-car' },
    { id: 'delivery-van', name: 'DELIVERY VAN', start: { low: 0, high: 20, default: 0 } }
]);

/** A canvas with the vehicle tile live, and whatever registry is handed in. */
function onVehicleTile(vehicles = CARS) {
    // With the tile a game's own from Phase 17, a canvas that has it is a
    // canvas mounted with it - which is what every case below is about.
    const state = onCanvas(WITH_VEHICLE_TILE);
    setRegisteredVehicles(state, vehicles);
    chooseBuildTool(state, VEHICLE_TOOL);
    return state;
}

/**
 * The cards are the registry's, in the order it was registered, with the first
 * registered chosen until another is - which is what `defaultVehicleId`
 * answers. Nothing on the section knows what a plane is.
 */
test('the vehicle tile draws a card for each kind the game registered, the first chosen', () => {
    const shown = dockContent(onVehicleTile(), { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV });

    assert.equal(shown.kind, DOCK_VEHICLE);
    const kinds = shown.sections.find(section => section.id === VEHICLE_SECTION);
    assert.deepEqual(kinds.shapes[0].tools.map(card => [card.id, card.label, card.art, card.live]), [
        ['city-car', 'CITY CAR', 'city-car', true],
        ['delivery-van', 'DELIVERY VAN', null, false]
    ]);
    assert.equal(kinds.shapes[0].tools[0].name, 'CITY CAR - a small runabout', 'the note is read out under the label');
    assert.equal(kinds.status, undefined, 'with cards to press there is nothing to explain');
});

test('a kind chosen is the card that is live, and the one the world is written with', () => {
    const state = onVehicleTile();
    assert.equal(chooseBuildVehicle(state, 'delivery-van'), true);

    const kinds = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV })
        .sections.find(section => section.id === VEHICLE_SECTION);
    assert.deepEqual(kinds.shapes[0].tools.map(card => card.live), [false, true]);
    assert.equal(chooseBuildVehicle(state, 'horse'), false, 'and a kind this game has not got is not chosen');
});

/**
 * The band over the cards is the host's own word, off the section it declared -
 * `vehicleTool({ vehicleHeading })`. Until Phase 17 it was a constant here with
 * the simulator's word in it, because the row was on the package's own list;
 * the constant is still the fallback, and is the neutral word now.
 */
test('the vehicle section is headed by the word the tile\'s own section carries', () => {
    const shown = dockContent(onVehicleTile(), { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV });
    const kinds = shown.sections.find(section => section.id === VEHICLE_SECTION);
    assert.equal(kinds.heading, 'SELECT PLANE', 'the simulator\'s own, off the definition it hands over');
    assert.equal(shown.heading, WITH_VEHICLE.row(VEHICLE_TOOL).heading, 'and the panel by the tile\'s own');

    // And a game that says nothing about either reads the neutral word, which
    // is what the constant is for now that the row is a host's.
    const plain = onCanvas({ tools: toolSet({ tools: [vehicleTool()] }) });
    chooseBuildTool(plain, VEHICLE_TOOL);
    const neutral = dockContent(plain, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV })
        .sections.find(section => section.id === VEHICLE_SECTION);
    assert.equal(VEHICLE_SECTION_HEADING, 'SELECT VEHICLE');
    assert.equal(neutral.heading, 'SELECT VEHICLE');
});

/**
 * A game that registered nothing still builds a world - the host contract's own
 * promise - and the section says so where the cards would be rather than being
 * an empty row with nothing to explain it.
 */
test('a game that registered no kind gets a section that says so, and a world it can still build', () => {
    const state = onVehicleTile(NO_VEHICLES);
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV });
    const kinds = shown.sections.find(section => section.id === VEHICLE_SECTION);

    assert.deepEqual(kinds.shapes[0].tools, []);
    assert.equal(kinds.status.text, VEHICLE_NONE_HINT);
    assert.equal(shown.sections.find(section => section.id === START_SECTION).status.text, START_HINT,
        'and the start point is placed the same way with no kind to travel in');
});

/**
 * The heights the start row is drawn over are the chosen kind's where it
 * declares a band, and the builder's own otherwise. A hundred feet up is right
 * for an aeroplane and is a hundred feet of air under a car.
 */
test('the start point\'s height row is drawn over the chosen kind\'s own band', () => {
    const state = onVehicleTile();
    setBuildStartPoint(state, [0, 0]);
    const band = () => dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV })
        .sections.find(section => section.id === START_SECTION)
        .rows.find(entry => entry.name === 'heightFeet').row.range;

    assert.deepEqual([band().low, band().high, band().step], [100, 10000, 50],
        'the builder\'s own band, for a kind that declares none, stepped 50 feet at a press');
    chooseBuildVehicle(state, 'delivery-van');
    assert.deepEqual([band().low, band().high], [0, 20], 'and the van\'s own, which starts on the ground');
    assert.equal(band().step, undefined, 'read off its own bounds rather than stepped 50 feet, which is the whole of that band');
    assert.equal(rangeStep(band()), 0.5, 'so a press moves it a fiftieth of itself, on the nearest of 1, 2 or 5');
});

/** The strip tile's dock, whose value is the tool's own id because a world file carries it. */
test('the strip tile\'s dock is its templates as cards', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'runway');
    const shown = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV });

    assert.equal(shown.kind, DOCK_STRIP);
    assert.equal(DOCK_STRIP, 'runway', 'the value is the tool\'s id, which a saved world holds');
    assert.ok(shown.shapes[0].tools.length > 0, 'and there is a card to press');
    assert.deepEqual(shown.actions, [], 'with nothing placed there is nothing to settle');
});

/**
 * The worlds a game ships are handed in, and the section is drawn from them:
 * cards with `LOAD STARTER` under them, held shut until one is chosen, and a
 * line saying what the chosen one is.
 */
test('the shipped worlds are a section of SAVE / LOAD, with the answer that opens one', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'files');
    const shipped = [
        { id: 'sample-valley', name: 'SAMPLE VALLEY', note: 'a grass strip under wooded hills', file: 'sample-valley.environment.json', picture: 'sample-valley.png' }
    ];

    const empty = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV })
        .sections.find(section => section.id === STARTERS_SECTION);
    assert.deepEqual(empty.actions, [], 'an answer that could never be pressed is not an answer');
    assert.match(empty.status.text, /no worlds shipped/);

    setStarterWorlds(state, shipped);
    const before = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV })
        .sections.find(section => section.id === STARTERS_SECTION);
    assert.equal(before.kind, DOCK_FILES);
    assert.deepEqual(before.shapes[0].tools.map(card => [card.id, card.label, card.art, card.live]),
        [['sample-valley', 'SAMPLE VALLEY', 'worlds/sample-valley.png', false]]);
    assert.deepEqual(before.actions, [{ ...DOCK_LOAD_STARTER, disabled: true }], 'shut until a card is chosen');

    assert.equal(chooseStarterWorld(state, 'sample-valley'), true);
    const after = dockContent(state, { camera: createBuildCamera(DEFAULT_SIZE), fov: DEFAULT_FOV })
        .sections.find(section => section.id === STARTERS_SECTION);
    assert.equal(after.shapes[0].tools[0].live, true);
    assert.deepEqual(after.actions, [{ ...DOCK_LOAD_STARTER, disabled: false }]);
    assert.equal(after.status.text, 'SAMPLE VALLEY: a grass strip under wooded hills');
});

/**
 * The bar belongs to the session rather than to any panel: the two histories
 * and the two snaps, on every panel on a canvas and on none off one, with a
 * dimmed step saying why it is dimmed.
 */
test('the bar is the session\'s, and a dimmed step says why', () => {
    const state = onCanvas();
    assert.deepEqual(dockBar(createBuildState()), [], 'no bar off a canvas');

    const bar = dockBar(state);
    assert.deepEqual(bar.map(answer => answer.id),
        [DOCK_UNDO.id, DOCK_REDO.id, DOCK_SNAP_GRID.id, DOCK_SNAP_ANGLE.id]);
    assert.equal(bar[0].title, BAR_NOTHING_TITLES[DOCK_UNDO.id], 'nothing to undo, and it says so');
    assert.ok(bar[0].disabled && bar[1].disabled);
    assert.deepEqual([bar[2].pressed, bar[3].pressed], [false, false]);

    assert.equal(barSnap(DOCK_SNAP_GRID.id), 'grid');
    assert.equal(barSnap(DOCK_UNDO.id), null, 'a step is not a switch');
    toggleBuildSnap(state, 'grid');
    assert.equal(dockBar(state)[2].pressed, true);

    chooseBuildTool(state, 'mountain');
    dropDraft(state, { x: 0, z: 0 });
    assert.equal(dockBar(state)[0].title, BAR_EDIT_TITLE, 'and with an edit in hand it says that instead');
});

/**
 * The walk `test/properties-panel.test.js` has been owed since Phase 6, which
 * needed the tool table: every tool that edits an element draws that element's
 * ranges, and every row of them moves.
 *
 * Erase places an erase batch and Sculpt a sculpt stroke, neither of which is
 * in the element registry, so each is walked over its own declaration - and
 * Sculpt over every one of the group's tools, since which is live decides the
 * rows.
 */
test('every tool that edits an element draws that element\'s ranges, and they conform', () => {
    const drawing = BUILD_TOOLS.filter(tool => tool.element != null);
    assert.ok(drawing.length > 0, 'some tools edit an element');

    const conforms = (where, ranges) => {
        for (const [name, range] of Object.entries(ranges)) {
            const rows = rangeRows(name, range);
            assert.ok(rows.length > 0, `${where}: ${name} (${range.kind}) draws no rows`);
            for (const row of rows) {
                assert.equal(typeof row.label, 'string', `${where}: ${name} draws a row with no label`);
                assert.notEqual(row.label, '', `${where}: ${name} draws a row with an empty label`);
            }
        }
    };

    for (const tool of drawing) {
        if (tool.element === ERASE_TYPE) {
            conforms(tool.id, ERASE_RANGES);
            continue;
        }
        if (tool.element === SCULPT_TYPE) {
            for (const id of SCULPT_TOOL_IDS) conforms(`${tool.id}:${id}`, sculptRanges(id));
            continue;
        }
        assert.ok(isElementId(tool.element), `${tool.id} edits ${tool.element}, which the registry does not hold`);
        conforms(tool.id, getElement(tool.element).ranges);
    }

    // And the stroke tools' own panels, which narrow what the element declares.
    for (const tool of BUILD_TOOLS.filter(entry => isBuiltTool(entry.id))) {
        const ranges = strokeRanges(tool.id);
        conforms(`${tool.id} stroke`, ranges);
    }
    assert.ok(Object.keys(strokeRanges(SCULPT_TOOL)).length > 0, 'and Sculpt\'s tile is the brush');
});
