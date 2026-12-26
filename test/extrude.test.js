/**
 * Extrude - the seven shapes it draws into a region, the element that levels
 * that region and raises it, the stages a draft goes through with the one
 * button they share, and the two surfaces a lifted block has.
 *
 * The shape vocabulary itself is `test/shapes.test.js`, which came with the
 * shapes in Phase 7; what is held here is that Extrude's seven tiles are shapes
 * of it under the artwork's own names, and that a shape comes to the same
 * region whichever of the two modes draws it.
 *
 * Twelve cases of the host's own version of this file are not here. Ten drive a
 * session - the shapes drawn into a region, the one button pressed through the
 * stages, a selection lifted as it stands, the panel the stages draw and a
 * lifted extrusion accepted - and arrive with `js/build-mode.js` and
 * `js/build-panel.js` in Phases 11 and 12. Two are the airports, which
 * `test/templates.test.js` holds the layout of and whose built ground waits on
 * the same session. The case that reads the surfaces is the host's
 * `test/surfaces.test.js`, whose arithmetic half is below and whose session half
 * arrives with Phase 11.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    createField, applyElement, applyBase, getElement, isElementId, readColor, fieldX, fieldZ,
    ELEMENT_ORDER, DEFAULT_SIZE
} from '../js/environment/elements.js';
import { applyFootprintedElement, FOOTPRINT_SETTLERS } from '../js/environment/footprinted.js';
import { footprintWeight, placeFootprint } from '../js/environment/footprints.js';
import { buildEnvironment } from '../js/environment/presets.js';
import { SHAPES, shape, shapeFootprint, reshapeShape, modeTools } from '../js/shapes.js';
import { LASSO_TOOLS, lassoFootprint } from '../js/lasso.js';
import {
    EXTRUDE_TOOLS, EXTRUDE_HEADING, EXTRUDE_ROWS, EXTRUDE_ART, extrudeTool, extrudeRows, extrudeToolArt,
    extrudeToolName, DEFAULT_EXTRUDE_TOOL,
    EXTRUDE_DRAWING, EXTRUDE_EXTRUDING, EXTRUDE_SURFACES, EXTRUDE_STAGES, EXTRUDE_STAGE_ROWS,
    EXTRUDE_STAGE_ACTION, extrudeStageAction,
    EXTRUDE_SURFACES_DECLARED, EXTRUDE_BACK, TOP_WEIGHT, surfaceAt, surfaceRows
} from '../js/extrude.js';
import { buildTool, isExtrudeTool, isChoosableTool, toolRanges, BUILDER_ART } from '../js/build-tools.js';

const near = (a, b, within = 1e-4) => Math.abs(a - b) <= within;
const SIZE = DEFAULT_SIZE;

const BOX = { kind: 'rect', x: 0, z: 0, width: 2400, depth: 1600, angle: 0, corner: 0 };

// --- Seven shapes of the one vocabulary ------------------------------------------------------

test('the lasso offers all ten and Extrude seven, each a shape of the one vocabulary under its own name', () => {
    assert.deepEqual(LASSO_TOOLS.map(tool => tool.shape), SHAPES.map(each => each.id));
    assert.deepEqual(EXTRUDE_TOOLS.map(tool => [tool.id, tool.shape, tool.label]), [
        ['rectangle', 'rectangle', 'RECTANGLE'], ['circle', 'ellipse', 'CIRCLE'], ['triangle', 'triangle', 'TRIANGLE'],
        ['polygon', 'polygon', 'POLYGON'], ['star', 'star', 'STAR'], ['polyline', 'polyline', 'POLYLINE'],
        ['polycurve', 'curved-polyline', 'POLYCURVE']
    ]);
    // The plan's table: every one of Extrude's seven over a kind the lasso already draws.
    assert.deepEqual(EXTRUDE_TOOLS.map(tool => tool.kind), ['rect', 'ellipse', 'polygon', 'polygon', 'polygon', 'ring', 'path']);
    for (const tool of EXTRUDE_TOOLS) {
        assert.equal(tool.gesture, shape(tool.shape).gesture, tool.id);
        assert.equal(tool.ranges, shape(tool.shape).ranges, `${tool.id} has its shape's own fields, not a copy`);
        assert.ok(LASSO_TOOLS.some(lasso => lasso.shape === tool.shape), `${tool.id} is a shape the lasso draws too`);
    }
    assert.deepEqual(modeTools([{ id: 'x', shape: 'hexagon' }, { id: 'rectangle', label: 'BOX' }]).map(tool => tool.id), ['rectangle'],
        'a tool naming no shape the vocabulary holds is left out');
    assert.equal(extrudeTool('hexagon'), null);
});

test('a shape comes to the same region whichever mode draws it', () => {
    const drag = [{ x: 0, z: 0 }, { x: 900, z: 600 }];
    const clicks = [{ x: 0, z: 0 }, { x: 900, z: 0 }, { x: 900, z: 700 }, { x: 0, z: 700 }];
    assert.deepEqual(lassoFootprint('ellipse', drag), shapeFootprint('ellipse', drag));
    assert.deepEqual(shapeFootprint('ellipse', drag), { kind: 'ellipse', x: 450, z: 300, radiusX: 450, radiusZ: 300, angle: 0 });
    assert.deepEqual(lassoFootprint('star', drag, { numberOfPoints: 7 }), shapeFootprint('star', drag, { numberOfPoints: 7 }));
    assert.equal(shapeFootprint('star', drag, { numberOfPoints: 7 }).sides, 7);
    assert.equal(shapeFootprint('curved-polyline', clicks).closed, false, 'a polycurve runs open, as the lasso\'s curved polyline does');
    assert.equal(shapeFootprint('curved-polygon', clicks).closed, true);
    assert.equal(shapeFootprint('triangle', drag).sides, 3);
    assert.equal(shapeFootprint('hexagon', drag), null);
    assert.equal(lassoFootprint('circle', drag), null, 'the lasso offers no circle by that name');
    assert.deepEqual(reshapeShape(shapeFootprint('polygon', drag), 'polygon', { numberOfSides: 8 }).sides, 8);
    assert.equal(reshapeShape(shapeFootprint('polygon', drag), 'rectangle', {}), null, 'a region another shape drew is not reshaped');
});

/**
 * The boxes each icon is cut by are held to be boxes, and to lie inside the
 * drawing the artwork exported them from - read from the file this repository
 * ships rather than written out, so that a box lying off the panel is a blank
 * tile caught here rather than in a rendered picture, and a panel redrawn to
 * another size is caught the same way.
 */
test('Extrude\'s shapes are tiles in the artwork\'s rows, each its icon cut from the panel\'s art', () => {
    assert.equal(EXTRUDE_HEADING, 'EXTRUDE SHAPE');
    assert.equal(EXTRUDE_ART, `${BUILDER_ART}/extrude-tools.svg`);
    assert.deepEqual(extrudeRows().map(row => [row.row, row.tools.map(tool => tool.id)]), [
        ['row-shapes-1', ['rectangle', 'circle', 'triangle']],
        ['row-shapes-2', ['polygon', 'star']],
        ['row-curves', ['polyline', 'polycurve']]
    ]);
    assert.deepEqual([...EXTRUDE_ROWS], ['row-shapes-1', 'row-shapes-2', 'row-curves']);
    assert.equal(extrudeToolArt('circle'), `${EXTRUDE_ART}#svgView(viewBox(107.4,116.4,42.4,42.4))`);
    assert.equal(extrudeToolArt('hexagon'), null);
    assert.equal(extrudeToolName('polycurve'), 'Polycurve');
    assert.equal(extrudeToolName('hexagon'), '');
    const panel = readFileSync(new URL(`../${EXTRUDE_ART}`, import.meta.url), 'utf8');
    const [, across, down] = panel.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
    assert.deepEqual([across, down], ['253.11', '452'], 'the panel is the drawing the boxes were cut from');

    for (const tool of EXTRUDE_TOOLS) {
        const [x, y, w, h] = tool.art;
        assert.ok(
            x >= 0 && y >= 0 && w > 20 && h > 20 && x + w <= Number(across) && y + h <= Number(down),
            `${tool.id}'s box is on the art`
        );
    }
    const boxes = EXTRUDE_TOOLS.map(tool => tool.art.join(','));
    assert.equal(new Set(boxes).size, boxes.length, 'every tile is cut from its own square of the panel');
    assert.equal(DEFAULT_EXTRUDE_TOOL, 'rectangle');
});

// --- Extrude, the element ----------------------------------------------------------------------

test('extrude is in the registry, applied with the built things and before snow, its level settled by its footprint', () => {
    assert.equal(isElementId('extrude'), true);
    const { ranges, footprintSettles } = getElement('extrude');
    assert.deepEqual(Object.keys(ranges), ['height', 'flatten', 'topColor', 'wallColor', 'blend', 'level']);
    assert.deepEqual(ranges.blend, { kind: 'choice', values: ['tint', 'normal'], default: 'tint' });
    assert.deepEqual(ranges.height, { kind: 'scalar', low: -400, high: 1200, default: 60 });
    assert.deepEqual(ranges.flatten, { kind: 'scalar', low: 0, high: 1, default: 1 });
    assert.equal(ranges.topColor.kind, 'color');
    assert.equal(ranges.wallColor.kind, 'color');
    assert.deepEqual(footprintSettles, { level: 'mean', drawn: 'edge' });
    assert.equal(ELEMENT_ORDER[ELEMENT_ORDER.indexOf('extrude') - 1], 'town');
    assert.equal(ELEMENT_ORDER[ELEMENT_ORDER.indexOf('extrude') + 1], 'snow');
});

test('drawn without a footprint, an extrusion levels the whole field to its level and raises it', () => {
    const field = createField({ size: SIZE, segments: 20 });
    applyBase(field, { maxHeight: 300 });
    applyElement(field, { type: 'extrude', config: { level: 100, height: 40 } });
    assert.ok([...field.height].every(h => near(h, 140)), 'flat at 140');
    const half = createField({ size: SIZE, segments: 20 });
    applyBase(half, { maxHeight: 300 });
    const before = [...half.height];
    applyElement(half, { type: 'extrude', config: { level: 100, height: 0, flatten: 0.5, blend: 'normal' } });
    assert.ok([...half.height].every((h, i) => near(h, before[i] + (100 - before[i]) * 0.5, 1e-3)), 'half way to it at a flatten of a half');
    assert.ok(readColor(half, 0).every((c, k) => near(c, getElement('extrude').ranges.topColor.default[k])), 'all top');
});

test('the mean a footprint settles counts each vertex for as much of it as the region does', () => {
    const field = createField({ size: 400, segments: 4 });
    field.height.set([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250]);
    const weights = new Float32Array(field.count);
    weights[0] = 1; weights[1] = 1; weights[2] = 0.5;
    assert.ok(near(FOOTPRINT_SETTLERS.mean({ field, weights }), (10 + 20 + 30 * 0.5) / 2.5));
    assert.equal(FOOTPRINT_SETTLERS.mean({ field, weights: new Float32Array(field.count) }), null, 'a region that covers nothing settles nothing');
    const edge = FOOTPRINT_SETTLERS.edge({ field, weights });
    assert.deepEqual([...edge.edge.slice(0, 4)], [1, 1, 0.5, 0]);
    assert.notEqual(edge.edge, weights, 'a copy of the weights');
});

test('through a footprint, an extrusion is a block: flat on top at its ground\'s mean plus its height, walled at its edge, nothing outside', () => {
    const field = createField({ size: SIZE, segments: 100 });
    applyBase(field, { maxHeight: 400 });
    const before = { height: [...field.height], color: [...field.color] };
    const footprint = { ...BOX, feather: 240 };
    applyFootprintedElement(field, { type: 'extrude', config: { height: 120, blend: 'normal' }, footprint });

    let inside = [], band = 0, outside = 0, total = 0, weight = 0;
    for (let i = 0; i < field.count; i++) {
        const w = footprintWeight(footprint, fieldX(field, i), fieldZ(field, i));
        if (w > 0) { total += before.height[i] * w; weight += w; }
        if (w >= 1) inside.push(i);
        else if (w > 0) {
            band++;
            const expected = getElement('extrude').ranges.wallColor.default.map((c, k) => before.color[i * 3 + k] + (c - before.color[i * 3 + k]) * w);
            assert.ok(readColor(field, i).every((c, k) => near(c, expected[k], 1e-5)), `vertex ${i} is the wall, fading to the ground`);
        } else {
            outside++;
            assert.equal(field.height[i], before.height[i], `vertex ${i} outside moved`);
        }
    }
    const level = total / weight;
    assert.ok(inside.length > 50 && band > 10 && outside > 1000, `${inside.length} inside, ${band} in the band`);
    for (const i of inside) {
        assert.ok(near(field.height[i], level + 120, 1e-3), `vertex ${i}: ${field.height[i]} against ${level + 120}`);
        assert.ok(readColor(field, i).every((c, k) => near(c, getElement('extrude').ranges.topColor.default[k])), 'the top');
    }
});

test('an extrusion can be a pit, and erasing part of one leaves the rest at the level it had', () => {
    const pit = createField({ size: SIZE, segments: 60 });
    applyBase(pit, { maxHeight: 300 });
    const ground = [...pit.height];
    const box = { ...BOX, feather: 0 };
    let total = 0, count = 0;
    for (let i = 0; i < pit.count; i++) if (footprintWeight(box, fieldX(pit, i), fieldZ(pit, i)) >= 1) { total += ground[i]; count++; }
    applyFootprintedElement(pit, { type: 'extrude', config: { height: -150 }, footprint: box });
    const middle = (30 * 61) + 30;
    assert.ok(near(pit.height[middle], total / count - 150, 1e-3), `sunk to 150 under its ground's mean: ${pit.height[middle]}`);

    const env = { id: 'test', seed: 3, base: { maxHeight: 400, scale: 3 }, elements: [] };
    const block = { type: 'extrude', config: { height: 200 }, footprint: placeFootprint({ ...BOX, feather: 0 }) };
    const whole = buildEnvironment(env, { size: SIZE, segments: 80, elements: [block] });
    const corner = { kind: 'disc', x: 1000, z: 0, radius: 300, feather: 0 };
    const cut = buildEnvironment(env, { size: SIZE, segments: 80, elements: [block, { type: 'erase', config: {}, footprint: corner }] });
    let kept = 0;
    for (let i = 0; i < whole.count; i++) {
        const x = fieldX(whole, i), z = fieldZ(whole, i);
        if (footprintWeight(BOX, x, z) < 1 || footprintWeight(corner, x, z) > 0) continue;
        kept++;
        assert.ok(near(cut.height[i], whole.height[i], 1e-3), `vertex ${i} kept the level it had`);
    }
    assert.ok(kept > 40, `${kept} vertices of the block left`);
});

// --- The stages ----------------------------------------------------------------------------

test('the one button reads its label and whether it can be pressed off the stage', () => {
    assert.deepEqual(extrudeStageAction(EXTRUDE_DRAWING, false), { id: EXTRUDE_STAGE_ACTION, label: 'EXTRUDE', disabled: true });
    assert.deepEqual(extrudeStageAction(EXTRUDE_DRAWING, true), { id: EXTRUDE_STAGE_ACTION, label: 'EXTRUDE', disabled: false });
    assert.deepEqual(extrudeStageAction(EXTRUDE_EXTRUDING, false), { id: EXTRUDE_STAGE_ACTION, label: 'EDIT EXTRUSION', disabled: false });
    assert.deepEqual(extrudeStageAction(EXTRUDE_SURFACES), { id: EXTRUDE_STAGE_ACTION, label: 'APPLY', disabled: false });
    assert.deepEqual(extrudeStageAction('lost', true), { id: EXTRUDE_STAGE_ACTION, label: 'EXTRUDE', disabled: false });
    assert.deepEqual(Object.fromEntries(Object.entries(EXTRUDE_STAGES).map(([stage, { next }]) => [stage, next])),
        { drawing: 'extruding', extruding: 'surfaces', surfaces: 'extruding' });
    assert.deepEqual(EXTRUDE_STAGE_ROWS, { drawing: [], extruding: ['height', 'flatten'], surfaces: ['topColor', 'wallColor', 'blend'] });
});

/**
 * The tool's own declaration. What a session does with it - the stage it opens
 * at, the shapes drawn into its region and the one button pressed through them
 * - is the host's `Extrude is built, places an extrusion, and starts at drawing
 * with nothing to lift` and the eight cases after it, which arrive with
 * `js/build-mode.js` in Phase 11.
 */
test('Extrude is a tool that places an extrusion, configured through the element\'s own ranges', () => {
    const tool = buildTool('extrude');
    assert.equal(tool.element, 'extrude');
    assert.equal(tool.heading, EXTRUDE_HEADING);
    assert.equal(isExtrudeTool('extrude'), true);
    assert.equal(isExtrudeTool('lasso'), false);
    assert.equal(isChoosableTool('extrude'), true);
    assert.equal(toolRanges(tool), getElement('extrude').ranges);
});

// --- The two surfaces ------------------------------------------------------------------------

/**
 * From the host's `test/surfaces.test.js`, whose other fourteen cases drive a
 * session or read the overlay and arrive with Phases 10 and 11.
 */
test('an extrusion has two surfaces, the top where its footprint wholly covers the ground and the wall across its edge', () => {
    assert.deepEqual(EXTRUDE_SURFACES_DECLARED, { top: 'topColor', wall: 'wallColor' });
    assert.equal(TOP_WEIGHT, 1, 'the top is where the element paints the top: a weight of exactly 1');
    assert.equal(surfaceAt(1), 'top');
    assert.equal(surfaceAt(0.999), 'wall', 'short of the whole of it is the wall, as the element paints it');
    assert.equal(surfaceAt(0.02), 'wall');
    assert.equal(surfaceAt(0), null);
    assert.equal(surfaceAt(Number.NaN), null);
    assert.equal(surfaceAt(undefined), null);
    assert.deepEqual(surfaceRows('top'), ['topColor', 'blend']);
    assert.deepEqual(surfaceRows('wall'), ['wallColor', 'blend']);
    assert.deepEqual(surfaceRows(null), ['topColor', 'wallColor', 'blend'], 'nothing chosen, all three');
    assert.deepEqual(surfaceRows('side'), ['topColor', 'wallColor', 'blend']);
    assert.deepEqual(EXTRUDE_BACK, { id: 'extrude-back', label: 'BACK' });
});
