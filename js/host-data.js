/**
 * The part of a world file a game's own tool keeps what it makes in - D10.
 *
 * A tool a game adds will sometimes make something the file has no place for.
 * A race's checkpoints and the order they are passed in is the plan's own
 * example: the file knows ground, elements, objects, groups, a start point and
 * a vehicle, and it refuses a field it does not know, so a tool like that could
 * not have been made at all.
 *
 * **The answer D10 ticked is one optional part, `host`, on the world and on a
 * placed thing.** Each game keeps its data there under a name it chose:
 *
 *     { "format": "...", "version": 2, "base": "highlands",
 *       "host": { "demo": { "meetingPoint": [120, -40] } },
 *       "placements": [
 *         { "type": "object", "prefab": "...", "host": { "demo": { "flagHeight": 6 } } }
 *       ] }
 *
 * Four rules hold it together, and every one of them is a case in
 * `test/host-data.test.js`:
 *
 * 1. **Nothing in it is ever run.** It is plain JSON - objects, arrays,
 *    strings, finite numbers, booleans and null - and a function, a class
 *    instance, an `undefined` or a cycle is refused on the way in and on the
 *    way out. A reader that evaluated a world's data would be a reader that
 *    runs a stranger's code.
 * 2. **A reader that does not know a name keeps its entry and writes it back
 *    as it was read.** A world made in one game opens in another, is edited,
 *    and is saved with the first game's data untouched.
 * 3. **A file that holds none is written exactly as before.** So every world
 *    made with the builder's own tools still opens wherever it opens now.
 * 4. **A file that does hold some is written as version 2**, so a reader from
 *    before this phase says the file was saved by a newer version rather than
 *    calling it broken - which is what a reader does with a field it does not
 *    know.
 *
 * A name is the game's own, in the same words a mode type's host part is in:
 * lower case, hyphens inside a word. It is the half of a tool's id before the
 * colon, so a game's tools and a game's data are filed under one name.
 *
 * Pure module with no DOM or Three.js dependency. It is the environment layer,
 * not the builder's: the runtime reads a world's host data without the builder
 * being on the page at all, which is how a game finds what its own tool made.
 */

/**
 * The field, on the document and on a placement. Written out once, because the
 * writer, the reader, the schema and the runtime all name it.
 */
export const HOST_FIELD = 'host';

/**
 * The version a file is written as once it carries any. Version 1 is a file
 * that carries none, which is every world the builder's own tools make.
 */
export const HOST_DATA_VERSION = 2;

/** A game's own name: lower case words, hyphens inside a word. */
const HOST_NAME = /^[a-z][a-z0-9-]*$/;

/**
 * How deep a game's own data may nest. Deep enough for anything a tool keeps,
 * and shallow enough that a file cannot be a reader's stack overflow.
 */
export const HOST_DATA_DEPTH = 16;

/** True for a name a game may file its data under. */
export function isHostName(name) {
    return typeof name === 'string' && HOST_NAME.test(name);
}

/**
 * The name a tool's id is filed under: the half before the colon, or the whole
 * id for one with none. So `demo:flag` and `demo:fence` both keep what they
 * make under `demo`, and a tool with a plain id keeps it under that id.
 */
export function hostNameOf(id) {
    const name = String(id ?? '').split(':')[0];
    return isHostName(name) ? name : null;
}

/**
 * True for a value a file may carry: plain JSON, nested no deeper than
 * `HOST_DATA_DEPTH`.
 *
 * `undefined` is refused rather than dropped, because dropping it would write
 * back a different object from the one that was read, which rule 2 forbids. A
 * function, a class instance, a `Map`, a `Date` and a cycle are all refused for
 * the same reason as each other: what comes out of `JSON.parse` is never one of
 * them, so a reader that accepted one would be accepting something no file
 * could have carried and no file can carry back.
 */
export function isHostValue(value, depth = 0) {
    if (depth > HOST_DATA_DEPTH) return false;
    if (value === null) return true;
    const kind = typeof value;
    if (kind === 'string' || kind === 'boolean') return true;
    if (kind === 'number') return Number.isFinite(value);
    if (Array.isArray(value)) return value.every(each => isHostValue(each, depth + 1));
    if (kind !== 'object') return false;
    if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) return false;
    return Object.values(value).every(each => isHostValue(each, depth + 1));
}

/**
 * A whole `host` field held to what it may be: an object of names, each a
 * game's own, whose values are plain JSON. Null for anything else, with what is
 * wrong pushed onto `problems`.
 *
 * `where` is what the problems are named under, so a placement's field is
 * reported as `placements[3]: host ...` and the world's as `host ...`.
 */
export function readHostData(data, where = HOST_FIELD, problems = []) {
    if (data == null) return null;
    if (typeof data !== 'object' || Array.isArray(data)) {
        problems.push(`${where}: not a set of a game's own data, filed under its name`);
        return null;
    }

    const read = {};
    for (const [name, value] of Object.entries(data)) {
        if (!isHostName(name)) {
            problems.push(`${where}: ${JSON.stringify(name)} is not a name a game may file its data under`);
            continue;
        }
        if (!isHostValue(value)) {
            problems.push(`${where}.${name}: not plain data a file may carry`);
            continue;
        }
        read[name] = value;
    }

    return Object.keys(read).length > 0 ? read : null;
}

/**
 * A copy of a `host` field, so nothing a game hands over is shared with what is
 * written, and nothing a file carried is shared with what a game reads.
 */
export function copyHostData(data) {
    return data == null ? null : structuredClone(data);
}

/** One game's entry, or null for a world or a placement that carries none of its. */
export function hostDataOf(carrier, name) {
    const data = carrier?.[HOST_FIELD];
    if (data == null || !isHostName(name)) return null;
    return Object.hasOwn(data, name) ? data[name] : null;
}

/**
 * A carrier with one game's entry written, or with it taken away when `value`
 * is null. Every other game's entry is untouched, which is rule 2.
 *
 * It returns a new carrier rather than writing the one it was given, so the
 * session's own undo sees a change it can step - see `step` in
 * `js/host-tools.js`.
 */
export function withHostData(carrier, name, value) {
    if (!isHostName(name)) return carrier;
    if (value != null && !isHostValue(value)) {
        throw new TypeError(`host.${name}: not plain data a file may carry`);
    }

    const held = { ...(carrier?.[HOST_FIELD] ?? {}) };
    if (value == null) delete held[name];
    else held[name] = structuredClone(value);

    const { [HOST_FIELD]: _was, ...rest } = carrier ?? {};
    return Object.keys(held).length > 0 ? { ...rest, [HOST_FIELD]: held } : { ...rest };
}

/** True for a world or a placement carrying any game's data at all. */
export function hasHostData(carrier) {
    const data = carrier?.[HOST_FIELD];
    return data != null && typeof data === 'object' && Object.keys(data).length > 0;
}

/**
 * The version a world is written as: 2 once anything in it carries a game's own
 * data, and 1 otherwise.
 *
 * `world` is what the builder keeps - `{ placements, host }` - so one
 * placement's entry is enough to raise it, which is what rule 4 says: a reader
 * from before this phase cannot be trusted with a placement it will not
 * understand either.
 */
export function worldVersion(world, version = 1) {
    if (hasHostData(world)) return HOST_DATA_VERSION;
    for (const placement of world?.placements ?? []) {
        if (hasHostData(placement)) return HOST_DATA_VERSION;
        for (const member of placement?.members ?? []) if (hasHostData(member)) return HOST_DATA_VERSION;
    }
    return version;
}

/**
 * The placements of a world that carry one game's data, with that data beside
 * each - `{ placement, at, data }`, `at` being its index.
 *
 * This is one of the two reads the runtime entry gains, and the point of it is
 * that a game finds what its own tool made without loading the builder: a race
 * reads its checkpoints out of a world it is about to run, not out of an editor.
 */
export function hostPlacements(world, name) {
    const found = [];
    (world?.placements ?? []).forEach((placement, at) => {
        const data = hostDataOf(placement, name);
        if (data != null) found.push({ placement, at, data });
    });
    return found;
}
