/**
 * Explore, on the screen - the half of `js/explore.js` that reaches a
 * document, a pointer and a keyboard.
 *
 * What is here: the button that switches between building and exploring, the
 * two states swapped over, and what a press, a drag, the wheel and a key mean
 * while explore has the canvas. What each of those *does* to the camera is
 * `js/explore.js`, which is pure, and the arithmetic under that is
 * `js/build-camera.js` - no gesture is worked out twice.
 *
 * **Nothing here writes the world.** There is no draft, no selection, no
 * placement and no history call in this file, which is the whole of how a
 * session comes out of explore byte for byte as it went in. The one thing a
 * press reads is where the ground and the placements are, and it reads them to
 * aim the camera.
 *
 * **Offered to a host, never imposed.** A game with its own way of leaving the
 * builder never calls any of this, and nothing in the builder calls it for
 * them: the game this package was lifted out of goes on putting the person in
 * its own cockpit, and this file changes nothing it does. The entry's `explore` block is how a game that wants
 * it reaches these calls - see `docs/explore.md`.
 */

import {
    exploring, builderState, enterExplore, leaveExplore, forgetExplore, exploreLimits,
    exploreButton, exploreMarkAddress, exploreIntent, moveExploreCamera, holdExploreCamera,
    goToExplore, frameExploreAll, homeExplore,
    isExploreKey, isExploreMoveKey, isExploreFrameKey, isExploreHomeKey,
    EXPLORE_KEY, BUILD_STATE, EXPLORE_STATE
} from '../explore.js';
import { buildModeDrawing, buildStartPoint, isCanvasLeaveKey, pickablePlacements } from '../build-mode.js';
import { SELECT_TOOL } from '../build-tools.js';
import { framedBounds } from '../build-select.js';
import { builderExploreKey } from '../builder-settings.js';
import {
    cameraGesture, panBuildCamera, orbitBuildCamera, lookBuildCamera, rollBuildCamera,
    dollyBuildCamera, dragPixels, zoomBuildCamera, zoomBuildCameraToward, aimBuildCamera,
    cameraOrbitStyle, wheelPixels
} from '../build-camera.js';
import {
    NAV_ORBIT, NAV_PAN, NAV_ZOOM, NAV_DOLLY, NAV_LOOK, NAV_ROLL,
    NAV_FRAME_ALL, NAV_RESET_VIEW, ZOOM_CLOSES_ON, WHEEL_ZOOMS_IN, navigationStyle
} from '../navigation.js';
import { keyLabel } from '../support/keys.js';
import { pickCanvasPoint, pickPlacementAt, placeCanvasCamera } from './canvas.js';
import { pressedKeys, eventModifiers } from './pointer.js';
import { canvasSize, groundAt } from './session.js';

// --- Which state has the canvas -----------------------------------------------

/** True while explore has the canvas, which every build surface reads to stand down. */
export function exploringNow(view) {
    return buildModeDrawing(view.builder) && exploring(view.explore);
}

/** The key the switch is on now, as the builder's own settings have it. */
export function exploreKeyNow(view) {
    return builderExploreKey(view.builderSettings);
}

/**
 * Explore entered: the build camera taken aside, explore's own put on, every
 * build surface taken off the screen, and the drag or stroke in hand let go of
 * first.
 *
 * **Nothing is kept, accepted or asked about.** A draft in hand stays a draft
 * and is still in hand when build mode comes back, because explore is a way of
 * looking rather than a step of the work: a question on the way into it would
 * make looking at what you have built a thing you had to decide about.
 *
 * Returns true when it opened, and false when a canvas was not open or explore
 * already had it.
 */
export function enterExploreMode(view) {
    if (!buildModeDrawing(view.builder) || exploring(view.explore)) return false;

    // Whatever the pointer was in the middle of is let go of where it is: a
    // gesture half made is a gesture with no surface left to finish on.
    view.letGestureGo();

    const size = canvasSize(view);
    view.buildCamera = enterExplore(view.explore, view.buildCamera, {
        start: buildStartPoint(view.builder),
        ground: groundAt(view),
        size
    });

    // The keys a canvas was holding are build mode's: a `W` still down when
    // explore opened would walk the view the moment it did.
    view.buildKeys.clear();
    view.canvasLooking = null;
    syncExploreButton(view);
    view.syncOverlays();
    view.emit('explored', { state: EXPLORE_STATE });
    return true;
}

/**
 * Explore left: the build camera put back exactly as it was taken, and every
 * surface back as it was - the same tool, the same selection, the same panel
 * view, the same draft.
 *
 * Returns true when it closed.
 */
export function leaveExploreMode(view) {
    if (!exploring(view.explore)) return false;

    const held = leaveExplore(view.explore, view.buildCamera);
    view.buildCamera = held ?? view.buildCamera;
    view.buildKeys.clear();
    view.canvasLooking = null;
    endExploreDrag(view);
    syncExploreButton(view);
    view.syncOverlays();
    view.emit('explored', { state: BUILD_STATE });
    return true;
}

/** One or the other, from either state, which is what the key and the button do. */
export function toggleExploreMode(view) {
    return exploring(view.explore) ? leaveExploreMode(view) : enterExploreMode(view);
}

/** Everything explore held forgotten, which closing a canvas does. */
export function forgetExploreMode(view) {
    if (exploring(view.explore)) {
        const held = leaveExplore(view.explore, view.buildCamera);
        if (held) view.buildCamera = held;
    }
    forgetExplore(view.explore);
    endExploreDrag(view);
}

// --- The button -------------------------------------------------------------

/**
 * Draws the button, once, with its picture and its word inside it.
 *
 * It is drawn when the builder is mounted rather than every frame, as the
 * palette is: which button it is does not change, only what it says, and that
 * is the screen's - `syncExploreButton`.
 */
export function drawExploreButton(view) {
    const button = view.elements.exploreSwitch;

    button.addEventListener('click', (event) => {
        // A press with the mouse gives the focus straight back, as the
        // palette's own buttons do: the next key is the canvas's or explore's
        // and should not be a second press of this button. A press reached by
        // the keyboard keeps it, which is why the detail is read.
        if (event.detail > 0) button.blur();
        toggleExploreMode(view);
    });

    syncExploreButton(view);
}

/**
 * What the button says for the state as it stands: the picture of the state it
 * would take you to, the word for it, the `title` with the key in it, and
 * whether explore is on.
 *
 * Every one of the four is read off `exploreButton`, so the button can never
 * show the picture for one state and the word for the other.
 */
export function syncExploreButton(view) {
    const button = view.elements.exploreSwitch;
    if (!button) return;

    const key = exploreKeyNow(view);
    const said = exploreButton(view.explore, key);

    // **Written only when it changes.** The screen is drawn again after
    // anything that could have changed what is shown, which is most of what the
    // other surfaces do, and the button changes on two of those: the state, and
    // a key moved on the settings. Writing a picture several hundred characters
    // long onto an element on every one of those draws is a style recalculation
    // the browser pays for and nobody asked for - which the browser check found
    // as a page that ran out of time rather than as anything visible.
    const now = `${said.state}:${key}`;
    if (view.elements.explore.dataset.said === now) return;
    view.elements.explore.dataset.said = now;

    const label = keyLabel(key) ? `${said.label} (${keyLabel(key)})` : said.label;

    // Written as both names: the unprefixed property is the standard and the
    // `-webkit-` one is what Safari still reads, and a mark drawn in one browser
    // and missing in another would be a button with a word and no picture.
    const mask = `url("${exploreMarkAddress(said.mark)}")`;
    view.elements.exploreMark.style.maskImage = mask;
    view.elements.exploreMark.style.webkitMaskImage = mask;
    view.elements.exploreWord.textContent = said.label;

    button.title = `${said.title} (${keyLabel(key)})`;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(said.pressed));
    view.elements.explore.dataset.state = said.state;
}

// --- The frame -----------------------------------------------------------------

/**
 * One frame of explore: the keys held move the camera, it is held clear of the
 * ground, and it is stood where the state says.
 *
 * The hover is not read and the dock is not drawn - there is no tool to hover
 * for and no panel on the screen - which is most of what makes a frame of
 * explore cheaper than a frame of build mode.
 */
export function trackExploreCamera(view, elapsed = 0) {
    const pointer = view.canvasPointer;
    const moved = moveExploreCamera(
        view.buildCamera,
        exploreIntent(view.buildKeys, { shift: pointer?.shift === true, alt: view.exploreSlow === true }),
        elapsed
    );

    view.buildCamera = holdExploreCamera(moved, groundAt(view));
    placeCanvasCamera(view);
}

// --- The pointer ------------------------------------------------------------------

/**
 * A press while exploring.
 *
 * **Every press the chosen scheme gives Select holds here too**, with no tool
 * in the way: whoever orbits with a middle drag in Blender explores with a
 * middle drag. The tool is read as Select at every press for that reason, and
 * not because Select is live - in explore no tool is.
 *
 * A double click of the main button is explore's own, and is read before the
 * scheme: it goes to what was clicked and frames it, which is the one control
 * explore has that no scheme names.
 */
export function onExplorePress(view, e) {
    if (!exploringNow(view)) return;

    if (e.button === 0 && (e.detail ?? 1) >= 2) {
        e.preventDefault();
        goToPressed(view, e);
        return;
    }

    const gesture = cameraGesture(pressedKeys(e), SELECT_TOOL, view.buildNavigation ?? undefined);
    if (!gesture) return;

    e.preventDefault();

    // The two a press carries out rather than dragging.
    if (gesture === NAV_FRAME_ALL || gesture === NAV_RESET_VIEW) {
        view.buildCamera = gesture === NAV_FRAME_ALL
            ? frameExploreAll(view.buildCamera)
            : homeExplore(view.explore, view.buildCamera);
        return;
    }

    view.renderer.domElement.setPointerCapture(e.pointerId);
    view.exploreDrag = {
        pointer: e.pointerId, gesture, x: e.clientX, y: e.clientY,
        // What an orbit turns about, read once at the press: the ground under
        // the pointer, which is what makes an orbit in explore an orbit about
        // the thing being looked at rather than about a point behind it.
        about: gesture === NAV_ORBIT ? pickCanvasPoint(view, e.clientX, e.clientY) : null
    };
    view.renderer.domElement.style.cursor = exploreCursor(view);
}

/** The pointer moving, and under a drag the camera turning or sliding by how far it went. */
export function onExploreDrag(view, e) {
    if (!exploringNow(view)) return;
    view.canvasPointer = { x: e.clientX, y: e.clientY, type: e.pointerType, shift: e.shiftKey };

    const drag = view.exploreDrag;
    if (!drag || e.pointerId !== drag.pointer) return;

    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;

    const speed = view.buildCameraSpeed ?? 1;
    view.buildCamera = dragExploreCamera(view, drag, dx * speed, dy * speed);
}

/** The press let go of, cancelled, or its capture lost: the drag ends where it is. */
export function onExploreRelease(view, e) {
    const drag = view.exploreDrag;
    if (!drag || e.pointerId !== drag.pointer) return;
    endExploreDrag(view);
}

/** The drag ended and the pointer given back, wherever the end came from. */
export function endExploreDrag(view) {
    const drag = view.exploreDrag;
    if (!drag) return;

    view.exploreDrag = null;
    const surface = view.renderer.domElement;
    if (surface.hasPointerCapture?.(drag.pointer)) surface.releasePointerCapture(drag.pointer);
    surface.style.cursor = exploreCursor(view);
}

/**
 * The camera after one move of a drag: each control its own named function over
 * the same state, exactly as a canvas reads them, under explore's own limits.
 */
function dragExploreCamera(view, drag, dx, dy) {
    const camera = view.buildCamera;
    const scheme = view.buildNavigation ?? undefined;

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
 * The wheel while exploring: the same zoom a canvas answers to, toward the
 * ground under the pointer, and never the page.
 */
export function onExploreWheel(view, e) {
    if (!exploringNow(view)) return;

    const scheme = view.buildNavigation ?? undefined;
    const gesture = cameraGesture({ ...eventModifiers(e), wheel: true }, SELECT_TOOL, scheme);
    e.preventDefault();
    if (gesture !== NAV_ZOOM && gesture !== NAV_DOLLY) return;

    const way = navigationStyle(scheme, WHEEL_ZOOMS_IN) === 'back' ? -1 : 1;
    const travel = wheelPixels(e.deltaY, e.deltaMode) * (view.buildCameraSpeed ?? 1) * way;
    const point = navigationStyle(scheme, ZOOM_CLOSES_ON) === 'centre'
        ? null
        : pickCanvasPoint(view, e.clientX, e.clientY);

    view.buildCamera = point == null
        ? zoomBuildCamera(view.buildCamera, travel)
        : zoomBuildCameraToward(view.buildCamera, travel, point);
}

/**
 * A double click: the view taken to what was clicked and framed, or - on bare
 * ground - aimed at the point itself, so a double click on a hillside still
 * takes the view there.
 *
 * The placements are read through `pickablePlacements`, which is the list a
 * click on a canvas is measured against: the same thing is clickable in both
 * states, and nothing about reading it changes the world.
 */
export function goToPressed(view, e) {
    const index = pickPlacementAt(view, e.clientX, e.clientY);
    const placements = pickablePlacements(view.builder);
    const bounds = index != null
        ? framedBounds({ picked: placements[index], selection: null, placements: [], size: canvasSize(view) })
        : null;

    view.buildCamera = goToExplore(view.buildCamera, {
        bounds,
        point: bounds == null ? pickCanvasPoint(view, e.clientX, e.clientY) : null
    });
}

/** The pointer over a world being explored: a hand, closed while a drag is held. */
export function exploreCursor(view) {
    if (!exploringNow(view)) return '';
    return view.exploreDrag != null ? 'grabbing' : 'grab';
}

// --- The keyboard ---------------------------------------------------------------

/**
 * A key while exploring.
 *
 * Explore takes every key the canvas would have taken, and the builder's own
 * are not read at all: no tool is chosen, no history is stepped, nothing is
 * erased, copied or pasted, and no panel opens. That is the plainest way to
 * keep the promise that nothing in explore alters the world - there is no
 * branch that could.
 *
 * `F` and `Home` keep the meaning they have in build mode, which is the rule
 * every key here is written under: a key never does one thing in build mode and
 * another in explore. Escape steps out of explore, which is what Escape does to
 * every other thing the builder opens over the canvas.
 */
export function onExploreKey(view, e) {
    const key = exploreKeyNow(view);

    if (isExploreKey(e.code, key) && !e.repeat && bare(e)) {
        e.preventDefault();
        leaveExploreMode(view);
        return;
    }

    if (isCanvasLeaveKey(e.code) && !e.repeat) {
        e.preventDefault();
        leaveExploreMode(view);
        return;
    }

    // A move key is held rather than acted on, so the frame moves the view for
    // as long as it is down; the arrows and the two page keys would scroll a
    // page given the chance. Alt is remembered with them, because a release of
    // Alt arrives as its own event and the frame has no event to read.
    if (isExploreMoveKey(e.code)) {
        e.preventDefault();
        view.buildKeys.add(e.code);
        view.exploreSlow = e.altKey === true;
        return;
    }

    if (isExploreFrameKey(e.code) && bare(e)) {
        e.preventDefault();
        frameUnderPointer(view);
        return;
    }

    if (isExploreHomeKey(e.code) && bare(e)) {
        e.preventDefault();
        view.buildCamera = homeExplore(view.explore, view.buildCamera);
    }
}

/** A key release while exploring: the key let go of, and the slow hold with Alt. */
export function onExploreKeyUp(view, e) {
    view.buildKeys.delete(e.code);
    if (e.altKey !== true) view.exploreSlow = false;
}

/** True for a press with no modifier held, which is how every key here is read. */
function bare(e) {
    return !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
}

/**
 * `F`: what the pointer is over framed, and the whole world where it is over
 * nothing - which is the one difference from the canvas's own `F`, where there
 * is a selection to frame instead and no selection in explore.
 */
export function frameUnderPointer(view) {
    const pointer = view.canvasPointer;
    const index = pointer ? pickPlacementAt(view, pointer.x, pointer.y) : null;
    const placements = pickablePlacements(view.builder);

    if (index == null) {
        view.buildCamera = frameExploreAll(view.buildCamera);
        return;
    }

    view.buildCamera = goToExplore(view.buildCamera, {
        bounds: framedBounds({
            picked: placements[index], selection: null, placements: [], size: canvasSize(view)
        })
    });
}

/**
 * The limits a world of this size is explored under, for a case or a host that
 * wants to read them off the mount rather than work them out.
 */
export function exploreWorldLimits(view) {
    return exploreLimits(canvasSize(view));
}

/** The state the builder is in now, as the entry answers it. */
export function builderStateNow(view) {
    return builderState(view.explore);
}

export { EXPLORE_KEY };
