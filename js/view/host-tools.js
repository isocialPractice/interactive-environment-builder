/**
 * The half of a host tool's context that reaches the screen, and the calls the
 * pointer, the keys and the overlay make into a game's own handlers.
 *
 * `js/host-tools.js` is the pure half: the step, the reads, the four changes
 * and the catch. Three things on a context cannot be there, because each of
 * them is the screen:
 *
 * - **the pointer**, which is a ray read against the ground;
 * - **the overlay**, which is shapes drawn over the canvas while a gesture is
 *   live and gone again the moment it ends;
 * - **the camera**, which is where the view stands and how many world units one
 *   pixel of the glass covers.
 *
 * This fills those three in, and nothing else: every rule a context enforces is
 * one layer down, where it can be driven with no browser at all.
 *
 * **What a host's tool is handed is what the builder hands its own tools**, and
 * no more: the left button's press, drag and release, the pointer's movement,
 * and the keys nothing else reads. The camera's presses, the popup on a right
 * click, the hold that reaches Select and Escape are read before any of it, in
 * `onCanvasPress` and `js/view/keys.js`, and are never a tool's to take - see
 * the one press, one meaning case in `test/navigation.test.js`, which Phase 16
 * wrote and this phase runs again with two host tools defined.
 */

import { toolContext, runHostHandler, askHostHandler } from '../host-tools.js';
import {
    buildModeTool, buildModeDrawing, confirmOpen, sessionTools, setFileStatus, buildDraft, pickedIndex,
    buildSnapSteps
} from '../build-mode.js';
import { unitsPerPixel, frameBuildCamera } from '../build-camera.js';
import { builderSnapSizes } from '../builder-settings.js';
import { canvasSize, terrainOf } from './session.js';
import { pickCanvasPoint } from './canvas.js';

/** True while the live tool is one a game defined, which is when any of this runs. */
export function hostToolLive(view) {
    const id = buildModeTool(view.builder);
    return id != null && view.tools.isHost(id) && Object.keys(view.tools.handlers(id)).length > 0;
}

/**
 * The context for this frame or this press.
 *
 * Built fresh each time rather than kept, because every read on it is a getter
 * over the session: a context held from one press to the next would be a
 * context whose pointer was last press's.
 */
export function hostContext(view, event = null) {
    const id = buildModeTool(view.builder);
    const size = canvasSize(view);

    return toolContext(view.builder, id, {
        size,
        // Which of the tool's own answers was pressed, where the call came from
        // the panel rather than from the pointer - `{ section, action }`.
        answered: event?.hostAction ?? null,
        pointer: pointerFor(view, event?.hostAction ? null : event),
        overlay: overlayFor(view),
        camera: cameraFor(view),
        status: (text) => setFileStatus(view.builder, text == null ? '' : String(text)),
        emit: view.emit
    });
}

/**
 * Where the pointer is: the point of ground under it, that point snapped to the
 * grid where snapping is on, the committed placement under it, and the
 * modifiers held.
 *
 * `at` is null over the sky, which is a real answer and not a missing one: a
 * tool asked to place something where there is no ground should place nothing,
 * and the demo's own tools both check it.
 */
export function pointerFor(view, event = null) {
    const where = event ?? view.canvasPointer;
    const at = where != null && Number.isFinite(where.clientX)
        ? pickCanvasPoint(view, where.clientX, where.clientY)
        : null;
    const { grid } = buildSnapSteps(view.builder, builderSnapSizes(view.builderSettings));

    return Object.freeze({
        at: at == null ? null : Object.freeze({ x: at.x, y: at.y, z: at.z }),
        // The same grid the gumball's drags snap to, so a tool that places on
        // the snapped point lands where a dragged placement would.
        snapped: at == null ? null : Object.freeze({
            x: grid > 0 ? Math.round(at.x / grid) * grid : at.x,
            y: at.y,
            z: grid > 0 ? Math.round(at.z / grid) * grid : at.z
        }),
        // The committed placement under the pointer, as its index and as
        // itself: the same answer Select outlines lightly, worked out once a
        // frame by the canvas rather than again here.
        over: view.hovered != null ? Object.freeze({ at: view.hovered, placement: view.builder.placements[view.hovered] }) : null,
        screen: where == null ? null : Object.freeze({ x: where.clientX, y: where.clientY }),
        modifiers: Object.freeze({
            shift: where?.shiftKey === true,
            ctrl: where?.ctrlKey === true || where?.metaKey === true,
            alt: where?.altKey === true
        })
    });
}

/**
 * What a tool draws while a gesture is live: shapes written onto the session,
 * which `drawBuildOverlay` draws over the canvas and clears with everything
 * else the next frame.
 *
 * A host hands shapes and never markup or a canvas context. So a tool cannot
 * draw outside the overlay, cannot leave anything behind, and cannot put a
 * script on the page - the same reason its panel is rows of data.
 */
export function overlayFor(view) {
    const shapes = () => (view.hostShapes ??= []);
    const add = (shape) => { shapes().push(Object.freeze(shape)); return true; };

    return Object.freeze({
        /** An outline round a placement, as Select traces one. */
        outline: (placement) => add({ kind: 'outline', placement }),
        /** A region on the ground, as a footprint. */
        footprint: (footprint, colour = null) => add({ kind: 'footprint', footprint, colour }),
        /** A line between two points of the ground. */
        line: (from, to, colour = null) => add({ kind: 'line', from, to, colour }),
        /** Words at a point of the ground. */
        label: (at, text) => add({ kind: 'label', at, text: String(text ?? '') }),
        /** A placement about to be placed, drawn as the preview the insert tools draw. */
        ghost: (placement) => add({ kind: 'ghost', placement }),
        /** Everything this tool drew, gone. */
        clear: () => { view.hostShapes = []; return true; }
    });
}

/** Where the view stands, as far as a tool needs it. */
export function cameraFor(view) {
    return Object.freeze({
        /** How many world units one pixel of the glass covers, at the ground. */
        get unitsPerPixel() {
            const height = view.elements?.buildOverlay?.clientHeight ?? 0;
            return height > 0 && view.buildCamera != null
                ? unitsPerPixel(view.buildCamera.distance, view.camera.fov, height)
                : 1;
        },
        /** The view brought round to a placement, with the angles left as they are. */
        frame: (bounds) => {
            if (view.buildCamera == null || bounds == null) return false;
            view.buildCamera = frameBuildCamera(view.buildCamera, bounds);
            return true;
        },
        get size() { return canvasSize(view); },
        /** The ground's height at a point, which every placement is stood on. */
        groundAt: (x, z) => terrainOf(view)?.getTerrainHeightAt(x, z) ?? 0
    });
}

/**
 * One of a game's handlers called, with the ground and the screen filled in.
 *
 * Returns true when the handler took the press, which is what the pointer reads
 * to decide whether to redraw. A tool with no handler of that name, and one
 * whose handler threw, both answer false - see rule 2 in `js/host-tools.js`.
 */
export function callHostTool(view, name, event = null) {
    if (!buildModeDrawing(view.builder) || confirmOpen(view.builder)) return false;
    if (!hostToolLive(view)) return false;

    const took = runHostHandler(view.builder, name, hostContext(view, event), {
        emit: view.emit,
        status: (text) => setFileStatus(view.builder, text, { refused: true })
    });
    if (took) {
        view.redrawCanvas();
        view.syncOverlays();
    }
    return took;
}

/**
 * The tool that is being left, told so while it is still the live tool.
 *
 * It is called with the tool named rather than with whatever is live now,
 * because the point of `leave` is to let a tool put down what it was holding:
 * a handler asked to tidy up after a tool that is no longer live would be
 * asked about a context that answers for the tool that replaced it.
 */
export function leaveHostTool(view, id) {
    const handlers = view.tools.handlers(id);
    if (typeof handlers?.leave !== 'function') return false;

    const was = view.builder.tool;
    view.builder.tool = id;
    try {
        return runHostHandler(view.builder, 'leave', hostContext(view), {
            emit: view.emit,
            status: (text) => setFileStatus(view.builder, text, { refused: true })
        });
    } finally {
        // Put back unless the handler itself threw, in which case
        // `stopHostTool` has already chosen Select and that is the answer.
        if (view.builder.tool === id) view.builder.tool = was;
    }
}

/**
 * The shapes a host's tool has asked to be drawn, and the clearing of them.
 *
 * They are gathered on the session rather than drawn when they are asked for,
 * because a tool draws from a `draw` handler called once a frame: the frame
 * clears them, calls the handler, and draws whatever it put there, so a shape
 * from last frame can never be left on the glass.
 */
export function hostShapes(view) {
    return view.hostShapes ?? [];
}

export function clearHostShapes(view) {
    if (view.hostShapes?.length) view.hostShapes = [];
}

/**
 * A tool's own `draw` handler, called once a frame with the overlay ready for
 * it. What it put there is `hostShapes`, which `drawBuildOverlay` draws.
 *
 * It is called even with no pointer on the canvas, because a tool may want to
 * draw what it is holding rather than what is under the pointer: the demo's
 * fence draws the line it is dragging, which is on the ground whether the
 * pointer has left the canvas or not.
 */
export function drawHostTool(view) {
    clearHostShapes(view);
    if (!hostToolLive(view)) return [];
    runHostHandler(view.builder, 'draw', hostContext(view), {
        emit: view.emit,
        status: (text) => setFileStatus(view.builder, text, { refused: true })
    });
    return hostShapes(view);
}

/** What the picked placement's bounds are, for a tool that frames its own work. */
export function hostPicked(view) {
    return pickedIndex(view.builder) != null ? buildDraft(view.builder) : null;
}

/** The tool's own sections, for the panel - see `hostContent` in `js/build-panel.js`. */
export function hostSections(view) {
    return sessionTools(view.builder).sections(buildModeTool(view.builder));
}

/**
 * What the live tool's own `panel` handler asked its panel to be, or null for a
 * tool that has no such handler.
 *
 * Called from here, once per dock, because this is the layer a game's handler
 * may be called in: one that throws is caught exactly as a press is, the tool
 * is put away, and the dock draws Select's panel instead of nothing at all.
 *
 * What it may return is `{ ranges, status }` - declared ranges, which the
 * renderer draws as rows, and one line of words under them. Anything else it
 * returns is ignored rather than refused: a panel is a readout, so a handler
 * that returned a shape nobody can draw costs its own rows and no more.
 */
export function hostToolPanel(view) {
    const id = buildModeTool(view.builder);
    if (id == null || !buildModeDrawing(view.builder) || typeof view.tools.handlers(id)?.panel !== 'function') return null;

    const { answer } = askHostHandler(view.builder, 'panel', hostContext(view), {
        emit: view.emit,
        status: (text) => setFileStatus(view.builder, text, { refused: true })
    });
    return answer == null || typeof answer !== 'object' ? null : answer;
}
