/**
 * The grid the overlay draws round the pointer while a snapped move is on.
 *
 * The source's file is mostly about the other two halves of snapping: the two
 * sizes, which are rows of `js/builder-settings.js` (Phase 12), and what a drag
 * actually snaps to, which is `js/build-mode.js`'s switch read against those
 * sizes (Phase 11). Eighteen of its 26 cases are those and come with them. The
 * eight here are the grid itself, which is `js/build-overlay.js`'s: where its
 * lines fall, that it stands still while the pointer crosses a cell, and the
 * step it is drawn at where a cell of the step it snaps to would be too small
 * to see.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { snapGridRuns, snapGridStep, SNAP_GRID_CELLS, SNAP_GRID_LEAST_PIXELS } from '../js/build-overlay.js';

// --- The grid drawn round the pointer -------------------------------------------------------

test('the grid is lines of points on the grid, read off the point snapped to it', () => {
    const runs = snapGridRuns({ x: 1234, z: -567 }, 100);
    const lines = 2 * (2 * SNAP_GRID_CELLS + 1);
    assert.equal(runs.length, lines, 'a line each way for every cell either side of the pointer');

    for (const run of runs) {
        assert.equal(run.length, 2 * SNAP_GRID_CELLS + 1, 'with a point at every crossing, so it drapes over the ground');
        for (const [x, z] of run) {
            assert.ok(Number.isInteger(x / 100), `${x} is on the grid`);
            assert.ok(Number.isInteger(z / 100), `${z} is on the grid`);
        }
    }
});

test('the grid stands still while the pointer crosses a cell, and steps over when it leaves it', () => {
    const first = snapGridRuns({ x: 1200, z: 0 }, 100)[0];
    assert.deepEqual(snapGridRuns({ x: 1240, z: 0 }, 100)[0], first, 'the same grid within the cell');
    assert.notDeepEqual(snapGridRuns({ x: 1260, z: 0 }, 100)[0], first, 'and the next one past it');
});

test('a step of nothing draws no grid, and neither does no pointer', () => {
    assert.deepEqual(snapGridRuns({ x: 0, z: 0 }, 0), []);
    assert.deepEqual(snapGridRuns({ x: 0, z: 0 }, -10), []);
    assert.deepEqual(snapGridRuns(null, 100), []);
});

test('the grid is bounded by its cells however it is asked for, so a frame cannot be spent drawing it', () => {
    assert.equal(snapGridRuns({ x: 0, z: 0 }, 100, 0).length, 2 * 3, 'a cell count of nothing still draws one either side');
    assert.equal(snapGridRuns({ x: 0, z: 0 }, 100, 2).length, 2 * 5);
});

/**
 * The step a cell is drawn at, which is not always the step a drag snaps to.
 * Measured in Chromium: at the hold's distance one screen pixel is 27 units,
 * so a 10 metre grid came to 36 lit pixels at the middle of the screen.
 */
test('the grid is drawn coarser than it snaps where a cell would be too small to see', () => {
    assert.equal(snapGridStep(10, 0.5), 10, 'close in, drawn exactly as it snaps');
    assert.equal(snapGridStep(10, 10 / SNAP_GRID_LEAST_PIXELS), 10, 'and at a cell of exactly the pixels it wants, still');
    assert.equal(snapGridStep(10, 1), 20, 'a cell of ten pixels is under the floor, so the first doubling past it');
    assert.equal(snapGridStep(10, 2), 40);
    assert.equal(snapGridStep(10, 27), 640,
        'and at the hold\'s distance, 64 times the step - a cell of 24 pixels, where a 10 metre one was a speck');
});

test('every line the grid draws is a line a snapped move lands on', () => {
    for (const across of [0, 0.5, 2, 7, 27, 400]) {
        const drawn = snapGridStep(10, across);
        assert.ok(Number.isInteger(drawn / 10), `${drawn} is a multiple of the step`);
        assert.ok(drawn >= 10, 'and never finer than it');
    }
});

test('a step of nothing is drawn at nothing, whatever the view is', () => {
    assert.equal(snapGridStep(0, 27), 0);
    assert.equal(snapGridStep(-10, 27), 0);
    assert.deepEqual(snapGridRuns({ x: 0, z: 0 }, snapGridStep(0, 27)), []);
});

test('a view that says nothing leaves the grid at the step it snaps to', () => {
    assert.equal(snapGridStep(10), 10);
    assert.equal(snapGridStep(10, NaN), 10);
    assert.equal(snapGridStep(10, 27, 0), 10, 'and so does asking for a cell of no pixels at all');
});
