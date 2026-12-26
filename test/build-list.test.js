/**
 * The list - the cursor over a set of rows, and the keys and the pointer that
 * move it and choose one.
 *
 * Twenty-four cases: twenty-two taken from the pure half of the host's own
 * menu and rewritten against rows of the builder's own, and two written here.
 *
 * The source's file is 62 cases over 860 lines, and most of them are not this
 * module: 31 draw a list into the document through a class that arrives with
 * the view layer in Phase 14, and 11 are the rows of a start screen and a pause
 * screen, which are a game's and stay with it. Of the twenty that are the walk,
 * four pairs read better as one case here and are merged - the empty list under
 * the pointer with the pointer over nothing, the unlaid row with the two halves
 * of a laid one, and the two readings of which keys a list takes - and two of
 * the source's cases hold the walk's keys against a flight model, which is a
 * game's own and is the fifteenth case's subject instead.
 *
 * The two written here: why the eight walking keys are those eight, and the
 * builder's own four surfaces each walked as one list.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createListState, selectedEntry, selectedId, moveSelection, resetSelection, setListEntries,
    isListKey, isListAdjustKey, isListControlKey, listAdjustStep, listPointerStep,
    applyListKey, applyListPointer, listPointerMoved,
    LIST_UP_KEYS, LIST_DOWN_KEYS, LIST_SELECT_KEYS, LIST_LEFT_KEYS, LIST_RIGHT_KEYS
} from '../js/build-list.js';
import { BUILD_MOVE_KEYS } from '../js/build-camera.js';
import { pickerEntries, createPickerState } from '../js/build-picker.js';
import { createBuilderSettingsState } from '../js/builder-settings.js';
import {
    createBuildState, openBuildMode, beginCanvas, requestLeave, buildConfirm, confirmEntries,
    BUILD_FROM_TITLE, SAVE_AND_EXIT, CONFIRM_YES
} from '../js/build-mode.js';

/** Four rows of a shape the builder draws: an action, two values and the way out. */
const ROWS = [
    { id: 'accept', kind: 'action', label: 'ACCEPT' },
    { id: 'grid',   kind: 'option', label: 'GRID SIZE' },
    { id: 'angle',  kind: 'option', label: 'ANGLE SIZE' },
    { id: 'back',   kind: 'back',   label: 'BACK' }
];

const rows = () => createListState(ROWS);

// --- The cursor --------------------------------------------------------------------

test('the list opens on its first row, so the first thing on it is one press away', () => {
    const state = rows();
    assert.equal(state.index, 0);
    assert.equal(selectedId(state), 'accept');
});

test('the cursor walks the list in both directions', () => {
    const state = rows();
    assert.equal(moveSelection(state, 1).id, 'grid');
    assert.equal(moveSelection(state, 1).id, 'angle');
    assert.equal(moveSelection(state, -1).id, 'grid');
});

test('the cursor wraps rather than stopping dead at either end', () => {
    const state = rows();
    assert.equal(moveSelection(state, -1).id, 'back', 'up from the top lands on the bottom');
    assert.equal(moveSelection(state, 1).id, 'accept', 'down from the bottom lands on the top');
});

test('reopening the list puts the cursor back on the first row', () => {
    const state = rows();
    moveSelection(state, 2);
    assert.equal(resetSelection(state).id, 'accept');
    assert.equal(state.index, 0);
});

test('an empty list has nothing to select and does not fall over being asked', () => {
    const state = createListState([]);
    assert.equal(selectedEntry(state), null);
    assert.equal(selectedId(state), null);
    assert.equal(moveSelection(state, 1), null);
    assert.equal(applyListKey(state, 'Enter', true), null);
});

// --- The keys -----------------------------------------------------------------------

test('the four walking keys move the cursor, and each has its arrow and its letter', () => {
    const state = rows();
    for (const code of LIST_DOWN_KEYS) {
        resetSelection(state);
        assert.equal(applyListKey(state, code, true), null, `${code} moves rather than chooses`);
        assert.equal(selectedId(state), 'grid');
    }
    for (const code of LIST_UP_KEYS) {
        resetSelection(state);
        assert.equal(applyListKey(state, code, true), null);
        assert.equal(selectedId(state), 'back');
    }
});

test('every select key chooses the row under the cursor', () => {
    for (const code of LIST_SELECT_KEYS) {
        const state = rows();
        assert.equal(applyListKey(state, code, true), 'accept');
        moveSelection(state, 1);
        assert.equal(applyListKey(state, code, true), 'grid');
    }
});

test('a key release chooses nothing, so one press is one choice', () => {
    const state = rows();
    assert.equal(applyListKey(state, 'Enter', false), null);
    assert.equal(applyListKey(state, 'ArrowDown', false), null);
    assert.equal(state.index, 0, 'a release should not move the cursor either');
});

test('holding a key neither runs the cursor down the list nor chooses twice', () => {
    const state = rows();
    assert.equal(applyListKey(state, 'ArrowDown', true, true), null);
    assert.equal(state.index, 0);
    assert.equal(applyListKey(state, 'Enter', true, true), null);
});

test('keys the list knows nothing about are left alone', () => {
    const state = rows();
    for (const code of ['KeyQ', 'KeyC', 'ShiftLeft', 'F2']) {
        assert.equal(applyListKey(state, code, true), null);
        assert.equal(isListKey(code), false, `${code} is not a list key`);
    }
    assert.equal(state.index, 0);

    // And the other way round: every key it does act on is kept for it.
    for (const code of [...LIST_UP_KEYS, ...LIST_DOWN_KEYS, ...LIST_SELECT_KEYS]) {
        assert.equal(isListKey(code), true, `${code} should be kept for the list`);
    }
});

/**
 * A row holding a value is stepped where a row holding an action is chosen, and
 * the two sets of keys are kept apart so a list of actions is never quietly
 * adjusted by the sideways keys.
 */
test('the sideways keys step a value, in the direction they are pressed', () => {
    for (const code of LIST_LEFT_KEYS)  assert.equal(listAdjustStep(code), -1);
    for (const code of LIST_RIGHT_KEYS) assert.equal(listAdjustStep(code), 1);
    for (const code of [...LIST_LEFT_KEYS, ...LIST_RIGHT_KEYS]) {
        assert.equal(isListAdjustKey(code), true);
        assert.equal(isListKey(code), false, `${code} steps a row rather than moving the cursor`);
    }
});

test('a key that steps nothing steps nowhere', () => {
    for (const code of ['ArrowUp', 'KeyW', 'Enter', 'KeyQ']) {
        assert.equal(isListAdjustKey(code), false);
        assert.equal(listAdjustStep(code), 0);
    }
});

test('stepping a row is not choosing it, so a step never runs a row', () => {
    const state = rows();
    for (const code of [...LIST_LEFT_KEYS, ...LIST_RIGHT_KEYS]) {
        assert.equal(applyListKey(state, code, true), null, `${code} should not choose a row`);
    }
    assert.equal(state.index, 0, 'nor move the cursor');
});

test('isListControlKey names every key a list works with, cursor and value alike', () => {
    for (const code of [...LIST_UP_KEYS, ...LIST_DOWN_KEYS, ...LIST_SELECT_KEYS,
        ...LIST_LEFT_KEYS, ...LIST_RIGHT_KEYS]) {
        assert.equal(isListControlKey(code), true, `${code} should be taken by an open list`);
    }
    for (const code of ['KeyQ', 'KeyE', 'KeyC', 'KeyH', 'KeyM', 'KeyP', 'KeyR',
        'Tab', 'Escape', 'F2', 'ShiftLeft', 'ControlLeft']) {
        assert.equal(isListControlKey(code), false, `${code} is not a list's to take`);
    }
});

/**
 * Why the eight are the eight: a canvas moves its view on exactly those keys,
 * so a hand that has just been building does not move to walk the list that
 * opened over it. It is the one place the package assumes anything about where
 * a hand rests, and it assumes it from the builder's own keys rather than from
 * a game's.
 */
test('the keys the list walks on are the keys a canvas moves its view on', () => {
    const moving = new Set(Object.values(BUILD_MOVE_KEYS).flat());
    for (const code of [...LIST_UP_KEYS, ...LIST_DOWN_KEYS, ...LIST_LEFT_KEYS, ...LIST_RIGHT_KEYS]) {
        assert.ok(moving.has(code), `${code} walks a list, and is one of the keys that moves a canvas`);
    }
    assert.equal(moving.size, 8);
    for (const code of LIST_SELECT_KEYS) {
        assert.equal(moving.has(code), false, `${code} chooses a row and moves nothing`);
    }
});

// --- The pointer over the list -------------------------------------------------------

test('the pointer moves the cursor onto the row it is over', () => {
    const state = rows();
    assert.equal(applyListPointer(state, 3), null, 'crossing a row chooses nothing');
    assert.equal(selectedId(state), 'back');
    assert.equal(applyListPointer(state, 1), null);
    assert.equal(selectedId(state), 'grid');
});

/**
 * The keys leave the cursor on the row they last walked to, and the pointer is
 * somewhere else entirely by then. A click means the row under the pointer.
 */
test('a click chooses the row under the pointer, not the one the keys left', () => {
    const state = rows();
    assert.equal(selectedId(state), 'accept', 'the keyboard cursor opens on the first row');
    assert.equal(applyListPointer(state, 2, true), 'angle');
    assert.equal(state.index, 2, 'and the cursor is left where the click landed');
});

test('the mouse and the keys move one cursor rather than two', () => {
    const state = rows();
    applyListPointer(state, 1);
    assert.equal(applyListKey(state, 'ArrowDown', true), null);
    assert.equal(selectedId(state), 'angle', 'the keys carry on from where the pointer left off');
    assert.equal(applyListKey(state, 'Enter', true), 'angle');
});

test('a pointer over nothing moves nothing and chooses nothing', () => {
    const state = rows();
    moveSelection(state, 1);
    for (const index of [-1, ROWS.length, 99, undefined, null]) {
        assert.equal(applyListPointer(state, index, true), null, `${index} names no row`);
        assert.equal(state.index, 1, `so the cursor stays where it was for ${index}`);
    }

    const empty = createListState([]);
    assert.equal(applyListPointer(empty, 0, true), null, 'and an empty list has nothing under it either');
    assert.equal(empty.index, 0);
});

test('the left of a row steps a value down and the right steps it up', () => {
    assert.equal(listPointerStep(0, 200), -1, 'the left edge');
    assert.equal(listPointerStep(99, 200), -1, 'and anywhere short of the middle');
    assert.equal(listPointerStep(100, 200), 1, 'the middle reads as the up half');
    assert.equal(listPointerStep(199, 200), 1, 'and so does the right edge');

    assert.equal(listPointerStep(0, 0), 1, 'a row nothing has laid out steps up, as choosing one always has');
    assert.equal(listPointerStep(10, 0), 1);
});

/**
 * The pointer record itself is the view layer's - there is one pointer, and
 * keeping it is keeping a document's events. This is the one reading of it that
 * is arithmetic, and it is here so the layer that keeps the record asks for it
 * rather than carrying a copy.
 */
test('the pointer is taken to have moved unless both points are known and the same', () => {
    assert.equal(listPointerMoved({ x: 1, y: 2 }, { x: 1, y: 2 }), false);
    assert.equal(listPointerMoved({ x: 1, y: 3 }, { x: 1, y: 2 }), true);
    assert.equal(listPointerMoved({ x: 2, y: 2 }, { x: 1, y: 2 }), true);
    // Both ways of not knowing lean the same way: towards the mouse keeping
    // the list it has always worked.
    assert.equal(listPointerMoved(null, { x: 1, y: 2 }), true, 'an event carrying no point');
    assert.equal(listPointerMoved({ x: 1, y: 2 }, null), true, 'a pointer nothing has read yet');
});

// --- A list whose rows come and go ----------------------------------------------------

const GROWN = [
    ROWS[0],
    { id: 'grid.value',  kind: 'range', label: 'A' },
    { id: 'angle.value', kind: 'range', label: 'B' },
    ROWS[3]
];

test('a list put on new rows keeps its cursor on the list', () => {
    const state = createListState(GROWN);
    state.index = 3;

    setListEntries(state, ROWS.slice(0, 2));
    assert.equal(state.index, 1, 'the cursor comes back to the last row rather than off the end');
    assert.equal(selectedId(state), 'grid');

    setListEntries(state, GROWN);
    assert.equal(state.index, 1, 'and a longer list leaves it where it was');
});

test('a list put on nothing has nowhere for the cursor to be but the front', () => {
    const state = createListState(GROWN);
    state.index = 3;

    setListEntries(state, []);
    assert.equal(state.index, 0);
    assert.equal(selectedEntry(state), null);
});

// --- The builder's own four surfaces --------------------------------------------------

/**
 * The four surfaces that are lists, each walked as one: the picker's cards and
 * the two rows under them, the builder's own settings across their six
 * headings, and the question a canvas asks on the way out. One cursor rule for
 * the four of them, which is the whole reason this module is one module.
 *
 * The element editor is the fourth and is walked by its own state, which Phase
 * 6 brought; what it shares with these is the row, not the cursor.
 */
test('the builder\'s own surfaces are each one list the cursor walks whole', () => {
    const picker = createListState(pickerEntries(createPickerState()));
    assert.ok(picker.entries.length > 2, 'cards and the two rows under them');
    assert.equal(selectedId(picker), picker.entries[0].id);
    assert.equal(applyListKey(picker, 'ArrowUp', true), null);
    assert.equal(selectedId(picker), picker.entries.at(-1).id, 'one cursor over the cards and the rows alike');

    const settings = createListState(createBuilderSettingsState().entries);
    const headings = new Set(settings.entries.map(entry => entry.group));
    // Six since Phase 16 put navigation under one of its own, above the tool
    // keys: the cursor walks the screen as one list whichever heading a row is
    // under, which is what makes a heading a heading and not a mode.
    assert.equal(headings.size, 6, 'six headings');
    moveSelection(settings, -1);
    assert.equal(selectedEntry(settings).id, 'back', 'and one cursor across all five');

    const session = createBuildState();
    openBuildMode(session, BUILD_FROM_TITLE);
    beginCanvas(session, 'highlands');
    assert.deepEqual(requestLeave(session), { confirm: SAVE_AND_EXIT });
    const confirm = createListState(confirmEntries(buildConfirm(session)));
    assert.ok(confirm.entries.length >= 2, 'a question is a list too');
    assert.equal(applyListKey(confirm, 'Enter', true), CONFIRM_YES,
        'and it opens on the answer that keeps the work');
});
