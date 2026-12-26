/**
 * The loaded world - the one world a file brought that the browser keeps.
 *
 * The file is the library: a person keeps their worlds as files, and the
 * browser holds only the last one loaded, so it is still the world chosen
 * after a reload. It is kept as the file's own text, under a key of its own,
 * and read back through `readEnvironmentDocument` every time - so a kept world
 * that some later version would refuse is refused here too, rather than
 * trusted for having been kept.
 *
 * Pure module with no document and no renderer in it: the storage is handed
 * in, so a plain object stands in for it under test.
 */

import { readEnvironmentDocument } from './environment-file.js';
import { getEnvironment } from './environment/presets.js';

/**
 * Where the browser keeps the last world a file brought, which is this
 * package's own name for it.
 *
 * A game that has already stored it under a name of its own passes that name
 * instead - both calls that touch a storage take one - so the world its people
 * last loaded is still there after it moves to the package. The same answer D3
 * gives the format's name, and the same arrangement `PALETTE_STORAGE_KEY` and
 * `BUILDER_SETTINGS_STORAGE_KEY` already carry.
 */
export const LOADED_WORLD_STORAGE_KEY = 'interactive-environment-builder.environment';

/**
 * A file's text read as the world it brings: `{ name, base, world, text }`,
 * `world` the shape the builder keeps a world in - or null for text that is no
 * environment.
 */
export function loadedWorldFrom(text, options = {}) {
    return loadedWorldOf(text, options).loaded;
}

/**
 * A file's text read as the world it brings, and why not where it does not:
 * `{ loaded, problems }`, `loaded` null and the problems first first for text
 * that is no environment.
 *
 * `options` are the reader's own - the format names a game adds to the ones
 * the package reads among them - and are passed straight through.
 */
export function loadedWorldOf(text, options = {}) {
    const read = readEnvironmentDocument(text, options);
    if (!read.ok) return { loaded: null, problems: read.problems };
    return { loaded: { name: read.name, base: read.world.environment, world: read.world, text }, problems: [] };
}

/** The world the browser keeps, or null for none - or for one that no longer reads. */
export function readLoadedWorld(storage, { key = LOADED_WORLD_STORAGE_KEY, ...options } = {}) {
    try {
        const text = storage?.getItem(key);
        return typeof text === 'string' ? loadedWorldFrom(text, options) : null;
    } catch {
        return null;
    }
}

/**
 * Keeps a file's text as the world the browser holds. A storage that refuses
 * it - too full to hold a large world - costs the world its place across a
 * reload and nothing else: it is still the world in use until then.
 *
 * Returns true when it was kept.
 */
export function writeLoadedWorld(storage, text, key = LOADED_WORLD_STORAGE_KEY) {
    try {
        storage?.setItem(key, text);
        return storage != null;
    } catch {
        return false;
    }
}

/**
 * The loaded world as a list of worlds draws it: its name in the list's
 * capitals, and a note saying what it is and what it was built on.
 */
export function loadedWorldEntry(loaded) {
    if (loaded == null) return null;
    return {
        label: loaded.name.toUpperCase(),
        note: `loaded from a file, built on ${getEnvironment(loaded.base).label}`
    };
}
