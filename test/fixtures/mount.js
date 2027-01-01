/**
 * The builder mounted, and everything a game hands it standing in.
 *
 * It is what `test/builder.test.js` built for itself, moved here the moment a
 * second case file wanted it: a renderer with a canvas that captures a pointer,
 * a camera, the handle `drawWorld` gives back, a model reader that reads
 * nothing, a storage of the browser's shape, and the three events a handler
 * reads. `test/explore.test.js` is that second file.
 *
 * It is one fixture rather than two for the reason `test/fixtures/page.js` is
 * one: a surface that starts asking for something new should fail in one place
 * rather than grow a second stub that quietly answers differently.
 *
 * What it is **not** is a browser. A real renderer, a real pointer and a real
 * canvas are `tools/view-check.mjs`'s, which drives the same mount headless.
 */

import assert from 'node:assert/strict';

import { createBuilder } from '../../js/view/builder.js';
import { forgetPointer } from '../../js/view/list-view.js';
import { buildModeDrawing, BUILD_FROM_TITLE } from '../../js/build-mode.js';
import { element, box } from './page.js';

/** A vector of the shape the renderer's is, which is all the projection asks of one. */
export function vector(x = 0, y = 0, z = 0) {
    const self = {
        x, y, z,
        set(nx, ny, nz) { self.x = nx; self.y = ny; self.z = nz; return self; },
        clone() { return vector(self.x, self.y, self.z); },
        sub(other) { return self.set(self.x - other.x, self.y - other.y, self.z - other.z); },
        normalize() {
            const reach = Math.hypot(self.x, self.y, self.z) || 1;
            return self.set(self.x / reach, self.y / reach, self.z / reach);
        },
        distanceTo(other) { return Math.hypot(self.x - other.x, self.y - other.y, self.z - other.z); },
        project() { return self.set(0, 0, 0); },
        unproject() {
            // Straight down at the middle of the canvas, whatever the pointer
            // says: enough for a pick to land on the ground every time, which
            // is what every gesture below needs of it.
            return self.set(0, 0, 0);
        },
        setFromMatrixPosition(matrix) { return self.set(matrix.x, matrix.y, matrix.z); }
    };
    return self;
}

/** A camera of the shape a game hands over. */
export function stubCamera() {
    return {
        position: vector(0, 4000, 0),
        up: vector(0, 1, 0),
        matrixWorld: { x: 0, y: 4000, z: 0 },
        near: 10, far: 20000, fov: 70,
        lookAt() { this.lookedAt = true; },
        updateProjectionMatrix() { this.projections = (this.projections ?? 0) + 1; },
        updateMatrixWorld() { this.matrices = (this.matrices ?? 0) + 1; }
    };
}

/** The ground a canvas is drawn on, as `drawWorld` hands it over. */
export function stubTerrain(size = 8192) {
    const field = {
        size, step: 64, stride: 5, count: 25, originX: 0, originZ: 0,
        height: new Array(25).fill(100)
    };
    return {
        size,
        canvas: false,
        drawn: 0,
        setCanvas(on) { this.canvas = on; return true; },
        setEnvironment() { this.drawn++; return true; },
        tileAt() { return { field }; },
        getTerrainHeightAt() { return 100; },
        getGroundColorAt() { return [120, 140, 90]; },
        getBounds() { return { x: size, z: size }; },
        redrawObjects() { this.redrew = (this.redrew ?? 0) + 1; },
        openingStrip() { return null; },
        focusOn() { return false; },
        release() {}
    };
}

/** The handle `drawWorld` hands back, as far as the builder reads it. */
export function stubWorld() {
    const terrain = stubTerrain();
    return {
        terrain,
        sky: { density: 1, setFogDensity(scale) { this.density = scale; } },
        weather: {},
        get canvas() { return terrain.canvas; },
        setCanvas(on) { return terrain.setCanvas(on); },
        // The third argument is the conditions the world names, which the real
        // handle reads the sea level out of: recorded rather than dropped, so a
        // case can read what the builder told the drawn world.
        setWorld(id, world, named = null) {
            this.last = { id, world, named };
            return terrain.setEnvironment(id, world);
        },
        setConditions(named) { this.conditions = named; return named; },
        focusOn() { return false; },
        update() { return {}; },
        dispose() { this.disposed = true; }
    };
}

/** A model reader that reads nothing, for a mount whose cases never load one. */
export const MODELS = Object.freeze({
    AssetRefused: class AssetRefused extends Error {},
    readModel: async () => ({ object: {}, raw: {}, triangles: 0 }),
    placedModel: () => ({ position: { set() {} } }),
    registerAsset: async () => {},
    keepModel: () => {},
    forgetModel: () => {},
    hasAssetModel: () => false,
    assetModel: () => null
});

/** A storage of the shape the browser's is. */
export function storage(held = {}) {
    return {
        held,
        getItem: (key) => (Object.hasOwn(held, key) ? held[key] : null),
        setItem(key, value) { held[key] = String(value); }
    };
}

/**
 * The builder mounted inside a container of its own, with everything a game
 * supplies standing in.
 */
export function mounted(shim, options = {}) {
    const container = shim.document.createElement('div');
    shim.body.append(container);
    const renderer = { domElement: element('canvas') };
    renderer.domElement.box = box({ width: 640, height: 400 });
    renderer.domElement.setPointerCapture = function (id) { this.captured = id; };
    renderer.domElement.releasePointerCapture = function () { this.captured = null; };
    renderer.domElement.hasPointerCapture = function (id) { return this.captured === id; };

    const camera = stubCamera();
    const world = stubWorld();
    const handle = createBuilder({
        container, renderer, camera, world, models: MODELS, win: shim.win,
        scene: { add() {}, remove() {} },
        storage: storage(),
        ...options
    });
    // The overlay is a canvas, which the stub has no 2D context for until it is
    // asked: the mount asked once, and this is the one it got.
    return { container, renderer, camera, world, handle };
}

/** A pointer event of the shape the page raises, with everything a handler reads. */
export function press(over = {}) {
    return {
        pointerId: 1, button: 0, buttons: 1, pointerType: 'mouse', pressure: 0.5,
        clientX: 320, clientY: 200,
        shiftKey: false, ctrlKey: false, altKey: false, metaKey: false,
        type: 'pointerdown', preventDefault() { this.prevented = true; },
        ...over
    };
}

/** A key event of the same shape. */
export function key(code, over = {}) {
    return {
        code, repeat: false, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false,
        target: null, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; },
        ...over
    };
}

/** The builder opened straight onto a canvas, which is where most of the cases start. */
export function onCanvas(shim, options = {}) {
    const made = mounted(shim, options);
    made.handle.open(BUILD_FROM_TITLE);
    made.handle.openCanvas('highlands');
    assert.equal(buildModeDrawing(made.handle.session.builder), true, 'a canvas is open');
    return made;
}

export function clear() {
    forgetPointer();
}
