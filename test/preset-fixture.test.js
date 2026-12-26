import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    BUILDER_ENVIRONMENTS, MODE_ENVIRONMENTS, buildEnvironment, NO_GROUPS, NO_OBJECTS,
} from '../js/environment/presets.js';
import { NOTHING_LOCKED } from '../js/environment/erase.js';

/**
 * The ground, held to the ground the source builds.
 *
 * Every other test in this phase says what a preset is and what the passes do
 * to a field. None of them would notice a copy that drew the same *kind* of
 * world a little differently - a mountain a seed apart, a band a unit wide, a
 * water line read one vertex over - because what they assert is the shape of
 * the answer rather than the answer. This holds the answer itself: each of the
 * eleven presets, built with a strip and without, recorded field by field from
 * the source at the commit `port-map.json` names, and rebuilt here.
 *
 * `test/fixtures/presets.json` is that record. To write it again, point this
 * file's `record` at the source's own module and run it there - the generator
 * is four lines of the same function - which is why the function is exported
 * shape rather than hidden inside a case:
 *
 *     node -e "import('<source>/js/environment/presets.js').then(...)"
 *
 * The rename the fixture carries is `field.runways`, which is `field.strips`
 * here. Nothing else about the record was touched.
 */
const FIXTURE = JSON.parse(
    readFileSync(fileURLToPath(new URL('./fixtures/presets.json', import.meta.url)), 'utf8'),
);

/** The sha256 of a typed array's bytes, which is how a field's arrays are recorded. */
const digest = (array) =>
    createHash('sha256')
        .update(Buffer.from(array.buffer, array.byteOffset, array.byteLength))
        .digest('hex');

/**
 * A field as a record that can be compared and read: numbers and strings as
 * they are, a typed array as its constructor, its length and the digest of its
 * bytes, an object key by key in sorted order.
 */
function record(value) {
    if (value == null) return value;
    if (ArrayBuffer.isView(value)) {
        return { typed: value.constructor.name, length: value.length, sha256: digest(value) };
    }
    if (Array.isArray(value)) return value.map(record);
    if (typeof value === 'object') {
        return Object.fromEntries(Object.keys(value).sort().map((key) => [key, record(value[key])]));
    }
    return value;
}

const ALL = [...BUILDER_ENVIRONMENTS, ...MODE_ENVIRONMENTS];
const build = (environment, options = {}) =>
    buildEnvironment(environment, { size: 4000, segments: 40, ...options });

test('the fixture was taken from the commit the port map records', () => {
    assert.equal(FIXTURE.source.readAt, '1bc64f99917eb1c00502bdcd9b78654ee46bc7e2');
    assert.equal(Object.keys(FIXTURE.fields).length, 11, 'six canvases and five a mode opens over');
    assert.deepEqual(
        Object.keys(FIXTURE.fields).sort(),
        ALL.map((environment) => environment.id).sort(),
        'and covers every preset this module holds',
    );
});

test('every preset builds the field the source built, down to the last vertex', () => {
    for (const environment of ALL) {
        const expected = FIXTURE.fields[environment.id];
        assert.deepEqual(record(build(environment)), expected.plain,
            `${environment.id} is not the ground the source builds`);
        assert.deepEqual(record(build(environment, { strip: true })), expected.withStrip,
            `${environment.id} with a strip asked for is not the ground the source builds`);
    }
});

/**
 * The three parameters this phase left open, held against the fixture.
 *
 * `buildEnvironment` takes what a group stands for, what an object is and
 * whether a placement is locked, because the modules that answer them are not
 * here yet. No preset holds a group, an object or a lock, so the stand-ins and
 * the real answers build the same ground - and that is what makes it safe to
 * record the fixture now and close the parameters later. This says it out loud,
 * by building every preset again with answers that say the opposite of the
 * stand-ins wherever they are reached.
 */
test('the three answers a later phase closes reach nothing a preset holds', () => {
    let groups = 0;
    let objects = 0;
    let locks = 0;

    for (const environment of ALL) {
        const field = build(environment, {
            expandGroups: (placements, size) => { groups++; return NO_GROUPS(placements, size); },
            isObject: (placement) => { objects++; return NO_OBJECTS(placement); },
            placementLocked: (placement) => { locks++; return NOTHING_LOCKED(placement); },
        });
        assert.deepEqual(record(field), FIXTURE.fields[environment.id].plain,
            `${environment.id} answered differently with the parameters handed in`);
    }

    assert.equal(groups, ALL.length, 'the group reading is asked once a world');
    assert.ok(objects > 0, 'every placement is asked whether it is an object');
    assert.ok(locks > 0, 'and every placement that is not a batch is asked about its lock');
});
