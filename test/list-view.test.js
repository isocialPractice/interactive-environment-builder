/**
 * The list view - the renderer every panel's rows are drawn with.
 *
 * The cases are the host's own, from the half of its menu test that drives the
 * class rather than the cursor: what a list draws, where the cursor is drawn,
 * what a filtered list answers for, how a redraw behaves, and the two readings
 * that tell a row the pointer crossed onto from a row a scroll slid under it.
 * `js/build-list.js` carries the cursor and has its own cases in
 * `test/build-list.test.js`; this is the drawing.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { ListView, followPointers, listPointerPoint, forgetPointer } from '../js/view/list-view.js';
import { createListState, selectedId, setListEntries } from '../js/build-list.js';
import { withPage, element, box } from './fixtures/page.js';

const ROWS = [
    { id: 'first', label: 'FIRST' },
    { id: 'second', label: 'SECOND' },
    { id: 'third', label: 'THIRD' }
];

/** A list drawn into a fresh element, with the state it was drawn from. */
function drawn(entries = ROWS, include) {
    const state = createListState(entries);
    const list = element('ul');
    return { state, list, view: new ListView(list, state, include) };
}

test('a list is drawn as the rows it holds, in the order it holds them', () => {
    withPage(() => {
        const { list } = drawn();
        assert.deepEqual(list.children.map((item) => item.textContent), ['FIRST', 'SECOND', 'THIRD']);
        assert.deepEqual(list.children.map((item) => item.dataset.entry), ['first', 'second', 'third']);
    });
});

test('a row carrying words of its own is drawn as those rather than as its label', () => {
    withPage(() => {
        const { list } = drawn([{ id: 'speed', label: 'CAMERA SPEED', text: 'CAMERA SPEED  < 1.0 >' }]);
        assert.equal(list.children[0].textContent, 'CAMERA SPEED  < 1.0 >');
    });
});

test('the cursor is drawn on one row, and it is the selected one', () => {
    withPage(() => {
        const { state, list, view } = drawn();
        for (let index = 0; index < state.entries.length; index++) {
            state.index = index;
            view.render(state);
            const lit = list.children.filter((item) => item.classes.has('selected'));
            assert.equal(lit.length, 1, 'a cursor on two rows is a cursor on neither');
            assert.equal(lit[0].dataset.entry, selectedId(state));
        }
    });
});

test('the row in force is drawn apart from the cursor', () => {
    withPage(() => {
        const { state, list, view } = drawn([
            { id: 'first', label: 'FIRST' },
            { id: 'second', label: 'SECOND', current: true }
        ]);
        view.render(state);
        assert.deepEqual(list.children.map((item) => item.classes.has('current')), [false, true]);
        assert.deepEqual(list.children.map((item) => item.classes.has('selected')), [true, false]);
    });
});

test('a row something other than the person is holding is drawn as set rather than changeable', () => {
    withPage(() => {
        const { state, list, view } = drawn([{ id: 'all', label: 'ALL', locked: true }]);
        view.render(state);
        assert.equal(list.children[0].classes.has('locked'), true);
    });
});

test('a filtered list draws its own rows and answers to the whole cursor', () => {
    withPage(() => {
        const { state, list, view } = drawn([
            { id: 'first', label: 'FIRST', kind: 'a' },
            { id: 'second', label: 'SECOND', kind: 'b' },
            { id: 'third', label: 'THIRD', kind: 'b' }
        ], (entry) => entry.kind === 'b');

        assert.deepEqual(list.children.map((item) => item.dataset.entry), ['second', 'third']);

        state.index = 0;
        view.render(state);
        assert.deepEqual(list.children.map((item) => item.classes.has('selected')), [false, false],
            'a cursor on a row this list does not draw is drawn on none of them');

        state.index = 2;
        view.render(state);
        assert.deepEqual(list.children.map((item) => item.classes.has('selected')), [false, true]);
    });
});

test('a filtered list points at the row it drew rather than the place it drew it in', () => {
    withPage(() => {
        const seen = [];
        const { list, view } = drawn([
            { id: 'first', label: 'FIRST', kind: 'a' },
            { id: 'second', label: 'SECOND', kind: 'b' },
            { id: 'third', label: 'THIRD', kind: 'b' }
        ], (entry) => entry.kind === 'b');
        view.followPointer((index, choose) => seen.push([index, choose]));

        list.children[0].box = box();
        list.children[0].fire('click', { clientX: 10, clientY: 5 });
        assert.deepEqual(seen, [[1, true]], 'the second row of the whole list, not the first of this one');
        forgetPointer();
    });
});

test('a list drawn again is drawn from the rows the cursor now holds, and keeps its filter', () => {
    withPage(() => {
        const { state, list, view } = drawn([
            { id: 'first', label: 'FIRST', kind: 'a' },
            { id: 'second', label: 'SECOND', kind: 'b' }
        ], (entry) => entry.kind === 'b');

        setListEntries(state, [
            { id: 'first', label: 'FIRST', kind: 'a' },
            { id: 'second', label: 'SECOND', kind: 'b' },
            { id: 'third', label: 'THIRD', kind: 'b' }
        ]);
        view.rebuild(state);
        assert.deepEqual(list.children.map((item) => item.dataset.entry), ['second', 'third'],
            'a row that joined the list is drawn, and the filter still holds');
    });
});

test('a list drawn again is still a list the pointer works, and one never handed to it is not', () => {
    withPage(() => {
        const seen = [];
        const { state, list, view } = drawn();
        view.followPointer((index) => seen.push(index));
        assert.equal(view.pointed, true);

        view.rebuild(state);
        list.children[2].box = box();
        list.children[2].fire('click', { clientX: 5, clientY: 5 });
        assert.deepEqual(seen, [2], 'the rows the pointer was listening on had gone, and it was handed the new ones');

        const quiet = drawn();
        quiet.view.rebuild(quiet.state);
        assert.equal(quiet.view.pointed, false);
        assert.equal(quiet.list.children[0].listening('click'), 0, 'a keyboard-only list listens for nothing');
        forgetPointer();
    });
});

test('a list that lost its last row draws the rows it has now, with nothing left over', () => {
    withPage(() => {
        const { state, list, view } = drawn();
        setListEntries(state, []);
        view.rebuild(state);
        assert.deepEqual(list.children, []);
        assert.doesNotThrow(() => view.render(state), 'and a list of nothing is drawn rather than thrown at');
    });
});

test('a row says what kind it is and what its note says, and a refusal is marked', () => {
    withPage(() => {
        const { state, list, view } = drawn([
            { id: 'height', label: 'HEIGHT', kind: 'range', note: 'held off the strip' }
        ]);
        assert.equal(list.children[0].dataset.kind, 'range');
        assert.equal(list.children[0].dataset.note, 'held off the strip');

        state.entries[0].note = 'could not save: the browser refused the file';
        state.entries[0].refused = true;
        view.render(state);
        assert.equal(list.children[0].dataset.note, 'could not save: the browser refused the file');
        assert.equal(list.children[0].classes.has('refused'), true);

        delete state.entries[0].note;
        state.entries[0].refused = false;
        view.render(state);
        assert.equal('note' in list.children[0].dataset, false, 'a note taken off is a note gone');
        assert.equal(list.children[0].classes.has('refused'), false);
    });
});

test('a click reports which way it steps the row it landed on, and an unlaid row has no halves', () => {
    withPage(() => {
        const steps = [];
        const { list, view } = drawn();
        view.followPointer((index, choose, step) => steps.push(step));

        list.children[0].box = box({ left: 0, width: 100 });
        list.children[0].fire('click', { clientX: 10, clientY: 5 });
        assert.equal(steps.at(-1), -1, 'the left of a row steps it down');

        list.children[0].fire('click', { clientX: 90, clientY: 5 });
        assert.equal(steps.at(-1), 1, 'and the right steps it up');

        list.children[1].fire('click', { clientX: 10, clientY: 5 });
        assert.equal(steps.at(-1), 1, 'a row nothing has laid out has no halves to be pressed in');
        forgetPointer();
    });
});

test('a row slid under a resting pointer is not a row the pointer chose, and the hand moving hands it back', () => {
    withPage(() => {
        const seen = [];
        const { list, view } = drawn();
        view.followPointer((index, choose) => seen.push([index, choose]));

        // The hand moves onto a row: its own doing.
        list.children[0].fire('mouseenter', { clientX: 20, clientY: 10 });
        assert.deepEqual(seen, [[0, false]]);

        // A keyboard walk scrolls the card and slides another row under the
        // hand, which has not moved: the browser raises the boundary event
        // anyway, and reading it as a choice would pull the cursor back.
        list.children[2].fire('mouseenter', { clientX: 20, clientY: 10 });
        assert.deepEqual(seen, [[0, false]], 'the pointer did not move, so it chose nothing');

        // And the hand moving again over the row it is already inside is the
        // hand's own doing, which is the other half of it: without this the one
        // row a scroll parked under the pointer could never be chosen at all.
        list.children[2].fire('mousemove', { clientX: 24, clientY: 10 });
        assert.deepEqual(seen, [[0, false], [2, false]]);
        forgetPointer();
    });
});

test('a press is the hand\'s own doing wherever it lands', () => {
    withPage(() => {
        const seen = [];
        const { list, view } = drawn();
        view.followPointer((index, choose) => seen.push([index, choose]));

        list.children[1].fire('mouseenter', { clientX: 5, clientY: 5 });
        list.children[1].fire('mouseenter', { clientX: 5, clientY: 5 });
        assert.deepEqual(seen, [[1, false]], 'the second crossing was a scroll');

        list.children[1].fire('click', { clientX: 5, clientY: 5 });
        assert.deepEqual(seen, [[1, false], [1, true]], 'but a press is always a choice');
        forgetPointer();
    });
});

test('a point is read off an event, and an event that says nothing has none', () => {
    assert.deepEqual(listPointerPoint({ clientX: 4, clientY: 9 }), { x: 4, y: 9 });
    assert.equal(listPointerPoint({}), null);
    assert.equal(listPointerPoint(undefined), null);
    assert.equal(listPointerPoint({ clientX: Number.NaN, clientY: 0 }), null);
});

test('the several lists one cursor walks are handed to the pointer together', () => {
    withPage(() => {
        const seen = [];
        const state = createListState(ROWS);
        const cards = new ListView(element('ul'), state, (entry) => entry.id !== 'third');
        const actions = new ListView(element('ul'), state, (entry) => entry.id === 'third');

        const given = followPointers([cards, actions, null], (index) => seen.push(index));
        assert.equal(given.length, 3, 'the lists come back, so the wiring reads as one statement');
        assert.equal(cards.pointed, true);
        assert.equal(actions.pointed, true);

        actions.list.children[0].box = box();
        actions.list.children[0].fire('click', { clientX: 5, clientY: 5 });
        assert.deepEqual(seen, [2], 'and the second list points at the row the cursor walks to');
        forgetPointer();
    });
});

test('the cursor asks to be seen only when it has moved', () => {
    withPage(() => {
        const { state, list, view } = drawn();
        view.render(state);
        assert.equal(list.children[0].seen, true, 'the first draw puts the cursor in view');

        for (const item of list.children) item.seen = false;
        view.render(state);
        assert.ok(list.children.every((item) => !item.seen),
            'a redraw of a list nothing moved in leaves the panel where it was left');

        state.index = 2;
        view.render(state);
        assert.equal(list.children[2].seen, true);
    });
});

test('the one listener the lists put on the document is taken off again', () => {
    withPage((shim) => {
        assert.equal(shim.document.listening('mousemove'), 0);
        const { view } = drawn();
        view.followPointer(() => {});
        assert.equal(shim.document.listening('mousemove'), 1,
            'the pointer goes on moving over the parts of the screen no list is drawn in');

        const second = drawn();
        second.view.followPointer(() => {});
        assert.equal(shim.document.listening('mousemove'), 1, 'one listener for every list, because there is one pointer');

        forgetPointer();
        assert.equal(shim.document.listening('mousemove'), 0,
            'so a page the builder was taken off is the page it was found on');

        const third = drawn();
        third.view.followPointer(() => {});
        assert.equal(shim.document.listening('mousemove'), 1, 'and a second mount works the pointer as the first did');
        forgetPointer();
    });
});
