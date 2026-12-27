/**
 * The build camera - where the view stands while a canvas is being built.
 *
 * Building a world is not playing in one, so this is not the camera a game
 * plays through: that one follows whatever the player travels in, and a canvas
 * has nothing to follow. What a canvas has is a middle, four edges, and
 * somebody who needs to see across it.
 *
 * It starts from the hold - one framing over the canvas, worked out from the
 * canvas's own size - and is moved from there as an orbit: a target on the
 * ground, a distance, a yaw and a pitch, every one a plain number. The wheel,
 * a drag and the keys are each a named function over that state, returning a
 * new one, so a panel that writes `TARGET z` later has somewhere to write it
 * that is not a matrix.
 *
 * Pure module with no DOM or Three.js dependency, so where the camera stands
 * can be unit tested in Node, and the renderer's side of it is a few lines
 * that copy the result onto a game's own camera.
 */

import { SELECT_TOOL } from './build-tools.js';
import { scalar } from './environment/elements.js';
import { directionToBearing } from './support/units.js';
import {
    NAVIGATION_SCHEMES, NAV_ORBIT, NAV_PAN, NAV_MOVE, NAV_FLY,
    NAV_FRAME_SELECTION, NAV_FRAME_ALL, NAV_RESET_VIEW, ORBIT_STYLE,
    controlKey, controlKeys, controlPresses, navigationGesture, navigationMayClick,
    navigationIntent, isNavigationKey, navigationStyle
} from './navigation.js';

/**
 * How far the view is tilted down from the horizon, in degrees.
 *
 * Steep enough to read the canvas as a square being worked on rather than as
 * country being travelled over, and short of straight down, which would lose
 * every bit of relief the ground has.
 */
export const CANVAS_PITCH = 55;

/**
 * How far back the camera stands, as a fraction of the canvas it is looking at.
 *
 * Written against the canvas rather than as a number of units because what it
 * has to do is frame the canvas: a distance that framed a 16000-unit square
 * would be the wrong distance for any other.
 */
export const CANVAS_STANDOFF = 0.95;

/**
 * How far the camera can see over a canvas, as a multiple of the canvas size.
 *
 * A game's own far plane is however far it draws its world, which is the
 * ground its fog is promising, and it is usually shorter than the diagonal of
 * what the builder lays out. That is right for playing in a world and wrong
 * for building one: the canvas's far corner is the extent of what is being
 * built, so it has to be drawn rather than clipped away.
 *
 * And it has to be drawn from wherever the camera can be taken, not only from
 * the hold. The furthest the camera stands is the hold's distance, from a
 * target that can be panned to a corner, so the corner opposite is that
 * distance and the diagonal away at most: `CANVAS_STANDOFF + Math.SQRT2`, about
 * 2.36, with room above it for ground that rises off the plane.
 */
export const CANVAS_FAR = 2.5;

/**
 * How much of a game's own fog is left over a canvas.
 *
 * A game's air is thick on purpose - it is what keeps the end of the ground out
 * of frame - and a canvas is the opposite case. Its four edges are the extent
 * of what is being built and are there to be seen, so the air is cleared to
 * where the far corner still reads as ground rather than as sky.
 */
export const CANVAS_FOG = 0.06;

/** How far the view can tilt, in degrees off the horizon: never flat, never straight down. */
export const MIN_PITCH = 10;
export const MAX_PITCH = 85;

/**
 * How far the view may be tilted in a state, and how high its target may be
 * taken: the pair above and the pair at `TARGET_LOW`, unless the state carries
 * its own.
 *
 * **They are the state's rather than the module's** for the reason `nearest`,
 * `furthest` and `reach` already are: a canvas holds the view over what is
 * being built, and explore - `js/explore.js` - is the same arithmetic read
 * under wider limits, where the camera may look level and up and may leave the
 * ground. Written as a second set of functions it would be a second camera,
 * which is the one thing the explore state must not be; written as a range the
 * state carries, every gesture below is one function over both.
 *
 * A state that names neither reads exactly the constants that were written
 * into each clamp before there was a range, so every session the builder ever
 * had moves as it always did.
 */
export function pitchRange(state) {
    return {
        low:  Number.isFinite(state?.pitchLow)  ? state.pitchLow  : MIN_PITCH,
        high: Number.isFinite(state?.pitchHigh) ? state.pitchHigh : MAX_PITCH
    };
}

/** And how high the point the view turns about may be taken, in units. */
export function heightRange(state) {
    return {
        low:  Number.isFinite(state?.heightLow)  ? state.heightLow  : TARGET_LOW,
        high: Number.isFinite(state?.heightHigh) ? state.heightHigh : TARGET_HIGH
    };
}

/**
 * How close the camera can come, as a fraction of the canvas: 320 units over
 * the default 16000, near enough to work a single hill and far enough that the
 * view is still of ground rather than of one vertex.
 */
export const CANVAS_NEAREST = 0.02;

/** How far a drag of one pixel turns the view, in degrees. */
export const ORBIT_DEGREES_PER_PIXEL = 0.25;

/**
 * How much a wheel pixel zooms, as a fraction of the distance it moves. A
 * fraction rather than a number of units, so a notch moves the view by the same
 * share of what is in frame whether it is close in or framing the whole canvas.
 */
export const ZOOM_PER_PIXEL = 0.0015;

/**
 * How fast a held key moves the target, as a share of the distance per second:
 * half of what is in frame each second, which crosses the view in about two -
 * quick enough to travel, slow enough to stop where the eye wanted to.
 */
export const MOVE_RATE = 0.5;

/**
 * The longest a single frame may move the view for, in seconds. A frame that
 * arrives after the tab was hidden carries the whole time it was hidden, and a
 * key held across that would throw the target off the canvas in one step.
 */
export const MAX_MOVE_STEP = 0.1;

/** How far the camera is kept above the ground under it, in units. */
export const CAMERA_CLEARANCE = 40;

/**
 * The two things a press on the canvas drove the camera to do before there was
 * a scheme to choose. They are `js/navigation.js`'s own ids, published from
 * here under the names they had, so nothing that read them had to be rewritten
 * when the table behind them became one of many.
 */
export const CAMERA_ORBIT = NAV_ORBIT;
export const CAMERA_PAN   = NAV_PAN;

/** The scheme a call that names none is answered with: the builder's own. */
export const DEFAULT_SCHEME = NAVIGATION_SCHEMES[0];

/**
 * Which press drives which gesture under the builder's own scheme, by button
 * and by whether `shift` was down at the press.
 *
 * Read off `js/navigation.js` rather than written out, so there is one table
 * and not two: what this says is exactly what the `builder` scheme says, and a
 * press moved there is a row that moves here. It carries the orbit and the pan
 * alone, which is every press that scheme has, and is what the control
 * reference read before the reference learnt to read a scheme of its own.
 *
 * A right press is also a right click, which opens the popup on the selection,
 * so it does not turn the view until it has travelled past what a click may -
 * see `pressMayClick`.
 */
export const CAMERA_GESTURES = Object.freeze([NAV_ORBIT, NAV_PAN].flatMap(gesture =>
    controlPresses(DEFAULT_SCHEME, gesture).map(press => Object.freeze({
        gesture, button: press.button, shift: press.shift === true, tools: press.tools ?? null
    }))));

/**
 * The keys that move the target across the ground under the builder's own
 * scheme, relative to the view: the `MOVE` fields of Select's panel, as keys.
 * Each direction's keys are listed as alternatives, letters first, so the
 * control list reads them `W/A/S/D or ↑/←/↓/→`.
 */
export const BUILD_MOVE_KEYS = Object.freeze(controlKeys(DEFAULT_SCHEME, NAV_MOVE));

/** The key that puts the hold back under the builder's own scheme. */
export const REFRAME_KEYS = Object.freeze([controlKey(DEFAULT_SCHEME, NAV_RESET_VIEW)]);

/**
 * The key that frames what is selected, which engines' editors have made `F`.
 *
 * It is free to be taken. The builder reads its keys only while it is open and
 * the game is paused behind it, so a canvas's key only has to miss the ones the
 * canvas itself reads - the move keys, `Home`, `O`, `H`, `Escape` and the two
 * history combinations - and `F` misses all of them. A game is free to bind a
 * control of its own onto it too, for the same reason `W/A/S/D` are free:
 * nothing outside the builder answers to it while the builder is open, so the
 * two can never both read one press.
 */
export const FRAME_KEYS = Object.freeze([controlKey(DEFAULT_SCHEME, NAV_FRAME_SELECTION)]);

/**
 * How far a game draws its own world, which is the floor under a canvas's far
 * plane: a canvas smaller than what the game was already drawing keeps the
 * game's reach, so opening the builder never shortens what was on the screen.
 *
 * It is a view distance and not a fact about a world - a game sets it from its
 * fog, its tiles or its frame rate - so it is the game's to name, and every
 * reading of it here is an option. This is what is read when a game names none:
 * `docs/host.md` carries the row, and `docs/boundary.md` the reason the tile
 * grid itself is the package's while the reach over it is not.
 */
export const DEFAULT_TILE_REACH = 12000;

const RADIANS = Math.PI / 180;

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

/**
 * How far back the hold stands: the share of the canvas `CANVAS_STANDOFF` gives,
 * held inside what the camera can see.
 */
function holdDistance(span, far, reach) {
    const limit = far > 0 ? far : canvasFarPlane(span, reach);
    return Math.min(span * CANVAS_STANDOFF, limit);
}

/**
 * Where the camera stands over a canvas, and what it looks at.
 *
 * The target is the middle of the canvas at ground level, which is the middle
 * of the home tile - a canvas is one tile and the world is laid out from the
 * middle of it. The camera stands back along one axis and up by the pitch, so
 * the view is square to the canvas rather than at a corner of it: an edge being
 * worked to reads as an edge when it is parallel to the frame.
 *
 * The distance is held inside what the camera can see, so a canvas bigger than
 * the far plane is framed as far as the far plane allows rather than being
 * placed where the whole of it would be clipped.
 */
export function canvasCamera(size = 0, { pitch = CANVAS_PITCH, far = 0, reach = DEFAULT_TILE_REACH } = {}) {
    const span = Math.max(Number(size) || 0, 0);
    const away = holdDistance(span, far, reach);
    const tilt = Math.max(Math.min(Number(pitch) || 0, 89), 1) * RADIANS;

    return {
        target:   { x: 0, y: 0, z: 0 },
        position: { x: 0, y: away * Math.sin(tilt), z: away * Math.cos(tilt) }
    };
}

/**
 * How far the camera over a canvas has to be able to see, which is past the
 * canvas's far corner from wherever the camera can be taken.
 *
 * A canvas smaller than `reach` - how far the game was already drawing - keeps
 * that reach, so opening the builder never shortens what was on the screen.
 */
export function canvasFarPlane(size = 0, reach = DEFAULT_TILE_REACH) {
    const span = Math.max(Number(size) || 0, 0);
    return Math.max(span * CANVAS_FAR, Math.max(Number(reach) || 0, 0));
}

/**
 * The camera over a canvas as state that can be moved: seeded from the hold,
 * so the first frame of a session is exactly the frame the hold always drew.
 *
 * It carries its own bounds - how near, how far, and how far from the middle
 * the target may go - worked out from the canvas once, so a gesture is a
 * function of the state alone.
 */
export function createBuildCamera(size = 0, { far = 0, reach = DEFAULT_TILE_REACH } = {}) {
    const span     = Math.max(Number(size) || 0, 0);
    const distance = holdDistance(span, far, reach);

    return {
        target:   { x: 0, y: 0, z: 0 },
        distance,
        yaw:      0,
        pitch:    CANVAS_PITCH,
        // How far the view is turned round its own line of sight. Nothing but
        // a roll moves it, and the turntable orbit never does, so a session
        // that never rolls carries a zero here and draws exactly as it always
        // did - see `buildCameraUp`.
        roll:     0,
        // The hold frames the whole canvas, so it is the furthest out a zoom
        // goes; nearer than a hill is a view of one vertex.
        nearest:  Math.min(span * CANVAS_NEAREST, distance),
        furthest: distance,
        // The target stays over the canvas, so the thing being built cannot be
        // pushed out of frame.
        reach:    span / 2
    };
}

/** Where the camera stands for a state, and what it looks at. */
export function buildCameraPosition(state) {
    const yaw   = state.yaw * RADIANS;
    // The one clamp here that is not the state's range: it keeps the trig off
    // the poles, where a view has no direction across the ground at all. The
    // range is taken in too, so a state that may look up is not pulled back
    // down to the builder's own floor.
    const { low, high } = pitchRange(state);
    const pitch = clamp(state.pitch, Math.min(low, 1), Math.max(high, 89)) * RADIANS;
    const flat  = state.distance * Math.cos(pitch);
    const { target } = state;

    return {
        target: { ...target },
        position: {
            x: target.x + flat * Math.sin(yaw),
            y: target.y + state.distance * Math.sin(pitch),
            z: target.z + flat * Math.cos(yaw)
        }
    };
}

/**
 * The ground directions the view faces along: `ahead` into the screen and
 * `right` across it, both level. At a yaw of 0 the camera stands back along z,
 * so ahead is toward -z and right is +x.
 */
/**
 * The bearing the view looks along over the ground, in degrees round the
 * compass card: what a template placed from it arrives lined up with.
 */
export function viewBearing(state) {
    const { ahead } = groundAxes(Number(state?.yaw) || 0);
    return directionToBearing(ahead.x, ahead.z);
}

function groundAxes(yaw) {
    const turn = yaw * RADIANS;
    return {
        ahead: { x: -Math.sin(turn), z: -Math.cos(turn) },
        right: { x:  Math.cos(turn), z: -Math.sin(turn) }
    };
}

function withTarget(state, x, z) {
    const reach = Math.max(state.reach, 0);
    return { ...state, target: { ...state.target, x: clamp(x, -reach, reach), z: clamp(z, -reach, reach) } };
}

/**
 * Turns the view by a drag. Across the screen turns it about the target, the
 * ground following the pointer; down the screen tilts it toward looking
 * straight down, held off both poles. The distance and the target do not move.
 *
 * `style` is the orbit's own, as `ORBIT_STYLE` names one:
 *
 * - **turntable**, which is what a canvas has always answered to: the horizontal
 *   drag turns about the world's own up, so the horizon stays level however far
 *   the view is turned. The roll is untouched.
 * - **trackball**, which does not keep it level: the horizontal drag turns about
 *   the *camera's* own up, and the camera's up is tilted from the world's by
 *   the pitch. A turn about an axis that far off the world's up comes to a yaw
 *   of `cos(pitch)` and a roll of `sin(pitch)`, which is the whole of the
 *   difference: near the horizon a trackball drag is a yaw, looking straight
 *   down it is a roll, and in between it is both, which is a trackball.
 */
export function orbitBuildCamera(state, dx = 0, dy = 0, { style = 'turntable' } = {}) {
    const across = (Number(dx) || 0) * ORBIT_DEGREES_PER_PIXEL;
    const down   = (Number(dy) || 0) * ORBIT_DEGREES_PER_PIXEL;
    const tilts  = pitchRange(state);
    const pitch  = clamp(state.pitch + down, tilts.low, tilts.high);

    if (style !== 'trackball') return { ...state, yaw: state.yaw - across, pitch };

    const tilt = clamp(state.pitch, tilts.low, tilts.high) * RADIANS;
    return {
        ...state,
        yaw:   state.yaw - across * Math.cos(tilt),
        pitch,
        roll:  wrapDegrees((Number(state.roll) || 0) - across * Math.sin(tilt))
    };
}

/**
 * The camera's own up, which is the world's own turned by the roll about the
 * line of sight. A state with no roll on it answers `(0, 1, 0)` exactly, so a
 * renderer handed this draws every session that never rolled the way it always
 * drew it.
 *
 * Worked as the world's up with the part of it along the line of sight taken
 * out, turned in the plane square to that line: the standard rotation of a
 * vector about an axis, written out rather than reached for, there being one
 * vector and one axis.
 */
export function buildCameraUp(state) {
    const roll = wrapDegrees(Number(state?.roll) || 0);
    if (roll === 0) return { x: 0, y: 1, z: 0 };

    const yaw   = (Number(state?.yaw) || 0) * RADIANS;
    const pitch = clamp(Number(state?.pitch) || 0, 1, 89) * RADIANS;

    // The line of sight, from the camera toward the target.
    const ahead = {
        x: -Math.cos(pitch) * Math.sin(yaw),
        y: -Math.sin(pitch),
        z: -Math.cos(pitch) * Math.cos(yaw)
    };
    // The view's own right and up with no roll on them.
    const right = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
    const up = {
        x: ahead.y * right.z - ahead.z * right.y,
        y: ahead.z * right.x - ahead.x * right.z,
        z: ahead.x * right.y - ahead.y * right.x
    };

    const turn = roll * RADIANS;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    return {
        x: up.x * cos + right.x * sin,
        y: up.y * cos + right.y * sin,
        z: up.z * cos + right.z * sin
    };
}

/**
 * Turns the view round its own line of sight by a drag across the screen, held
 * inside one turn either way so a view rolled round twice reads as the way it
 * leans. Nothing else about the camera moves: a roll is the one gesture that
 * leaves the position, the target and both angles exactly as they were.
 */
export function rollBuildCamera(state, dx = 0) {
    return { ...state, roll: wrapDegrees((Number(state.roll) || 0) - (Number(dx) || 0) * ORBIT_DEGREES_PER_PIXEL) };
}

/**
 * The orbit that looks at a new point from where the camera stands now: the
 * target moved there, and the distance and the angles worked out again from the
 * offset that leaves.
 *
 * This is what `ORBIT_ABOUT` is: an orbit about the selection, or about the
 * ground under the pointer, is this call and then the ordinary orbit. A point
 * the clamps cannot reach - one that would take the target off the canvas, or
 * stand the camera nearer than the view comes - lands as near to it as they
 * allow, and a point the camera is already at leaves the state alone, there
 * being no direction to look along.
 */
export function aimBuildCamera(state, point) {
    if (point == null) return state;
    const { position } = buildCameraPosition(state);
    const dx = position.x - point.x;
    const dy = position.y - (Number(point.y) || 0);
    const dz = position.z - point.z;
    const flat = Math.hypot(dx, dz);
    const distance = Math.hypot(dx, dy, dz);
    if (!(distance > 0)) return state;

    const heights = heightRange(state);
    const tilts   = pitchRange(state);
    const aimed = {
        ...state,
        target: { ...state.target, y: clamp(Number(point.y) || 0, heights.low, heights.high) },
        distance: clamp(distance, state.nearest, state.furthest),
        pitch: clamp(Math.atan2(dy, flat) / RADIANS, tilts.low, tilts.high),
        yaw: flat > 0 ? wrapDegrees(Math.atan2(dx, dz) / RADIANS) : state.yaw
    };

    return withTarget(aimed, point.x, point.z);
}

/**
 * Turns the camera where it stands: a free look, which is the one gesture that
 * moves what is being looked at rather than where it is looked from.
 *
 * The orbit carries a target and a distance, not a camera, so a look is worked
 * the other way round from an orbit: the camera's place is taken first, the
 * angles are turned, and the target is put back at that distance along the new
 * line of sight, which leaves the camera where it was.
 *
 * **Except at the canvas's edge.** The target is held over the canvas, so a
 * look that would swing it off the edge is a look whose target is clamped, and
 * a clamped target does move the camera. That is the one place a look is not
 * exactly a turn in place, and it is the right trade over a canvas: what is
 * being built stays reachable, and a look that cannot be completed is a look
 * that stops at the edge rather than one that takes the view off the work.
 */
export function lookBuildCamera(state, dx = 0, dy = 0) {
    const { position } = buildCameraPosition(state);
    const tilts = pitchRange(state);
    const turned = {
        ...state,
        yaw:   wrapDegrees(state.yaw + (Number(dx) || 0) * ORBIT_DEGREES_PER_PIXEL),
        pitch: clamp(state.pitch - (Number(dy) || 0) * ORBIT_DEGREES_PER_PIXEL, tilts.low, tilts.high)
    };

    // Where the camera would look from those angles, read back as the target
    // that leaves the camera where it is.
    const pitch = clamp(turned.pitch, Math.min(tilts.low, 1), Math.max(tilts.high, 89)) * RADIANS;
    const yawed = turned.yaw * RADIANS;
    const flat  = turned.distance * Math.cos(pitch);
    const heights = heightRange(state);
    const aimed = {
        ...turned,
        target: {
            ...turned.target,
            y: clamp(position.y - turned.distance * Math.sin(pitch), heights.low, heights.high)
        }
    };

    return withTarget(aimed, position.x - flat * Math.sin(yawed), position.z - flat * Math.cos(yawed));
}

/**
 * Flies the view: the camera moved any way it faces, by a share of the distance
 * per second of real time, the way the ground move is moved and under the same
 * cap on a single frame.
 *
 * `forward` is along the line of sight, which on a tilted view carries the
 * camera down toward the ground as well as across it; `right` is level across
 * the screen; `up` is the world's own up, which is what every engine's `Q` and
 * `E` do, rather than the camera's, so a view tilted over still rises
 * vertically.
 *
 * The target carries the camera, so a fly is a move of the target and the
 * camera follows it at the same distance and the same angles. The height is
 * held between `TARGET_LOW` and `TARGET_HIGH`, as every other write of it is,
 * and the ground reach holds the two level directions.
 */
export function flyBuildCamera(state, { forward = 0, right = 0, up = 0 } = {}, elapsed = 0) {
    const step = state.distance * MOVE_RATE * clamp(Number(elapsed) || 0, 0, MAX_MOVE_STEP);
    if (step === 0 || (forward === 0 && right === 0 && up === 0)) return state;

    const tilts = pitchRange(state);
    const heights = heightRange(state);
    const pitch = clamp(state.pitch, tilts.low, tilts.high) * RADIANS;
    const axes  = groundAxes(state.yaw);
    const level = Math.cos(pitch);
    const risen = { ...state.target, y: clamp(state.target.y + up * step - forward * step * Math.sin(pitch), heights.low, heights.high) };

    return withTarget({ ...state, target: risen },
        state.target.x + (axes.ahead.x * forward * level + axes.right.x * right) * step,
        state.target.z + (axes.ahead.z * forward * level + axes.right.z * right) * step);
}

/**
 * Pushes the camera in or pulls it out by a drag down the screen: a dolly.
 *
 * Over a canvas the view is an orbit, and an orbit's camera stands at a
 * distance from what it looks at: moving the camera toward what it looks at and
 * bringing the view nearer are the same arithmetic, which is why one function
 * serves the dolly and the drag form of the zoom. The difference the two names
 * carry in a program with a lens - a zoom changing the lens and a dolly moving
 * the camera - has nothing over a canvas to be a difference in, the field of
 * view being Select's own row and not a gesture.
 */
export function dollyBuildCamera(state, pixels = 0) {
    return zoomBuildCamera(state, pixels);
}

/**
 * A drag's travel as a wheel's would be, so a scheme that zooms on a drag
 * zooms by the same share per pixel as one that zooms on the wheel: down the
 * screen is out, as the wheel's own down the page is.
 */
export function dragPixels(dx = 0, dy = 0) {
    return Number(dy) || 0;
}

/**
 * Frames the whole canvas, leaving the angles as they are: `Frame All`, which
 * is `Frame the Selection` read over everything there is.
 *
 * It is not `Home`. `Home` puts the starting view back, which squares the view
 * to the canvas and levels the tilt; this keeps the arrangement that has been
 * worked out and only stands far enough back to see across the whole of it,
 * which is what `zoom extents` does in a program that has one.
 */
export function frameAllBuildCamera(state) {
    const reach = Math.max(state.reach, 0);
    return frameBuildCamera(state, { minX: -reach, maxX: reach, minZ: -reach, maxZ: reach });
}

/**
 * How many world units one screen pixel spans, square to the view, at
 * `distance` from the camera through a vertical field of view of `fov`
 * degrees across a view `viewHeight` pixels tall: what a pan moves the ground
 * by, and what a brush measured in pixels comes to in the world where it is
 * pressed.
 */
export function unitsPerPixel(distance, fov = 70, viewHeight = 1) {
    return 2 * (Number(distance) || 0) * Math.tan((Number(fov) || 70) * RADIANS / 2) / Math.max(Number(viewHeight) || 1, 1);
}

/**
 * Slides the view by a drag, the ground following the pointer: the target
 * moves the other way across the ground, by what one pixel spans at the
 * target's distance. The distance and the angles do not move.
 *
 * Down the screen is foreshortened on tilted ground, so a vertical drag is
 * stretched by the pitch to keep the ground under the pointer rather than
 * slipping behind it.
 */
export function panBuildCamera(state, dx = 0, dy = 0, { viewHeight = 1, fov = 70 } = {}) {
    const perPixel = unitsPerPixel(state.distance, fov, viewHeight);
    const tilts    = pitchRange(state);
    // A view looking level has no ground under the pointer to keep there, so
    // the stretch is held at the builder's own floor: past it a pan would run
    // away to the horizon rather than sliding.
    const stretch  = 1 / Math.sin(Math.max(Math.abs(clamp(state.pitch, tilts.low, tilts.high)), MIN_PITCH) * RADIANS);
    const { ahead, right } = groundAxes(state.yaw);
    const across = -(Number(dx) || 0) * perPixel;
    const along  =  (Number(dy) || 0) * perPixel * stretch;

    return withTarget(state,
        state.target.x + right.x * across + ahead.x * along,
        state.target.z + right.z * across + ahead.z * along);
}

/**
 * Moves the target across the ground on held keys: `forward` into the screen
 * and `right` across it, each -1, 0 or 1, by a share of the distance per second
 * of real time. A game's own clock is stopped for as long as the builder is
 * open, so this is handed the clock's real delta - and nothing at all moves on
 * a frame handed none.
 */
export function moveBuildCamera(state, { forward = 0, right = 0 } = {}, elapsed = 0) {
    const step = state.distance * MOVE_RATE * clamp(Number(elapsed) || 0, 0, MAX_MOVE_STEP);
    if (step === 0 || (forward === 0 && right === 0)) return state;

    const axes = groundAxes(state.yaw);
    return withTarget(state,
        state.target.x + (axes.ahead.x * forward + axes.right.x * right) * step,
        state.target.z + (axes.ahead.z * forward + axes.right.z * right) * step);
}

/**
 * Zooms by a wheel's travel in pixels: down the page is out, up is in, each as
 * a share of the distance, held between the nearest and the hold. The target
 * does not move - the wheel zooms toward the middle of the screen until the
 * ground under the pointer can be found.
 */
export function zoomBuildCamera(state, pixels = 0) {
    const distance = state.distance * Math.exp((Number(pixels) || 0) * ZOOM_PER_PIXEL);
    return { ...state, distance: clamp(distance, state.nearest, state.furthest) };
}

/**
 * Zooms by a wheel's travel toward a point on the ground - the one under the
 * pointer - rather than toward the middle of the screen, so what the pointer is
 * on stays under it while the view closes on it.
 *
 * The camera and its target are both scaled about the point by the share the
 * distance changed by. A scaling about a point keeps every direction from that
 * point, so the point is seen along the same line before and after and sits on
 * the same pixel. Given no point - a pointer over the sky, or off the canvas -
 * it zooms toward the target as the wheel always did. At the edge of the canvas
 * the target is held over it, which is the one place the point can drift.
 */
export function zoomBuildCameraToward(state, pixels = 0, point = null) {
    const zoomed = zoomBuildCamera(state, pixels);
    if (point == null || !(state.distance > 0)) return zoomed;

    const share = zoomed.distance / state.distance;
    const toward = (from, to) => to + (from - to) * share;
    const target = {
        x: toward(state.target.x, point.x),
        y: toward(state.target.y, Number(point.y) || 0),
        z: toward(state.target.z, point.z)
    };

    return withTarget({ ...zoomed, target: { ...zoomed.target, y: target.y } }, target.x, target.z);
}

/**
 * Puts the hold back: the middle of the canvas, square to it, framing the whole
 * of it, and level - a view left leaning by a trackball orbit or a roll is put
 * upright again, this being the one gesture whose whole job is to undo whatever
 * the view has been taken through.
 */
export function reframeBuildCamera(state) {
    return { ...state, target: { x: 0, y: 0, z: 0 }, distance: state.furthest, yaw: 0, pitch: CANVAS_PITCH, roll: 0 };
}

/**
 * Frames a patch of ground: the view turns about the middle of `bounds` and
 * stands as far back as it takes to see across them.
 *
 * The angles do not move, which is what makes this different from `Home` and
 * is what an editor's `F` does: a view has been arranged that can be worked
 * in, and framing a thing in it should not take that arrangement away. What
 * moves is the point the view turns about - so the camera does turn, by having
 * something else to look at - and how far back it stands.
 *
 * The standoff is the hold's own: `CANVAS_STANDOFF` of the widest side, which
 * is the relationship that frames the whole canvas, so framing one mountain
 * and framing the canvas are one rule read at two sizes. Held between the
 * nearest the view comes and the hold's distance, and the target held over the
 * canvas, both by the bounds the state carries.
 *
 * `bounds` is `{ minX, maxX, minZ, maxZ }` in the canvas's frame, or null for
 * nothing to frame - which leaves the view exactly as it is.
 */
export function frameBuildCamera(state, bounds) {
    if (bounds == null) return state;
    const { minX, maxX, minZ, maxZ } = bounds;
    if (![minX, maxX, minZ, maxZ].every(Number.isFinite)) return state;

    const span = Math.max(maxX - minX, maxZ - minZ, 0);
    const distance = clamp(span * CANVAS_STANDOFF, state.nearest, state.furthest);
    const framed = { ...state, distance, target: { ...state.target, y: 0 } };
    return withTarget(framed, (minX + maxX) / 2, (minZ + maxZ) / 2);
}

/**
 * Which camera control a press drives, from its button, its modifiers and the
 * live tool - or null for a press the camera does not take.
 *
 * The scheme is the person's, and a call that names none is answered with the
 * builder's own, which is the table a canvas has always answered to. The whole
 * of the reading is `js/navigation.js`'s; this is the name the handlers and the
 * tests have always called it by.
 */
export function cameraGesture(event = {}, tool = SELECT_TOOL, scheme = DEFAULT_SCHEME) {
    return navigationGesture(event, tool, scheme);
}

/**
 * Whether a press the camera takes may yet be a click, and so moves nothing
 * until it has travelled past what a click may: Select's plain left press,
 * which picks what it is let go of over, and a plain right press, which opens
 * the popup on the selection. Neither is a click with a modifier held - that is
 * the selection's, or a pan - so those move from the first pixel.
 *
 * It does not read the scheme, and `navigationMayClick` says why: a right click
 * opens the popup and Select's left click picks whichever navigation is chosen.
 *
 * Returns which click it would be, `'pick'` or `'menu'`, or null.
 */
export function pressMayClick(event = {}, tool = SELECT_TOOL) {
    return navigationMayClick(event, tool);
}

/**
 * Which style the orbit is on under a scheme, for a handler about to orbit:
 * `turntable` or `trackball`, as `orbitBuildCamera` reads them.
 */
export function cameraOrbitStyle(scheme = DEFAULT_SCHEME) {
    return navigationStyle(scheme, ORBIT_STYLE);
}

/**
 * A wheel's travel in pixels, whatever unit the browser reported it in: some
 * report lines and a few report pages, and a notch should zoom the same either
 * way.
 */
export function wheelPixels(deltaY = 0, deltaMode = 0) {
    const scale = deltaMode === 1 ? 16 : deltaMode === 2 ? 800 : 1;
    return (Number(deltaY) || 0) * scale;
}

/**
 * Which way the held keys move the target: `forward` and `right` each -1, 0 or
 * 1, with opposite keys held together cancelling.
 */
export function moveIntent(held, scheme = DEFAULT_SCHEME) {
    const { forward, right } = navigationIntent(scheme, NAV_MOVE, held);
    return { forward, right };
}

/** Which way the held keys fly the camera: the three directions a fly has. */
export function flyIntent(held, scheme = DEFAULT_SCHEME) {
    return navigationIntent(scheme, NAV_FLY, held);
}

/** True for a key that moves the target. */
export function isBuildMoveKey(code, scheme = DEFAULT_SCHEME) {
    return isNavigationKey(scheme, NAV_MOVE, code);
}

/** True for a key that flies the camera, which is only read while the fly's press is held. */
export function isFlyKey(code, scheme = DEFAULT_SCHEME) {
    return isNavigationKey(scheme, NAV_FLY, code);
}

/** True for a key that puts the hold back. */
export function isReframeKey(code, scheme = DEFAULT_SCHEME) {
    return isNavigationKey(scheme, NAV_RESET_VIEW, code);
}

/** True for a key that frames what is selected. */
export function isFrameKey(code, scheme = DEFAULT_SCHEME) {
    return isNavigationKey(scheme, NAV_FRAME_SELECTION, code);
}

/** True for a key that frames the whole canvas. */
export function isFrameAllKey(code, scheme = DEFAULT_SCHEME) {
    return isNavigationKey(scheme, NAV_FRAME_ALL, code);
}

/**
 * Where the camera may stand over ground of a given height: never closer to it
 * than the clearance, so a view taken low and close over a hill is not a view
 * from inside it.
 */
export function clearOfGround(position, groundHeight) {
    const floor = (Number(groundHeight) || 0) + CAMERA_CLEARANCE;
    return position.y < floor ? { ...position, y: floor } : position;
}

// --- The camera written out ----------------------------------------------------

/**
 * The field of view a canvas opens on, in degrees. It belongs to the
 * renderer's camera rather than to the orbit, so it is kept beside the state
 * rather than in it.
 */
export const DEFAULT_FOV = 70;

/**
 * How far the field of view may be taken, as a percentage of the default: wide
 * enough to see round a hill, and short of where the view turns the canvas
 * inside out at its edges.
 */
export const FOV_LOW  = 50;
export const FOV_HIGH = 150;

/** How high or low the point the view turns about may be taken, in units. */
export const TARGET_LOW  = -500;
export const TARGET_HIGH = 3000;

/** How far one press of a `PAN` or `MOVE` row slides the view, as a share of the distance. */
export const NUDGE_SHARE = 0.1;

/** An angle brought into -180 to 180, so a view turned round twice reads as the way it faces. */
export function wrapDegrees(degrees) {
    return ((((Number(degrees) || 0) + 180) % 360) + 360) % 360 - 180;
}

/**
 * The camera as the fields Select's panel shows - where the camera stands,
 * the point it turns about, its two angles, its zoom and its field of view -
 * each declared with the same helpers as any element's range, so the one panel
 * draws them and cannot tell them from an element's.
 *
 * The bounds are worked out from the canvas the state was made for: the target
 * stays over it, the camera within a framing's distance of it, the zoom between
 * the hold and the nearest the view comes. Labels fall out of the names, which
 * is how `CAMERA X`, `ROTATE Y` and `FIELD OF VIEW` are written.
 */
export function cameraFieldRanges(state) {
    const reach = Math.max(state.reach, 0);
    const out   = reach + state.furthest;
    const zoomed = state.nearest > 0 ? Math.max(100, Math.round(state.furthest / state.nearest * 100)) : 100;

    return {
        cameraX:     scalar(-out, out, 0),
        cameraY:     scalar(0, Math.max(state.furthest, CAMERA_CLEARANCE) + TARGET_HIGH, 0),
        cameraZ:     scalar(-out, out, 0),
        targetX:     scalar(-reach, reach, 0),
        targetY:     scalar(heightRange(state).low, heightRange(state).high, 0),
        targetZ:     scalar(-reach, reach, 0),
        rotateX:     scalar(pitchRange(state).low, pitchRange(state).high, CANVAS_PITCH),
        rotateY:     scalar(-180, 180, 0),
        zoom:        scalar(100, zoomed, 100),
        fieldOfView: scalar(FOV_LOW, FOV_HIGH, 100)
    };
}

/**
 * What each of those fields reads for a state and a field of view: the camera's
 * position as the state stands it, the target, the pitch and the yaw - the yaw
 * brought round into -180 to 180 - the zoom as a percentage of the hold's
 * distance, so 100 is the whole canvas and 200 is twice as close, and the field
 * of view as a percentage of the default.
 */
export function readCameraFields(state, fov = DEFAULT_FOV) {
    const { position } = buildCameraPosition(state);
    return {
        cameraX: position.x,
        cameraY: position.y,
        cameraZ: position.z,
        targetX: state.target.x,
        targetY: state.target.y,
        targetZ: state.target.z,
        rotateX: state.pitch,
        rotateY: wrapDegrees(state.yaw),
        zoom: state.distance > 0 ? state.furthest / state.distance * 100 : 100,
        fieldOfView: (Number(fov) || DEFAULT_FOV) / DEFAULT_FOV * 100
    };
}

/**
 * Writes one field of the camera, typed or stepped, and returns the state and
 * field of view that come of it - every value held to what the view allows, so
 * a field can be asked for more than it can give and the readout then says
 * where it landed.
 *
 * Writing where the camera stands keeps the point it turns about and works the
 * orbit out again from the new offset: the distance, the pitch and the yaw that
 * put the camera there. A position the clamps cannot reach lands as near to it
 * as they allow.
 */
export function writeCameraField(state, fov, name, value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return { state, fov };

    switch (name) {
        case 'targetX':  return { state: withTarget(state, number, state.target.z), fov };
        case 'targetZ':  return { state: withTarget(state, state.target.x, number), fov };
        case 'targetY':  return { state: { ...state, target: { ...state.target, y: clamp(number, heightRange(state).low, heightRange(state).high) } }, fov };
        case 'rotateX':  return { state: { ...state, pitch: clamp(number, pitchRange(state).low, pitchRange(state).high) }, fov };
        case 'rotateY':  return { state: { ...state, yaw: wrapDegrees(number) }, fov };
        case 'zoom': {
            const share = number > 0 ? 100 / number : 1;
            return { state: { ...state, distance: clamp(state.furthest * share, state.nearest, state.furthest) }, fov };
        }
        case 'fieldOfView':
            return { state, fov: clamp(number, FOV_LOW, FOV_HIGH) / 100 * DEFAULT_FOV };
        case 'cameraX':
        case 'cameraY':
        case 'cameraZ':
            return { state: standCameraAt(state, name.slice(-1).toLowerCase(), number), fov };
        default:
            return { state, fov };
    }
}

/** The orbit that stands the camera with one axis moved, about the same target. */
function standCameraAt(state, axis, value) {
    const { position, target } = buildCameraPosition(state);
    const at = { ...position, [axis]: value };
    const dx = at.x - target.x, dy = at.y - target.y, dz = at.z - target.z;
    const flat = Math.hypot(dx, dz);
    const distance = Math.hypot(dx, dy, dz);
    if (!(distance > 0)) return state;

    return {
        ...state,
        distance: clamp(distance, state.nearest, state.furthest),
        pitch: clamp(Math.atan2(dy, flat) / RADIANS, pitchRange(state).low, pitchRange(state).high),
        yaw: flat > 0 ? wrapDegrees(Math.atan2(dx, dz) / RADIANS) : state.yaw
    };
}

/**
 * The rows of Select's panel that slide the view rather than hold a value: a
 * press either way moves it by a share of what is in frame. `PAN` slides it the
 * way a drag does, across the screen and up it; `MOVE` walks it across the
 * ground the way the keys do.
 */
export const CAMERA_NUDGES = Object.freeze([
    Object.freeze({ id: 'panX',        label: 'PAN X' }),
    Object.freeze({ id: 'panY',        label: 'PAN Y' }),
    Object.freeze({ id: 'moveForward', label: 'MOVE FORWARD' }),
    Object.freeze({ id: 'moveRight',   label: 'MOVE RIGHT' })
]);

/** Slides the view one press of a nudge row, `sign` being -1 or 1. */
export function nudgeBuildCamera(state, id, sign = 1, { viewHeight = 800, fov = DEFAULT_FOV } = {}) {
    const way = Math.sign(Number(sign) || 0);
    if (way === 0) return state;

    // A pan of a tenth of the screen, the way a drag that far would slide it.
    const pixels = viewHeight * NUDGE_SHARE * way;

    switch (id) {
        case 'panX':        return panBuildCamera(state, -pixels, 0, { viewHeight, fov });
        case 'panY':        return panBuildCamera(state, 0, pixels, { viewHeight, fov });
        case 'moveForward': return walkBuildCamera(state, way, 0);
        case 'moveRight':   return walkBuildCamera(state, 0, way);
        default:            return state;
    }
}

/**
 * A tenth of the distance across the ground, the way the view faces. Written
 * out rather than handed to `moveBuildCamera`, which holds a frame's step short
 * of what a press is meant to move.
 */
function walkBuildCamera(state, forward, right) {
    const step = state.distance * NUDGE_SHARE;
    const { ahead, right: across } = groundAxes(state.yaw);
    return withTarget(state,
        state.target.x + (ahead.x * forward + across.x * right) * step,
        state.target.z + (ahead.z * forward + across.z * right) * step);
}
