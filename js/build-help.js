/**
 * The builder's control reference - what a canvas answers to, written out as
 * lines, and the key that collapses the list down to a single hint for a
 * clearer view of what is being built.
 *
 * Each row carries **what its handler reads** rather than a spelling of it -
 * the key lists for a key, the gesture table's entries for a press, and the
 * wheel for the wheel - so the list cannot name an input the canvas does not
 * answer to, and an input moved in the module that reads it is a row that
 * moves with it. A binding the builder gains adds its row here in the same
 * commit, the way a tool adds its tile to the palette.
 *
 * This is the builder's half of the host's own control list. What stayed with
 * the game is its own rows: a list of flight or driving controls is a game's,
 * and nothing here knows what one says. A game that shows one help list for
 * everything asks for these lines and places them in that list - see
 * `docs/host.md`.
 *
 * Pure module with no DOM or Three.js dependency, so every line can be unit
 * tested in Node.
 */

import { keyLabel } from './support/keys.js';
import {
    CANVAS_LEAVE_KEYS, PICKER_CLOSE_KEYS, BUILDER_OPEN_KEYS, DEFAULT_SELECT_HOLD, selectHoldModifier
} from './build-mode.js';
import {
    CAMERA_GESTURES, CAMERA_ORBIT, CAMERA_PAN, BUILD_MOVE_KEYS, REFRAME_KEYS, FRAME_KEYS
} from './build-camera.js';
import { UNDO_COMBOS, REDO_COMBOS } from './build-history.js';
import { COPY_COMBOS, PASTE_COMBOS, ERASE_SELECTION_KEYS } from './build-select.js';
import { LIST_SELECT_KEYS } from './build-list.js';
import { BUILDER_SETTINGS_OPEN_KEYS } from './builder-settings.js';
import { SELECT_TOOL, SCULPT_TOOL, BUILD_TOOLS, isBuiltTool, isCoverTool, toolName, toolKeys } from './build-tools.js';
import { BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER, BRUSH_STRENGTH_COMBOS } from './sculpt-tools.js';

/** The key that collapses the list, and opens it again. */
export const HELP_KEY = 'KeyH';

/**
 * What is left on the screen once the list is collapsed: the name the expanded
 * list carries, behind the key that brings it back. One name for one list, so
 * collapsing it does not look like swapping it for something else, and the key
 * stays at the front because saying which key brings the list back is the whole
 * reason the line is left behind.
 */
export const HELP_HINT = 'H - CONTROL REFERENCE';

/** The cover tool's ground covers that are built, in the palette's order. */
const COVER_TOOLS = Object.freeze(BUILD_TOOLS.filter(tool => isCoverTool(tool.id) && isBuiltTool(tool.id)).map(tool => tool.id));

/**
 * Every row of the list, in the order it is read.
 *
 * A key row's `keys` is a list of controls, each a list of the codes that work
 * it, read down the alternatives rather than across the controls: the move row
 * is four controls of two keys each, and reads `W/A/S/D or` the four arrows.
 * A row's `combos` is for a key read with modifiers - the history's two - where
 * each alternative carries its own, so `Ctrl+Shift+Z or Ctrl+Y` can be said.
 *
 * A row's `click` is the tool whose own click on the ground the row is, listed
 * while that tool is built, and its `drag` the tool's own drag on the ground -
 * with a key `held` at the press, or pressed `then`, once the drag is under
 * way, which is how the one key gets its two meanings said. A `drag` may name
 * several tools, which is the cover tool's one stroke for each ground cover it
 * lays. A row with `handle` is a drag of the gumball on the edit in hand, which
 * every tool answers to, and one with `rightClick` a right click, which every
 * tool answers to as well. An input one tool answers to and the rest do not is
 * named with that tool, so a drag that orbits in Select and does nothing with
 * Mountain live says so on the line rather than leaving it to be found.
 *
 * The rows hold codes and are turned into text by `buildHelpLines`, not here:
 * a label worked out at load would be read before the keys somebody moved are.
 */
export const BUILD_HELP_ROWS = Object.freeze([
    { id: 'orbit',   label: 'Orbit',   presses: CAMERA_GESTURES.filter(entry => entry.gesture === CAMERA_ORBIT) },
    { id: 'pan',     label: 'Pan',     presses: CAMERA_GESTURES.filter(entry => entry.gesture === CAMERA_PAN) },
    { id: 'zoom',    label: 'Zoom',    wheel: true },
    {
        id: 'move', label: 'Move',
        keys: [BUILD_MOVE_KEYS.forward, BUILD_MOVE_KEYS.left, BUILD_MOVE_KEYS.back, BUILD_MOVE_KEYS.right]
    },
    { id: 'reframe', label: 'Reframe',           keys: [REFRAME_KEYS] },
    { id: 'frame',   label: 'Frame the Selection', keys: [FRAME_KEYS] },
    // Both steps name the one thing that silences them, because a step is
    // refused while an edit is in hand and the key says nothing when it is
    // refused - the dock's dimmed `UNDO` carries `BAR_EDIT_TITLE` and is the
    // only other place it is written. Sculpt leaves a stroke in hand at every
    // press by design, so for that tool the caveat is the ordinary case rather
    // than an edge of one.
    { id: 'undo',    label: 'Undo, With No Edit in Hand', combos: UNDO_COMBOS },
    { id: 'redo',    label: 'Redo, With No Edit in Hand', combos: REDO_COMBOS },
    { id: 'pick',    label: 'Pick a Built Element', click: SELECT_TOOL },
    { id: 'select-add',     label: 'Add to the Selection, or Take It Out', click: SELECT_TOOL, held: 'Shift' },
    { id: 'select-marquee', label: 'Select Within a Marquee', drag: SELECT_TOOL, held: 'Shift' },
    { id: 'erase-selection', label: 'Erase the Selection', keys: [ERASE_SELECTION_KEYS] },
    { id: 'duplicate',      label: 'Leave a Copy Behind', handle: true, held: 'Alt' },
    { id: 'copy',           label: 'Copy the Selection', combos: COPY_COMBOS },
    { id: 'paste',          label: 'Paste Under the Pointer', combos: PASTE_COMBOS },
    ...(isBuiltTool('lasso') ? [
        { id: 'lasso-draw',   label: 'Draw a Selection, or Within One', drag: 'lasso' },
        { id: 'lasso-add',    label: 'Add to the Selection', drag: 'lasso', held: 'Shift' },
        { id: 'lasso-cut',    label: 'Cut From the Selection', drag: 'lasso', held: 'Alt' },
        { id: 'lasso-square', label: 'Keep It Square or Round', drag: 'lasso', then: 'Shift' },
        { id: 'lasso-point',  label: 'Place a Point, Double Click to Close', click: 'lasso' }
    ] : []),
    ...(isBuiltTool('mountain') ? [{ id: 'drop', label: 'Drop a Mountain', click: 'mountain' }] : []),
    // The cover tool, named for each ground cover it is built for.
    ...(COVER_TOOLS.length ? [{ id: 'cover', label: 'Lay a Stroke', drag: COVER_TOOLS }] : []),
    ...(isBuiltTool('runway') ? [{ id: 'insert', label: 'Place the Chosen Template', click: 'runway' }] : []),
    ...(isBuiltTool('city') ? [
        { id: 'city', label: 'Place the Chosen Building, Road or Park', click: 'city' },
        { id: 'city-free', label: 'Place a Road Without Snapping', click: 'city', held: 'Shift' }
    ] : []),
    ...(isBuiltTool('plane') ? [
        { id: 'start-point', label: 'Put the Start Point There', click: 'plane' },
        { id: 'start-turn',  label: 'Turn the Start Point by Its Knob', drag: 'plane' }
    ] : []),
    ...(isBuiltTool('paint') ? [
        { id: 'paint',   label: 'Paint a Stroke', drag: 'paint' },
        { id: 'dropper', label: 'Take a Colour With the Eye Dropper', click: 'paint' }
    ] : []),
    ...(isBuiltTool('erase') ? [
        { id: 'erase',   label: 'Erase Through a Stroke', drag: 'erase' },
        { id: 'restore', label: 'Put Back What Was Erased', drag: 'erase', held: 'Alt' }
    ] : []),
    ...(isBuiltTool('extrude') ? [
        { id: 'extrude-draw', label: 'Draw a Shape to Lift, or Within the Selection', drag: 'extrude' },
        { id: 'extrude-add',  label: 'Add a Shape to the Region', drag: 'extrude', held: 'Shift' },
        { id: 'extrude-cut',  label: 'Cut a Shape From the Region', drag: 'extrude', held: 'Alt' },
        { id: 'extrude-surface', label: 'Choose the Top or the Wall to Colour', click: 'extrude' }
    ] : []),
    ...(isBuiltTool(SCULPT_TOOL) ? [
        { id: 'sculpt',          label: 'Sculpt the Ground',        drag: SCULPT_TOOL },
        { id: 'sculpt-invert',   label: 'Sculpt the Other Way',     drag: SCULPT_TOOL, held: 'Ctrl' },
        { id: 'sculpt-smooth',   label: 'Smooth the Ground',        drag: SCULPT_TOOL, held: 'Shift' },
        // The square is `then` rather than `held`, as the lasso's is: a `shift`
        // held from the press is latched there and keeps nothing square, so
        // only a press once the drag is under way squares a region's box.
        { id: 'sculpt-square',   label: 'Keep a Region Square',     drag: SCULPT_TOOL, then: 'Shift' },
        { id: 'sculpt-radius',   label: 'Resize the Brush, or a Region\'s Edge', keys: [[BRUSH_KEY_SMALLER], [BRUSH_KEY_LARGER]] },
        { id: 'sculpt-strength', label: 'Step the Strength',        combos: BRUSH_STRENGTH_COMBOS },
        { id: 'sculpt-group',    label: 'Show the Sculpt Tools', tileHold: SCULPT_TOOL }
    ] : []),
    // Reaching a tool without pointing at its tile: the hold that borrows
    // Select, and each tool's own key. A row for each tool rather than one row
    // naming fifteen keys, because the list is read a line at a time and
    // somebody looking for one tool's key should find a line about that tool.
    { id: 'select-hold', label: 'Reach Select, and Go Back on the Release', hold: true },
    ...toolKeys().map(entry => ({ id: `tool-${entry.id}`, label: `Choose ${toolName(entry.id)}`, tool: entry.id })),
    { id: 'deselect', label: 'Offer Deselect, on the Selection', rightClick: true },
    { id: 'handle',  label: 'Move or Shape What Is in Hand', handle: true },
    { id: 'leave',   label: 'Accept Edits or Save and Exit', keys: [CANVAS_LEAVE_KEYS] },
    { id: 'answer',  label: 'Answer a Question',             keys: [LIST_SELECT_KEYS.slice(0, 1)] },
    { id: 'builder-settings', label: 'Builder Settings',     keys: [BUILDER_SETTINGS_OPEN_KEYS] },
    { id: 'help',    label: 'Collapse List',                 keys: [[HELP_KEY]] }
].map(row => Object.freeze(row)));

/** What a press is called on the list, by the button it is made with. */
const PRESS_LABELS = ['Drag', 'Middle Drag', 'Right Drag'];

/** The keys of a row, read down the alternatives rather than across the controls. */
function keysText(controls) {
    const depth = Math.max(0, ...controls.map(codes => codes.length));
    const alternatives = [];

    for (let at = 0; at < depth; at++) {
        const keys = controls.map(codes => codes[at]).filter(Boolean).map(keyLabel);
        if (keys.length) alternatives.push(keys.join('/'));
    }

    return alternatives.join(' or ');
}

/**
 * A row's key combinations, each spelt with the modifiers it is read with.
 * `ctrl` is the platform's own modifier and is named for the one the list is
 * most likely to be read on.
 */
function combosText(combos) {
    return combos
        .map(combo => `${combo.ctrl ? 'Ctrl+' : ''}${combo.shift ? 'Shift+' : ''}${keyLabel(combo.code)}`)
        .join(' or ');
}

/** A row's presses, each named for its button, whether `shift` is held with it, and the tool it is for. */
function pressText(presses) {
    return presses
        .map(press => `${press.shift ? 'Shift+' : ''}${PRESS_LABELS[press.button]}${forTools(press.tools)}`)
        .join(' or ');
}

/** The tools an input is answered by, as the line names them, or nothing for every tool. */
function forTools(tools) {
    if (!tools?.length) return '';
    return ` (${tools.map(toolName).join('/')})`;
}

/**
 * The keys a canvas reaches a tool on as the palette shipped them, with both
 * switches on: what the list is written from until one is moved on the
 * builder's settings, and what the documentation carries.
 *
 * The keys themselves are read off the tools rather than written out, so a tool
 * added to the palette is a row here with its own key in it.
 */
export const DEFAULT_BUILD_KEYS = Object.freeze({
    hold:  Object.freeze({ on: true, key: DEFAULT_SELECT_HOLD }),
    tools: Object.freeze({
        on: true,
        keys: Object.freeze(Object.fromEntries(toolKeys().map(entry => [entry.id, entry.key])))
    })
});

/**
 * The builder's list, as the lines it is written on screen, in its order: each
 * line's `input` and `action`, and the two as the `text` the list reads -
 * which is what the documentation carries, cell by cell, and is held to.
 *
 * `keys` is where the tool keys stand now - `{ hold, tools }`, as
 * `builderSelectHold` and `builderToolKeys` answer - so a key moved is a line
 * that moves with it and a switch turned off is a line that goes. A row whose
 * key is switched off is left out rather than drawn unbound: a key that chooses
 * a tool is an extra way to reach a tile that is still there to be pressed, so
 * there is nothing to say about it once the key is gone.
 */
export function buildHelpLines(keys = DEFAULT_BUILD_KEYS) {
    const hold = keys?.hold ?? DEFAULT_BUILD_KEYS.hold;
    const tools = keys?.tools ?? DEFAULT_BUILD_KEYS.tools;

    return BUILD_HELP_ROWS.filter(row => {
        if (row.hold === true) return hold.on !== false;
        if (row.tool != null) return tools.on !== false && tools.keys?.[row.tool] != null;
        return true;
    }).map(row => {
        const input = row.keys ? keysText(row.keys)
            : row.combos ? combosText(row.combos)
            : row.presses ? pressText(row.presses)
            : row.hold ? `Hold ${selectHoldModifier(hold.key)?.label ?? ''}`
            : row.tool != null ? keyLabel(tools.keys[row.tool])
            : row.click ? `${row.held ? `${row.held}+` : ''}Click${forTools([row.click])}`
            : row.drag ? `${row.held ? `${row.held}+` : ''}Drag${forTools([row.drag].flat())}${row.then ? `, then ${row.then}` : ''}`
            : row.handle ? `${row.held ? `${row.held}+` : ''}Drag a Handle`
            : row.tileHold ? `Press and Hold${forTools([row.tileHold])}`
            : row.rightClick ? 'Right Click'
            : 'Wheel';
        return { id: row.id, input, action: row.label, text: `${input} - ${row.label}` };
    });
}

export function createHelpState(expanded = true) {
    return { expanded };
}

export function isHelpKey(code) {
    return code === HELP_KEY;
}

export function toggleHelp(state) {
    state.expanded = !state.expanded;
    return state.expanded;
}

/**
 * Opens the list back up, whatever it was doing. A game's own menu row for the
 * controls uses this, so somebody who has collapsed the list and forgotten the
 * key still has a way back to it.
 *
 * Returns true when the list was collapsed and is now open.
 */
export function expandHelp(state) {
    const changed = !state.expanded;
    state.expanded = true;
    return changed;
}

/**
 * Applies a key event to the help state. Key releases are ignored so the list
 * is a latch rather than a hold, and auto-repeat is ignored so holding the key
 * does not flicker the list.
 *
 * Returns true when the state changed.
 */
export function applyHelpKey(state, code, down, repeat = false) {
    if (!down || repeat || !isHelpKey(code)) return false;
    toggleHelp(state);
    return true;
}

/**
 * Every key the builder answers to while a canvas is open, so a game can keep
 * out of their way: the whole reference list `docs/host.md` promises.
 *
 * It is read off the modules that answer the keys rather than written out, so
 * it cannot drift from them - the same rule the rows above are under. A code
 * appears once however many things read it.
 *
 * `keys` is where the tool keys stand now, as `builderToolKeys` answers; with
 * none it is the pool, which is every key a tool may ever be moved onto, since
 * a game keeping clear has to keep clear of where a key could go and not only
 * of where it is.
 */
export function reservedBuildKeys({ keys = null, pool = [] } = {}) {
    const codes = new Set();
    const add = (code) => { if (typeof code === 'string' && code !== '') codes.add(code); };

    for (const row of BUILD_HELP_ROWS) {
        for (const control of row.keys ?? []) for (const code of control) add(code);
        for (const combo of row.combos ?? []) add(combo.code);
    }
    // The three the rows above cannot carry, because the builder answers them
    // where there is no canvas to list controls over: the key it opens on, and
    // the two that leave the picker - one of which a canvas does not answer at
    // all, which is why no row of the list may name it.
    for (const code of BUILDER_OPEN_KEYS) add(code);
    for (const code of PICKER_CLOSE_KEYS) add(code);

    for (const code of pool) add(code);
    for (const code of Object.values(keys?.keys ?? {})) add(code);
    if (keys == null && pool.length === 0) for (const entry of toolKeys()) add(entry.key);

    return Object.freeze([...codes].sort());
}
