/**
 * The keyboard on a canvas: what a press means while the builder is open, and
 * nothing at all while it is not.
 *
 * The order the presses are read in is the whole of the design here, and it is
 * written out at each branch rather than summarised: the hold that reaches
 * Select first, so a second key ends it and `Ctrl+Z` is still an undo; a
 * question over the canvas next, which takes every key; then the screens, the
 * gestures being made, the view, the history, the clipboard, and the tool keys
 * last - so a key the canvas gains later wins rather than quietly losing to a
 * tool.
 *
 * **Every key list is read from the tables the handlers themselves read**, so
 * the control reference cannot describe a press the canvas does not answer to,
 * and a game asking which keys the builder reserves is answered off the same
 * rows.
 */

import {
    buildModeShowing, buildModeDrawing, buildModePicking, confirmOpen, closeDeselectPopup, closeSculptFlyout,
    dropEyeDropper, isCanvasLeaveKey, leavesBuilder, editPending, holdSelect, releaseSelect,
    isSelectHoldKey, strokeValues, setStrokeValues, buildSculptTool,
    sculptBrushLive, sculptGestureLive, copySelected, pasteClipboard, buildClipboard
} from '../build-mode.js';

import { isEraseSelectionKey, isCopyKey, isPasteKey } from '../build-select.js';
import { exploring, isExploreKey } from '../explore.js';
import { callHostTool } from './host-tools.js';
import { historyKey, HISTORY_UNDO } from '../build-history.js';
import {
    isBuildMoveKey, isFlyKey, isReframeKey, isFrameKey, isFrameAllKey,
    reframeBuildCamera, frameAllBuildCamera
} from '../build-camera.js';
import { brushKeyStep, stepSculptBrush } from '../sculpt-tools.js';
import { applyHelpKey } from '../build-help.js';
import {
    isBuilderSettingsOpenKey, builderSettingsShowing, builderSelectHold, builderToolKeys,
    builderExploreKey, BUILDER_SETTINGS_FROM_BUILDER
} from '../builder-settings.js';
import { editorShowing } from '../element-editor.js';
import { isListKey, applyListKey } from '../build-list.js';
import { selectionCentre, dragSelection } from '../gumball.js';
import { snapRoad } from '../roads.js';
import { canvasCursor, redrawCanvas, frameSelection, pickCanvasPoint } from './canvas.js';
import { flyoutMenuKey } from './palette.js';
import { endCanvasDrag, endMarquee } from './pointer.js';
import { endGumballDrag, cancelLasso, cancelStroke } from './drags.js';
import { stepHistory, eraseSelection, editingDockField } from './dock.js';
import { choosePickerRow, onBuilderSettingsKey, onEditorKey } from './panels.js';
import { CANVAS_SWALLOWED_KEYS, canvasSize } from './session.js';

/**
 * Whether the builder is reading the keyboard: any of its three screens is on
 * the screen, and so every press belongs to it.
 *
 * The listener below is driven from this and the handle's `keyboard` reads it,
 * so the one reading a game steps aside on cannot come to disagree with the
 * routing it is a reading of. A game that listens on the same window in the
 * capture phase is reached whatever this layer does with the press - a capture
 * listener stops the other objects in the path and never its own window's other
 * listeners - so such a game asks this and returns while the answer is yes.
 */
export function builderHasKeys(view) {
    return builderSettingsShowing(view.builderSettings)
        || editorShowing(view.editor)
        || buildModeShowing(view.builder);
}

/**
 * Listens for the keyboard, and hands back how to stop listening.
 *
 * A figure being typed into the dock is the field's: none of the builder's keys
 * reach anything while it has the focus, and the field's own keys go on doing
 * what a field does. Escape gives the focus back, which is the innermost thing
 * it can step out of. The keys that step a figure are the dock's own, handed to
 * it here, since the key is stopped on its way down before the dock could see it.
 *
 * A move key held on a canvas is let go of on its release, wherever the release
 * lands, and every one is let go of when the window loses the keys - a release
 * made behind another window never arrives, and the view would slide on after
 * it.
 */
export function listenForKeys(view) {
    const off = [];
    const on = (target, name, handler, options) => {
        target.addEventListener(name, handler, options);
        off.push(() => target.removeEventListener(name, handler, options));
    };

    on(view.win, 'keydown', (e) => {
        if (editingDockField(view, e)) {
            if (e.code === 'Escape') e.target.blur();
            else view.dockView.onKey(e);
            e.stopPropagation();
            return;
        }

        // The three screens the builder has, each modal over the one behind it:
        // its own settings over whichever opened them, the element editor on
        // its own, and a session over everything. Nothing else reads a key
        // while one of them is open, which is what stops a game's own key from
        // resuming out from under a question.
        //
        // Whether any of the three is up is `builderHasKeys`, which is the
        // reading the handle publishes as well - so a game stepping aside and
        // the routing it steps aside for are one answer and not two that can
        // drift. It is asked first, and the last branch is an `else`: an answer
        // of yes is a press one of the three reads.
        if (!builderHasKeys(view)) return;
        if (builderSettingsShowing(view.builderSettings)) onBuilderSettingsKey(view, e);
        else if (editorShowing(view.editor)) onEditorKey(view, e);
        else onBuilderKey(view, e);

        // The builder has the keyboard while it is on the screen, so a game's
        // own listeners do not read the press as well. Read in the capture
        // phase - which keeps the press from every other object in its path,
        // the window's own bubble listeners included, and from nothing else:
        // a game listening on this same window in the capture phase is reached
        // whatever is done here, because stopping propagation does not stop a
        // window's other capture listeners. Such a game asks `builder.keyboard`
        // and steps aside while the answer is yes; `docs/host.md` says so, and
        // says which keys the builder takes.
        e.stopPropagation();
    }, true);

    on(view.win, 'keyup', (e) => {
        // Explore holds its own keys, and the hold that reaches Select is not
        // one of them: no tool is live to go back to.
        if (buildModeDrawing(view.builder) && exploring(view.explore)) {
            view.onExploreKeyUp(e);
            return;
        }
        view.buildKeys.delete(e.code);
        // The hold that reaches Select is let go of on the release of the key
        // it is on, which is the half of it a release has to carry: nothing
        // else puts the interrupted tool back.
        if (isSelectHoldKey(e.code, builderSelectHold(view.builderSettings).key)) letSelectGo(view);
        if (buildModeDrawing(view.builder) && CANVAS_SWALLOWED_KEYS.includes(e.code)) e.preventDefault();
    });

    // A release made behind another window never arrives, so the keys the
    // window loses are let go of with it - the held moves, and the hold.
    on(view.win, 'blur', () => {
        view.buildKeys.clear();
        view.exploreSlow = false;
        letSelectGo(view);
    });

    return () => { for (const stop of off) stop(); };
}

/** A key press, read while the builder is open. */
export function onBuilderKey(view, e) {
    // Explore has the canvas: every key is explore's, and not one of the
    // builder's is read at all - no tool is chosen, no history is stepped and
    // nothing is erased, copied or pasted. That is the plainest way to keep the
    // promise that nothing in explore alters the world: there is no branch here
    // that could. See `js/view/explore.js`.
    if (buildModeDrawing(view.builder) && exploring(view.explore)) {
        view.onExploreKey(e);
        return;
    }

    // The key that reaches Select, read before anything else a canvas answers
    // to - and then every other key ends the hold before being read itself.
    //
    // That order is the whole of how `Ctrl+Z` stays an undo. `Ctrl` going down
    // holds Select; `Z` going down with it is another key, so the hold goes and
    // the press carries on to the history below, which reads the combination
    // exactly as it always did. The same is true of the clipboard's two and of
    // anything a modifier is read with later: nothing has to be listed here as
    // an exception, because the rule is that a second key ends the hold.
    //
    // It is also why the hold is read above the `alt` swallow rather than below
    // it. `AltLeft` is one of the swallowed keys and that branch returns, so
    // somebody who moved the hold onto `ALT` would have had a key that did
    // nothing at all.
    if (pressHoldsSelect(view, e)) return;
    letSelectGo(view);

    // `alt` cuts a shape out of the selection, and on its own some browsers
    // lift the focus to the window's menu with it, which in the middle of a cut
    // takes the next key from the canvas. On a canvas it is the builder's.
    if (buildModeDrawing(view.builder) && CANVAS_SWALLOWED_KEYS.includes(e.code)) {
        e.preventDefault();
        return;
    }

    // A confirm open on the canvas takes every key: it is the one thing that
    // has been asked, and nothing behind it moves until it is answered or
    // called off.
    if (buildModeDrawing(view.builder) && confirmOpen(view.builder)) {
        view.onConfirmKey(e);
        return;
    }

    // H opens and collapses the canvas's control list, so the key that says how
    // to work a screen is the same key a game already uses for its own.
    if (buildModeDrawing(view.builder) && applyHelpKey(view.buildHelpState, e.code, true, e.repeat)) {
        view.syncOverlays();
        return;
    }

    // `O` opens the builder's own settings from inside it - the screen somebody
    // in the editor is after.
    if (isBuilderSettingsOpenKey(e.code) && !e.repeat) {
        e.preventDefault();
        view.openBuilderSettingsPanel(BUILDER_SETTINGS_FROM_BUILDER);
        view.syncOverlays();
        return;
    }

    // The group's flyout is a menu standing open over the canvas, so it takes the
    // keys that work a menu before the canvas behind it reads them - the same
    // rule a menu over a game gets. Only while the focus is inside it; see
    // `flyoutMenuKey`.
    if (buildModeDrawing(view.builder) && flyoutMenuKey(view, e)) return;

    if (buildModeDrawing(view.builder)) {
        // Escape steps out of the innermost thing first: a drag being made ends
        // where it is, and only a press with nothing in progress asks to leave.
        // A marquee is one of them - it is a drag like the rest, and a key that
        // asked to leave the canvas from the middle of one would be the one
        // gesture Escape walked out of instead of out of.
        if ((view.canvasDrag || view.gumballDrag || view.lassoDrawing || view.strokeDrawing || view.marquee)
            && isCanvasLeaveKey(e.code)) {
            endCanvasDrag(view);
            endGumballDrag(view);
            cancelLasso(view);
            cancelStroke(view);
            endMarquee(view);
            return;
        }

        // The popup is shut before anything else is stepped out of, and the
        // group's flyout with it: both are a menu standing open over the
        // canvas, and Escape steps out of the innermost thing first.
        if (isCanvasLeaveKey(e.code) && (closeDeselectPopup(view.builder) | closeSculptFlyout(view.builder))) {
            view.syncOverlays();
            return;
        }

        // An armed eye dropper is put down before leaving is asked about.
        if (isCanvasLeaveKey(e.code) && dropEyeDropper(view.builder)) {
            view.renderer.domElement.style.cursor = canvasCursor(view);
            view.syncOverlays();
            return;
        }

        const scheme = view.buildNavigation ?? undefined;

        // A move key is held rather than acted on, so the frame moves the view
        // for as long as it is down; the arrows would scroll a page given the
        // chance. A fly's keys are held the same way, and only while the look
        // they are read with is held: `W/A/S/D` and the two vertical keys are
        // the move's and two tools' the rest of the time, and this one branch
        // is the whole of the exception `docs/navigation.md` writes out.
        if (isBuildMoveKey(e.code, scheme) || (view.canvasLooking != null && isFlyKey(e.code, scheme))) {
            e.preventDefault();
            view.buildKeys.add(e.code);
            return;
        }

        // The key that puts the tools away and leaves the world to be looked
        // at. Read with the camera's own keys, because that is what it is: a
        // way of seeing what has been built, not a step of the work. The key
        // alone - `Ctrl+V` on a canvas is the paste, three branches below.
        if (isExploreKey(e.code, builderExploreKey(view.builderSettings))
            && !e.repeat && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            view.enterExplore();
            return;
        }

        if (isReframeKey(e.code, scheme)) {
            e.preventDefault();
            view.buildCamera = reframeBuildCamera(view.buildCamera);
            return;
        }

        // Frames the whole canvas, leaving the angles alone: a scheme that puts
        // `zoom extents` on a key of its own, which the builder's own does not -
        // its `Home` resets the view, which frames the whole canvas on the way.
        if (isFrameAllKey(e.code, scheme) && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            view.buildCamera = frameAllBuildCamera(view.buildCamera);
            return;
        }

        // `F` frames what is selected, as engines' editors do - the key alone,
        // so `Ctrl+F` is still the browser's find rather than a keystroke the
        // canvas quietly swallows.
        if (isFrameKey(e.code, scheme) && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            frameSelection(view);
            return;
        }

        // `Delete` takes the selection off the canvas - the placement picked,
        // or every one selected together - as one step. The key alone: a
        // modified `Delete` belongs to whatever reads the modifier.
        if (isEraseSelectionKey(e.code) && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && !e.repeat) {
            e.preventDefault();
            eraseSelection(view);
            return;
        }

        // `Ctrl+C` and `Ctrl+V`, the clipboard: the selection copied, and the
        // clipboard put down under the pointer. Asked before the history, which
        // also reads a modified key, and with the page's own copy and paste
        // held off - inside the canvas they are the canvas's.
        if (isCopyKey(e) && !e.repeat) {
            e.preventDefault();
            copySelection(view);
            return;
        }
        if (isPasteKey(e) && !e.repeat) {
            e.preventDefault();
            pasteSelection(view);
            return;
        }

        // The history, read off the whole combination rather than the code -
        // `Ctrl+Z` back, `Ctrl+Shift+Z` or `Ctrl+Y` forward - and asked before
        // anything else reads a modified key. Auto-repeat is taken, because a
        // key held down is somebody walking back through the session, which is
        // what holding it is for.
        const step = historyKey(e);
        if (step != null) {
            e.preventDefault();
            stepHistory(view, step === HISTORY_UNDO);
            return;
        }

        // The brush's brackets, which only Sculpt answers to: bare they step
        // the radius and with `shift` the strength. Auto-repeat is taken,
        // because a key held down is somebody sizing the brush, which is what
        // holding it is for.
        if (pressStepsBrush(view, e)) return;

        // A tool chosen by its own key, read last so nothing the canvas already
        // answers to is displaced by one - the keys are held clear of those,
        // and reading them here means a key that joins the canvas later wins
        // rather than quietly losing to a tool.
        if (pressChoosesTool(view, e)) return;

        // And, last of all, the live tool's own `key` handler, where that tool
        // is a game's: the keys nothing else on the canvas reads. Everything
        // above is the builder's, the tool keys included, so a game's tool
        // cannot take a key the builder answers to, however it was written - and
        // Escape is not reachable here at all, having been read as a leave long
        // before this line.
        if (!isCanvasLeaveKey(e.code) && callHostTool(view, 'key', e)) {
            e.preventDefault();
            return;
        }
    }

    // The picker is the builder's first screen rather than a gate in front of
    // it, so the way off it is the way out of the builder - by either of a
    // panel's two close keys there, and by Escape alone on a canvas.
    if (leavesBuilder(view.builder, e.code)) {
        view.requestLeaveBuilder();
        view.syncOverlays();
        return;
    }

    if (!buildModePicking(view.builder) || !isListKey(e.code)) return;

    // Space and the arrow keys scroll a page given the chance.
    e.preventDefault();

    const chosen = applyListKey(view.pickerState, e.code, true, e.repeat);
    if (chosen) choosePickerRow(view, chosen);
    view.syncOverlays();
}

/**
 * `[` and `]` on a canvas with Sculpt live: the brush's radius stepped by one
 * of the range's own steps, or its strength with `shift` held - so the keys and
 * the panel's own spinners move the brush by the same figure, and the panel
 * reads back what the keys did.
 *
 * True when the press was the brush's, whether or not it moved anything: a
 * brush already at the end of its range has still answered the key, and letting
 * the press fall through would choose a tool with it.
 */
export function pressStepsBrush(view, e) {
    const step = brushKeyStep(e.code, e, sculptGestureLive(view.builder) ?? 'brush');
    if (step == null || !sculptBrushLive(view.builder)) return false;

    e.preventDefault();
    const stepped = stepSculptBrush(strokeValues(view.builder), step.name, step.step, buildSculptTool(view.builder));
    if (stepped == null) return true;

    if (setStrokeValues(view.builder, stepped)) redrawCanvas(view);
    view.strokeHolder = null;
    view.syncOverlays();
    return true;
}

/**
 * The key that reaches Select, taken on its way down. True when the press was
 * the hold's, which is also when nothing else should read it - a bare modifier
 * means nothing to a canvas otherwise.
 *
 * The hold is refused in the middle of a gesture, and that is deliberate rather
 * than a gap. Select live would be read by the drag already under way - the
 * lasso's own mode, the stroke's own tool - and ending a stroke on a key
 * somebody pressed to look at something else is the opposite of what the hold
 * is for. Between gestures is where it is wanted, which is also where it is
 * safe.
 */
export function pressHoldsSelect(view, e) {
    const { on, key } = builderSelectHold(view.builderSettings);
    if (!on || !isSelectHoldKey(e.code, key) || !buildModeDrawing(view.builder)) return false;

    // `alt` is the one of the three the browser would otherwise take the focus
    // away on, and the swallow below this is what usually keeps it.
    if (CANVAS_SWALLOWED_KEYS.includes(e.code)) e.preventDefault();

    const drawing = view.canvasDrag || view.gumballDrag || view.lassoDrawing || view.strokeDrawing || view.marquee;
    if (!drawing && holdSelect(view.builder)) {
        view.renderer.domElement.style.cursor = canvasCursor(view);
        view.syncOverlays();
    }

    return true;
}

/**
 * The hold let go of, wherever the release came from: the key coming up,
 * another key going down, a question opening over the canvas, or the window
 * losing the keys. The tool it interrupted is live again, as it was.
 *
 * Returns true when a hold was let go, and false when there was none - which is
 * most presses, so every caller may ask without checking first.
 */
export function letSelectGo(view) {
    if (releaseSelect(view.builder) == null) return false;
    view.renderer.domElement.style.cursor = canvasCursor(view);
    view.syncOverlays();
    return true;
}

/**
 * A tool's own key, taken on its way down: the key alone, with no edit in hand.
 * True when a tool was chosen.
 *
 * Modified presses are left alone - the canvas reads four of its own with
 * `Ctrl`, and the hold reads the modifiers themselves - and so is a press with
 * an edit pending. Changing tools then opens `ACCEPT EDITS`, and a letter that
 * opened a question would be a key doing something nobody had any way of seeing
 * coming. The hold is the answer for an edit in hand, and it keeps the edit
 * rather than asking about it.
 */
export function pressChoosesTool(view, e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.repeat) return false;
    // While a look or a fly is held, the keys that fly are the camera's, as
    // they are in the engines these schemes follow: two of them choose tools,
    // and a press that chose one in the middle of a flythrough would be a tool
    // changing under somebody's hand.
    if (view.canvasLooking != null && isFlyKey(e.code, view.buildNavigation ?? undefined)) return false;

    const { on, keys } = builderToolKeys(view.builderSettings, view.tools);
    if (!on) return false;

    const id = view.tools.forKey(e.code, keys);
    if (id == null || editPending(view.builder)) return false;

    e.preventDefault();
    // Through the tile's own answer, so a key and a press on the palette can
    // never come to choose a tool differently.
    view.onPaletteClick(id);
    return true;
}

/** `Ctrl+C`: a copy of every selected placement taken onto the canvas's clipboard. */
export function copySelection(view) {
    if (copySelected(view.builder) === 0) return;
    view.syncOverlays();
}

/**
 * `Ctrl+V`: the clipboard put down with its middle on the ground under the
 * pointer, and what it put down selected - so a paste can be carried on from
 * the gumball at once.
 *
 * With the pointer over the sky, or off the canvas, the paste lands on what the
 * view is looking at instead, which is always somewhere on the canvas.
 */
export function pasteSelection(view) {
    const pointer = view.canvasPointer;
    const under = pointer ? pickCanvasPoint(view, pointer.x, pointer.y) : null;
    const point = under ?? { x: view.buildCamera.target.x, z: view.buildCamera.target.z };

    if (pasteClipboard(view.builder, point, {
        middle: selectionCentre(buildClipboard(view.builder)),
        moved: (placement, dx, dz) => movedForPaste(view, placement, dx, dz)
    }) === 0) return;

    view.draftHolder = null;
    redrawCanvas(view);
    view.syncOverlays();
}

/**
 * A pasted placement carried across the ground, and a road among them snapped
 * to whatever open end it comes near - which is what a road placed with Insert
 * City does, so a pasted one lands the same way.
 */
export function movedForPaste(view, placement, dx, dz) {
    const [moved] = dragSelection([placement], 'move-uniform', { ground: { dx, dz } }, {
        size: canvasSize(view), centre: selectionCentre([placement])
    }) ?? [placement];
    return snapRoad(moved, view.builder.placements)?.placement ?? moved;
}
