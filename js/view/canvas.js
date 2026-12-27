/**
 * The canvas: the ground under it, the camera over it, and what the pointer is
 * pointing at.
 *
 * It is the surface everything else on a canvas asks first. A tool that drops
 * asks where on the ground the pointer is; the overlay asks where a point of
 * the world falls on the screen; the frame asks it to stand the camera where
 * the orbit says and to read what is under the pointer again.
 *
 * Nothing here draws anything on the screen. What draws is `js/view/overlay.js`
 * and the surfaces of `js/view/markup.js`; what this holds is where the view is
 * and what a press on it would land on.
 */

import {
    buildModeDrawing, buildModeTool, buildModeEnvironment, beginCanvas, confirmOpen,
    cameraHeld, eyeDropperArmed, extrudeDrawing, pickablePlacements, buildSnapSteps,
    pickedIndex, buildDraft, insertTemplate
} from '../build-mode.js';
import { keptPlacements, canvasWorld, keptPlay } from '../element-editor.js';
import {
    SELECT_TOOL, dropsAtClick, isStrokeTool, insertsTemplate, placesStartPoint, insertsCity
} from '../build-tools.js';
import { placementAt, objectRayAt, rayDistance, framedBounds } from '../build-select.js';
import { pickGround, canvasPickBounds, pickStep, pointerDevice } from '../build-picking.js';
import {
    canvasFarPlane, createBuildCamera, buildCameraPosition, clearOfGround,
    moveBuildCamera, moveIntent, flyBuildCamera, flyIntent, buildCameraUp,
    frameBuildCamera, DEFAULT_FOV
} from '../build-camera.js';
import { gumballHit } from '../gumball.js';
import { exploring } from '../explore.js';
import { builderSnapSizes } from '../builder-settings.js';
import { canvasElements } from '../build-panel.js';
import { getEnvironment } from '../environment/presets.js';
import { cameraRay } from './projection.js';
import {
    GROUND_REDRAW_MS, LASSO_PALETTE_TOOL, canvasSize, groundAt, terrainOf
} from './session.js';

/**
 * Opens a canvas the session has not drawn yet: the picker's `START`, and a
 * builder reopening onto a world it kept, both come here.
 *
 * Returns false where the session refused to open one, which is a canvas id it
 * does not know.
 */
export function startCanvas(view, environmentId) {
    if (!beginCanvas(view.builder, environmentId, keptPlacements(view.editor, environmentId),
        canvasWorld(view.editor, environmentId), keptPlay(view.editor, environmentId))) return false;
    showCanvas(view, environmentId);
    return true;
}

/**
 * Draws a canvas the session has just opened on: the ground, as the one tile
 * it is, and the camera held over it.
 */
export function showCanvas(view, environmentId) {
    view.worldOpen.clear();
    view.outlinerOpen = false;
    view.strokeHolder = null;
    view.world.setCanvas(true);
    view.world.setWorld(environmentId, {
        strip: false,
        elements: canvasElements(getEnvironment(environmentId), view.builder)
    });

    // The view a pointer and the keys move from here, seeded from the hold
    // so the canvas opens on the frame it always has.
    view.buildCamera = createBuildCamera(canvasSize(view), { reach: view.reach, far: view.far });
    view.canvasGround = readCanvasGround(view);
    // A canvas opened is a world explore has never looked at: the view it kept
    // belonged to the world before this one, and resuming it here would open
    // explore somewhere that is not in this world at all.
    view.forgetExplore();
    holdCanvasView(view);
}

/**
 * What a pick reads the canvas's ground against, worked out once per canvas:
 * the highest the ground stands, so a ray is only walked through the air the
 * ground could be in; the square of the canvas, which is all a pick may land
 * on; and the grid the ground is sampled on, which is what lets a crossing be
 * solved cell by cell rather than stepped over.
 *
 * The grid is the field's own: `step` apart, with a vertex at the low corner
 * of the square the field covers. A canvas with no field drawn yet has no grid
 * to name, and a pick on it falls back to marching.
 */
export function readCanvasGround(view) {
    const field = terrainOf(view)?.tileAt(0, 0)?.field;
    let top = -Infinity;
    for (const height of field?.height ?? []) if (height > top) top = height;

    const half = (field?.size ?? 0) / 2;
    return {
        top: Number.isFinite(top) ? top : Infinity,
        bounds: canvasPickBounds(canvasSize(view)),
        step: pickStep(field?.step),
        cell: field?.step ?? 0,
        cellOrigin: { x: (field?.originX ?? 0) - half, z: (field?.originZ ?? 0) - half }
    };
}

/**
 * The point of the canvas's ground under the pointer, or null where the
 * pointer is over the sky or over ground off the canvas.
 *
 * The ray is cast from the camera as it stands for the state now, not as the
 * last frame drew it: several wheel notches can land between two frames, and
 * each has to be aimed from where the one before it left the view.
 */
export function pickCanvasPoint(view, clientX, clientY) {
    const ray = aimCanvasRay(view, clientX, clientY);
    return ray ? pickGroundAlong(view, ray) : null;
}

/**
 * The ray through a point of the screen, or null where there is no canvas to
 * cast one over.
 *
 * Aimed once and handed on, because a pick asks the canvas's ground and then
 * the objects standing on it, and both want the same ray. Aiming it stands the
 * camera where the state says, which is a `lookAt` and a matrix the hover
 * would otherwise pay for twice on every frame the pointer is over a canvas.
 */
export function aimCanvasRay(view, clientX, clientY) {
    if (!buildModeDrawing(view.builder) || !view.buildCamera || !view.canvasGround) return null;

    placeCanvasCamera(view);
    const device = pointerDevice(clientX, clientY, view.renderer.domElement.getBoundingClientRect());
    return cameraRay(view.camera, device, view.vectors);
}

/**
 * Where a ray cast over the canvas first meets its ground, or null where it
 * meets none - read against the canvas's own grid, so the crossing is solved
 * cell by cell rather than stepped over.
 */
export function pickGroundAlong(view, ray) {
    return pickGround(ray.origin, ray.direction, groundAt(view), {
        step: view.canvasGround.step,
        maxDistance: view.camera.far,
        top: view.canvasGround.top,
        bounds: view.canvasGround.bounds,
        cell: view.canvasGround.cell,
        cellOrigin: view.canvasGround.cellOrigin
    });
}

/**
 * The committed placement under the pointer, as its index among the ones a
 * click may take, or null for bare ground and for the sky.
 *
 * Three questions in the order they have to be asked.
 *
 * **The ground first**, which is not the answer here but the bound: how far
 * the ray travels before the land stops it. An object stands over the ground
 * as a box, and a box the ray enters beyond that distance is behind a cliff, a
 * mountain or a ridge and is not there to be clicked on. A ray that meets no
 * ground at all is bounded by nothing.
 *
 * **Then the boxes**, nearest first and none of them taken past the bound: a
 * click on a tower's upper floors picks the tower. Taking the ground point for
 * the answer rather than for the bound is the defect that fixed - the ground
 * under a click on a roof is the ground beyond the building, which at the
 * builder's own 55 degrees over the ground is 140 units past a 200 unit tower,
 * and whatever reaches there is what the pick would answer.
 *
 * **And the ground again**, where the ray entered no box: what reaches the
 * point it ended on, which is how a mountain, a stroke or an erase batch is
 * picked - none of them is a thing in the scene to be hit.
 */
export function pickPlacementAt(view, clientX, clientY) {
    const ray = aimCanvasRay(view, clientX, clientY);
    if (!ray) return null;

    const placements = pickablePlacements(view.builder);
    const size = canvasSize(view);

    const point = pickGroundAlong(view, ray);
    const within = point ? rayDistance(ray.origin, ray.direction, point) : Infinity;

    const standing = objectRayAt(placements, ray.origin, ray.direction, { groundAt: groundAt(view), size, within });
    if (standing != null) return standing;

    return point ? placementAt(placements, point.x, point.z, size) : null;
}

/**
 * Holds the camera over the canvas, and clears the air over it.
 *
 * Both are the game's settings being stood down rather than changed. Its far
 * plane is as far as it draws its world, which is shorter than the diagonal of
 * one tile, and its fog is thick on purpose - between them they are what keeps
 * the end of the world out of frame. A canvas is the opposite case: its four
 * edges are the extent of what is being built, and they are there to be seen.
 *
 * What the game had is held rather than named, so leaving puts back whatever
 * it was rather than whatever this package would have chosen.
 */
export function holdCanvasView(view) {
    view.heldFov = view.camera.fov;
    view.heldFar = view.camera.far;
    view.camera.fov = DEFAULT_FOV;
    view.camera.far = canvasFarPlane(canvasSize(view), Math.max(view.reach, view.far));
    view.camera.updateProjectionMatrix();
    view.world.sky?.setFogDensity(view.canvasFog);
}

/**
 * Puts both back as the game had them, which is what leaving a canvas
 * restores.
 *
 * The fog is the game's own: a game whose world names conditions of its own
 * passes `restoreConditions` and those go back into force, and a game that
 * names none has its own density put back.
 */
export function releaseCanvasView(view) {
    view.camera.fov = view.heldFov ?? DEFAULT_FOV;
    if (view.heldFar != null) view.camera.far = view.heldFar;
    view.camera.updateProjectionMatrix();
    view.heldFov = null;
    view.heldFar = null;
    if (view.restoreConditions) view.restoreConditions();
    else view.world.sky?.setFogDensity(view.fog);
}

/**
 * Stands the camera over the canvas for this frame.
 *
 * Written every frame rather than once, because the game's own camera is what
 * would otherwise have placed it: a chase camera follows something that moves,
 * and a canvas has nothing on it to follow.
 */
export function placeCanvasCamera(view) {
    const { position, target } = buildCameraPosition(view.buildCamera);
    const stand = clearOfGround(position, groundAt(view)(position.x, position.z));
    // The camera's own up, which is the world's own until a roll or a trackball
    // orbit has leaned the view: a session that never leaned it is handed
    // exactly the vector that was written here before there was a roll.
    const up = buildCameraUp(view.buildCamera);

    view.camera.up.set(up.x, up.y, up.z);
    view.camera.position.set(stand.x, stand.y, stand.z);
    view.camera.lookAt(target.x, target.y, target.z);
    view.camera.updateMatrixWorld();
}

/**
 * One frame of the canvas: the keys held down move the view, the camera is
 * stood where the orbit says, and what is under the pointer is read again.
 *
 * The keys are read here rather than in the key handler, by however long the
 * frame took, so a held key moves the view smoothly and at one speed whatever
 * rate the keyboard repeats at. And the camera is kept clear of the ground
 * under it, so a view taken low over a hill is not one from inside it.
 */
export function trackCanvasCamera(view, elapsed = 0) {
    if (!view.buildCamera) view.buildCamera = createBuildCamera(canvasSize(view), { reach: view.reach, far: view.far });
    // Explore has the canvas: its own keys move its own camera, there is no
    // hover to read and no dock to write back to. One branch rather than a
    // second frame loop, because the camera being stood and the ground being
    // drawn are the same two calls in both states.
    if (exploring(view.explore)) {
        view.trackExploreCamera(elapsed);
        if (view.groundStale) view.redrawCanvas();
        return;
    }
    // The keys held either fly the camera, while the look they are read with is
    // held, or walk the target across the ground. Never both: a fly's keys are
    // only the camera's under that press, and the move's are read whenever no
    // look is.
    const scheme = view.buildNavigation ?? undefined;
    view.buildCamera = view.canvasLooking != null
        ? flyBuildCamera(view.buildCamera, flyIntent(view.buildKeys, scheme), elapsed)
        : moveBuildCamera(view.buildCamera, moveIntent(view.buildKeys, scheme), elapsed);
    placeCanvasCamera(view);

    // Select's panel reads back whatever a gesture just did to the view.
    view.syncDock();

    // What is under the pointer is asked again every frame rather than only
    // when it moves, because the view moving under a still pointer moves the
    // ground under it too.
    trackHover(view);

    // A gumball drag writes the edit on every move, and the ground is drawn
    // from it here - not every frame, because a canvas takes the better part
    // of a frame to draw, but often enough to watch it change. An extrusion
    // pulled up is the exception: its height is shown on the overlay while it
    // is dragged, and the ground drawn once, on release.
    if (view.groundStale && !view.gumballDrag?.preview
        && now() - view.groundDrawnAt >= GROUND_REDRAW_MS) view.redrawCanvas();
}

/**
 * The committed placement under the pointer, which Select outlines lightly as
 * what a click would take - one ray and a weight per placement, so it can
 * follow the pointer every frame.
 *
 * Only with Select live, which is the tool a click picks with; never under a
 * question, which holds the canvas still; never while the view is being
 * dragged; and never for a finger, which has no hover - it is down on the
 * glass or not there at all.
 */
export function trackHover(view) {
    const pointer  = view.canvasPointer;
    const drag     = view.canvasDrag;
    const dragging = (drag != null && (drag.travelled || drag.clicks == null)) || view.gumballDrag != null;
    const looking  = pointer != null && pointer.type !== 'touch' && !dragging && !confirmOpen(view.builder);

    // A handle of the gumball under the pointer comes before anything under it
    // on the ground: a press there drags the handle.
    const handle = looking ? gumballHit(view.gumball, pointer.x, pointer.y) : null;

    let hovered = null;
    if (looking && handle == null && buildModeTool(view.builder) === SELECT_TOOL
        && view.builder.placements.length > 0) {
        hovered = pickPlacementAt(view, pointer.x, pointer.y);
    }

    if (hovered !== view.hovered || handle !== view.gumballHover) {
        view.hovered = hovered;
        view.gumballHover = handle;
        view.renderer.domElement.style.cursor = canvasCursor(view);
    }
}

/**
 * The pointer over a canvas: a crosshair for a tool that drops at a click, a
 * hand over something Select would pick, and the arrow otherwise.
 */
export function canvasCursor(view) {
    if (!buildModeDrawing(view.builder)) return '';
    if (view.gumballDrag != null || cameraHeld(view.builder)) return 'grabbing';
    if (view.gumballHover != null) return 'grab';
    const tool = buildModeTool(view.builder);
    if (eyeDropperArmed(view.builder)) return 'cell';
    if (dropsAtClick(tool) || tool === LASSO_PALETTE_TOOL || isStrokeTool(tool) || insertsTemplate(tool)
        || placesStartPoint(tool, view.tools?.rows) || insertsCity(tool) || extrudeDrawing(view.builder)
        // A game's own tool, which places or draws on the ground whichever
        // shape it is: a crosshair says the next press is on the ground and not
        // on what is standing there, which is as true of a host's tool as of
        // the builder's own.
        || view.tools?.isHost(tool) === true) return 'crosshair';
    return view.hovered != null ? 'pointer' : '';
}

/**
 * Draws the canvas again from the environment's own placements and what has
 * been built on it, the edit in hand shown where it stands. The same door a
 * preset goes through: the built world is a description like any other.
 */
export function redrawCanvas(view) {
    const id = buildModeEnvironment(view.builder);
    if (!id) return;

    view.world.setWorld(id, { strip: false, elements: canvasElements(getEnvironment(id), view.builder) });
    view.canvasGround = readCanvasGround(view);
    view.groundStale = false;
    view.groundDrawnAt = now();
}

/**
 * What a drag of a handle snaps to: the two switches on the dock's bar, read
 * against the sizes in the builder's own settings.
 */
export function snapSteps(view) {
    return buildSnapSteps(view.builder, builderSnapSizes(view.builderSettings));
}

/**
 * Frames what is selected, which is what `F` does: the placement picked with
 * Select, else the lasso's region, else everything built, else the canvas. The
 * angles stay as the person left them - see `frameBuildCamera`.
 */
export function frameSelection(view) {
    const picked = pickedIndex(view.builder);
    view.buildCamera = frameBuildCamera(view.buildCamera, framedBounds({
        picked: picked != null ? buildDraft(view.builder) : null,
        selection: view.builder.selection,
        placements: view.builder.placements,
        size: canvasSize(view)
    }));
}

/** A template placed where a click landed, for the handler that reads the click. */
export function insertTemplateAt(view, point, heading) {
    return insertTemplate(view.builder, point, heading, { size: canvasSize(view) });
}

/**
 * Now, in milliseconds, from whatever clock there is: the browser's own where
 * there is one, and the plain one where there is not - which is Node, where
 * the surfaces are read rather than run.
 */
function now() {
    return globalThis.performance?.now?.() ?? Date.now();
}
