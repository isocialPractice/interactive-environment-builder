/**
 * The joins between the tiles a world is laid on, read rather than imported.
 *
 * `js/terrain.js` names `three` and so cannot be constructed here - `npm test`
 * runs with nothing installed, which is what the README promises - and what it
 * does that is worth pinning is an ordering and a completeness, both of which
 * are invisible from outside. A tile settled after its mesh was built draws the
 * unsettled ground and never corrects it. A tile settled against four
 * neighbours rather than eight leaves the corners of its own ground open. A
 * surface recorded before a join is resting on ground that has since moved.
 *
 * `matchEdges` itself is pure and is tested in `test/environment-tiles.test.js`;
 * the neighbour list is pure and is tested in `test/world-tiles.test.js`; the
 * normals band is tested in `test/terrain-normals.test.js`. What is here is the
 * one piece between them that a renderer is required to hold.
 *
 * Every claim was written against this module in the game it was lifted from,
 * and lived in that game's own page test. The module is this package's now, so
 * the readings are too: a game that switched to the package would otherwise
 * have deleted the module and the only thing holding it in one commit.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { OBJECT_REACH } from '../js/objects.js';

const terrainSource = readFileSync(fileURLToPath(new URL('../js/terrain.js', import.meta.url)), 'utf8');

/**
 * One named function's body, cut at the brace that closes it.
 *
 * Every assertion below reads a span of this slice rather than of the whole
 * file: a span free to reach the end of the file passes the day the text it
 * looks for is written a second time below the function it was anchored on. A
 * span bounded with `[^}]*?` is not usable, because these functions open a
 * brace of their own before the line being looked for, so a span stopped at the
 * first `}` never reaches the assertion at all. Counting the braces gets the
 * same guarantee from a body that has some in it.
 */
function functionBody(source, name) {
    const opened = source.search(new RegExp(`function ${name}\\(`));
    if (opened < 0) return null;
    return bodyFrom(source, opened);
}

/**
 * The same, for a class method, which is a name and its arguments at the head
 * of a line rather than a `function` keyword. A method may be `async`, which is
 * still the method its name says.
 */
function methodBody(source, name) {
    const opened = source.search(new RegExp(`^\\s+(?:async\\s+)?${name}\\([^)]*\\)\\s*\\{`, 'm'));
    if (opened < 0) return null;
    return bodyFrom(source, opened);
}

function bodyFrom(source, opened) {
    const from = source.indexOf('{', opened);
    if (from < 0) return null;

    let depth = 0;
    for (let at = from; at < source.length; at += 1) {
        if (source[at] === '{') depth += 1;
        if (source[at] === '}') {
            depth -= 1;
            if (depth === 0) return source.slice(from, at + 1);
        }
    }

    return null;
}

/**
 * The reassembly this pins: `matchEdges` was once reached from one caller
 * alone, so a host assembling its own world got settled joins and a host
 * drawing one with this class did not. The base ground hides it, because it is
 * noise read at world coordinates and runs on across a join whatever tile draws
 * it - what does not run on is anything an element added, which is placed from
 * a per-tile seed.
 */
test('a tile is settled against its neighbours before it is drawn, not after', () => {
    const added = methodBody(terrainSource, 'addTile');
    assert.ok(added, 'js/terrain.js should lay one tile in a method of its own');

    const settled = added.search(/this\.joinTile\(/);
    const drawn   = added.search(/buildMesh\(/);

    assert.ok(settled >= 0, 'and settle the field it generated against the tiles already beside it');
    assert.ok(drawn >= 0, 'and build the mesh it adds to the scene');
    assert.ok(settled < drawn,
        'the join has to come first: a mesh built from unsettled ground is the join on screen, '
      + 'and nothing draws that tile again');

    assert.match(added, /redrawTile\(/,
        'and the neighbours whose own ground the join moved have to be drawn again');
});

test('every neighbour is handed over in one pass rather than one at a time', () => {
    const join = methodBody(terrainSource, 'joinTile');
    assert.ok(join, 'js/terrain.js should settle a field in a method of its own');

    assert.match(join, /tilesTouching\(index\)/,
        'against every tile that can share a vertex with it, which is eight rather than four');
    assert.match(join, /matchEdges\(\[field, \.\.\.touching\.map\(tile => tile\.field\)\]\)/,
        'in a single call carrying all of them, because a vertex four tiles reach has to be '
      + 'settled against all four at once or it closes against neither');

    assert.equal(join.match(/matchEdges\(/g).length, 1,
        'one call, or a corner is settled twice against two tiles and agrees with neither');
});

/**
 * The water is recorded off the finished field - resting heights, colours, and
 * which vertices lie under the level - so a surface recorded before a join is
 * resting on ground that has since moved. This is the half of a redraw that is
 * easy to leave out, because the land looks right without it.
 */
test('a tile drawn again records its water again, over the ground that moved', () => {
    const redraw = functionBody(terrainSource, 'redrawTile');
    assert.ok(redraw, 'js/terrain.js should draw a settled tile again in a function of its own');

    assert.match(redraw, /tile\.water\s*=\s*waterSurface\(field\)/,
        'the surface is read off the field as it now stands rather than kept');
    assert.match(redraw, /tile\.watered\s*=\s*false/,
        'and the tile is marked unwatered, or a paused world leaves the old surface '
      + 'over the new ground');
    assert.match(redraw, /relightSeam\(mesh\.geometry, field\)/,
        'and the normals are worked out again, or the moved ground is lit as the ground it was');
});

/**
 * And worked out over the strip that moved. `computeVertexNormals` walks all 201
 * by 201 vertices of a tile, which measured 26.7ms of one `addTile`'s 61ms
 * across eight neighbours - most of what writing into the geometry rather than
 * rebuilding it was there to save, spent lighting ground that did not move.
 */
test('the ground a join moved is lit over the strip it moved, not over the whole tile', () => {
    const relight = functionBody(terrainSource, 'relightSeam');
    assert.ok(relight, 'js/terrain.js should light a settled tile in a function of its own');

    assert.match(relight, /seamBand\(field\)/,
        'the strip is the band the join eased its correction into, which the field records');
    assert.match(relight, /updateNormals\(/,
        'and that band is the only part of the mesh worked out again');
    assert.match(relight, /computeVertexNormals\(\)/,
        'with the whole plane left as the answer for a tile carrying no band');
});

/**
 * And the water over the tiles that redraw just touched. `redrawTile` reads a
 * surface off its field again, which puts back the openness that one tile alone
 * works out - at every join the tile is on, not only the join with the tile just
 * laid. So the settling that follows has to reach wider than the tiles the join
 * moved, or a neighbour redrawn here is left unsettled against the tiles further
 * out, whose joins were settled on a frame that is over.
 *
 * Measured in a browser on 10.28.2026 across two worlds: with this, every vertex
 * two tiles both call water agrees to 0; with each surface put back to what one
 * tile alone makes of it, the two disagree by up to 0.29 of the shoreline fade,
 * which `animateWater` scales both the swell and the glint by.
 */
test('the water is settled after the ground, over every tile the join rebuilt', () => {
    const added = methodBody(terrainSource, 'addTile');
    assert.ok(added, 'js/terrain.js should lay one tile in a method of its own');

    const redrawn = added.search(/redrawTile\(/);
    const watered = added.search(/matchWater\(/);

    assert.ok(watered >= 0, 'the water either side of a join has to be settled too');
    assert.ok(redrawn < watered,
        'and after the neighbours are drawn again, or the redraw puts back the openness '
      + 'one tile alone works out and the settling is undone by the frame that did it');

    assert.match(added, /this\.waterAssembly\(\[tile, \.\.\.settled\]\)/,
        'over the assembly a join can have unsettled rather than over the two tiles either side');
    assert.match(added, /matchWater\(assembly\.map\(/,
        'which is the surface of each of them');

    const assembly = methodBody(terrainSource, 'waterAssembly');
    assert.ok(assembly, 'js/terrain.js should work that assembly out in a method of its own');

    assert.match(assembly, /tilesTouching\(tile\.index\)/,
        'which is every tile touching one handed over, because a neighbour redrawn here '
      + 'also meets the tiles further out');
});

/**
 * And every tile that settling reached is written again. The assembly is wider
 * than the redraws by design, so `matchWater` moves the openness of tiles
 * `redrawTile` never touched - and those are still marked watered. `updateWater`
 * returns early on a watered tile when `dt` is 0, which is every frame behind a
 * title screen, a pause, a settings panel or the builder, and the ground is
 * still laid a tile a frame on all of them.
 *
 * Simulated over a three-by-three block of flooded tiles: 12 settlings move the
 * openness of a tile already marked watered, and the water as drawn on a paused
 * frame is left disagreeing across its joins by up to 0.125 of the shoreline
 * fade - the defect `matchWater` is there to close, still on screen until the
 * world runs again. Marking the assembly unwatered takes it to 0.
 */
test('a tile the water settling reached is drawn again, paused or running', () => {
    const added = methodBody(terrainSource, 'addTile');
    assert.ok(added, 'js/terrain.js should lay one tile in a method of its own');

    assert.match(added, /for \(const each of assembly\) each\.watered = false/,
        'every tile in the assembly comes off watered, or a paused world keeps drawing '
      + 'the openness each of them worked out alone');

    const settling = added.search(/matchWater\(/);
    const unwatered = added.search(/each\.watered = false/);
    assert.ok(settling < unwatered,
        'and it comes off after the settling rather than before it');
});

/**
 * A strip is a place in the world rather than ground that repeats across it, so
 * it is laid on the middle tile alone - and a placed template is a strip too. A
 * description handed whole to every tile would cut a strip into all nine.
 */
test('a placed template comes off every tile but the middle one, as a strip does', () => {
    assert.match(
        terrainSource,
        /return home \? elements : elements\.filter\(placement => placement\.type !== 'runway' && !isGroup\(placement\)\);/,
        'js/terrain.js should keep both off every tile but the home one',
    );
});

/**
 * How far an object reaches past an edge has one home, read by the tiles this
 * class lays and by any assembly a host builds beside them. Two copies would be
 * two answers to the same question at a join.
 */
test('the reach an object has past an edge is read rather than written twice', () => {
    assert.equal(OBJECT_REACH, 300);
    assert.match(terrainSource, /import \{ standingObjects, obstacleTop, OBJECT_REACH \} from '\.\/objects\.js';/,
        'js/terrain.js should take the reach from the module that declares it');
    assert.doesNotMatch(terrainSource, /const OBJECT_REACH\s*=/, 'and hold no second copy of it');
});
