/**
 * The environment file - a built world as one JSON file, written and read back.
 *
 * A world built in the builder is a description rather than a mesh: the
 * environment it was built on, that environment's own elements as they were
 * kept, and the placements committed over them. So it is saved as that
 * description, and a file read back is a world the builder could have kept:
 *
 *     {
 *       "format": "interactive-environment",
 *       "version": 1,
 *       "name": "Sample Valley",
 *       "savedAt": "2026-11-05T12:00:00.000Z",
 *       "base": "highlands",
 *       "elements": [ { "id": "mountain-0", "type": "mountain", "config": {} } ],
 *       "placements": [ { "type": "mountain", "config": { "at": [0, 0] }, "seed": 7, "name": "North Peak" } ],
 *       "start": { "at": [1200, -800], "heading": 90, "heightFeet": 1000 },
 *       "plane": "bush"
 *     }
 *
 * `start` and `plane` are the host game's own, and either may be left out: a
 * world with no start point is entered wherever the game enters one, and one
 * naming no vehicle is travelled in whatever the game travels in. `plane` is
 * the field's name because every world already written carries that word, and
 * the id it holds is the host's own: a car, a horse or an aeroplane, whichever
 * the game registered.
 *
 * The format has a name of its own and still reads the name an earlier writer
 * wrote, which is D3's answer - see `js/support/format.js`. A host may write a
 * name and a suffix of its own, and may hand the reader more names to accept;
 * nothing here is fixed to one game.
 *
 * A placement may carry the outliner's three fields - its own `name`, and
 * `hidden` or `locked` - and each is left out where it is not set, so a world
 * nobody has worked through the outliner writes exactly what it always wrote.
 * They are building aids rather than description, and they are in the file
 * because a world opened again should be the world as it was being worked on.
 *
 * `schemas/environment.schema.json` is the same format as JSON Schema, for
 * whoever writes one of these by hand or by another program.
 *
 * Reading never throws. A file is refused whole, with a list of what is wrong
 * with it, the first named - a world half read is a world nobody built. What
 * is not refused is held to what the builder allows: every range a file sets
 * is clamped to its bounds as a panel would clamp it.
 *
 * Nothing in a file is run. It is parsed as JSON and checked, and what is
 * kept is data the generators read.
 *
 * Pure module with no DOM or Three.js dependency, so the format can be tested
 * in Node. The file dialogues a browser opens are `js/environment-io.js`'s.
 */

import { ELEMENTS_BY_ID, getElement, resolveConfig, resolvePoint } from './environment/elements.js';
import { BUILDER_ENVIRONMENTS, getEnvironment } from './environment/presets.js';
import { ERASE_TYPE, ERASE_RANGES } from './environment/erase.js';
import { SCULPT_TYPE, SCULPT_REGION_GESTURE, sculptRanges, isSculptToolId, sculptGesture, sculptPoints } from './environment/sculpt.js';
import { isFootprint } from './environment/footprints.js';
import { ENVIRONMENT_FORMAT, ENVIRONMENT_FILE_SUFFIX, READABLE_FORMATS } from './support/format.js';
import { SHADE_RANGE } from './support/panel-fields.js';

/**
 * The answers this module does not have of its own yet.
 *
 * The source it was copied from imports eleven modules besides the runtime:
 * the element editor's row, the panel's shade bounds, the kinds a group and an
 * object are placed as, a building's recipe, a placement's name, the start
 * point, the models a file carries, the world's conditions and what a vehicle
 * is. The first two are answered now, as the table says. The rest are not here
 * yet, so each is an option on the two entries below, answered by default with
 * what a world with nothing behind it gives. The phase named against each
 * replaces its option with the import, as `docs/boundary.md` records.
 *
 * | Option | Was | Phase |
 * | --- | --- | --- |
 * | ~~`elementRow`~~ | closed in Phase 6: the row a file holds is `fileRow` below, and `elementRow` in `element-editor.js` puts the panel's words on it | - |
 * | ~~`shadeRange`~~ | closed in Phase 6: `SHADE_RANGE` in `js/support/panel-fields.js`, which the panel reads too | - |
 * | `groupType`, `groupRanges` | `GROUP_TYPE`, `GROUP_RANGES` in `templates.js` | 7 |
 * | `objectType`, `objectRanges` | `OBJECT_TYPE`, `OBJECT_RANGES` in `objects.js` | 7 |
 * | `readRecipe` | `readRecipe` in `prefabs.js` | 7 |
 * | `cleanPlacementName`, `placementNameLimit` | `outliner.js`'s pair | 7 |
 * | `cleanStartPoint` | `cleanStartPoint` in `start-point.js` | 7 |
 * | `readAsset`, `assetForFile`, `assetsUsed`, `assetFileLimit` | `asset-fit.js` | 7 |
 * | `conditionNames`, `cleanWorldConditions`, `noConditions` | `world-conditions.js` | 7 |
 * | `isWeatherId` | `isPrecipitationId` in `weather-math.js` | 7 |
 * | `isVehicleId` | `isPlaneId` in the host's own `planes.js` | 8 |
 *
 * The rule every stand-in follows is the one the passes over the base follow:
 * **it gives the answer a world with nothing behind it gives**. Nothing is
 * invented and nothing is refused that a module arriving later would accept, so
 * a world written by this phase is a world the finished reader reads. Where
 * that means a value is carried rather than held to bounds nothing here
 * declares, the stand-in says so where it stands.
 */
export const STAND_INS = Object.freeze({
    /**
     * The two kinds the format has always written beside the elements. They
     * are the words a world file carries, so they are the words here: the plan
     * keeps the list of types a placement may be closed, exactly as the source
     * had it. What arrives with the modules is the bounds each kind's figures
     * are held to, not the kind's name.
     */
    groupType: 'group',
    objectType: 'object',

    /** No bounds declared, so a figure is carried as the file wrote it - see `clampConfig`. */
    groupRanges: Object.freeze({}),
    objectRanges: Object.freeze({}),

    /** A recipe carried whole. What a part may be, and the bounds it is read to, are the prefabs'. */
    readRecipe: (value, where) => (isObject(value)
        ? { recipe: value, problems: [] }
        : { recipe: null, problems: [`${where}: not a recipe`] }),

    /** A name trimmed, which is all it takes to tell a name from no name at all. */
    cleanPlacementName: (name) => (typeof name === 'string' ? name.trim() : ''),
    placementNameLimit: Infinity,

    /**
     * A start point carried, its point read as a point. Where a world may be
     * entered from, and the height band it is entered at, are the start
     * point's own, so nothing here is clamped or filled in.
     */
    cleanStartPoint: (value) => {
        if (!isObject(value)) return null;
        const at = resolvePoint(value.at);
        return at ? { ...value, at } : null;
    },

    /** A model carried as the file wrote it. Decoding its bytes is the asset's own work. */
    readAsset: (value, where) => (isObject(value)
        ? { asset: value, problems: [] }
        : { asset: null, problems: [`${where}: not an asset`] }),
    assetForFile: (asset) => asset,

    /** Nothing refers to a model, because what a reference looks like is the asset's. */
    assetsUsed: () => [],
    assetFileLimit: Infinity,

    /** No condition declared, so a set is carried and no name in it is reported. */
    conditionNames: null,
    cleanWorldConditions: (conditions) => (isObject(conditions) ? { ...conditions } : {}),
    noConditions: (conditions) => !isObject(conditions) || Object.keys(conditions).length === 0,
    isWeatherId: () => true,

    /**
     * Any id at all. The vehicle a world names is the host's own, carried
     * through as it was written, and it is the host that says whether it has
     * one by that name - which is the registry D2 gives it.
     */
    isVehicleId: () => true
});

/** The version of the format this build writes, and the newest it reads. */
export const ENVIRONMENT_VERSION = 1;

/**
 * The most a file may hold, in characters, checked before it is parsed - so a
 * file that is not an environment and is very large is refused without being
 * read into memory as one.
 */
export const ENVIRONMENT_FILE_LIMIT = 50 * 1024 * 1024;

/** The longest a world's name may be. */
export const ENVIRONMENT_NAME_LIMIT = 60;

/** The fields a file may carry at its top, the first three of which it must. */
export const DOCUMENT_FIELDS = Object.freeze([
    '$schema', 'format', 'version', 'name', 'savedAt', 'base', 'elements', 'placements',
    'start', 'plane', 'conditions', 'assets'
]);
export const DOCUMENT_REQUIRED = Object.freeze(['format', 'version', 'base']);

/** The fields a start point carries in a file. */
export const START_FIELDS = Object.freeze(['at', 'heading', 'heightFeet']);

/** The fields an element's row carries in a file. Its label and note are read off the element. */
export const ROW_FIELDS = Object.freeze(['id', 'type', 'config', 'base', 'shades']);

/**
 * A row as the file holds one: its id, its kind, its ranges filled in from the
 * element, and the shades the file carried. `id` is the row's own where it has
 * one, so a world saved and read back is the rows it was; `at` names it where
 * it has none.
 *
 * The label, the note and whether the row is open are the panel's, and are put
 * on by `elementRow` in `js/element-editor.js`, which calls this. The source
 * built the whole row there and imported it here, which the layers forbid - the
 * document is the environment layer and the panel is the build layer - so the
 * document owns the half a file carries and the panel decorates it. One place
 * still works out the id and resolves the two configurations, which is what
 * having one row builder was for.
 */
export function fileRow(type, at, config, { base = config, shades = null, id = null } = {}) {
    const element = getElement(type);
    return {
        id: typeof id === 'string' && id !== '' ? id : `${type}-${at}`,
        type,
        config: resolveConfig(element, config),
        base: resolveConfig(element, base),
        shades: shades ?? {}
    };
}

/**
 * The types a placement may be: an element, an erase batch, a sculpt stroke, a
 * template's group, or an object standing on the ground.
 *
 * The list is closed, as the source had it. The two kinds whose modules are not
 * here yet are named by `STAND_INS`, because what they are called is what a
 * world file carries rather than what a module decides.
 */
export function placementTypes({ groupType = STAND_INS.groupType, objectType = STAND_INS.objectType } = {}) {
    return [...ELEMENTS_BY_ID.keys(), ERASE_TYPE, SCULPT_TYPE, groupType, objectType];
}

/** The longest a prefab's name may be. */
export const PREFAB_NAME_LIMIT = 60;

/** The environments a world may be built on: the builder's canvases. */
export function baseIds() {
    return BUILDER_ENVIRONMENTS.map(environment => environment.id);
}

// --- Writing ---------------------------------------------------------------------

/** A world's name, trimmed and held to its length, or '' for none. */
export function cleanName(name) {
    return typeof name === 'string' ? name.trim().replace(/\s+/g, ' ').slice(0, ENVIRONMENT_NAME_LIMIT).trim() : '';
}

/** The name a world is saved under when it is given none: the environment it was built on. */
export function defaultEnvironmentName(base) {
    const label = getEnvironment(base).label ?? 'Environment';
    return label.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

/**
 * The document a built world is saved as. `world` is what the builder keeps -
 * `{ environment, placements, world }`, as `builtWorld` hands it back: the
 * environment built on, the committed placements, and the environment's own
 * rows - and its `start` and `plane` when it has them. Every part is copied, so
 * the document shares nothing with the world.
 *
 * `library` is the loaded models the page holds. Every one the world uses - an
 * object referring to it, a strip drawn as it, the vehicle travelled in - is
 * carried in the file's `assets`, its bytes as base64, so the file opens on a
 * computer that never loaded it.
 *
 * `format` is the name written into the file, which a host may make its own;
 * it defaults to the package's. The rest of the options are the answers this
 * module does not have of its own - see `STAND_INS`.
 */
export function environmentDocument(world, {
    name = '', savedAt = new Date().toISOString(), library = [],
    format = ENVIRONMENT_FORMAT,
    cleanStartPoint = STAND_INS.cleanStartPoint,
    assetsUsed = STAND_INS.assetsUsed,
    assetForFile = STAND_INS.assetForFile,
    noConditions = STAND_INS.noConditions,
    cleanWorldConditions = STAND_INS.cleanWorldConditions,
    isVehicleId = STAND_INS.isVehicleId
} = {}) {
    const base = getEnvironment(world?.environment).id;
    const start = cleanStartPoint(world?.start);
    const used = assetsUsed(world);
    const assets = used.map(id => library.find(asset => asset.id === id)).filter(Boolean).map(assetForFile);
    return {
        format,
        version: ENVIRONMENT_VERSION,
        name: cleanName(name) || defaultEnvironmentName(base),
        savedAt: String(savedAt),
        base,
        elements: (world?.world ?? []).map(row => ({
            id: row.id,
            type: row.type,
            config: withoutDrawn(structuredClone(row.config ?? {})),
            base: withoutDrawn(structuredClone(row.base ?? row.config ?? {})),
            shades: structuredClone(row.shades ?? {})
        })),
        placements: (world?.placements ?? []).map(placement => withoutDrawnDeep(structuredClone(placement))),
        ...(start ? { start } : {}),
        ...(world?.plane != null && isVehicleId(world.plane) ? { plane: world.plane } : {}),
        ...(noConditions(world?.conditions) ? {} : { conditions: cleanWorldConditions(world.conditions) }),
        ...(assets.length > 0 ? { assets } : {})
    };
}

/** A document as the text of its file: indented, so a person can read it. */
export function environmentText(document) {
    return `${JSON.stringify(document, null, 2)}\n`;
}

/**
 * The name a world's file is saved under: its name in lower case with hyphens,
 * and the suffix - the package's own, or the one a host writes instead.
 */
export function environmentFileName(name, { suffix = ENVIRONMENT_FILE_SUFFIX } = {}) {
    const slug = cleanName(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return `${slug || 'environment'}${suffix}`;
}

// --- Reading ---------------------------------------------------------------------

/**
 * A file's text read back as a world: `{ ok, world, name, savedAt, problems }`.
 * `world` is `{ environment, placements, world }`, the shape the builder keeps
 * a world in - with `start` and `plane` when the file has them, and `assets`,
 * the models it carries, each with its bytes decoded - or null for a file
 * refused. `problems` says why, first problem first. Never throws.
 *
 * Nothing a file carries is run: a model's bytes are only decoded here, and
 * read later by the page's loaders, never put into the document.
 *
 * `options` carries `formats`, the format names this reader accepts, which
 * defaults to the package's own and the one an earlier writer wrote (D3), and
 * a host may add its own to. The rest are the answers this module does not have
 * of its own - see `STAND_INS`.
 */
export function readEnvironmentDocument(text, options = {}) {
    const problems = [];
    const refused = () => ({ ok: false, world: null, name: '', savedAt: '', problems });
    const parts = { ...STAND_INS, ...options };
    const { formats = READABLE_FORMATS } = options;
    const { noConditions, assetsUsed, isVehicleId } = parts;

    try {
        if (typeof text !== 'string') {
            problems.push('the file is not text');
            return refused();
        }
        if (text.length > ENVIRONMENT_FILE_LIMIT) {
            problems.push(`the file is larger than an environment file may be (${Math.round(ENVIRONMENT_FILE_LIMIT / 1048576)} MB)`);
            return refused();
        }

        let document;
        try {
            document = JSON.parse(text);
        } catch {
            problems.push('the file is not JSON');
            return refused();
        }

        if (!isObject(document)) {
            problems.push('the file is not an environment file: it holds no object');
            return refused();
        }
        if (!formats.includes(document.format)) {
            problems.push(`the file is not an environment file: its format is not ${formats.map(name => `"${name}"`).join(' or ')}`);
            return refused();
        }
        if (!Number.isInteger(document.version) || document.version < 1) {
            problems.push('version: not a version this format has had');
            return refused();
        }
        if (document.version > ENVIRONMENT_VERSION) {
            problems.push(`version: the file was saved by a newer builder (version ${document.version}; this reads ${ENVIRONMENT_VERSION})`);
            return refused();
        }

        for (const key of Object.keys(document)) {
            if (!DOCUMENT_FIELDS.includes(key)) problems.push(`${key}: not a field an environment file has`);
        }
        if (document.$schema != null && typeof document.$schema !== 'string') problems.push('$schema: not text');

        const name = document.name ?? '';
        if (typeof name !== 'string') problems.push('name: not text');
        else if (name.trim().length > ENVIRONMENT_NAME_LIMIT) problems.push(`name: longer than ${ENVIRONMENT_NAME_LIMIT} characters`);

        const savedAt = document.savedAt ?? '';
        if (typeof savedAt !== 'string') problems.push('savedAt: not text');

        if (!baseIds().includes(document.base)) {
            problems.push(`base: no environment the builder offers is called ${JSON.stringify(document.base ?? null)}`);
        }

        const rows = readRows(document.elements, problems, parts);
        const placements = readPlacements(document.placements, 'placements', problems, true, parts);
        const start = readStart(document.start, problems, parts);
        const conditions = readConditions(document.conditions, problems, parts);
        const assets = readAssets(document.assets, problems, parts);
        const carried = new Set(assets.map(asset => asset.id));
        if (document.plane != null && !isVehicleId(document.plane, assets)) {
            problems.push(`plane: no vehicle is called ${JSON.stringify(document.plane)}`);
        }
        for (const id of assetsUsed({ placements })) {
            if (!carried.has(id)) problems.push(`placements: asset ${id} is used and not carried in assets`);
        }

        if (problems.length > 0) return refused();
        return {
            ok: true,
            world: {
                environment: document.base, placements, world: rows,
                ...(start ? { start } : {}),
                ...(document.plane != null ? { plane: document.plane } : {}),
                ...(noConditions(conditions) ? {} : { conditions }),
                ...(assets.length > 0 ? { assets } : {})
            },
            name: cleanName(name) || defaultEnvironmentName(document.base),
            savedAt,
            problems
        };
    } catch (error) {
        problems.push(`the file could not be read: ${error?.message ?? error}`);
        return refused();
    }
}

/**
 * The world's start point, held to where a start point may be, or null for a
 * file with none. Refused for one that is not a point with a heading and a
 * height - a start somewhere nobody said is no start at all.
 */
function readStart(start, problems, { cleanStartPoint }) {
    if (start == null) return null;
    if (!isObject(start)) {
        problems.push('start: not a start point');
        return null;
    }
    for (const key of Object.keys(start)) {
        if (!START_FIELDS.includes(key)) problems.push(`start: ${key} is not a field a start point has`);
    }
    if (!Array.isArray(start.at) || start.at.length !== 2 || !start.at.every(Number.isFinite)) {
        problems.push('start: at is not a point');
        return null;
    }
    for (const key of ['heading', 'heightFeet']) {
        if (start[key] != null && !Number.isFinite(start[key])) problems.push(`start: ${key} is not a number`);
    }
    return cleanStartPoint(start);
}

/**
 * The world's own conditions, each held to what it may be, or `{}` for a file
 * naming none - which is every file written before they existed.
 *
 * A condition whose value is not one it can take is named as a problem and the
 * file is refused, rather than being held to the nearest: a `weather` of
 * `drizzle` is a world asking for something this build cannot draw, and
 * quietly drawing it clear is worse than saying so. A figure outside its
 * bounds is clamped, as every range a file sets is.
 *
 * `conditionNames` is null while nothing here declares what a condition is, and
 * a set is then carried whole with no name in it reported - see `STAND_INS`.
 */
function readConditions(conditions, problems, { conditionNames, cleanWorldConditions, isWeatherId }) {
    if (conditions == null) return {};
    if (!isObject(conditions)) {
        problems.push('conditions: not a set of conditions');
        return {};
    }
    if (conditionNames) {
        for (const key of Object.keys(conditions)) {
            if (!conditionNames.includes(key)) problems.push(`conditions: ${key} is not a condition a world has`);
        }
    }
    for (const key of ['hour', 'fog', 'seaLevel']) {
        if (conditions[key] != null && !Number.isFinite(conditions[key])) problems.push(`conditions: ${key} is not a number`);
    }
    if (conditions.dayTurns != null && typeof conditions.dayTurns !== 'boolean') {
        problems.push('conditions: dayTurns is not true or false');
    }
    if (conditions.weather != null && !isWeatherId(conditions.weather)) {
        problems.push(`conditions: no weather is called ${JSON.stringify(conditions.weather)}`);
    }
    return cleanWorldConditions(conditions);
}

/** The most assets a file may carry. */
export const ASSET_COUNT_LIMIT = 64;

/**
 * The models a file carries, each read as an asset - bytes decoded, size worked
 * out - or [] for none.
 *
 * The bytes are read with `?.` rather than plainly because the stand-in that
 * carries a model whole has none to count until the asset arrives.
 */
function readAssets(assets, problems, { readAsset, assetFileLimit }) {
    if (assets == null) return [];
    if (!Array.isArray(assets) || assets.length > ASSET_COUNT_LIMIT) {
        problems.push(`assets: not a list of up to ${ASSET_COUNT_LIMIT} assets`);
        return [];
    }
    const read = [];
    assets.forEach((value, at) => {
        const { asset, problems: wrong } = readAsset(value, `assets[${at}]`);
        problems.push(...wrong);
        if (asset) read.push(asset);
    });
    const total = read.reduce((sum, asset) => sum + (asset.bytes?.length ?? 0), 0);
    if (total > assetFileLimit * 2) problems.push('assets: more model than one file may carry');
    return read;
}

/** The environment's own rows, each rebuilt as the editor builds one, or [] for none. */
function readRows(rows, problems, parts) {
    if (rows == null) return [];
    if (!Array.isArray(rows)) {
        problems.push('elements: not a list');
        return [];
    }

    const read = [];
    rows.forEach((row, at) => {
        const where = `elements[${at}]`;
        if (!isObject(row)) {
            problems.push(`${where}: not an element`);
            return;
        }
        for (const key of Object.keys(row)) {
            if (!ROW_FIELDS.includes(key)) problems.push(`${where}: ${key} is not a field an element has here`);
        }
        if (!ELEMENTS_BY_ID.has(row.type)) {
            problems.push(`${where}: no element is called ${JSON.stringify(row.type ?? null)}`);
            return;
        }
        if (!isObject(row.config)) problems.push(`${where}: config is not an object`);
        if (row.base != null && !isObject(row.base)) problems.push(`${where}: base is not an object`);
        if (row.id != null && typeof row.id !== 'string') problems.push(`${where}: id is not text`);
        const shades = readShades(row.shades, `${where}.shades`, problems);
        if (!isObject(row.config)) return;

        read.push(fileRow(row.type, at, withoutDrawn(row.config), {
            base: isObject(row.base) ? withoutDrawn(row.base) : withoutDrawn(row.config),
            shades,
            id: typeof row.id === 'string' ? row.id : null
        }));
    });
    return read;
}

/** A row's shades, each end held to what a shade may be, or null for none. */
function readShades(shades, where, problems) {
    if (shades == null) return null;
    if (!isObject(shades)) {
        problems.push(`${where}: not an object`);
        return null;
    }
    const read = {};
    for (const [name, pair] of Object.entries(shades)) {
        if (!isObject(pair) || !Number.isFinite(pair.light) || !Number.isFinite(pair.dark)) {
            problems.push(`${where}.${name}: not a light and a dark shade`);
            continue;
        }
        read[name] = { light: clamp(pair.light, SHADE_RANGE.low, SHADE_RANGE.high), dark: clamp(pair.dark, SHADE_RANGE.low, SHADE_RANGE.high) };
    }
    return read;
}

/**
 * Placements, each checked: a type the builder places, a configuration held
 * to its ranges, regions that are regions, a seed that is a number, and a
 * group's members placements of their own. `groups` is whether a group may be
 * here - a group's members are elements, never another group.
 */
function readPlacements(placements, where, problems, groups, parts) {
    if (placements == null) return [];
    if (!Array.isArray(placements)) {
        problems.push(`${where}: not a list`);
        return [];
    }
    return placements.map((placement, at) => readPlacement(placement, `${where}[${at}]`, problems, groups, parts)).filter(Boolean);
}

function readPlacement(placement, where, problems, groups, parts) {
    const {
        groupType, groupRanges, objectType, objectRanges,
        readRecipe, cleanPlacementName, placementNameLimit
    } = parts;
    if (!isObject(placement)) {
        problems.push(`${where}: not a placement`);
        return null;
    }

    const type = placement.type;
    const kinds = placementTypes(parts);
    const allowed = groups ? kinds : kinds.filter(each => each !== groupType);
    if (!allowed.includes(type)) {
        problems.push(`${where}: ${type === groupType ? 'a group may not stand inside a group' : `nothing the builder places is called ${JSON.stringify(type ?? null)}`}`);
        return null;
    }
    if (placement.config != null && !isObject(placement.config)) {
        problems.push(`${where}: config is not an object`);
        return null;
    }

    const read = withoutDrawn(structuredClone(placement));
    for (const key of ['footprint', 'clip']) {
        if (read[key] != null && !isFootprint(read[key])) problems.push(`${where}: ${key} is not a region`);
    }
    if (read.seed != null && !Number.isFinite(read.seed)) problems.push(`${where}: seed is not a number`);

    // The outliner's three. A name is held to its length the way a world's is,
    // and either box has to be the one value it is ever written as: a `false`
    // in a file is a box that was turned off, which is written by leaving the
    // field out, so it is refused rather than read as off.
    if (read.name != null) {
        if (typeof read.name !== 'string') problems.push(`${where}: name is not text`);
        else if (read.name.trim().length > placementNameLimit) problems.push(`${where}: name is longer than ${placementNameLimit} characters`);
        else if (cleanPlacementName(read.name) === '') delete read.name;
        else read.name = cleanPlacementName(read.name);
    }
    for (const box of ['hidden', 'locked']) {
        if (read[box] == null) continue;
        if (read[box] !== true) problems.push(`${where}: ${box} is true or is left out`);
    }

    const config = read.config ?? {};
    if (config.at != null && resolvePoint(config.at) == null) problems.push(`${where}: at is not a point`);

    // An object carries the building it was placed as, so the recipe is read
    // as strictly as the rest of the file - a part out of its bounds refuses
    // the file rather than being guessed at - and its point, heading and scale
    // are held to what they may be.
    if (type === objectType) {
        if (typeof read.prefab !== 'string' || read.prefab === '' || read.prefab.length > PREFAB_NAME_LIMIT) {
            problems.push(`${where}: prefab is not named`);
        }
        const recipe = readRecipe(read.recipe, `${where}.recipe`);
        problems.push(...recipe.problems);
        if (recipe.recipe) read.recipe = recipe.recipe;
        if (config.at == null) problems.push(`${where}: at is missing, so the object stands nowhere`);
        for (const key of ['heading', 'scale']) {
            if (config[key] != null && !Number.isFinite(config[key])) problems.push(`${where}: ${key} is not a number`);
        }
        read.config = clampConfig({ ranges: objectRanges }, config);
        return read;
    }

    if (type === groupType) {
        if (typeof read.template !== 'string' || read.template === '') problems.push(`${where}: template is not named`);
        for (const key of ['heading', 'length', 'width']) {
            if (config[key] != null && !Number.isFinite(config[key])) problems.push(`${where}: ${key} is not a number`);
        }
        read.members = readPlacements(read.members ?? [], `${where}.members`, problems, false, parts);
        // Held to the strip's own bounds, as an object's and an element's are.
        // `groupConfig` holds them again when the ground is drawn, so a file
        // left unclamped here drew a clamped strip under a panel and a saved
        // file that both still said the figure the file came with. The bounds
        // are the template's, so until it is here the stand-in declares none
        // and a figure is carried as the file wrote it - see `clampConfig`.
        if (read.config != null) read.config = clampConfig({ ranges: groupRanges }, config);
        return read;
    }

    // A sculpt stroke carries the tool that drew it, which is what says how its
    // region moves the ground and which ranges its configuration is held to - a
    // stroke naming no tool, or a tool the group does not offer, describes
    // nothing the builder can draw again.
    if (type === SCULPT_TYPE) {
        if (!isSculptToolId(read.tool)) {
            problems.push(`${where}: tool is not one the sculpt group offers`);
        }
        // What the footprint has to be is the tool's **gesture**, not a stroke
        // for every tool: a brush sweeps a swathe along its drag and a region
        // tool fills the figure its drag spanned, and both are drawn again from
        // what the file carries. A region read as a stroke is refused as
        // covering no ground, which is how a world holding a dug pit came to be
        // refused whole on the way back in.
        //
        // Either way it has to be a region this project can weigh. A brush's
        // wants its points as well: `reshapeSculpt` draws the swathe again from
        // them and `sculptFirstPoint` is where Flatten reads its level.
        const regional = sculptGesture(read.tool) === SCULPT_REGION_GESTURE;
        if (regional ? !isFootprint(read.footprint) : sculptPoints(read.footprint) == null) {
            problems.push(`${where}: footprint is not a ${regional ? 'region' : 'stroke'}, so the sculpt covers no ground`);
        }
        for (const key of ['invert', 'smooth']) {
            if (config[key] != null && config[key] !== true) problems.push(`${where}: ${key} is true or is left out`);
        }
        if (read.config != null) read.config = clampConfig({ ranges: sculptRanges(read.tool) }, config);
        return read;
    }

    if (read.config != null) {
        read.config = clampConfig(type === ERASE_TYPE ? { ranges: ERASE_RANGES } : getElement(type), read.config);
    }
    return read;
}

/**
 * A configuration with every range it sets held to its bounds, as a panel
 * would hold it, and every other value it carries - the point it was dropped
 * at, a group's figures - left as it is. Only what is set is touched: a range
 * the file leaves out stays out, to be filled in from the element's default
 * when the ground is drawn, as it is for a world never saved.
 *
 * A kind that declares no range at all - which is what a group and an object
 * do while their modules are not here - therefore carries its whole
 * configuration through, with only its point read as a point.
 */
function clampConfig(element, config) {
    const resolved = resolveConfig(element, config);
    const held = {};
    for (const [key, value] of Object.entries(config)) {
        if (key === 'drawn') continue;
        held[key] = key in element.ranges || key === 'at' ? resolved[key] : value;
    }
    return held;
}

// --- Helpers -----------------------------------------------------------------------

function isObject(value) {
    return value != null && typeof value === 'object' && !Array.isArray(value);
}

function clamp(value, low, high) {
    return Math.min(Math.max(value, low), high);
}

/**
 * A configuration without what a footprint settled for the generator - a
 * drawn body's line, worked out from the ground each time it is drawn - which
 * is never saved and never taken from a file.
 */
function withoutDrawn(config) {
    if (!isObject(config)) return config;
    const { drawn, ...rest } = config;
    return rest;
}

function withoutDrawnDeep(placement) {
    if (!isObject(placement)) return placement;
    if (isObject(placement.config)) placement.config = withoutDrawn(placement.config);
    if (Array.isArray(placement.members)) placement.members = placement.members.map(withoutDrawnDeep);
    return placement;
}
