/**
 * The outliner's three fields - a placement's own name, and whether it is
 * hidden or locked.
 *
 * Sixteen of the source's twenty-nine cases are not here yet, each waiting on a
 * module a later phase brings:
 *
 * - the five under `Writing them through the session` write a field through the
 *   builder's own session, and four of the seven under `What a hidden or a
 *   locked placement is out of` read what a hidden or a locked placement is out
 *   of on the canvas, which is `js/build-mode.js`, `js/build-select.js` and
 *   `js/build-camera.js` - the phases that bring build mode and selection;
 * - the six under `The dock's section` draw the outliner's own rows, which is
 *   `js/build-panel.js` - the phase that brings the panel.
 *
 * The one that drew its world through the session and read it back off a file
 * is here, written against a world the way `test/environment-file.test.js`
 * writes one: the session is what the source had to hand, and what the case is
 * about is the three fields making the round trip.
 *
 * The thirteen here are the whole of what the file says about the fields
 * themselves, about what a lock does to a cut, and about the file and the
 * schema.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    cleanPlacementName, placementName, placementNamed, placementHidden, placementLocked,
    placementPickable, withPlacementField, PLACEMENT_NAME_LIMIT
} from '../js/outliner.js';
import { resolveErasures } from '../js/environment/erase.js';
import { erasedObjects, placeObject } from '../js/objects.js';
import { prefabsIn } from '../js/prefabs.js';
import { getEnvironment, environmentElements } from '../js/environment/presets.js';
import { fileRow, readEnvironmentDocument, environmentDocument, environmentText } from '../js/environment-file.js';

const SIZE = 16000;
const schema = JSON.parse(readFileSync(new URL('../schemas/environment.schema.json', import.meta.url), 'utf8'));

/** A building from the catalogue, to stand an object up with. */
const PREFAB = prefabsIn('residential')[0].id;

/** An erase of everything over the middle of the canvas. */
const BATCH = {
    type: 'erase',
    config: { target: 'all', strength: 1 },
    footprint: { kind: 'disc', x: 0, z: 0, radius: 2000 }
};

/**
 * A world as the builder keeps one, with `count` mountains committed on it.
 *
 * The source builds this through the builder's own session, which is not here
 * yet. What the cases below need of it is a world with placements in it that
 * the document writer takes, which is the shape `builtWorld` hands back here
 * and `sessionWorld` hands back there.
 */
function built(count = 2, base = 'highlands') {
    return {
        environment: base,
        placements: Array.from({ length: count }, (_, at) => ({
            type: 'mountain',
            config: { count: 1, at: [at * 3000 - 3000, 0], height: [300, 700] },
            seed: 301794027 + at
        })),
        world: environmentElements(getEnvironment(base))
            .filter(placement => placement.type !== 'runway')
            .map((placement, at) => fileRow(placement.type, at, placement.config ?? {}))
    };
}

// --- The three fields -------------------------------------------------------------------

test('a name is trimmed, collapsed and held to its length, and anything that is not one is no name', () => {
    assert.equal(cleanPlacementName('  North   Peak  '), 'North Peak');
    assert.equal(cleanPlacementName(''), '');
    assert.equal(cleanPlacementName('   '), '');
    assert.equal(cleanPlacementName(null), '');
    assert.equal(cleanPlacementName(7), '');
    assert.equal(cleanPlacementName('x'.repeat(PLACEMENT_NAME_LIMIT + 10)).length, PLACEMENT_NAME_LIMIT);
});

test('a placement shows its own name, or what it is called in its place', () => {
    assert.equal(placementName({ type: 'mountain', name: 'North Peak' }), 'North Peak');
    assert.equal(placementName({ type: 'mountain' }), '');
    assert.equal(placementNamed({ type: 'mountain' }, 'MOUNTAIN'), 'MOUNTAIN');
    assert.equal(placementNamed({ type: 'mountain', name: 'North Peak' }, 'MOUNTAIN'), 'North Peak');
});

test('either box is read as set only when it is true, so nothing else in a placement turns one on', () => {
    for (const read of [placementHidden, placementLocked]) {
        const field = read === placementHidden ? 'hidden' : 'locked';
        assert.equal(read({ type: 'mountain', [field]: true }), true);
        assert.equal(read({ type: 'mountain', [field]: false }), false);
        assert.equal(read({ type: 'mountain', [field]: 1 }), false, 'a one is not a true');
        assert.equal(read({ type: 'mountain' }), false);
        assert.equal(read(null), false);
    }
});

test('a placement is pickable until it is hidden or locked', () => {
    assert.equal(placementPickable({ type: 'mountain' }), true);
    assert.equal(placementPickable({ type: 'mountain', hidden: true }), false);
    assert.equal(placementPickable({ type: 'mountain', locked: true }), false);
});

/**
 * A field turned off is written by leaving it out rather than by writing false,
 * so a placement nobody has touched and one turned back are the one
 * description - and a file carries only what was actually set.
 */
test('a field set to nothing is deleted rather than written false', () => {
    const plain = { type: 'mountain', config: {} };
    assert.deepEqual(withPlacementField(plain, 'hidden', true), { type: 'mountain', config: {}, hidden: true });
    assert.deepEqual(withPlacementField({ ...plain, hidden: true }, 'hidden', false), plain);
    assert.deepEqual(withPlacementField({ ...plain, locked: true }, 'locked', false), plain);
    assert.deepEqual(withPlacementField({ ...plain, name: 'North Peak' }, 'name', '   '), plain);
    assert.deepEqual(withPlacementField(plain, 'name', ' North  Peak '), { ...plain, name: 'North Peak' });
    assert.deepEqual(withPlacementField(plain, 'whatever', true), plain, 'and a field that is none of the three writes nothing');
});

test('a field is written as a copy, so the placement handed in is not touched', () => {
    const plain = { type: 'mountain', config: {} };
    const written = withPlacementField(plain, 'hidden', true);
    assert.notEqual(written, plain);
    assert.equal(placementHidden(plain), false);
});

// --- What a locked placement is out of ----------------------------------------------------

/**
 * The lock is read when the ground is composited rather than when the stroke
 * was laid, because a batch is a region and only finds out what it covers then
 * - so a lock lifts the cut a batch was making, and unlocking puts it back.
 * That is what makes a lock reversible.
 */
test('a locked placement takes no cut, however many erase batches reach it', () => {
    const mountain = { type: 'mountain', config: { at: [0, 0] }, seed: 1 };

    const cut = resolveErasures([mountain, BATCH]);
    assert.equal(cut.length, 1, 'the batch itself is taken out of the list');
    assert.equal(cut[0].cut.length, 1, 'and the mountain carries what it took');

    const locked = resolveErasures([{ ...mountain, locked: true }, BATCH]);
    assert.equal(locked.length, 1);
    assert.equal('cut' in locked[0], false, 'the lock lifted it');
    assert.equal(locked[0].locked, true, 'and the placement is otherwise exactly as it was');
});

test('a locked object is not taken by an erase batch either', () => {
    const object = placeObject(PREFAB, [0, 0]);

    assert.deepEqual([...erasedObjects([object, BATCH], SIZE)], [0]);
    assert.deepEqual([...erasedObjects([{ ...object, locked: true }, BATCH], SIZE)], []);
});

test('hiding a placement does not stop an erase reaching it, which is the lock\'s job and not hiding\'s', () => {
    const mountain = { type: 'mountain', config: { at: [0, 0] }, seed: 1, hidden: true };
    assert.equal(resolveErasures([mountain, BATCH])[0].cut.length, 1);
});

// --- The file and the schema ----------------------------------------------------------------

test('the three fields are written into a file and read back from one', () => {
    const world = built(2);
    world.placements[0] = withPlacementField(
        withPlacementField(world.placements[0], 'name', 'North Peak'), 'hidden', true
    );
    world.placements[1] = withPlacementField(world.placements[1], 'locked', true);

    const document = environmentDocument(world, { name: 'Sample Valley' });
    assert.equal(document.placements[0].name, 'North Peak');
    assert.equal(document.placements[0].hidden, true);
    assert.equal(document.placements[1].locked, true);
    assert.equal('hidden' in document.placements[1], false, 'and nothing is written for a box left off');

    const read = readEnvironmentDocument(environmentText(document));
    assert.equal(read.ok, true, read.problems[0]);
    assert.deepEqual(read.world.placements, document.placements, 'every field back as it went');
});

test('a file naming a placement badly is refused, and told which placement and which field', () => {
    const world = built(1);
    const broken = [
        [placement => { placement.name = 7; }, /^placements\[0\]: name is not text/],
        [placement => { placement.name = 'x'.repeat(PLACEMENT_NAME_LIMIT + 1); }, new RegExp(`^placements\\[0\\]: name is longer than ${PLACEMENT_NAME_LIMIT} characters`)],
        [placement => { placement.hidden = false; }, /^placements\[0\]: hidden is true or is left out/],
        [placement => { placement.locked = 'yes'; }, /^placements\[0\]: locked is true or is left out/]
    ];

    for (const [breakIt, expected] of broken) {
        const document = environmentDocument(world, { name: 'Sample Valley' });
        breakIt(document.placements[0]);
        const read = readEnvironmentDocument(environmentText(document));
        assert.equal(read.ok, false, `${expected} should have been refused`);
        assert.match(read.problems[0], expected);
    }
});

test('a name that is nothing but space is read as no name rather than refusing the file', () => {
    const document = environmentDocument(built(1), { name: 'Sample Valley' });
    document.placements[0].name = '   ';
    const read = readEnvironmentDocument(environmentText(document));

    assert.equal(read.ok, true, read.problems[0]);
    assert.equal('name' in read.world.placements[0], false);
});

test('the schema names the three fields and the same name length as the module', () => {
    const placement = schema.$defs.placement.properties;
    assert.equal(placement.name.type, 'string');
    assert.equal(placement.name.maxLength, PLACEMENT_NAME_LIMIT);
    assert.equal(placement.name.minLength, 1, 'an empty name is written by leaving the field out');
    assert.equal(placement.hidden.const, true);
    assert.equal(placement.locked.const, true);
});
