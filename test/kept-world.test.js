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
import { assetDraft, assetHash, assetSize, placeAssetObject } from '../js/asset-fit.js';
import { withPageAsync } from './fixtures/page.js';
import { mounted, MODELS } from './fixtures/mount.js';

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

/**
 * The world the builder kept and the world a game is playing are not always the
 * same world, and only the game knows which it is on. A game that lists worlds
 * of its own - one a file brought, chosen on its own screen - lays that world
 * before there is anything to ask, and the database is read a moment later: a
 * build arriving then would take the editor out from under the world being
 * played, and nothing would say so. The same answer governs what is kept, a
 * world with a home of its own not wanting a second copy here with the models in
 * it twice over.
 *
 * Found in the rehearsal of the switch on 01.01.2027: the host guarded both with
 * a reading of its own settings, and the package had no way to be told.
 */
test('a game playing a world of its own is not handed the kept build, and keeps nothing over it', async () => {
    // A build kept by an earlier session, which is what both halves below read.
    const editor = createEditorState('highlands', false);
    keepBuiltWorld(editor, 'highlands', false,
        [placeObject('cottage', [200, -300], { heading: 45 })], 'highlands', null, null);
    const text = environmentText(environmentDocument(builtWorld(editor), { name: 'Kept Valley', library: [] }));

    await withPageAsync(async (shim) => {
        const idb = fakeIdb();
        assert.equal(await keepWorld(text, { idb }), true);

        // The game says it is playing a world of its own.
        const own = mounted(shim, { store: { idb }, keepsWorld: () => false });
        assert.equal(await own.handle.restore(), false, 'the kept build is not put back over it');
        assert.equal(builtWorld(own.handle.session.editor), null, 'and the editor is left as the game laid it');
        assert.equal(await readKeptWorld({ idb }), text, 'what was kept is left alone by a read');

        // Now the game lays its own world on the editor, which is what it does
        // with a world a file brought: there is a build standing there, and it
        // is not the builder's to keep. What was kept is let go of rather than
        // left, the build in it not being the world being played any more.
        const loaded = loadedWorldOf(text).loaded;
        assert.equal(own.handle.hold(loaded), true, 'the game\'s own world goes on the editor');
        assert.ok(builtWorld(own.handle.session.editor), 'so something is built there');
        assert.equal(await readKeptWorld({ idb }), null, 'and the build the game replaced is let go of');

        // And asking again keeps nothing, with that world still standing on the
        // editor - which is the half a reading of the editor alone cannot give.
        assert.equal(await own.handle.keep(), false);
        assert.equal(await readKeptWorld({ idb }), null, 'nothing is written while the game plays its own');
        own.handle.dispose();
    });

    await withPageAsync(async (shim) => {
        const idb = fakeIdb();
        await keepWorld(text, { idb });

        // And a game that says nothing is the builder as it has always been:
        // the world it kept is the world it puts back.
        const quiet = mounted(shim, { store: { idb } });
        assert.equal(await quiet.handle.restore(), true, 'the kept build comes back');
        const back = builtWorld(quiet.handle.session.editor);
        assert.equal(back?.environment, 'highlands');
        assert.equal(back?.placements.length, 1, 'with what was standing on it');
        assert.equal(await quiet.handle.keep(), true,
            'and asking keeps it again, which is what a game does when it changes which world it holds');
        quiet.handle.dispose();
    });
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

// --- What the builder does with it, driven on a mounted builder ----------------
//
// The four cases below are the host's own, from the half of its kept-world test
// that read these claims out of its main file as source - the methods they were
// about are this package's now, and a claim the host is about to stop checking
// has to be held here as behaviour before it is dropped there. Rehearsed on
// 01.01.2027, with the switch's worlds.

/** One model in somebody's library, with the hash its bytes really have. */
async function libraryModel() {
    const bytes = new TextEncoder().encode('# Sample Tower\n');
    const hash = await assetHash(bytes);
    const { fit, settled, ...kept } = assetDraft({
        fileName: 'Sample Tower.obj', format: 'obj', raw: { x: 20, y: 60, z: 20 }, triangles: 12, hash, bytes
    });
    void fit;
    void settled;
    return { ...kept, size: assetSize(kept) };
}

/** A build on `highlands` with that model standing on it, as the text a keep writes. */
function keptTextFor(model) {
    const editor = createEditorState('highlands', false);
    keepBuiltWorld(editor, 'highlands', false, [placeAssetObject(model, [100, 200], { heading: 30 })],
        'highlands', null, null);
    return { editor, text: environmentText(environmentDocument(builtWorld(editor), {
        name: 'Kept Valley', library: [model]
    })) };
}

/** A model reader that counts what it was asked to read, and can refuse. */
function countingModels({ refuse = false } = {}) {
    const counts = {};
    return {
        counts,
        models: {
            ...MODELS,
            async registerAsset(asset) {
                counts[asset.id] = (counts[asset.id] ?? 0) + 1;
                if (refuse) throw new MODELS.AssetRefused(`${asset.name} could not be read`);
            }
        }
    };
}

test('a world kept carries the models it uses, and comes back with each read once', async () => {
    const model = await libraryModel();
    const { text } = keptTextFor(model);

    // What the keep wrote is the document a file would carry: the build, and the
    // model it uses with it, so the world opens on a machine that never loaded
    // that model by hand.
    const carried = loadedWorldOf(text);
    assert.ok(carried.loaded, carried.problems[0]);
    assert.equal(carried.loaded.world.placements.length, 1);
    assert.deepEqual(carried.loaded.world.assets.map(asset => asset.id), [model.id],
        'the models it uses, in it');

    await withPageAsync(async (shim) => {
        const idb = fakeIdb();
        await keepAsset(model, { idb });
        await keepWorld(text, { idb });

        // The library is read back before the world, which is what keeps the
        // world's own models from being decoded a second time: the model is in
        // both, and it is read once.
        const counting = countingModels();
        const { handle, world } = mounted(shim, { store: { idb }, models: counting.models });
        assert.equal(await handle.restore(), true, 'the kept build comes back');
        assert.deepEqual(counting.counts, { [model.id]: 1 }, 'read once, not once from each');
        assert.deepEqual(handle.session.assets.map(asset => asset.id), [model.id],
            'and offered from the library afterwards');
        assert.equal(world.last?.id, 'highlands', 'with the ground laid again from the world that came back');
        handle.dispose();
    });
});

test('a kept world this version cannot read is let go of; one whose model will not read stays kept', async () => {
    await withPageAsync(async (shim) => {
        // Text this version refuses is not text a later run of it will read
        // either, so it goes rather than being tried again every session.
        const idb = fakeIdb();
        await keepWorld('{"format":"something else"}', { idb });
        const refused = mounted(shim, { store: { idb } });
        assert.equal(await refused.handle.restore(), false);
        assert.equal(await readKeptWorld({ idb }), null, 'let go of rather than retried');
        refused.handle.dispose();
    });

    await withPageAsync(async (shim) => {
        // A model that will not read is the other way about: it may be the
        // browser rather than the file, so the world stays kept and the preset
        // is what is played this session.
        const model = await libraryModel();
        const { text } = keptTextFor(model);
        const idb = fakeIdb();
        await keepWorld(text, { idb });

        const counting = countingModels({ refuse: true });
        const { handle } = mounted(shim, { store: { idb }, models: counting.models });
        assert.equal(await handle.restore(), false, 'nothing is put on the editor');
        assert.equal(builtWorld(handle.session.editor), null);
        assert.equal(await readKeptWorld({ idb }), text, 'and the world is still kept for the next session');
        handle.dispose();
    });
});

test('nothing built keeps nothing, and a row moved over a build keeps the copy in step', async () => {
    // A build of the plainest kind: one of the package's own objects, no model.
    // A build that used a model would have to be read back through a library
    // holding it - a document is written with the models its placements use, and
    // one written without them is text the reader refuses, which is the same
    // reading `test/save-load.test.js` makes of a world saved to a file.
    const editor = createEditorState('highlands', false);
    keepBuiltWorld(editor, 'highlands', false,
        [placeObject('cottage', [200, -300], { heading: 45 })], 'highlands', null, null);
    const text = environmentText(environmentDocument(builtWorld(editor), { name: 'Kept Valley', library: [] }));

    await withPageAsync(async (shim) => {
        const idb = fakeIdb();
        await keepWorld(text, { idb });

        // Nothing built: what was kept goes, rather than standing as a world the
        // editor no longer holds.
        const { handle } = mounted(shim, { store: { idb } });
        assert.equal(builtWorld(handle.session.editor), null, 'a fresh editor holds no build');
        assert.equal(await handle.keep(), false);
        assert.equal(await readKeptWorld({ idb }), null, 'so the keep is emptied');

        // And a row moved over a build keeps the copy in step, rather than
        // leaving it holding how the world used to read. `applyEditor` is the one
        // place every editor row goes through, which is why it is the one that
        // keeps. The keep is not waited for by the caller - a browser that
        // refuses the write costs the world its place across a reload and
        // nothing about what is on screen - so the case waits for the database
        // rather than for the call.
        const settle = () => new Promise(resolve => setTimeout(resolve, 0));
        assert.equal(handle.hold(loadedWorldOf(text).loaded), true);
        await settle();
        assert.equal(await forgetKeptWorld({ idb }), true,
            'the keep emptied by hand, so what is read below is this row\'s doing and not the hold\'s');

        handle.session.applyEditor(false);
        await settle();
        const again = loadedWorldOf(await readKeptWorld({ idb }));
        assert.ok(again.loaded, 'the build is kept again');
        assert.equal(again.loaded.world.placements.length, 1);
        handle.dispose();
    });
});
