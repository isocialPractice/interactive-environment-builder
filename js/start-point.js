/**
 * The start point - where on an environment a world is entered, and which way
 * whoever enters it is facing. One per environment, placed by the tool a host
 * registers its vehicles behind, kept with a build and written into the
 * environment file.
 *
 * How high above the ground it may be set is the kind's own, where a game said
 * so: see `START_HEIGHT_LOW` below. Everything else here is every game's.
 *
 * The start point says where and the host says how. A world entered above the
 * ground opens over the point, on its heading, at its height above the ground
 * there, at whatever speed the host starts things at. The height is measured
 * from the ground rather than from the sea, because a height above the sea is
 * inside a mountain on half of a highland world. A world entered on the ground
 * opens on the strip nearest the point, by whatever rule the host has for that.
 *
 * Measured from the ground is how the height is *held*, and not how every
 * surface reads it: a host's own row saying how high above sea level a world
 * opens is held by `startAltitudeFeet` rather than by `heightFeet`. The
 * builder's own `SELECT STARTING POINT` row is the surface that reads the
 * stored figure, the height above the ground being what it is placing.
 *
 * Held as `{ at: [x, z], heading, heightFeet }`: a point in world units, a
 * compass heading in whole degrees, and a height above the ground in feet,
 * which is the word every world file already written carries. The dock writes
 * the height out in whichever of the two scales the host reads heights in - see
 * `js/support/units.js`.
 *
 * Pure module with no DOM or Three.js dependency.
 */

import { DEFAULT_SIZE, scalar } from './environment/elements.js';
import { feetToAltitude, altitudeToFeet, headingToYaw, METERS_PER_FOOT, altitudeUnit } from './support/units.js';

/** How far from the middle of the world a start point may stand, either way, in world units. */
export const START_REACH = DEFAULT_SIZE / 2;

/** The height above the ground a start point is placed at until one is set, in feet. */
export const START_HEIGHT_FEET = 1000;

/**
 * The heights a start point may be set at above the ground, in feet - the
 * builder's own band, which every world already saved was written inside.
 *
 * **A game whose people are on the ground has a band of its own, and says so on
 * the kind they travel in.** A hundred feet up is right for an aeroplane and is
 * a hundred feet of air under a car, so a registered kind may declare
 * `start: { low, high, default }` and the panel draws that instead - see
 * `vehicleStart` in `js/vehicles.js`. What it does not change is the band a
 * *file* is held to: `cleanStartPoint` takes these unless it is handed others,
 * so a world saved by any game reads back at the height it was saved at rather
 * than at whatever the game now open happens to allow.
 */
export const START_HEIGHT_LOW  = 100;
export const START_HEIGHT_HIGH = 10000;

/** The host's own rows a start point overrides while a world with one is played. */
export const HELD_START_FIELDS = Object.freeze(['headingDegrees', 'altitudeFeet']);

/** What those rows say while they are held. */
export const HELD_START_NOTE = 'set by this environment';

function clamp(value, low, high) {
    return Math.min(Math.max(value, low), high);
}

/**
 * The band a height is held to: the one given, or the builder's own.
 *
 * A game passes the band of the kind its world is travelled in, which is what a
 * registered kind's `start` holds, and anything it leaves out falls back here.
 */
function heightBand(heights) {
    if (heights == null || typeof heights !== 'object') {
        return { low: START_HEIGHT_LOW, high: START_HEIGHT_HIGH, default: START_HEIGHT_FEET };
    }
    const low  = Number.isFinite(heights.low)  ? heights.low  : START_HEIGHT_LOW;
    const high = Number.isFinite(heights.high) ? heights.high : START_HEIGHT_HIGH;
    // A band that names bounds and no default starts at the bottom of itself,
    // which is the ground for a game whose people walk or drive. The builder's
    // own thousand feet is the default of the builder's own band and of no
    // other, because a thousand feet clamped into a band of nought to twenty is
    // twenty - a car hovering at the top of its own band, which is nobody's
    // meaning. `vehicleStart` in `js/vehicles.js` reads a kind's band the same
    // way, and the two are held equal in `test/vehicles.test.js`.
    const asked = Number.isFinite(heights.default) ? heights.default : low;
    return low <= high
        ? { low, high, default: clamp(asked, low, high) }
        : { low: high, high: low, default: clamp(asked, high, low) };
}

function wrapHeading(degrees) {
    const whole = Math.round(degrees);
    return ((whole % 360) + 360) % 360;
}

/**
 * A start point, or null for anything that is not one. Every part is held
 * inside what it may be - the point on the world, the heading on the compass,
 * the height inside its range - rather than refused, so a start point carried
 * in from a file a hand edited lands somewhere a world can be entered from.
 */
export function cleanStartPoint(value, heights = null) {
    if (value == null || typeof value !== 'object') return null;
    const at = value.at;
    if (!Array.isArray(at) || at.length !== 2 || !at.every(Number.isFinite)) return null;

    const band = heightBand(heights);
    const heading = Number.isFinite(value.heading) ? wrapHeading(value.heading) : 0;
    const height  = Number.isFinite(value.heightFeet) ? value.heightFeet : band.default;

    return {
        at: [clamp(at[0], -START_REACH, START_REACH), clamp(at[1], -START_REACH, START_REACH)],
        heading,
        heightFeet: clamp(height, band.low, band.high)
    };
}

/**
 * A start point placed at a point on the ground, keeping the heading and height
 * of the one it moves, if there was one.
 *
 * `heights` is the band the kind being placed may be set in, as
 * `cleanStartPoint` takes it: a game whose people stand on the ground puts the
 * first one down at its own default rather than a thousand feet up.
 */
export function placeStartPoint(at, was = null, heights = null) {
    return cleanStartPoint({
        at,
        heading: was?.heading ?? 0,
        heightFeet: was?.heightFeet ?? heightBand(heights).default
    }, heights);
}

/** The same start point pointed another way, inside the band it was placed in. */
export function turnStartPoint(point, heading, heights = null) {
    if (point == null || !Number.isFinite(heading)) return point ?? null;
    return cleanStartPoint({ ...point, heading }, heights);
}

/** Two start points that are the same point, or both none. */
export function sameStartPoint(a, b) {
    if (a == null || b == null) return a == null && b == null;
    return a.at[0] === b.at[0] && a.at[1] === b.at[1] && a.heading === b.heading && a.heightFeet === b.heightFeet;
}

// --- The dock's rows ---------------------------------------------------------------

/** The name the height row is held under, which is its label once spaced: `HEIGHT FEET` or `HEIGHT METERS`. */
export function startHeightField(unit = 'feet') {
    return altitudeUnit(unit).id === 'meters' ? 'heightMeters' : 'heightFeet';
}

/**
 * The SELECT STARTING POINT rows, as ranges the properties panel draws: where
 * it stands, which way it points and how high it is, with the height on
 * whichever of the two scales the host reads heights on.
 *
 * `heights` is the band the height row is drawn over - the one the kind a world
 * is travelled in declares, as `vehicleStart` in `js/vehicles.js` hands it back
 * - and the builder's own where a game said nothing. This is the one surface a
 * kind's band shows on: the file keeps its own band, so a world is saved at the
 * height it was set to and read back at it anywhere.
 */
export function startRanges(unit = 'feet', heights = null) {
    const band = heightBand(heights);
    const meters = startHeightField(unit) === 'heightMeters';
    // The two steps are the builder's own band's, and that band's alone. A
    // kind's own band is read off its bounds by the panel instead, because 50
    // feet is the whole of a band of nought to twenty: every press of such a
    // row would saturate it, and a row that can only read its two ends is a
    // band a game registered and cannot use. See `rangeStep` in
    // `js/properties-panel.js` for what a range with no step declared moves by.
    const own = heights == null;
    const height = meters
        ? { ...scalar(Math.round(band.low * METERS_PER_FOOT), Math.round(band.high * METERS_PER_FOOT),
            Math.round(band.default * METERS_PER_FOOT)), ...(own ? { step: 10 } : {}) }
        : { ...scalar(band.low, band.high, band.default), ...(own ? { step: 50 } : {}) };

    return Object.freeze({
        atX: Object.freeze({ ...scalar(-START_REACH, START_REACH, 0), step: 10 }),
        atZ: Object.freeze({ ...scalar(-START_REACH, START_REACH, 0), step: 10 }),
        heading: Object.freeze({ ...scalar(0, 359, 0), step: 1 }),
        [startHeightField(unit)]: Object.freeze(height)
    });
}

/** A start point as the configuration its rows read, the height in the unit given. */
export function startRowValues(point, unit = 'feet') {
    if (point == null) return null;
    const field = startHeightField(unit);
    return {
        atX: Math.round(point.at[0]),
        atZ: Math.round(point.at[1]),
        heading: point.heading,
        [field]: field === 'heightMeters' ? Math.round(point.heightFeet * METERS_PER_FOOT) : Math.round(point.heightFeet)
    };
}

/**
 * The start point the rows now say, from the one they were drawn from: a row
 * the holder does not carry keeps the point's own value, so a height written
 * in metres and read back in metres does not drift by a rounding each time.
 */
export function startFromRows(point, config = {}, unit = 'feet', heights = null) {
    if (point == null) return null;
    const field = startHeightField(unit);
    const read = (name, fallback) => (Number.isFinite(config?.[name]) ? config[name] : fallback);

    const shown = startRowValues(point, unit);
    const height = read(field, shown[field]);
    const heightFeet = height === shown[field]
        ? point.heightFeet
        : field === 'heightMeters' ? height / METERS_PER_FOOT : height;

    return cleanStartPoint({
        at: [read('atX', point.at[0]), read('atZ', point.at[1])],
        heading: read('heading', point.heading),
        heightFeet
    }, heights);
}

// --- In play -----------------------------------------------------------------------

/**
 * A start opened at a start point: over the point, on its heading, at its
 * height above the ground there - the rest is the host's own. A start held on
 * the ground is left as it is, because the strip it is held on is its own
 * answer to where; so is any start with no point to open at.
 *
 * `groundAt(x, z)` is the height of the ground in world units.
 */
export function startAtPoint(start, point, groundAt = () => 0) {
    if (start == null || point == null || start.grounded) return start;
    const [x, z] = point.at;
    const ground = Number(groundAt(x, z)) || 0;
    return {
        ...start,
        x, z,
        yaw: headingToYaw(point.heading),
        altitude: ground + feetToAltitude(point.heightFeet)
    };
}

/**
 * The height above sea level a world entered at a start point is entered at, in
 * feet - the ground under the point plus the point's own height above it - or
 * null for no point to open at.
 *
 * This is what a host's own start-height row is held at while a world with a
 * start point is played, that row saying the height above sea level the world
 * opens at. The stored `heightFeet` is the other figure, measured from the
 * ground, and a row drawn from it disagrees with what actually opens by the
 * height of the ground: a point 1,000 feet up over terrain standing 3,000 drew
 * `1000 FT` for a start that opened at 4,000.
 *
 * It is the same reading as `startAtPoint`'s altitude, on the row's own scale -
 * `ground + feetToAltitude(point.heightFeet)`, written out here rather than
 * taken from a start the caller may not have built yet, and held to that by a
 * test asserting the two agree exactly.
 *
 * `groundAt(x, z)` is the height of the ground in world units, as
 * `startAtPoint` takes it. A start held on the ground is the one this does not
 * describe: it opens on the strip nearest the point at the strip's own
 * elevation, which is why `startAtPoint` leaves a grounded start alone.
 */
export function startAltitudeFeet(point, groundAt = () => 0) {
    if (point == null || !Number.isFinite(point.heightFeet) || !Array.isArray(point.at)) return null;
    const [x, z] = point.at;
    const ground = Number(groundAt(x, z)) || 0;
    return altitudeToFeet(ground + feetToAltitude(point.heightFeet));
}

// --- On the overlay ----------------------------------------------------------------

/** The start point's disc on the ground, as a radius in world units, and how far out its heading knob stands. */
export const START_DISC_RADIUS = 160;
export const START_KNOB_REACH  = 420;

/** The knob's point over the ground: out along the heading from the start point, by `START_KNOB_REACH`. */
export function startKnobPoint(point, reach = START_KNOB_REACH) {
    if (point == null) return null;
    const radians = point.heading * Math.PI / 180;
    // Heading 0 is +Z, and a heading turns towards -X, as `bearingToDirection` reads one.
    return { x: point.at[0] - Math.sin(radians) * reach, z: point.at[1] + Math.cos(radians) * reach };
}

/** The ring of the disc on the ground, as points in world x and z. */
export function startDiscLoop(point, radius = START_DISC_RADIUS, steps = 32) {
    if (point == null) return [];
    const loop = [];
    for (let i = 0; i < steps; i++) {
        const angle = i / steps * Math.PI * 2;
        loop.push([point.at[0] + Math.cos(angle) * radius, point.at[1] + Math.sin(angle) * radius]);
    }
    return loop;
}
