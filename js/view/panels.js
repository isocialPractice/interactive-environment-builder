/**
 * The four panels of rows - the picker, the builder's own settings, the element
 * editor and the confirms - and the control reference under the palette.
 *
 * Each is a list `js/view/list-view.js` draws and a cursor `js/build-list.js`
 * walks; what is here is what a chosen row *does*, and the keys and the pointer
 * each panel reads. They are together in one module because they are the same
 * shape four times over: rebuild the rows, walk the cursor, choose a row.
 */

import {
    buildModeShowing, buildModeDrawing, buildModePicking, openBuildMode, closeBuildMode,
    requestLeave, editPending, draftPending, confirmEntries, buildConfirm, answerConfirm,
    CONFIRM_STAY, BUILD_FROM_TITLE, suspendForSettings, resumeFromSettings, releaseSelect,
    isCanvasLeaveKey
} from '../build-mode.js';
import {
    setListEntries, selectedId, resetSelection, moveSelection,
    isListKey, isListAdjustKey, isListControlKey, listAdjustStep, applyListKey, applyListPointer
} from '../build-list.js';
import {
    pickerEntries, choosePickerEntry, cardThumbnail, PICKER_STARTED, PICKER_LEFT
} from '../build-picker.js';
import {
    builderSettingsShowing, openBuilderSettings, closeBuilderSettings, chooseBuilderSetting,
    adjustBuilderSetting, isBuilderSettingsCloseKey, isBuilderSettingsOpenKey,
    builderAutoAccept, builderCameraSpeed, builderNavigation, builderSelectHold, builderToolKeys,
    builderExploreKey, BUILDER_SETTINGS_FROM_BUILDER, BUILDER_SETTINGS_BACK_ID
} from '../builder-settings.js';
import { setAutoAccept } from '../build-mode.js';
import {
    openEditor, closeEditor, setEditorWorld, typedEditorRow, applyTypedEditorKey,
    beginTypedEditorValue, cancelTypedEditorValue, adjustEditorRange, chooseEditorEntry,
    isEditorCloseKey, builtWorld, keepBuiltWorld, playedEnvironment, playedConditions,
    editorPlacements, setEditorClearance, EDITOR_BACK_ID
} from '../element-editor.js';
import { withSeaLevel } from '../world-conditions.js';
import { buildHelpLines, reservedCommandKeys, toggleHelp } from '../build-help.js';
import { startCanvas, showCanvas, canvasCursor, redrawCanvas, releaseCanvasView } from './canvas.js';
import { endCanvasDrag } from './pointer.js';
import { endGumballDrag, cancelLasso, cancelStroke } from './drags.js';
import { LASSO_DRAG } from '../lasso.js';
import { heldEnvironment } from './session.js';

// --- The picker ---------------------------------------------------------

/**
 * Draws the picker again from the rows it now has. Built rather than redrawn
 * because the card marked as chosen moves, and the mark is drawn into the row
 * rather than onto it.
 */
export function redrawPicker(view) {
    setListEntries(view.pickerState, pickerEntries(view.picker));
    view.lists.pickerCards.rebuild(view.pickerState);
    view.lists.pickerActions.rebuild(view.pickerState);
    drawCardPictures(view);
}

/**
 * The picture at the head of each card, written onto the row rather than named
 * in the stylesheet.
 *
 * `cardThumbnail` already answers where a canvas's picture is, from the same
 * folder the tiles' marks come out of, and both are resolved against the page.
 * A sheet resolves a `url()` against its own address instead, so naming the
 * folder there as well would have been two bases for one folder - and a game
 * pointing the art elsewhere, which `art` at the mount is, would have had to
 * move both. Where the picture is drawn and how big is still the sheet's: that
 * is layout.
 */
export function drawCardPictures(view) {
    for (const { item } of view.lists.pickerCards.items) {
        const picture = cardThumbnail(item.dataset.entry, view.art);
        item.style.backgroundImage = picture ? `url('${picture}')` : '';
    }
}

/**
 * The picker under the mouse. Every choice it offers goes through the same
 * place a chosen row does, so a click on a card chooses that canvas and a click
 * on `START` opens it - the same answers the keys get.
 */
export function onPickerPointer(view, index, choose) {
    const chosen = applyListPointer(view.pickerState, index, choose);
    if (chosen) choosePickerRow(view, chosen);
    view.syncOverlays();
}

/** A row of the picker chosen: a canvas opened, the builder left, or the choice moved. */
export function choosePickerRow(view, id) {
    const chosen = choosePickerEntry(view.picker, id);
    if (chosen == null) return;

    if (chosen.action === PICKER_LEFT) {
        view.requestLeaveBuilder();
        return;
    }

    if (chosen.action === PICKER_STARTED) {
        startCanvas(view, chosen.environment);
        return;
    }

    // A card moves the choice without leaving the picker, so the canvases can
    // be read over before one is settled on.
    redrawPicker(view);
}

// --- Opening and leaving ----------------------------------------------------

/**
 * Opens the builder, on its picker or on the world it last kept.
 *
 * A game says whether it may open at all - a game with a run under way says no,
 * because there is nothing there for the editor to be editing - and the one
 * answer is read here, so the entry on a game's menu and the key that opens the
 * builder cannot come to disagree about when it is reachable.
 */
export function openBuilder(view, from = BUILD_FROM_TITLE) {
    if (!view.mayOpen()) return false;

    closeEditor(view.editor);
    openBuildMode(view.builder, from, builtWorld(view.editor));
    redrawPicker(view);
    resetSelection(view.pickerState);
    if (buildModeDrawing(view.builder)) showCanvas(view, view.builder.environment);

    return true;
}

/**
 * Leaves the builder for whatever opened it.
 *
 * A drag, a held key or a hover does not outlive the canvas it was on, and the
 * camera the game had is put back. What the game does next - its own world laid
 * again, its own player put back over ground a build may have raised - is the
 * game's, and the `left` event is where it hears about it.
 */
export function leaveBuilder(view, kept = false) {
    const canvas = buildModeDrawing(view.builder);
    let rebuilt = false;

    endCanvasDrag(view);
    view.buildKeys.clear();
    view.buildCamera = null;
    view.canvasGround = null;
    view.canvasPointer = null;
    view.hovered = null;
    view.outlines.clear();
    endGumballDrag(view, false);
    view.gumball = null;
    view.gumballHover = null;
    cancelLasso(view);
    cancelStroke(view);

    closeBuildMode(view.builder);

    if (canvas) {
        view.world.setCanvas(false);
        releaseCanvasView(view);
        // The world the game was looking at is laid again as the endless grid
        // it is, from the elements the editor is holding - which a build kept
        // on the way out has just changed.
        rebuilt = drawHeldWorld(view);
    }

    view.emit('left', { canvas, kept, rebuilt });
}

/**
 * Asks to leave the builder, and leaves when the answer is to go.
 *
 * The accept tool, Escape and the picker's BACK all come here, so the three
 * ways out cannot come to ask different questions. Off the picker the answer is
 * to go. On a canvas it is a question - `ACCEPT EDITS` with an edit in hand,
 * `SAVE AND EXIT MODE` with none - and the confirm that asks it opens.
 */
export function requestLeaveBuilder(view) {
    const pending = editPending(view.builder);
    const asked = requestLeave(view.builder);
    if (pending && !draftPending(view.builder)) view.draftKept();
    if (asked?.leave) leaveBuilder(view);
    else if (asked?.confirm) view.confirmOpened();
}

// --- The confirms ------------------------------------------------------------

/**
 * A confirm has just opened: it opens on `YES`, takes the focus so `Enter`
 * answers it rather than pressing whatever tile was last clicked, and stops a
 * drag or a held key from moving the view behind it.
 */
export function confirmOpened(view) {
    // Each question has its own buttons - replacing the built world has no NO -
    // so the cursor is put on the ones this one is answered by.
    setListEntries(view.confirmState, confirmEntries(buildConfirm(view.builder)));
    view.lists.confirm.rebuild(view.confirmState);
    resetSelection(view.confirmState);
    endCanvasDrag(view);
    endGumballDrag(view);
    cancelLasso(view);
    cancelStroke(view);
    view.buildKeys.clear();
    // A question is about the tool that was being worked, so a hold that had
    // Select live over it goes with the rest: the confirm takes every key, so
    // the release that would have ended it never arrives here.
    releaseSelect(view.builder);
    view.syncOverlays();
    view.elements.confirmPanel.focus({ preventScroll: true });
}

/**
 * A key while a confirm is open. The arrows and their letters move between the
 * three buttons whichever way they point, since the buttons stand side by side;
 * `Enter` answers the one under the cursor; `Escape` calls the question off.
 * Each is kept from the page, so `Enter` never also presses a tile that had the
 * focus.
 */
export function onConfirmKey(view, e) {
    if (isCanvasLeaveKey(e.code)) {
        e.preventDefault();
        answerBuildConfirm(view, CONFIRM_STAY);
        return;
    }

    if (isListAdjustKey(e.code)) {
        e.preventDefault();
        if (!e.repeat) moveSelection(view.confirmState, listAdjustStep(e.code));
        view.syncOverlays();
        return;
    }

    if (!isListKey(e.code)) return;
    e.preventDefault();

    const chosen = applyListKey(view.confirmState, e.code, true, e.repeat);
    if (chosen) answerBuildConfirm(view, chosen);
    else view.syncOverlays();
}

/** The confirm under the mouse: the cursor follows the pointer, and a click answers. */
export function onConfirmPointer(view, index, choose) {
    const chosen = applyListPointer(view.confirmState, index, choose);
    if (chosen) answerBuildConfirm(view, chosen);
    else view.syncOverlays();
}

/**
 * Answers the confirm that is open, and does what the answer says: leaves,
 * keeping what was built or not, or settles the edit in hand and draws the
 * ground again from what is kept - or, called off, does nothing at all.
 */
export function answerBuildConfirm(view, answer) {
    const answered = answerConfirm(view.builder, answer);
    if (!answered) return;

    view.elements.confirmPanel.blur();

    if (answered.leave) {
        if (answered.keep) {
            saveBuiltWorld(view, answered.environment, answered.placements, answered.world, answered);
        }
        leaveBuilder(view, answered.keep === true);
    } else if (answered.load) {
        // `YES` on REPLACE THE BUILT WORLD is the press the file dialogue opens
        // from - or, for a shipped world, the press it is fetched from, the
        // question having carried which one all along.
        view.loadIntoCanvas(answered.starter);
    } else if (answered.remove) {
        // `YES` on REMOVE THE ASSET: it goes, and what used it with it.
        view.removeAsset(answered.remove);
    } else if (answered.settled) {
        view.draftHolder = null;
        redrawCanvas(view);
    }

    view.syncOverlays();
}

/**
 * A world built on a canvas kept: on the editor as the build it is, and where a
 * reload can find it, with the models it uses - so the world opened after one
 * is still the world that was built.
 *
 * Whether the game is left playing over that world is `leaveBuilder`'s, which
 * lays the ground again from the editor and says whether it changed.
 *
 * **`saving` goes out first, and the keep reads the game afterwards.** The world
 * the build is kept *under* is `chosenEnvironment`'s answer - which world the
 * game is holding - and that answer decides whether the build is ever laid at all:
 * the editor compares it against what the game holds later, and a build kept
 * under one world while the game holds another is a build nothing puts on the
 * ground. A game whose own screen settles that question has to move the screen
 * onto the world being kept, and `saving` is the one moment it can: after it the
 * answer has been read and recorded, and `saved` is too late.
 */
export function saveBuiltWorld(view, environment, placements, world = null, play = null) {
    // Before the reading, not after it: every listener runs, and then the game
    // is asked which world it is holding.
    view.emit('saving', { environment, placements });
    keepBuiltWorld(view.editor, environment, view.wantsStrip(), placements,
        heldEnvironment(view, environment), world, play);
    redrawEditor(view);
    // Answered rather than waited for: a browser that refuses the write costs
    // the world its place across a reload and nothing about what is on screen.
    view.syncKeptWorld();
}

// --- The builder's own settings -----------------------------------------------

/**
 * Opens the builder's own settings, from the builder - the gear, or `O` - or
 * from a game's own settings screen. Over a canvas it is modal and suspends the
 * live tool the way a held pan does: whatever is being dragged ends, a held
 * move key is let go, and the draft is left exactly as it was, so opening it
 * never accepts a half-drawn stroke. A shape being drawn a click at a time is
 * kept, as a pan keeps it.
 */
export function openBuilderSettingsPanel(view, from = BUILDER_SETTINGS_FROM_BUILDER) {
    if (builderSettingsShowing(view.builderSettings)) return false;

    if (from === BUILDER_SETTINGS_FROM_BUILDER) {
        if (!buildModeShowing(view.builder)) return false;
        if (buildModeDrawing(view.builder)) {
            if (!suspendForSettings(view.builder)) return false;
            endCanvasDrag(view);
            endGumballDrag(view);
            cancelStroke(view);
            if (view.lassoDrawing?.gesture === LASSO_DRAG) cancelLasso(view);
            view.buildKeys.clear();
        }
    }

    openBuilderSettings(view.builderSettings, from);
    resetSelection(view.builderSettingsListState);
    return true;
}

/**
 * Closes the builder's settings, back to whichever screen opened them: the
 * canvas, with the tool they suspended live again as it was, or the game's own
 * settings, which hears about it through the `closed` event and puts its cursor
 * back on the row that opened them.
 */
export function closeBuilderSettingsPanel(view) {
    const from = closeBuilderSettings(view.builderSettings);
    if (from === BUILDER_SETTINGS_FROM_BUILDER) {
        resumeFromSettings(view.builder);
        view.renderer.domElement.style.cursor = canvasCursor(view);
    }
    if (from != null) view.emit('closed', { panel: 'settings', from });
    return from;
}

/**
 * Hands the builder's settings to what they drive: the moments auto accept
 * covers, to the session - from the next event on, never to what is already in
 * hand - and how fast the view over a canvas moves.
 */
export function applyBuilderSettings(view) {
    setAutoAccept(view.builder, builderAutoAccept(view.builderSettings));
    view.buildCameraSpeed = builderCameraSpeed(view.builderSettings);
    // The navigation is resolved here and nowhere else, because what it has to
    // be resolved against is where the tool keys stand now: a key moved on the
    // screen above is a key a scheme may no longer take, and this is the one
    // call made when one moves. The rows that may not be taken are read off the
    // command rows rather than written out, with the host's own list after them.
    view.buildNavigation = builderNavigation(view.builderSettings, {
        reserved: [
            ...reservedCommandKeys({
                keys: builderToolKeys(view.builderSettings, view.tools),
                tools: view.tools,
                explore: builderExploreKey(view.builderSettings)
            }),
            ...(view.navigation?.reserve ?? [])
        ]
    });
    // The tiles and the control list both carry the keys a tool is reached on,
    // so a key moved - or either switch turned over - is drawn again here
    // rather than on the next thing that happened to redraw them.
    view.drawPalette();
    view.drawBuildHelp();
}

/** A key on the builder's settings. */
export function onBuilderSettingsKey(view, e) {
    // The key that opens the screen closes it again, as it does a game's own.
    if (isBuilderSettingsCloseKey(e.code) || (isBuilderSettingsOpenKey(e.code) && !e.repeat)) {
        e.preventDefault();
        view.closeBuilderSettingsPanel();
        view.syncOverlays();
        return;
    }

    if (isListAdjustKey(e.code)) {
        e.preventDefault();
        const adjusted = adjustBuilderSetting(
            view.builderSettings, selectedId(view.builderSettingsListState), listAdjustStep(e.code)
        );
        if (adjusted) applyBuilderSettings(view);
        view.syncOverlays();
        return;
    }

    if (!isListKey(e.code)) return;
    e.preventDefault();

    const chosen = applyListKey(view.builderSettingsListState, e.code, true, e.repeat);
    if (chosen) chooseBuilderSettingsEntry(view, chosen);
    view.syncOverlays();
}

/** The builder's settings under the mouse: a click chooses, the left of a row steps it down and the right up. */
export function onBuilderSettingsPointer(view, index, choose, step = 1) {
    const chosen = applyListPointer(view.builderSettingsListState, index, choose);
    if (chosen) chooseBuilderSettingsEntry(view, chosen, step);
    view.syncOverlays();
}

/** A row of the builder's settings chosen. */
export function chooseBuilderSettingsEntry(view, id, step = 1) {
    // `BACK` closes through the one place `Escape` does, so it returns to
    // whichever screen opened the settings.
    if (id === BUILDER_SETTINGS_BACK_ID) {
        view.closeBuilderSettingsPanel();
        return;
    }
    if (chooseBuilderSetting(view.builderSettings, id, step)) applyBuilderSettings(view);
}

/**
 * The keys a canvas reaches a tool on, as the builder's settings have them:
 * `{ hold, tools }`, which is what `buildHelpLines` writes its two kinds of row
 * from.
 */
export function builderKeys(view) {
    return {
        hold: builderSelectHold(view.builderSettings),
        // The mount's own tools, so a tool a game added has its key here and
        // its line on the list - which is the whole of how a game's tile is
        // described to the person using it.
        tools: builderToolKeys(view.builderSettings, view.tools),
        // And the key the builder's second state is switched on, so the line
        // that says how to look round what has been built says the key it is on
        // now rather than the one it shipped on.
        explore: builderExploreKey(view.builderSettings)
    };
}

// --- The element editor ---------------------------------------------------------

/** Draws the editor's panel again from the rows it now has. */
export function redrawEditor(view) {
    setListEntries(view.editorState, view.editor.entries);
    view.lists.editor.rebuild(view.editorState);
}

/** Opens the element editor, which is the builder's panel a game opens from its own menu. */
export function openEditorPanel(view) {
    leaveBuilder(view);
    openEditor(view.editor);
    redrawEditor(view);
    resetSelection(view.editorState);
}

/**
 * Puts the editor on the world the game is now holding, and draws its rows
 * again where that changed them. Returns whether it did.
 */
export function syncEditor(view) {
    const rebuilt = setEditorWorld(view.editor, heldEnvironment(view, view.editor.environmentId), view.wantsStrip());
    if (rebuilt) redrawEditor(view);
    return rebuilt;
}

/** A key on the element editor's panel. */
export function onEditorKey(view, e) {
    // A row being typed into reads the press first: Enter, Escape and Backspace
    // all already mean something here, and a figure being written has first
    // claim on them.
    if (typedEditorRow(view.editor) != null) {
        const typed = applyTypedEditorKey(view.editor, e.code);
        if (typed) {
            e.preventDefault();
            redrawEditor(view);
            if (typed.element) view.applyEditor(false);
            view.syncOverlays();
            return;
        }
    }

    // Escape and Backspace are the way off the panel.
    if (isEditorCloseKey(e.code)) {
        closeEditor(view.editor);
        view.syncOverlays();
        return;
    }

    // A height or a density somebody already has in mind is typed rather than
    // stepped to, a fiftieth of the range at a time. Guarded on no figure being
    // in hand: a press the figure refused is not a press that starts a new one.
    if (!e.repeat && typedEditorRow(view.editor) == null
        && beginTypedEditorValue(view.editor, selectedId(view.editorState), e.code)) {
        e.preventDefault();
        redrawEditor(view);
        view.syncOverlays();
        return;
    }

    // Walking off a row gives up on a figure here too, and so does stepping the
    // range under it: either one moves the number the figure is being measured
    // against while the caret still reads the figure. Given up on for any key
    // the panel works with, above both of them.
    //
    // The rebuilt rows then go to the list the panel is drawn from, as
    // `onEditorPointer` hands them over. Without it the cursor leaves a caret
    // behind on the row it came from, and RESTORE THE PRESET is unreachable
    // from the keyboard: the Enter that would ask for it is taken by the figure
    // still in hand.
    if (isListControlKey(e.code) && cancelTypedEditorValue(view.editor)) {
        setListEntries(view.editorState, view.editor.entries);
    }

    // A range is stepped where an element is opened, so the roll keys move a
    // number along its own bounds rather than the cursor down the panel; with
    // `shift`, ten points or ten steps at a time, as the dock's rows.
    if (isListAdjustKey(e.code)) {
        e.preventDefault();
        const moved = adjustEditorRange(view.editor, selectedId(view.editorState), listAdjustStep(e.code), { coarse: e.shiftKey });
        if (moved) view.applyEditor();
        view.syncOverlays();
        return;
    }

    if (!isListKey(e.code)) return;
    e.preventDefault();

    const chosen = applyListKey(view.editorState, e.code, true, e.repeat);
    if (chosen) chooseEditorRow(view, chosen);
    view.syncOverlays();
}

/**
 * The editor under the mouse. Every choice the panel offers goes through the
 * same place a chosen row does, so a click on an element opens it and a click
 * on a range steps it on - the same answers the keys get.
 *
 * A range moves the way the click reads: the left of the row moves it down and
 * the right moves it up, which is what the marks either side of the reading say
 * the row does.
 */
export function onEditorPointer(view, index, choose, step = 1) {
    // Giving up on a figure builds this panel's rows again rather than writing
    // over the ones it had, and the list the panel is drawn from holds that
    // array rather than the panel - so the rebuilt rows have to be handed to it
    // here. A pointer that only crossed onto a row chooses nothing, so nothing
    // below redraws, and the row the figure was on would go on reading a caret
    // nothing is being typed into.
    if (cancelTypedEditorValue(view.editor)) {
        setListEntries(view.editorState, view.editor.entries);
    }

    const chosen = applyListPointer(view.editorState, index, choose);
    if (chosen) chooseEditorRow(view, chosen, step);
    view.syncOverlays();
}

/** A row of the editor chosen: an element opened, a range stepped, or the panel left. */
export function chooseEditorRow(view, id, step = 1) {
    const applied = chooseEditorEntry(view.editor, id, step);
    redrawEditor(view);

    if (applied && applied !== EDITOR_BACK_ID) view.applyEditor(false);
}

/**
 * Draws the ground again from the elements the panel is now describing, and
 * puts what the browser keeps in step with it.
 *
 * The world goes back through the same place every other world does, so an
 * edited environment is generated by the algorithm rather than patched into the
 * one already on screen. `redraw` is for the caller that has drawn the panel
 * already.
 */
export function applyEditor(view, redraw = true) {
    if (redraw) redrawEditor(view);
    drawHeldWorld(view);
    if (builtWorld(view.editor) != null) view.syncKeptWorld();
}

/**
 * The world the editor is holding, drawn as the endless grid a game plays over
 * rather than as the one tile a canvas is.
 *
 * The elements are the editor's rather than the preset's, because those
 * elements *are* the preset until a row of them is moved - with the world's own
 * sea at the level it names, which is the one condition that is ground rather
 * than a setting.
 *
 * And the editor is told which elements the strip was cut clear of, so a range
 * moved until it reached the strip reads as refused on its own row rather than
 * as a setting that did nothing.
 *
 * Returns true when the ground was actually laid again.
 */
export function drawHeldWorld(view) {
    const chosen = heldEnvironment(view, view.editor.environmentId);
    const named = playedConditions(view.editor, chosen);
    const rebuilt = view.world.setWorld(playedEnvironment(view.editor, chosen), {
        strip: view.wantsStrip(),
        elements: withSeaLevel(editorPlacements(view.editor), named)
    }, named);

    if (setEditorClearance(view.editor, view.world.terrain.openingStrip()?.cleared)) redrawEditor(view);
    view.emit('saved', { reason: 'editor', world: builtWorld(view.editor), rebuilt });
    return rebuilt;
}

// --- The control reference ---------------------------------------------------------

/**
 * Writes the canvas's control list from the bindings a canvas reads, the keys
 * that reach a tool included - as they stand on the builder's settings, not as
 * the palette shipped them - and the camera's rows from the navigation in
 * force, so the list says the presses this person's view actually answers to.
 */
export function drawBuildHelp(view) {
    const rows = view.elements.buildHelpRows;
    rows.replaceChildren();

    for (const line of buildHelpLines(builderKeys(view), view.buildNavigation ?? undefined, view.tools)) {
        const row = document.createElement('div');
        row.dataset.buildHelpRow = line.id;
        row.textContent = line.text;
        rows.append(row);
    }
}

/** A click on the canvas's control list collapses it, and a click on what is left opens it. */
export function onBuildHelpClick(view) {
    toggleHelp(view.buildHelpState);
    view.syncOverlays();
}

/** Whether the picker is the screen showing, which the key handler reads. */
export function pickerShowing(view) {
    return buildModePicking(view.builder);
}
