/**
 * Explore - the world as built, the tools away, and a camera moved freely
 * through it.
 *
 * In the game this package was lifted out of, leaving the editor puts the
 * person in a cockpit. The package has no flight and must not grow one, so a
 * built world had nowhere to be looked at from: the only way to see what had
 * been made was to go on building over it with the palette, the dock and the
 * overlay in the way. This is the second state that answers that.
 *
 * **It is a way of looking, not a way of playing.** There is no vehicle to
 * drive, no physics, no goal and no score, and nothing in it can be won or
 * lost. Nothing in it changes the world either: no press, drag or key alters a
 * placement, the selection or the undo history, and the file a world is saved
 * to comes out byte for byte the same whether or not it was explored.
 *
 * **It adds no second camera.** Every piece of arithmetic is
 * `js/build-camera.js`'s, read under wider limits the state carries - the view
 * may look level and up, turn where it stands and leave the ground, which a
 * canvas holds it back from - and every press means what `js/navigation.js`
 * says it means, so whoever chose a 3D program's presses for building explores
 * with the same ones. What is here is the state, the limits, the controls
 * explore has that build mode does not, and the two small pictures the button
 * carries.
 *
 * Pure module with no DOM or Three.js dependency. The surfaces hidden, the
 * button drawn and the presses listened for are `js/view/explore.js`'s.
 */

import {
    CANVAS_PITCH, CAMERA_CLEARANCE, MOVE_RATE, MAX_MOVE_STEP, MIN_PITCH,
    buildCameraPosition, frameBuildCamera, frameAllBuildCamera, reframeBuildCamera,
    aimBuildCamera, flyBuildCamera, clearOfGround, wrapDegrees
} from './build-camera.js';
import { TOOL_KEY_POOL } from './build-tools.js';
import { keyLabel } from './support/keys.js';
import { bearingToDirection } from './support/units.js';

// --- The two states ------------------------------------------------------------

/** Building: the palette, the dock, the overlay and the tool in hand. */
export const BUILD_STATE = 'build';

/** Exploring: the world as built, with every one of those away. */
export const EXPLORE_STATE = 'explore';

/** The two, in the order the button steps between them. */
export const BUILDER_STATES = Object.freeze([BUILD_STATE, EXPLORE_STATE]);

// --- The key -------------------------------------------------------------------

/**
 * The key that switches between building and exploring, pressed alone.
 *
 * `V`, `Y` and `Z` are the only letters a canvas reads for nothing: every other
 * one is a tool's key, a command's, or one the keys pool may move a tool onto.
 * `Ctrl` with `V` is the canvas's paste and stays that way, this key being read
 * only with no modifier at all.
 */
export const EXPLORE_KEY = 'KeyV';

/**
 * The keys the row on the builder's settings steps through: the three letters
 * above, then the pool a tool's key steps through - so somebody who wants
 * explore on a digit has it, and the row can never land on a key a tool holds,
 * which `stepExploreKey` is what holds.
 */
export const EXPLORE_KEY_POOL = Object.freeze(['KeyV', 'KeyY', 'KeyZ', ...TOOL_KEY_POOL]);

/** True for the key that switches state, which is read with no modifier held. */
export function isExploreKey(code, key = EXPLORE_KEY) {
    return code != null && code === (key ?? EXPLORE_KEY);
}

/**
 * The next key for the row, passing over one a tool holds and one the host
 * reserves - the same rule a tool's own row steps under, for the same reason:
 * two things on one key is a key that does whichever is read first, with
 * nothing on either row to say so.
 *
 * It walks at most as far as the pool is long, so a pool with nothing free in
 * it leaves the key where it was rather than looping for ever.
 */
export function stepExploreKey(from, step = 1, { reserved = [] } = {}) {
    const off = new Set(reserved);
    const pool = EXPLORE_KEY_POOL;
    let at = Math.max(pool.indexOf(from ?? EXPLORE_KEY), 0);

    for (let walked = 0; walked < pool.length; walked++) {
        at = (at + Math.sign(step) + pool.length) % pool.length;
        if (!off.has(pool[at])) return pool[at];
    }

    return from ?? EXPLORE_KEY;
}

// --- The controls explore has that build mode does not ---------------------------

export const EXPLORE_GO_TO     = 'goTo';
export const EXPLORE_WALK      = 'walk';
export const EXPLORE_LIFT      = 'lift';
export const EXPLORE_FASTER    = 'faster';
export const EXPLORE_SLOWER    = 'slower';
export const EXPLORE_FRAME     = 'frame';
export const EXPLORE_HOME      = 'home';
export const EXPLORE_BUILD     = 'build';

/**
 * The keys each of those is on. They are the same under every navigation
 * scheme: a scheme says how the view is *turned*, and these are how it is
 * walked about, which no 3D program puts on a scheme of its own.
 *
 * `W/A/S/D` and the arrows are the builder's own move set read with no tool in
 * the way, which is why they are written out here rather than taken from a
 * scheme: under a scheme that leaves the move out, explore still walks.
 */
export const EXPLORE_WALK_KEYS = Object.freeze({
    forward: Object.freeze(['KeyW', 'ArrowUp']),
    left:    Object.freeze(['KeyA', 'ArrowLeft']),
    back:    Object.freeze(['KeyS', 'ArrowDown']),
    right:   Object.freeze(['KeyD', 'ArrowRight'])
});

/** And up and down, on the two keys a page would otherwise scroll with. */
export const EXPLORE_LIFT_KEYS = Object.freeze({
    up:   Object.freeze(['PageUp']),
    down: Object.freeze(['PageDown'])
});

/** The key that frames what the pointer is over, which is the canvas's own `F`. */
export const EXPLORE_FRAME_KEYS = Object.freeze(['KeyF']);

/** And the key that goes back to where explore started, which is the canvas's own `Home`. */
export const EXPLORE_HOME_KEYS = Object.freeze(['Home']);

/**
 * Every row of explore's own control list, in reading order: what the input is
 * and what it does, as `docs/explore.md` carries them.
 *
 * `F` and `Home` keep the meaning they have in build mode - framing, and the
 * starting view - which is the rule a key here is written under: **a key never
 * does one thing in build mode and another in explore, and a key build mode
 * gives a tool does nothing in explore.** That is what ruled out the `Q`, `E`
 * and `R` this phase was first written with: they are Select's, Erase's and
 * Runway's.
 */
export const EXPLORE_CONTROLS = Object.freeze([
    Object.freeze({
        id: EXPLORE_GO_TO, label: 'Go to What Was Clicked', input: 'Double Click',
        what: 'Goes to what was clicked and frames it'
    }),
    Object.freeze({
        id: EXPLORE_WALK, label: 'Move', keys: EXPLORE_WALK_KEYS,
        what: 'Moves forward, left, back and right, the way the camera faces'
    }),
    Object.freeze({
        id: EXPLORE_LIFT, label: 'Move Up and Down', keys: EXPLORE_LIFT_KEYS,
        what: 'Moves up and down'
    }),
    Object.freeze({
        id: EXPLORE_FASTER, label: 'Move Faster', input: 'Shift+a Move Key',
        what: 'Moves faster'
    }),
    Object.freeze({
        id: EXPLORE_SLOWER, label: 'Move Slower', input: 'Alt+a Move Key',
        what: 'Moves slower, for a close look'
    }),
    Object.freeze({
        id: EXPLORE_FRAME, label: 'Frame What Is Under the Pointer', key: EXPLORE_FRAME_KEYS[0],
        what: 'Frames what the pointer is over, or the whole world when it is over nothing'
    }),
    Object.freeze({
        id: EXPLORE_HOME, label: 'Go Back to Where Explore Started', key: EXPLORE_HOME_KEYS[0],
        what: 'Goes back to where explore started'
    }),
    Object.freeze({
        id: EXPLORE_BUILD, label: 'Go Back to Build Mode', key: EXPLORE_KEY,
        what: 'Goes back to build mode'
    })
]);

/**
 * Explore's own controls as the lines a list is written on: each row's `input`
 * and what it does, and the two as the `text` a reader sees.
 *
 * It is the same shape `buildHelpLines` hands back, so a game that draws one
 * help list for everything places these lines in it beside the builder's own -
 * and `docs/explore.md` carries exactly these cells, held by a case, so the page
 * cannot describe a control explore does not answer to.
 *
 * `key` is where the switch stands now, which is the one row of the table a
 * person may have moved.
 */
export function exploreHelpLines(key = EXPLORE_KEY) {
    return EXPLORE_CONTROLS.map(control => {
        const input = control.input
            ?? (control.key != null ? keyLabel(control.id === EXPLORE_BUILD ? (key ?? EXPLORE_KEY) : control.key)
                : keysText(control.keys ?? {}));
        return Object.freeze({ id: control.id, input, action: control.what, text: `${input} - ${control.what}` });
    });
}

/**
 * A control's keys as one line: the alternatives read down rather than across,
 * so the walk reads `W/A/S/D or` the four arrows, which is how the builder's own
 * control list reads the same set.
 */
function keysText(keys) {
    const directions = Object.values(keys).filter(codes => codes.length > 0);
    const depth = Math.max(0, ...directions.map(codes => codes.length));
    const alternatives = [];

    for (let at = 0; at < depth; at++) {
        const held = directions.map(codes => codes[at]).filter(Boolean).map(keyLabel);
        if (held.length) alternatives.push(held.join('/'));
    }

    return alternatives.join(' or ');
}

/** How much faster a move key goes with Shift held. */
export const EXPLORE_FAST = 3;

/** And how much slower with Alt held, for looking closely at one thing. */
export const EXPLORE_SLOW = 0.25;

/**
 * Which way the keys held move the camera, and how fast: `forward` and `right`
 * each -1, 0 or 1 with opposite keys cancelling, `up` the same for the two
 * vertical keys, and `scale` the multiplier the modifiers come to.
 *
 * Shift and Alt held together cancel, which is what the two separate scales
 * multiplying out to about three quarters would be anyway, said plainly.
 */
export function exploreIntent(held, { shift = false, alt = false } = {}) {
    const down = (codes = []) => codes.some(code => held?.has?.(code));
    const walk = EXPLORE_WALK_KEYS;
    const lift = EXPLORE_LIFT_KEYS;

    return {
        forward: (down(walk.forward) ? 1 : 0) - (down(walk.back) ? 1 : 0),
        right:   (down(walk.right) ? 1 : 0) - (down(walk.left) ? 1 : 0),
        up:      (down(lift.up) ? 1 : 0) - (down(lift.down) ? 1 : 0),
        scale:   shift && alt ? 1 : shift ? EXPLORE_FAST : alt ? EXPLORE_SLOW : 1
    };
}

/** True for a key explore moves on, which the frame reads rather than the key event. */
export function isExploreMoveKey(code) {
    if (code == null) return false;
    return Object.values(EXPLORE_WALK_KEYS).some(codes => codes.includes(code))
        || Object.values(EXPLORE_LIFT_KEYS).some(codes => codes.includes(code));
}

/** True for the key that frames what the pointer is over. */
export function isExploreFrameKey(code) {
    return EXPLORE_FRAME_KEYS.includes(code);
}

/** True for the key that goes back to where explore started. */
export function isExploreHomeKey(code) {
    return EXPLORE_HOME_KEYS.includes(code);
}

/** Every key explore reads, once each, sorted - what a host keeping clear is told. */
export const EXPLORE_KEYS = Object.freeze([...new Set([
    ...Object.values(EXPLORE_WALK_KEYS).flat(),
    ...Object.values(EXPLORE_LIFT_KEYS).flat(),
    ...EXPLORE_FRAME_KEYS,
    ...EXPLORE_HOME_KEYS,
    EXPLORE_KEY
])].sort());

// --- The limits the camera is explored under -------------------------------------

/**
 * How far the view may be tilted while exploring, in degrees: as far up as a
 * canvas lets it look down, and never onto either pole, where a view has no
 * direction across the ground at all.
 *
 * A canvas holds the tilt between 10 and 85 degrees over the ground, because
 * what is being built is under the view and a view level with it cannot be
 * worked in. Looking at what was built is the opposite case: level is where a
 * person stands in a world, and up is where its sky and the tops of its
 * buildings are.
 */
export const EXPLORE_PITCH_LOW  = -80;
export const EXPLORE_PITCH_HIGH = 85;

/**
 * How far the point the view turns about may be taken off the ground, as a
 * share of the world's own width: high enough to look down on the whole of it,
 * and short of the air where the ground is a texture rather than a place.
 */
export const EXPLORE_CEILING = 0.75;

/** And how far below it, which is where a view looking up from a valley floor turns about. */
export const EXPLORE_FLOOR = -0.05;

/**
 * How far past the world's own edge the view may be taken, as a share of its
 * width: far enough to stand outside it and look back in, near enough that the
 * world is never a speck.
 *
 * This is the margin the plan asks for, and it is taken from the world's own
 * size rather than written in units, so a small canvas and a large one both
 * leave the same amount of room round the edge.
 */
export const EXPLORE_MARGIN = 0.35;

/**
 * The limits a world of a given width is explored under, as the fields
 * `js/build-camera.js` reads off a state.
 *
 * They are the state's rather than this module's, which is the whole of how
 * explore reuses the build camera: the same orbit, look, fly, pan and zoom,
 * read under a wider pair of clamps. See `pitchRange` and `heightRange` there.
 */
export function exploreLimits(size = 0) {
    const span = Math.max(Number(size) || 0, 0);
    return {
        pitchLow:   EXPLORE_PITCH_LOW,
        pitchHigh:  EXPLORE_PITCH_HIGH,
        heightLow:  span * EXPLORE_FLOOR,
        heightHigh: span * EXPLORE_CEILING,
        reach:      span / 2 * (1 + EXPLORE_MARGIN)
    };
}

/**
 * How fast explore moves, as a share of the distance per second: the build
 * camera's own rate, so the two states travel at one speed and switching
 * between them is not also a change of pace.
 */
export const EXPLORE_RATE = MOVE_RATE;

// --- The state -------------------------------------------------------------------

/**
 * What explore holds between visits: whether it is on, the camera it was last
 * looking through, where it started, and everything build mode is put back from.
 *
 * `held` is the build camera, taken aside on the way in and put back on the way
 * out, so a person who explores and comes back finds the view they were
 * building from exactly where they left it. `camera` is explore's own, kept
 * while build mode has the screen, so coming back to explore resumes where they
 * last looked.
 */
export function createExploreState() {
    return { on: false, camera: null, held: null, home: null, world: null };
}

/** True while explore has the screen. */
export function exploring(state) {
    return state?.on === true;
}

/** Which of the two states is current, as `BUILDER_STATES` names them. */
export function builderState(state) {
    return exploring(state) ? EXPLORE_STATE : BUILD_STATE;
}

/**
 * Where explore opens on a world: at its start point when it has one, looking
 * the way that point faces, and otherwise at a view of the whole of it.
 *
 * A start point is where a world is entered from, which is the one place in a
 * built world that says "look from here" - so explore opens there, as the game
 * that loads the world would. It is taken as the camera standing a little back
 * from the point along the bearing it faces, so what the point faces is what is
 * in front of the view rather than behind it.
 *
 * `start` is `{ at: [x, z], heading }` as the session holds one, or null.
 * `ground` reads the height under a point, as every other surface reads it.
 */
export function exploreStart(camera, { start = null, ground = null, size = 0 } = {}) {
    const framed = frameAllBuildCamera({ ...camera, yaw: 0, pitch: CANVAS_PITCH, roll: 0 });
    if (start?.at == null) return framed;

    const [x, z] = start.at;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return framed;

    // How far ahead of the point the view looks, and how high it stands: near
    // enough that what the point faces is the subject, and clear of the ground
    // under it. A share of the world rather than a figure in units, so one
    // canvas reads like another.
    const span = Math.max(Number(size) || 0, 0);
    const distance = Math.max(span * 0.02, CAMERA_CLEARANCE * 2);
    const height = (ground?.(x, z) ?? 0) + CAMERA_CLEARANCE;

    // The bearing the point faces, as the direction across the ground - the
    // same reading a template placed from the view takes, the other way round.
    const heading = Number(start.heading) || 0;
    const ahead = bearingToDirection(heading);

    // The orbit carries a target and a distance rather than a camera, so a view
    // *from* a point is written as a target that far ahead of it with the
    // camera standing back along the way it came. At a pitch of nothing the
    // camera stands at `target + (sin yaw, 0, cos yaw) * distance`, and the
    // offset that puts it back on the point is `-ahead`: a yaw of `180 -
    // heading` is the one that answers it, `sin(180 - h)` being `sin h` and
    // `cos(180 - h)` being `-cos h`.
    return {
        ...camera,
        target: { x: x + ahead.x * distance, y: height, z: z + ahead.z * distance },
        distance,
        yaw: wrapDegrees(180 - heading),
        pitch: 0,
        roll: 0
    };
}

/**
 * Explore entered: the build camera taken aside and explore's own put on, with
 * the limits of the world it is being explored.
 *
 * `camera` is the build camera as it stands. The state is handed back rather
 * than written onto the camera, because the two cameras are two states and the
 * caller swaps which one the frame stands.
 */
export function enterExplore(state, camera, { start = null, ground = null, size = 0 } = {}) {
    if (exploring(state)) return state.camera;

    const limits = exploreLimits(size);
    const held = camera ?? null;
    // The world explore was last looked at is the world its kept camera belongs
    // to: a second world opened in the same session starts explore again rather
    // than resuming a view of somewhere else.
    const resume = state.camera != null && state.world === size ? { ...state.camera, ...limits } : null;
    const opened = resume ?? exploreStart({ ...(held ?? {}), ...limits }, { start, ground, size });

    state.on = true;
    state.held = held;
    state.camera = opened;
    state.world = size;
    if (state.home == null || resume == null) state.home = opened;

    return state.camera;
}

/**
 * Explore left: the build camera handed back exactly as it was taken, and
 * explore's own kept for the next visit.
 *
 * Returns the build camera, or null when explore was not on - so a caller may
 * ask without checking first.
 */
export function leaveExplore(state, camera = null) {
    if (!exploring(state)) return null;

    state.camera = camera ?? state.camera;
    state.on = false;
    const held = state.held;
    state.held = null;
    return held;
}

/** Everything explore holds about one world forgotten, which a new canvas does. */
export function forgetExplore(state) {
    state.on = false;
    state.camera = null;
    state.held = null;
    state.home = null;
    state.world = null;
}

// --- Moving the camera --------------------------------------------------------------

/**
 * One frame of explore: the keys held move the camera, at the pace the
 * modifiers say.
 *
 * It is `flyBuildCamera` and nothing else - the same call the three engines'
 * schemes fly the build camera with - read under explore's own limits, so the
 * view may rise off the ground and look level without a second piece of
 * arithmetic anywhere. The scale is applied to the time rather than to the
 * distance, because the fly moves by a share of the distance *per second* and a
 * faster move is more seconds of it, not a longer step from one.
 */
export function moveExploreCamera(camera, intent, elapsed = 0) {
    const { forward = 0, right = 0, up = 0, scale = 1 } = intent ?? {};
    if (forward === 0 && right === 0 && up === 0) return camera;
    const step = Math.min(Math.max(Number(elapsed) || 0, 0), MAX_MOVE_STEP) * (Number(scale) || 1);
    return flyBuildCamera(camera, { forward, right, up }, step);
}

/**
 * The camera kept where a person cannot get lost: above the ground under it,
 * and within reach of the world.
 *
 * It is a limit on the camera and not physics. Nothing collides, nothing falls
 * and nothing is pushed: a view taken under a hill is lifted to stand on it,
 * and a view taken past the margin is held at the margin, and that is the whole
 * of what happens to it.
 *
 * The level reach is the state's own and is applied by every write of the
 * target already, so what is left here is the height - which is read against
 * the ground where the camera stands rather than where it looks, a view looking
 * down a cliff standing over the cliff's top and not its foot.
 */
export function holdExploreCamera(camera, ground = null) {
    if (ground == null) return camera;

    const { position } = buildCameraPosition(camera);
    const clear = clearOfGround(position, ground(position.x, position.z));
    if (clear.y === position.y) return camera;

    // The camera is lifted by raising what it turns about by the same amount:
    // the orbit carries a target and a distance, so moving the target up moves
    // the camera up with it, and the angles - which is what the person is
    // looking along - are untouched.
    const lift = clear.y - position.y;
    const high = Math.max(Number(camera.heightHigh) || 0, camera.target.y + lift);
    return { ...camera, target: { ...camera.target, y: Math.min(camera.target.y + lift, high) } };
}

/**
 * The view taken to what a double click landed on, and framed: the one gesture
 * explore has that build mode does not offer at all.
 *
 * `bounds` is what was clicked, as `frameBuildCamera` reads one, and null for a
 * click that landed on bare ground - which aims the view at the point instead,
 * so a double click on a hillside still takes the view there.
 */
export function goToExplore(camera, { bounds = null, point = null } = {}) {
    if (bounds != null) return frameBuildCamera(camera, bounds);
    if (point != null) return aimBuildCamera(camera, point);
    return camera;
}

/**
 * The whole world framed, which is what `F` over nothing does.
 *
 * **It lifts a level view to look down.** Framing keeps the angles, which is
 * right over a canvas - a view has been arranged that can be worked in, and
 * framing a thing in it should not take that arrangement away - and a canvas
 * never looks flatter than `MIN_PITCH`, so there is always something to see.
 * Explore may look level and up, and from a level view the whole of a world is
 * a line across the middle of the screen: the first picture taken of explore
 * for the documentation framed the world and came out as a sliver of green on
 * a sky, which is what found this.
 *
 * So a view flatter than a canvas is allowed to be is tilted up to that floor
 * and no further: asking to see the whole of something and being shown its edge
 * is not an answer, and tilting further than it takes would be taking away an
 * arrangement the person did choose.
 */
export function frameExploreAll(camera) {
    const tilts = { ...camera, pitch: Math.max(Number(camera?.pitch) || 0, MIN_PITCH) };
    return frameAllBuildCamera(tilts);
}

/**
 * Back to where explore started, which is what `Home` does: the view explore
 * opened on, whether that was the world's start point or a view of the whole of
 * it.
 *
 * A state that was never entered has no start to go back to, so the plain
 * reframe stands in - the same view `Home` puts back on a canvas.
 */
export function homeExplore(state, camera) {
    return state?.home != null ? { ...state.home } : reframeBuildCamera(camera);
}

// --- The button's two pictures ---------------------------------------------------

/**
 * The two small pictures the button carries, written here as SVG source rather
 * than drawn into `assets/`.
 *
 * They are in the module so the package's file list does not change: the art
 * that ships is a host's to point elsewhere with one option, and these two are
 * the state of one button rather than art - a host that swapped the art folder
 * should not find its build and explore button blank. Source rather than
 * elements, because this layer reaches no document; `js/view/explore.js` makes
 * the image from `exploreMarkAddress`.
 *
 * The eye is explore - what the button offers while building - and the block on
 * the ground is build mode, which is the icon's own mark, so the button says
 * which of the two it would take you to.
 */
export const EXPLORE_MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"'
    + ' stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12Z"/>'
    + '<circle cx="12" cy="12" r="3.25"/></svg>';

export const BUILD_MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"'
    + ' stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M2 20h20"/>'
    + '<path d="M7 16V9l5-3 5 3v7"/><path d="M7 9l5 3 5-3"/><path d="M12 12v4"/></svg>';

/**
 * One of those pictures as an address an `<img>` reads: a data URI, so nothing
 * is fetched and nothing is served.
 *
 * `#` and the three characters a URI reads as structure are the only ones
 * escaped; the rest of the source is left legible, which is what makes a data
 * URI worth reading in a page's source at all.
 */
export function exploreMarkAddress(svg) {
    const escaped = String(svg ?? '')
        .replace(/%/g, '%25')
        .replace(/#/g, '%23')
        .replace(/</g, '%3C')
        .replace(/>/g, '%3E')
        .replace(/"/g, '%22');
    return `data:image/svg+xml,${escaped}`;
}

/** What the button is named, by the state it would take you to. */
export const EXPLORE_BUTTON_LABEL = 'EXPLORE';
export const BUILD_BUTTON_LABEL   = 'BUILD';

/** And what its `title` says, which carries the key as every other surface does. */
export const EXPLORE_BUTTON_TITLE = 'Look round the world with the tools away';
export const BUILD_BUTTON_TITLE   = 'Go back to the tools and build';

/**
 * Everything the button reads for a state: which picture, which word, what the
 * `title` says, and whether it is pressed.
 *
 * One reading rather than four, so the button cannot say it would take you to
 * explore while showing the picture for build - which is what two surfaces
 * answering the question separately comes to.
 */
export function exploreButton(state, key = EXPLORE_KEY) {
    const on = exploring(state);
    return {
        state: builderState(state),
        mark: on ? BUILD_MARK : EXPLORE_MARK,
        label: on ? BUILD_BUTTON_LABEL : EXPLORE_BUTTON_LABEL,
        title: on ? BUILD_BUTTON_TITLE : EXPLORE_BUTTON_TITLE,
        key,
        pressed: on
    };
}

/**
 * The lowest the tilt is read as level, for a caller that wants to know whether
 * a view is one a canvas could have held: the builder's own floor.
 *
 * It is published because `docs/explore.md` names it and because the one place
 * a build camera's reading of a pitch still matters in explore is the pan's
 * stretch, which holds at this figure - see `panBuildCamera`.
 */
export { MIN_PITCH as EXPLORE_LEVEL_PITCH };
