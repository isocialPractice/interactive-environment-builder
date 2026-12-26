/**
 * What the browser keeps between sessions that is too large for localStorage:
 * the models somebody loaded, and the one world the builder last kept.
 *
 * The cases are the host's own, from the half of its kept-world test that
 * drives the store rather than its own settings screen, with one added for what
 * the port changed: the database's own name, the version it is opened at and
 * the two stores inside it are a game's to pass, which is the last of the four
 * storage names `docs/host.md` lists.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
    ASSET_DATABASE, ASSET_STORE, WORLD_STORE, ASSET_DATABASE_VERSION, KEPT_WORLD_KEY,
    assetStoreNames, readKeptWorld, keepWorld, forgetKeptWorld,
    readKeptAssets, keepAsset, forgetAsset, defaultStorage
} from '../js/view/store.js';
import { createEditorState, keepBuiltWorld, builtWorld } from '../js/element-editor.js';
import { environmentDocument, environmentText } from '../js/environment-file.js';
import { loadedWorldOf } from '../js/loaded-world.js';
import { placeObject } from '../js/objects.js';

// --- A standing-in IndexedDB ------------------------------------------------
//
// Enough of the interface for the store to be driven with no browser: open with
// an upgrade, a transaction against one store, and get, getAll, put and delete
// inside it. Every callback fires on a later turn, the way the browser's does,
// so a module that assigns its handlers after the call still sees them.

function fakeIdb({ version = 0, data = {}, refuse = false, refuseWrite = false } = {}) {
    const state = { version, data, opened: 0, upgrades: 0 };
    const later = (work) => queueMicrotask(work);

    const db = () => ({
        objectStoreNames: { contains: (name) => Object.hasOwn(state.data, name) },
        createObjectStore(name) {
            state.data[name] = state.data[name] ?? new Map();
            return state.data[name];
        },
        transaction(name, mode) {
            if (!Object.hasOwn(state.data, name)) throw new Error(`no store named ${name}`);
            const rows = state.data[name];
            const transaction = { oncomplete: null, onerror: null, onabort: null };
            transaction.objectStore = () => ({
                get: (key) => {
                    const request = { result: rows.get(key) };
                    later(() => transaction.oncomplete?.());
                    return request;
                },
                getAll: () => {
                    const request = { result: [...rows.values()] };
                    later(() => transaction.oncomplete?.());
                    return request;
                },
                put: (record) => {
                    const request = {};
                    if (refuseWrite || mode !== 'readwrite') later(() => transaction.onerror?.());
                    else {
                        rows.set(record.id, record);
                        later(() => transaction.oncomplete?.());
                    }
                    return request;
                },
                delete: (key) => {
                    const request = {};
                    if (refuseWrite || mode !== 'readwrite') later(() => transaction.onerror?.());
                    else {
                        rows.delete(key);
                        later(() => transaction.oncomplete?.());
                    }
                    return request;
                }
            });
            return transaction;
        },
        close() {}
    });

    return {
        state,
        open(name, wanted) {
            state.opened++;
            state.name = name;
            state.wanted = wanted;
            const request = { onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null, result: null };
            later(() => {
                if (refuse) return request.onerror?.();
                request.result = db();
                if (wanted > state.version) {
                    state.version = wanted;
                    state.upgrades++;
                    request.onupgradeneeded?.();
                }
                request.onsuccess?.();
            });
            return request;
        }
    };
}

test('the database holds the kept world in a store of its own, created beside the assets', async () => {
    assert.equal(ASSET_DATABASE, 'interactive-environment-builder', 'the package\'s own name for it');
    assert.equal(ASSET_STORE, 'assets');
    assert.equal(WORLD_STORE, 'worlds');
    assert.notEqual(WORLD_STORE, ASSET_STORE, 'so a world is never listed as an asset');
    assert.ok(ASSET_DATABASE_VERSION >= 2, 'the version the second store was added at');

    // A database that has only ever held assets, at version 1: the upgrade adds
    // the world store and leaves the assets it already had.
    const idb = fakeIdb({
        version: 1,
        data: { [ASSET_STORE]: new Map([['a', { id: 'a', bytes: new Uint8Array([1]), added: 1 }]]) }
    });

    assert.equal(await readKeptWorld({ idb }), null, 'nothing kept yet');
    assert.equal(idb.state.upgrades, 1, 'the store was created rather than the read failing');

    const library = await readKeptAssets({ idb });
    assert.equal(library.length, 1, 'and the assets kept at version 1 are still there');
    assert.equal(library[0].id, 'a');
});

test('a game that already kept models under a name of its own passes that name', async () => {
    const idb = fakeIdb();
    await keepWorld('a world', { idb, database: 'some-game', version: 3, worlds: 'builds' });

    assert.equal(idb.state.name, 'some-game', 'the database it already opened');
    assert.equal(idb.state.wanted, 3, 'at the version it already opened it at');
    assert.ok(Object.hasOwn(idb.state.data, 'builds'), 'and the store it already kept worlds in');
    assert.equal(await readKeptWorld({ idb, database: 'some-game', version: 3, worlds: 'builds' }), 'a world');

    // Every call takes the same `where`, so one is read off one record.
    const where = assetStoreNames({ database: 'some-game', assets: 'models' });
    assert.deepEqual(
        { database: where.database, assets: where.assets, worlds: where.worlds, version: where.version },
        { database: 'some-game', assets: 'models', worlds: WORLD_STORE, version: ASSET_DATABASE_VERSION },
        'a name a game does not pass is the package\'s own'
    );
});

test('a world kept is the text handed over, read back whole, and let go of on asking', async () => {
    const idb = fakeIdb();

    assert.equal(await keepWorld('{"format":"interactive-environment"}', { idb }), true);
    assert.equal(await readKeptWorld({ idb }), '{"format":"interactive-environment"}');

    // One kept world rather than a library of them: the next replaces it.
    assert.equal(await keepWorld('second', { idb }), true);
    assert.equal(await readKeptWorld({ idb }), 'second');
    assert.equal([...idb.state.data[WORLD_STORE].values()].length, 1, 'under the one key');
    assert.equal([...idb.state.data[WORLD_STORE].keys()][0], KEPT_WORLD_KEY);

    assert.equal(await forgetKeptWorld({ idb }), true);
    assert.equal(await readKeptWorld({ idb }), null);
});

test('the world and the library are kept apart, each untouched by what the other does', async () => {
    const idb = fakeIdb();

    await keepWorld('a world', { idb });
    await keepAsset({ id: 'model', bytes: new Uint8Array([7]) }, { idb });

    assert.equal((await readKeptAssets({ idb })).length, 1, 'a kept world is no asset');
    assert.equal(await readKeptWorld({ idb }), 'a world');

    await forgetAsset('model', { idb });
    assert.equal(await readKeptWorld({ idb }), 'a world', 'and an asset let go of leaves the world kept');

    await keepAsset({ id: 'model', bytes: new Uint8Array([7]) }, { idb });
    await forgetKeptWorld({ idb });
    assert.equal((await readKeptAssets({ idb })).length, 1, 'as a world let go of leaves the library');
});

test('a browser that will not answer keeps nothing and says so, rather than throwing into the page', async () => {
    const closed = fakeIdb({ refuse: true });
    assert.equal(await readKeptWorld({ idb: closed }), null);
    assert.equal(await keepWorld('a world', { idb: closed }), false);
    assert.equal(await forgetKeptWorld({ idb: closed }), false);

    const full = fakeIdb({ refuseWrite: true });
    assert.equal(await keepWorld('a world', { idb: full }), false, 'a refused write is answered, not thrown');
    assert.equal(await readKeptWorld({ idb: full }), null);

    assert.equal(await readKeptWorld({ idb: null }), null, 'and a browser with no IndexedDB at all');
    assert.equal(await keepWorld('a world', { idb: null }), false);

    // Text is the only thing a world is kept as, so nothing else is written.
    const idb = fakeIdb();
    assert.equal(await keepWorld(undefined, { idb }), false);
    assert.equal(await keepWorld({ format: 'interactive-environment' }, { idb }), false);
    assert.equal(await readKeptWorld({ idb }), null);
});

test('the kept world is the document a file would carry, and comes back as the build it was', async () => {
    // A build with everything a world file names on it: a placement, a start
    // point and a vehicle.
    const editor = createEditorState('highlands', false);
    const placements = [placeObject('cottage', [200, -300], { heading: 45, scale: 1.5 })];
    keepBuiltWorld(editor, 'highlands', false, placements, 'highlands', null, {
        start: { at: [100, 200], heading: 90, heightFeet: 1200 },
        plane: 'city-car'
    });

    const world = builtWorld(editor);
    assert.ok(world, 'something built is kept');

    const text = environmentText(environmentDocument(world, { name: 'Sample Valley', library: [] }));
    const idb = fakeIdb();
    assert.equal(await keepWorld(text, { idb }), true);

    // Read back the way a page reads it: through the environment file's own
    // reader, so a kept world a later version refuses is refused here too.
    const read = loadedWorldOf(await readKeptWorld({ idb }));
    assert.ok(read.loaded, read.problems[0]);
    assert.equal(read.loaded.world.environment, 'highlands');
    assert.equal(read.loaded.world.placements.length, 1);
    assert.deepEqual(read.loaded.world.start, { at: [100, 200], heading: 90, heightFeet: 1200 });
    assert.equal(read.loaded.world.plane, 'city-car', 'the vehicle a game of its own registered, carried');

    // And put back on an editor, it is the build it was.
    const after = createEditorState('highlands', false);
    keepBuiltWorld(after, read.loaded.world.environment, false, read.loaded.world.placements,
        'highlands', read.loaded.world.world, read.loaded.world);
    assert.deepEqual(builtWorld(after).placements, world.placements);
    assert.deepEqual(builtWorld(after).start, world.start);
    assert.equal(builtWorld(after).plane, 'city-car');
});

test('text that is no environment is refused on the way back in, and let go of rather than retried', async () => {
    const idb = fakeIdb();
    await keepWorld('{"format":"something else"}', { idb });

    const read = loadedWorldOf(await readKeptWorld({ idb }));
    assert.equal(read.loaded, null);
    assert.match(read.problems[0], /not an environment file/);
});

test('a storage the browser will not hand over is no storage at all, and that is a working answer', () => {
    // Node has no localStorage, which is what `defaultStorage` answers null for:
    // every row then reads as its default and is not remembered.
    assert.equal(defaultStorage(), globalThis.localStorage ?? null);
});
