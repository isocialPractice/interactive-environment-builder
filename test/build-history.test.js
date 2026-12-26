/**
 * The builder's undo and redo - what a step is, how deep the stack goes, and
 * which presses ask for one.
 *
 * Twenty-three of the source's 35 cases drive a session or read the dock: the
 * walk through add, move, erase, undo and redo; what a drag, a cancel and an
 * untouched pick each push or do not; the start point and the vehicle as steps
 * of their own; a world loaded over a canvas; and the four answers the dock
 * draws, with the reasons each is dimmed for. `js/build-mode.js` is Phase 11
 * and `js/build-panel.js` is Phase 12, so those come with them - the stack
 * below is what they are all pushing onto, and it is held here on its own.
 *
 * The twelve that are here are the module's whole surface: the stack, the run
 * that makes a sequence one step, and the two key tables.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createHistory, clearHistory, pushHistory, endHistoryRun, stepBack, stepForward,
    canUndo, canRedo, historyDepth, historyKey,
    HISTORY_LIMIT, HISTORY_UNDO, HISTORY_REDO, UNDO_COMBOS, REDO_COMBOS
} from '../js/build-history.js';

// --- The stack ------------------------------------------------------------------------

test('a history starts with nothing either way', () => {
    const history = createHistory();
    assert.equal(canUndo(history), false);
    assert.equal(canRedo(history), false);
    assert.deepEqual(historyDepth(history), { past: 0, future: 0 });
});

test('a step pushed is a step to go back to, and taking one offers it forward again', () => {
    const history = createHistory();
    pushHistory(history, 'first');
    pushHistory(history, 'second');
    assert.deepEqual(historyDepth(history), { past: 2, future: 0 });

    assert.equal(stepBack(history, 'now'), 'second', 'the newest step comes back first');
    assert.deepEqual(historyDepth(history), { past: 1, future: 1 });
    assert.equal(stepForward(history, 'second'), 'now', 'and what was undone comes forward');
    assert.deepEqual(historyDepth(history), { past: 2, future: 0 });
});

test('a step taken after going back drops what had been undone', () => {
    const history = createHistory();
    pushHistory(history, 'first');
    stepBack(history, 'second');
    assert.equal(canRedo(history), true);

    pushHistory(history, 'another branch');
    assert.equal(canRedo(history), false, 'the branch that was undone is not reachable from the new one');
});

test('the stack reaches only so far back, and it is the oldest step that goes', () => {
    const history = createHistory();
    for (let step = 0; step <= HISTORY_LIMIT + 5; step++) pushHistory(history, step);

    assert.equal(historyDepth(history).past, HISTORY_LIMIT);
    assert.equal(history.past[0], 6, 'the first six are gone rather than the last six refused');
    assert.equal(history.past.at(-1), HISTORY_LIMIT + 5);
});

test('nothing is pushed for no snapshot, and nothing comes back from an empty stack', () => {
    const history = createHistory();
    assert.equal(pushHistory(history, null), false);
    assert.equal(stepBack(history, 'now'), null);
    assert.equal(stepForward(history, 'now'), null);
    assert.equal(stepBack(null, 'now'), null, 'and a history that is not one answers the same');
});

/**
 * A run is what keeps a drag one step. The world before the run began is the
 * one to come back to, so the first push wins and the rest are skipped - and
 * anything else ending the run is what lets the next drag open its own step.
 */
test('a run of pushes is one step, and anything else ends the run', () => {
    const history = createHistory();
    assert.equal(pushHistory(history, 'before the drag', 'turn'), true);
    assert.equal(pushHistory(history, 'mid drag', 'turn'), false);
    assert.equal(pushHistory(history, 'later in the drag', 'turn'), false);
    assert.deepEqual(historyDepth(history), { past: 1, future: 0 });
    assert.equal(history.past[0], 'before the drag');

    endHistoryRun(history);
    assert.equal(pushHistory(history, 'the next drag', 'turn'), true, 'the run ended, so this opens a step');
    assert.deepEqual(historyDepth(history), { past: 2, future: 0 });

    assert.equal(pushHistory(history, 'something else', null), true);
    assert.equal(pushHistory(history, 'and again', 'turn'), true, 'a push naming no run ended the run too');
});

test('going back ends the run, so a drag after an undo is its own step', () => {
    const history = createHistory();
    pushHistory(history, 'before', 'turn');
    stepBack(history, 'now');
    assert.equal(pushHistory(history, 'after the undo', 'turn'), true);
});

test('a history cleared has nothing either way', () => {
    const history = createHistory();
    pushHistory(history, 'first');
    stepBack(history, 'now');
    clearHistory(history);
    assert.deepEqual(historyDepth(history), { past: 0, future: 0 });
    assert.equal(history.run, null);
});

// --- The keys -------------------------------------------------------------------------

test('Ctrl+Z goes back and either forward spelling comes on', () => {
    assert.equal(historyKey({ code: 'KeyZ', ctrlKey: true }), HISTORY_UNDO);
    assert.equal(historyKey({ code: 'KeyZ', ctrlKey: true, shiftKey: true }), HISTORY_REDO);
    assert.equal(historyKey({ code: 'KeyY', ctrlKey: true }), HISTORY_REDO);
});

test('the platform modifier is either, so a Mac reaches both with Cmd', () => {
    assert.equal(historyKey({ code: 'KeyZ', metaKey: true }), HISTORY_UNDO);
    assert.equal(historyKey({ code: 'KeyZ', metaKey: true, shiftKey: true }), HISTORY_REDO);
});

test('the key alone is not the history, so Z and Y go on being whatever else reads them', () => {
    assert.equal(historyKey({ code: 'KeyZ' }), null);
    assert.equal(historyKey({ code: 'KeyY' }), null);
    assert.equal(historyKey({ code: 'KeyZ', shiftKey: true }), null);
    assert.equal(historyKey({ code: 'KeyW', ctrlKey: true }), null, 'and a key neither table names is not it');
    assert.equal(historyKey(null), null);
});

test('the combinations are declared once and read from there', () => {
    for (const combo of UNDO_COMBOS) {
        assert.equal(historyKey({ code: combo.code, ctrlKey: combo.ctrl, shiftKey: combo.shift }), HISTORY_UNDO);
    }
    for (const combo of REDO_COMBOS) {
        assert.equal(historyKey({ code: combo.code, ctrlKey: combo.ctrl, shiftKey: combo.shift }), HISTORY_REDO);
    }
});
