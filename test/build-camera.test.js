/**
 * Where the view stands while a canvas is built, and which press moves it.
 *
 * Three of the source's 36 cases read the game rather than the camera, and each
 * is written here as the half that is the package's:
 *
 * - **The air over a canvas**, which the source measures against the one fog
 *   density its own `js/sky.js` declares. The sky is this package's and arrives
 *   in Phase 13; until then what is held is the share itself and the thickest
 *   air a game may carry and still read its far corner as ground, worked out
 *   of the share rather than read off any game's figure.
 * - **The move keys**, which the source holds to being keys its own menus
 *   already take from the aircraft, so moving the view cannot also work a
 *   frozen aircraft's controls. Which keys a game has taken is the game's own
 *   answer and is not in this package at all - `docs/host.md` is where it is
 *   asked for, the same reading `test/tool-keys.test.js` made of the tool keys.
 * - **`Home`**, held there against the game's own key map and its reserved
 *   keys, for the same reason and with the same answer.
 *
 * And `TILE_REACH`, which the source imports from its own tile grid, is the
 * `reach` option here: how far a game draws its world is the game's, and
 * `DEFAULT_TILE_REACH` is only what is read when a game names none. The
 * thirty-seventh case below is that option, and is this package's own.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    canvasCamera, canvasFarPlane,
    CANVAS_PITCH, CANVAS_STANDOFF, CANVAS_FAR, CANVAS_FOG, DEFAULT_TILE_REACH,
    createBuildCamera, buildCameraPosition, orbitBuildCamera, panBuildCamera,
    zoomBuildCamera, zoomBuildCameraToward, moveBuildCamera, reframeBuildCamera, cameraGesture, pressMayClick, wheelPixels,
    moveIntent, isBuildMoveKey, isReframeKey, clearOfGround,
    CAMERA_ORBIT, CAMERA_PAN, CAMERA_GESTURES, BUILD_MOVE_KEYS, REFRAME_KEYS,
    MIN_PITCH, MAX_PITCH, MAX_MOVE_STEP, CAMERA_CLEARANCE,
    buildCameraUp, rollBuildCamera, aimBuildCamera, lookBuildCamera, flyBuildCamera,
    dollyBuildCamera, dragPixels, frameAllBuildCamera, cameraOrbitStyle, flyIntent,
    isFlyKey, isFrameAllKey, TARGET_LOW, TARGET_HIGH, wrapDegrees
} from '../js/build-camera.js';
import { navigationScheme, ORBIT_STYLE } from '../js/navigation.js';
import { DEFAULT_SIZE } from '../js/environment/elements.js';
import { SELECT_TOOL } from '../js/build-tools.js';

/** How far a camera placement stands from what it is looking at. */
function standoff({ position, target }) {
    return Math.hypot(position.x - target.x, position.y - target.y, position.z - target.z);
}

test('the camera looks at the middle of the canvas, which is the middle of the world', () => {
    const { target } = canvasCamera(DEFAULT_SIZE);
    assert.deepEqual(target, { x: 0, y: 0, z: 0 });
});

// Square to the canvas rather than at a corner of it: an edge being worked to
// reads as an edge when it is parallel to the frame.
test('the camera stands back along one axis rather than across a corner', () => {
    const { position } = canvasCamera(DEFAULT_SIZE);

    assert.equal(position.x, 0);
    assert.ok(position.y > 0, 'above the canvas');
    assert.ok(position.z > 0, 'and back from the middle of it');
});

test('the view is tilted down by the pitch it declares', () => {
    const { position, target } = canvasCamera(DEFAULT_SIZE);
    const down = Math.atan2(position.y - target.y, Math.hypot(position.x - target.x, position.z - target.z));

    assert.ok(Math.abs(down * 180 / Math.PI - CANVAS_PITCH) < 0.001,
        `the view should be ${CANVAS_PITCH} degrees down and it was ${down * 180 / Math.PI}`);
});

test('a steeper pitch stands the camera higher without moving it further off', () => {
    const shallow = canvasCamera(DEFAULT_SIZE, { pitch: 30 });
    const steep   = canvasCamera(DEFAULT_SIZE, { pitch: 75 });

    assert.ok(steep.position.y > shallow.position.y, 'higher');
    assert.ok(steep.position.z < shallow.position.z, 'and less of it behind');
    assert.ok(Math.abs(standoff(steep) - standoff(shallow)) < 0.001,
        'at the same distance, because the pitch turns the view rather than moving it');
});

// A pitch straight down loses every bit of relief the ground has, and one on
// the horizon is not looking at the canvas at all, so both poles are clamped.
test('the pitch is held off both poles', () => {
    for (const pitch of [0, -40, 90, 200, NaN, undefined]) {
        const { position, target } = canvasCamera(DEFAULT_SIZE, { pitch });
        const height = position.y - target.y;
        const flat   = Math.hypot(position.x - target.x, position.z - target.z);

        assert.ok(height > 0, `a pitch of ${pitch} should still be above the canvas`);
        assert.ok(flat > 0, `and a pitch of ${pitch} should still be back from it`);
    }
});

/**
 * The distance is written against the canvas rather than as a number of units,
 * because what it has to do is frame the canvas: a distance that framed a
 * 16000-unit square would be the wrong distance for any other.
 */
test('the distance is measured off the canvas it is framing', () => {
    assert.ok(Math.abs(standoff(canvasCamera(16000)) - 16000 * CANVAS_STANDOFF) < 0.001);
    assert.ok(Math.abs(standoff(canvasCamera(4000)) - 4000 * CANVAS_STANDOFF) < 0.001);
    assert.ok(standoff(canvasCamera(16000)) > standoff(canvasCamera(4000)),
        'a bigger canvas is stood further back from');
});

test('the camera never stands further off than it can see', () => {
    // A canvas far wider than the far plane allows: the camera is placed where
    // it can see rather than where the whole of the square would be clipped.
    const far = canvasFarPlane(1000);
    assert.ok(standoff(canvasCamera(1000000, { far })) <= far + 0.001,
        'the distance should be held inside the far plane it was handed');
});

test('a canvas of no size is not a reason to divide by it', () => {
    for (const size of [0, -16000, NaN, undefined, null, 'wide']) {
        const placement = canvasCamera(size);

        assert.ok(Number.isFinite(placement.position.x), `${size} should still place a camera`);
        assert.ok(Number.isFinite(placement.position.y));
        assert.ok(Number.isFinite(placement.position.z));
    }
});

/**
 * The far plane has to reach past the canvas's far corner rather than to its
 * middle, because that corner is the extent of what is being built. How far a
 * game draws its own world is usually shorter than the diagonal of what the
 * builder lays out, which is right for playing in a world - it is what keeps
 * the end of the ground out of frame - and wrong for building one.
 */
test('the far plane reaches past the canvas corner furthest from the camera', () => {
    const size = DEFAULT_SIZE;
    const far = canvasFarPlane(size);
    const { position } = canvasCamera(size);
    const half = size / 2;

    assert.ok(far > DEFAULT_TILE_REACH, 'and further than a game needs to draw');

    for (const [x, z] of [[half, half], [-half, half], [half, -half], [-half, -half]]) {
        const away = Math.hypot(position.x - x, position.y, position.z - z);
        assert.ok(away < far, `the corner at ${x},${z} is ${away} away and would be clipped at ${far}`);
    }
});

test('a canvas inside the reach a game draws keeps that reach rather than shortening it', () => {
    assert.equal(canvasFarPlane(100), DEFAULT_TILE_REACH);
    assert.equal(canvasFarPlane(0), DEFAULT_TILE_REACH);
    assert.equal(canvasFarPlane(DEFAULT_SIZE), DEFAULT_SIZE * CANVAS_FAR);
});

/**
 * And the reach is the game's: a game that draws further than the builder would
 * keeps its own distance, and one that names none is read at the package's.
 * `docs/host.md` carries the row, and `docs/boundary.md` the reason the tile
 * grid itself is the package's while the reach over it is not.
 */
test('how far a game draws is the game\'s own figure, and the floor under the far plane', () => {
    assert.equal(canvasFarPlane(100, 40000), 40000, 'a game that draws further keeps its own reach');
    assert.equal(canvasFarPlane(DEFAULT_SIZE, 40000), 40000, 'past the canvas\'s own corner, too');
    assert.equal(canvasFarPlane(DEFAULT_SIZE, 100), DEFAULT_SIZE * CANVAS_FAR,
        'and a game that draws less than the canvas is still shown the whole canvas');
    assert.equal(canvasFarPlane(100, 0), 100 * CANVAS_FAR,
        'a game that draws nothing leaves the canvas as the only floor');
    assert.equal(canvasFarPlane(100, -5), 100 * CANVAS_FAR, 'and a reach of nonsense is a reach of nothing');

    // The reach only ever lengthens the far plane, and so cannot move where a
    // session opens: the hold stands `CANVAS_STANDOFF` of the canvas back and
    // the far plane is `CANVAS_FAR` of it at the least, which is further.
    assert.ok(CANVAS_FAR > CANVAS_STANDOFF, 'or the hold would stand outside what it can see');
    for (const reach of [0, 10, DEFAULT_TILE_REACH, 400000]) {
        for (const size of [100, DEFAULT_SIZE, 1000000]) {
            assert.equal(createBuildCamera(size, { reach }).distance, size * CANVAS_STANDOFF,
                `a canvas ${size} across at a reach of ${reach}`);
        }
    }

    // What does move it is `far`, a far plane a game has already worked out for
    // itself: the hold is held inside that.
    assert.equal(createBuildCamera(DEFAULT_SIZE, { far: 1000 }).distance, 1000);
    assert.ok(Math.abs(standoff(canvasCamera(DEFAULT_SIZE, { far: 1000 })) - 1000) < 1e-9);
});

/**
 * And the air is cleared, which is the other half of being able to see the
 * edges. Exponential fog at the density a game plays in is total well inside
 * what the builder lays out, so a canvas left in it would be a disc of ground
 * in a grey wall.
 *
 * The source measures this against the one density its own `js/sky.js`
 * declares. The sky is this package's and arrives in Phase 13; what is held
 * until then is the share itself and the band it buys - worked out of the share
 * rather than read off any game's figure, so the densities below are samples
 * and no game's.
 */
test('the air over a canvas is clear enough to read its far corner as ground', () => {
    const corner = Math.hypot(DEFAULT_SIZE, DEFAULT_SIZE) / 2;
    // FogExp2: the fraction of a surface the air has taken at a distance.
    const hidden = density => 1 - Math.exp(-((density * corner) ** 2));

    assert.ok(CANVAS_FOG > 0, 'the air is thinned rather than taken away');
    assert.ok(CANVAS_FOG < 1, 'and thinned rather than left as the game had it');

    // The thickest air a game may carry and still read its canvas's far corner
    // as ground: `hidden < 0.5` is `(density * CANVAS_FOG * corner)^2 < ln 2`.
    const thickest = Math.sqrt(Math.LN2) / (CANVAS_FOG * corner);
    assert.ok(hidden(thickest * CANVAS_FOG) <= 0.5 + 1e-9,
        'the share should leave the corner readable at exactly that density');

    // And the band the share buys, at four sample densities inside it: the
    // corner reads as ground over a canvas and is hidden entirely without it.
    for (const share of [0.05, 0.1, 0.25, 0.5]) {
        const density = thickest * share;
        assert.ok(hidden(density * CANVAS_FOG) < 0.5,
            `at ${density} the far corner should read as ground, and it was ${hidden(density * CANVAS_FOG)} hidden`);
        assert.ok(hidden(density * CANVAS_FOG) < hidden(density),
            'and the air a game plays in hides more of it than the canvas\'s share of it does');
    }
    assert.ok(hidden(thickest) > 0.99, 'where the air the share stands down from hides it entirely');
});

// --- The camera that moves -------------------------------------------------

const near = (a, b, within = 1e-6) => Math.abs(a - b) <= within;
const samePoint = (a, b, within = 1e-6) => near(a.x, b.x, within) && near(a.y, b.y, within) && near(a.z, b.z, within);

// The base was put down under a canvas that already opened on the hold, so a
// session that moves nothing has to open on exactly the frame it always did.
test('a session opens on the hold, to the unit', () => {
    for (const size of [DEFAULT_SIZE, 4000, 1000000]) {
        const hold  = canvasCamera(size);
        const moved = buildCameraPosition(createBuildCamera(size));

        assert.ok(samePoint(moved.position, hold.position), `${size}: ${JSON.stringify(moved.position)} is not the hold`);
        assert.ok(samePoint(moved.target, hold.target));
    }
});

test('the wheel zooms out no further than the hold, and in no nearer than the nearest', () => {
    const start = createBuildCamera(DEFAULT_SIZE);

    assert.equal(zoomBuildCamera(start, 100000).distance, start.furthest, 'out stops at the hold');
    assert.equal(zoomBuildCamera(start, -100000).distance, start.nearest, 'in stops at the nearest');
    assert.ok(start.nearest > 0 && start.nearest < start.furthest);

    const inward = zoomBuildCamera(start, -100);
    assert.ok(inward.distance < start.distance, 'up the page is in');
    assert.ok(zoomBuildCamera(inward, 100).distance > inward.distance, 'and down the page is out');
    assert.deepEqual(inward.target, start.target, 'and the target does not move');
});

test('a notch zooms by the same share of the view, near or far', () => {
    const start = createBuildCamera(DEFAULT_SIZE);
    const far   = zoomBuildCamera(start, -100);
    const close = { ...far, distance: far.distance / 8 };

    assert.ok(near(zoomBuildCamera(close, -100).distance / close.distance, far.distance / start.distance));
});

test('an orbit turns the view and holds it off both poles', () => {
    const start = createBuildCamera(DEFAULT_SIZE);

    assert.equal(orbitBuildCamera(start, 0, 100000).pitch, MAX_PITCH, 'never straight down');
    assert.equal(orbitBuildCamera(start, 0, -100000).pitch, MIN_PITCH, 'never flat');

    const turned = orbitBuildCamera(start, 200, 0);
    assert.notEqual(turned.yaw, start.yaw, 'across the screen turns it');
    assert.equal(turned.distance, start.distance, 'about the target, at the same distance');
    assert.deepEqual(turned.target, start.target);

    const { position } = buildCameraPosition(turned);
    assert.ok(near(Math.hypot(position.x, position.y, position.z), start.distance),
        'so the camera stays the distance from the target it was');
});

test('a pan slides the target and nothing else', () => {
    const start = createBuildCamera(DEFAULT_SIZE);
    const slid  = panBuildCamera(start, 40, 0, { viewHeight: 800, fov: 70 });

    assert.ok(slid.target.x < 0, 'a drag to the right moves the ground with it, so the target goes left');
    assert.equal(slid.distance, start.distance);
    assert.equal(slid.yaw, start.yaw);
    assert.equal(slid.pitch, start.pitch);

    const down = panBuildCamera(start, 0, 40, { viewHeight: 800, fov: 70 });
    assert.ok(down.target.z < 0, 'and a drag down the screen moves the target away into it');
});

test('the target pans to the edge of the canvas and no further', () => {
    const start = createBuildCamera(DEFAULT_SIZE);
    const half  = DEFAULT_SIZE / 2;

    for (const [dx, dy] of [[-1e7, 0], [1e7, 0], [0, -1e7], [0, 1e7]]) {
        const { target } = panBuildCamera(start, dx, dy, { viewHeight: 800, fov: 70 });
        assert.ok(Math.abs(target.x) <= half && Math.abs(target.z) <= half,
            `a pan of ${dx},${dy} left the canvas at ${target.x},${target.z}`);
    }

    let keyed = start;
    for (let frame = 0; frame < 1000; frame++) keyed = moveBuildCamera(keyed, { forward: 1, right: 1 }, MAX_MOVE_STEP);
    assert.ok(Math.abs(keyed.target.x) <= half && Math.abs(keyed.target.z) <= half, 'and the keys stop there too');
});

/**
 * A held key moves into the screen, whichever way the screen faces, and by
 * real time: the simulation's step is 0 for as long as the builder is open, so
 * a move handed that would never move at all.
 */
test('a key moves the way the view faces, at any yaw', () => {
    for (const yaw of [0, 37, 90, 180, -135, 300]) {
        const start = { ...createBuildCamera(DEFAULT_SIZE), yaw };
        const { position, target } = buildCameraPosition(start);
        const facing = { x: target.x - position.x, z: target.z - position.z };

        const moved = moveBuildCamera(start, { forward: 1 }, 0.05);
        const went  = { x: moved.target.x - start.target.x, z: moved.target.z - start.target.z };
        const along = (went.x * facing.x + went.z * facing.z) / Math.hypot(facing.x, facing.z);

        assert.ok(along > 0, `at a yaw of ${yaw} forward should go into the screen`);
        assert.ok(near(along, Math.hypot(went.x, went.z)), 'and straight into it');
    }
});

test('a key moves by the elapsed time it is handed, and not at all on none', () => {
    const start = createBuildCamera(DEFAULT_SIZE);
    const short = moveBuildCamera(start, { right: 1 }, 0.02);
    const long  = moveBuildCamera(start, { right: 1 }, 0.04);

    assert.ok(near(long.target.x, short.target.x * 2), 'twice the time is twice the move');
    assert.equal(moveBuildCamera(start, { right: 1 }, 0), start, 'a frozen step moves nothing');
    assert.equal(moveBuildCamera(start, {}, 0.05), start, 'and neither does a frame with no key held');

    const stalled = moveBuildCamera(start, { right: 1 }, 30);
    const capped  = moveBuildCamera(start, { right: 1 }, MAX_MOVE_STEP);
    assert.deepEqual(stalled.target, capped.target,
        'a frame that carries a hidden tab\'s time moves no further than one frame may');
});

/**
 * What the pointer is on stays under the pointer: the camera and its target are
 * scaled about the point together, so the point is seen along the same line
 * before and after, and the view's own direction does not turn - which puts it
 * on the same pixel.
 */
test('a zoom toward a point keeps the point on the line it was seen along', () => {
    // Zoomed in first, so a zoom out has somewhere to go: the hold is as far out
    // as the view goes.
    const start = zoomBuildCamera(orbitBuildCamera(createBuildCamera(DEFAULT_SIZE), 140, -40), -600);
    const point = { x: 1800, y: 220, z: -2500 };

    for (const pixels of [-300, -60, 60, 300]) {
        const zoomed = zoomBuildCameraToward(start, pixels, point);
        const before = buildCameraPosition(start).position;
        const after  = buildCameraPosition(zoomed).position;

        const unit = (from, to) => {
            const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
            return { x: (to.x - from.x) / d, y: (to.y - from.y) / d, z: (to.z - from.z) / d };
        };
        const was = unit(before, point), is = unit(after, point);

        assert.ok(samePoint(was, is, 1e-9), `a zoom of ${pixels} moved the point off its line`);
        assert.equal(zoomed.yaw, start.yaw, 'and the view does not turn');
        assert.equal(zoomed.pitch, start.pitch);
        assert.notEqual(zoomed.distance, start.distance, 'while it does close in or pull back');
    }
});

test('a zoom with nothing under the pointer is the zoom toward the target', () => {
    const start = createBuildCamera(DEFAULT_SIZE);
    assert.deepEqual(zoomBuildCameraToward(start, -200, null), zoomBuildCamera(start, -200));
});

test('a zoom that is already at its limit moves nothing toward the point', () => {
    const start = createBuildCamera(DEFAULT_SIZE);
    const held = zoomBuildCameraToward(start, 500, { x: 3000, y: 0, z: 3000 });
    assert.deepEqual(held.target, start.target, 'out past the hold the view is where it was');
});

test('Home gives the hold back exactly, from anywhere', () => {
    let state = createBuildCamera(DEFAULT_SIZE);
    const hold = buildCameraPosition(state);

    state = orbitBuildCamera(state, 300, 120);
    state = panBuildCamera(state, 500, -200, { viewHeight: 800, fov: 70 });
    state = zoomBuildCamera(state, -900);

    const back = buildCameraPosition(reframeBuildCamera(state));
    assert.ok(samePoint(back.position, hold.position) && samePoint(back.target, hold.target));
});

test('no gesture rewrites the state it was handed', () => {
    const start = createBuildCamera(DEFAULT_SIZE);
    const copy  = structuredClone(start);

    orbitBuildCamera(start, 10, 10);
    panBuildCamera(start, 10, 10, { viewHeight: 800, fov: 70 });
    zoomBuildCamera(start, 10);
    moveBuildCamera(start, { forward: 1 }, 0.05);
    reframeBuildCamera(start);

    assert.deepEqual(start, copy);
    assert.deepEqual(JSON.parse(JSON.stringify(start)), copy, 'and the state is plain numbers a panel can write');
});

/**
 * The furthest the camera stands is the hold, and the target can be panned to
 * a corner, so the corner opposite is the furthest anything on the canvas can
 * be. It has to be inside the far plane from there, at every turn of the view.
 */
test('the far plane reaches the opposite corner from anywhere the camera can be taken', () => {
    const far  = canvasFarPlane(DEFAULT_SIZE);
    const half = DEFAULT_SIZE / 2;
    const corners = [[half, half], [-half, half], [half, -half], [-half, -half]];

    for (const [tx, tz] of corners) {
        for (let yaw = 0; yaw < 360; yaw += 15) {
            for (const pitch of [MIN_PITCH, CANVAS_PITCH, MAX_PITCH]) {
                const state = { ...createBuildCamera(DEFAULT_SIZE), target: { x: tx, y: 0, z: tz }, yaw, pitch };
                const { position } = buildCameraPosition(state);

                for (const [x, z] of corners) {
                    const away = Math.hypot(position.x - x, position.y, position.z - z);
                    assert.ok(away < far, `from ${tx},${tz} at yaw ${yaw} the corner ${x},${z} is ${away}, past ${far}`);
                }
            }
        }
    }
});

test('the camera is kept clear of the ground under it', () => {
    assert.deepEqual(clearOfGround({ x: 1, y: 900, z: 2 }, 880), { x: 1, y: 880 + CAMERA_CLEARANCE, z: 2 });
    const high = { x: 1, y: 5000, z: 2 };
    assert.equal(clearOfGround(high, 880), high, 'and left where it is when it already is');
});

// --- Which press is which ----------------------------------------------------

test('in Select a left drag orbits and a middle drag pans', () => {
    assert.equal(cameraGesture({ button: 0 }, SELECT_TOOL), CAMERA_ORBIT);
    assert.equal(cameraGesture({ button: 1 }, SELECT_TOOL), CAMERA_PAN);
});

/**
 * Shift and the right button pans from inside any tool, which is how a drawing
 * tool reaches the view - and in Select too, for a trackpad with no middle
 * button.
 */
test('shift and the right button pans from any tool', () => {
    for (const tool of [SELECT_TOOL, 'grass', 'extrude']) {
        assert.equal(cameraGesture({ button: 2, shiftKey: true }, tool), CAMERA_PAN, `in ${tool}`);
    }
});

/**
 * Every tool but Select keeps the left drag for its own drawing, so the right
 * button is the one that turns the view from inside any of them - and in
 * Select as well, so the same hand does the same thing whatever is live.
 */
test('the right button turns the view from any tool, Select included', () => {
    for (const tool of [SELECT_TOOL, 'lasso', 'mountain', 'grass', 'water', 'runway', 'paint', 'erase', 'extrude']) {
        assert.equal(cameraGesture({ button: 2 }, tool), CAMERA_ORBIT, `in ${tool}`);
    }
});

/**
 * A right press is a right click too, which opens the popup on the selection,
 * and Select's left press is a click that picks. Each moves nothing until it
 * has travelled past a click; with shift neither is a click, and every other
 * press moves from its first pixel.
 */
test('a right press and Select\'s left press may yet be clicks, and say which', () => {
    for (const tool of [SELECT_TOOL, 'grass', 'extrude']) {
        assert.equal(pressMayClick({ button: 2 }, tool), 'menu', `a right press in ${tool} may open the popup`);
        assert.equal(pressMayClick({ button: 2, shiftKey: true }, tool), null, `and with shift is a pan in ${tool}`);
    }
    assert.equal(pressMayClick({ button: 0 }, SELECT_TOOL), 'pick', 'Select\'s left press may pick');
    assert.equal(pressMayClick({ button: 0, shiftKey: true }, SELECT_TOOL), null);
    assert.equal(pressMayClick({ button: 0 }, 'grass'), null, 'another tool\'s left press is its own');
    assert.equal(pressMayClick({ button: 1 }, SELECT_TOOL), null, 'and a middle press pans at once');
    assert.equal(pressMayClick({}, SELECT_TOOL), null);
});

test('a press that drives nothing is left alone', () => {
    assert.equal(cameraGesture({ button: 0, shiftKey: true }, SELECT_TOOL), null, 'shift at a left press is the selection\'s');
    assert.equal(cameraGesture({ button: 0 }, 'grass'), null, 'and a drawing tool\'s left drag is its own');
    assert.equal(cameraGesture({ button: 1 }, 'grass'), null);
    assert.equal(cameraGesture({ button: 3 }, SELECT_TOOL), null);
});

test('every gesture in the table is one of the two the camera has', () => {
    for (const entry of CAMERA_GESTURES) assert.ok([CAMERA_ORBIT, CAMERA_PAN].includes(entry.gesture));
});

test('a wheel reported in lines or pages zooms as far as one reported in pixels', () => {
    assert.equal(wheelPixels(100, 0), 100);
    assert.equal(wheelPixels(3, 1), 48);
    assert.equal(wheelPixels(1, 2), 800);
    assert.equal(wheelPixels(undefined, 0), 0);
});

// --- Which key is which ------------------------------------------------------

test('opposite keys held together cancel, and the arrows and the letters agree', () => {
    assert.deepEqual(moveIntent(new Set(['KeyW'])), { forward: 1, right: 0 });
    assert.deepEqual(moveIntent(new Set(['ArrowUp', 'ArrowRight'])), { forward: 1, right: 1 });
    assert.deepEqual(moveIntent(new Set(['KeyW', 'ArrowDown'])), { forward: 0, right: 0 });
    assert.deepEqual(moveIntent(new Set(['KeyA'])), { forward: 0, right: -1 });
    assert.deepEqual(moveIntent(new Set()), { forward: 0, right: 0 });
    assert.deepEqual(moveIntent(undefined), { forward: 0, right: 0 });
});

/**
 * The keys a canvas moves the view with, and nothing about the keys a game has
 * already taken.
 *
 * The source holds both halves: that each of these is a move key, and that each
 * is one its own menus already take from the aircraft, so moving the view
 * cannot also work a frozen aircraft's controls. The second half is the game's
 * own answer - which keys it has taken is not in this package and never will be
 * - so it is a row of `docs/host.md` rather than a case here, the same reading
 * `test/tool-keys.test.js` made of the tool keys. What is held here is this
 * module's: the eight codes, each a code a page can send, read both ways, and
 * no key doing two things at once.
 */
test('every move key is a move key, and nothing else the camera reads is one', () => {
    const moving = Object.values(BUILD_MOVE_KEYS).flat();
    for (const code of moving) {
        assert.ok(isBuildMoveKey(code), `${code} is declared and not read back`);
        assert.match(code, /^(Key[A-Z]|Arrow(Up|Down|Left|Right))$/, `${code} is not a key code`);
    }
    assert.equal(new Set(moving).size, moving.length, 'and no key on two directions');
    assert.equal(isBuildMoveKey('KeyQ'), false);
    assert.equal(isBuildMoveKey(null), false);

    // Nor is a move key one of the other two the camera answers.
    for (const code of [...REFRAME_KEYS, 'KeyF']) {
        assert.equal(isBuildMoveKey(code), false, `${code} both moves the target and does something else`);
    }
});

test('Home reframes, and nothing else the camera reads is Home', () => {
    assert.deepEqual(REFRAME_KEYS, ['Home']);
    assert.ok(isReframeKey('Home'));
    assert.equal(isReframeKey('End'), false);
    assert.equal(isReframeKey(null), false);
    // Whether a game has already taken `Home` is the game's own answer; see the
    // note at the head of this file.
});

// --- The camera controls the programs' own schemes need (Phase 16) ---------------

/**
 * The source this module came from orbits, pans and zooms and does nothing
 * else, which is all its one fixed table of presses ever asked of it. A scheme
 * that follows a program asks for more, and each of these is one more named
 * function over the same state, held to the same bounds.
 */

test('a trackball orbit leans the horizon where a turntable keeps it level', () => {
    const state = createBuildCamera(DEFAULT_SIZE);
    assert.equal(state.roll, 0, 'a camera starts upright');

    const turned = orbitBuildCamera(state, 100, 0);
    assert.equal(turned.roll, 0, 'a turntable orbit never rolls, which is what keeps the horizon level');
    assert.equal(turned.yaw, state.yaw - 25, 'and the whole of the drag goes into the yaw');

    const tumbled = orbitBuildCamera(state, 100, 0, { style: 'trackball' });
    assert.ok(tumbled.roll !== 0, 'a trackball orbit leans it');
    const tilt = CANVAS_PITCH * Math.PI / 180;
    assert.ok(Math.abs(tumbled.yaw - (state.yaw - 25 * Math.cos(tilt))) < 1e-9,
        'the yaw taking the share of the drag the camera\'s own up leaves it');
    assert.ok(Math.abs(tumbled.roll - (-25 * Math.sin(tilt))) < 1e-9, 'and the roll the rest of it');

    // At the two ends of the pitch the trackball is one or the other outright,
    // which is what a trackball does: level with the ground it is a yaw, and
    // looking straight down it is a roll.
    const level = orbitBuildCamera({ ...state, pitch: 0 }, 100, 0, { style: 'trackball' });
    assert.ok(Math.abs(level.roll) < 5, 'near the horizon a trackball drag is nearly all yaw');
    const over = orbitBuildCamera({ ...state, pitch: MAX_PITCH }, 100, 0, { style: 'trackball' });
    assert.ok(Math.abs(over.roll) > Math.abs(level.roll), 'and looking down nearly all roll');

    // Both styles are held off the poles, as every orbit of this camera is.
    for (const style of ['turntable', 'trackball']) {
        assert.equal(orbitBuildCamera(state, 0, 10000, { style }).pitch, MAX_PITCH, style);
        assert.equal(orbitBuildCamera(state, 0, -10000, { style }).pitch, MIN_PITCH, style);
    }
    // And a roll is brought into one turn either way.
    assert.ok(Math.abs(orbitBuildCamera({ ...state, roll: 179 }, -100, 0, { style: 'trackball' }).roll) <= 180);

    // Which style a scheme is on, read where a handler reads it.
    assert.equal(cameraOrbitStyle(), 'turntable', 'the builder\'s own, which is what a canvas always had');
    assert.equal(cameraOrbitStyle(navigationScheme('blender')), 'turntable');
    assert.equal(cameraOrbitStyle({ styles: { [ORBIT_STYLE]: 'trackball' } }), 'trackball');
});

test('the camera\'s own up is the world\'s until something leans it, and turns with the roll', () => {
    const state = createBuildCamera(DEFAULT_SIZE);
    assert.deepEqual(buildCameraUp(state), { x: 0, y: 1, z: 0 },
        'a camera that has never rolled is handed exactly the vector that was written before there was a roll');
    assert.deepEqual(buildCameraUp({}), { x: 0, y: 1, z: 0 });
    assert.deepEqual(buildCameraUp(null), { x: 0, y: 1, z: 0 });

    const leaned = buildCameraUp({ ...state, roll: 90 });
    assert.ok(Math.abs(Math.hypot(leaned.x, leaned.y, leaned.z) - 1) < 1e-9, 'and it is still a unit vector');
    assert.ok(leaned.y < 0.9, 'a view rolled a quarter turn does not have the world\'s up for its up');

    // Square to the line of sight once there is a roll on it. With none it is
    // the world's own up, which is not square to a tilted view and does not
    // have to be: `camera.up` is the hint a renderer squares the view against,
    // and what matters about the no-roll case is that it is the vector that was
    // written there before a roll was possible at all.
    for (const roll of [30, 90, -45, 180]) {
        const at = { ...state, roll, yaw: 20, pitch: 40 };
        const up = buildCameraUp(at);
        const { position, target } = buildCameraPosition(at);
        const ahead = { x: target.x - position.x, y: target.y - position.y, z: target.z - position.z };
        const length = Math.hypot(ahead.x, ahead.y, ahead.z);
        const along = (up.x * ahead.x + up.y * ahead.y + up.z * ahead.z) / length;
        assert.ok(Math.abs(along) < 1e-9, `the up at a roll of ${roll} leans along the line of sight`);
    }
});

test('a roll turns the view round its own line of sight and moves nothing else', () => {
    const state = createBuildCamera(DEFAULT_SIZE);
    const rolled = rollBuildCamera(state, 100);
    assert.equal(rolled.roll, -25, 'a quarter of a degree a pixel, as an orbit turns');
    assert.deepEqual(rolled.target, state.target);
    assert.equal(rolled.distance, state.distance);
    assert.equal(rolled.yaw, state.yaw);
    assert.equal(rolled.pitch, state.pitch);
    assert.equal(rollBuildCamera(state, 0).roll, 0);
    assert.equal(rollBuildCamera(state, undefined).roll, 0);

    // Round and round: a view rolled twice over reads as the way it leans.
    let over = state;
    for (let at = 0; at < 20; at++) over = rollBuildCamera(over, 100);
    assert.ok(Math.abs(over.roll) <= 180, 'held inside one turn either way');
    assert.equal(over.roll, wrapDegrees(-500));

    // And `Home` puts it upright again, which is the whole job of that key.
    assert.equal(reframeBuildCamera(rolled).roll, 0);
});

test('an aim looks at a new point from where the camera stands', () => {
    // Zoomed in from the hold, so the distance the new offset comes to is well
    // inside the two ends: a point that would stand the camera further back
    // than the hold does is held there, which is the one case below.
    const state = { ...createBuildCamera(DEFAULT_SIZE), distance: 5000 };
    const where = buildCameraPosition(state).position;
    const point = { x: 1000, y: 0, z: -500 };
    const aimed = aimBuildCamera(state, point);

    assert.deepEqual([aimed.target.x, aimed.target.z], [point.x, point.z], 'the target is the point');
    const stands = buildCameraPosition(aimed).position;
    for (const axis of ['x', 'y', 'z']) {
        assert.ok(Math.abs(stands[axis] - where[axis]) < 1, `the camera moved along ${axis}`);
    }

    assert.equal(aimBuildCamera(state, null), state, 'no point is no change');
    assert.equal(aimBuildCamera(state, undefined), state);
    // A point the camera is already standing at has no direction to look along.
    assert.equal(aimBuildCamera(state, where), state);

    // Held to the canvas and to the clamps, as every write of the target is.
    const far = aimBuildCamera(state, { x: 1e9, y: 1e9, z: 1e9 });
    assert.ok(Math.abs(far.target.x) <= state.reach && Math.abs(far.target.z) <= state.reach);
    assert.ok(far.target.y <= TARGET_HIGH && far.target.y >= TARGET_LOW);
    assert.ok(far.distance <= state.furthest && far.distance >= state.nearest);
    assert.ok(far.pitch <= MAX_PITCH && far.pitch >= MIN_PITCH);
});

test('a look turns the camera where it stands, and stops at the edge of the canvas', () => {
    const state = { ...createBuildCamera(DEFAULT_SIZE), distance: 2000 };
    const where = buildCameraPosition(state).position;
    const looked = lookBuildCamera(state, 40, 0);

    assert.ok(looked.yaw !== state.yaw, 'the view turned');
    const stands = buildCameraPosition(looked).position;
    for (const axis of ['x', 'y', 'z']) {
        assert.ok(Math.abs(stands[axis] - where[axis]) < 1, `the camera moved along ${axis} rather than turning in place`);
    }

    // The angles are held where every other gesture holds them.
    assert.equal(lookBuildCamera(state, 0, 10000).pitch, MIN_PITCH, 'looking up stops short of the horizon');
    assert.equal(lookBuildCamera(state, 0, -10000).pitch, MAX_PITCH, 'and looking down short of straight down');
    assert.ok(Math.abs(lookBuildCamera(state, 10000, 0).yaw) <= 180, 'and the yaw comes round the compass');

    // At the canvas's edge the target is clamped, which does move the camera -
    // the one place a look is not a turn in place, and the right trade: what is
    // being built stays reachable.
    const edge = { ...state, target: { x: state.reach, y: 0, z: state.reach } };
    const swung = lookBuildCamera(edge, 400, 0);
    assert.ok(Math.abs(swung.target.x) <= edge.reach && Math.abs(swung.target.z) <= edge.reach,
        'the target stays over the canvas');
});

test('a fly moves the camera any way it faces, and holds its height', () => {
    const state = createBuildCamera(DEFAULT_SIZE);

    const ahead = flyBuildCamera(state, { forward: 1 }, 0.1);
    assert.ok(ahead.target.z < state.target.z, 'forward is into the screen, which at a yaw of 0 is toward -z');
    assert.ok(ahead.target.y < state.target.y, 'and on a tilted view it goes down toward the ground as well');

    const across = flyBuildCamera(state, { right: 1 }, 0.1);
    assert.ok(across.target.x > state.target.x, 'right is across the screen');
    assert.equal(across.target.y, state.target.y, 'and level, whatever the view is tilted to');

    const risen = flyBuildCamera(state, { up: 1 }, 0.1);
    assert.ok(risen.target.y > state.target.y, 'up is the world\'s own up, as every engine\'s Q and E are');
    assert.equal(risen.target.x, state.target.x);

    // Nothing at all on a frame handed no time, no direction, or a clock that
    // stopped - the same three the ground move answers to.
    assert.equal(flyBuildCamera(state, { forward: 1 }, 0), state);
    assert.equal(flyBuildCamera(state, {}, 0.1), state);
    assert.equal(flyBuildCamera(state, undefined, 0.1), state);

    // A frame that arrives after the tab was hidden carries the whole time it
    // was hidden, and is capped at one step, as the ground move is.
    const long = flyBuildCamera(state, { up: 1 }, 100);
    const capped = flyBuildCamera(state, { up: 1 }, MAX_MOVE_STEP);
    assert.equal(long.target.y, capped.target.y);

    // And the height is held between the same two figures Select's panel writes.
    let climbed = state;
    for (let at = 0; at < 200; at++) climbed = flyBuildCamera(climbed, { up: 1 }, MAX_MOVE_STEP);
    assert.equal(climbed.target.y, TARGET_HIGH);
    let dived = state;
    for (let at = 0; at < 200; at++) dived = flyBuildCamera(dived, { up: -1 }, MAX_MOVE_STEP);
    assert.equal(dived.target.y, TARGET_LOW);

    // The level directions stay over the canvas, as the ground move's do.
    let flown = state;
    for (let at = 0; at < 400; at++) flown = flyBuildCamera(flown, { right: 1 }, MAX_MOVE_STEP);
    assert.ok(flown.target.x <= state.reach);
});

test('a dolly is the zoom a drag makes, by the travel a drag down the screen is', () => {
    const state = createBuildCamera(DEFAULT_SIZE);
    assert.deepEqual(dollyBuildCamera(state, 100), zoomBuildCamera(state, 100),
        'over an orbit, moving the camera in and bringing the view nearer are the one arithmetic');
    assert.ok(dollyBuildCamera(state, -100).distance < state.distance, 'up the screen comes nearer');
    assert.equal(dollyBuildCamera(state, 10000).distance, state.furthest, 'and both ends are the zoom\'s own');
    assert.equal(dollyBuildCamera(state, -1e9).distance, state.nearest);

    assert.equal(dragPixels(0, 40), 40, 'down the screen is the travel, as the wheel\'s down the page is');
    assert.equal(dragPixels(40, 0), 0, 'and across it is nothing');
    assert.equal(dragPixels(), 0);
});

test('Frame All frames the whole canvas and leaves the angles alone', () => {
    const state = orbitBuildCamera(createBuildCamera(DEFAULT_SIZE), 200, 50);
    const moved = panBuildCamera(state, 300, 0, { viewHeight: 800 });
    const framed = frameAllBuildCamera(moved);

    assert.equal(framed.yaw, moved.yaw, 'the arrangement that was worked out is kept');
    assert.equal(framed.pitch, moved.pitch);
    assert.deepEqual([framed.target.x, framed.target.z], [0, 0], 'and the view is brought back over the middle');
    assert.equal(framed.distance, moved.furthest, 'standing as far back as the whole canvas takes');

    // Which is what makes it not `Home`: that one levels the view as well.
    const home = reframeBuildCamera(moved);
    assert.equal(home.yaw, 0);
    assert.equal(home.pitch, CANVAS_PITCH);
    assert.notEqual(framed.yaw, home.yaw);
});

test('the keys a scheme flies and frames on are read back, and the builder\'s own has neither', () => {
    assert.equal(isFlyKey('KeyW'), false, 'the builder\'s own scheme does not fly');
    assert.equal(isFrameAllKey('Home'), false, 'nor does it frame all: its Home resets the view');

    const unity = navigationScheme('unity');
    assert.equal(isFlyKey('KeyE', unity), true);
    assert.equal(isFlyKey('KeyQ', unity), true);
    assert.equal(isFlyKey('KeyF', unity), false);
    assert.deepEqual(flyIntent(new Set(['KeyW', 'KeyE']), unity), { forward: 1, right: 0, up: 1 });
    assert.deepEqual(flyIntent(new Set(), unity), { forward: 0, right: 0, up: 0 });
    assert.deepEqual(flyIntent(new Set(['KeyW'])), { forward: 0, right: 0, up: 0 },
        'and nothing flies under a scheme with no fly on it');

    assert.equal(isFrameAllKey('Home', navigationScheme('blender')), true, 'Blender frames all on Home');
    assert.equal(isReframeKey('Home', navigationScheme('blender')), false, 'and so does not reset the view on it');
    assert.equal(isFrameAllKey('KeyF', navigationScheme('solidworks')), true);

    // And the readers all answer the builder's own scheme when handed none,
    // which is what every handler written before there was a scheme does.
    assert.equal(isBuildMoveKey('KeyW'), true);
    assert.equal(isReframeKey('Home'), true);
    assert.deepEqual(moveIntent(new Set(['KeyW'])), { forward: 1, right: 0 });
});

test('a scheme chosen is the table the gesture reader reads', () => {
    const blender = navigationScheme('blender');
    assert.equal(cameraGesture({ button: 1 }, 'grass', blender), CAMERA_ORBIT,
        'a middle drag orbits under Blender and does nothing under the builder\'s own');
    assert.equal(cameraGesture({ button: 1 }, 'grass'), null);
    assert.equal(cameraGesture({ button: 2 }, 'grass', blender), null,
        'and the right drag that orbits here is Blender\'s own menu button');
    assert.equal(cameraGesture({ button: 2 }, 'grass'), CAMERA_ORBIT);

    // A right click still opens the popup and Select's left click still picks,
    // under every scheme: neither reads one.
    assert.equal(pressMayClick({ button: 2 }, 'grass'), 'menu');
    assert.equal(pressMayClick({ button: 0 }, SELECT_TOOL), 'pick');
});
