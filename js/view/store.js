/**
 * What the browser keeps between sessions that is too large for localStorage -
 * in IndexedDB, under a database this package names and a game may rename:
 *
 * - store `assets`, the loaded models, so a model loaded once is there after a
 *   reload;
 * - store `worlds`, the one world the builder last kept, under a key of its
 *   own, so the world opened after a reload is still the one that was built.
 *
 * localStorage cannot hold either: its few megabytes are shared with every
 * setting a page keeps, and a world carries the models it uses. IndexedDB
 * holds a file's bytes as they are.
 *
 * The kept world is held as the text of its environment file rather than as
 * the world itself, for the reason `js/loaded-world.js` holds the loaded world
 * that way: it is read back through `readEnvironmentDocument` every time, so a
 * kept world some later version would refuse is refused here too rather than
 * trusted for having been kept.
 *
 * Every call answers rather than throws: a browser with no IndexedDB, or one
 * refusing it, keeps nothing and lists nothing, and the page goes on with the
 * assets and the world it has in hand.
 *
 * **The names are a game's to pass.** The database's own name, the version it
 * is opened at and the two stores inside it are the last of the four storage
 * names `docs/host.md` lists, and they are passed the way the other three are:
 * the package's own by default, and a parameter beside them, so a game that
 * already kept models and a world under names of its own passes those names
 * and its people's work is still there. Every call takes the same `where`.
 */

/** The database this package opens, for a game that names none of its own. */
export const ASSET_DATABASE = 'interactive-environment-builder';

/** The store the loaded models are kept in. */
export const ASSET_STORE = 'assets';

/** The store the one kept world is kept in. */
export const WORLD_STORE = 'worlds';

/**
 * The version the database is opened at. The upgrade creates whichever store
 * is missing and touches neither's contents, so a database a game already
 * holds models in still has them when it passes that database's name.
 */
export const ASSET_DATABASE_VERSION = 2;

/** The key the one kept world is held under, there being only ever the last one. */
export const KEPT_WORLD_KEY = 'kept';

/** The fields a kept asset holds - its bytes among them - and nothing a page works out from them again. */
export const KEPT_FIELDS = Object.freeze([
    'id', 'hash', 'name', 'format', 'bytes', 'raw', 'triangles', 'scale', 'up', 'facing', 'color', 'height', 'uses', 'fliesLike', 'section', 'added'
]);

/**
 * Where the models and the kept world are, as every call here takes it: the
 * database, the version, the two stores, and the browser's own `indexedDB` -
 * which a test stands something else in for.
 */
export function assetStoreNames({
    database = ASSET_DATABASE,
    version = ASSET_DATABASE_VERSION,
    assets = ASSET_STORE,
    worlds = WORLD_STORE,
    idb = globalThis.indexedDB
} = {}) {
    return { database, version, assets, worlds, idb };
}

/** The database, opened, or null where the browser will not open it. */
function openDatabase(where) {
    const { database, version, assets, worlds, idb } = where;
    return new Promise(resolve => {
        if (!idb) return resolve(null);
        let request;
        try {
            request = idb.open(database, version);
        } catch {
            return resolve(null);
        }
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(assets)) db.createObjectStore(assets, { keyPath: 'id' });
            if (!db.objectStoreNames.contains(worlds)) db.createObjectStore(worlds, { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
    });
}

/**
 * One request against a store, answered as a promise of its result, or
 * `fallback` where it fails - a store the database does not hold among the
 * failures, since a transaction against a missing store throws where it is
 * opened.
 */
async function withStore(name, mode, work, fallback, where) {
    const db = await openDatabase(where);
    if (!db) return fallback;
    return new Promise(resolve => {
        try {
            const transaction = db.transaction(name, mode);
            const request = work(transaction.objectStore(name));
            transaction.oncomplete = () => { db.close(); resolve(request?.result ?? true); };
            transaction.onerror = () => { db.close(); resolve(fallback); };
            transaction.onabort = () => { db.close(); resolve(fallback); };
        } catch {
            db.close();
            resolve(fallback);
        }
    });
}

/** Every asset kept, oldest first - [] where nothing is or nothing can be. */
export async function readKeptAssets(options = {}) {
    const where = assetStoreNames(options);
    const all = await withStore(where.assets, 'readonly', store => store.getAll(), [], where);
    return (Array.isArray(all) ? all : [])
        .map(record => ({ ...record, bytes: record.bytes instanceof Uint8Array ? record.bytes : new Uint8Array(record.bytes ?? []) }))
        .sort((a, b) => (a.added ?? 0) - (b.added ?? 0));
}

/** Keeps an asset, replacing one kept under its id. True where it was kept. */
export async function keepAsset(asset, { now = Date.now(), ...options } = {}) {
    const where = assetStoreNames(options);
    const record = {};
    for (const field of KEPT_FIELDS) if (asset[field] !== undefined) record[field] = asset[field];
    record.added = asset.added ?? now;
    record.bytes = asset.bytes instanceof Uint8Array ? asset.bytes : new Uint8Array(asset.bytes ?? []);
    const done = await withStore(where.assets, 'readwrite', store => store.put(record), false, where);
    return done !== false;
}

/** Lets an asset go. True where it is gone. */
export async function forgetAsset(id, options = {}) {
    const where = assetStoreNames(options);
    const done = await withStore(where.assets, 'readwrite', store => store.delete(id), false, where);
    return done !== false;
}

// --- The world the builder kept -------------------------------------------

/**
 * The text of the world the builder last kept, or null for none - and for a
 * browser that will not open the database.
 *
 * It is text rather than a world because that is what is kept: the caller
 * reads it back through the environment file's own reader, so nothing here has
 * to know what a world is made of.
 */
export async function readKeptWorld(options = {}) {
    const where = assetStoreNames(options);
    const record = await withStore(where.worlds, 'readonly', store => store.get(KEPT_WORLD_KEY), null, where);
    const text = record && typeof record === 'object' ? record.text : null;
    return typeof text === 'string' ? text : null;
}

/**
 * Keeps the text of a world as the one the browser holds, replacing whatever
 * was kept before - there being one kept world rather than a library of them,
 * which is the file on the person's own computer.
 *
 * True where it was kept. A browser refusing the write costs the world its
 * place across a reload and nothing else: it is still the world in use until
 * then.
 */
export async function keepWorld(text, { now = Date.now(), ...options } = {}) {
    if (typeof text !== 'string') return false;
    const where = assetStoreNames(options);
    const record = { id: KEPT_WORLD_KEY, text, kept: now };
    const done = await withStore(where.worlds, 'readwrite', store => store.put(record), false, where);
    return done !== false;
}

/** Lets the kept world go, for a world put back on a preset as it is. True where it is gone. */
export async function forgetKeptWorld(options = {}) {
    const where = assetStoreNames(options);
    const done = await withStore(where.worlds, 'readwrite', store => store.delete(KEPT_WORLD_KEY), false, where);
    return done !== false;
}

/**
 * The browser's own localStorage, or null where there is none to reach - which
 * is Node, and a browser that refuses it.
 *
 * The three keys a mount reads out of a storage are read through whatever it
 * is handed, and this is what it is handed where a game passes none. Null is
 * a working answer: every row then reads as its default and is not remembered.
 */
export function defaultStorage() {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null;
    }
}
