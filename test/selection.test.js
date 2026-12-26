/**
 * The selection as the pointer meets it: a placement clipped to a region is
 * picked only where it stands, and a region's own edge is traced from what the
 * region is and laid on the ground rather than written into it.
 *
 * Eleven of the source's 18 cases are the session's half - the region the lasso
 * draws, held across tool changes until a deselect, and the dock the lasso
 * draws - and are `js/build-mode.js`'s (Phase 11) and `js/build-panel.js`'s
 * (Phase 12). Those come with them. The seven here are what the pointer and
 * the overlay do with a selection, which is this phase's.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SIZE } from '../js/environment/elements.js';
import { footprintWeight } from '../js/environment/footprints.js';
import { placementReach, placementAt } from '../js/build-select.js';
import {
    footprintLoop, subdividePath, canvasPieces, projectPath, strokePaths, SELECTION_OUTLINE, DRAWING_OUTLINE, PATH_STEP
} from '../js/build-overlay.js';
import { lassoFootprint } from '../js/lasso.js';

const HALF = DEFAULT_SIZE / 2;
const BOX = Object.freeze({ kind: 'rect', x: 0, z: 0, width: 4000, depth: 4000, angle: 0, corner: 0 });
const PEAK = { type: 'mountain', config: { count: 1, height: [800, 800], radius: [3000, 3000], at: [0, 0] }, seed: 5 };

// --- A placement clipped to a selection ---------------------------------------------

test('a clipped mountain is picked only where it stands', () => {
    const clipped = { ...PEAK, clip: BOX };
    assert.equal(placementAt([clipped], 0, 0, DEFAULT_SIZE), 0);
    assert.equal(placementAt([PEAK], 2400, 0, DEFAULT_SIZE), 0, 'its slope out past the box would be picked unclipped');
    assert.equal(placementAt([clipped], 2400, 0, DEFAULT_SIZE), null, 'and is not, cut away');
    assert.equal(placementReach(clipped, DEFAULT_SIZE)(2400, 0), 0);
});

// --- Drawn on the ground -------------------------------------------------------------------

test('a region\'s edge is traced from what it is', () => {
    const box = footprintLoop(BOX);
    assert.deepEqual(box.map(([x, z]) => [Math.abs(x), Math.abs(z)]).every(([x, z]) => x === 2000 && z === 2000), true, 'a box\'s four corners');
    assert.equal(box.length, 4);

    const round = footprintLoop({ ...BOX, corner: 500 });
    assert.ok(round.length > 8 && round.every(([x, z]) => Math.abs(x) <= 2000 + 1e-9 && Math.abs(z) <= 2000 + 1e-9), 'rounded inside the box');
    assert.ok(!round.some(([x, z]) => Math.abs(x) === 2000 && Math.abs(z) === 2000), 'with no corner left square');

    for (const [x, z] of footprintLoop({ kind: 'ellipse', x: 100, z: 0, radiusX: 600, radiusZ: 300, angle: 0 })) {
        assert.ok(Math.abs(((x - 100) / 600) ** 2 + (z / 300) ** 2 - 1) < 1e-9, 'an ellipse on its curve');
    }
    assert.deepEqual(footprintLoop({ kind: 'ring', points: [[0, 0], [10, 0], [10, 10]] }), [[0, 0], [10, 0], [10, 10]]);
    assert.deepEqual(footprintLoop({ kind: 'stroke' }), []);
    assert.deepEqual(footprintLoop(null), []);
});

test('the traced edge is where a drop inside it stops being allowed', () => {
    for (const region of [BOX, lassoFootprint('ellipse', [{ x: -900, z: -300 }, { x: 900, z: 300 }])]) {
        for (const [x, z] of footprintLoop(region)) assert.ok(footprintWeight(region, x, z) < 1e-9, 'weight nothing on the edge');
    }
});

test('an edge is stood on the ground point by point, near enough to go over a hill', () => {
    const path = subdividePath([[0, 0], [1000, 0], [1000, 1000]], PATH_STEP, true);
    for (let i = 1; i < path.length; i++) {
        assert.ok(Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) <= PATH_STEP + 1e-9);
    }
    assert.deepEqual(path.at(-1), [0, 0], 'a closed edge comes back to where it began');
    assert.deepEqual(subdividePath([[0, 0], [100, 0]], PATH_STEP, false), [[0, 0], [100, 0]], 'and an open one stops at its end');
});

test('a region over the canvas edge is drawn carrying on across the opposite one', () => {
    const over = subdividePath(footprintLoop({ ...BOX, x: HALF }), PATH_STEP, true);
    const pieces = canvasPieces(over, DEFAULT_SIZE);
    const xs = pieces.flat().map(([x]) => x);
    assert.ok(pieces.flat().every(([x, z]) => Math.abs(x) <= HALF && Math.abs(z) <= HALF), 'cut at the square');
    assert.ok(xs.some(x => x > HALF - 2100) && xs.some(x => x < -HALF + 2100), 'on both sides of it');
});

test('a run projected breaks wherever a point is out of view', () => {
    const project = (x) => (x === 2 ? null : { x, y: 0 });
    assert.deepEqual(projectPath([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], () => 0, project),
        [[{ x: 0, y: 0 }, { x: 1, y: 0 }], [{ x: 3, y: 0 }, { x: 4, y: 0 }]]);
});

test('the selection is a dashed white line, and a shape being drawn a solid one', () => {
    assert.deepEqual([...SELECTION_OUTLINE.dash], [10, 7]);
    assert.equal(SELECTION_OUTLINE.colour, '#ffffff');
    assert.ok(DRAWING_OUTLINE.dash == null);

    const dashes = [];
    const ctx = { setLineDash: d => dashes.push(d), set lineWidth(v) {}, set strokeStyle(v) {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
    strokePaths(ctx, [[{ x: 0, y: 0 }, { x: 5, y: 5 }]], SELECTION_OUTLINE);
    assert.deepEqual(dashes, [[], [10, 7], []], 'the under-stroke solid, the line dashed, and the context left solid');
});
