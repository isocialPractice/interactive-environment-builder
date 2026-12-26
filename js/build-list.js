/**
 * The list - the cursor over a set of rows, and the keys and the pointer that
 * move it and choose one.
 *
 * Four of the builder's surfaces are lists: the picker's cards, the element
 * editor's rows, the builder's own settings, and the confirms a canvas asks.
 * One cursor rule for the four of them, so a row chosen reads the same
 * wherever it is drawn, and so the layer a host mounts has one thing to draw.
 *
 * This is the pure half of the host's own menu. The class that puts a list on
 * the screen, and the pointer record that tells a hand's movement from a
 * scroll sliding a row under a resting mouse, are the view layer's and arrive
 * with it; `menuPointerMoved` is the one reading that record asks of this
 * module, and is here because it is arithmetic rather than a document.
 *
 * What stayed with the game is its own menus: the rows of a start screen and a
 * pause screen are a game's, and nothing here knows what one says.
 *
 * Pure module with no DOM or Three.js dependency, so the whole of the walk can
 * be unit tested in Node.
 */

/**
 * The keys the cursor moves on, and the keys a row is chosen with.
 *
 * Both the arrows and `W/A/S/D`, because a canvas moves its view on exactly
 * those eight - see `BUILD_MOVE_KEYS` in `js/build-camera.js` - so a hand that
 * has just been building does not move to walk the list that opened over it.
 * It is the one place the package assumes anything about where a hand rests,
 * and it assumes it from the builder's own keys rather than from a game's.
 */
export const LIST_UP_KEYS     = Object.freeze(['ArrowUp', 'KeyW']);
export const LIST_DOWN_KEYS   = Object.freeze(['ArrowDown', 'KeyS']);
export const LIST_SELECT_KEYS = Object.freeze(['Enter', 'NumpadEnter', 'Space']);

/** A row that holds a value rather than an action is stepped left and right. */
export const LIST_LEFT_KEYS  = Object.freeze(['ArrowLeft', 'KeyA']);
export const LIST_RIGHT_KEYS = Object.freeze(['ArrowRight', 'KeyD']);

export function createListState(entries = []) {
    return { entries, index: 0 };
}

export function selectedEntry(state) {
    return state.entries[state.index] ?? null;
}

export function selectedId(state) {
    return selectedEntry(state)?.id ?? null;
}

/**
 * Moves the cursor by a number of rows, wrapping round both ends so the list
 * has no dead stop at the top or the bottom.
 */
export function moveSelection(state, step) {
    const count = state.entries.length;
    if (count === 0) return null;
    state.index = (((state.index + step) % count) + count) % count;
    return selectedEntry(state);
}

/** Puts the cursor back on the first row, the way the list opens. */
export function resetSelection(state) {
    state.index = 0;
    return selectedEntry(state);
}

/**
 * Puts a list on a different set of rows, keeping the cursor on the list
 * rather than off the end of it.
 *
 * A list whose rows open and shut is shorter one moment than the next, and a
 * cursor left where it was would be pointing past the last row - which walks
 * as though the list were still the length it used to be.
 */
export function setListEntries(state, entries = []) {
    state.entries = entries;
    state.index = Math.min(Math.max(state.index, 0), Math.max(0, entries.length - 1));
    return state;
}

/** True for any key the list acts on, so the caller knows to keep it. */
export function isListKey(code) {
    return LIST_UP_KEYS.includes(code)
        || LIST_DOWN_KEYS.includes(code)
        || LIST_SELECT_KEYS.includes(code);
}

/**
 * True for a key that steps the row under the cursor rather than moving the
 * cursor itself. Kept apart from `isListKey` because only a list carrying
 * values has anything to step: a list of actions leaves these keys alone.
 */
export function isListAdjustKey(code) {
    return LIST_LEFT_KEYS.includes(code) || LIST_RIGHT_KEYS.includes(code);
}

/**
 * True for any key a list works with at all, whether it moves the cursor,
 * chooses a row, or steps the value under it.
 *
 * This is the reading the layer that mounts the builder asks: a list on the
 * screen has to be able to take its keys before anything behind it reads
 * them, or walking a list would move the view under it.
 */
export function isListControlKey(code) {
    return isListKey(code) || isListAdjustKey(code);
}

/**
 * Which way an adjust key steps a value, as a number of places along the
 * settings it can take. A key that steps nothing is zero.
 */
export function listAdjustStep(code) {
    if (LIST_LEFT_KEYS.includes(code))  return -1;
    if (LIST_RIGHT_KEYS.includes(code)) return 1;
    return 0;
}

/**
 * Which way a click on a row steps the value on it, from where along the row
 * it landed: the left half steps down and the right half steps up.
 *
 * A row holding a value is drawn `LABEL  <left mark> VALUE <right mark>`, so
 * it reads as a control with a down at one end and an up at the other - and
 * every control of that shape reads left as down. A click that stepped the
 * value up wherever it landed did the opposite of what the row looked like, on
 * half of every press.
 *
 * A row of no width - one nothing has laid out yet - has no halves to be
 * clicked in, so it steps up, which is what choosing a row has always done.
 */
export function listPointerStep(offsetX, width) {
    return width > 0 && offsetX < width / 2 ? -1 : 1;
}

/**
 * Applies a key event to the list. Key releases and auto-repeat are ignored,
 * so a held key neither runs the cursor down the list nor chooses a row over
 * and over.
 *
 * Returns the id of the row chosen, or null when the key only moved the cursor
 * or meant nothing to the list.
 */
export function applyListKey(state, code, down, repeat = false) {
    if (!down || repeat) return null;
    if (LIST_UP_KEYS.includes(code))     { moveSelection(state, -1); return null; }
    if (LIST_DOWN_KEYS.includes(code))   { moveSelection(state,  1); return null; }
    if (LIST_SELECT_KEYS.includes(code)) return selectedId(state);
    return null;
}

/**
 * Applies the pointer to the list, as the row it is over and whether it was
 * clicked there. The cursor follows the pointer, so the mouse and the keys
 * move one cursor rather than two, and a click chooses the row under the
 * pointer rather than the one the keys were last left on.
 *
 * An index naming no row - the gap between two of them, or a row drawn from a
 * list that has changed under it - moves nothing and chooses nothing.
 *
 * Returns the id of the row chosen, or null when the pointer only moved the
 * cursor or was over nothing.
 */
export function applyListPointer(state, index, choose = false) {
    if (!state.entries[index]) return null;
    state.index = index;
    return choose ? selectedId(state) : null;
}

/**
 * Whether the pointer moved to get to `at` from `from`, where it last was.
 *
 * A point that cannot be read is taken as movement, and a pointer nothing has
 * been read from yet is taken to have moved. Both lean the same way on
 * purpose: the fault this answers costs a few presses of a keyboard walk,
 * while a list that stopped answering the mouse would cost the mouse.
 *
 * What it answers: a keyboard walk down a card taller than the window asks
 * each row it reaches to be seen, the card scrolls, a different row slides
 * under the resting mouse, and the browser raises its boundary events for that
 * row with no hand behind them. Read as a choice, they pull the cursor back to
 * the pointer every few presses and the walk never reaches the foot of the
 * card. What tells the two apart is the only thing that differs: for one the
 * pointer has moved and for the other it has not.
 */
export function listPointerMoved(at, from) {
    return at == null || from == null || at.x !== from.x || at.y !== from.y;
}
