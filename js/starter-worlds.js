/**
 * Starter worlds - the worlds a game ships, so somebody has something to look
 * at and to take apart on the first day.
 *
 * Each is an ordinary environment file in a folder, built and saved by the
 * builder itself and tracked in the game's own repository. A page with no
 * build step has no server to ask what a folder holds, so the folder carries
 * its own list:
 *
 *     {
 *       "format": "interactive-environment.worlds",
 *       "version": 1,
 *       "worlds": [
 *         {
 *           "id": "sample-valley",
 *           "name": "SAMPLE VALLEY",
 *           "note": "A grass strip under wooded hills, with a town on the lake",
 *           "file": "sample-valley.environment.json",
 *           "picture": "sample-valley.png"
 *         }
 *       ]
 *     }
 *
 * The list says what the file itself cannot: the line that says what a world
 * is, and the picture of it. The name is here too rather than read out of each
 * file, because the list is drawn before any of the files is fetched - the
 * dock draws fourteen cards from one request, not fourteen.
 *
 * **A world is still read through `readEnvironmentDocument`.** Nothing here
 * reads an environment: this module reads the list, and a world the list names
 * goes through exactly the door a file somebody chose goes through, and is
 * refused on exactly the same terms. A shipped world is not a trusted one -
 * `test/starter-worlds.test.js` reads every world this package ships through
 * that door, so a world a repository ships that the reader would refuse fails
 * the suite rather than the person who opened it.
 *
 * Reading the list never throws, and a list is refused whole with the first
 * problem named - the same rule the environment file is read by, for the same
 * reason: a list half read is a list of worlds nobody shipped.
 *
 * ## What a host supplies
 *
 * The folder, the list's format name and the names it reads back, the same way
 * `js/environment-file.js` takes the world file's: a game whose pages already
 * serve a `worlds/` folder under its own format name goes on reading its own
 * list, and the package reads both. The fetching is the host's whole: nothing
 * here reaches a network, so the page fetches the list and hands over the text.
 *
 * Pure module with no DOM or Three.js dependency, so the format can be tested
 * in Node.
 */

import { ENVIRONMENT_NAME_LIMIT } from './environment-file.js';
import { ENVIRONMENT_FILE_SUFFIX } from './support/format.js';

/** Where the shipped worlds are served from, beside `js/`, until a host names another. */
export const STARTER_WORLDS_FOLDER = 'worlds';

/** The list a folder carries, which is the one request a page makes for all of them. */
export function starterWorldsIndex(folder = STARTER_WORLDS_FOLDER) {
    return `${folder}/index.json`;
}

/** The list this package writes, and the one a page finds in this package's own folder. */
export const STARTER_WORLDS_INDEX = starterWorldsIndex();

/** The format name the package's own list carries. */
export const STARTER_WORLDS_FORMAT = 'interactive-environment.worlds';

/**
 * The format names a list may carry and still be read: the package's own
 * first, then the names earlier writers used.
 *
 * The same answer D3 gave the world file, for the same reason. A game that has
 * shipped worlds under a name of its own adds it rather than rewriting the
 * list it already serves.
 */
export const READABLE_WORLDS_FORMATS = Object.freeze([
    STARTER_WORLDS_FORMAT,
    'pilot-matter.worlds'
]);

export const STARTER_WORLDS_VERSION = 1;

/** The fields an entry of the list carries; a picture is the one that may be left out. */
export const STARTER_WORLD_FIELDS = Object.freeze(['id', 'name', 'note', 'file', 'picture']);
export const STARTER_WORLD_REQUIRED = Object.freeze(['id', 'name', 'note', 'file']);

/** The most worlds a list may name, so a list that is not one cannot draw a thousand cards. */
export const STARTER_WORLD_LIMIT = 24;

/** The most the list's own text may be, checked before it is parsed. */
export const STARTER_WORLDS_TEXT_LIMIT = 256 * 1024;

export const STARTER_NOTE_LIMIT = 120;

/** What a picture may be: the formats a page draws without being asked to decode anything itself. */
export const STARTER_PICTURE_SUFFIXES = Object.freeze(['.png', '.jpg', '.jpeg', '.webp']);

/**
 * How a starter world is named where a host's own screen lists every world
 * that can be played beside each other. A prefix rather than the bare id,
 * because such a list already holds the presets by their own ids and a world
 * called `highlands` would be two rows answering to one name.
 */
export const STARTER_ROW_PREFIX = 'starter:';

/** The row id a starter world is listed under. */
export function starterRowId(id) {
    return `${STARTER_ROW_PREFIX}${id}`;
}

/** The starter world a row id names, or null for a row that is not one. */
export function starterRowWorld(id) {
    return typeof id === 'string' && id.startsWith(STARTER_ROW_PREFIX) && id.length > STARTER_ROW_PREFIX.length
        ? id.slice(STARTER_ROW_PREFIX.length)
        : null;
}

/** Where a world's file is served from. */
export function starterWorldPath(world, folder = STARTER_WORLDS_FOLDER) {
    return typeof world?.file === 'string' && world.file !== '' ? `${folder}/${world.file}` : null;
}

/** Where a world's picture is served from, or null for a world that ships none. */
export function starterWorldPicture(world, folder = STARTER_WORLDS_FOLDER) {
    return typeof world?.picture === 'string' && world.picture !== '' ? `${folder}/${world.picture}` : null;
}

/**
 * The world of a list answering to an id, or null.
 *
 * This is the whole of what `js/build-mode.js` asks of this module, and it
 * held a copy of it under this name until this module arrived - see the note
 * there, and reading 24 on `docs/boundary.md`.
 */
export function starterWorld(worlds, id) {
    return (worlds ?? []).find(world => world.id === id) ?? null;
}

const isObject = value => value != null && typeof value === 'object' && !Array.isArray(value);

/**
 * A plain file name: text, with nothing in it that could reach out of the
 * folder. The list is tracked in a repository rather than written by whoever
 * opens it, so this is not a defence against an attacker - it is what keeps a
 * `../` typed by hand from being fetched as though it were a world.
 */
function isPlainFileName(name) {
    return typeof name === 'string' && name !== '' && name.length <= 120
        && !name.includes('/') && !name.includes('\\') && !name.startsWith('.') && !name.includes('..');
}

/**
 * The folder's list read back: `{ ok, worlds, problems }`. `worlds` is the
 * entries in the order the list gives them, each `{ id, name, note, file,
 * picture }` with `picture` null for a world that ships none - or empty for a
 * list refused, with `problems` saying why, first problem first. Never throws.
 *
 * A folder with no list at all is not a problem anybody should ever read
 * about: `readStarterWorlds(null)` answers with no worlds and no problems,
 * which is what a page that could not fetch the list hands on.
 *
 * `options` carries `formats`, the format names this reader accepts, and
 * `suffix`, the one a world's own file must end in - both defaulting to the
 * package's own, and both a host's to set where its pages already serve a list
 * of its own. See `docs/host.md`.
 */
export function readStarterWorlds(text, options = {}) {
    const { formats = READABLE_WORLDS_FORMATS, suffix = ENVIRONMENT_FILE_SUFFIX } = options;
    const problems = [];
    const refused = () => ({ ok: false, worlds: [], problems });

    try {
        if (text == null) return { ok: true, worlds: [], problems };
        if (typeof text !== 'string') {
            problems.push('the list is not text');
            return refused();
        }
        if (text.length > STARTER_WORLDS_TEXT_LIMIT) {
            problems.push(`the list is larger than a list of worlds may be (${Math.round(STARTER_WORLDS_TEXT_LIMIT / 1024)} KB)`);
            return refused();
        }

        let list;
        try {
            list = JSON.parse(text);
        } catch {
            problems.push('the list is not JSON');
            return refused();
        }

        if (!isObject(list)) {
            problems.push('the list is not a list of worlds: it holds no object');
            return refused();
        }
        if (!formats.includes(list.format)) {
            problems.push(`the list is not a list of worlds: its format is not ${formats.map(name => `"${name}"`).join(' or ')}`);
            return refused();
        }
        if (!Number.isInteger(list.version) || list.version < 1) {
            problems.push('version: not a version this format has had');
            return refused();
        }
        if (list.version > STARTER_WORLDS_VERSION) {
            problems.push(`version: the list was written by a newer builder (version ${list.version}; this reads ${STARTER_WORLDS_VERSION})`);
            return refused();
        }
        if (!Array.isArray(list.worlds)) {
            problems.push('worlds: not a list');
            return refused();
        }
        if (list.worlds.length > STARTER_WORLD_LIMIT) {
            problems.push(`worlds: more than the ${STARTER_WORLD_LIMIT} worlds a list may name`);
            return refused();
        }

        const worlds = [];
        const seen = new Set();

        for (const [at, entry] of list.worlds.entries()) {
            const where = `worlds[${at}]`;
            if (!isObject(entry)) {
                problems.push(`${where}: not a world`);
                continue;
            }

            for (const key of Object.keys(entry)) {
                if (!STARTER_WORLD_FIELDS.includes(key)) problems.push(`${where}.${key}: not a field a world has`);
            }
            for (const key of STARTER_WORLD_REQUIRED) {
                if (entry[key] == null) problems.push(`${where}.${key}: missing`);
            }

            if (entry.id != null && (typeof entry.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(entry.id))) {
                problems.push(`${where}.id: not a name in lower case letters, digits and hyphens`);
            } else if (entry.id != null && seen.has(entry.id)) {
                problems.push(`${where}.id: ${entry.id} is named twice`);
            } else if (entry.id != null) {
                seen.add(entry.id);
            }

            if (entry.name != null && (typeof entry.name !== 'string' || entry.name.trim() === '')) {
                problems.push(`${where}.name: not text`);
            } else if (typeof entry.name === 'string' && entry.name.trim().length > ENVIRONMENT_NAME_LIMIT) {
                problems.push(`${where}.name: longer than ${ENVIRONMENT_NAME_LIMIT} characters`);
            }

            if (entry.note != null && (typeof entry.note !== 'string' || entry.note.trim() === '')) {
                problems.push(`${where}.note: not text`);
            } else if (typeof entry.note === 'string' && entry.note.trim().length > STARTER_NOTE_LIMIT) {
                problems.push(`${where}.note: longer than ${STARTER_NOTE_LIMIT} characters`);
            }

            if (entry.file != null && !isPlainFileName(entry.file)) {
                problems.push(`${where}.file: not a file name in this folder`);
            } else if (typeof entry.file === 'string' && !entry.file.endsWith(suffix)) {
                problems.push(`${where}.file: not an environment file - it does not end ${suffix}`);
            }

            if (entry.picture != null && !isPlainFileName(entry.picture)) {
                problems.push(`${where}.picture: not a file name in this folder`);
            } else if (typeof entry.picture === 'string'
                && !STARTER_PICTURE_SUFFIXES.some(end => entry.picture.toLowerCase().endsWith(end))) {
                problems.push(`${where}.picture: not a picture - it ends in none of ${STARTER_PICTURE_SUFFIXES.join(', ')}`);
            }

            worlds.push(Object.freeze({
                id: entry.id,
                name: typeof entry.name === 'string' ? entry.name.trim() : '',
                note: typeof entry.note === 'string' ? entry.note.trim() : '',
                file: entry.file,
                picture: typeof entry.picture === 'string' ? entry.picture : null
            }));
        }

        if (problems.length > 0) return refused();
        return { ok: true, worlds: Object.freeze(worlds), problems };
    } catch (error) {
        problems.push(`the list could not be read: ${error?.message ?? 'unknown'}`);
        return refused();
    }
}

/**
 * A starter world as a host's own list draws it: its name in the list's
 * capitals, and the line that says what it is.
 */
export function starterWorldEntry(world) {
    return { id: starterRowId(world.id), label: world.name.toUpperCase(), note: world.note };
}
