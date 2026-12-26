import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    BUILDER_ENVIRONMENTS, MODE_ENVIRONMENTS, buildEnvironment, environmentElements,
} from '../js/environment/presets.js';
import { expandGroups, isGroup } from '../js/templates.js';
import { isObject } from '../js/objects.js';
import { placementLocked } from '../js/outliner.js';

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
 * Why the fixture could be recorded before the three answers it rests on were
 * here, held against the real three now that they are.
 *
 * `buildEnvironment` took what a group stands for, what an object is and
 * whether a placement is locked as parameters in Phases 4 to 6, because the
 * modules that answer them arrived in Phase 7. The fixture was recorded all the
 * same, because no preset holds a group, an object or a lock - so the stand-ins
 * and the real answers build the same ground. The case above is what proves it
 * held: every preset still records exactly what the source recorded, with the
 * real three in place of the stand-ins. This one says why, which is the part a
 * digest cannot say: the real readings answer about a preset's own placements
 * exactly as the stand-ins did.
 */
test('the three answers Phase 7 closed reach nothing a preset holds', () => {
    let asked = 0;

    for (const environment of ALL) {
        for (const strip of [false, true]) {
            const placements = environmentElements(environment, strip);
            assert.deepEqual(expandGroups(placements, 4000), placements,
                `${environment.id} holds a group, so expanding changed its list`);
            for (const placement of placements) {
                assert.equal(isGroup(placement), false, `${environment.id}: ${placement.type} is a group`);
                assert.equal(isObject(placement), false, `${environment.id}: ${placement.type} is an object`);
                assert.equal(placementLocked(placement), false, `${environment.id}: ${placement.type} is locked`);
                asked++;
            }
        }
    }

    assert.ok(asked > 0, 'and there were placements to ask about');
});
