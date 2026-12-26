/**
 * The loaded world - the one world a file brought that the browser keeps.
 *
 * The host this package was lifted out of has no test file of its own for this
 * module: its cases are spread across the two screens that read it. They are
 * here as the module's own, which is what a package can hold: a file's text
 * read, the storage handed in rather than reached for, a key a game may pass,
 * and a world read back through the format's own reader every time.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
    LOADED_WORLD_STORAGE_KEY, loadedWorldFrom, loadedWorldOf,
    readLoadedWorld, writeLoadedWorld, loadedWorldEntry
} from '../js/loaded-world.js';
import { environmentDocument, environmentText } from '../js/environment-file.js';
import { getEnvironment } from '../js/environment/presets.js';
import { placeObject } from '../js/objects.js';

/** A storage of the shape the browser's is, which is all this module asks of one. */
function storage(held = {}) {
    return {
        held,
        getItem: (key) => (Object.hasOwn(held, key) ? held[key] : null),
        setItem(key, value) { held[key] = String(value); }
    };
}

/**
 * A world written out as a file would carry it, written once for each name:
 * a document carries the moment it was saved at, so two calls a millisecond
 * apart are two different files.
 */
const worlds = new Map();
function world(name = 'Sample Valley', environment = 'highlands') {
    const key = `${name}:${environment}`;
    if (!worlds.has(key)) {
        worlds.set(key, environmentText(environmentDocument({
            environment,
            placements: [placeObject('cottage', [120, -40], { heading: 30 })]
        }, { name, library: [] })));
    }
    return worlds.get(key);
}

test('the key is the package\'s own, and a game that stored one of its own passes that', () => {
    assert.equal(LOADED_WORLD_STORAGE_KEY, 'interactive-environment-builder.environment');
    assert.ok(!LOADED_WORLD_STORAGE_KEY.includes(' '), 'one key, under one name');

    const theirs = storage({ 'some-game.environment': world('Theirs') });
    assert.equal(readLoadedWorld(theirs), null, 'the package\'s own name holds nothing there');
    assert.equal(readLoadedWorld(theirs, { key: 'some-game.environment' })?.name, 'Theirs',
        'so what their people last loaded is still read');

    const mine = storage();
    assert.equal(writeLoadedWorld(mine, 'text', 'some-game.environment'), true);
    assert.equal(mine.held['some-game.environment'], 'text');
});

test('a file\'s text is read as the world it brings, name, base and all', () => {
    const read = loadedWorldOf(world());
    assert.ok(read.loaded, read.problems[0]);
    assert.equal(read.loaded.name, 'Sample Valley');
    assert.equal(read.loaded.base, 'highlands', 'the canvas it was built on');
    assert.equal(read.loaded.world.placements.length, 1);
    assert.equal(read.loaded.text, world(), 'and its own text, which is what is kept');
    assert.deepEqual(read.problems, []);

    assert.equal(loadedWorldFrom(world())?.name, 'Sample Valley', 'the same reading, without the problems');
});

test('text that is no environment is refused, with why, and brings no world', () => {
    for (const text of ['', 'not json', '{}', '{"format":"something else"}']) {
        const read = loadedWorldOf(text);
        assert.equal(read.loaded, null, `${JSON.stringify(text)} is no world`);
        assert.ok(read.problems.length > 0, 'and says why');
        assert.equal(loadedWorldFrom(text), null);
    }
});

test('the reader\'s own options are passed through, so a game\'s own format names are read', () => {
    const text = world().replace(/"format":\s*"[^"]+"/, '"format": "some-game.environment"');
    assert.equal(loadedWorldOf(text).loaded, null, 'a name no reader accepts');
    assert.ok(loadedWorldOf(text, { formats: ['some-game.environment'] }).loaded,
        'and the same text read by a game that says its own name is one');

    const kept = storage({ [LOADED_WORLD_STORAGE_KEY]: text });
    assert.equal(readLoadedWorld(kept), null);
    assert.ok(readLoadedWorld(kept, { formats: ['some-game.environment'] }));
});

test('a world is read back through the format\'s own reader every time it is read', () => {
    const kept = storage({ [LOADED_WORLD_STORAGE_KEY]: world() });
    assert.equal(readLoadedWorld(kept).name, 'Sample Valley');

    // Kept by a version that wrote it and refused by this one: nothing comes
    // back, rather than a world trusted for having been kept.
    kept.held[LOADED_WORLD_STORAGE_KEY] = '{"format":"interactive-environment","version":999}';
    assert.equal(readLoadedWorld(kept), null);
});

test('a storage that throws, holds nothing, or is not there at all is answered rather than thrown at', () => {
    const angry = {
        getItem() { throw new Error('refused'); },
        setItem() { throw new Error('refused'); }
    };
    assert.equal(readLoadedWorld(angry), null);
    assert.equal(writeLoadedWorld(angry, 'text'), false, 'a storage too full costs the world its place and nothing else');

    assert.equal(readLoadedWorld(null), null);
    assert.equal(readLoadedWorld(undefined), null);
    assert.equal(writeLoadedWorld(null, 'text'), false, 'and no storage at all keeps nothing');

    assert.equal(readLoadedWorld(storage()), null, 'nothing kept yet');
    assert.equal(readLoadedWorld(storage({ [LOADED_WORLD_STORAGE_KEY]: 42 })), null, 'and a value nothing wrote');
});

test('the world is listed as itself, saying what it is and what it was built on', () => {
    const entry = loadedWorldEntry(loadedWorldOf(world()).loaded);
    assert.equal(entry.label, 'SAMPLE VALLEY', 'in the list\'s own capitals');
    assert.match(entry.note, /loaded from a file/);
    assert.ok(entry.note.includes(getEnvironment('highlands').label),
        'and the canvas it was built on, by the name that canvas carries');

    assert.equal(loadedWorldEntry(null), null, 'and no world is no row');
});
