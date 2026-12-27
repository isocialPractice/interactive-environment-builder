/**
 * The one compass frame, the arithmetic either side of it, and the two scales a
 * height is read on.
 *
 * A bearing is degrees clockwise from north, and north is the world's +Z axis.
 * Everything that turns a bearing into a direction over the ground, or a
 * direction back into a bearing, goes through this pair. The two differ only in
 * the sign of x, and that sign is the whole of the frame: a second copy of it
 * written out somewhere else is how a strip ends up laid on the mirror of the
 * bearing it was asked for.
 *
 * The height scales are the other half, and they are a pair of conversions
 * rather than a frame: a start point is held in feet above the ground and drawn
 * on whichever of the two scales the host reads in, so the figure written down
 * and the figure shown are one reading rather than two. See
 * `js/start-point.js`, which is what reads them.
 *
 * It is in the support layer because the runtime, the builder and the drawing
 * all read it and none of them may import the others. See `docs/boundary.md`.
 *
 * The host this package was lifted out of keeps a wider module of this name,
 * with the speeds, the throttle and the rates its own dials are read on - a
 * climb among them, which is why the scales below carry no label for one.
 * Those are a game's, not a world's, and stayed where they were.
 */

export const DEGREES_PER_RADIAN = 180 / Math.PI;

/**
 * The direction over the ground a bearing names, as a unit vector in world x
 * and z.
 *
 * North is +Z and the circle counts clockwise from it, which in a right-handed
 * world with +Y up puts east on -X.
 */
export function bearingToDirection(degrees) {
    const radians = degrees / DEGREES_PER_RADIAN;
    return { x: -Math.sin(radians), z: Math.cos(radians) };
}

/**
 * The reverse: the bearing a direction over the ground lies on, wrapped into
 * the half-open circle - 0 up to but never 360.
 *
 * Fractional rather than rounded. A bearing between two places is a measurement
 * rather than a reading off a dial, so what is drawn is rounded where it is
 * drawn and what is computed keeps the whole of it. A caller writing this
 * straight onto the screen wants a `Math.round` around it.
 *
 * A direction of nothing at all reads as north, because `Math.atan2(0, 0)` is 0
 * and the wrap below leaves it there.
 */
export function directionToBearing(x, z) {
    const degrees = Math.atan2(-x, z) * DEGREES_PER_RADIAN;
    return ((degrees % 360) + 360) % 360;
}

/**
 * The rotation about the upright axis that puts a thing's front on a bearing.
 *
 * The third member of the frame rather than a conversion beside it: the sign
 * here is the same sign the pair above carries, which is why a model built
 * front-first along +Z and turned by this reads its right-hand side on -X -
 * exactly where `bearingToDirection` puts east.
 *
 * North comes back as a plain zero rather than the negated one the sign would
 * otherwise leave, so anything written for 000 holds a rotation of 0.
 */
export function headingToYaw(degrees) {
    const yaw = -degrees / DEGREES_PER_RADIAN;
    return Object.is(yaw, -0) ? 0 : yaw;
}

// --- The scales a height is read on ------------------------------------------------

/** How many feet one world unit is. Approximate, and the figure the host was tuned at. */
export const FEET_PER_UNIT = 3.28;

/**
 * The exact factor between the two scales, so the metric reading is a
 * conversion of the imperial one rather than a second set of figures that could
 * drift away from the first.
 */
export const METERS_PER_FOOT = 0.3048;

export const METERS_PER_UNIT = FEET_PER_UNIT * METERS_PER_FOOT;

/**
 * The scales a height can be read on. `perUnit` is what one world unit reads
 * as, `label` what is written beside the number, and `rateLabel` what is written
 * beside the same number read as a climb or a fall over a minute.
 *
 * The rate's own word is here rather than with whatever draws a dial because it
 * is a word about the scale: a height read in feet rises in feet a minute, and a
 * game that reads one needs the other. Phase 20 put it back, having found that
 * the module it was lifted from carried it and that the game which keeps this
 * file as a pass-through shows a rate on its instruments.
 */
export const ALTITUDE_UNITS = {
    feet:   { id: 'feet',   label: 'ft', rateLabel: 'ft/min', perUnit: FEET_PER_UNIT },
    meters: { id: 'meters', label: 'm',  rateLabel: 'm/min',  perUnit: METERS_PER_UNIT }
};

export const DEFAULT_ALTITUDE_UNIT = 'feet';

/**
 * The scale named, or the one a height is read on by default. An unknown name
 * reads as the default rather than throwing, so a setting stored by a version
 * that had a scale this one does not still draws a row.
 */
export function altitudeUnit(id = DEFAULT_ALTITUDE_UNIT) {
    return ALTITUDE_UNITS[id] ?? ALTITUDE_UNITS[DEFAULT_ALTITUDE_UNIT];
}

/** A height in world units, read on the scale named and rounded as a reading is. */
export function altitudeTo(altitude, id = DEFAULT_ALTITUDE_UNIT) {
    return Math.round(altitude * altitudeUnit(id).perUnit);
}

/**
 * The two directions between world units and feet. The reading goes out
 * rounded, the way a row shows it, and comes back unrounded, because a height
 * written into a world is a request for an exact one rather than a reading off a
 * dial.
 */
export function altitudeToFeet(altitude) { return altitudeTo(altitude, 'feet'); }
export function feetToAltitude(feet)     { return feet / FEET_PER_UNIT; }
