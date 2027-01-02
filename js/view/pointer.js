/**
 * The pointer on a canvas: what a press, a move, a release and the wheel mean.
 *
 * Every handler returns at once unless a canvas is open, so a game's own scene
 * is untouched by construction rather than by each handler remembering to be
 * careful. A press the camera takes is captured, so a drag that wanders over
 * the palette or the control list stays the drag it began as; the wheel is kept
 * from zooming the page; and the right button's menu is kept off the canvas,
 * because shift and the right button pans.
 */

import {
    buildModeDrawing, buildModeTool, confirmOpen, cameraHeld, holdCamera, releaseCamera,
    eyeDropperArmed, extrudeDrawing, extrudeStage, drawAgain, closeDeselectPopup, closeSculptFlyout,
    openDeselectPopup, deselectPopup, deselect, selectPlacement, togglePlacementSelected, selectPlacements,
    buildStartPoint, setBuildStartPoint, turnBuildStartPoint, endBuildEditRun,
    dropDraft, insertObject, pickablePlacements, sculptGestureLive
} from '../build-mode.js';
import { exploring } from '../explore.js';
import { hostToolLive, callHostTool } from './host-tools.js';
import { insertHostCard } from '../host-tools.js';
import {
    SELECT_TOOL, dropsAtClick, isStrokeTool, insertsTemplate, insertsCity, placesStartPoint
} from '../build-tools.js';
import { travelledPast, screenRect, marqueeIndices } from '../build-select.js';
import { gumballHit, pressHandle, selectionCentre } from '../gumball.js';
import {
    cameraGesture, cameraOrbitStyle, pressMayClick, orbitBuildCamera, panBuildCamera,
    zoomBuildCamera, zoomBuildCameraToward, aimBuildCamera, lookBuildCamera, rollBuildCamera,
    dollyBuildCamera, dragPixels, frameAllBuildCamera, reframeBuildCamera,
    wheelPixels, viewBearing, CAMERA_ORBIT
} from '../build-camera.js';
import {
    NAV_ORBIT, NAV_PAN, NAV_ZOOM, NAV_DOLLY, NAV_LOOK, NAV_ROLL, NAV_FRAME_ALL, NAV_RESET_VIEW,
    ORBIT_ABOUT, ZOOM_CLOSES_ON, WHEEL_ZOOMS_IN, navigationStyle
} from '../navigation.js';
import { EXTRUDE_SURFACES } from '../extrude.js';
import { LASSO_DRAG } from '../lasso.js';
import { SCULPT_REGION_GESTURE } from '../environment/sculpt.js';
import { arrivalHeading } from '../templates.js';
import { START_KNOB_HIT } from '../build-overlay.js';
import { directionToBearing } from '../support/units.js';
import { screenPoint } from './projection.js';
import {
    pickCanvasPoint, pickPlacementAt, canvasCursor, redrawCanvas, insertTemplateAt
} from './canvas.js';
import { selectionCovers } from './overlay.js';
import {
    beginGumballDrag, dragGumball, endGumballDrag, lassoPress, dragLasso, finishLasso,
    cancelLasso, strokePress, dragStroke, finishStroke, cancelStroke, surfacePress, dropperAt
} from './drags.js';
import { canvasSize, groundAt, LASSO_PALETTE_TOOL } from './session.js';

/**
 * Listens for the pointer on the renderer's canvas, once, for as long as the
 * builder is mounted, and hands back how to stop listening.
 *
 * The popup's own button, and a press anywhere off the canvas - the palette,
 * the dock - shut the popup. A press on the canvas shuts it in `onCanvasPress`,
 * which also keeps that press off the ground.
 */
export function listenForPointer(view) {
    const surface = view.renderer.domElement;
    const off = [];
    const on = (target, name, handler, options) => {
        target.addEventListener(name, handler, options);
        off.push(() => target.removeEventListener(name, handler, options));
    };

    // Explore has the canvas, or build mode has. The two are read through one
    // pair of listeners rather than two, so a press can never reach both, and
    // the handler each state answers with is the mount's own call - which is
    // what keeps `js/view/explore.js` reading this module without this module
    // reading it back. See the note at the top of `js/view/session.js`.
    const toExplore = (name) => (e) => {
        if (!(buildModeDrawing(view.builder) && exploring(view.explore))) return false;
        view[name](e);
        return true;
    };
    const press   = toExplore('onExplorePress');
    const move    = toExplore('onExploreDrag');
    const release = toExplore('onExploreRelease');
    const wheel   = toExplore('onExploreWheel');

    on(surface, 'pointerdown',        (e) => { if (!press(e)) onCanvasPress(view, e); });
    on(surface, 'pointermove',        (e) => { if (!move(e)) onCanvasDrag(view, e); });
    on(surface, 'pointerup',          (e) => { if (!release(e)) onCanvasRelease(view, e); });
    on(surface, 'pointercancel',      (e) => { if (!release(e)) onCanvasRelease(view, e); });
    on(surface, 'lostpointercapture', (e) => { if (!release(e)) onCanvasRelease(view, e); });
    on(surface, 'pointerleave',       () => { view.canvasPointer = null; });
    on(surface, 'wheel',              (e) => { if (!wheel(e)) onCanvasWheel(view, e); }, { passive: false });
    // The browser's own menu is kept off a canvas, and opens nothing of the
    // builder's: a right click is read off the right button's release, in
    // `onCanvasRelease`, because some systems send the menu at the press,
    // before a right drag has had the chance to turn the view.
    on(surface, 'contextmenu', (e) => {
        if (buildModeDrawing(view.builder)) e.preventDefault();
    });

    on(view.elements.popup, 'click', (e) => onPopupPress(view, e));
    on(view.elements.popup, 'contextmenu', (e) => e.preventDefault());
    on(document, 'pointerdown', (e) => {
        if (e.target === surface || view.elements.popup.contains(e.target)) return;
        if (closeDeselectPopup(view.builder)) view.syncOverlays();
    }, true);

    // The group's flyout is the other menu left standing open over the canvas,
    // so it takes the same rule: a press anywhere off it shuts it, and a press
    // on the canvas shuts it in `onCanvasPress` beside the popup's. The wedge is
    // excepted because it is the toggle - a press there would be shut here and
    // opened again by the click behind it, which is the one press a person reads
    // as doing nothing.
    //
    // Only the canvas's press is swallowed. This listener shuts the menu and
    // lets whatever is under the press answer for itself, so a palette tile
    // pressed to dismiss the menu still makes its own tool live - which is what
    // `docs/host.md` says of it, and the half a page describing the builder gets
    // wrong if it calls every way out free.
    on(document, 'pointerdown', (e) => {
        if (e.target === surface || view.elements.flyout.contains(e.target)) return;
        if (e.target?.closest?.('[data-flyout]')) return;
        if (closeSculptFlyout(view.builder)) view.syncOverlays();
    }, true);

    return () => { for (const stop of off) stop(); };
}

/**
 * A press on the canvas: the camera takes it if the press and the live tool
 * make a gesture, and a tool that drops at a click takes a plain press of the
 * main button - a mouse's left, or a finger.
 *
 * A plain press of the main button with Select live, and a plain press of the
 * right button with any tool, is held as one that may yet be a click: the view
 * does not turn until it has travelled past what a click may, and one let go of
 * before then picks what is under it, or opens the popup on the selection,
 * rather than orbiting.
 *
 * Nothing else is taken while a drag is in hand - the view's, a handle's, a
 * stroke's or a lasso's - so a second button or a second finger pressed during
 * one starts nothing of its own.
 */
export function onCanvasPress(view, e) {
    if (!buildModeDrawing(view.builder) || view.canvasDrag || view.gumballDrag || view.startTurning) return;
    if (view.marquee) return;
    if (view.strokeDrawing || view.lassoDrawing?.gesture === LASSO_DRAG) return;

    // A press anywhere off the popup or the group's flyout shuts it, and does
    // nothing else: it was the answer to the menu, not a press on the ground
    // under it. Both are asked - `|` rather than `||` - since either may be the
    // one standing open, and a stroke laid by the press that dismissed a menu is
    // the cost this is here to spare.
    if (closeDeselectPopup(view.builder) | closeSculptFlyout(view.builder)) {
        e.preventDefault();
        view.syncOverlays();
        return;
    }

    // A press on a handle of the gumball drags that handle, whichever tool is
    // live: it is the edit in hand's, and comes before an orbit, a pick or a
    // drop. `ctrl` and the centre is pressed and does nothing.
    const handle = e.button === 0 ? gumballHit(view.gumball, e.clientX, e.clientY) : null;
    if (handle != null) {
        e.preventDefault();
        const pressed = pressHandle(handle, e);
        if (pressed) beginGumballDrag(view, e, pressed);
        return;
    }

    // The start point's knob, with the vehicle tool live, is dragged round to
    // turn it - before a click there could move the point instead.
    if (e.button === 0 && startKnobHit(view, e.clientX, e.clientY)) {
        e.preventDefault();
        view.renderer.domElement.setPointerCapture(e.pointerId);
        view.startTurning = { pointer: e.pointerId };
        view.syncOverlays();
        return;
    }

    // A shifted left press with Select is the selection's. Let go of where it
    // began it is a shifted click, which adds the placement under it to the
    // selection or takes it out; dragged past what a click may travel it draws
    // a marquee, and selects what the marquee reached.
    //
    // It is read before the camera's table because `shift` with the left button
    // is not a gesture the camera takes: Select's plain left press orbits and
    // its shifted one was left unbound for exactly this.
    if (e.button === 0 && e.shiftKey && buildModeTool(view.builder) === SELECT_TOOL
        && !confirmOpen(view.builder) && !cameraHeld(view.builder)) {
        e.preventDefault();
        view.renderer.domElement.setPointerCapture(e.pointerId);
        view.marquee = {
            pointer: e.pointerId,
            start: { x: e.clientX, y: e.clientY },
            at: { x: e.clientX, y: e.clientY },
            type: e.pointerType,
            travelled: false
        };
        return;
    }

    const tool    = buildModeTool(view.builder);
    const gesture = cameraGesture(pressedKeys(e), tool, navigationOf(view));
    if (!gesture) {
        // With auto accept on for drawing, a press that draws again keeps what
        // is in hand first, so what it draws starts a draft of its own. Nothing
        // was kept on the release before it, so until this press the stroke
        // just drawn could still be changed.
        if (e.button === 0 && !(e.shiftKey && dropsAtClick(tool)) && drawAgain(view.builder)) view.draftKept();
        if (e.button === 0 && !e.shiftKey && dropsAtClick(tool)) dropAt(view, e);
        else if (e.button === 0 && (tool === LASSO_PALETTE_TOOL || extrudeDrawing(view.builder)
            || sculptGestureLive(view.builder) === SCULPT_REGION_GESTURE)) lassoPress(view, e);
        else if (e.button === 0 && eyeDropperArmed(view.builder)) dropperAt(view, e);
        else if (e.button === 0 && extrudeStage(view.builder) === EXTRUDE_SURFACES) surfacePress(view, e);
        else if (e.button === 0 && isStrokeTool(tool)) strokePress(view, e);
        else if (e.button === 0 && insertsTemplate(tool)) insertAt(view, e);
        else if (e.button === 0 && placesStartPoint(tool, view.tools?.rows)) startPointAt(view, e);
        else if (e.button === 0 && insertsCity(tool)) cityAt(view, e);
        // A card of a game's own data tool, put down where the click landed -
        // the same answer Insert City's click gives, through the same shape of
        // call. A tool made of data writes no handler, so this is read before
        // the handlers below it.
        else if (e.button === 0 && hostCardAt(view, e)) e.preventDefault();
        // A tool a game wrote itself, last of the tools' own presses and first
        // of nothing: every press above is the builder's own, and a host's tool
        // is handed what is left over, which is exactly what the builder hands
        // its own. A press it takes captures the pointer, so its drag and its
        // release reach it even once the pointer has left the canvas.
        else if (e.button === 0 && hostToolLive(view)) {
            if (callHostTool(view, 'press', e)) {
                e.preventDefault();
                view.renderer.domElement.setPointerCapture(e.pointerId);
                view.hostDrag = { pointer: e.pointerId };
            }
        }
        // Select's plain left press picks what it is let go of over, and under
        // most schemes it is not also an orbit: only the builder's own turns the
        // view on it. So the press is taken as a click with no gesture behind
        // it, which the release reads exactly as it reads the click half of an
        // orbit - the pick is the editor's and not navigation's, and no scheme
        // may cost it.
        else if (e.button === 0 && tool === SELECT_TOOL && pressMayClick(e, tool) === 'pick') {
            view.renderer.domElement.setPointerCapture(e.pointerId);
            view.canvasDrag = {
                pointer: e.pointerId, gesture: null, x: e.clientX, y: e.clientY,
                start: { x: e.clientX, y: e.clientY },
                type: e.pointerType,
                clicks: 'pick',
                travelled: false
            };
        }
        return;
    }

    // The two controls a press carries out at once rather than dragging: a
    // scheme that fits the view on a double middle click, and one that puts the
    // starting view back on a press. Neither is a drag, so neither captures the
    // pointer or suspends the tool.
    if (gesture === NAV_FRAME_ALL || gesture === NAV_RESET_VIEW) {
        e.preventDefault();
        view.buildCamera = gesture === NAV_FRAME_ALL
            ? frameAllBuildCamera(view.buildCamera)
            : reframeBuildCamera(view.buildCamera);
        return;
    }

    e.preventDefault();
    view.renderer.domElement.setPointerCapture(e.pointerId);
    view.canvasDrag = {
        pointer: e.pointerId, gesture, x: e.clientX, y: e.clientY,
        start: { x: e.clientX, y: e.clientY },
        type: e.pointerType,
        clicks: pressMayClick(e, tool),
        // What an orbit turns about, read once at the press rather than every
        // move: a point that was re-read under the drag would wander, the
        // ground under the pointer being a different point once the view has
        // turned a degree.
        about: gesture === CAMERA_ORBIT ? orbitPoint(view, e) : null,
        travelled: false
    };
    // A fly's keys are read while a look is held, and only then: the keys that
    // fly are `W/A/S/D` and two more, which choose tools and move the view in
    // their own right, so what makes them the camera's is this.
    if (gesture === NAV_LOOK) view.canvasLooking = { pointer: e.pointerId };
    // From inside a tool a turn or a pan is an override: the tool is suspended,
    // not changed, so a shape half drawn waits for it rather than being
    // committed or asked about. A press that may yet be a click holds nothing
    // until it travels, so a right click does not put the tool away and back.
    if (view.canvasDrag.clicks == null) holdCanvasCamera(view);
}

/**
 * The navigation in force, which is what every reading of a press goes through.
 * A session whose settings have not been applied yet reads the builder's own,
 * which is what `cameraGesture` answers for a scheme of undefined.
 */
export function navigationOf(view) {
    return view.buildNavigation ?? undefined;
}

/**
 * A press as the scheme reads it: the event, with the other buttons held at the
 * time and how many clicks it is.
 *
 * Two schemes need more than the button and the modifiers. FreeCAD rotates on
 * the left button pressed while the middle is already down, and `buttons`
 * carries which those are, by the bits the pointer events define. Fusion fits
 * the view on a double middle click, and `detail` carries the count.
 *
 * Published because explore reads a press the same way - every press a scheme
 * gives Select it gives explore, with no tool in the way - and a second reading
 * of one event is two readings that can disagree about what a press was.
 */
export function pressedKeys(e) {
    const held = [];
    const bits = Number(e.buttons) || 0;
    if (bits & 1) held.push(0);
    if (bits & 2) held.push(2);
    if (bits & 4) held.push(1);

    return { ...eventModifiers(e), button: e.button, held: held.filter(button => button !== e.button), clicks: e.detail || 1 };
}

/** The modifiers of an event, the only part of one a wheel and a press read alike. */
export function eventModifiers(e) {
    return { shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey };
}

/** The view taken from inside a tool, which suspends the tool while it is held. */
export function holdCanvasCamera(view) {
    if (holdCamera(view.builder)) view.renderer.domElement.style.cursor = canvasCursor(view);
}

/**
 * A right click on the canvas - a right press let go of before it travelled
 * past a click: on the selection, the popup carrying `DESELECT` opens at the
 * pointer, whatever tool is live; anywhere else, nothing does. A right drag
 * turns the view, and one with `shift` pans, so neither opens anything; nor
 * does a click while a shape is being drawn a click at a time.
 */
export function menuAt(view, clientX, clientY) {
    if (view.strokeDrawing || view.lassoDrawing || view.gumballDrag || view.canvasDrag) return;

    const selection = view.builder.selection;
    const point = selection ? pickCanvasPoint(view, clientX, clientY) : null;
    const inside = selectionCovers(view, selection, point);
    if (openDeselectPopup(view.builder, { x: clientX, y: clientY }, inside)) view.syncOverlays();
}

/**
 * A click with a tool that drops: the edit begun where the ground under the
 * pointer is, or the one in hand put down there instead, and the ground drawn
 * again with it. A click over the sky or off the canvas lands on nothing and
 * does nothing.
 */
export function dropAt(view, e) {
    const point = pickCanvasPoint(view, e.clientX, e.clientY);
    if (!point || !dropDraft(view.builder, point, { size: canvasSize(view) })) return;

    e.preventDefault();
    redrawCanvas(view);
    view.syncOverlays();
}

/**
 * A click with the strip tool armed: the chosen template placed where the
 * ground under the pointer is, lined up with the view to the nearest ten
 * degrees - or the one in hand put down there instead - and the ground drawn
 * again with it. A click over the sky, or with no card chosen, places nothing.
 */
export function insertAt(view, e) {
    const point = pickCanvasPoint(view, e.clientX, e.clientY);
    if (!point || !insertTemplateAt(view, point, arrivalHeading(viewBearing(view.buildCamera)))) return;

    e.preventDefault();
    redrawCanvas(view);
    view.syncOverlays();
}

/**
 * A click with Insert City armed: the chosen card placed on the ground under
 * the pointer, lined up with the view to the nearest ten degrees - or the one
 * in hand put down there instead - a road snapped to the open end it comes near
 * unless `shift` is held, and the ground drawn again with it.
 */
export function cityAt(view, e) {
    const point = pickCanvasPoint(view, e.clientX, e.clientY);
    if (!point || !insertObject(view.builder, point, arrivalHeading(viewBearing(view.buildCamera)), {
        size: canvasSize(view), free: e.shiftKey
    })) return;

    e.preventDefault();
    redrawCanvas(view);
    view.syncOverlays();
}

/**
 * A click with a game's own data tool armed: its chosen card placed on the
 * ground under the pointer, lined up with the view to the nearest ten degrees -
 * or the one in hand put down there instead - and the ground drawn again with
 * it. A click over the sky, or with no card chosen, places nothing.
 *
 * True when the card was placed or moved, which is what the press reads to
 * decide whether it was answered.
 */
export function hostCardAt(view, e) {
    const point = pickCanvasPoint(view, e.clientX, e.clientY);
    if (!point || !insertHostCard(view.builder, point, arrivalHeading(viewBearing(view.buildCamera)), {
        size: canvasSize(view)
    })) return false;

    redrawCanvas(view);
    view.syncOverlays();
    return true;
}

/**
 * A click with the vehicle tool live: the start point put on the ground under
 * the pointer - or moved there, there being only one - and written out on the
 * dock. A click over the sky puts it nowhere.
 */
export function startPointAt(view, e) {
    const point = pickCanvasPoint(view, e.clientX, e.clientY);
    if (!point || !setBuildStartPoint(view.builder, [point.x, point.z])) return;
    e.preventDefault();
    view.syncOverlays();
}

/** True for a press on the start point's knob as the last frame drew it, which is only drawn with the vehicle tool live. */
export function startKnobHit(view, clientX, clientY) {
    const knob = view.startKnob;
    return knob != null && Math.hypot(clientX - knob.x, clientY - knob.y) <= START_KNOB_HIT;
}

/** The knob dragged: the start point turned to face the ground under the pointer. */
export function turnStartAt(view, clientX, clientY) {
    const start = buildStartPoint(view.builder);
    const point = start ? pickCanvasPoint(view, clientX, clientY) : null;
    if (!point) return;
    const dx = point.x - start.at[0];
    const dz = point.z - start.at[1];
    if (Math.hypot(dx, dz) < 1) return;
    if (turnBuildStartPoint(view.builder, directionToBearing(dx, dz))) view.syncOverlays();
}

/**
 * The pointer moving over a canvas, which is where the hover is read from, and
 * under a drag: the camera turns or slides by how far it went. A press that may
 * yet be a click moves nothing until it has travelled past one, and then moves
 * by the whole of the way it came, so no turn is lost.
 */
export function onCanvasDrag(view, e) {
    if (!buildModeDrawing(view.builder)) return;
    view.canvasPointer = { x: e.clientX, y: e.clientY, type: e.pointerType, shift: e.shiftKey };

    if (view.gumballDrag && e.pointerId === view.gumballDrag.pointer) {
        dragGumball(view, e);
        return;
    }

    if (view.marquee && e.pointerId === view.marquee.pointer) {
        view.marquee.at = { x: e.clientX, y: e.clientY };
        if (!view.marquee.travelled && travelledPast(view.marquee.start, view.marquee.at, view.marquee.type)) {
            view.marquee.travelled = true;
        }
        view.syncOverlays();
        return;
    }

    if (view.startTurning && e.pointerId === view.startTurning.pointer) {
        turnStartAt(view, e.clientX, e.clientY);
        return;
    }

    if (view.lassoDrawing?.gesture === LASSO_DRAG && e.pointerId === view.lassoDrawing.pointer) {
        dragLasso(view, e);
        return;
    }

    if (view.strokeDrawing && e.pointerId === view.strokeDrawing.pointer) {
        dragStroke(view, e);
        return;
    }

    if (view.hostDrag && e.pointerId === view.hostDrag.pointer) {
        callHostTool(view, 'drag', e);
        return;
    }

    const drag = view.canvasDrag;
    if (!drag || e.pointerId !== drag.pointer) {
        // The pointer moving over the ground with nothing held, which is the
        // one call a host's tool is handed that is not a button's.
        if (drag == null && hostToolLive(view)) callHostTool(view, 'move', e);
        return;
    }

    if (drag.clicks != null && !drag.travelled) {
        if (!travelledPast(drag.start, { x: e.clientX, y: e.clientY }, drag.type)) return;
        drag.travelled = true;
        holdCanvasCamera(view);
    }

    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;

    // The builder's camera speed scales every gesture together.
    const speed = view.buildCameraSpeed ?? 1;
    view.buildCamera = dragCamera(view, drag, dx * speed, dy * speed);
}

/**
 * The camera after one move of a drag: each control its own named function over
 * the same state, chosen by what the scheme put the press on.
 *
 * A drag with no gesture behind it is Select's plain left press waiting to be a
 * click, and moves nothing: the pick happens on the release.
 */
function dragCamera(view, drag, dx, dy) {
    const camera = view.buildCamera;
    const scheme = navigationOf(view);

    switch (drag.gesture) {
        case NAV_ORBIT:
            return orbitBuildCamera(aimBuildCamera(camera, drag.about), dx, dy, { style: cameraOrbitStyle(scheme) });
        case NAV_PAN:
            return panBuildCamera(camera, dx, dy, {
                viewHeight: view.renderer.domElement.clientHeight,
                fov: view.camera.fov
            });
        case NAV_LOOK:
            return lookBuildCamera(camera, dx, dy);
        case NAV_ROLL:
            return rollBuildCamera(camera, dx);
        case NAV_ZOOM:
        case NAV_DOLLY:
            return dollyBuildCamera(camera, dragPixels(dx, dy));
        default:
            return camera;
    }
}

/**
 * The point an orbit turns about, as `ORBIT_ABOUT` says: the target it already
 * turns about, the middle of the selection, or the ground under the pointer.
 *
 * Null is the target, which is what an orbit does with no point to aim at, and
 * is what the two other answers come to when there is nothing selected or the
 * pointer is over the sky.
 */
function orbitPoint(view, e) {
    const about = navigationStyle(navigationOf(view), ORBIT_ABOUT);
    if (about === 'pointer') return pickCanvasPoint(view, e.clientX, e.clientY);
    if (about !== 'selection') return null;

    // The selection's own middle, read the way the gumball reads it, with the
    // ground under it for the height: a point two coordinates deep would aim
    // the view at sea level under a hill.
    const centre = selectionCentre(view.builder.selection);
    return centre ? { x: centre.x, y: groundAt(view)(centre.x, centre.z), z: centre.z } : null;
}

/**
 * The press let go of, cancelled, or its capture lost: the drag ends where it
 * is. A Select press let go of before it travelled was a click, and picks what
 * is under it; one cancelled or taken away picks nothing.
 */
export function onCanvasRelease(view, e) {
    if (view.gumballDrag && e.pointerId === view.gumballDrag.pointer) {
        endGumballDrag(view);
        return;
    }

    if (view.marquee && e.pointerId === view.marquee.pointer) {
        const drawn = view.marquee;
        endMarquee(view);
        // Let go of, the marquee selects what it reached and a shifted click
        // adds or takes out what it was over; cancelled or taken away, neither
        // happens and nothing is selected or let go of.
        if (e.type !== 'pointerup') return;
        if (drawn.travelled) selectInMarquee(view, screenRect(drawn.start, drawn.at));
        else toggleSelectionAt(view, e.clientX, e.clientY);
        return;
    }

    if (view.startTurning && e.pointerId === view.startTurning.pointer) {
        endStartTurn(view);
        return;
    }

    if (view.lassoDrawing?.gesture === LASSO_DRAG && e.pointerId === view.lassoDrawing.pointer) {
        // Let go of, the shape is made; cancelled or taken away, it is not.
        const drawn = view.lassoDrawing;
        cancelLasso(view);
        if (e.type === 'pointerup' && drawn.travelled) finishLasso(view, drawn);
        return;
    }

    if (view.strokeDrawing && e.pointerId === view.strokeDrawing.pointer) {
        // Let go of, the stroke is laid; cancelled or taken away, it is not.
        const drawn = view.strokeDrawing;
        cancelStroke(view);
        if (e.type === 'pointerup') finishStroke(view, drawn, { x: e.clientX, y: e.clientY });
        return;
    }

    if (view.hostDrag && e.pointerId === view.hostDrag.pointer) {
        // Let go of, the gesture is finished; cancelled or taken away, the
        // tool is told it was cancelled instead, so nothing is left half done.
        endHostDrag(view, e.type === 'pointerup' ? 'release' : 'cancel', e);
        return;
    }

    const drag = view.canvasDrag;
    if (!drag || e.pointerId !== drag.pointer) return;

    // Let go of before it travelled, a press that may have been a click was
    // one: Select's picks, and the right button's opens the popup.
    const click = e.type === 'pointerup' && !drag.travelled ? drag.clicks : null;
    endCanvasDrag(view);
    if (click === 'pick') pickAt(view, e.clientX, e.clientY);
    else if (click === 'menu') menuAt(view, e.clientX, e.clientY);
}

/**
 * A click with Select: the committed placement under it picked, the one already
 * picked kept, or - on bare ground, or over the sky - the pick let go of. A
 * pick that was changed asks `ACCEPT EDITS` before it is let go.
 */
export function pickAt(view, clientX, clientY) {
    const answer = selectPlacement(view.builder, pickPlacementAt(view, clientX, clientY));
    if (answer?.confirm) view.confirmOpened();
    else if (answer) view.syncOverlays();
}

/**
 * A shifted click with Select: the committed placement under it added to the
 * selection, or taken out of it. A click on bare ground finds nothing and
 * changes nothing - letting go of a selection is the plain click's, which is
 * the one a person reaches for when they mean to stop.
 */
export function toggleSelectionAt(view, clientX, clientY) {
    const answer = togglePlacementSelected(view.builder, pickPlacementAt(view, clientX, clientY));
    if (answer?.confirm) view.confirmOpened();
    else view.syncOverlays();
}

/** The marquee let go of, cancelled or taken away: the drag ends and the pointer goes back. */
export function endMarquee(view) {
    const drawn = view.marquee;
    if (!drawn) return;

    view.marquee = null;
    const surface = view.renderer.domElement;
    if (surface.hasPointerCapture?.(drawn.pointer)) surface.releasePointerCapture(drawn.pointer);
    view.syncOverlays();
}

/**
 * Everything a marquee reached selected: each committed placement whose own
 * square of screen the rectangle overlaps.
 *
 * The placements are read through `pickablePlacements`, so the one picked is
 * measured as it stands on the canvas rather than as it was committed - the
 * same list a click is measured against.
 */
export function selectInMarquee(view, rect) {
    const width  = view.renderer.domElement.clientWidth;
    const height = view.renderer.domElement.clientHeight;
    const project = (x, z) =>
        screenPoint(view.camera, view.vectors, x, groundAt(view)(x, z), z, width, height);

    const reached = marqueeIndices(pickablePlacements(view.builder), rect, project, { size: canvasSize(view) });
    const answer = selectPlacements(view.builder, reached);
    if (answer?.confirm) view.confirmOpened();
    else view.syncOverlays();
}

/**
 * The start point's knob let go of: the turn ends and the step it opened is
 * closed, so the next turn of the knob is a step of its own rather than part of
 * this one.
 *
 * Its own function because two things end it - the release, and every gesture
 * being dropped at once when explore takes the canvas - and a field cleared in
 * two places is a field one of them forgets to close the step behind.
 */
export function endStartTurn(view) {
    if (!view.startTurning) return;
    view.startTurning = null;
    endBuildEditRun(view.builder);
    view.syncOverlays();
}

/**
 * A host tool's drag let go of, cancelled, or dropped with every other gesture:
 * the tool is told which, so nothing it was holding is left half done.
 */
export function endHostDrag(view, name = 'cancel', e = null) {
    if (!view.hostDrag) return;
    view.hostDrag = null;
    callHostTool(view, name, e);
}

/** Ends the drag being made, if one is, and gives the pointer back. */
export function endCanvasDrag(view) {
    const drag = view.canvasDrag;
    if (!drag) return;

    view.canvasDrag = null;
    // A look let go of takes the fly's keys back with it: they choose tools and
    // move the view in their own right again, and any still held are let go of,
    // a release made while the view was flying having gone to the fly.
    if (view.canvasLooking?.pointer === drag.pointer) {
        view.canvasLooking = null;
        view.buildKeys.clear();
    }
    const surface = view.renderer.domElement;
    if (surface.hasPointerCapture?.(drag.pointer)) surface.releasePointerCapture(drag.pointer);
    // Let go of, a pan held from inside a tool puts the tool back.
    if (releaseCamera(view.builder) != null) surface.style.cursor = canvasCursor(view);
}

/**
 * The wheel over the canvas zooms the view, and nothing else - not the page.
 * It zooms toward the ground under the pointer, so what is pointed at stays
 * under the pointer, and toward the middle of the screen where the pointer is
 * over the sky.
 */
export function onCanvasWheel(view, e) {
    if (!buildModeDrawing(view.builder)) return;

    const scheme = navigationOf(view);
    // A scheme may put the wheel on something other than a zoom, or on nothing
    // at all. What it is never put on is the page: the wheel over a canvas is
    // the canvas's whether or not the scheme reads it.
    const gesture = cameraGesture({ ...eventModifiers(e), wheel: true }, buildModeTool(view.builder), scheme);
    e.preventDefault();
    if (gesture !== NAV_ZOOM && gesture !== NAV_DOLLY) return;

    // Which way the wheel brings the view nearer, and what it closes on, are
    // both styles rather than arithmetic: one flips the sign of the travel and
    // the other decides whether a point is passed at all.
    const way = navigationStyle(scheme, WHEEL_ZOOMS_IN) === 'back' ? -1 : 1;
    const travel = wheelPixels(e.deltaY, e.deltaMode) * (view.buildCameraSpeed ?? 1) * way;
    const point = navigationStyle(scheme, ZOOM_CLOSES_ON) === 'centre'
        ? null
        : pickCanvasPoint(view, e.clientX, e.clientY);

    view.buildCamera = point == null
        ? zoomBuildCamera(view.buildCamera, travel)
        : zoomBuildCameraToward(view.buildCamera, travel, point);
}

/** The popup's `DESELECT` pressed: the selection dropped, as the panel's answer drops it. */
export function onPopupPress(view, e) {
    if (!e.target.closest('[data-popup="deselect"]')) return;
    e.preventDefault();
    if (!deselect(view.builder)) closeDeselectPopup(view.builder);
    view.syncOverlays();
}

/**
 * Draws the popup a right click on the selection opened, at the point it was
 * opened and held inside the window, or takes it off the screen.
 */
export function syncPopup(view, canvas = null) {
    const popup = view.elements.popup;
    const at = (canvas ?? buildModeDrawing(view.builder)) ? deselectPopup(view.builder) : null;
    popup.style.display = at ? 'block' : 'none';
    if (!at) return;

    const width = popup.offsetWidth, height = popup.offsetHeight;
    popup.style.left = `${Math.max(Math.min(at.x, view.win.innerWidth - width - 4), 4)}px`;
    popup.style.top  = `${Math.max(Math.min(at.y, view.win.innerHeight - height - 4), 4)}px`;
}
