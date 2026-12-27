/**
 * The dock - the panel down the right of a canvas, and what a press on one of
 * its rows does.
 *
 * `js/build-panel.js` says what the dock shows for the tool or the edit in
 * hand, and `js/view/panel-view.js` draws it. This is the half between them:
 * which holder a row writes, what a stepped figure, a typed one, a colour, a
 * card or an answer does to the session, and what has to be drawn again
 * afterwards.
 */

import {
    buildModeDrawing, buildModeTool, buildDraft, draftPending, reviseDraft,
    acceptDraft, cancelDraft, deselect, duplicateSelected, eraseSelected,
    reviseSelected, setWorldConditions, buildConditions, clearBuildStartPoint,
    buildStartPoint, writeBuildStartPoint, chooseBuildVehicle, chooseStarterWorld,
    chooseLibraryAsset, chooseCityPrefab, chooseStripTemplate, chooseLassoTool,
    setLassoValues, chooseExtrudeTool, setExtrudeValues, extrudeStage, chooseSculptTool,
    setStrokeValues, resetBrush, toggleEyeDropper, openCitySection, openSculptSection,
    pressExtrudeStage, backFromSurfaces, toggleBuildSnap, undoBuild, redoBuild,
    renamePlacement, hidePlacement, lockPlacement, setSaveName, setAssetStepName,
    selectPlacement, togglePlacementSelected, LEVEL_PICK
} from '../build-mode.js';
import {
    dockContent, draftHolderFor, barSnap,
    DOCK_SELECT, DOCK_DRAFT, DOCK_WORLD, DOCK_LASSO, DOCK_COVER, DOCK_PAINT, DOCK_ERASE,
    DOCK_EXTRUDE, DOCK_SCULPT, DOCK_STRIP, DOCK_ACCEPT, DOCK_CANCEL, DOCK_DESELECT,
    DOCK_DEFAULT_BRUSH, DOCK_LOAD_ENVIRONMENT, DOCK_SAVE_ENVIRONMENT, FILES_NAME_FIELD,
    DOCK_VEHICLE, DOCK_START, DOCK_CLEAR_START, DOCK_CITY, DOCK_HOST, hostAction, DOCK_FILES, DOCK_LOAD_ASSET,
    DOCK_REMOVE_ASSET, DOCK_ASSET, DOCK_ADD_ASSET, DOCK_CANCEL_ASSET, ASSET_NAME_FIELD,
    DOCK_OUTLINER, OUTLINER_SECTION, DOCK_UNDO, DOCK_REDO, DOCK_LOAD_STARTER,
    DOCK_SELECTION, DOCK_CONDITIONS, DOCK_DUPLICATE, DOCK_ERASE_SELECTION
} from '../build-panel.js';
import { isStrokeTool } from '../build-tools.js';
import { EXTRUDE_DRAWING, EXTRUDE_STAGE_ACTION, EXTRUDE_BACK } from '../extrude.js';
import { LEVEL_PICK_ACTION } from '../sculpt-tools.js';
import { stepRow, writeRowValue, typedRowValue, rangeNotice, rangePlaces, coarseStep } from '../properties-panel.js';
import { startFromRows } from '../start-point.js';
import { writeCameraField, nudgeBuildCamera } from '../build-camera.js';
import { canvasCursor, redrawCanvas } from './canvas.js';
import { canvasSize } from './session.js';
import { hostToolPanel, callHostTool } from './host-tools.js';
import { chooseHostCard } from '../host-tools.js';
import { cancelLasso, currentStrokeHolder } from './drags.js';

/**
 * Draws the dock for the session as it stands: the edit in hand with its accept
 * and cancel, or the live tool's panel, or nothing off a canvas.
 */
export function syncDock(view, canvas = null) {
    const showing = canvas ?? buildModeDrawing(view.builder);
    view.dockShown = showing
        ? dockContent(view.builder, {
            camera: view.buildCamera,
            fov: view.camera.fov,
            size: canvasSize(view),
            holder: isStrokeTool(buildModeTool(view.builder))
                ? currentStrokeHolder(view)
                : currentDraftHolder(view),
            open: [...view.worldOpen],
            outliner: view.outlinerOpen,
            altitude: view.heightUnit(),
            // What a game's own tool asked its panel to be, where the live tool
            // is one: its handler is called here, in the layer where a handler
            // that throws is caught, and what it returned is handed down as
            // data - see `hostContent` in `js/build-panel.js`.
            hostPanel: hostToolPanel(view)
        })
        : null;
    view.dockView.render(view.dockShown);
}

/**
 * The holder the edit in hand is stepped through, made when the edit is begun
 * and let go when it is settled - so a gradient's shades are measured against
 * the colours it had when the edit began, however far it is moved.
 */
export function currentDraftHolder(view) {
    if (!draftPending(view.builder)) {
        view.draftHolder = null;
        return null;
    }
    if (view.draftHolder?.draft !== view.builder.draft) {
        view.draftHolder = { draft: view.builder.draft, ...draftHolderFor(buildDraft(view.builder)) };
    }
    return view.draftHolder;
}

/** True while a key is being typed into one of the dock's fields. */
export function editingDockField(view, e) {
    return e.target instanceof globalThis.HTMLInputElement && view.elements.dock.contains(e.target);
}

/** A row of the dock stepped: one press along what its range allows. */
export function onDockStep(view, entry, step, coarse = false) {
    const holder = dockHolder(view, entry);
    if (!holder || !stepRow(holder, entry.name, entry.row, coarse ? coarseStep(entry.row, step) : step)) return;
    applyDockValue(view, entry);
}

/** The holder a row of the dock writes: the first part's, or its section's. */
export function dockHolder(view, entry) {
    const shown = view.dockShown;
    if (!shown) return null;
    if (!entry.section) return shown.holder;
    return shown.sections?.find(section => section.id === entry.section)?.holder ?? null;
}

/**
 * One of a mode's own tiles pressed on its panel: a template's card arms the
 * strip tool with it - and turns the one in hand into it - and a lasso tool is
 * what the next shape is drawn with.
 */
export function onDockShape(view, id) {
    if (view.dockShown?.kind === DOCK_PAINT) {
        if (id !== DOCK_DEFAULT_BRUSH.id || !resetBrush(view.builder)) return;
        view.strokeHolder = null;
        view.syncOverlays();
        return;
    }
    if (view.dockShown?.kind === DOCK_EXTRUDE) {
        // Picking a shape with an extrusion lifted keeps it and goes back to
        // drawing, so the ground is drawn with it kept.
        const lifted = extrudeStage(view.builder) !== EXTRUDE_DRAWING;
        if (!chooseExtrudeTool(view.builder, id)) return;
        cancelLasso(view);
        view.draftHolder = null;
        if (lifted) redrawCanvas(view);
        view.syncOverlays();
        return;
    }
    if (view.dockShown?.kind === DOCK_SCULPT) {
        // A card chooses the tool the next stroke is drawn with, which is the
        // same choice the tile's flyout makes - so the tile's mark, its own
        // cards and the brush's rows all move together.
        if (!chooseSculptTool(view.builder, id)) return;
        view.strokeHolder = null;
        view.syncOverlays();
        return;
    }
    if (view.dockShown?.kind === DOCK_VEHICLE) {
        if (chooseBuildVehicle(view.builder, id)) view.syncOverlays();
        return;
    }
    if (view.dockShown?.kind === DOCK_FILES) {
        // Two rows of cards on the one panel: the worlds the game ships, and
        // the models the person has loaded. An asset's card carries a reference
        // rather than a bare name, so the two sets of ids cannot collide, and
        // each answer refuses an id that is not its own - which is what lets
        // them be asked in order.
        if (chooseStarterWorld(view.builder, id) || chooseLibraryAsset(view.builder, id)) syncDock(view);
        return;
    }
    if (view.dockShown?.kind === DOCK_CITY) {
        if (!chooseCityPrefab(view.builder, id)) return;
        if (draftPending(view.builder)) redrawCanvas(view);
        view.syncOverlays();
        return;
    }
    if (view.dockShown?.kind === DOCK_STRIP) {
        if (!chooseStripTemplate(view.builder, id)) return;
        if (draftPending(view.builder)) redrawCanvas(view);
        view.syncOverlays();
        return;
    }
    // A card of a game's own tool, armed the way Insert City's prefab is: the
    // next click on the ground puts it down, and a card pressed with the thing
    // it placed in hand swaps that thing for this one where it stands.
    if (view.dockShown?.kind === DOCK_HOST) {
        if (!chooseHostCard(view.builder, id)) return;
        if (draftPending(view.builder)) redrawCanvas(view);
        view.syncOverlays();
        return;
    }
    if (!chooseLassoTool(view.builder, id)) return;
    cancelLasso(view);
    syncDock(view);
}

/**
 * A colour chosen at a colour row - a swatch, a band of the picker, or a hex
 * figure typed - written into the row's holder and carried to what it stands
 * for, as a stepped value is.
 */
export function onDockColor(view, entry, rgb) {
    const holder = dockHolder(view, entry);
    if (!holder) return;
    writeRowValue(holder, entry.name, entry.row, rgb);
    applyDockValue(view, entry);
}

/**
 * The draft in hand kept without a question - by auto accept - so the panel's
 * holders, made for it, are let go, and the ground is drawn again where keeping
 * it changes what is drawn.
 */
export function draftKept(view) {
    view.draftHolder = null;
    view.strokeHolder = null;
    redrawCanvas(view);
}

/** An eye dropper pressed - Free Paint's, or a surface's colour row's: armed, or put down again. */
export function onDockDropper(view, entry) {
    toggleEyeDropper(view.builder, entry?.name);
    view.renderer.domElement.style.cursor = canvasCursor(view);
    view.syncOverlays();
}

/** A folding section's heading pressed: an element of the world opened, or shut again. */
export function onDockFold(view, id) {
    const section = view.dockShown?.sections?.find(each => each.id === id);
    if (!section?.folds) return;

    // Insert City's categories: one open at a time, the session's to hold.
    if (section.kind === DOCK_CITY) {
        if (openCitySection(view.builder, section.category)) syncDock(view);
        return;
    }

    // Sculpt's groups: one open at a time, the session's to hold, and the open
    // one pressed again shuts it.
    if (section.kind === DOCK_SCULPT && section.group != null) {
        if (openSculptSection(view.builder, section.group)) syncDock(view);
        return;
    }

    // The outliner, which is one section rather than one per row.
    if (section.kind === DOCK_OUTLINER) {
        view.outlinerOpen = !view.outlinerOpen;
        syncDock(view);
        return;
    }

    if (view.worldOpen.has(section.index)) view.worldOpen.delete(section.index);
    else view.worldOpen.add(section.index);
    syncDock(view);
}

/**
 * A figure typed into a row of the dock: taken when it is inside what the range
 * allows, and refused with the bounds otherwise, the field keeping what was
 * typed so it can be put right.
 */
export function onDockType(view, entry, figure, field) {
    const holder = dockHolder(view, entry);
    if (!holder) return;

    const value = typedRowValue(entry.row, figure);
    const range = entry.row.range;
    if (value == null || value < range.low || value > range.high) {
        field.setCustomValidity(rangeNotice(entry.row));
        field.reportValidity();
        return;
    }

    field.setCustomValidity('');
    writeRowValue(holder, entry.name, entry.row, Number(value.toFixed(rangePlaces(range))));
    // A slider is let go of by the pointer, not by the panel: taking the focus
    // off it would end the drag it is in the middle of.
    if (field.type !== 'range') field.blur();
    applyDockValue(view, entry);
}

/**
 * Carries a value a row of the dock now holds to what it stands for: the camera
 * for Select's own rows, the edit in hand - and the ground drawn from it - for
 * an edit's or a pick's, and the ground again for one of the world's own
 * elements, whose row is the session's own.
 */
export function applyDockValue(view, entry) {
    const shown   = view.dockShown;
    const section = entry.section ? shown.sections?.find(each => each.id === entry.section) : null;
    const kind    = section ? section.kind : shown.kind;
    const holder  = section ? section.holder : shown.holder;
    const name    = entry.name;

    if (kind === DOCK_WORLD) {
        redrawCanvas(view);
        syncDock(view);
        return;
    }

    if (kind === DOCK_LASSO) {
        setLassoValues(view.builder, holder.config);
        syncDock(view);
        return;
    }

    // A row several selected placements share: the value written onto every one
    // of them, and the ground drawn again from them. There is no draft to
    // revise - a selection has none - so this is the world changing, with
    // `UNDO` on the bar to take it back.
    //
    // **The row that moved, and no other.** The holder a selection's panel is
    // drawn from reads the *first* member's values - see `selectionHolderFor` -
    // so handing the whole of it over would write every shared row onto every
    // member, and stepping one row would quietly put the rest of the selection
    // on the first member's figures.
    if (kind === DOCK_SELECTION) {
        if (reviseSelected(view.builder, { [name]: holder.config[name] }, `selection:${name}`)) {
            redrawCanvas(view);
            view.syncOverlays();
            return;
        }
        syncDock(view);
        return;
    }

    // The WORLD section of SAVE / LOAD: the conditions the world is played in.
    // Four of the five are read when the world is played and change nothing on
    // the canvas; the sea is ground, so a change to its level draws the canvas
    // again.
    if (kind === DOCK_CONDITIONS) {
        const sea = buildConditions(view.builder).seaLevel;
        setWorldConditions(view.builder, holder.config, `conditions:${name}`);
        if (buildConditions(view.builder).seaLevel !== sea) redrawCanvas(view);
        syncDock(view);
        return;
    }

    // The step after loading: its rows written back, and the model on the
    // canvas taken again.
    if (kind === DOCK_ASSET) {
        view.assetStepChanged(holder.config);
        return;
    }

    // The start point's rows, read back in the unit they were written out in.
    if (kind === DOCK_START) {
        writeBuildStartPoint(view.builder,
            startFromRows(buildStartPoint(view.builder), holder.config, view.heightUnit()));
        view.syncOverlays();
        return;
    }

    // Extrude's rows: the next shape's fields while drawing, and once the
    // region is lifted, the extrusion's own, which draw the ground again.
    if (kind === DOCK_EXTRUDE) {
        if (shown.stage === EXTRUDE_DRAWING) {
            setExtrudeValues(view.builder, holder.config);
            syncDock(view);
            return;
        }
        reviseDraft(view.builder, { config: holder.config });
        redrawCanvas(view);
        view.syncOverlays();
        return;
    }

    // A stroke tool's panel: kept for the tool's next batch, and the batch in
    // hand changed with it - every stroke of it, so the ground is drawn again.
    // A brush row changes only the strokes still to come.
    if (kind === DOCK_COVER || kind === DOCK_PAINT || kind === DOCK_ERASE || kind === DOCK_SCULPT) {
        if (setStrokeValues(view.builder, holder.config)) {
            redrawCanvas(view);
            view.syncOverlays();
            return;
        }
        syncDock(view);
        return;
    }

    if (kind === DOCK_SELECT) {
        const { state, fov } = writeCameraField(view.buildCamera, view.camera.fov, name, holder.config[name]);
        view.buildCamera = state;
        if (fov !== view.camera.fov) {
            view.camera.fov = fov;
            view.camera.updateProjectionMatrix();
        }
    } else if (kind === DOCK_DRAFT || kind === DOCK_STRIP || kind === DOCK_CITY) {
        reviseDraft(view.builder, { config: holder.config });
        redrawCanvas(view);
        // A picked placement changed, or changed back, turns the accept tile's
        // question from saving to accepting or back again, so the palette is
        // drawn with the dock rather than after it.
        view.syncOverlays();
        return;
    }

    syncDock(view);
}

/** A `PAN` or `MOVE` row pressed: the view slid one press's worth. */
export function onDockNudge(view, id, sign) {
    if (!view.buildCamera) return;
    view.buildCamera = nudgeBuildCamera(view.buildCamera, id, sign, {
        viewHeight: view.renderer.domElement.clientHeight,
        fov: view.camera.fov
    });
    syncDock(view);
}

/**
 * The edit in hand settled: accepted, which always commits it, or cancelled,
 * which always drops it - and the ground drawn again from what is kept.
 */
export function onDockAction(view, id) {
    // A game's own answer, read before the builder's: its id carries the
    // section it was drawn on, which the tool is handed with it. Asked first
    // because a game's ids are its own and could be anything, and the prefix
    // is what keeps them out of the builder's own.
    const own = hostAction(id);
    if (own != null) {
        callHostTool(view, 'action', { hostAction: own, section: own.section, action: own.action });
        return;
    }

    if (id === DOCK_DESELECT.id) {
        if (deselect(view.builder)) view.syncOverlays();
        return;
    }

    // The selection's two answers: a copy of each placement left where it
    // stands, and every one of them taken off the canvas.
    if (id === DOCK_DUPLICATE.id) {
        if (duplicateSelected(view.builder) > 0) {
            redrawCanvas(view);
            view.syncOverlays();
        }
        return;
    }
    if (id === DOCK_ERASE_SELECTION.id) {
        if (eraseSelected(view.builder) > 0) {
            view.draftHolder = null;
            redrawCanvas(view);
            view.syncOverlays();
        }
        return;
    }

    // The vehicle tool's `CLEAR`: the world starts where it always did.
    if (id === DOCK_CLEAR_START.id) {
        if (clearBuildStartPoint(view.builder)) view.syncOverlays();
        return;
    }

    // SAVE / LOAD's asset answers, and the step after loading's.
    if (id === DOCK_LOAD_ASSET.id) {
        view.loadAssetFromBuilder();
        return;
    }
    if (id === DOCK_REMOVE_ASSET.id) {
        view.removeAssetFromBuilder();
        return;
    }
    if (id === DOCK_ADD_ASSET.id) {
        view.addAssetFromBuilder();
        return;
    }
    if (id === DOCK_CANCEL_ASSET.id) {
        view.cancelAssetFromBuilder();
        return;
    }

    // SAVE / LOAD's two answers, worked from the press - which a file dialogue
    // needs.
    if (id === DOCK_SAVE_ENVIRONMENT.id) {
        view.saveEnvironmentFromBuilder();
        return;
    }
    if (id === DOCK_LOAD_ENVIRONMENT.id) {
        view.loadEnvironmentFromBuilder();
        return;
    }
    if (id === DOCK_LOAD_STARTER.id) {
        view.loadStarterFromBuilder();
        return;
    }

    // Extrude's one button: the region lifted - and the ground drawn with it -
    // the surfaces opened, or come back from.
    if (id === EXTRUDE_STAGE_ACTION) {
        const was = extrudeStage(view.builder);
        if (pressExtrudeStage(view.builder, { size: canvasSize(view) }) == null) return;
        view.draftHolder = null;
        cancelLasso(view);
        if (was === EXTRUDE_DRAWING) redrawCanvas(view);
        view.renderer.domElement.style.cursor = canvasCursor(view);
        view.syncOverlays();
        return;
    }

    // `BACK` from the surfaces: the colours changed there dropped, and the
    // ground drawn again as it stood.
    if (id === EXTRUDE_BACK.id) {
        if (!backFromSurfaces(view.builder)) return;
        view.draftHolder = null;
        redrawCanvas(view);
        view.renderer.domElement.style.cursor = canvasCursor(view);
        view.syncOverlays();
        return;
    }

    // Flatten's `PICK LEVEL`: the picker armed, or put down again. The same
    // answer the eye dropper's button gives, as an action, because a level has
    // no colour row to sit a dropper beside.
    if (id === LEVEL_PICK_ACTION) {
        toggleEyeDropper(view.builder, LEVEL_PICK);
        view.renderer.domElement.style.cursor = canvasCursor(view);
        view.syncOverlays();
        return;
    }

    if (id === DOCK_ACCEPT.id) acceptDraft(view.builder);
    else if (id === DOCK_CANCEL.id) cancelDraft(view.builder);
    else return;

    view.draftHolder = null;
    redrawCanvas(view);
    view.syncOverlays();
}

/**
 * One of the dock's bar answers pressed: a step of the history, or one of the
 * two snaps turned over.
 */
export function onDockBar(view, id) {
    if (id === DOCK_UNDO.id || id === DOCK_REDO.id) {
        stepHistory(view, id === DOCK_UNDO.id);
        return;
    }

    const snap = barSnap(id);
    if (snap == null || !toggleBuildSnap(view.builder, snap)) return;
    syncDock(view);
}

/**
 * One step of the history, back or forward: the world put back as it was, the
 * ground drawn from it, and the dock and the overlays with it.
 *
 * The pick is let go of by the step itself, so the holder the dock was stepping
 * goes with it.
 */
export function stepHistory(view, back) {
    if (!(back ? undoBuild(view.builder) : redoBuild(view.builder))) return;
    view.draftHolder = null;
    view.strokeHolder = null;
    redrawCanvas(view);
    view.syncOverlays();
}

/** The name typed on SAVE / LOAD's panel, taken as the one a save writes the world under. */
export function onDockText(view, id, text) {
    if (id === FILES_NAME_FIELD && setSaveName(view.builder, text)) syncDock(view);
    if (id === ASSET_NAME_FIELD && setAssetStepName(view.builder, text)) syncDock(view);
}

/**
 * An outliner row pressed: the placement it names picked, the way a click on
 * the canvas picks one - or, with `shift` held, added to the selection or taken
 * out of it, the way a shifted click does.
 */
export function onOutlinerPick(view, index, press) {
    const answer = press?.shift === true
        ? togglePlacementSelected(view.builder, index)
        : selectPlacement(view.builder, index);
    if (answer?.confirm) view.confirmOpened();
    else if (answer) view.syncOverlays();
}

/** An outliner row's name typed: the placement renamed, or its name taken away for an empty field. */
export function onOutlinerName(view, index, text) {
    if (!renamePlacement(view.builder, index, text)) {
        // Nothing changed - the name was already that, or the row is not one to
        // write. The dock is drawn again anyway, so a field holding spaces
        // reads back as the name that was kept.
        syncDock(view);
        return;
    }
    view.syncOverlays();
}

/** One of an outliner row's two boxes pressed: the placement hidden from the canvas, or locked. */
export function onOutlinerBox(view, index, field) {
    const row = view.dockShown?.sections
        ?.find(section => section.id === OUTLINER_SECTION)?.entries
        ?.find(entry => entry.index === index);
    if (row == null) return;

    const turn = field === 'hidden' ? hidePlacement : lockPlacement;
    if (!turn(view.builder, index, row[field] !== true)) return;
    view.draftHolder = null;
    // Hiding takes it off the canvas and showing it puts it back, and a lock
    // lifts whatever an erase batch was cutting out of it - so either box is the
    // ground drawn again.
    redrawCanvas(view);
    view.syncOverlays();
}

/**
 * `Delete`, or the panel's `ERASE`: every selected placement taken off the
 * canvas, as one step, and the ground drawn again without them.
 */
export function eraseSelection(view) {
    if (eraseSelected(view.builder) === 0) return;
    view.draftHolder = null;
    redrawCanvas(view);
    view.syncOverlays();
}
