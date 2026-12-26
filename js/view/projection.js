/**
 * The camera, as the two questions the builder's surfaces ask it: where a ray
 * through a point of the screen goes, and where a point of the world falls on
 * the screen.
 *
 * **Nothing here names the renderer.** The host this package was lifted out of
 * held a `Raycaster` and a `Vector3` of its own and asked them; a package
 * cannot, because the renderer is the game's to supply and this layer has to
 * load in a plain runtime with nothing installed. So the two vectors every
 * answer is worked out in are taken from the camera a game hands over -
 * `camera.position.clone()` is a vector of whatever kind that camera's own
 * library makes - and the arithmetic is the library's own, unchanged: the ray
 * is the unprojected near-to-far direction a raycaster builds for a
 * perspective camera, and a screen point is a projected point mapped into the
 * frame.
 *
 * Both calls take the vectors they work in, so a frame drawn sixty times a
 * second allocates none: the surfaces hold one pair and hand it back each
 * time, which is what the `Raycaster` and the one `Vector3` were doing.
 */

/**
 * Two vectors to work in, cloned from the camera's own position so they are
 * whatever kind of vector that camera's library makes.
 *
 * Held by a session and handed back to every call below, which is why nothing
 * here has to make one.
 */
export function workingVectors(camera) {
    return { origin: camera.position.clone(), direction: camera.position.clone(), point: camera.position.clone() };
}

/**
 * The ray through a point of the screen, in normalised device coordinates -
 * what `pointerDevice` answers - as `{ origin, direction }`.
 *
 * This is what a raycaster does for a perspective camera: the origin is where
 * the camera stands in the world, read off its own matrix rather than its
 * position so a camera standing inside something else is still read right, and
 * the direction is the point unprojected halfway down the frustum, taken from
 * that origin and made a unit long.
 *
 * `held` are the vectors to work in - `workingVectors(camera)` - so a hover
 * read every frame makes none of its own.
 */
export function cameraRay(camera, device, held) {
    const origin = held.origin.setFromMatrixPosition(camera.matrixWorld);
    const direction = held.direction
        .set(device.x, device.y, 0.5)
        .unproject(camera)
        .sub(origin)
        .normalize();
    return { origin, direction };
}

/**
 * Where a point of the world falls on a frame `width` by `height`, or null
 * where the camera cannot see it - which is a point behind the camera, or past
 * its far plane.
 *
 * `held` is the one vector the projection is worked in, the same pair's.
 */
export function screenPoint(camera, held, x, y, z, width, height) {
    const point = held.point.set(x, y, z).project(camera);
    if (!(point.z >= -1 && point.z <= 1)) return null;
    return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height };
}

/**
 * The same question as a function of three coordinates, which is the shape
 * `projectOutline` and `projectPath` take their projection in.
 */
export function projector(camera, held, width, height) {
    return (x, y, z) => screenPoint(camera, held, x, y, z, width, height);
}

/** How far the camera stands from a point of the world. */
export function distanceFromCamera(camera, held, x, y, z) {
    return camera.position.distanceTo(held.point.set(x, y, z));
}
