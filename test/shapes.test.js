/**
 * The shape vocabulary, and the regions it draws - the regular figure held as
 * its parameters, the boundary of curves flattened once, and two regions read
 * as one.
 *
 * Two source files meet here. `test/shapes.test.js` is about the regions
 * themselves, and eighteen of its twenty-nine cases are not here yet: the three
 * under `The lasso's tools that draw them`, the three under `The key at the
 * press, and the key in the drag`, the four under `The session's half` and the
 * four under `Drawn on the ground` read the regions through the lasso, the
 * builder's own session and the outline drawn over the ground, which is
 * `js/lasso.js`, `js/build-mode.js` and `js/build-overlay.js` - the phases that
 * bring the tools, build mode and the overlay. The eleven here are the whole of
 * what that file says about what a region is.
 *
 * The vocabulary itself has no test file of its own in the source: it is held
 * in `test/extrude.test.js`, under `Shape vocabulary`, where the second mode
 * that draws its shapes is. Two of those three cases are here, with the halves
 * that read the lasso's ten tools and Extrude's seven left for the phase that
 * brings them - and `the lasso offers all ten and Extrude seven` waits whole,
 * since it is about nothing else. What `modeTools` does with a tool naming no
 * shape is held below, because that is the vocabulary's own answer and the two
 * modes only ask it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    footprintWeight, footprintBounds, footprintSampler, isFootprint, polygonPoints, flattenPath,
    combineFootprints, COMBINE_OPS, COMBINE_KIND, FOOTPRINT_KINDS, PATH_PIECES
} from '../js/environment/footprints.js';
import { DEFAULT_SIZE } from '../js/environment/elements.js';
import {
    SHAPES, shape, shapeBuilt, shapeFootprint, reshapeShape, modeTools,
    SHAPE_DRAG, SHAPE_CLICKS, MIN_REGION
} from '../js/shapes.js';

const HALF = DEFAULT_SIZE / 2;
const P = (x, z) => ({ x, z });
const inside = (footprint, x, z) => footprintWeight(footprint, x, z) === 1;
const outside = (footprint, x, z) => footprintWeight(footprint, x, z) === 0;

// --- The vocabulary ------------------------------------------------------------------

test('the vocabulary is ten shapes, each a kind and a gesture, written once', () => {
    assert.deepEqual(SHAPES.map(each => [each.id, each.kind, each.gesture]), [
        ['free', 'ring', SHAPE_DRAG], ['rectangle', 'rect', SHAPE_DRAG], ['ellipse', 'ellipse', SHAPE_DRAG],
        ['round-rect', 'rect', SHAPE_DRAG], ['triangle', 'polygon', SHAPE_DRAG], ['star', 'polygon', SHAPE_DRAG],
        ['polygon', 'polygon', SHAPE_DRAG], ['polyline', 'ring', SHAPE_CLICKS],
        ['curved-polygon', 'path', SHAPE_CLICKS], ['curved-polyline', 'path', SHAPE_CLICKS]
    ]);
    assert.equal(shape('hexagon'), null);
    assert.ok(Object.isFrozen(SHAPES) && SHAPES.every(Object.isFrozen));

    // Every kind the vocabulary names is one the regions can draw, so no mode
    // offers a tile that lays nothing.
    for (const each of SHAPES) {
        assert.ok(FOOTPRINT_KINDS.includes(each.kind), `${each.id} draws a ${each.kind}`);
        assert.equal(shapeBuilt(each.id), true, each.id);
    }
    assert.equal(shapeBuilt('hexagon'), false);
});

test('a mode names the shapes it offers, and one naming no shape the vocabulary holds is left out', () => {
    const offered = modeTools([{ id: 'x', shape: 'hexagon' }, { id: 'rectangle', label: 'BOX' }]);
    assert.deepEqual(offered.map(tool => tool.id), ['rectangle']);
    assert.equal(offered[0].label, 'BOX', 'under the mode\'s own name for it');
    assert.equal(offered[0].kind, shape('rectangle').kind, 'over the one vocabulary\'s kind');
    assert.equal(offered[0].gesture, shape('rectangle').gesture);

    const named = modeTools([{ id: 'burst', shape: 'star', label: 'BURST' }]);
    assert.equal(named[0].shape, 'star', 'a tool under a name of its own still says which shape it draws');
    assert.equal(named[0].kind, 'polygon');
    assert.equal(named[0].ranges, shape('star').ranges, 'and carries the fields of the shape it draws, not a copy');
    assert.ok(Object.isFrozen(named) && named.every(Object.isFrozen));
});

test('a shape comes to the region its kind describes, whichever mode draws it', () => {
    const drag = [P(0, 0), P(900, 600)];
    const clicks = [P(0, 0), P(900, 0), P(900, 700), P(0, 700)];
    assert.deepEqual(shapeFootprint('ellipse', drag), { kind: 'ellipse', x: 450, z: 300, radiusX: 450, radiusZ: 300, angle: 0 });
    assert.equal(shapeFootprint('star', drag, { numberOfPoints: 7 }).sides, 7);
    assert.equal(shapeFootprint('curved-polyline', clicks).closed, false, 'a curved polyline runs open');
    assert.equal(shapeFootprint('curved-polygon', clicks).closed, true);
    assert.equal(shapeFootprint('triangle', drag).sides, 3);
    assert.equal(shapeFootprint('hexagon', drag), null);
    assert.deepEqual(reshapeShape(shapeFootprint('polygon', drag), 'polygon', { numberOfSides: 8 }).sides, 8);
    assert.equal(reshapeShape(shapeFootprint('polygon', drag), 'rectangle', {}), null, 'a region another shape drew is not reshaped');
});

test('a gesture too small to be a region draws nothing rather than a sliver', () => {
    assert.equal(shapeFootprint('rectangle', [P(0, 0), P(MIN_REGION - 1, 500)]), null, 'a box thinner than a slip of the pointer');
    assert.equal(shapeFootprint('ellipse', [P(0, 0), P(500, MIN_REGION - 1)]), null);
    assert.equal(shapeFootprint('polygon', [P(0, 0), P(MIN_REGION / 2 - 1, 0)]), null, 'a figure of no reach');
    assert.equal(shapeFootprint('rectangle', [P(0, 0)]), null, 'a drag of one point is no drag');
    assert.equal(shapeFootprint('free', [P(0, 0), P(10, 0), P(0, 10)]), null, 'and a ring enclosing almost nothing');
    assert.equal(shapeFootprint('polyline', []), null);
    assert.ok(isFootprint(shapeFootprint('rectangle', [P(0, 0), P(900, 600)])));
});

test('shift once a drag is under way keeps a box square and an ellipse round, sized to the longer way', () => {
    const drag = [P(0, 0), P(900, 300)];
    const box = shapeFootprint('rectangle', drag, {}, { square: true });
    assert.equal(box.width, 900);
    assert.equal(box.depth, 900);
    const round = shapeFootprint('ellipse', drag, {}, { square: true });
    assert.equal(round.radiusX, 450);
    assert.equal(round.radiusZ, 450);
    assert.equal(shapeFootprint('rectangle', drag).depth, 300, 'and without it the drag is taken as it went');
});

test('a rounded box cuts its corners to its row, held to half its shorter side', () => {
    const drag = [P(0, 0), P(2000, 400)];
    assert.equal(shapeFootprint('round-rect', drag, { corner: 50 }).corner, 50);
    assert.equal(shapeFootprint('round-rect', drag, { corner: 5000 }).corner, 200, 'half the shorter side and no more');
    assert.equal(shapeFootprint('round-rect', drag, {}).corner, 200,
        'and a box naming none is cut to the default its row opens on, held to the same half');
    assert.equal(shape('round-rect').ranges.corner.default, 600, 'which is the figure that row opens on');
    assert.equal(reshapeShape(shapeFootprint('round-rect', drag, { corner: 0 }), 'round-rect', { corner: 5000 }).corner, 200,
        'reshaped by the row, it is held to the same half');
});

// --- A regular figure, held as its parameters ---------------------------------------

test('a polygon is a regular figure: its corners worked out from its middle, reach, sides and turn', () => {
    const hexagon = { kind: 'polygon', x: 100, z: -50, radius: 1000, sides: 6, angle: 0 };
    const corners = polygonPoints(hexagon);
    assert.equal(corners.length, 6);
    for (const [x, z] of corners) assert.ok(Math.abs(Math.hypot(x - 100, z + 50) - 1000) < 1e-9, 'each corner its reach from the middle');
    assert.ok(Math.abs(corners[0][0] - 1100) < 1e-9 && Math.abs(corners[0][1] + 50) < 1e-9, 'the first where its turn points');
    const [first] = polygonPoints({ ...hexagon, angle: Math.PI / 6 });
    assert.ok(Math.abs(first[0] - (100 + Math.cos(Math.PI / 6) * 1000)) < 1e-9 && Math.abs(first[1] - (-50 + Math.sin(Math.PI / 6) * 1000)) < 1e-9,
        'and turned, the first corner turns with it');

    assert.ok(inside(hexagon, 100, -50) && outside(hexagon, 100, 2000));
    assert.ok(isFootprint(hexagon) && FOOTPRINT_KINDS.includes('polygon'));
    assert.deepEqual(footprintBounds({ ...hexagon, feather: 0 }), {
        minX: Math.min(...corners.map(c => c[0])), maxX: Math.max(...corners.map(c => c[0])),
        minZ: Math.min(...corners.map(c => c[1])), maxZ: Math.max(...corners.map(c => c[1]))
    });
});

test('changing its sides reshapes it where it stands, rather than asking for it again', () => {
    const six = { kind: 'polygon', x: 0, z: 0, radius: 1000, sides: 6, angle: Math.PI / 6 };
    const seven = { ...six, sides: 7 };
    assert.equal(polygonPoints(seven).length, 7);
    assert.ok(polygonPoints(seven).every(([x, z]) => Math.abs(Math.hypot(x, z) - 1000) < 1e-9), 'the same reach from the same middle');
    assert.notDeepEqual(polygonPoints(six), polygonPoints(seven));
    assert.deepEqual(polygonPoints({ ...six, sides: 6.4 }), polygonPoints(six), 'a count between two is the nearer whole one');
    assert.equal(polygonPoints({ ...six, sides: 500 }).length, 64, 'and no more than sixty-four, however many are asked for');
});

test('a star pulls every other corner in by its ratio', () => {
    const star = { kind: 'polygon', x: 0, z: 0, radius: 1000, sides: 5, inner: 0.4, angle: 0 };
    const corners = polygonPoints(star);
    assert.equal(corners.length, 10, 'five points and five corners between them');
    corners.forEach(([x, z], i) => assert.ok(Math.abs(Math.hypot(x, z) - (i % 2 ? 400 : 1000)) < 1e-9));
    assert.ok(inside(star, 0, 0));
    assert.equal(polygonPoints({ ...star, inner: 1 }).length, 5, 'a ratio of one pulls nothing in, and is the plain figure');
    assert.ok(outside(star, Math.cos(Math.PI / 5) * 900, Math.sin(Math.PI / 5) * 900), 'and between two points is outside it');
});

test('a figure of no reach or fewer than three sides is no region', () => {
    assert.equal(isFootprint({ kind: 'polygon', x: 0, z: 0, radius: 0, sides: 6 }), false);
    assert.equal(isFootprint({ kind: 'polygon', x: 0, z: 0, radius: 500, sides: 2 }), false);
    assert.equal(footprintWeight({ kind: 'polygon', x: 0, z: 0, radius: 500, sides: 2 }, 0, 0), 0);
    assert.deepEqual(polygonPoints({ kind: 'polygon', x: 0, z: 0, radius: 500, sides: 2 }), [], 'and has no corners to draw');
});

// --- A boundary of curves ------------------------------------------------------------

const POINTS = [[0, 0], [2000, 0], [2000, 2000], [0, 2000]];

test('a curve runs smoothly through every point it was drawn through', () => {
    const outline = flattenPath({ kind: 'path', points: POINTS, closed: true });
    assert.equal(outline.length, POINTS.length * PATH_PIECES, 'every curve in pieces, round the whole loop');
    for (const [x, z] of POINTS) {
        assert.ok(outline.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 1e-9), `through ${x},${z}`);
    }
    assert.ok(outline.some(([x, z]) => x > 2000 || z < 0), 'rounding out past the straight sides between them, as a curve does');
});

test('a curved polyline is joined straight back to its start, and a curved polygon round the loop', () => {
    const open = flattenPath({ kind: 'path', points: POINTS, closed: false });
    assert.equal(open.length, (POINTS.length - 1) * PATH_PIECES + 1);
    assert.deepEqual(open.at(-1), POINTS.at(-1), 'ending on its last point, from which it closes straight');
    const shut = { kind: 'path', points: POINTS, closed: true };
    const loose = { kind: 'path', points: POINTS, closed: false };
    assert.ok(inside(shut, 1000, 1000) && inside(loose, 1000, 1000));
    assert.ok(footprintWeight(shut, -100, 1000) > 0.9, 'the polygon bulging out past its last side, as the loop curves');
    assert.equal(footprintWeight(loose, -100, 1000), 0, 'where the polyline closes straight along it');
});

test('a curve is flattened once for as long as it is held, its control points kept', () => {
    const path = { kind: 'path', points: POINTS, closed: true };
    assert.equal(flattenPath(path), flattenPath(path), 'the same outline handed back, not worked out again');
    footprintSampler(path, DEFAULT_SIZE)(1000, 1000);
    assert.deepEqual(path.points, POINTS, 'and the points it is edited by left on it');
    assert.equal(isFootprint({ kind: 'path', points: [[0, 0], [10, 10]] }), false, 'two points are no curve round anything');
});

// --- Two regions as one ------------------------------------------------------------------

const BOX = { kind: 'rect', x: 0, z: 0, width: 4000, depth: 4000, angle: 0, corner: 0 };
const DISC = { kind: 'disc', x: 2000, z: 0, radius: 1200 };

test('a union is the larger weight, an intersection the product, a cut the first less the second', () => {
    assert.deepEqual([...COMBINE_OPS], ['union', 'intersect', 'subtract']);
    const points = [[0, 0], [1900, 0], [2900, 0], [0, 1990], [5000, 5000]];
    for (const [x, z] of points) {
        const a = footprintWeight(BOX, x, z), b = footprintWeight(DISC, x, z);
        assert.equal(footprintWeight(combineFootprints('union', BOX, DISC), x, z), Math.max(a, b));
        assert.equal(footprintWeight(combineFootprints('intersect', BOX, DISC), x, z), a * b);
        assert.equal(footprintWeight(combineFootprints('subtract', BOX, DISC), x, z), a * (1 - b));
    }
    const feathered = footprintWeight(combineFootprints('subtract', BOX, DISC), 0, 1950);
    assert.ok(feathered > 0 && feathered < 1, 'and an edge stays as soft as the softer of the two');
});

test('a combination reaches as far as its op lets it, and two that never meet intersect in nothing', () => {
    const union = footprintBounds(combineFootprints('union', BOX, DISC));
    assert.ok(union.maxX >= footprintBounds(DISC).maxX && union.minX <= footprintBounds(BOX).minX);
    assert.deepEqual(footprintBounds(combineFootprints('subtract', BOX, DISC)), footprintBounds(BOX), 'a cut reaches no further than what it cut from');
    const far = { kind: 'disc', x: 6000, z: 6000, radius: 500 };
    assert.equal(isFootprint(combineFootprints('intersect', BOX, far)), false);
    assert.equal(isFootprint(combineFootprints('join', BOX, DISC)), false, 'an op that is none of the three is no region');
});

test('combinations nest, and survive being written down', () => {
    const nested = combineFootprints('subtract', combineFootprints('union', BOX, DISC), { kind: 'ellipse', x: 0, z: 0, radiusX: 500, radiusZ: 300, angle: 0 });
    assert.equal(nested.kind, COMBINE_KIND);
    assert.ok(outside(nested, 0, 0), 'a hole cut in the middle');
    assert.ok(inside(nested, 2800, 0), 'and the disc added beside the box');
    assert.deepEqual(JSON.parse(JSON.stringify(nested)), structuredClone(nested));
    assert.equal(footprintWeight(JSON.parse(JSON.stringify(nested)), 2800, 0), 1);
});

test('a combination across a seam is cut out on both sides of it', () => {
    const edge = { kind: 'rect', x: HALF, z: 0, width: 4000, depth: 2000, angle: 0, corner: 0 };
    const hole = { kind: 'disc', x: HALF, z: 0, radius: 600 };
    const weigh = footprintSampler(combineFootprints('subtract', edge, hole), DEFAULT_SIZE);
    assert.equal(weigh(-HALF + 100, 0), 0, 'the hole carries across the seam');
    assert.equal(weigh(-HALF + 1500, 0), 1, 'and the box beyond it');
    assert.equal(weigh(HALF - 1500, 0), 1);
});

// --- The lasso's tools that draw them -------------------------------------------------

