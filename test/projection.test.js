/**
 * The camera, as the two questions the builder's surfaces ask it.
 *
 * There is nothing in the host to copy here: it held a `Raycaster` and a
 * `Vector3` of its own and asked them, which a package cannot - the renderer is
 * a game's to supply and this layer has to load in a plain runtime with nothing
 * installed. The arithmetic is the renderer's own, unchanged; what this holds
 * is that the vectors every answer is worked in are taken from the camera a
 * game hands over, that nothing here makes one of its own, and that each answer
 * is the one the renderer's own call gives.
 *
 * The camera below is a stand-in with the same few methods the real one has,
 * and `tools/view-check.mjs` is what holds the answers against the real thing.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
    workingVectors, cameraRay, screenPoint, projector, distanceFromCamera
} from '../js/view/projection.js';

/** How many vectors have been made, so a frame that makes one can be caught. */
let made = 0;

/**
 * A vector with the few methods the projection asks of one - `set`, `clone`,
 * `sub`, `normalize`, `project`, `unproject`, `setFromMatrixPosition` and
 * `distanceTo` - each doing what the renderer's own does.
 */
function vector(x = 0, y = 0, z = 0) {
    made++;
    const self = {
        x, y, z,
        set(nx, ny, nz) { self.x = nx; self.y = ny; self.z = nz; return self; },
        clone() { return vector(self.x, self.y, self.z); },
        copy(other) { return self.set(other.x, other.y, other.z); },
        sub(other) { return self.set(self.x - other.x, self.y - other.y, self.z - other.z); },
        length() { return Math.hypot(self.x, self.y, self.z); },
        normalize() {
            const reach = self.length() || 1;
            return self.set(self.x / reach, self.y / reach, self.z / reach);
        },
        distanceTo(other) { return Math.hypot(self.x - other.x, self.y - other.y, self.z - other.z); },
        /**
         * The camera stands at `position` looking down `forward`, with no roll:
         * a point ahead of it comes out with `z` between -1 and 1 and `x` and
         * `y` across the frame, and a point behind it comes out past 1. Enough
         * of a projection to hold the shape of the answers against.
         */
        project(camera) {
            const away = self.z - camera.position.z;
            const depth = away <= 0 ? 2 : (away - camera.near) / (camera.far - camera.near) * 2 - 1;
            return self.set(
                (self.x - camera.position.x) / 100,
                (self.y - camera.position.y) / 100,
                depth
            );
        },
        /** And back the other way, which is what a ray through the screen is. */
        unproject(camera) {
            return self.set(
                camera.position.x + self.x * 100,
                camera.position.y + self.y * 100,
                camera.position.z + 100
            );
        },
        setFromMatrixPosition(matrix) { return self.set(matrix.x, matrix.y, matrix.z); }
    };
    return self;
}

/** A camera of the shape a game hands over: a position, a world matrix and its planes. */
function camera({ x = 0, y = 50, z = 0, near = 10, far = 1000 } = {}) {
    return { position: vector(x, y, z), matrixWorld: { x, y, z }, near, far, fov: 55 };
}

test('the vectors are cloned from the camera, so nothing here makes one of its own', () => {
    const eye = camera();
    made = 0;
    const held = workingVectors(eye);
    assert.equal(made, 3, 'three, which is what a ray and a projection are worked in');
    assert.deepEqual(Object.keys(held).sort(), ['direction', 'origin', 'point']);
    for (const name of Object.keys(held)) {
        assert.equal(typeof held[name].project, 'function',
            `${name} is whatever kind of vector the game's own library makes`);
    }
});

test('a frame of drawing makes no vector at all', () => {
    const eye = camera();
    const held = workingVectors(eye);

    made = 0;
    cameraRay(eye, { x: 0, y: 0 }, held);
    screenPoint(eye, held, 1, 2, 3, 640, 400);
    projector(eye, held, 640, 400)(1, 2, 3);
    distanceFromCamera(eye, held, 1, 2, 3);
    assert.equal(made, 0,
        'the surfaces hold one set and hand it back, which is what the host\'s one Raycaster was doing');
});

test('the ray starts where the camera stands in the world and points through the screen', () => {
    const eye = camera({ x: 10, y: 50, z: -20 });
    const held = workingVectors(eye);

    const ray = cameraRay(eye, { x: 0, y: 0 }, held);
    assert.deepEqual(
        { x: ray.origin.x, y: ray.origin.y, z: ray.origin.z },
        { x: 10, y: 50, z: -20 },
        'read off the camera\'s own matrix, so one standing inside something else is still read right'
    );
    assert.equal(Math.abs(ray.direction.length() - 1) < 1e-9, true, 'and a unit long');
    assert.equal(ray.direction.z > 0, true, 'pointing away from the camera');

    const left = cameraRay(eye, { x: -1, y: 0 }, workingVectors(eye));
    assert.equal(left.direction.x < 0, true, 'the left of the screen points left');
    const up = cameraRay(eye, { x: 0, y: 1 }, workingVectors(eye));
    assert.equal(up.direction.y > 0, true, 'and the top points up');
});

test('the ray is handed back the same two vectors it was given', () => {
    const eye = camera();
    const held = workingVectors(eye);
    const ray = cameraRay(eye, { x: 0, y: 0 }, held);
    assert.equal(ray.origin, held.origin);
    assert.equal(ray.direction, held.direction,
        'a pick asks the ground and then the objects standing on it, and both want the same ray');
});

test('a point of the world falls on the frame, and one the camera cannot see falls nowhere', () => {
    const eye = camera({ x: 0, y: 0, z: 0, near: 10, far: 1000 });
    const held = workingVectors(eye);

    const middle = screenPoint(eye, held, 0, 0, 505, 640, 400);
    assert.ok(middle, 'a point ahead of the camera');
    assert.equal(Math.round(middle.x), 320, 'the middle of the frame across');
    assert.equal(Math.round(middle.y), 200, 'and down it');

    const right = screenPoint(eye, held, 50, 0, 505, 640, 400);
    assert.ok(right.x > middle.x, 'a point to the right is drawn to the right');
    const above = screenPoint(eye, held, 0, 50, 505, 640, 400);
    assert.ok(above.y < middle.y, 'and a point above it is drawn higher up, the frame being measured downwards');

    assert.equal(screenPoint(eye, held, 0, 0, -10, 640, 400), null, 'a point behind the camera falls nowhere');
});

test('the projection is handed over as a function of three coordinates, which is the shape an outline takes', () => {
    const eye = camera();
    const held = workingVectors(eye);
    const project = projector(eye, held, 640, 400);
    assert.deepEqual(project(0, 50, 505), screenPoint(eye, held, 0, 50, 505, 640, 400));
    assert.equal(project(0, 0, -10), null);
});

test('how far the camera stands from a point is read off its own position', () => {
    const eye = camera({ x: 0, y: 0, z: 0 });
    const held = workingVectors(eye);
    assert.equal(distanceFromCamera(eye, held, 3, 4, 0), 5);
    assert.equal(distanceFromCamera(eye, held, 0, 0, 0), 0);
});
