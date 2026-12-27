/**
 * The part of a world file a game's own tool keeps what it makes in - D10.
 *
 * Four rules, and every one of them is here: nothing in it is ever run, a
 * reader that does not know a name keeps that name's data and writes it back,
 * a file that holds none is written exactly as before, and one that does is
 * written as the newer version.
 *
 * The fourth is the one worth reading twice. A reader from before this phase
 * refuses a field it does not know - which is why a tool that wanted to keep
 * something could not be written at all - so a file carrying `host` has to say
 * it is newer, or that older reader would call a perfectly good world broken.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    HOST_FIELD, HOST_DATA_VERSION, HOST_DATA_DEPTH, isHostName, hostNameOf, isHostValue,
    readHostData, copyHostData, hostDataOf, withHostData, hasHostData, worldVersion, hostPlacements
} from '../js/host-data.js';
import {
    environmentDocument, environmentText, readEnvironmentDocument,
    ENVIRONMENT_VERSION, ENVIRONMENT_BASE_VERSION, DOCUMENT_FIELDS
} from '../js/environment-file.js';

const schema = JSON.parse(readFileSync(new URL('../schemas/environment.schema.json', import.meta.url), 'utf8'));

/** A world with nothing of a game's own in it: one thing standing on highlands. */
const THING = Object.freeze({
    type: 'object',
    prefab: 'demo:thing',
    recipe: { parts: [{ shape: 'box', size: [1, 2, 1], at: [0, 1, 0], color: 0xb4b4b4 }] },
    config: { at: [10, 20], heading: 0, scale: 1 }
});

const plainWorld = () => ({ environment: 'highlands', placements: [structuredClone(THING)], world: [] });

/** The same world with a game's data on it, and on the thing. */
function withData() {
    const world = plainWorld();
    world.placements[0] = { ...world.placements[0], [HOST_FIELD]: { demo: { kind: 'tall' } } };
    return { ...world, [HOST_FIELD]: { demo: { meetingPoint: [120, -40] } } };
}

const saved = (world) => readEnvironmentDocument(environmentText(environmentDocument(world, {})));

// --- A name, and a value ---------------------------------------------------------------

test('a name is a game\'s own, in the words a mode type\'s host part is in', () => {
    for (const name of ['demo', 'acme', 'northwind-traders', 'a', 'app2']) {
        assert.equal(isHostName(name), true, `${name} should be a name`);
    }
    for (const name of ['Demo', 'demo:flag', 'demo flag', '', '2app', null, 7, '-demo']) {
        assert.equal(isHostName(name), false, `${JSON.stringify(name)} should not be a name`);
    }

    // A tool's id is filed under the half before the colon, so a game's tools
    // and a game's data are under one name.
    assert.equal(hostNameOf('demo:flag'), 'demo');
    assert.equal(hostNameOf('demo:fence'), 'demo');
    assert.equal(hostNameOf('plane'), 'plane', 'a plain id is its own name');
    assert.equal(hostNameOf('Bad:Name'), null);
});

test('a value is plain data, and nothing a reader could run', () => {
    for (const value of [null, true, 0, -1.5, 'text', [], {}, { a: [1, { b: 'c' }] }, [[[1]]]]) {
        assert.equal(isHostValue(value), true, `${JSON.stringify(value)} should be plain data`);
    }
    // Nothing that comes out of a JSON reader is any of these, so a value that
    // is one is a value no file could have carried and none can carry back.
    for (const [what, value] of [
        ['a function', () => {}],
        ['a method', { run() {} }],
        ['undefined', undefined],
        ['an undefined inside', { a: undefined }],
        ['a date', new Date()],
        ['a map', new Map()],
        ['a set', new Set([1])],
        ['a symbol', Symbol('x')],
        ['an infinity', Infinity],
        ['a not-a-number', NaN],
        ['a class instance', new (class Thing { constructor() { this.a = 1; } })()]
    ]) {
        assert.equal(isHostValue(value), false, `${what} should be refused`);
    }

    // And a nesting deeper than a file may carry, which is a reader's stack
    // rather than a game's data.
    let deep = 1;
    for (let at = 0; at < HOST_DATA_DEPTH + 2; at++) deep = { deep };
    assert.equal(isHostValue(deep), false);
    assert.equal(isHostValue({ a: { b: { c: { d: 1 } } } }), true);
});

test('a cycle is refused rather than hanging the reader', () => {
    const cycle = { a: 1 };
    cycle.self = cycle;
    // The depth is what catches it: a cycle is an infinite nesting, and the
    // nesting is held to sixteen.
    assert.equal(isHostValue(cycle), false);
});

// --- Read, written back, and one game's entry at a time ------------------------------------

test('a field is read as a set of names, and what is wrong in it is named', () => {
    assert.equal(readHostData(null), null);
    assert.equal(readHostData({}), null, 'an empty field is no field');

    const problems = [];
    assert.equal(readHostData('data', HOST_FIELD, problems), null);
    assert.deepEqual(problems, ['host: not a set of a game\'s own data, filed under its name']);

    const wrong = [];
    assert.deepEqual(readHostData({ Demo: { a: 1 }, demo: { b: 2 }, acme: () => {} }, HOST_FIELD, wrong), { demo: { b: 2 } });
    assert.deepEqual(wrong, [
        'host: "Demo" is not a name a game may file its data under',
        'host.acme: not plain data a file may carry'
    ]);
});

test('one game\'s entry is written and cleared, and every other game\'s is untouched', () => {
    const both = { [HOST_FIELD]: { demo: { a: 1 }, acme: { b: 2 } } };

    assert.deepEqual(hostDataOf(both, 'demo'), { a: 1 });
    assert.deepEqual(hostDataOf(both, 'acme'), { b: 2 });
    assert.equal(hostDataOf(both, 'northwind-traders'), null);
    assert.equal(hostDataOf(null, 'demo'), null);

    const written = withHostData(both, 'demo', { a: 9 });
    assert.deepEqual(written[HOST_FIELD], { demo: { a: 9 }, acme: { b: 2 } }, 'the stranger\'s entry is as it was');
    assert.deepEqual(both[HOST_FIELD].demo, { a: 1 }, 'and the carrier it came from is untouched');

    const cleared = withHostData(written, 'demo', null);
    assert.deepEqual(cleared[HOST_FIELD], { acme: { b: 2 } });
    assert.equal(hasHostData(withHostData(cleared, 'acme', null)), false, 'the last one out takes the field with it');
    assert.equal(HOST_FIELD in withHostData(cleared, 'acme', null), false);

    assert.throws(() => withHostData(both, 'demo', { run: () => {} }), /not plain data/);
    assert.equal(withHostData(both, 'Demo', { a: 1 }), both, 'and a name that is no name writes nothing');
});

test('a copy shares nothing with what it was copied from', () => {
    const data = { demo: { list: [1, 2] } };
    const copy = copyHostData(data);
    copy.demo.list.push(3);
    assert.deepEqual(data.demo.list, [1, 2]);
    assert.equal(copyHostData(null), null);
});

// --- Rule 3 and rule 4: which version a world is written as ----------------------------------

test('a world with nothing of a game\'s own is written exactly as it was before the field existed', () => {
    const document = environmentDocument(plainWorld(), { name: 'Sample Valley', savedAt: '2026-01-01T00:00:00.000Z' });
    assert.equal(document.version, ENVIRONMENT_BASE_VERSION);
    assert.equal(document.version, 1, 'which is version 1');
    assert.equal(HOST_FIELD in document, false, 'and the field is not there at all');
    assert.equal(worldVersion(plainWorld()), 1);

    const read = saved(plainWorld());
    assert.deepEqual(read.problems, []);
    assert.equal(HOST_FIELD in read.world, false);
});

test('a world that does carry some is written as the newer version, so an older reader says so', () => {
    const document = environmentDocument(withData(), {});
    assert.equal(document.version, HOST_DATA_VERSION);
    assert.equal(document.version, 2);
    assert.equal(ENVIRONMENT_VERSION, 2, 'and the newest this build reads is that');

    // One placement's entry is enough: a reader that cannot be trusted with the
    // world's data cannot be trusted with the placement's either.
    const onePlacement = plainWorld();
    onePlacement.placements[0] = { ...onePlacement.placements[0], [HOST_FIELD]: { demo: { kind: 'tall' } } };
    assert.equal(environmentDocument(onePlacement, {}).version, 2);
    assert.equal(worldVersion(onePlacement), 2);

    // And a member of a group carrying one counts the same way.
    const inGroup = plainWorld();
    inGroup.placements = [{
        type: 'group', template: 'demo:row', config: { at: [0, 0], heading: 0, length: 10, width: 4 },
        members: [{ ...structuredClone(THING), [HOST_FIELD]: { demo: { kind: 'short' } } }]
    }];
    assert.equal(worldVersion(inGroup), 2);
});

test('a file saying it is newer than this build reads is refused, which is what the version is for', () => {
    const document = environmentDocument(withData(), {});
    const newer = { ...document, version: ENVIRONMENT_VERSION + 1 };
    const read = readEnvironmentDocument(environmentText(newer));
    assert.equal(read.ok, false);
    assert.match(read.problems[0], /saved by a newer builder/);
});

// --- Rule 2: a stranger's entry survives being read and written again -------------------------

test('a builder that does not know a name keeps its entry and writes it back as it was read', () => {
    const world = withData();
    world[HOST_FIELD] = { demo: { meetingPoint: [120, -40] }, 'northwind-traders': { route: ['a', 'b'], shown: true } };
    world.placements[0] = { ...world.placements[0], [HOST_FIELD]: { acme: { depot: 3 } } };

    const read = saved(world);
    assert.deepEqual(read.problems, []);
    assert.deepEqual(read.world[HOST_FIELD], world[HOST_FIELD], 'every game\'s entry, read');
    assert.deepEqual(read.world.placements[0][HOST_FIELD], { acme: { depot: 3 } });

    // Written again from what was read, which is what an edit in another game
    // amounts to: the entries are the entries.
    const again = saved(read.world);
    assert.deepEqual(again.world[HOST_FIELD], world[HOST_FIELD]);
    assert.deepEqual(again.world.placements[0][HOST_FIELD], { acme: { depot: 3 } });
});

test('a field that is wrong refuses the file rather than being read without it', () => {
    // A checkpoint whose order was dropped is a race that runs the wrong way
    // round, which is worse than a file that says it is broken.
    const document = environmentDocument(withData(), {});
    for (const [what, broken] of [
        ['the world\'s', { ...document, [HOST_FIELD]: { Demo: { a: 1 } } }],
        ['the world\'s, not an object', { ...document, [HOST_FIELD]: ['demo'] }],
        ['a placement\'s', {
            ...document,
            placements: [{ ...document.placements[0], [HOST_FIELD]: { demo: 'fine', Acme: { a: 1 } } }]
        }]
    ]) {
        const read = readEnvironmentDocument(environmentText(broken));
        assert.equal(read.ok, false, `${what} was read without saying anything`);
        assert.ok(read.problems.some(problem => problem.startsWith('host') || problem.includes('host')),
            `${what}: the file was refused for something else - ${read.problems.join('; ')}`);
    }
});

// --- The two reads the runtime gains ------------------------------------------------------

test('a game finds what its own tool made without the builder being on the page at all', () => {
    const read = saved(withData());
    assert.deepEqual(hostDataOf(read.world, 'demo'), { meetingPoint: [120, -40] }, 'the world\'s own entry');

    const found = hostPlacements(read.world, 'demo');
    assert.deepEqual(found.map(each => ({ at: each.at, data: each.data })), [{ at: 0, data: { kind: 'tall' } }]);
    assert.equal(found[0].placement.prefab, 'demo:thing', 'with the placement itself beside it');
    assert.deepEqual(hostPlacements(read.world, 'acme'), [], 'and a game with none finds none');
    assert.deepEqual(hostPlacements(null, 'demo'), []);
});

test('the runtime entry carries both reads, so a game that only reads worlds has them', async () => {
    const runtime = await import('../js/environment/index.js');
    for (const name of ['HOST_FIELD', 'hostDataOf', 'hostPlacements', 'worldVersion', 'isHostValue', 'withHostData']) {
        assert.ok(name in runtime, `the runtime entry does not carry ${name}`);
    }
});

// --- And the schema says the same ----------------------------------------------------------

test('the schema names the field on the document and on a placement, and says what a value may be', () => {
    assert.ok(DOCUMENT_FIELDS.includes(HOST_FIELD));
    assert.deepEqual(schema.properties[HOST_FIELD], { $ref: '#/$defs/hostData' });
    assert.deepEqual(schema.$defs.placement.properties[HOST_FIELD], { $ref: '#/$defs/hostData' });
    assert.equal(schema.properties.version.maximum, ENVIRONMENT_VERSION);

    const data = schema.$defs.hostData;
    assert.equal(data.type, 'object');
    assert.equal(data.propertyNames.pattern, '^[a-z][a-z0-9-]*$', 'the same words a name is in');
    assert.match(data.description, /is ever run/, 'and the schema says nothing in it is ever run');

    // Every shape a plain value may take, and no other.
    assert.deepEqual(schema.$defs.hostValue.anyOf.map(one => one.type),
        ['object', 'array', 'string', 'number', 'boolean', 'null']);
});
