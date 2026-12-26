/**
 * The one compass frame, and the arithmetic either side of it.
 *
 * A bearing is degrees clockwise from north, and north is the world's +Z axis.
 * Everything that turns a bearing into a direction over the ground, or a
 * direction back into a bearing, goes through this pair. The two differ only in
 * the sign of x, and that sign is the whole of the frame: a second copy of it
 * written out somewhere else is how a strip ends up laid on the mirror of the
 * bearing it was asked for.
 *
 * It is in the support layer because the runtime, the builder and the drawing
 * all read it and none of them may import the others. See `docs/boundary.md`.
 *
 * The host this package was lifted out of keeps a wider module of this name,
 * with the speeds, the throttle and the instrument scales its own dials are
 * read on. Those are a game's, not a world's, and stayed where they were.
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
