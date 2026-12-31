/**
 * The builder's control reference - the rows, the lines they are written as,
 * and the key that collapses the list.
 *
 * Fourteen of the source's twenty-four cases. Of the ten not here, five are the
 * flight's own rows - `HELP_BINDING_ROWS`, `helpRowKeys`, `helpRowText`,
 * `helpRowLines` and the case holding that the help key flies nothing - and
 * those stay with the game, which keeps a list of its own controls. Three read
 * the page and the script that writes the rows into it, which is the view
 * layer's and arrived in Phase 14. Two held the documentation to the list line
 * by line, and the documentation site is Phase 15's; both are here now, at the
 * end of this file, against `docs/tools.md`.
 *
 * Two cases are written here besides: the whole reserved-key reference
 * `docs/host.md` promises, and the list's one row that is a game's rather than
 * the builder's.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    HELP_KEY, HELP_HINT, BUILD_HELP_ROWS, COMMAND_HELP_ROWS, commandHelpRows,
    DEFAULT_BUILD_KEYS, defaultBuildKeys, buildHelpRows, buildHelpLines,
    reservedBuildKeys,
    createHelpState, isHelpKey, toggleHelp, expandHelp, applyHelpKey
} from '../js/build-help.js';
import { createViewSession } from '../js/view/session.js';
import { WITH_VEHICLE } from './fixtures/vehicle-tile.js';
import { CANVAS_LEAVE_KEYS, PICKER_CLOSE_KEYS } from '../js/build-mode.js';
import { CAMERA_GESTURES, BUILD_MOVE_KEYS, REFRAME_KEYS, FRAME_KEYS, cameraGesture } from '../js/build-camera.js';
import { NAVIGATION_SCHEME_IDS, navigationScheme } from '../js/navigation.js';
import { historyKey, UNDO_COMBOS, REDO_COMBOS } from '../js/build-history.js';
import {
    COPY_COMBOS, PASTE_COMBOS, ERASE_SELECTION_KEYS, isCopyKey, isPasteKey, isEraseSelectionKey
} from '../js/build-select.js';
import { LIST_SELECT_KEYS } from '../js/build-list.js';
import { BUILDER_SETTINGS_OPEN_KEYS } from '../js/builder-settings.js';
import { dropsAtClick, TOOL_KEY_POOL, toolKeys, BUILD_TOOLS, toolKey, SELECT_TOOL } from '../js/build-tools.js';
import { keyLabel } from '../js/support/keys.js';
import {
    BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER, BRUSH_STRENGTH_COMBOS, brushKeyStep
} from '../js/sculpt-tools.js';

// --- The latch ----------------------------------------------------------------------

test('the control list starts open, where a first canvas needs it', () => {
    assert.equal(createHelpState().expanded, true);
});

/**
 * And starts collapsed where the game says this machine has no keyboard, which
 * Phase 20 found the mount could not be told.
 *
 * The list names keys. A machine worked from the glass has none of them, so the
 * whole of it is a panel over the ground a finger is working, and the host this
 * package was lifted out of collapsed it to its hint line on such a machine with
 * a line of its own. The mount made the state itself and always made it open:
 * the one question a game can answer better than the package could not be
 * answered at all.
 */
test('a game that is worked from the glass opens the control list collapsed', () => {
    assert.equal(createViewSession({}).buildHelpState.expanded, true,
        'open for a keyboard, which is what every row of it names');
    assert.equal(createViewSession({ controlsOpen: false }).buildHelpState.expanded, false,
        'and collapsed to the hint line where a game says there is no keyboard');
});

test('the collapsed list still names the key that brings it back', () => {
    assert.ok(HELP_HINT.startsWith('H'), 'the hint should open with the H key');
    // Long enough to name the list, short enough to stay the one line the
    // collapse exists to leave behind. The shortest row of the list it
    // replaces is longer than this.
    assert.ok(HELP_HINT.length <= 24, 'the hint is a line, not a list');
});

/**
 * The heading the list carries and the line the collapsed list leaves behind
 * are two sightings of one thing, so they are spelt one way. Collapsing a list
 * should not look like swapping it for a different one.
 */
test('the collapsed list is named for the list it reopens', () => {
    assert.ok(HELP_HINT.includes('CONTROL REFERENCE'),
        `the hint "${HELP_HINT}" should name the list it brings back`);
    assert.equal(BUILD_HELP_ROWS.find(row => row.id === 'help').label, 'Collapse List');
});

test('isHelpKey matches only the H key code', () => {
    assert.equal(isHelpKey(HELP_KEY), true);
    assert.equal(isHelpKey('KeyH'), true);
    assert.equal(isHelpKey('KeyG'), false);
    assert.equal(isHelpKey('Help'), false);
});

test('toggleHelp flips the list and returns what it left it as', () => {
    const state = createHelpState();
    assert.equal(toggleHelp(state), false);
    assert.equal(state.expanded, false);
    assert.equal(toggleHelp(state), true);
});

test('pressing H collapses the list and pressing it again opens it', () => {
    const state = createHelpState();
    assert.equal(applyHelpKey(state, 'KeyH', true), true);
    assert.equal(state.expanded, false);
    assert.equal(applyHelpKey(state, 'KeyH', true), true);
    assert.equal(state.expanded, true);
});

test('releasing H does not toggle, so the list is a latch and not a hold', () => {
    const state = createHelpState();
    applyHelpKey(state, 'KeyH', true);
    assert.equal(applyHelpKey(state, 'KeyH', false), false);
    assert.equal(state.expanded, false, 'the list stays collapsed after H is released');
});

test('auto-repeat while holding H does not flicker the list', () => {
    const state = createHelpState();
    applyHelpKey(state, 'KeyH', true, false);
    for (let i = 0; i < 5; i++) {
        assert.equal(applyHelpKey(state, 'KeyH', true, true), false);
    }
    assert.equal(state.expanded, false);
});

test('other keys leave the list where it is', () => {
    const state = createHelpState();
    for (const code of ['KeyW', 'KeyP', 'Tab', 'ShiftLeft']) {
        assert.equal(applyHelpKey(state, code, true), false);
    }
    assert.equal(state.expanded, true);
});

test('a game\'s own menu can reopen a list whose key has been forgotten', () => {
    const state = createHelpState();
    toggleHelp(state);
    assert.equal(expandHelp(state), true, 'reopening a collapsed list is a change');
    assert.equal(state.expanded, true);
    assert.equal(expandHelp(state), false, 'reopening an open list changes nothing');
    assert.equal(state.expanded, true);
});

// --- The list the keys are read off ---------------------------------------------------

/**
 * Every row is written from the constant its handler reads rather than from a
 * spelling of it. A row that named a key nothing reads would be a list
 * promising what the canvas does not do, which is the defect the list was
 * written to end.
 */
test('every key row of the builder list is a key some builder handler reads', () => {
    const rows = Object.fromEntries(BUILD_HELP_ROWS.map(row => [row.id, row]));

    assert.equal(rows.leave.keys[0], CANVAS_LEAVE_KEYS, 'the way out is read from the keys that leave a canvas');
    assert.deepEqual(rows.answer.keys, [[LIST_SELECT_KEYS[0]]], 'a question is answered by the key a list chooses with');
    assert.equal(rows.drop.click, 'mountain', 'and the click is the tool that drops at one');
    assert.equal(dropsAtClick(rows.drop.click), true);
    assert.deepEqual(rows.help.keys, [[HELP_KEY]], 'the list is collapsed by its own key');
    assert.equal(rows['builder-settings'].keys[0], BUILDER_SETTINGS_OPEN_KEYS,
        'the builder\'s settings are opened by the key that screen names');
    assert.deepEqual(rows.resetView.keys, [REFRAME_KEYS], 'the hold is put back by the keys that do it');
    assert.deepEqual(rows.move.keys,
        [BUILD_MOVE_KEYS.forward, BUILD_MOVE_KEYS.left, BUILD_MOVE_KEYS.back, BUILD_MOVE_KEYS.right],
        'and the view is moved by the keys the frame reads, in the order they are read out');

    const answered = new Set([
        ...CANVAS_LEAVE_KEYS, HELP_KEY, ...REFRAME_KEYS, ...FRAME_KEYS, ...LIST_SELECT_KEYS,
        ...BUILDER_SETTINGS_OPEN_KEYS, ...ERASE_SELECTION_KEYS, ...Object.values(BUILD_MOVE_KEYS).flat(),
        BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER
    ]);
    for (const row of BUILD_HELP_ROWS.filter(row => row.keys)) {
        for (const code of row.keys.flat()) assert.ok(answered.has(code), `${code} on the ${row.id} row is read by nothing`);
    }

    // The history's rows carry whole combinations rather than codes, so they
    // are held to the tables `historyKey` reads them off.
    const combos = Object.fromEntries(BUILD_HELP_ROWS.filter(row => row.combos).map(row => [row.id, row.combos]));
    assert.deepEqual(combos, {
        undo: UNDO_COMBOS, redo: REDO_COMBOS, copy: COPY_COMBOS, paste: PASTE_COMBOS,
        'sculpt-strength': BRUSH_STRENGTH_COMBOS
    }, 'the list names the combinations the handler reads, and no others');
    for (const [id, list] of Object.entries(combos)) {
        if (id === 'sculpt-strength') continue;
        for (const combo of list) {
            const press = { code: combo.code, ctrlKey: combo.ctrl, shiftKey: combo.shift };
            if (id === 'copy' || id === 'paste') {
                // The clipboard's two are read by their own predicates, which
                // take whole presses the way `historyKey` does.
                assert.equal(id === 'copy' ? isCopyKey(press) : isPasteKey(press), true,
                    `${combo.code} on the ${id} row is read by nothing`);
                assert.equal(historyKey(press), null, 'and never as a step of the history');
                continue;
            }
            assert.equal(historyKey(press), id, `${combo.code} on the ${id} row is read by nothing`);
        }
    }

    // The brush's two are read by `brushKeyStep`, which takes a whole press the
    // way `historyKey` does: bare they step the radius, and with `shift` the
    // strength, which is the `sculpt-strength` row's combinations.
    assert.deepEqual(rows['sculpt-radius'].keys, [[BRUSH_KEY_SMALLER], [BRUSH_KEY_LARGER]]);
    assert.deepEqual(brushKeyStep(BRUSH_KEY_SMALLER, {}), { name: 'radius', step: -1 });
    assert.deepEqual(brushKeyStep(BRUSH_KEY_LARGER, {}), { name: 'radius', step: 1 });
    for (const combo of BRUSH_STRENGTH_COMBOS) {
        assert.deepEqual(brushKeyStep(combo.code, { shiftKey: combo.shift }),
            { name: 'strength', step: combo.code === BRUSH_KEY_LARGER ? 1 : -1 },
            `${combo.code} with shift is read by nothing`);
        assert.equal(historyKey({ code: combo.code, shiftKey: true }), null, 'and never as a step of the history');
    }
    assert.equal(brushKeyStep('KeyQ', {}), null, 'and no other key steps the brush');
    assert.equal(brushKeyStep(BRUSH_KEY_LARGER, { ctrlKey: true }), null, 'nor either of them under another modifier');

    // `Delete` takes the selection off the canvas, and nothing else does.
    assert.deepEqual(rows['erase-selection'].keys, [ERASE_SELECTION_KEYS]);
    for (const code of ERASE_SELECTION_KEYS) assert.equal(isEraseSelectionKey(code), true);
    assert.equal(isEraseSelectionKey('Backspace'), false, 'and Backspace does not, being the picker close key');
});

/**
 * The mouse rows are the scheme's own presses rather than a description of
 * them, so a press that stops driving the camera is a row that goes - and the
 * scheme chosen is a set of rows that changes with it.
 *
 * Held against `cameraGesture` rather than against one table, now that there is
 * more than one table to hold it against: every press on the list drives the
 * control whose row it is on, under the scheme the list was written from, which
 * is the one thing a control list can get wrong.
 */
test('every press on the builder list is one the camera takes', () => {
    for (const id of NAVIGATION_SCHEME_IDS) {
        const scheme = navigationScheme(id);
        for (const row of buildHelpRows(scheme)) {
            for (const press of row.presses ?? []) {
                const event = {
                    button: press.button, wheel: press.wheel === true,
                    shiftKey: press.shift === true, ctrlKey: press.ctrl === true, altKey: press.alt === true,
                    held: press.with != null ? [press.with] : [], clicks: press.clicks ?? 1
                };
                for (const tool of press.tools ?? [SELECT_TOOL, 'grass']) {
                    assert.equal(cameraGesture(event, tool, scheme), row.id,
                        `${press.id} on the ${row.id} row of ${id} drives something else`);
                }
            }
        }
    }

    // And the builder's own rows are the table the list read before a scheme
    // could be chosen, press for press. The wheel is left out of the comparison
    // because that table never carried it: the zoom was a row that said
    // `Wheel` and named no press at all.
    const presses = BUILD_HELP_ROWS.flatMap(row => row.presses ?? []).filter(press => press.wheel !== true);
    assert.deepEqual(presses.map(press => ({ button: press.button, shift: press.shift === true, tools: press.tools })),
        CAMERA_GESTURES.map(entry => ({ button: entry.button, shift: entry.shift, tools: entry.tools })),
        'the list should name every gesture the camera reads, and no other');
});

test('the builder list never offers the key a canvas leaves free', () => {
    const named = BUILD_HELP_ROWS.flatMap(row => row.keys?.flat() ?? []);
    for (const code of PICKER_CLOSE_KEYS.filter(code => !CANVAS_LEAVE_KEYS.includes(code))) {
        assert.ok(!named.includes(code), `${code} leaves the picker but not a canvas`);
    }
});

test('the builder list reads as the input and then what it does', () => {
    assert.deepEqual(buildHelpLines().map(line => line.text), [
        'Drag (Select) or Right Drag - Orbit',
        'Middle Drag (Select) or Shift+Right Drag - Pan',
        'Wheel - Zoom',
        'W/A/S/D or ↑/←/↓/→ - Move Across the Ground',
        'F - Frame the Selection',
        'Home - Reset the View',
        'Ctrl+Z - Undo, With No Edit in Hand',
        'Ctrl+Shift+Z or Ctrl+Y - Redo, With No Edit in Hand',
        'Click (Select) - Pick a Built Element',
        'Shift+Click (Select) - Add to the Selection, or Take It Out',
        'Shift+Drag (Select) - Select Within a Marquee',
        'Delete - Erase the Selection',
        'Alt+Drag a Handle - Leave a Copy Behind',
        'Ctrl+C - Copy the Selection',
        'Ctrl+V - Paste Under the Pointer',
        'Drag (Lasso) - Draw a Selection, or Within One',
        'Shift+Drag (Lasso) - Add to the Selection',
        'Alt+Drag (Lasso) - Cut From the Selection',
        'Drag (Lasso), then Shift - Keep It Square or Round',
        'Click (Lasso) - Place a Point, Double Click to Close',
        'Click (Mountain) - Drop a Mountain',
        'Drag (Grass/Sand/Water/Snow) - Lay a Stroke',
        'Click (Runway) - Place the Chosen Template',
        'Click (Insert city) - Place the Chosen Building, Road or Park',
        'Shift+Click (Insert city) - Place a Road Without Snapping',
        'Drag (Free paint) - Paint a Stroke',
        'Click (Free paint) - Take a Colour With the Eye Dropper',
        'Drag (Erase) - Erase Through a Stroke',
        'Alt+Drag (Erase) - Put Back What Was Erased',
        'Drag (Extrude) - Draw a Shape to Lift, or Within the Selection',
        'Shift+Drag (Extrude) - Add a Shape to the Region',
        'Alt+Drag (Extrude) - Cut a Shape From the Region',
        'Click (Extrude) - Choose the Top or the Wall to Colour',
        'Drag (Sculpt) - Sculpt the Ground',
        'Ctrl+Drag (Sculpt) - Sculpt the Other Way',
        'Shift+Drag (Sculpt) - Smooth the Ground',
        'Drag (Sculpt), then Shift - Keep a Region Square',
        "[/] - Resize the Brush, or a Region's Edge",
        'Shift+[ or Shift+] - Step the Strength',
        'Press and Hold (Sculpt) - Show the Sculpt Tools',
        'Hold CTRL - Reach Select, and Go Back on the Release',
        'Q - Choose Select',
        'B - Choose Lasso',
        'U - Choose Mountain',
        'G - Choose Grass',
        'N - Choose Sand',
        'T - Choose Water',
        'K - Choose Snow',
        'R - Choose Runway',
        'I - Choose Free paint',
        'E - Choose Erase',
        'X - Choose Extrude',
        '3 - Choose Sculpt',
        'J - Choose Insert city',
        '2 - Choose Save / load',
        'Right Click - Offer Deselect, on the Selection',
        'Drag a Handle - Move or Shape What Is in Hand',
        'V - Explore, With the Tools Away',
        'Esc - Accept Edits or Save and Exit',
        'Enter - Answer a Question',
        'O - Builder Settings',
        'H - Collapse List'
    ]);
    assert.deepEqual(buildHelpLines().map(line => line.id), BUILD_HELP_ROWS.map(row => row.id));
});

test('each line of the builder list is its input and its action', () => {
    for (const line of buildHelpLines()) {
        assert.ok(line.input && line.action, `${line.id} has both halves`);
        assert.equal(line.text, `${line.input} - ${line.action}`);
    }
});

// --- The package's own -----------------------------------------------------------

/**
 * The whole reserved-key reference `docs/host.md` promises: every key the
 * builder answers to while a canvas is open, so a game can keep out of their
 * way.
 *
 * It is read off the rows rather than written out, which is the same rule the
 * rows themselves are under, so a key the builder gains is a key this reports
 * without an edit. The pool is in it because a game keeping clear has to keep
 * clear of where a key could be moved to and not only of where it is now.
 */
test('the keys the builder reserves are read off the rows, with the whole pool in them', () => {
    const reserved = reservedBuildKeys({ pool: TOOL_KEY_POOL });

    for (const code of TOOL_KEY_POOL) assert.ok(reserved.includes(code), `${code} is a key a tool may be moved onto`);
    for (const code of [...CANVAS_LEAVE_KEYS, ...PICKER_CLOSE_KEYS, ...BUILDER_SETTINGS_OPEN_KEYS,
        ...REFRAME_KEYS, ...FRAME_KEYS, ...ERASE_SELECTION_KEYS, HELP_KEY,
        BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER, ...Object.values(BUILD_MOVE_KEYS).flat()]) {
        assert.ok(reserved.includes(code), `${code} is answered on a canvas and should be reported`);
    }
    for (const combo of [...UNDO_COMBOS, ...REDO_COMBOS, ...COPY_COMBOS, ...PASTE_COMBOS, ...BRUSH_STRENGTH_COMBOS]) {
        assert.ok(reserved.includes(combo.code), `${combo.code} is half of a combination the builder reads`);
    }

    assert.deepEqual(reserved, [...new Set(reserved)].sort(), 'each key once, however many things read it');
    assert.ok(!reserved.includes('KeyM'), 'and a key nothing here reads is a key a game may take');

    // Handed where the keys stand now, it reports those rather than the pool.
    const moved = reservedBuildKeys({ keys: { on: true, keys: { select: 'KeyM' } } });
    assert.ok(moved.includes('KeyM'), 'a tool moved onto a key reserves that key');
    assert.ok(!moved.includes('Digit9'), 'and a pool it was not handed is not reserved');

    // Asked with nothing at all, it still reports where the tools ship.
    const shipped = reservedBuildKeys();
    for (const entry of toolKeys()) assert.ok(shipped.includes(entry.key), `${entry.id} ships on ${entry.key}`);
});

/**
 * The one row of the list that is a game's rather than the builder's: the
 * vehicle tile, whose words Phase 17 hands back with the row. Held so that the
 * phase which opens the tool list finds the two lines that name it rather than
 * discovering them by reading sixty-four rows.
 */
test('the vehicle tile\'s three lines are the game\'s, and are there only when the game adds it', () => {
    // Phase 17 handed the tile to the game, and its lines went with it. With
    // the tile not mounted the list says nothing about it at all.
    const bare = buildHelpLines();
    assert.deepEqual(bare.filter(line => line.input.includes('(Insert plane)')), []);
    assert.deepEqual(bare.filter(line => line.action === 'Choose Insert plane'), []);
    assert.deepEqual(COMMAND_HELP_ROWS.filter(row => row.click === 'plane' || row.drag === 'plane' || row.tool === 'plane'), []);

    // With it mounted the three are back, each naming the tile by the id a
    // world file carries - read off the mount's own list rather than written
    // out here, which is what makes a tool a game adds a tool the list
    // describes.
    const lines = buildHelpLines(defaultBuildKeys(WITH_VEHICLE), undefined, WITH_VEHICLE);
    const own = lines.filter(line => line.input.includes('(Insert plane)'));
    assert.deepEqual(own.map(line => line.action),
        ['Put the Start Point There', 'Turn the Start Point by Its Knob']);

    assert.equal(lines.filter(line => line.action === 'Choose Insert plane').length, 1,
        'and the key that chooses the tile, which is the third');
    assert.equal(commandHelpRows(WITH_VEHICLE)
        .filter(row => row.click === 'plane' || row.drag === 'plane' || row.tool === 'plane').length, 3,
        'three rows in all');
});

/**
 * A key moved is a line that moves with it, and a switch turned off is a line
 * that goes - which is what `DEFAULT_BUILD_KEYS` exists to be the other side
 * of.
 */
test('a key moved is a line that moves with it, and a switch off is a line that goes', () => {
    assert.equal(DEFAULT_BUILD_KEYS.hold.on, true);
    assert.deepEqual(Object.keys(DEFAULT_BUILD_KEYS.tools.keys), toolKeys().map(entry => entry.id));
    // And a mount with a tool of its own has that tool's key among them, which
    // is how its line is drawn and how the key can be moved.
    assert.ok('plane' in defaultBuildKeys(WITH_VEHICLE).tools.keys);

    const moved = buildHelpLines({
        hold: { on: true, key: 'Alt' },
        tools: { on: true, keys: { ...DEFAULT_BUILD_KEYS.tools.keys, select: 'KeyM' } }
    });
    assert.ok(moved.some(line => line.text === 'M - Choose Select'), 'the row names the key it was moved to');
    assert.ok(!moved.some(line => line.text === 'Q - Choose Select'));
    assert.ok(moved.some(line => line.text === 'Hold ALT - Reach Select, and Go Back on the Release'));

    const off = buildHelpLines({ hold: { on: false, key: 'Control' }, tools: { on: false, keys: {} } });
    assert.ok(!off.some(line => line.id.startsWith('tool-')), 'no tool key, so no row for one');
    assert.ok(!off.some(line => line.id === 'select-hold'), 'and no hold, so no row for that either');
    assert.ok(off.length > 20, 'while every row that is not a key stays');
});

// --- The documentation, held to the list -------------------------------------

/**
 * The pair of cases the documentation site owes this list.
 *
 * `docs/tools.md` prints what a canvas answers to as a table, and a page that
 * says a canvas answers to something it does not is worse than a page that says
 * nothing: somebody reads it, presses what it names, and nothing happens. The
 * rows are the builder's own, read from `buildHelpLines()`, so the page is held
 * to the handlers rather than to a spelling of them - which is the same rule
 * the list itself is written by.
 */
test('the tools page prints every row the control list prints, and no row it does not', () => {
    const page = readFileSync(new URL('../docs/tools.md', import.meta.url), 'utf8');
    const printed = [...page.matchAll(/^\| `([^`]+)` \| ([^|]+?) \|$/gm)]
        .map(([, input, action]) => ({ input, action: action.trim() }));

    const rows = buildHelpLines().map((row) => ({ input: row.input, action: row.action }));
    const lines = new Set(rows.map((row) => `${row.input} - ${row.action}`));

    // The tool column's own table is printed in the same shape, so the rows
    // the control list owns are the ones whose pair is one of its lines.
    const controls = printed.filter((row) => lines.has(`${row.input} - ${row.action}`));
    const unknown = printed
        .filter((row) => !controls.includes(row) && rows.some((each) => each.input === row.input))
        .map((row) => `${row.input} - ${row.action}`);
    assert.deepEqual(unknown, [], 'the page names an input the builder answers to and says the wrong thing about it');

    const missing = rows
        .filter((row) => !printed.some((each) => each.input === row.input && each.action === row.action))
        .map((row) => `${row.input} - ${row.action}`);
    assert.deepEqual(missing, [], `docs/tools.md is missing:\n  ${missing.join('\n  ')}`);
    assert.equal(controls.length, rows.length, 'and prints each of them once');
});

/**
 * And every tool is on the page with the key it stands on, for the same reason:
 * a tool added to the column with no line here is a tile nobody is told about,
 * and a key printed where the tool no longer stands is a key somebody presses
 * for nothing.
 */
test('the tools page prints every tool, with the key it stands on', () => {
    const page = readFileSync(new URL('../docs/tools.md', import.meta.url), 'utf8');
    for (const tool of BUILD_TOOLS) {
        const key = toolKey(tool.id);
        const row = key
            ? `| ${tool.label} | \`${keyLabel(key)}\` | ${tool.hint} |`
            : `| ${tool.label} | - | ${tool.hint} |`;
        assert.ok(page.includes(row), `docs/tools.md does not print: ${row}`);
    }
    assert.ok(page.includes(`\`${HELP_KEY === 'KeyH' ? 'H' : HELP_KEY}\` collapses the list`),
        'and says which key collapses the list');
});
