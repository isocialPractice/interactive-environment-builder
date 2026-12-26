/**
 * The builder's own preferences - a screen of declared rows, stored under a key
 * of its own and read by nothing that builds ground, reached from the palette's
 * gear, from `O` inside the builder and from a row a game puts on its own
 * settings, with `BACK` returning to whichever opened it.
 *
 * Nine of the source's ten cases, with three of the package's own after them.
 * The one not here is `the game's settings carry a row that opens the builder's
 * in their place`: it opens a game's own settings screen and steps a row on it,
 * which is wholly the game's side of the line - what the package owes it is the
 * key the screen opens on, which the ninth case holds.
 *
 * The three written here are the seams this phase opened: the storage key, the
 * title, and the key the screen opens on, each the package's own with a host's
 * passed in beside it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
    BUILDER_SETTINGS_STORAGE_KEY, BUILDER_OPTIONS, AUTO_ACCEPT_GROUP, VIEW_GROUP, SNAPPING_GROUP,
    GRID_SIZE_OPTION, SNAP_ANGLE_OPTION, builderSnapSizes, BUILDER_END_GROUP, ACTION_ENTRY,
    AUTO_ACCEPT_ALL_OPTION, AUTO_ACCEPT_DRAW_OPTION, AUTO_ACCEPT_EXIT_OPTION, AUTO_ACCEPT_TOOL_OPTION, AUTO_ACCEPT_OPTIONS,
    CAMERA_SPEED_OPTION, CAMERA_SPEEDS, RESET_BUILDER_SETTINGS_ID, BUILDER_SETTINGS_BACK_ID,
    BUILDER_SETTINGS_FROM_BUILDER, BUILDER_SETTINGS_FROM_SETTINGS, BUILDER_SETTINGS_CLOSE_KEYS,
    BUILDER_SETTINGS_OPEN_KEYS, BUILDER_SETTINGS_TITLE, builderSettingsTitle,
    createBuilderSettingsState, builderSettingsEntries, readBuilderSettings, writeBuilderSettings, defaultBuilderSettings,
    openBuilderSettings, closeBuilderSettings, builderSettingsShowing, builderSettingsFrom, chooseBuilderSetting,
    adjustBuilderSetting, resetBuilderSettings, builderAutoAccept, builderCameraSpeed, isMomentLocked,
    isBuilderSettingsCloseKey, isBuilderSettingsOpenKey, builderSettingsEntry,
    TOOL_KEYS_GROUP, TOOL_KEYS_HEADING, HOLD_SELECT_OPTION, SELECT_HOLD_KEY_OPTION, TOOL_KEYS_OPTION,
    TOOL_KEY_OPTION_PREFIX, toolKeyOption, toolKeyOptionTool, builderSelectHold, builderToolKeys,
    SELECT_HOLD_VALUES, TOOL_KEY_VALUES
} from '../js/builder-settings.js';
import {
    OPTION_ENTRY, TOGGLE_ENTRY, BACK_ENTRY, TOGGLE_ON_MARK, TOGGLE_OFF_MARK
} from '../js/support/panel-fields.js';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, layStroke, setAutoAccept, acceptDraft,
    committedPlacements, BUILD_FROM_TITLE,
    DEFAULT_SELECT_HOLD, SELECT_HOLD_MODIFIERS, isSelectHoldKey
} from '../js/build-mode.js';
import { TOOL_KEY_POOL, toolKeys, buildTool } from '../js/build-tools.js';
import { buildEnvironment, getEnvironment } from '../js/environment/presets.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(join(ROOT, path), 'utf8');

function fakeStorage(initial = {}) {
    const data = { ...initial };
    return {
        data,
        getItem: key => (key in data ? data[key] : null),
        setItem: (key, value) => { data[key] = String(value); }
    };
}

const MOMENTS = [AUTO_ACCEPT_DRAW_OPTION, AUTO_ACCEPT_EXIT_OPTION, AUTO_ACCEPT_TOOL_OPTION];
const labelled = state => state.entries.map(entry => [entry.group, entry.kind, entry.label]);

// --- The screen ------------------------------------------------------------------------------

test('the rows come under their headings in the order the plan gives, each a kind the settings menus draw', () => {
    assert.deepEqual(labelled(createBuilderSettingsState()), [
        [AUTO_ACCEPT_GROUP, TOGGLE_ENTRY, 'ALL'],
        [AUTO_ACCEPT_GROUP, TOGGLE_ENTRY, 'WHEN DRAWING AGAIN'],
        [AUTO_ACCEPT_GROUP, TOGGLE_ENTRY, 'WHEN LEAVING'],
        [AUTO_ACCEPT_GROUP, TOGGLE_ENTRY, 'WHEN CHANGING TOOL'],
        [VIEW_GROUP, OPTION_ENTRY, 'CAMERA SPEED'],
        [SNAPPING_GROUP, OPTION_ENTRY, 'GRID SIZE'],
        [SNAPPING_GROUP, OPTION_ENTRY, 'ANGLE SIZE'],
        [TOOL_KEYS_GROUP, TOGGLE_ENTRY, 'HOLD FOR SELECT'],
        [TOOL_KEYS_GROUP, OPTION_ENTRY, 'HOLD KEY'],
        [TOOL_KEYS_GROUP, TOGGLE_ENTRY, 'A KEY FOR EACH TOOL'],
        // A row for each tool that carries a key, in the palette's own order,
        // read off the tools rather than written out: a tool added to the
        // palette brings its key and so brings its row.
        ...toolKeys().map(entry => [TOOL_KEYS_GROUP, OPTION_ENTRY, buildTool(entry.id).label]),
        [BUILDER_END_GROUP, ACTION_ENTRY, 'RESET TO DEFAULTS'],
        [BUILDER_END_GROUP, BACK_ENTRY, 'BACK']
    ]);
    assert.deepEqual(AUTO_ACCEPT_OPTIONS, { draw: AUTO_ACCEPT_DRAW_OPTION, exit: AUTO_ACCEPT_EXIT_OPTION, tool: AUTO_ACCEPT_TOOL_OPTION });
    assert.deepEqual(defaultBuilderSettings(), {
        [AUTO_ACCEPT_ALL_OPTION]: false, [AUTO_ACCEPT_DRAW_OPTION]: false, [AUTO_ACCEPT_EXIT_OPTION]: false,
        [AUTO_ACCEPT_TOOL_OPTION]: false, [CAMERA_SPEED_OPTION]: 1,
        [GRID_SIZE_OPTION]: 10, [SNAP_ANGLE_OPTION]: 15,
        [HOLD_SELECT_OPTION]: true, [SELECT_HOLD_KEY_OPTION]: DEFAULT_SELECT_HOLD, [TOOL_KEYS_OPTION]: true,
        ...Object.fromEntries(toolKeys().map(entry => [toolKeyOption(entry.id), entry.key]))
    }, 'every box off, the camera at its own speed, the snaps at 10 metres and 15 degrees, '
     + 'and both ways to a tool on, each tool on the key the palette gave it');
    assert.deepEqual(CAMERA_SPEEDS.map(speed => [speed.value, speed.label]), [[0.5, 'SLOW'], [1, 'NORMAL'], [2, 'FAST']]);
    const ids = builderSettingsEntries().map(entry => entry.id);
    assert.equal(new Set(ids).size, ids.length, 'every row its own id');
    assert.equal(BUILDER_SETTINGS_STORAGE_KEY, 'interactive-environment-builder.builder-settings',
        'the package\'s own name, beside whatever a game keeps under its own');
});

test('a box reads as the box it is, and the speed as the setting it is on', () => {
    const state = createBuilderSettingsState(fakeStorage());
    assert.equal(builderSettingsEntry(state, AUTO_ACCEPT_ALL_OPTION).text, `${TOGGLE_OFF_MARK} ALL`);
    assert.equal(builderSettingsEntry(state, CAMERA_SPEED_OPTION).text, 'CAMERA SPEED  ‹ NORMAL ›');
    adjustBuilderSetting(state, AUTO_ACCEPT_TOOL_OPTION, 1);
    assert.equal(builderSettingsEntry(state, AUTO_ACCEPT_TOOL_OPTION).text, `${TOGGLE_ON_MARK} WHEN CHANGING TOOL`);
    adjustBuilderSetting(state, CAMERA_SPEED_OPTION, 1);
    assert.equal(builderSettingsEntry(state, CAMERA_SPEED_OPTION).text, 'CAMERA SPEED  ‹ FAST ›');
    assert.equal(adjustBuilderSetting(state, CAMERA_SPEED_OPTION, 1), CAMERA_SPEED_OPTION, 'and round past the end');
    assert.equal(builderCameraSpeed(state), 0.5);
    assert.equal(adjustBuilderSetting(state, RESET_BUILDER_SETTINGS_ID, 1), null, 'the rows that hold nothing do not step');
    assert.equal(adjustBuilderSetting(state, BUILDER_SETTINGS_BACK_ID, 1), null);
    assert.equal(adjustBuilderSetting(state, CAMERA_SPEED_OPTION, 0), null);
});

// --- Kept --------------------------------------------------------------------------------------

test('every value reads back as written, under the builder\'s own key', () => {
    const storage = fakeStorage();
    const state = createBuilderSettingsState(storage);
    chooseBuilderSetting(state, AUTO_ACCEPT_DRAW_OPTION);
    chooseBuilderSetting(state, AUTO_ACCEPT_EXIT_OPTION);
    adjustBuilderSetting(state, CAMERA_SPEED_OPTION, -1);
    assert.deepEqual(Object.keys(storage.data), [BUILDER_SETTINGS_STORAGE_KEY], 'nothing written under another key');
    const again = createBuilderSettingsState(storage);
    assert.deepEqual(again.values, state.values);
    assert.equal(again.values[AUTO_ACCEPT_DRAW_OPTION], true);
    assert.equal(again.values[CAMERA_SPEED_OPTION], 0.5);
});

test('the defaults where nothing was stored, a shape from another version, or a storage that fails', () => {
    assert.deepEqual(readBuilderSettings(null), defaultBuilderSettings());
    assert.deepEqual(readBuilderSettings(fakeStorage()), defaultBuilderSettings());
    assert.deepEqual(readBuilderSettings(fakeStorage({ [BUILDER_SETTINGS_STORAGE_KEY]: 'not json' })), defaultBuilderSettings());
    assert.deepEqual(readBuilderSettings(fakeStorage({ [BUILDER_SETTINGS_STORAGE_KEY]: '[true]' })), defaultBuilderSettings());

    // One value this version has never heard of costs the others nothing.
    const mixed = readBuilderSettings(fakeStorage({
        [BUILDER_SETTINGS_STORAGE_KEY]: JSON.stringify({ [AUTO_ACCEPT_ALL_OPTION]: true, [CAMERA_SPEED_OPTION]: 3, gone: 1, [AUTO_ACCEPT_TOOL_OPTION]: 'yes' })
    }));
    assert.equal(mixed[AUTO_ACCEPT_ALL_OPTION], true);
    assert.equal(mixed[CAMERA_SPEED_OPTION], 1, 'a speed it does not offer');
    assert.equal(mixed[AUTO_ACCEPT_TOOL_OPTION], false, 'a box that is not a box');
    assert.equal('gone' in mixed, false);

    const throwing = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); } };
    assert.deepEqual(readBuilderSettings(throwing), defaultBuilderSettings());
    assert.equal(writeBuilderSettings(throwing, defaultBuilderSettings()), false, 'a refused write costs the memory and nothing else');
    const state = createBuilderSettingsState(throwing);
    assert.equal(chooseBuilderSetting(state, AUTO_ACCEPT_ALL_OPTION), AUTO_ACCEPT_ALL_OPTION, 'and the screen still works');
    assert.equal(writeBuilderSettings(null, {}), false);
});

// --- ALL over the moments ------------------------------------------------------------------

test('with ALL on the three moments read on and do not step, and ALL off gives back what they were', () => {
    const state = createBuilderSettingsState(fakeStorage());
    chooseBuilderSetting(state, AUTO_ACCEPT_EXIT_OPTION);
    chooseBuilderSetting(state, AUTO_ACCEPT_ALL_OPTION);

    for (const id of MOMENTS) {
        const entry = builderSettingsEntry(state, id);
        assert.equal(entry.locked, true, `${id} held by ALL`);
        assert.equal(entry.value, true, `${id} reads on`);
        assert.equal(isMomentLocked(state, id), true);
        assert.equal(chooseBuilderSetting(state, id), null, `${id} does not step`);
        assert.equal(adjustBuilderSetting(state, id, -1), null);
    }
    assert.equal(isMomentLocked(state, AUTO_ACCEPT_ALL_OPTION), false, 'ALL is never held');
    assert.deepEqual(builderAutoAccept(state), { all: true, draw: false, exit: true, tool: false },
        'each moment as it was left, ALL read over them where a moment is asked about');

    chooseBuilderSetting(state, AUTO_ACCEPT_ALL_OPTION);
    assert.deepEqual(MOMENTS.map(id => builderSettingsEntry(state, id).value), [false, true, false], 'given back');
    assert.ok(MOMENTS.every(id => builderSettingsEntry(state, id).locked === false));
});

test('RESET TO DEFAULTS puts every row back and writes it', () => {
    const storage = fakeStorage();
    const state = createBuilderSettingsState(storage);
    for (const id of [AUTO_ACCEPT_ALL_OPTION, AUTO_ACCEPT_TOOL_OPTION]) chooseBuilderSetting(state, id);
    adjustBuilderSetting(state, CAMERA_SPEED_OPTION, 1);
    assert.equal(chooseBuilderSetting(state, RESET_BUILDER_SETTINGS_ID), RESET_BUILDER_SETTINGS_ID);
    assert.deepEqual(state.values, defaultBuilderSettings());
    assert.deepEqual(JSON.parse(storage.data[BUILDER_SETTINGS_STORAGE_KEY]), defaultBuilderSettings());
    // Every box back on its own default and none of them held. Each box's own
    // default rather than `false` for all of them: the auto accept moments
    // start off and the two ways to a tool start on, so a line reading them all
    // as off would pass only while every box on the screen was an auto accept
    // box.
    const boxes = state.entries.filter(entry => entry.kind === TOGGLE_ENTRY);
    assert.ok(boxes.length > 4, `${boxes.length} boxes is too few to be the whole of them`);
    for (const box of boxes) {
        assert.equal(box.value, defaultBuilderSettings()[box.option], `${box.label} back where it started`);
        assert.equal(box.locked, false, `${box.label} held by nothing`);
    }
    assert.equal(resetBuilderSettings(state), false, 'nothing left to put back');
});

// --- Where it opens from, and where BACK goes ------------------------------------------------

test('the screen remembers what opened it, and closing it says where to go back to', () => {
    const state = createBuilderSettingsState();
    assert.equal(builderSettingsShowing(state), false);
    assert.equal(closeBuilderSettings(state), null, 'nothing to close');

    assert.equal(openBuilderSettings(state, BUILDER_SETTINGS_FROM_SETTINGS), true);
    assert.equal(builderSettingsFrom(state), BUILDER_SETTINGS_FROM_SETTINGS);
    assert.equal(openBuilderSettings(state, BUILDER_SETTINGS_FROM_BUILDER), false, 'not opened again over itself');
    assert.equal(builderSettingsFrom(state), BUILDER_SETTINGS_FROM_SETTINGS);
    assert.equal(chooseBuilderSetting(state, BUILDER_SETTINGS_BACK_ID), BUILDER_SETTINGS_BACK_ID);
    assert.equal(builderSettingsShowing(state), false);

    openBuilderSettings(state, 'somewhere');
    assert.equal(builderSettingsFrom(state), BUILDER_SETTINGS_FROM_BUILDER, 'anywhere else is the builder');
    assert.equal(closeBuilderSettings(state), BUILDER_SETTINGS_FROM_BUILDER);
    assert.equal(builderSettingsFrom(state), null);

    assert.deepEqual(BUILDER_SETTINGS_CLOSE_KEYS, ['Escape', 'Backspace']);
    assert.ok(BUILDER_SETTINGS_CLOSE_KEYS.every(isBuilderSettingsCloseKey));
    assert.equal(isBuilderSettingsOpenKey('KeyO'), true, 'the key a game\'s own settings tend to open on');
    assert.ok(BUILDER_SETTINGS_OPEN_KEYS.every(code => isBuilderSettingsOpenKey(code)));
    assert.equal(isBuilderSettingsOpenKey('KeyL'), false);
});

// --- The editor's preferences and never the world's -----------------------------------------

test('nothing that builds ground reads a builder setting', () => {
    const files = dir => readdirSync(join(ROOT, dir), { withFileTypes: true })
        .flatMap(entry => entry.isDirectory() ? files(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`]);
    for (const path of files('js/environment').filter(path => path.endsWith('.js'))) {
        assert.doesNotMatch(read(path), /builder-settings/, `${path} reads the builder's settings`);
    }
    assert.doesNotMatch(read('js/build-mode.js'), /from '\.\/builder-settings\.js'/,
        'the session is handed the moments rather than reading the screen');
    assert.doesNotMatch(read('js/build-panel.js'), /builder-settings/);
});

test('the same strokes build the same ground under every builder setting', () => {
    const stroke = { points: [[-2000, 0], [2000, 400]], stamp: { width: 1200, depth: 1200, corner: 600 } };

    // Each stroke kept by hand, with every builder setting off, and kept by
    // auto accept with every one on: the world built is the same.
    const built = moments => {
        const state = createBuildState();
        openBuildMode(state, BUILD_FROM_TITLE);
        beginCanvas(state, 'highlands');
        setAutoAccept(state, moments);
        chooseBuildTool(state, 'grass');
        layStroke(state, stroke.points, stroke.stamp);
        acceptDraft(state);
        layStroke(state, [[-1000, -1500], [1000, -1200]], stroke.stamp);
        acceptDraft(state);
        return committedPlacements(state);
    };
    const off = built({});
    const on = built({ all: true, draw: true, exit: true, tool: true });
    assert.deepEqual(on, off, 'no placement carries a builder setting');
    for (const placement of on) assert.doesNotMatch(JSON.stringify(placement), /autoAccept|cameraSpeed/);

    const env = getEnvironment('highlands');
    const ground = placements => buildEnvironment(env, { segments: 40, elements: placements });
    assert.deepEqual([...ground(on).height], [...ground(off).height]);
    assert.deepEqual([...ground(on).color], [...ground(off).color]);
});

// --- What a host supplies ----------------------------------------------------------

/**
 * The three seams this phase opened, each the package's own with a game's
 * passed in beside it. A game that has already stored these under a name of
 * its own passes that name and what its people set is still read - which is
 * the whole reason the key is a parameter rather than a constant read inside.
 */
test('the key the preferences are stored under may be the host\'s, and nothing is written under two', () => {
    const storage = fakeStorage();
    const own = createBuilderSettingsState(storage, BUILDER_OPTIONS, { key: 'acme-corp.builder' });
    chooseBuilderSetting(own, AUTO_ACCEPT_DRAW_OPTION);

    assert.deepEqual(Object.keys(storage.data), ['acme-corp.builder'], 'under the host\'s name alone');
    assert.equal(createBuilderSettingsState(storage, BUILDER_OPTIONS, { key: 'acme-corp.builder' })
        .values[AUTO_ACCEPT_DRAW_OPTION], true, 'and read back from it');
    assert.equal(createBuilderSettingsState(storage).values[AUTO_ACCEPT_DRAW_OPTION], false,
        'while the package\'s own name holds nothing, which is what a key being a key means');

    assert.equal(readBuilderSettings(storage, BUILDER_OPTIONS, 'acme-corp.builder')[AUTO_ACCEPT_DRAW_OPTION], true);
    assert.equal(writeBuilderSettings(storage, defaultBuilderSettings(), 'acme-corp.builder'), true);
    assert.equal(readBuilderSettings(storage, BUILDER_OPTIONS, 'acme-corp.builder')[AUTO_ACCEPT_DRAW_OPTION], false);
});

test('the card is headed with the package\'s own name, or with a host\'s', () => {
    assert.equal(BUILDER_SETTINGS_TITLE, 'BUILDER SETTINGS');
    assert.equal(builderSettingsTitle(createBuilderSettingsState()), BUILDER_SETTINGS_TITLE);
    assert.equal(builderSettingsTitle(createBuilderSettingsState(null, BUILDER_OPTIONS, { title: 'WORLD BUILDER' })),
        'WORLD BUILDER');
    assert.equal(builderSettingsTitle(null), BUILDER_SETTINGS_TITLE, 'and nothing at all still has a name');
});

test('the key the screen opens on may be a host\'s, so one key opens settings everywhere', () => {
    assert.deepEqual(BUILDER_SETTINGS_OPEN_KEYS, ['KeyO']);
    assert.equal(isBuilderSettingsOpenKey('KeyP'), false, 'the package\'s own, and nothing else');
    assert.equal(isBuilderSettingsOpenKey('KeyP', ['KeyP']), true, 'until a game names its own');
    assert.equal(isBuilderSettingsOpenKey('KeyO', ['KeyP']), false, 'which replaces it rather than joining it');
});
