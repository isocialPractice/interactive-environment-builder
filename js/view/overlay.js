/**
 * The overlay - what is drawn over the canvas rather than into it: the
 * outlines, the gumball, the marquee, the brush under the pointer, the shape
 * being drawn, the snapping grid and the start point.
 *
 * `js/build-overlay.js` says what each of those *is*, as runs of points on the
 * ground; this stands each run on the ground under it, projects it through the
 * camera the frame was drawn from, and strokes it onto a canvas element over
 * the scene. Nothing is drawn into the world, so a frame of it costs no ground.
 */

import {
    buildModeDrawing, buildModeTool, buildDraft, pickedIndex, confirmOpen, cameraHeld,
    deselectPopup, eyeDropperArmed, extrudeStage, extrudeRegion, extrudeSurface,
    buildStartPoint, buildStripTemplate, stripCard, buildCityPrefab, cityPlacement,
    buildLassoTool, lassoValues, buildExtrudeTool, extrudeValues, buildSculptTool,
    sculptValues, sculptGestureLive, strokeValues, manySelected, selectedPlacements,
    buildSnap, extrudeDrawing
} from '../build-mode.js';
import {
    isExtrudeTool, isPaintTool, isEraseTool, isSculptTool, isStrokeTool,
    insertsTemplate, insertsCity, placesStartPoint, strokeStamp
} from '../build-tools.js';
import {
    placementOutline, projectOutline, strokeOutline, strokeGumball, snapGridRuns, snapGridStep,
    SNAP_GRID_LINES, HOVER_OUTLINE, CHOSEN_OUTLINE, footprintLoop, subdividePath, canvasPieces,
    projectPath, strokePaths, SELECTION_OUTLINE, DRAWING_OUTLINE, PATH_STEP, regionEdges,
    contoured, stampOutline, strokeRibbon, fillRegion, paintTrailColour, COVER_TRAIL, ERASE_TRAIL,
    sculptTrailColour, brushRingLoops, EXTRUDE_REGION, EXTRUDE_PENDING, EXTRUDE_FILL,
    EXTRUDE_PRISM, surfaceEdges, strokeStartPoint, SNAPPED_OUTLINE, strokeMarquee
} from '../build-overlay.js';
import {
    boundHandles, gumballCentre, gumballLayout, GUMBALL_AXES,
    selectionHandles, selectionCentre
} from '../gumball.js';
import { screenRect } from '../build-select.js';
import { EXTRUDE_DRAWING, EXTRUDE_EXTRUDING, extrudeTool } from '../extrude.js';
import { shape as shapeOf, shapeFootprint } from '../shapes.js';
import { lassoTool, LASSO_CLICKS, LASSO_DRAG } from '../lasso.js';
import { flattenPath, footprintWeight } from '../environment/footprints.js';
import { sculptRings, SCULPT_REGION_GESTURE } from '../environment/sculpt.js';
import { groupStrips, groupLots, groupReach, keepStripOnCanvas, arrivalHeading } from '../templates.js';
import { objectFootprint } from '../objects.js';
import { startKnobPoint, startDiscLoop } from '../start-point.js';
import { unitsPerPixel, viewBearing } from '../build-camera.js';
import { exploring } from '../explore.js';
import { drawHostTool } from './host-tools.js';
import { screenPoint, projector, distanceFromCamera } from './projection.js';
import { pickCanvasPoint, snapSteps } from './canvas.js';
import { canvasSize, groundAt, LASSO_PALETTE_TOOL } from './session.js';

/**
 * Draws the outlines over the canvas for the frame just rendered.
 *
 * Each is traced once round its reach and stood on the ground under it here,
 * through the camera the frame was drawn from, so it lies over the terrain
 * however the view has moved.
 *
 * Off a canvas, and while the game is taking a picture of its world, the layer
 * is cleared once and left alone: a picture is the world with nothing over it.
 */
export function drawBuildOverlay(view) {
    const layer = view.elements.buildOverlay;
    const ctx   = view.overlayContext;
    if (!ctx) return;

    // Off a canvas, while the game is taking a picture, and while explore has
    // the canvas: in explore there is no selection, no draft and no gumball to
    // outline, and a world being looked at is a world with nothing over it.
    if (!buildModeDrawing(view.builder) || view.hidden() || exploring(view.explore)) {
        if (view.overlayDrawn) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, layer.width, layer.height);
            view.overlayDrawn = false;
        }
        return;
    }

    // Drawn at the screen's own density, so a line is as sharp as the ground
    // under it.
    const ratio  = view.win.devicePixelRatio || 1;
    const width  = layer.clientWidth;
    const height = layer.clientHeight;
    const across = Math.round(width * ratio);
    const down   = Math.round(height * ratio);
    if (layer.width !== across || layer.height !== down) {
        layer.width = across;
        layer.height = down;
    }

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    view.overlayDrawn = true;

    // The snapping grid, under everything: where a snapped move would put what
    // is being dragged. Drawn round the pointer rather than over the canvas, so
    // it is a guide at the size the grid actually is - see `snapGridRuns`. A
    // touch has no pointer to draw it round.
    drawSnapGrid(view, ctx, width, height);

    // The selection, whatever tool is live - it outlives the one that drew it -
    // and the shape the lasso is drawing, under everything else. In Extrude the
    // selection is what will be lifted rather than a clip, so it is drawn solid
    // red, and once shapes are drawn into it the region they come to is filled
    // red under a red dashed edge instead.
    const selection = view.builder.selection;
    const extruding = isExtrudeTool(buildModeTool(view.builder));
    const stage = extrudeStage(view.builder);
    const pending = extruding && stage === EXTRUDE_DRAWING && buildDraft(view.builder) != null;
    if (selection && !(extruding && buildDraft(view.builder) != null)) {
        const edge = contoured(selection)
            ? screenRuns(view, selectionEdges(view, selection), width, height)
            : screenRegion(view, footprintLoop(selection), true, width, height);
        strokePaths(ctx, edge, extruding ? EXTRUDE_REGION : SELECTION_OUTLINE);
    }
    if (pending) {
        const runs = screenRuns(view, selectionEdges(view, extrudeRegion(view.builder)), width, height);
        fillRegion(ctx, runs, EXTRUDE_FILL);
        strokePaths(ctx, runs, EXTRUDE_PENDING);
    }
    const drawing = lassoDrawingPath(view);
    if (drawing) strokePaths(ctx, screenRegion(view, drawing.points, drawing.closed, width, height), DRAWING_OUTLINE);

    // A stroke as far as it has gone, as the region it will cover - worked out
    // on the ground in world units, so it is as wide on the screen as the
    // stroke laid will be - in the cover trail's blue, or the paint's own
    // colour; and the brush a press would lay with, following a pointer that
    // can hover - so it is seen before it is pressed, and not over a handle,
    // where a press would take the handle instead, nor with the eye dropper
    // armed, where a press takes a colour, nor with the popup open, where a
    // press shuts it.
    const live  = buildModeTool(view.builder);
    const brush = isStrokeTool(live) ? strokeValues(view.builder) : null;
    if (brush && view.strokeDrawing) {
        const stamp = strokeStamp(view.tools.row(live), brush, view.strokeDrawing.scale);
        const runs  = strokeRibbon({ points: view.strokeDrawing.points, stamp })
            .flatMap(loop => screenRegion(view, loop, true, width, height));
        fillRegion(ctx, runs, strokeTrailColour(live, brush, view.strokeDrawing));
    }
    const pointer = view.canvasPointer;
    if (brush && pointer && pointer.type !== 'touch' && !confirmOpen(view.builder) && !eyeDropperArmed(view.builder)
        && !cameraHeld(view.builder) && deselectPopup(view.builder) == null
        && view.gumballHover == null && view.gumballDrag == null) {
        // Sculpt's brush is a radius on the ground rather than a stamp on the
        // glass, so its two rings are drawn where the pointer stands on the
        // ground and projected like any outline - the reach, and where the
        // falloff starts. A pointer over the sky stands nowhere and draws
        // neither.
        //
        // A region tool has no brush to draw: its reach is the region the drag
        // spans, and the shape being dragged is the feedback. Drawing the rings
        // there would read a radius off a panel that has no radius row and put
        // an 80 unit circle under the pointer, which is what `sculptRings`
        // answers a figure that is no number.
        if (isSculptTool(live) && sculptGestureLive(view.builder) !== SCULPT_REGION_GESTURE) {
            const ground = pickCanvasPoint(view, pointer.x, pointer.y);
            for (const loop of brushRingLoops(ground, sculptRings(brush.radius))) {
                strokePaths(ctx, screenRegion(view, loop, true, width, height), DRAWING_OUTLINE);
            }
        } else {
            const tip = isPaintTool(live)
                ? stampOutline(pointer.x, pointer.y, brush.size, brush.size, brush.tip === 'square' ? 0 : brush.size / 2)
                : stampOutline(pointer.x, pointer.y, brush.buildWidth, brush.buildHeight, brush.cornerRadius);
            strokePaths(ctx, [tip], DRAWING_OUTLINE);
        }
    }

    // The template the strip tool carries, outlined on the ground where a click
    // would put it - the field is written once, on the click.
    if (insertsTemplate(buildModeTool(view.builder)) && !confirmOpen(view.builder) && !cameraHeld(view.builder)
        && view.gumballHover == null && view.gumballDrag == null) {
        for (const loop of insertPreview(view) ?? []) {
            strokePaths(ctx, screenRegion(view, loop, true, width, height), DRAWING_OUTLINE);
        }
    }

    // The card Insert City carries, outlined where a click would put it - green
    // where a road would snap to the open end it meets.
    if (insertsCity(live) && !confirmOpen(view.builder) && !cameraHeld(view.builder)
        && view.gumballHover == null && view.gumballDrag == null) {
        const preview = cityPreview(view);
        if (preview) {
            strokePaths(ctx, screenRegion(view, preview.loop, true, width, height),
                preview.snapped ? SNAPPED_OUTLINE : DRAWING_OUTLINE);
        }
    }

    const picked  = pickedIndex(view.builder);
    const hovered = view.hovered != null && view.hovered !== picked ? view.builder.placements[view.hovered] : null;
    const chosen  = buildDraft(view.builder);

    // Every placement selected together, each outlined in the selection's blue.
    // The pick's own outline is `chosen` below, and the two never both hold: a
    // selection of one *is* the pick.
    const many = manySelected(view.builder) ? selectedPlacements(view.builder) : null;
    if (many) {
        for (const placement of many) {
            strokeOutline(ctx, screenOutline(view, placement, width, height), CHOSEN_OUTLINE);
        }
    }

    if (hovered) strokeOutline(ctx, screenOutline(view, hovered, width, height), HOVER_OUTLINE);
    if (chosen && !pending) strokeOutline(ctx, screenOutline(view, chosen, width, height), CHOSEN_OUTLINE);
    if (view.gumballDrag?.preview) drawPrism(view, ctx, chosen, width, height);

    // At an extrusion's surfaces, the one a click pointed the panel at, edged in
    // Extrude's red: the top round its rim, the wall at its foot and its head.
    const surface = extruding ? extrudeSurface(view.builder) : null;
    if (surface && chosen?.footprint) {
        strokePaths(ctx, screenRuns(view, surfaceRuns(view, chosen.footprint, surface), width, height), EXTRUDE_REGION);
    }

    // The gumball on the edit in hand, laid out for this frame's camera and
    // kept so a press can be hit-tested against what is on the screen -
    // Extrude's only while it is extruding: while drawing there is nothing
    // lifted to take hold of, and its surfaces are chosen without it.
    const held = chosen && (!extruding || buildDraft(view.builder) == null
        || stage === EXTRUDE_EXTRUDING || view.builder.draft?.replaces != null);
    view.gumball = many
        ? gumballAt(view, selectionCentre(many), selectionHandles(), width, height)
        : held ? gumballFor(view, chosen, width, height) : null;
    if (view.gumball) strokeGumball(ctx, view.gumball, view.gumballDrag?.handle ?? view.gumballHover);

    // What a game's own tool asked to be drawn, if the live tool is one and it
    // has a `draw` handler. Over the builder's own shapes and under the
    // marquee, which is on the screen rather than on the ground.
    //
    // The handler is called here, once a frame, and what it put on the overlay
    // is drawn at once and cleared by the next frame - so a shape from last
    // frame can never be left on the glass, and a tool cannot draw anything the
    // builder did not ask it for this frame. See `js/view/host-tools.js`.
    drawHostShapes(view, ctx, width, height);

    // The marquee last, over everything: it is a gesture on the screen rather
    // than anything on the ground, and what it is being drawn over is what it
    // is selecting.
    strokeMarquee(ctx, marqueeRect(view));

    // The start point, whatever tool is live: a green disc on the ground and an
    // arrow out along its heading - with, while the vehicle tool is live and
    // nothing is asked, the knob that turns it, kept so a press can be
    // hit-tested against it.
    view.startKnob = null;
    const start = buildStartPoint(view.builder);
    const layout = start ? startLayout(view, start, width, height) : null;
    if (layout) {
        const knob = placesStartPoint(live, view.tools?.rows) && !confirmOpen(view.builder) && layout.knob != null;
        strokeStartPoint(ctx, layout, { knob, lit: view.startTurning != null });
        if (knob) view.startKnob = layout.knob;
    }
}

/**
 * The shapes a game's own tool asked for, each drawn as the builder's own
 * shape of that kind.
 *
 * Five kinds and no more, and that is the whole of what a host's tool may put
 * on the glass: an outline round a placement, a region of the ground, a line, a
 * label and a ghost of something about to be placed. A host hands shapes and
 * never a canvas context, so a tool cannot draw outside the overlay, cannot
 * leave anything behind and cannot reach the page - which is the same reason
 * its panel is rows of data rather than markup.
 *
 * A shape whose figures are wrong is skipped rather than throwing: this runs
 * inside the frame, and a frame that threw would take the whole canvas down
 * over a label at a point that was not a point.
 */
function drawHostShapes(view, ctx, width, height) {
    for (const shape of drawHostTool(view)) {
        try {
            if (shape.kind === 'outline' || shape.kind === 'ghost') {
                const drawn = screenOutline(view, shape.placement, width, height);
                strokeOutline(ctx, drawn, shape.kind === 'ghost' ? DRAWING_OUTLINE : CHOSEN_OUTLINE);
                continue;
            }
            if (shape.kind === 'footprint') {
                const runs = screenRegion(view, footprintLoop(shape.footprint), true, width, height);
                strokePaths(ctx, runs, DRAWING_OUTLINE);
                continue;
            }
            if (shape.kind === 'line') {
                strokePaths(ctx, screenRegion(view, [
                    [shape.from.x, shape.from.z], [shape.to.x, shape.to.z]
                ], false, width, height), DRAWING_OUTLINE);
                continue;
            }
            if (shape.kind === 'label') {
                const spot = screenRegion(view, [[shape.at.x, shape.at.z]], false, width, height)[0]?.[0];
                if (spot) strokeLabel(ctx, spot, shape.text);
            }
        } catch {
            // A shape the view could not place is a shape not drawn, and the
            // frame goes on. The tool is not stopped for it: nothing was
            // changed, so there is nothing to undo and nothing to tell.
        }
    }
}

/** A tool's own words at a point of the ground, in the drawing outline's colour. */
function strokeLabel(ctx, at, text) {
    if (text === '') return;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.strokeText(text, at.x, at.y - 6);
    ctx.fillStyle = DRAWING_OUTLINE.colour;
    ctx.fillText(text, at.x, at.y - 6);
}

/**
 * A placement's gumball as it falls on a screen `width` by `height`: its centre
 * stood on the ground under it and projected, and its three axes projected from
 * there, so it is drawn lying in the scene - with only the handles bound to
 * something the placement owns.
 */
export function gumballFor(view, placement, width, height) {
    return gumballAt(view, gumballCentre(placement), boundHandles(placement), width, height);
}

/**
 * A gumball of the given handles standing at a point of the canvas, as it falls
 * on a screen `width` by `height`: the point stood on the ground under it and
 * projected, and its three axes projected from there, so the widget is drawn
 * lying in the scene. Null for no point, no handles, or a point the camera
 * cannot see.
 *
 * It is the one layout a gumball is drawn from, whether it stands on one
 * placement or on the middle of a selection of several.
 */
export function gumballAt(view, centre, handles, width, height) {
    if (centre == null || handles.length === 0) return null;

    const y = groundAt(view)(centre.x, centre.z);
    const onScreen = (x, h, z) => screenPoint(view.camera, view.vectors, x, h, z, width, height);

    const middle = onScreen(centre.x, y, centre.z);
    if (middle == null) return null;

    // A short step along each axis, scaled to how far off the camera is, gives
    // the direction and the foreshortening the axis is drawn with.
    const reach = Math.max(distanceFromCamera(view.camera, view.vectors, centre.x, y, centre.z) * 0.02, 1);
    const axes = {};
    for (const [name, direction] of Object.entries(GUMBALL_AXES)) {
        const end = onScreen(centre.x + direction.x * reach, y + direction.y * reach, centre.z + direction.z * reach);
        axes[name] = end ? { x: end.x - middle.x, y: end.y - middle.y } : { x: 0, y: 0 };
    }

    return gumballLayout(middle, axes, handles);
}

/**
 * The colour a stroke being drawn is shown in: Free Paint's own, the cover
 * trail's blue, or for Erase the take's red - or with `alt` held at the press
 * the green of what is put back.
 */
export function strokeTrailColour(tool, brush, drawing) {
    if (isPaintTool(tool)) return paintTrailColour(brush.color, brush.opacity);
    if (isEraseTool(tool)) return drawing.alt ? ERASE_TRAIL.restore : ERASE_TRAIL.colour;
    if (isSculptTool(tool)) return sculptTrailColour(drawing);
    return COVER_TRAIL.colour;
}

/**
 * An extrusion being pulled up, as the overlay previews it: its outline on the
 * ground, the same outline at the height the drag has reached, and the corners
 * joining them - the ground is written once, on release, since a drag that drew
 * a canvas on every move is the one place here the cost would show. The top is
 * where the lifted region stood when the drag began, moved by however far the
 * height has moved since, so the preview is exact rather than approximate.
 */
export function drawPrism(view, ctx, placement, width, height) {
    const drag = view.gumballDrag;
    if (placement == null || drag == null || !Number.isFinite(drag.top)) return;
    const top = drag.top + (Number(placement.config?.height) || 0) - drag.lifted;

    const segments = outlineOf(view, placement);
    const project = projector(view.camera, view.vectors, width, height);
    const base = projectOutline(segments, groundAt(view), project);
    const raised = projectOutline(segments, () => top, project);
    strokeOutline(ctx, base, EXTRUDE_PRISM);
    strokeOutline(ctx, raised, EXTRUDE_PRISM);

    // A corner every so often up the side, so the two outlines read as one
    // solid rather than as two loops.
    const every = Math.max(1, Math.floor(segments.length / 12));
    const sides = [];
    for (let i = 0; i < segments.length; i += every) {
        const [x, z] = segments[i];
        const foot = project(x, groundAt(view)(x, z), z);
        const head = project(x, top, z);
        if (foot && head) sides.push([foot, head]);
    }
    strokePaths(ctx, sides, EXTRUDE_PRISM);
}

/** A placement's outline as it falls on a screen `width` by `height`. */
export function screenOutline(view, placement, width, height) {
    return projectOutline(
        outlineOf(view, placement),
        groundAt(view),
        projector(view.camera, view.vectors, width, height)
    );
}

/**
 * A placement's outline on the canvas, traced the first time it is asked for
 * and kept by what it is the outline of - a value stepped on the panel is a
 * different placement, traced again, and a placement the pointer passes back
 * over is the one traced before.
 */
export function outlineOf(view, placement) {
    const size = canvasSize(view);
    const key  = `${size}:${JSON.stringify(placement)}`;
    let segments = view.outlines.get(key);
    if (!segments) {
        // A session stepping a value through its range traces a new outline at
        // every step, and none of the old ones is wanted again.
        if (view.outlines.size >= 32) view.outlines.clear();
        segments = placementOutline(placement, size);
        view.outlines.set(key, segments);
    }
    return segments;
}

/**
 * The start point as it falls on a screen `width` by `height`: its centre and
 * the ring of its disc stood on the ground and projected, and the knob at the
 * end of its heading arrow - each sized to how far off the camera is, so it
 * reads the same at every zoom. Null when the camera cannot see its centre.
 */
export function startLayout(view, start, width, height) {
    const onScreen = (x, z) =>
        screenPoint(view.camera, view.vectors, x, groundAt(view)(x, z), z, width, height);

    const centre = onScreen(start.at[0], start.at[1]);
    if (centre == null) return null;
    const y = groundAt(view)(start.at[0], start.at[1]);
    const radius = Math.max(distanceFromCamera(view.camera, view.vectors, start.at[0], y, start.at[1]) * 0.025, 20);
    const tip = startKnobPoint(start, radius * 2.6);
    return {
        centre,
        disc: startDiscLoop(start, radius).map(([x, z]) => onScreen(x, z)).filter(Boolean),
        knob: onScreen(tip.x, tip.z)
    };
}

/**
 * The template the strip tool is armed with, as it would land under a pointer
 * that can hover - lined up with the view, held on the canvas - as the outlines
 * of its strips, on the canvas's frame. Null with no card chosen, or over the
 * sky.
 */
export function insertPreview(view) {
    const id = buildStripTemplate(view.builder);
    const pointer = view.canvasPointer;
    if (id == null || pointer == null || pointer.type === 'touch') return null;

    const ground = pickCanvasPoint(view, pointer.x, pointer.y);
    if (ground == null) return null;

    const size = canvasSize(view);
    const placed = stripCard(view.builder, id, [ground.x, ground.z], arrivalHeading(viewBearing(view.buildCamera)));
    if (placed == null) return null;
    placed.config.at = keepStripOnCanvas(placed.config.at, groupReach(placed), size);
    return [...groupStrips(placed, size), ...groupLots(placed, size)].map(strip => footprintLoop(strip));
}

/**
 * The card Insert City is armed with, as a click would place it under a pointer
 * that can hover: its footprint on the canvas's frame, and whether a road would
 * be snapped there. Null with no card armed, or over the sky.
 */
export function cityPreview(view) {
    const pointer = view.canvasPointer;
    if (buildCityPrefab(view.builder) == null || pointer == null || pointer.type === 'touch') return null;
    const ground = pickCanvasPoint(view, pointer.x, pointer.y);
    if (ground == null) return null;
    const placed = cityPlacement(view.builder, ground, arrivalHeading(viewBearing(view.buildCamera)), {
        size: canvasSize(view), free: pointer.shift === true
    });
    return placed ? { loop: footprintLoop(objectFootprint(placed.placement)), snapped: placed.snapped } : null;
}

/**
 * The shape being drawn as a run of canvas points, closed or not: a free shape
 * as far as it has gone, a box or an ellipse as the region it would make if let
 * go of now, and a click per vertex as its points with a last leg out to the
 * ground under the pointer.
 */
export function lassoDrawingPath(view) {
    const drawing = view.lassoDrawing;
    if (!drawing) return null;
    const tool = shapeOf(drawing.shape);
    const points = drawing.points.map(p => [p.x, p.z]);

    if (drawing.gesture === LASSO_DRAG && tool?.kind !== 'ring') {
        const region = shapeFootprint(drawing.shape, drawing.points, shapeValues(view, drawing.mode), { square: drawing.square });
        return region ? { points: footprintLoop(region), closed: true } : { points, closed: false };
    }

    // Out to the pointer, unless the pointer is panning the view.
    if (drawing.gesture === LASSO_CLICKS && view.canvasPointer && !cameraHeld(view.builder)) {
        const ground = pickCanvasPoint(view, view.canvasPointer.x, view.canvasPointer.y);
        if (ground) points.push([ground.x, ground.z]);
    }

    // A curve is drawn as the curve it will be, through its points and out to
    // the pointer, left open until it is closed.
    if (tool?.kind === 'path' && points.length >= 3) {
        return { points: flattenPath({ kind: 'path', points, closed: false }), closed: false };
    }
    return { points, closed: false };
}

/**
 * The fields of the shape a mode draws with: the lasso's chosen tool's, or
 * Extrude's chosen shape's.
 *
 * A sculpt region tool has none, and that is the whole reason its row offers
 * four shapes rather than ten - see `SCULPT_REGION_SHAPES`. An empty set of
 * fields is what leaves every figure `shapeFootprint` would read standing at
 * its declaration, which for those four is nothing at all.
 */
export function shapeValues(view, mode) {
    if (isSculptTool(mode)) return {};
    return isExtrudeTool(mode) ? extrudeValues(view.builder) : lassoValues(view.builder);
}

/**
 * The shape tool the live tool draws with: the lasso's chosen tool, or
 * Extrude's chosen shape while it is drawing - the one vocabulary, see
 * `js/shapes.js`, offered by two modes that differ only in what is done with
 * the region drawn. Null for any other tool.
 */
export function liveShapeTool(view) {
    const tool = buildModeTool(view.builder);
    if (tool === LASSO_PALETTE_TOOL) return lassoTool(buildLassoTool(view.builder));
    if (extrudeDrawing(view.builder)) return extrudeTool(buildExtrudeTool(view.builder));
    if (sculptGestureLive(view.builder) === SCULPT_REGION_GESTURE) {
        // A sculpt region tool is its own third mode here: the shape is the one
        // on its `SHAPE` row rather than one of a sub-palette's tiles, and the
        // tool's id is the sculpt tool's, which is what `finishLasso` reads to
        // know whose region it is.
        const chosen = buildSculptTool(view.builder);
        const shape = sculptValues(view.builder, chosen).shape;
        return { ...(shapeOf(shape) ?? {}), id: chosen, shape };
    }
    return null;
}

/**
 * A combined selection's edge, traced from its weight the first time it is
 * asked for and kept for as long as the selection is that one - a trace is a
 * few hundredths of a second, and a frame comes many times a second.
 */
export function selectionEdges(view, selection) {
    const key = `${canvasSize(view)}:${JSON.stringify(selection)}`;
    if (view.selectionTrace?.key !== key) {
        view.selectionTrace = { key, runs: regionEdges(selection, canvasSize(view)) };
    }
    return view.selectionTrace.runs;
}

/** An extrusion's surface's edge, traced once for its footprint and kept, as a selection's is. */
export function surfaceRuns(view, footprint, surface) {
    const key = `${canvasSize(view)}:${surface}:${JSON.stringify(footprint)}`;
    if (view.surfaceTrace?.key !== key) {
        view.surfaceTrace = { key, runs: surfaceEdges(footprint, surface, canvasSize(view)) };
    }
    return view.surfaceTrace.runs;
}

/**
 * The snapping grid, where the grid snap is switched on and there is a pointer
 * over the canvas to draw it round. The ground under the pointer is read once,
 * as every other preview over the canvas reads it.
 */
export function drawSnapGrid(view, ctx, width, height) {
    const pointer = view.canvasPointer;
    if (!buildSnap(view.builder).grid || pointer == null || pointer.type === 'touch') return;
    if (confirmOpen(view.builder) || deselectPopup(view.builder) != null) return;

    const ground = pickCanvasPoint(view, pointer.x, pointer.y);
    if (ground == null) return;

    // Drawn at the step the view can show rather than at the step a drag snaps
    // to - see `snapGridStep`. Both are the same close in.
    const across = unitsPerPixel(view.buildCamera.distance, view.camera.fov, height);
    const runs = snapGridRuns(ground, snapGridStep(snapSteps(view).grid, across));
    if (runs.length === 0) return;
    strokePaths(ctx, screenRuns(view, runs, width, height), SNAP_GRID_LINES);
}

/** A run of canvas points as it falls on a screen `width` by `height`, wherever on the canvas it repeats. */
export function screenRegion(view, points, closed, width, height) {
    return screenRuns(view, canvasPieces(subdividePath(points, PATH_STEP, closed), canvasSize(view)), width, height);
}

/** Runs of canvas points already on the canvas, each stood on the ground and projected. */
export function screenRuns(view, runs, width, height) {
    const project = projector(view.camera, view.vectors, width, height);
    const heightAt = groundAt(view);
    return runs.flatMap(run => projectPath(run, heightAt, project));
}

/** The marquee as the overlay draws it, or null while none has travelled far enough to be one. */
export function marqueeRect(view) {
    if (!view.marquee?.travelled) return null;
    return screenRect(view.marquee.start, view.marquee.at);
}

/** Whether the selection a weight describes covers a point of the ground. */
export function selectionCovers(view, selection, point) {
    return point != null && footprintWeight(selection, point.x, point.z, canvasSize(view)) > 0;
}
