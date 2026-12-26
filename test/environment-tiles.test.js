import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createField, fieldX, fieldZ, fieldBounds, sampleHeight,
    applyBase, applyElement, createRandom,
    matchEdges, matchWater, seamBand, waterSurface,
    tileSeed, SEAM_BLEND, readColor, paint
} from '../js/environment/elements.js';

/**
 * Six cases of the host's own version of this file are not here yet, each
 * waiting on a module a later phase brings:
 *
 * - `the band a join records lights the tile as a whole pass would` reads
 *   `updateNormals`, which is the drawing layer's - Phase 13.
 * - `two settled tiles agree about the water they share` reads `animateWater`,
 *   also Phase 13. A reduced form of it is here: the two tiles are held to
 *   agree about the water itself, and what is drawn from it comes back with the
 *   drawing. The same `animateWater` reading is dropped from `a surface built
 *   without an `alone`...`, which is otherwise whole.
 * - `a footprinted placement lands at the same canvas coordinate on every
 *   tile`, `a footprint over the canvas edge is continuous across the seam
 *   between tiles` and `anything worked out from the ground is worked out on
 *   the tile it is drawn on` all build a world from a preset - Phase 4. The
 *   footprints they are drawn through come back with them.
 *
 * Two more are gone rather than waiting. `the square a tile covers is the
 * square the API says it covers` and `a world nobody placed is the square in
 * the middle` read the host's own API contract, which is not this package's;
 * what they hold about a field is held by `a field laid somewhere else covers
 * the square it was laid on`, through `fieldBounds`.
 */

const SIZE = 4000;
const SEGMENTS = 40;

/** One square of an assembly, shaped on the ground the whole assembly shares. */
function tile(x, z, base = {}) {
    const field = createField({
        size: SIZE, segments: SEGMENTS, originX: x * SIZE, originZ: z * SIZE
    });
    applyBase(field, { maxHeight: 480, scale: 3.5, ...base });
    return field;
}

/** The vertices down one side of a field, read as heights and colours. */
function edge(field, side) {
    const { stride } = field;
    const read = [];

    for (let line = 0; line < stride; line++) {
        const index = side === 'minX' ? line * stride
                    : side === 'maxX' ? line * stride + stride - 1
                    : side === 'minZ' ? line
                    : (stride - 1) * stride + line;
        read.push({ index, height: field.height[index], color: readColor(field, index) });
    }

    return read;
}

// --- A field with a place in the world ------------------------------------

test('a field laid in the middle of the world is the field it always was', () => {
    const field = createField({ size: 1000, segments: 10 });
    assert.equal(field.originX, 0);
    assert.equal(field.originZ, 0);
    assert.equal(fieldX(field, 0), -500);
    assert.equal(fieldZ(field, 0), -500);
});

test('a field laid somewhere else covers the square it was laid on', () => {
    const field = createField({ size: 1000, segments: 10, originX: 1000, originZ: -1000 });

    assert.equal(fieldX(field, 0), 500, 'the low corner is a square along');
    assert.equal(fieldZ(field, 0), -1500);
    assert.equal(fieldX(field, field.count - 1), 1500);
    assert.equal(fieldZ(field, field.count - 1), -500);

    assert.deepEqual(fieldBounds(field), { minX: 500, maxX: 1500, minZ: -1500, maxZ: -500 });
});

test('a tile answers for the ground it covers and for none of the rest', () => {
    const field = tile(1, 0);
    const inside = sampleHeight(field, SIZE, 0);

    assert.ok(inside > 0, 'the middle of the tile is ground it knows');
    assert.equal(sampleHeight(field, 0, 0), 0, 'the middle of the world is not its to answer for');
    assert.equal(sampleHeight(field, -SIZE, 0), 0);
});

// --- The ground under an assembly -----------------------------------------

// The pairs below are named by the compass rather than by the sign. The
// world's +Z is north and the card counts clockwise from it, which puts east
// on -X, so the tile at the lower x is the eastern one and the join between
// them is its maxX edge. Nothing here reads the name - a join is a join
// whichever way it is called - but a reader taking the names at their word is
// the reader who lays an assembly out mirrored.

test('the ground a tile is shaped on runs on across the join', () => {
    const east = tile(0, 0);
    const west = tile(1, 0);

    const leaving  = edge(east, 'maxX');
    const arriving = edge(west, 'minX');

    for (let line = 0; line < leaving.length; line++) {
        assert.ok(Math.abs(leaving[line].height - arriving[line].height) < 1e-3,
            `the base ground steps at row ${line} of the join`);
    }
});

test('two tiles of one world are the same world without being the same ground', () => {
    const here  = tile(0, 0);
    const there = tile(1, 0);

    const same = here.height.every((height, i) => Math.abs(height - there.height[i]) < 1e-6);
    assert.equal(same, false, 'a tile laid a square along should not be the square it was laid beside');
});

test('a tile is laid out from its own place in the grid, every time it is laid', () => {
    assert.equal(tileSeed(100, 0, 0), tileSeed(100, 0, 0));
    assert.notEqual(tileSeed(100, 0, 0), tileSeed(100, 1, 0));
    assert.notEqual(tileSeed(100, 1, 0), tileSeed(100, 0, 1));
    assert.notEqual(tileSeed(100, 0, 0), tileSeed(200, 0, 0), 'a different world is different ground');
    assert.ok(Number.isFinite(tileSeed(100, -0.5, 0.5)), 'an assembly can be centred on a join');
});

// The middle tile is the world the description always was, so a world laid as
// one square of a grid and the same world laid on its own are the same ground.
test('the middle of an assembly is the world its description asked for', () => {
    assert.equal(tileSeed(100, 0, 0), 100);
    assert.equal(tileSeed(4242, 0, 0), 4242);
});

// A grid whose seeds repeat is a world that repeats. Taking one coordinate
// against the other used to give a place and its opposite the same seed, which
// folded a world in half about its middle.
test('no two places in a grid are laid out from the same seed', () => {
    const seen = new Map();

    for (let z = -12; z <= 12; z++) {
        for (let x = -12; x <= 12; x++) {
            const seed = tileSeed(1234, x, z);
            assert.ok(!seen.has(seed),
                `${x},${z} is the same ground as ${seen.get(seed)}`);
            seen.set(seed, `${x},${z}`);
        }
    }
});

test('a place and the place opposite it are different ground', () => {
    for (const [x, z] of [[1, 1], [1, -1], [2, -2], [3, -1], [4, -4]]) {
        assert.notEqual(tileSeed(1234, x, z), tileSeed(1234, -x, -z),
            `${x},${z} should not be the ground at ${-x},${-z}`);
    }
});

test('an element drawn on a tile is drawn on the tile it was given', () => {
    const field = tile(1, 0);
    const before = Float32Array.from(field.height);

    applyElement(field, { type: 'mountain', config: { count: 6 } }, createRandom(7));

    let moved = 0;
    for (let i = 0; i < field.count; i++) {
        if (Math.abs(field.height[i] - before[i]) > 1e-3) moved++;
    }

    assert.ok(moved > 0, 'the peaks should be somewhere on the tile they were asked for');
});

// --- The seams ------------------------------------------------------------

test('matching settles what two tiles have at the vertices they share', () => {
    const east = tile(0, 0);
    const west = tile(1, 0);

    // Something drawn over each edge, so the two have a real disagreement to
    // settle rather than the base ground they already agree on.
    applyElement(east, { type: 'mountain', config: { count: 8 } }, createRandom(3));
    applyElement(west, { type: 'mountain', config: { count: 8 } }, createRandom(11));

    const before = edge(east, 'maxX').map(vertex => vertex.height);
    const settled = matchEdges([east, west]);

    assert.equal(settled, east.stride, 'every vertex down the join should be settled');

    const leaving  = edge(east, 'maxX');
    const arriving = edge(west, 'minX');

    for (let line = 0; line < leaving.length; line++) {
        assert.ok(Math.abs(leaving[line].height - arriving[line].height) < 1e-3,
            `the heights still step at row ${line}`);

        for (let c = 0; c < 3; c++) {
            assert.ok(Math.abs(leaving[line].color[c] - arriving[line].color[c]) < 1e-3,
                `the colours still change at row ${line}`);
        }
    }

    const moved = leaving.some((vertex, line) => Math.abs(vertex.height - before[line]) > 1e-6);
    assert.equal(moved, true, 'settling a disagreement should move something');
});

test('a join is eased back into the ground rather than left as a step', () => {
    const east = tile(0, 0);
    const west = tile(1, 0);
    applyElement(east, { type: 'mountain', config: { count: 8 } }, createRandom(3));
    applyElement(west, { type: 'mountain', config: { count: 8 } }, createRandom(11));

    const before = Float32Array.from(east.height);

    // The row the two disagree most about, which is the row that has the most
    // to say about how the disagreement is eased away.
    const gap = (line) => Math.abs(
        east.height[line * east.stride + east.stride - 1] - west.height[line * west.stride]
    );

    // Kept clear of the ends of the join, where a vertex is near two sides at
    // once and takes what is being eased in from both of them.
    let row = SEAM_BLEND;
    for (let line = SEAM_BLEND; line < east.stride - SEAM_BLEND; line++) {
        if (gap(line) > gap(row)) row = line;
    }
    assert.ok(gap(row) > 1, 'the two should have something to disagree about');

    matchEdges([east, west]);

    const at = (depth) => row * east.stride + (east.stride - 1 - depth);

    const seam = Math.abs(east.height[at(0)] - before[at(0)]);
    const inner = Math.abs(east.height[at(1)] - before[at(1)]);

    assert.ok(seam > 0, 'the vertex on the join should move');
    assert.ok(inner < seam, 'and the one behind it should move less');
    assert.equal(east.height[at(SEAM_BLEND)], before[at(SEAM_BLEND)],
        'past the blend the ground is left exactly as the elements drew it');
});

test('the corner four tiles meet at closes as cleanly as the edges do', () => {
    const tiles = [tile(0, 0), tile(1, 0), tile(0, 1), tile(1, 1)];
    for (const [i, field] of tiles.entries()) {
        applyElement(field, { type: 'mountain', config: { count: 8 } }, createRandom(i + 5));
    }

    const settled = matchEdges(tiles);
    assert.ok(settled > 0);

    const stride = tiles[0].stride;

    // The one place all four squares reach: the high corner of the low tile,
    // and the corresponding corner of each of the other three.
    const meeting = [
        tiles[0].height[(stride - 1) * stride + stride - 1],
        tiles[1].height[(stride - 1) * stride],
        tiles[2].height[stride - 1],
        tiles[3].height[0]
    ];

    for (const height of meeting) {
        assert.ok(Math.abs(height - meeting[0]) < 1e-3,
            'all four tiles should hold one height where they all meet');
    }
});

test('settling a join that is already settled changes nothing', () => {
    const east = tile(0, 0);
    const west = tile(1, 0);
    applyElement(east, { type: 'mountain', config: { count: 8 } }, createRandom(3));

    matchEdges([east, west]);
    const settled = Float32Array.from(east.height);

    matchEdges([east, west]);
    for (let i = 0; i < east.count; i++) {
        assert.ok(Math.abs(east.height[i] - settled[i]) < 1e-4, 'a second pass should be a no-op');
    }
});

test('tiles that do not touch have nothing to settle', () => {
    const here = tile(0, 0);
    const away = tile(4, 4);

    assert.equal(matchEdges([here, away]), 0);
    assert.equal(matchEdges([here]), 0, 'one tile is not an assembly');
    assert.equal(matchEdges([]), 0);
});

test('a colour laid over a join is settled the same way a height is', () => {
    const east = tile(0, 0);
    const west = tile(1, 0);

    const line = 3;
    paint(east, line * east.stride + east.stride - 1, [1, 0, 0]);
    paint(west, line * west.stride, [0, 0, 1]);

    matchEdges([east, west]);

    const [er, eg, eb] = readColor(east, line * east.stride + east.stride - 1);
    const [wr, wg, wb] = readColor(west, line * west.stride);

    assert.ok(Math.abs(er - wr) < 1e-3 && Math.abs(eg - wg) < 1e-3 && Math.abs(eb - wb) < 1e-3);
    assert.ok(Math.abs(er - 0.5) < 1e-3, 'the settled colour is what the two of them had');
    assert.ok(Math.abs(eb - 0.5) < 1e-3);
});

// --- The band a join moved ------------------------------------------------

/**
 * A settling pass records the vertices it moved, because the tile has to be
 * drawn again afterwards and the renderer would otherwise have to light all 201
 * by 201 vertices of it to find the three the join moved.
 */
test('a tile nothing was settled against carries no band', () => {
    const here = tile(0, 0);
    const away = tile(4, 4);

    assert.equal(here.seam, null);
    assert.equal(seamBand(here), null, 'and so has no band to read');

    matchEdges([here, away]);
    assert.equal(seamBand(here), null, 'and a pass that settled nothing records nothing');
});

test('the band covers every vertex the join moved', () => {
    const here = tile(0, 0);
    const east = tile(1, 0);

    // Peaks over each edge, so the two have a real disagreement to settle
    // rather than the base ground they already agree on.
    applyElement(here, { type: 'mountain', config: { count: 8 } }, createRandom(3));
    applyElement(east, { type: 'mountain', config: { count: 8 } }, createRandom(11));

    const height = here.height.slice();
    const color  = here.color.slice();
    matchEdges([here, east]);

    const moved = seamBand(here);
    assert.ok(moved, 'a settled tile has a band');

    let changed = 0;
    for (let i = 0; i < here.count; i++) {
        const shifted = here.height[i] !== height[i]
            || here.color[i * 3] !== color[i * 3]
            || here.color[i * 3 + 1] !== color[i * 3 + 1]
            || here.color[i * 3 + 2] !== color[i * 3 + 2];

        if (!shifted) continue;
        changed++;
        assert.equal(moved[i], 1, `vertex ${i} moved and the band does not cover it`);
    }

    assert.ok(changed > 0, 'the join should have moved something, or this proves nothing');
});

test('a tile settled on two sides carries the band of both', () => {
    const here  = tile(0, 0);
    const east  = tile(1, 0);
    const south = tile(0, 1);

    matchEdges([here, east, south]);

    const moved = seamBand(here);
    const last  = here.stride - 1;

    assert.equal(moved[last], 1, 'the corner of the eastern join');
    assert.equal(moved[last * here.stride], 1, 'the corner of the southern one');
    assert.equal(moved[0], 0, 'and nothing on the two sides nothing was laid against');

    assert.equal(seamBand(east)[0], 1, 'read the other way round from the neighbour');
    assert.equal(seamBand(south)[0], 1);
});

test('the band is the strip beside the join rather than the whole tile', () => {
    const here = tile(0, 0);
    const east = tile(1, 0);

    matchEdges([here, east]);
    const moved = seamBand(here);

    let marked = 0;
    for (let i = 0; i < here.count; i++) {
        const depth = here.stride - 1 - i % here.stride;
        if (moved[i]) marked++;
        assert.equal(moved[i], depth < SEAM_BLEND ? 1 : 0,
            `vertex ${i} is ${depth} in from the join`);
    }

    assert.equal(marked, SEAM_BLEND * here.stride);
    assert.ok(marked < here.count / 10, 'which is a strip of the tile rather than most of it');
});

// --- The water across a join ----------------------------------------------

/** One square of an assembly, flooded to a level the whole assembly shares. */
function flooded(x, z, level = 200) {
    const field = tile(x, z);
    applyElement(field, { type: 'water', config: { level } }, createRandom(tileSeed(1, x, z)));
    return field;
}

/** Where a vertex stands, as the key the settling passes agree on a place by. */
function place(x, z) {
    return `${Math.round(x * 1000) / 1000}|${Math.round(z * 1000) / 1000}`;
}

/**
 * The water two tiles share, as the vertices both of them put at one place. The
 * ground settles exactly, so what is read here is only ever the water on it.
 */
function sharedWater(here, there) {
    const first  = waterSurface(here);
    const second = waterSurface(there);

    const standing = new Map();
    for (const i of first.edge) standing.set(place(first.x[i], first.z[i]), i);

    const pairs = [];
    for (const j of second.edge) {
        const at = standing.get(place(second.x[j], second.z[j]));
        if (at === undefined) continue;
        pairs.push({ here: at, there: j });
    }

    return { first, second, pairs };
}

test('a surface records which of its vertices are on the outside of the field', () => {
    const field   = flooded(0, 0);
    const surface = waterSurface(field);

    assert.ok(surface.edge.length > 0, 'a flooded tile reaches its own edges');
    assert.ok(surface.edge.length < surface.count, 'and holds water away from them too');

    const last = field.stride - 1;
    for (let i = 0; i < surface.count; i++) {
        const index = surface.vertices[i];
        const col   = index % field.stride;
        const row   = Math.floor(index / field.stride);
        const outer = col === 0 || col === last || row === 0 || row === last;

        assert.equal(surface.edge.includes(i), outer,
            `vertex ${index} is ${outer ? 'on' : 'off'} a side of the field`);
    }
});

/**
 * The defect this is written against. The ground either side of a join meets
 * exactly and the water on it did not: `openness` counts a water vertex's four
 * neighbours and reads the one off the field as water, so the neighbour that is
 * *on* the field is a different vertex on each side of the line - and whatever
 * draws the water scales both the swell and the glint by what it works out.
 *
 * Held here on the surface rather than on what is drawn from it: every member a
 * shared place carries has to be the same member on both sides of the join. The
 * drawing's own half of this comes back in Phase 13.
 */
test('two settled tiles agree about the water they share', () => {
    const here = flooded(0, 0);
    const east = flooded(1, 0);

    assert.ok(matchEdges([here, east]) > 0, 'the ground should have settled first');

    const { first, second, pairs } = sharedWater(here, east);
    assert.ok(pairs.length > 10, 'the two should share a run of water, or this proves nothing');

    const apart = pairs.filter(pair => Math.abs(first.open[pair.here] - second.open[pair.there]) > 1e-6);
    assert.ok(apart.length > 0, 'one tile alone should disagree with its neighbour, or this settles nothing');

    assert.ok(matchWater([first, second]) > 0, 'and the water should have something to settle');

    assert.equal(first.level, second.level, 'the two share a sea');
    for (const pair of pairs) {
        assert.ok(Math.abs(first.open[pair.here] - second.open[pair.there]) < 1e-6,
            `the same water is ${first.open[pair.here]} open on one tile and ${second.open[pair.there]} on the other`);
        assert.ok(Math.abs(first.rest[pair.here] - second.rest[pair.there]) < 1e-5,
            `and rests at ${first.rest[pair.here]} against ${second.rest[pair.there]}`);
        for (let c = 0; c < 3; c++) {
            assert.ok(Math.abs(first.color[pair.here * 3 + c] - second.color[pair.there * 3 + c]) < 1e-5,
                'and is the same colour from either side');
        }
    }
});

test('the settled openness is what the tiles had between them', () => {
    const here = flooded(0, 0);
    const east = flooded(1, 0);

    matchEdges([here, east]);
    const { first, second, pairs } = sharedWater(here, east);

    const had = pairs.map(pair => (first.open[pair.here] + second.open[pair.there]) / 2);
    matchWater([first, second]);

    pairs.forEach((pair, at) => {
        assert.ok(Math.abs(first.open[pair.here] - had[at]) < 1e-6);
        assert.ok(Math.abs(second.open[pair.there] - had[at]) < 1e-6);
    });
});

test('settling water that is already settled changes nothing', () => {
    const here = flooded(0, 0);
    const east = flooded(1, 0);

    matchEdges([here, east]);
    const { first, second } = sharedWater(here, east);

    const settled = matchWater([first, second]);
    const after   = [first.open.slice(), second.open.slice()];

    assert.equal(matchWater([first, second]), settled, 'the same places are still shared');
    assert.deepEqual(first.open, after[0]);
    assert.deepEqual(second.open, after[1]);
});

test('water only one tile calls water is left where the bank put it', () => {
    const here = flooded(0, 0);
    const away = flooded(4, 4);

    const first  = waterSurface(here);
    const before = first.open.slice();

    assert.equal(matchWater([first, waterSurface(away)]), 0, 'tiles that do not touch share nothing');
    assert.deepEqual(first.open, before, 'so nothing was averaged against dry ground');

    assert.equal(matchWater([first]), 0, 'one surface is not an assembly');
    assert.equal(matchWater([]), 0);
    assert.equal(matchWater([first, null]), 0, 'and a dry neighbour settles nothing');
});

/**
 * The surface `docs/api.md` invites a host to build: every documented member of
 * one and no `alone`, which is the member only `waterSurface` fills in. Shaped
 * off a real surface so it stands at the same places, since a surface sharing
 * nothing would be passed over by the group check whether the guard held or not.
 */
function builtByHand(surface) {
    return {
        level:    surface.level,
        count:    surface.count,
        vertices: Int32Array.from(surface.vertices),
        x:        Float32Array.from(surface.x),
        z:        Float32Array.from(surface.z),
        rest:     Float32Array.from(surface.rest),
        color:    Float32Array.from(surface.color),
        open:     Float32Array.from(surface.open),
        edge:     Int32Array.from(surface.edge)
    };
}

/**
 * The fifth of the guards above. A surface with no `alone` would be settled
 * *from* a member that is not there, and the two ways that goes wrong are why
 * both halves of this are asserted. Drop `&& surface.alone` from the filter and
 * `surface.alone[i]` reads off `undefined` and throws at the first shared place,
 * which is loud. Keep the filter open but read the member tolerantly - the
 * obvious repair for that throw - and the group total comes out NaN instead,
 * every tile at the place settles on a NaN `open`, and because what draws the
 * water multiplies both the swell and the glint by `open` the NaN would land in
 * the vertex positions and the mesh would corrupt silently. So what this reads
 * is the real surfaces handed in alongside, not the hand-built one: the count
 * they settle, the values they settle on, and that both are still numbers
 * afterwards.
 */
test('a surface built without an `alone` is passed over rather than settled from', () => {
    const here = flooded(0, 0);
    const east = flooded(1, 0);

    matchEdges([here, east]);

    const { first, second, pairs } = sharedWater(here, east);
    assert.ok(pairs.length > 10, 'the two should share a run of water, or this proves nothing');

    const byHand = builtByHand(second);
    const unread = byHand.open.slice();
    assert.ok(!('alone' in byHand), 'the surface under test is the one the host left an `alone` off');
    assert.ok(byHand.edge.length > 0, 'and it reaches the join, so the guard is the only thing holding it out');

    // What the pair settles between themselves, read off surfaces of the same
    // shape rather than inferred from the pass being idempotent.
    const without = sharedWater(here, east);
    const settled = matchWater([without.first, without.second]);
    assert.ok(settled > 0, 'the two have water to settle in the first place');

    assert.equal(matchWater([first, second, byHand]), settled,
        'the hand-built surface neither adds a place to settle nor takes one away');
    assert.deepEqual(first.open, without.first.open, 'and the pair settles on what it settles on without it');
    assert.deepEqual(second.open, without.second.open);

    for (const pair of pairs) {
        assert.ok(Number.isFinite(first.open[pair.here]),
            `the shared place at ${first.x[pair.here]}, ${first.z[pair.here]} keeps a finite openness`);
        assert.ok(Number.isFinite(second.open[pair.there]));
        assert.ok(Number.isFinite(first.rest[pair.here]),
            'so the swell it will be drawn with is a height rather than a NaN');
        assert.ok(Number.isFinite(second.rest[pair.there]));
    }

    assert.deepEqual(byHand.open, unread,
        'nothing was written into the surface that was passed over either');
});

test('the corner four tiles meet at settles its water against all four', () => {
    const tiles = [flooded(0, 0), flooded(1, 0), flooded(0, 1), flooded(1, 1)];
    matchEdges(tiles);

    const surfaces = tiles.map(field => waterSurface(field));
    assert.ok(matchWater(surfaces) > 0);

    const standing = new Map();
    for (const surface of surfaces) {
        for (const i of surface.edge) {
            const at = place(surface.x[i], surface.z[i]);
            if (!standing.has(at)) standing.set(at, []);
            standing.get(at).push(surface.open[i]);
        }
    }

    let corners = 0;
    for (const held of standing.values()) {
        if (held.length < 2) continue;
        if (held.length === 4) corners++;
        for (const open of held) {
            assert.ok(Math.abs(open - held[0]) < 1e-6, 'every tile at a place agrees about it');
        }
    }

    assert.ok(corners > 0, 'the middle of a four-tile block is a place all four reach');
});

/**
 * A world is not settled once: it is laid a tile at a time, and a tile already
 * laid has its surface read off its field again whenever a join moves its
 * ground. That read puts back the openness that tile alone works out - at every
 * join the tile is on, not only at the join with the tile just laid - so a
 * laying pass has to settle the water of every tile the redraw reached and of
 * every tile those meet.
 *
 * `Terrain.addTile` is the renderer's half of that and needs a browser; the
 * order it runs in is the half that matters here, and that order is pure. Laid
 * nearest-first over a three by three, no place two tiles both call water
 * should be left with the two of them disagreeing about it.
 */
test('a block laid a tile at a time leaves no join unsettled', () => {
    const laid = new Map();
    const at = (x, z) => `${x},${z}`;

    const touching = (x, z) => {
        const found = [];
        for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dz === 0) continue;
                const near = laid.get(at(x + dx, z + dz));
                if (near) found.push(near);
            }
        }
        return found;
    };

    // Nearest the middle first, which is the order the ground is drawn in.
    const places = [];
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) places.push({ x, z });
    places.sort((a, b) => (a.x ** 2 + a.z ** 2) - (b.x ** 2 + b.z ** 2));

    for (const place of places) {
        const field = flooded(place.x, place.z);
        const near  = touching(place.x, place.z);
        const settled = near.length > 0 && matchEdges([field, ...near.map(t => t.field)]) > 0 ? near : [];

        const tile = { place, field, water: waterSurface(field) };
        laid.set(at(place.x, place.z), tile);

        // `redrawTile`: the ground moved, so the surface is read off it again -
        // and the openness one tile alone works out comes back with it.
        for (const neighbour of settled) neighbour.water = waterSurface(neighbour.field);
        if (settled.length === 0) continue;

        // `Terrain.waterAssembly`: the tiles this join rebuilt, and every tile
        // touching one of them.
        const assembly = new Set([tile, ...settled]);
        for (const one of [tile, ...settled]) {
            for (const other of touching(one.place.x, one.place.z)) assembly.add(other);
        }

        matchWater([...assembly].map(one => one.water));
    }

    const read = tiles => {
        const standing = new Map();
        for (const [open, surface] of tiles) {
            for (const i of surface.edge) {
                const key = place(surface.x[i], surface.z[i]);
                if (!standing.has(key)) standing.set(key, []);
                standing.get(key).push(open(surface, i));
            }
        }

        let shared = 0, worst = 0;
        for (const held of standing.values()) {
            if (held.length < 2) continue;
            shared++;
            worst = Math.max(worst, Math.max(...held) - Math.min(...held));
        }
        return { shared, worst };
    };

    const open = (surface, i) => surface.open[i];
    const drawnTiles = [...laid.values()].map(one => [open, one.water]);
    const asDrawn = read(drawnTiles);

    assert.ok(asDrawn.shared > 0, 'the block should share water across its joins, or this proves nothing');
    assert.ok(asDrawn.worst < 1e-6,
        `a join was left with the two tiles ${asDrawn.worst} apart on how open their water is`);

    // And the reading has teeth: what one tile alone makes of the same places
    // is what the laying pass had to settle.
    const alone = read([...laid.values()].map(one => [open, waterSurface(one.field)]));
    assert.equal(alone.shared, asDrawn.shared, 'the same places are shared either way');
    assert.ok(alone.worst > 1e-6,
        'one tile alone should disagree with its neighbour, or the settling is settling nothing');

    // Agreeing is half of it. The value they agree on has to be the one the
    // nine surfaces make of the place between them, and a laying pass settles
    // a place more than once: a tile laid later moves a neighbour's ground, the
    // neighbour's surface is read off it again, and the join is settled a
    // second time. Settling from what an earlier pass already settled weights
    // whichever tile was laid first, so the shoreline would read differently
    // depending on which way a player came into it.
    const whole = [...laid.values()].map(one => waterSurface(one.field));
    assert.ok(matchWater(whole) > 0, 'the nine fresh surfaces share water too');

    const standingAt = surfaces => {
        const found = new Map();
        for (const surface of surfaces) {
            for (const i of surface.edge) {
                const key = place(surface.x[i], surface.z[i]);
                if (!found.has(key)) found.set(key, []);
                found.get(key).push(surface.open[i]);
            }
        }
        return found;
    };

    const laidAt  = standingAt([...laid.values()].map(one => one.water));
    const wholeAt = standingAt(whole);

    let drift  = 0;
    let agreed = 0;
    for (const [key, held] of wholeAt) {
        if (held.length < 2) continue;
        agreed++;
        drift = Math.max(drift, Math.abs(laidAt.get(key)[0] - held[0]));
    }

    assert.equal(agreed, asDrawn.shared, 'over the same shared places either way');
    assert.ok(drift < 1e-6,
        `a place the block laid settled ${drift} away from what its nine surfaces make of it`);
});
