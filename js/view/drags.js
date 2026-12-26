/**
 * The three drags a canvas answers to, each held from its press to its
 * release: a handle of the gumball, a shape the lasso is drawing, and a stroke
 * a brush is laying.
 *
 * Each of the three owns the pointer for as long as it is held, so a drag that
 * wanders over the palette or the dock stays the drag it began as, and each
 * reads what the modifiers meant once, at the press: one stroke is laid at one
 * strength, and a shape is added to or cut out of the selection by what its
 * first press latched.
 *
 * What a move or a release *means* is `js/build-mode.js`'s and the tools' own.
 * What this holds is the press, the pointer and the way back out.
 */

import {
    buildDraft, reviseDraft, draftPending, manySelected, selectedPlacements,
    writeSelectedPlacements, duplicateSelected, endBuildEditRun, buildModeTool,
    selectionLive, drawIntoSelection, strokeValues, layStroke,
    laySculptRegion, drawExtrudeShape, chooseExtrudeSurface,
    levelPickArmed, takeLevelPick, takeEyeDropperColor
} from '../build-mode.js';
import {
    isExtrudeTool, isSculptTool, isStrokeTool, strokeStamp, strokeStep, buildTool,
    gathersStroke, gathersRelease
} from '../build-tools.js';
import {
    dragHandle, handleBinding, alongAxis, sweepAround, gumballCentre,
    selectionCentre, dragSelection, SELECTION_HANDLE_IDS
} from '../gumball.js';
import { travelledPast } from '../build-select.js';
import { lassoOp, clickVertex, squareInDrag, LASSO_CLICKS, LASSO_DRAG, CLOSE_PIXELS } from '../lasso.js';
import { shape as shapeOf, shapeFootprint } from '../shapes.js';
import { surfaceAt } from '../extrude.js';
import { footprintWeight, footprintSampler } from '../environment/footprints.js';
import { strokeHolderFor } from '../build-panel.js';
import { unitsPerPixel } from '../build-camera.js';
import { distanceFromCamera } from './projection.js';
import { pickCanvasPoint, canvasCursor, snapSteps, redrawCanvas } from './canvas.js';
import { liveShapeTool, shapeValues } from './overlay.js';
import {
    DOUBLE_CLICK_MS, LASSO_PALETTE_TOOL, LASSO_SAMPLE_PIXELS, canvasSize, groundAt, terrainOf
} from './session.js';

// --- The gumball ------------------------------------------------------------

/**
 * A handle of the gumball pressed: the drag begins from the edit in hand as it
 * stands, and from the ground under the press - or, pressed over the sky, from
 * the gumball's own centre - so every move after it is worked out from the grab
 * rather than from the move before.
 */
export function beginGumballDrag(view, e, pressed) {
    const many = manySelected(view.builder) ? selectedPlacements(view.builder) : null;
    const draft = many ? null : buildDraft(view.builder);
    if ((many == null && draft == null) || view.gumball == null) return;
    if (many != null && !SELECTION_HANDLE_IDS.includes(pressed.handle)) return;

    // `Alt` at the press leaves a copy of what is being dragged where it
    // stands, as an engine's editor duplicates: the copies are committed where
    // the originals are and the drag carries the originals off them, so what is
    // left behind is exactly what was there.
    if (e.altKey) duplicateSelected(view.builder);

    view.renderer.domElement.setPointerCapture(e.pointerId);
    const centre = many ? selectionCentre(many) : gumballCentre(draft);
    // Pulling an extrusion up is previewed on the overlay rather than drawn,
    // from the top the lifted region stands at now and the height it has.
    const preview = draft != null && draft.type === 'extrude'
        && handleBinding(pressed.handle, draft)?.mode === 'lift';
    view.gumballDrag = {
        pointer: e.pointerId,
        handle: pressed.handle,
        uniform: pressed.uniform,
        preview,
        top: preview ? liftedTop(view, draft) : null,
        lifted: Number(draft?.config?.height) || 0,
        // A selection of several is dragged as one body, from the placements as
        // they were grabbed and its middle at the press, and every move of the
        // drag is one step of the history rather than one each - which is what
        // `run` names.
        selection: many,
        centre: many ? { ...centre } : null,
        run: many ? `gumball:${e.pointerId}` : null,
        grab: many ?? structuredClone(draft),
        start: { x: e.clientX, y: e.clientY },
        ground: pickCanvasPoint(view, e.clientX, e.clientY) ?? (centre && { x: centre.x, z: centre.z }),
        moved: { dx: 0, dz: 0 },
        layout: view.gumball,
        type: e.pointerType,
        travelled: false
    };
    view.renderer.domElement.style.cursor = canvasCursor(view);
}

/** The mean height of the ground an extrusion wholly covers on the canvas as it is drawn now - its top. */
export function liftedTop(view, placement) {
    const field = terrainOf(view)?.tileAt(0, 0)?.field;
    if (field == null || placement?.footprint == null) return null;
    const weigh = footprintSampler(placement.footprint, field.size);
    let total = 0, count = 0;
    for (let i = 0; i < field.count; i++) {
        const x = (i % field.stride) * field.step - field.size / 2;
        const z = Math.floor(i / field.stride) * field.step - field.size / 2;
        if (weigh(x, z) < 1) continue;
        total += field.height[i];
        count++;
    }
    return count > 0 ? total / count : null;
}

/**
 * The pointer moving under a handle: what the drag as a whole writes on the
 * placement as it was grabbed, through the holder the dock steps - so the
 * dock's figures follow the drag and both are held to the same bounds. Over the
 * sky the ground stays where it was last read.
 *
 * Nothing is written until the press has travelled further than a click may,
 * the rule a click on the canvas is told from an orbit by: a press on the
 * centre that wobbles as it lands - a finger's always does - is a click, and
 * leaves the placement exactly as it was. Past that, the drag is read from the
 * press, so nothing it travelled is lost.
 */
export function dragGumball(view, e) {
    const drag = view.gumballDrag;
    const now  = { x: e.clientX, y: e.clientY };
    if (!drag.travelled) {
        if (!travelledPast(drag.start, now, drag.type)) return;
        drag.travelled = true;
    }

    const point = pickCanvasPoint(view, now.x, now.y);
    if (point && drag.ground) drag.moved = { dx: point.x - drag.ground.x, dz: point.z - drag.ground.z };

    const made = {
        ground: drag.moved,
        along: alongAxis(drag.layout, drag.handle, drag.start, now),
        turn: sweepAround(drag.layout.centre, drag.start, now),
        uniform: drag.uniform
    };

    // A selection of several has no draft standing on it, so the drag is
    // written straight onto the committed placements - one step for the whole
    // drag, through the run the press opened.
    if (drag.selection) {
        const moved = dragSelection(drag.grab, drag.handle, made, {
            size: canvasSize(view), snap: snapSteps(view), centre: drag.centre
        });
        if (moved && writeSelectedPlacements(view.builder, moved, drag.run)) {
            view.groundStale = true;
            view.syncOverlays();
        }
        return;
    }

    const changes = dragHandle(drag.grab, drag.handle, made, { size: canvasSize(view), snap: snapSteps(view) });
    if (changes) writeGumball(view, changes);
}

/**
 * Writes what a handle moved into the edit in hand, by the door the dock's rows
 * go through: a declared range into the holder and from there into the draft,
 * the point and the footprint into the draft directly. The ground is left to
 * the frame, which draws it while the drag goes on.
 */
export function writeGumball(view, changes) {
    const footprint = changes.footprint ?? null;

    // A drag that moved only the footprint - every handle of a cover batch's
    // gumball, which moves, turns and stretches its frame - writes the
    // footprint alone, so the draft's configuration stays what its panel says
    // rather than taking on every default the holder filled in.
    if (Object.keys(changes.config ?? {}).length === 0) {
        if (footprint) reviseDraft(view.builder, { footprint });
        view.groundStale = true;
        view.syncOverlays();
        return;
    }

    const holder = view.currentDraftHolder();
    const written = {};
    for (const [name, value] of Object.entries(changes.config ?? {})) {
        if (name !== 'at' && holder?.config && name in holder.config) holder.config[name] = structuredClone(value);
        else written[name] = value;
    }

    reviseDraft(view.builder, {
        config: { ...(holder?.config ?? {}), ...written },
        ...(footprint ? { footprint } : {})
    });
    view.groundStale = true;
    view.syncOverlays();
}

/**
 * The drag of a handle let go of, cancelled, or ended by `Escape`: the edit
 * stays where the drag left it, and the ground is drawn from it.
 */
export function endGumballDrag(view, redraw = true) {
    const drag = view.gumballDrag;
    if (!drag) return;

    view.gumballDrag = null;
    // The drag of a selection is over, so the step it opened is closed: the
    // next drag of it is a step of its own rather than part of this.
    if (drag.selection) endBuildEditRun(view.builder);
    const surface = view.renderer.domElement;
    if (surface.hasPointerCapture?.(drag.pointer)) surface.releasePointerCapture(drag.pointer);
    if (redraw && view.groundStale) redrawCanvas(view);
    if (!redraw) view.groundStale = false;
    surface.style.cursor = canvasCursor(view);
}

// --- The lasso --------------------------------------------------------------

/**
 * A press with the lasso: the start of a drag for the tools that draw by
 * dragging, or a point placed - or the shape closed on one - for those that
 * draw a click per vertex. A drag begun over the sky begins nothing; a point
 * clicked there is not placed.
 */
export function lassoPress(view, e) {
    const tool = liveShapeTool(view);
    if (tool == null) return;
    const mode = buildModeTool(view.builder);

    const ground = pickCanvasPoint(view, e.clientX, e.clientY);
    const screen = { x: e.clientX, y: e.clientY };
    e.preventDefault();

    // How the shape meets the selection, read here once and never again:
    // `shift` adds it, `alt` cuts it out, and neither draws it inside.
    const op = lassoOp(e, selectionLive(view.builder));

    if (tool.gesture === LASSO_CLICKS) {
        // The second press of the double click that closed a shape is still
        // that double click, not the first point of another.
        const closed = view.lassoClosed;
        view.lassoClosed = null;
        if (closed && clock() - closed.time < DOUBLE_CLICK_MS
            && Math.hypot(screen.x - closed.x, screen.y - closed.y) <= CLOSE_PIXELS) return;

        const drawing = view.lassoDrawing?.tool === tool.id ? view.lassoDrawing : null;
        const shape = clickVertex(drawing, ground, screen);
        if (shape.closed) {
            cancelLasso(view);
            view.lassoClosed = { ...screen, time: clock() };
            finishLasso(view, { mode, tool: tool.id, shape: tool.shape, points: shape.points, op: drawing?.op ?? op, square: false });
        } else {
            // A shape of clicks keeps the op its first click latched.
            view.lassoDrawing = {
                gesture: LASSO_CLICKS, mode, tool: tool.id, shape: tool.shape,
                points: shape.points, screens: shape.screens,
                op: drawing?.op ?? op
            };
        }
        return;
    }

    if (ground == null) return;
    view.renderer.domElement.setPointerCapture(e.pointerId);
    view.lassoDrawing = {
        gesture: LASSO_DRAG, mode, tool: tool.id, shape: tool.shape, pointer: e.pointerId,
        points: [ground], last: screen,
        start: screen, type: e.pointerType, travelled: false,
        op, shiftUp: !e.shiftKey, square: false,
        // What a sculpt region reads off the press, as a stroke does and for
        // the same reason: one region is laid at one strength with one sense,
        // so a key let go of halfway through the drag does not change what was
        // drawn. `shift` is not among them - on a drag it keeps the box square,
        // which is what it means for every shape the builder draws.
        ctrl: e.ctrlKey === true || e.metaKey === true,
        pressure: e.pressure
    };
}

/**
 * The pointer moving under a lasso drag: a free shape gathers the ground under
 * it every few pixels it travels, and a box or an ellipse is sized to where it
 * is now. Over the sky nothing is gathered.
 */
export function dragLasso(view, e) {
    const drawing = view.lassoDrawing;
    const screen  = { x: e.clientX, y: e.clientY };

    // `shift` held from the press is the add it latched; pressed again once the
    // drag is under way, it keeps a box square and an ellipse round.
    Object.assign(drawing, squareInDrag(drawing, e.shiftKey));

    // A drag is a shape only once it has travelled further than a click may,
    // the rule every press on the canvas keeps: a box a few pixels across is a
    // slip, however far off the camera stands.
    if (!drawing.travelled) {
        if (!travelledPast(drawing.start, screen, drawing.type)) return;
        drawing.travelled = true;
    }

    const ground = pickCanvasPoint(view, screen.x, screen.y);
    if (ground == null) return;

    if (shapeOf(drawing.shape)?.kind === 'ring') {
        if (Math.hypot(screen.x - drawing.last.x, screen.y - drawing.last.y) < LASSO_SAMPLE_PIXELS) return;
        drawing.points.push(ground);
        drawing.last = screen;
    } else {
        drawing.points = [drawing.points[0], ground];
    }
}

/**
 * A shape finished: the region it comes to drawn into the selection by the op
 * its press latched - the selection where there was none, added to it, drawn
 * inside it or cut out of it - and a shape that came to no region, a box a few
 * pixels across or a ring of two points, changes nothing.
 */
export function finishLasso(view, drawn) {
    const { mode, tool, shape, points, op, square = false, ctrl = false, type, pressure } = drawn;

    // A sculpt region is built by the group rather than here: its band and its
    // profile are the tool's own rows, and `sculptRegion` is where the two are
    // written onto the figure the drag spanned.
    if (isSculptTool(mode)) {
        const laid = laySculptRegion(view.builder, points, {
            size: canvasSize(view), ctrl, square, pointer: { type, pressure }
        });
        if (laid) redrawCanvas(view);
        view.syncOverlays();
        return;
    }

    const footprint = shapeFootprint(shape, points, shapeValues(view, mode), { square });
    if (footprint && mode === LASSO_PALETTE_TOOL) {
        drawIntoSelection(view.builder, footprint, op, { tool, size: canvasSize(view) });
    } else if (footprint && isExtrudeTool(mode)) {
        drawExtrudeShape(view.builder, footprint, op, { size: canvasSize(view) });
    }
    view.syncOverlays();
}

/** Lets go of a shape half drawn, keeping nothing of it. */
export function cancelLasso(view) {
    const drawing = view.lassoDrawing;
    if (!drawing) return;
    view.lassoDrawing = null;
    const surface = view.renderer.domElement;
    if (drawing.pointer != null && surface.hasPointerCapture?.(drawing.pointer)) {
        surface.releasePointerCapture(drawing.pointer);
    }
}

// --- The strokes -------------------------------------------------------------

/**
 * A press with a stroke tool - the cover tool or Free Paint: the start of a
 * stroke, at the ground under the press, with the scale a screen pixel spans
 * there - which is what the brush's pixels come to in the world, so the stamp
 * is laid the size it is on the glass. A press over the sky begins nothing. The
 * stroke owns the pointer until it is let go, wherever it wanders, so a stroke
 * dragged over the palette or the dock stays the stroke it began as.
 */
export function strokePress(view, e) {
    const ground = pickCanvasPoint(view, e.clientX, e.clientY);
    if (ground == null) return;

    e.preventDefault();
    const surface = view.renderer.domElement;
    surface.setPointerCapture(e.pointerId);
    const distance = distanceFromCamera(
        view.camera, view.vectors,
        ground.x, ground.y ?? groundAt(view)(ground.x, ground.z), ground.z
    );
    const scale = unitsPerPixel(distance, view.camera.fov, surface.clientHeight);
    const tool = buildModeTool(view.builder);
    view.strokeDrawing = {
        tool,
        // `alt` at the press, read once: with Erase, a stroke that puts back.
        alt: e.altKey === true,
        // And `ctrl` and `shift`, read the same way: with Sculpt, a stroke that
        // works the tool the other way, and one that smooths instead.
        ctrl: e.ctrlKey === true || e.metaKey === true,
        shift: e.shiftKey === true,
        // What the pointer is and how hard it is pressed, for a brush whose
        // strength a pen's pressure scales. Read at the press and not along the
        // drag: one stroke is laid at one strength, because the stroke is one
        // placement with one configuration.
        type: e.pointerType,
        pressure: e.pressure,
        pointer: e.pointerId,
        points: [[ground.x, ground.z]],
        last: { x: e.clientX, y: e.clientY },
        scale,
        // How far the pointer travels between readings, read once at the press
        // as the scale is: a sculpt brush's own `SPACING` in pixels at this
        // scale, and the flat pixel step for the tools that have no spacing
        // row. See `strokeStep`.
        step: strokeStep(buildTool(tool), strokeValues(view.builder) ?? {}, scale)
    };
}

/**
 * The pointer moving under a stroke: the ground under it gathered every `step`
 * pixels it travels, each sample stood on the ground as it is taken, so the
 * stroke on the screen is the stroke that is laid. Over the sky nothing is
 * gathered.
 */
export function dragStroke(view, e) {
    const drawing = view.strokeDrawing;
    const screen  = { x: e.clientX, y: e.clientY };
    if (!gathersStroke(drawing.last, screen, drawing.step)) return;

    const ground = pickCanvasPoint(view, screen.x, screen.y);
    if (ground == null) return;
    drawing.points.push([ground.x, ground.z]);
    drawing.last = screen;
}

/**
 * A stroke let go of: the ground under the release gathered, then the whole
 * laid into the tool's batch with the stamp the brush comes to at the press's
 * scale - the batch begun by it, or grown by it - and the ground drawn again
 * with the batch on it. A stroke the selection cuts all of away lays nothing.
 *
 * `released` is where the pointer was let go, in screen pixels. The drag's step
 * skips over whatever it travelled since the last reading, which is a whole
 * brush radius at the top of a sculpt brush's rows, so the release is gathered
 * here instead - at `gathersRelease`'s own distance, which no step widens, and
 * over the sky not at all. Every stroke tool comes through here, so this is the
 * one place the rule is kept rather than one per tool.
 */
export function finishStroke(view, drawn, released) {
    if (drawn.tool !== buildModeTool(view.builder)) return;
    if (released && gathersRelease(drawn.last, released)) {
        const end = pickCanvasPoint(view, released.x, released.y);
        if (end != null) drawn.points.push([end.x, end.z]);
    }
    const stamp = strokeStamp(buildTool(drawn.tool), strokeValues(view.builder), drawn.scale);
    if (!layStroke(view.builder, drawn.points, stamp, {
        size: canvasSize(view), alt: drawn.alt, ctrl: drawn.ctrl, shift: drawn.shift,
        pointer: { type: drawn.type, pressure: drawn.pressure }
    })) return;
    redrawCanvas(view);
    view.syncOverlays();
}

/** Lets go of a stroke half drawn, laying nothing of it. */
export function cancelStroke(view) {
    const drawing = view.strokeDrawing;
    if (!drawing) return;
    view.strokeDrawing = null;
    const surface = view.renderer.domElement;
    if (surface.hasPointerCapture?.(drawing.pointer)) surface.releasePointerCapture(drawing.pointer);
}

/**
 * The holder a stroke tool's panel is stepped through, made when the tool is
 * chosen and kept while it is live - across strokes and batches alike, since
 * one panel carries from each batch to the next - and made again when something
 * other than the panel changes what it holds: the eye dropper's colour, or
 * `DEFAULT`'s brush.
 */
export function currentStrokeHolder(view) {
    const tool = buildModeTool(view.builder);
    if (!isStrokeTool(tool)) {
        view.strokeHolder = null;
        return null;
    }
    if (view.strokeHolder?.tool !== tool) {
        view.strokeHolder = { tool, ...strokeHolderFor(view.builder, tool) };
    }
    return view.strokeHolder;
}

// --- The two presses that read the ground rather than drag it ------------------

/**
 * A click on an extrusion at its surfaces: the panel pointed at the surface
 * under it - the top or the wall, read off the footprint's weight there as the
 * element paints them - or, off the extrusion, at both again.
 */
export function surfacePress(view, e) {
    const footprint = buildDraft(view.builder)?.footprint;
    if (footprint == null) return;
    e.preventDefault();
    const point = pickCanvasPoint(view, e.clientX, e.clientY);
    const weight = point ? footprintWeight(footprint, point.x, point.z, canvasSize(view)) : 0;
    if (!chooseExtrudeSurface(view.builder, surfaceAt(weight))) return;
    view.draftHolder = null;
    view.syncOverlays();
}

/**
 * A click with a picker armed: what is under it taken off the ground - the
 * colour for Free Paint's and an extrusion's surface's, the height for
 * Flatten's level - written onto the brush and onto whatever is in hand, and
 * the picker put down. A click over the sky takes nothing and leaves it armed.
 *
 * Flatten's takes the height the pick already carries rather than asking the
 * terrain again: a ground pick is solved cell by cell against the canvas's own
 * grid and answers the point it met, height and all, so the figure is the
 * ground the pointer was over to the unit.
 */
export function dropperAt(view, e) {
    const point = pickCanvasPoint(view, e.clientX, e.clientY);
    const level = levelPickArmed(view.builder);
    const rgb = point && !level ? terrainOf(view)?.getGroundColorAt(point.x, point.z) : null;
    if (point == null || (!level && rgb == null)) return;

    e.preventDefault();
    const pending = draftPending(view.builder);
    if (!(level ? takeLevelPick(view.builder, point.y) : takeEyeDropperColor(view.builder, rgb))) return;
    view.strokeHolder = null;
    view.draftHolder = null;
    if (pending) redrawCanvas(view);
    view.renderer.domElement.style.cursor = canvasCursor(view);
    view.syncOverlays();
}

/**
 * Now, in milliseconds, from whatever clock there is - the browser's own where
 * there is one, and the plain one where there is not.
 */
function clock() {
    return globalThis.performance?.now?.() ?? Date.now();
}
