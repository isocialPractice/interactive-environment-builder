/**
 * The list view - the one renderer every list of rows the builder draws is
 * drawn with: the element editor's elements and their ranges, the picker's
 * cards and the two answers under them, the builder's own settings in their
 * five groups, and the three buttons a confirm is answered by.
 *
 * `js/build-list.js` holds the cursor over those rows - what a press does to
 * it, which keys move it, which way a click steps a value - and says nothing
 * about a document. This is the half that draws them and reports what was done
 * to one.
 *
 * A row can mark itself as the one currently in force, which is drawn apart
 * from the cursor, because what is chosen and what is under the cursor are two
 * different things. A row carrying a `text` is drawn as that rather than as
 * its label, which is how a row holding a value shows the value.
 *
 * A list can be given a filter, and then draws only the rows it keeps while
 * still answering to the cursor of the whole list. That is what lets one set of
 * rows be split across the headings of a panel without splitting the cursor
 * that walks them.
 *
 * A list can also be handed to the mouse, and then reports the row the pointer
 * crosses onto and the row it is clicked on. A list that is not handed to it is
 * worked with the keys alone.
 */

import { listPointerStep, listPointerMoved } from '../build-list.js';

/**
 * Hands the several lists one cursor walks to the mouse together, which is
 * what a list split across the headings of a panel needs: the row a click
 * reports is its place in the whole list whichever part it was drawn into, so
 * two lists under two headings are worked as the one list the cursor already
 * treats them as.
 *
 * Returns the lists, so the wiring reads as one statement.
 */
export function followPointers(lists = [], handler) {
    for (const list of lists) list?.followPointer(handler);
    return lists;
}

/**
 * Which way a click on a drawn row steps it. The row is measured rather than
 * asked for an offset, because a click reports where it landed in the box it
 * was caught on and a row can carry marks of its own.
 */
function clickStep(event, item) {
    const box = item.getBoundingClientRect?.();
    if (!box) return 1;
    return listPointerStep(event.clientX - box.left, box.width);
}

/**
 * Where an event says the pointer is, or null for an event that says nothing -
 * which is a test raising one by hand, and would be a browser that reports no
 * coordinates on a boundary event.
 */
export function listPointerPoint(event) {
    const x = event?.clientX;
    const y = event?.clientY;
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

/**
 * Where the pointer is, and whether a row slid under it while it rested there.
 *
 * One record for every list on screen rather than one per list, because there
 * is one pointer: a card that scrolls moves rows in all five of the lists it
 * is drawn from, and all five are answering the same hand.
 */
const pointer = { at: null, resting: false, watched: false, off: null };

/**
 * A row crossed onto: true when the pointer moving is what put it under the
 * pointer, and false when a scroll slid it there while the pointer rested.
 *
 * `mouseenter` is raised by both, and that is the fault this answers. A
 * keyboard walk down a card taller than the window asks each row it reaches to
 * be seen (`ListView.render`), the card scrolls, a different row slides under
 * the resting mouse, and the browser raises the boundary events for it with no
 * mouse movement behind them. Read as a choice, they pull the cursor back to
 * the pointer every few presses, and the walk never reaches the foot of the
 * card.
 *
 * What tells the two apart is the only thing that differs: for one the pointer
 * has moved and for the other it has not. A row refused here leaves the
 * pointer resting, so the next thing the hand really does is read as its own -
 * see `pointerWoke`.
 */
function pointerCrossed(event) {
    const at = listPointerPoint(event);
    if (!listPointerMoved(at, pointer.at)) {
        pointer.resting = true;
        return false;
    }
    pointer.at = at ?? pointer.at;
    pointer.resting = false;
    return true;
}

/**
 * The pointer moving again over a row it is already inside, after a scroll
 * slid that row under it and `pointerCrossed` refused it. The hand is what
 * moved this time, so the row is the pointer's choice.
 *
 * It is the other half of the fix rather than a nicety. Without it the one row
 * a keyboard scroll parked under the pointer could never be chosen with the
 * pointer at all: it is already inside that row, so it crosses onto nothing,
 * and the mouse would have to leave the card and come back.
 */
function pointerWoke(event) {
    const at = listPointerPoint(event);
    const woke = pointer.resting && at != null && listPointerMoved(at, pointer.at);
    pointer.at = at ?? pointer.at;
    if (woke) pointer.resting = false;
    return woke;
}

/** The pointer read where a press landed: a press is always the hand's own doing. */
function pointerPressed(event) {
    pointer.at = listPointerPoint(event) ?? pointer.at;
    pointer.resting = false;
}

/**
 * The pointer's own movement, read once for every list.
 *
 * The position the two readings above measure against is kept here rather than
 * taken from the last row that happened to see an event, because the pointer
 * goes on moving over the parts of the screen no list is drawn in - and a
 * panel opened under a hand that has not moved since must know the hand has
 * not moved, or its first scroll is read as a choice.
 *
 * Installed by the first list handed to the mouse, so a list worked with the
 * keys alone listens for nothing, and nothing at all where there is no
 * document to listen on - which is how the lists are tested in Node.
 */
function watchPointer() {
    if (pointer.watched || typeof globalThis.document?.addEventListener !== 'function') return;
    pointer.watched = true;
    const moved = (event) => { pointer.at = listPointerPoint(event) ?? pointer.at; };
    document.addEventListener('mousemove', moved, { passive: true });
    // Taken off again by `forgetPointer`, which is what a mount's `dispose`
    // calls: the one listener outside any container the builder was given, so
    // it is the one a mount could otherwise leave behind on the document.
    pointer.off = () => document.removeEventListener('mousemove', moved, { passive: true });
}

/**
 * Lets go of the one listener the lists put on the document, and forgets where
 * the pointer was. Called by a mount's `dispose`, so a page the builder was
 * taken off is the page it was found on.
 *
 * The next list handed to the mouse puts it back, so a second mount after a
 * dispose works the pointer exactly as the first did.
 */
export function forgetPointer() {
    pointer.off?.();
    pointer.off = null;
    pointer.watched = false;
    pointer.at = null;
    pointer.resting = false;
}

export class ListView {
    constructor(listElement, state, include = () => true) {
        this.list    = listElement;
        this.include = include;
        this.items   = [];
        // Where the cursor was when the list was last drawn, so a redraw can
        // tell a cursor that moved from a list that was simply redrawn.
        this.cursor = null;
        // Who is told about the pointer, and null for a list nobody has handed
        // to it, which is a list worked with the keys alone.
        this.handler = null;

        this.build(state);
    }

    /** Draws a row for every entry this list keeps, in the order they come. */
    build(state) {
        state.entries.forEach((entry, index) => {
            if (!this.include(entry, index)) return;

            const item = document.createElement('li');
            item.textContent = entry.text ?? entry.label;
            item.dataset.entry = entry.id;
            // What kind of row this is, for a panel that draws one kind
            // differently from another. Written as data rather than as a class
            // so it cannot collide with the three the cursor already uses.
            if (entry.kind) item.dataset.kind = entry.kind;
            if (entry.note) item.dataset.note = entry.note;

            this.list.appendChild(item);
            this.items.push({ index, item });
        });
        return this.items.length;
    }

    /**
     * Draws the list again, from a cursor whose rows are no longer the ones it
     * was built with.
     *
     * A list built once is enough for a fixed set of rows. A list that grows
     * and shrinks - the element editor, whose rows come and go as an element is
     * opened - has to have its rows built again to be walked at all: the rows
     * carry their place in the list, and a place that has moved is a row
     * pointing at somebody else's entry.
     *
     * The list goes back to the mouse afterwards where it was ever handed to
     * it, because the rows the pointer was listening on have gone.
     */
    rebuild(state) {
        for (const { item } of this.items) item.remove();
        this.items.length = 0;
        this.cursor = null;

        this.build(state);
        if (this.handler) this.followPointer(this.handler);

        return this;
    }

    /**
     * Hands the drawn list to the mouse: the handler is called as the pointer
     * crosses onto a row, and again when one is clicked. A list nobody hands
     * to the mouse listens for nothing, which is how a list stays keyboard-only.
     *
     * The handler is given a row's place in the whole list rather than its
     * place in this one, so a filtered list points at the same row the cursor
     * walks to rather than at whatever sits that far down the panel.
     *
     * A click also reports which way it steps a value, read off which half of
     * the row it landed in. The cursor does not care, and a row holding a value
     * does: the marks either side of the reading say the row is stepped, so
     * which side was pressed is half of what the press meant.
     *
     * Only the pointer's own doing is reported, and `pointerCrossed` is where
     * that is decided: a row that slid under a resting mouse while the keys
     * walked the list is not a row the mouse chose. `mousemove` is listened for
     * beside `mouseenter` for the same reason, and is what hands such a row
     * back to the pointer the moment the hand moves again.
     */
    followPointer(handler) {
        this.handler = handler;
        watchPointer();

        for (const { index, item } of this.items) {
            item.addEventListener('mouseenter', (event) => {
                if (pointerCrossed(event)) handler(index, false);
            });
            item.addEventListener('mousemove', (event) => {
                if (pointerWoke(event)) handler(index, false);
            });
            item.addEventListener('click', (event) => {
                pointerPressed(event);
                handler(index, true, clickStep(event, item));
            });
        }
        return this;
    }

    /**
     * True once the list has been handed to the mouse, so a caller can tell a
     * list that is worked with the pointer from one worked with the keys alone.
     */
    get pointed() {
        return this.handler != null;
    }

    render(state) {
        for (const { index, item } of this.items) {
            const entry = state.entries[index];
            item.textContent = entry?.text ?? entry?.label ?? '';
            item.classList.toggle('selected', index === state.index);
            item.classList.toggle('current', entry?.current === true);
            // A row something other than the person is holding, which is
            // drawn as set rather than as changeable.
            item.classList.toggle('locked', entry?.locked === true);
            // A note can change under a row that stays - a file row says what
            // it came to in place of what it does - so it is written again, and
            // a refusal is marked to be drawn as one.
            if (entry?.note) {
                if (item.dataset.note !== entry.note) item.dataset.note = entry.note;
            } else if ('note' in item.dataset) {
                delete item.dataset.note;
            }
            item.classList.toggle('refused', entry?.refused === true);
        }

        // A panel with more rows than a short window can hold scrolls, and a
        // cursor that had walked off the top of it would be a cursor nobody
        // could follow. Only a cursor that has just moved asks to be seen, so a
        // redraw of a list nothing moved in leaves the panel where it was left.
        //
        // The scroll this asks for is what slides a row under a resting mouse,
        // and the browser raises that row's boundary events with no movement
        // behind them. `pointerCrossed` is what keeps the cursor the keys are
        // walking from being pulled back by them.
        if (state.index !== this.cursor) {
            this.cursor = state.index;
            this.items.find(({ index }) => index === state.index)
                ?.item.scrollIntoView?.({ block: 'nearest' });
        }
    }
}
