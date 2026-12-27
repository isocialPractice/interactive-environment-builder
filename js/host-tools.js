/**
 * What a tool a game wrote itself is handed, and what it may do with it.
 *
 * `js/custom-tools.js` is how a tool joins a palette; this is what happens when
 * somebody presses it. A tool written by hand carries `handlers`, and each one
 * is called with the one object below - the tool's context, which is how a
 * game's code reaches the builder:
 *
 * | In the context | What it gives |
 * | --- | --- |
 * | `pointer` | The point of ground under it, as it is and snapped, the placement under it, and the modifiers held |
 * | `world` | The environment and the placements, to read |
 * | `step(name, work)` | One undo step. Inside it, and only inside it: add, change and remove placements, and set a config value |
 * | `selection` | What is selected, a way to set it, the lasso's region, and a test for a point inside it |
 * | `overlay` | Shapes to draw while a gesture is live |
 * | `panel` | The values this tool's own panel holds now, and a way to set one |
 * | `status(text)` | One line of words under the view, for what the tool is waiting for |
 * | `data` | The part of the file kept under this game's name, by D10 |
 * | `camera` | A call to frame a placement, and how many units one pixel covers |
 * | `answered` | Which of the tool's own answers was pressed on its panel, where a press on one is what called it |
 *
 * **The three rules a context enforces**, each a case in
 * `test/host-tools.test.js`:
 *
 * 1. **A change outside a step is refused.** `add`, `change`, `remove` and
 *    `set` all throw a `ToolRefused` when no step is open, because a change
 *    nobody can undo is a change the history and the draft both lie about.
 * 2. **A handler that throws is caught.** The step it was in is undone, Select
 *    is chosen, the status line says the tool stopped, and the game is told
 *    through an event. A tool with a mistake in it costs its own gesture, and
 *    not the world somebody has been building for an hour.
 * 3. **A step is one step.** Whatever a handler does inside one, `Ctrl+Z` puts
 *    all of it back at once, because it was one press.
 *
 * The pure half is here, in the build layer: the step, the reads, the writes
 * and the catch, all of which work on the session alone. The half that reaches
 * the pointer, the overlay's canvas and the camera is `js/view/host-tools.js`,
 * which fills those three in and calls `runHostHandler`.
 *
 * Pure module with no DOM or Three.js dependency.
 */

import {
    buildModeDrawing, confirmOpen, liveTool, sessionTools, committedPlacements, buildModeEnvironment,
    markBuildEdit, undoBuild, chooseBuildTool, setFileStatus, selectedPlacements, selectPlacements,
    buildSelection, setSelection, deselect, toolStartValues, worldPlacements, draftPending, startDraft
} from './build-mode.js';
import { SELECT_TOOL } from './build-tools.js';
import { OBJECT_TYPE, placeObject, keepObjectOnCanvas } from './objects.js';
import { ToolRefused } from './custom-tools.js';
import { hostNameOf, hostDataOf, withHostData, isHostValue } from './host-data.js';
import { footprintWeight } from './environment/footprints.js';

/** What the status line says when a tool's own code threw. */
export const TOOL_STOPPED = 'That tool stopped. Select is live again.';

/** The event a game is told through when one does - see `BUILDER_EVENTS`. */
export const TOOL_STOPPED_EVENT = 'toolStopped';

/**
 * One undo step, with a tool's changes inside it.
 *
 * `markBuildEdit` puts the world as it stands onto the back stack before
 * anything moves, which is what makes the whole of `work` one step: a handler
 * that adds three placements and sets a value has `Ctrl+Z` put all four back,
 * because it was one press.
 *
 * A `work` that throws is undone here rather than left half done, and the error
 * goes up to `runHostHandler`, which is what tells the game.
 *
 * @returns {*} whatever `work` returned.
 */
export function hostStep(state, name, work) {
    if (!buildModeDrawing(state) || confirmOpen(state)) {
        throw new ToolRefused('step', 'there is no canvas to change, or a question is open over it');
    }
    if (state.hostStep != null) throw new ToolRefused('step', `a step is already open: ${state.hostStep.name}`);
    if (typeof work !== 'function') throw new ToolRefused('step', 'not a function');

    markBuildEdit(state);
    state.hostStep = { name: String(name ?? 'edit'), changed: false };
    try {
        return work();
    } catch (error) {
        // Back to where the step began. The snapshot `markBuildEdit` pushed is
        // the top of the back stack, so one step back is exactly it.
        if (state.hostStep?.changed) undoBuild(state);
        throw error;
    } finally {
        state.hostStep = null;
    }
}

/** True while one is open, which is the one moment a change is allowed. */
export function hostStepOpen(state) {
    return state?.hostStep != null;
}

/** What every change checks first, and what rule 1 is. */
function inStep(state, what) {
    if (!hostStepOpen(state)) {
        throw new ToolRefused('step', `${what} outside a step: wrap it in step(name, work) so it can be undone`);
    }
    state.hostStep.changed = true;
}

/**
 * The context one handler is called with.
 *
 * Everything on it that reads is read when it is read, not when the context was
 * made, so a handler that adds a placement and then asks for the placements
 * sees the one it added. Everything on it that writes goes through `inStep`.
 *
 * `view` is what the view layer fills in: the pointer, the overlay, the camera
 * and the status line - see `js/view/host-tools.js`. Nothing here reaches any
 * of them, so the whole context can be built and driven in a plain runtime,
 * which is what `test/host-tools.test.js` does.
 */
export function toolContext(state, id, {
    pointer = null, overlay = null, camera = null, status = null, emit = () => {}, size = 0, answered = null
} = {}) {
    // The status line's own default is the session's: `setFileStatus` is what
    // the dock already reads, so a context built with nothing filled in still
    // has a working line under the view. The view layer passes its own only
    // where it wants the line marked as a refusal.
    const say = status ?? ((text) => setFileStatus(state, text == null ? '' : String(text)));
    const name = hostNameOf(id);
    const tools = sessionTools(state);

    return Object.freeze({
        /** The tool this is: its id, and its definition. */
        id,
        tool: tools.row(id),
        /** The name this game's data is filed under - the half of the id before the colon. */
        host: name,

        /** Where the pointer is, what is under it, and what is held with it. */
        pointer: pointer ?? Object.freeze({ at: null, snapped: null, over: null, modifiers: Object.freeze({}) }),

        /**
         * Which of the tool's own answers was pressed - `{ section, action }` -
         * and null for every call that is not a press on one. The `action`
         * handler is the one that reads it, and it is how a `data` section's
         * work is started: a file is nothing on the canvas, so there is no
         * press on the ground to start one with.
         */
        answered,

        /** The world, to read. */
        world: Object.freeze({
            get environment() { return buildModeEnvironment(state); },
            get placements() { return committedPlacements(state); },
            get elements() { return worldPlacements(state); },
            get size() { return size; }
        }),

        /** One undo step, and the four changes that are only allowed inside one. */
        step: (stepName, work) => hostStep(state, stepName, work),
        add: (placement) => addHostPlacement(state, placement),
        change: (at, changes) => changeHostPlacement(state, at, changes),
        remove: (at) => removeHostPlacement(state, at),
        set: (value) => setHostData(state, name, value),

        /** What is selected, the region the lasso drew, and a test for a point inside it. */
        selection: Object.freeze({
            get placements() { return selectedPlacements(state); },
            get region() { return buildSelection(state); },
            select: (indices) => selectPlacements(state, indices),
            setRegion: (footprint) => setSelection(state, footprint, { tool: id }),
            clear: () => deselect(state),
            // A point inside the region, which is a weight over nothing: the
            // same reading every tool that minds the lasso is clipped by, so a
            // host's tool agrees with the builder's own about where the
            // selection's edge is.
            holds: (x, z) => {
                const region = buildSelection(state);
                return region == null ? true : footprintWeight(region, x, z, size) > 0;
            }
        }),

        /** What this tool's panel holds now, and a way to write one of its rows. */
        panel: Object.freeze({
            get values() { return toolStartValues(state, id); },
            set: (values) => setHostPanel(state, id, values)
        }),

        /** Shapes drawn over the canvas while a gesture is live, and nothing after it. */
        overlay: overlay ?? NO_OVERLAY,

        /** One line of words under the view, for what the tool is waiting for. */
        status: say,

        /** This game's own part of the file: the world's entry, and a placement's. */
        data: Object.freeze({
            get world() { return hostDataOf({ host: state?.host }, name); },
            of: (placement) => hostDataOf(placement, name),
            /** The placements carrying this game's data, with it beside each. */
            get placements() {
                return committedPlacements(state)
                    .map((placement, at) => ({ placement, at, data: hostDataOf(placement, name) }))
                    .filter(found => found.data != null);
            }
        }),

        /** Where the view stands, as far as a tool needs it. */
        camera: camera ?? Object.freeze({ frame: () => false, unitsPerPixel: 1 })
    });
}

/** An overlay for a context built with none: every call does nothing. */
const NO_OVERLAY = Object.freeze({
    outline: () => {}, footprint: () => {}, line: () => {}, label: () => {}, ghost: () => {}, clear: () => {}
});

/** One placement added, at the end, where every committed placement goes. */
export function addHostPlacement(state, placement) {
    inStep(state, 'a placement was added');
    if (placement == null || typeof placement !== 'object' || typeof placement.type !== 'string') {
        throw new ToolRefused('add', 'not a placement: a placement is an object with a type the builder places');
    }
    state.placements = [...state.placements, structuredClone(placement)];
    state.kept = null;
    return state.placements.length - 1;
}

/** One placement changed, by its index, the changes merged over what it holds. */
export function changeHostPlacement(state, at, changes) {
    inStep(state, 'a placement was changed');
    const placement = state.placements?.[at];
    if (placement == null) throw new ToolRefused('change', `there is no placement at ${at}`);
    if (changes == null || typeof changes !== 'object') throw new ToolRefused('change', 'not a set of changes');
    state.placements = state.placements.map((each, index) => index === Number(at)
        ? { ...each, ...structuredClone(changes), config: { ...each.config, ...structuredClone(changes.config ?? {}) } }
        : each);
    state.kept = null;
    return true;
}

/**
 * One placement taken away, by its index.
 *
 * The selection is let go of rather than moved on to what is left, for the
 * reason `eraseSelected` gives: every index after the one that went has
 * shifted, and a selection that quietly came to hold its neighbours would be
 * the worst kind of wrong.
 */
export function removeHostPlacement(state, at) {
    inStep(state, 'a placement was removed');
    if (state.placements?.[at] == null) throw new ToolRefused('remove', `there is no placement at ${at}`);
    state.placements = state.placements.filter((each, index) => index !== Number(at));
    state.selected = [];
    state.draft = null;
    state.kept = null;
    return true;
}

/**
 * This game's own entry in the world's `host`, written or taken away - D10's
 * `config` value, for a tool whose one job is a value the world holds.
 *
 * Every other game's entry is untouched: a world made in one game and edited in
 * another keeps the first game's data, which is rule 2 of `js/host-data.js`.
 */
export function setHostData(state, name, value) {
    inStep(state, 'the world\'s data was set');
    if (name == null) throw new ToolRefused('set', 'this tool has no name to file its data under: give it an id of the form <host>:<name>');
    if (value != null && !isHostValue(value)) throw new ToolRefused('set', 'not plain data a file may carry');
    const written = withHostData({ host: state.host }, name, value);
    state.host = written.host ?? null;
    return true;
}

/** Where this tool's panel is left, as every other tool's rows are kept. */
export function setHostPanel(state, id, values) {
    if (values == null || typeof values !== 'object') throw new ToolRefused('panel.set', 'not a set of values');
    state.toolValues = { ...state.toolValues, [id]: { ...(state.toolValues?.[id] ?? {}), ...values } };
    return true;
}

// --- A tool made of data ----------------------------------------------------------

/**
 * A tool whose work the package does: the sections it declared, and nothing of
 * its own written at all.
 *
 * `js/custom-tools.js` says what a section may be; these are what the builder
 * does with each kind. The point of them is that the commonest tool a game
 * wants - a few cards, a click that puts one down - is a list of cards and no
 * code, running on the same machinery as Insert Runway, Insert City and the
 * vehicle tile, so what it places is a placement like any other from then on:
 * picked up and changed with Select and the gumball, listed in the outliner,
 * taken by Erase, copied and pasted, undone and redone, kept in the draft, and
 * saved.
 */

/** The section of a tool a card belongs to, or null for a card it has not got. */
export function hostCardSection(state, id, card) {
    return sessionTools(state).sections(id)
        .find(section => section.cards.some(each => each.id === card)) ?? null;
}

/** The card a section is armed with, or null until one is chosen. */
export function hostCardChosen(state, id, section) {
    const values = toolStartValues(state, id);
    const chosen = values?.[section];
    return hostCardSection(state, id, chosen)?.id === section ? chosen : null;
}

/**
 * Arms a section with one of its cards, as Insert City's panel arms a prefab.
 *
 * With the thing it placed still in hand, that thing becomes the new card where
 * it stood and facing the way it faced - the same answer `chooseCityPrefab`
 * gives, and for the same reason: somebody trying cards is comparing them in
 * place, not placing one of each.
 */
export function chooseHostCard(state, card) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;
    const id = liveTool(state);
    const section = hostCardSection(state, id, card);
    if (section == null) return false;

    setHostPanel(state, id, { [section.id]: card });
    const draft = state.draft;
    if (draftPending(state) && draft.tool === id && draft.replaces == null) {
        const at = draft.placement?.config?.at;
        const placed = hostCardPlacement(state, section, card, { x: at?.[0] ?? 0, z: at?.[1] ?? 0 }, {
            heading: draft.placement?.config?.heading ?? 0,
            scale: draft.placement?.config?.scale ?? 1
        });
        if (placed != null) state.draft = { ...draft, placement: placed };
    }
    return true;
}

/**
 * What one of a section's cards puts down at a point: a recipe of parts, a
 * model the person loaded, a prefab of the catalogue's, or a group - each of
 * them a placement the file already knows, with the card's own data filed under
 * the game's name where it has any.
 *
 * The file's list of placement types stays closed, which is the whole reason a
 * card places one of these rather than something of its own: a tool's extra
 * data rides in `host` on the placement, by D10, and the thing it is on is an
 * object or a group like every other. See `js/host-data.js`.
 */
export function hostCardPlacement(state, section, card, point, { heading = 0, scale = 1 } = {}) {
    const found = section.cards.find(each => each.id === card);
    if (found == null || !Number.isFinite(point?.x) || !Number.isFinite(point?.z)) return null;

    const at = [Math.round(point.x * 10) / 10 || 0, Math.round(point.z * 10) / 10 || 0];
    const placement = typeof section.places === 'function'
        ? section.places({ card: found, at, heading, scale, section })
        : placedCard(found, at, { heading, scale });
    if (placement == null || typeof placement !== 'object') return null;

    const name = hostNameOf(liveTool(state));
    const data = found.host ?? null;
    return name != null && data != null ? withHostData(placement, name, data) : placement;
}

/** A card with no `places` of its own: its recipe, its prefab or its group, placed. */
function placedCard(card, at, options) {
    if (card.recipe != null && typeof card.recipe === 'object' && !Array.isArray(card.recipe)) {
        return {
            type: OBJECT_TYPE,
            prefab: card.prefab ?? card.id,
            recipe: structuredClone(card.recipe),
            config: { at: [...at], heading: options.heading, scale: options.scale }
        };
    }
    if (typeof card.prefab === 'string') return placeObject(card.prefab, at, options);
    return null;
}

/**
 * A click on the ground with a data tool's `Insert asset` section armed: the
 * card placed there as the edit in hand, or the one already in hand put down
 * there instead.
 *
 * It is `insertObject` for a host's cards, and it is deliberately the same
 * shape: with nothing in hand a click begins an edit, and with this tool's own
 * edit in hand a click moves it, so a card is placed once and positioned, never
 * placed twice by two clicks.
 */
export function insertHostCard(state, point, heading = 0, { size = 0 } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;
    const id = liveTool(state);
    const section = sessionTools(state).sections(id).find(each => each.mode.kind === 'asset'
        && hostCardChosen(state, id, each.id) != null);
    if (section == null) return false;

    const card = hostCardChosen(state, id, section.id);
    const held = draftPending(state) ? state.draft : null;
    if (held != null && (held.tool !== id || held.replaces != null)) return false;

    const on = keepObjectOnCanvas([point.x, point.z], size);
    const placed = hostCardPlacement(state, section, card, { x: on[0], z: on[1] }, held == null
        ? { heading }
        : { heading: held.placement?.config?.heading ?? heading, scale: held.placement?.config?.scale ?? 1 });
    if (placed == null) return false;

    if (held != null) {
        held.placement = placed;
        return true;
    }
    return startDraft(state, placed, id);
}

/**
 * A click with a data tool's `Insert config` section live: the one value the
 * world holds written at the point clicked, under the game's own name.
 *
 * At most one of it, so a second click moves it rather than adding another -
 * which is what `config` means in `js/mode-types.js`, and is how the start
 * point behaves. One undo step, because it was one click.
 */
export function setHostConfig(state, section, value) {
    const id = liveTool(state);
    const name = hostNameOf(id);
    if (name == null) return false;

    return hostStep(state, `set ${section}`, () => {
        const held = { ...(hostDataOf({ host: state.host }, name) ?? {}) };
        if (value == null) delete held[section];
        else held[section] = value;
        setHostData(state, name, Object.keys(held).length > 0 ? held : null);
        return true;
    });
}

/**
 * Calls one of a tool's handlers, and catches it when it throws - rule 2.
 *
 * Returns true when the handler ran and asked for the press, false when the
 * tool has no handler of that name, and false when it threw: a press a tool
 * dropped on the floor is a press nothing else should pick up either, and
 * saying it was taken would hide the fault.
 *
 * Nothing about the catch is quiet. The status line says the tool stopped, the
 * game is told through `BUILDER_EVENTS`, and the error itself goes to the
 * game's listener, which is where a game's own logging reads it.
 */
export function runHostHandler(state, name, context, options = {}) {
    return askHostHandler(state, name, context, options).took;
}

/**
 * The same call, with what the handler returned as well: `{ took, answer }`.
 *
 * The `panel` handler is the one whose answer matters - it returns the rows it
 * wants drawn - and it is read through this. Every other handler is read
 * through `runHostHandler`, which is this with the answer dropped: what a press
 * handler returns says only whether it took the press.
 */
export function askHostHandler(state, name, context, { emit = () => {}, status = null } = {}) {
    const id = liveTool(state);
    const handler = sessionTools(state).handlers(id)?.[name];
    if (typeof handler !== 'function') return { took: false, answer: null };

    try {
        const answer = handler(context);
        return { took: answer !== false, answer: answer === true || answer === false ? null : answer ?? null };
    } catch (error) {
        stopHostTool(state, id, name, error, { emit, status });
        return { took: false, answer: null };
    }
}

/**
 * The tool put away after its own code threw: the step undone by `hostStep`
 * before this is reached, Select chosen, the line said, the game told.
 *
 * Choosing Select is what makes the canvas usable again: the tool that threw is
 * still on the palette, so somebody can press it and try once more, and until
 * they do every press is Select's, which cannot throw.
 */
export function stopHostTool(state, id, handler, error, { emit = () => {}, status = null } = {}) {
    state.draft = null;
    state.dropper = false;
    state.selectHold = null;
    chooseBuildTool(state, SELECT_TOOL);
    if (typeof status === 'function') status(TOOL_STOPPED);
    else setFileStatus(state, TOOL_STOPPED, { refused: true });
    emit(TOOL_STOPPED_EVENT, { tool: id, handler, error });
    return true;
}
