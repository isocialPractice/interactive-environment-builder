/**
 * Custom tools - how a game that uses this package makes a tool of its own.
 *
 * Until this module the palette's list was closed: every tile was declared in
 * `js/build-tools.js` and nothing a game wrote could join them, so the one
 * tool that belonged to a game rather than to the builder - the vehicle tile
 * the simulator this package was lifted out of calls INSERT PLANE - was parked
 * on the package's own list with the game's words on it. This module opens the
 * list, and `js/vehicle-tool.js` is what takes that row back off it: the
 * vehicle tile is made again out of nothing but the parts a host has, which is
 * the proof that a host can make one.
 *
 * Three things live here:
 *
 * - **`defineTool`**, which checks one definition and freezes it. A definition
 *   that is wrong is refused when it is made, by a `ToolRefused` naming the
 *   field, rather than drawing a tile that does nothing.
 * - **`toolSet`**, which is a mount's whole list: the built-in tools a host
 *   left in, the tools it defined, each in its place on the palette and on a
 *   key nothing else holds. Everything that asked `BUILD_TOOLS` by name asks
 *   one of these - the palette, the panel, the key handler, the control list
 *   and the `TOOL KEYS` rows of the builder's settings.
 * - **`BUILTIN_TOOLS`**, the set of the package's own tools and nothing else,
 *   which is what every one of those readers falls back to when it is handed
 *   none. A mount given no tools is the builder exactly as Phase 14 left it,
 *   and `test/custom-tools.test.js` holds that against Phase 14's own cases.
 *
 * **A set belongs to a mount and never to the module.** Two mounts on one page
 * each have their own, so a tool defined for one is not on the other's palette
 * and neither can be reached from a module-level list. That is why the set is
 * a value the session carries rather than a registry something registers into.
 *
 * **A definition is data, not markup.** A tool says what it does either as
 * `sections`, in the words of `js/mode-types.js`, with the package doing the
 * work its own insert sections run on, or as `handlers`, functions handed one
 * context object. A `panel` handler describes its rows as data, from the panel
 * primitives, and the view layer draws them: a host never hands the builder
 * markup, so every tool's panel looks alike, works from the keyboard, and
 * cannot carry a script.
 *
 * Pure module with no DOM or Three.js dependency. What calls a handler and
 * builds its context is `js/view/host-tools.js`, one layer up, because a
 * context carries the overlay and the camera.
 */

import {
    BUILD_TOOLS, BUILT_TOOLS, TOOL_KEY_POOL, SELECT_TOOL, ACCEPT_TOOL, FILES_TOOL, SECTION_ROLES,
    buildTool, toolMark, toolName, toolModes, toolDoes, mindsLasso, isPaletteBar,
    isBuildTool, isBuiltTool, isChoosableTool, paletteTools, toolKey, toolKeys, toolForKey
} from './build-tools.js';
import { isModeType, modeType } from './mode-types.js';

/**
 * What a definition that is wrong is refused with. It names the field, so the
 * message a game's author reads says which line of their own file to look at.
 */
export class ToolRefused extends Error {
    constructor(field, said) {
        super(`${field}: ${said}`);
        this.name = 'ToolRefused';
        this.field = field;
    }
}

/** Every field a definition may carry. Anything else is refused by name. */
export const TOOL_FIELDS = Object.freeze([
    'id', 'label', 'hint', 'heading', 'mark', 'key', 'after', 'mindsLasso', 'sections', 'handlers', 'draws'
]);

/**
 * And every field one of its sections may carry: what the section does, what
 * the builder runs it on, what it is headed, what it offers, what its rows are,
 * what a click places and the line under them.
 */
export const SECTION_FIELDS = Object.freeze([
    'id', 'mode', 'role', 'heading', 'cards', 'ranges', 'places', 'status', 'actions'
]);

/**
 * The two fields a definition carries that are worked out from the rest: the
 * mark that says it is a game's own, and the mode types read off its sections.
 * Given on the way in, they are ignored rather than refused - see `defineTool`.
 */
export const DERIVED_FIELDS = Object.freeze(['host', 'modes']);

/**
 * The handlers a tool may write, each called with the one context object
 * `js/view/host-tools.js` builds:
 *
 * | Handler | When |
 * | --- | --- |
 * | `enter`, `leave` | the tool became live, and stopped being live |
 * | `move` | the pointer moved over the ground |
 * | `press`, `drag`, `release` | the left button went down, moved and came up |
 * | `key` | a key nothing else on the canvas reads |
 * | `cancel` | Escape, or anything else that drops what is in hand |
 * | `draw` | the overlay is being drawn, once a frame |
 * | `panel` | the dock asks what this tool's rows are |
 * | `action` | one of the tool's own answers was pressed on the panel |
 *
 * The camera's presses, the popup on a right click, the hold that reaches
 * Select and Escape are read before any of these and are never a tool's to
 * take - see `onCanvasPress` in `js/view/pointer.js`.
 */
export const TOOL_HANDLERS = Object.freeze([
    'enter', 'leave', 'move', 'press', 'drag', 'release', 'key', 'cancel', 'draw', 'panel', 'action'
]);

/**
 * The built-in tools a host may not leave out: the one a canvas opens on, the
 * way out, and the bar a world is saved and loaded from. A game with no way to
 * select, no way to leave or no way to save is not a smaller builder, it is a
 * broken one.
 */
export const TOOLS_ALWAYS = Object.freeze([SELECT_TOOL, ACCEPT_TOOL, FILES_TOOL]);

/**
 * A tool's id: lower case words, hyphens inside a word, and a host's own name
 * before a colon. `<host>:<name>` is the form to use, and it is what keeps two
 * games' tools apart in a world file and in a stored key.
 *
 * A plain id with no colon is allowed, because one is sometimes needed: the
 * vehicle tile's id in the simulator this package came out of is `plane`, and
 * the key a pilot moved for that tile is stored under it, so the tool has to
 * be definable under the plain name a host already wrote down.
 */
const TOOL_ID = /^[a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*)?$/;

/**
 * Checks one definition and freezes it.
 *
 * Call it, or hand `mountBuilder` a plain object and let it call this: either
 * way a definition is checked before the palette is drawn, so a tool with a
 * misspelt field is a `ToolRefused` at the mount rather than a tile that does
 * nothing on somebody's screen.
 *
 * @param {object} definition the fields of `TOOL_FIELDS`.
 * @param {object} [options] `rows`, the built-in tools whose ids are refused.
 * @returns {object} the definition, frozen, with `host` set.
 * @throws {ToolRefused} naming the field that is wrong.
 */
export function defineTool(definition, { rows = BUILD_TOOLS } = {}) {
    if (definition == null || typeof definition !== 'object' || Array.isArray(definition)) {
        throw new ToolRefused('tool', 'a tool is defined by an object');
    }
    if (definition.host === true && Object.isFrozen(definition)) return definition;

    for (const field of Object.keys(definition)) {
        // `host` and `modes` are worked out from the rest rather than given, so
        // they are taken and ignored rather than refused: a game that starts
        // from a ready-made definition and changes one field writes
        // `{ ...vehicleTool(), label: 'INSERT CAR' }`, and that spread carries
        // both. Anything else it does not recognise is refused by name.
        if (DERIVED_FIELDS.includes(field)) continue;
        if (!TOOL_FIELDS.includes(field)) throw new ToolRefused(field, 'not a field a tool definition has');
    }

    const { id } = definition;
    if (typeof id !== 'string' || !TOOL_ID.test(id)) {
        throw new ToolRefused('id', 'not an id: lower case words, hyphens inside a word, and a host\'s own name before a colon');
    }
    if (rows.some(tool => tool.id === id)) {
        throw new ToolRefused('id', `${id} is one of the builder's own tools`);
    }

    if (typeof definition.label !== 'string' || definition.label.trim() === '') {
        throw new ToolRefused('label', 'not the words the tile carries');
    }
    for (const field of ['hint', 'heading', 'mark']) {
        if (definition[field] != null && (typeof definition[field] !== 'string' || definition[field] === '')) {
            throw new ToolRefused(field, 'not text');
        }
    }
    if (definition.key != null && !TOOL_KEY_POOL.includes(definition.key)) {
        throw new ToolRefused('key', `not a key the palette may put a tool on: see TOOL_KEY_POOL`);
    }
    if (definition.after != null && typeof definition.after !== 'string') {
        throw new ToolRefused('after', 'not the id of the tile this one follows');
    }
    if (definition.mindsLasso != null && typeof definition.mindsLasso !== 'boolean') {
        throw new ToolRefused('mindsLasso', 'is true or false');
    }
    if (definition.draws != null && typeof definition.draws !== 'function') {
        throw new ToolRefused('draws', 'not a function');
    }

    const sections = readSections(definition.sections);
    const handlers = readHandlers(definition.handlers);
    if (sections.length === 0 && Object.keys(handlers).length === 0) {
        throw new ToolRefused('sections', 'a tool does its work through sections, handlers or both, and this has neither');
    }

    return Object.freeze({
        id,
        label: definition.label.trim(),
        hint: definition.hint ?? definition.label.trim(),
        heading: definition.heading ?? definition.label.trim().toUpperCase(),
        mark: definition.mark ?? null,
        key: definition.key ?? null,
        after: definition.after ?? null,
        mindsLasso: definition.mindsLasso === true,
        sections,
        modes: Object.freeze(sections.map(section => section.mode)),
        handlers: Object.freeze(handlers),
        draws: definition.draws ?? null,
        host: true
    });
}

/**
 * A tool's sections, each checked: one mode type, in the words of
 * `js/mode-types.js`, and the rest of the section is what that kind of section
 * is made of - the cards an `asset` offers, the fields a `config` holds, the
 * rows either steps. What each kind means, and what the builder does with it,
 * is `js/view/host-tools.js` and `docs/custom-tools.md`.
 */
function readSections(sections) {
    if (sections == null) return Object.freeze([]);
    if (!Array.isArray(sections)) throw new ToolRefused('sections', 'not a list of sections');

    const read = sections.map((section, at) => {
        const where = `sections[${at}]`;
        if (section == null || typeof section !== 'object') throw new ToolRefused(where, 'not a section');
        for (const field of Object.keys(section)) {
            if (!SECTION_FIELDS.includes(field)) throw new ToolRefused(`${where}.${field}`, 'not a field a section has');
        }
        if (!isModeType(section.mode)) {
            throw new ToolRefused(`${where}.mode`, 'not a mode type: see mode() in js/mode-types.js');
        }
        if (section.mode.kind === 'terrain') {
            throw new ToolRefused(`${where}.mode`, 'the ground is the sculpt group\'s, so a host\'s section may not be a terrain section');
        }
        if (section.id != null && typeof section.id !== 'string') throw new ToolRefused(`${where}.id`, 'not text');
        // A role names which of the builder's own pieces of machinery runs the
        // section, and each one has a kind it has to be: the world's vehicle is
        // an `asset` and its start point is a `config`. See `SECTION_ROLES`.
        if (section.role != null) {
            if (!(section.role in SECTION_ROLES)) {
                throw new ToolRefused(`${where}.role`, `not a role a section has: ${Object.keys(SECTION_ROLES).join(', ')}`);
            }
            if (SECTION_ROLES[section.role] !== section.mode.kind) {
                throw new ToolRefused(`${where}.role`, `a ${section.role} section is a ${SECTION_ROLES[section.role]} section, and this one is a ${section.mode.kind}`);
            }
        }
        if (section.heading != null && typeof section.heading !== 'string') throw new ToolRefused(`${where}.heading`, 'not text');
        // One line of words under the section, and words is all it is. It was
        // not checked, and `hostContent` writes it with `String`, so a section
        // that handed over an object drew `[object Object]` on the dock - which
        // the first photograph taken of a host's panel for the documentation is
        // what found. A declaration that is wrong is wrong when the module
        // loads, not when somebody first presses the tile.
        if (section.status != null && typeof section.status !== 'string') {
            throw new ToolRefused(`${where}.status`, 'not text: a status is one line of words');
        }
        if (section.cards != null && !Array.isArray(section.cards)) throw new ToolRefused(`${where}.cards`, 'not a list of cards');
        if (section.ranges != null && (typeof section.ranges !== 'object' || Array.isArray(section.ranges))) {
            throw new ToolRefused(`${where}.ranges`, 'not a set of declared ranges');
        }
        if (section.places != null && typeof section.places !== 'function') {
            throw new ToolRefused(`${where}.places`, 'not a function');
        }
        // The buttons on the section itself. A `data` section's work is
        // started from one of these - a file is nothing on the canvas, so
        // there is no press on the ground to start it with - and any section
        // may carry one. A press reaches the tool's own `action` handler with
        // the answer's id.
        for (const action of section.actions ?? []) {
            if (action == null || typeof action !== 'object' || typeof action.id !== 'string' || action.id === '') {
                throw new ToolRefused(`${where}.actions`, 'an answer is an object with an id');
            }
            if (typeof action.label !== 'string' || action.label === '') {
                throw new ToolRefused(`${where}.actions`, `${action.id} carries no words`);
            }
        }
        if (section.actions != null && !Array.isArray(section.actions)) {
            throw new ToolRefused(`${where}.actions`, 'not a list of answers');
        }
        for (const card of section.cards ?? []) {
            if (card == null || typeof card !== 'object' || typeof card.id !== 'string' || card.id === '') {
                throw new ToolRefused(`${where}.cards`, 'a card is an object with an id');
            }
        }
        return Object.freeze({
            id: section.id ?? modeSlug(section.mode),
            mode: section.mode,
            role: section.role ?? null,
            heading: section.heading ?? null,
            cards: Object.freeze([...(section.cards ?? [])].map(card => Object.freeze({ ...card }))),
            ranges: Object.freeze({ ...(section.ranges ?? {}) }),
            places: section.places ?? null,
            actions: Object.freeze([...(section.actions ?? [])].map(action => Object.freeze({ ...action }))),
            status: section.status ?? null
        });
    });

    const seen = new Set();
    for (const section of read) {
        if (seen.has(section.id)) throw new ToolRefused('sections', `two sections are called ${section.id}`);
        seen.add(section.id);
    }
    return Object.freeze(read);
}

/** A section's own id where it named none: its mode type, as a word a dock can key on. */
function modeSlug(mode) {
    return `${mode.verb}-${mode.kind}-${mode.subject.replace(':', '-')}`;
}

/** A tool's handlers, each checked for being a function and being one of `TOOL_HANDLERS`. */
function readHandlers(handlers) {
    if (handlers == null) return {};
    if (typeof handlers !== 'object' || Array.isArray(handlers)) throw new ToolRefused('handlers', 'not a set of handlers');

    const read = {};
    for (const [name, handler] of Object.entries(handlers)) {
        if (!TOOL_HANDLERS.includes(name)) throw new ToolRefused(`handlers.${name}`, 'not a handler a tool has');
        if (typeof handler !== 'function') throw new ToolRefused(`handlers.${name}`, 'not a function');
        read[name] = handler;
    }
    return read;
}

/**
 * A mount's whole tool list.
 *
 * @param {object} [options]
 * @param {object[]} [options.tools] the host's own definitions, in the order it
 *   gave them. Each is run through `defineTool` where it is not already one.
 * @param {string[]} [options.without] built-in ids this game has no use for -
 *   a driving game has no runway. `TOOLS_ALWAYS` may not be among them.
 * @param {string[]} [options.taken] key codes already spoken for: the keys the
 *   navigation in use is on, and the keys the host reserves. A tool is given
 *   the key it asked for only when nothing holds it.
 * @param {object[]} [options.rows] the built-in tools, for a test that wants
 *   to build a set out of its own.
 * @param {string[]} [options.builtIn] which of those work.
 * @returns {object} the set, frozen - see the table in `docs/custom-tools.md`.
 */
export function toolSet({
    tools = [], without = [], taken = [], rows = BUILD_TOOLS, builtIn = BUILT_TOOLS
} = {}) {
    if (!Array.isArray(tools)) throw new ToolRefused('tools', 'not a list of tool definitions');
    if (!Array.isArray(without)) throw new ToolRefused('without', 'not a list of ids');

    for (const id of without) {
        if (TOOLS_ALWAYS.includes(id)) {
            throw new ToolRefused('without', `${id} is one of the tools a builder always has`);
        }
    }

    const left = Object.freeze([...new Set(without.filter(id => rows.some(tool => tool.id === id)))]);
    const kept = rows.filter(tool => !left.includes(tool.id));
    const defined = tools.map(tool => defineTool(tool, { rows }));

    const names = new Set();
    for (const tool of defined) {
        if (names.has(tool.id)) throw new ToolRefused('id', `two tools are called ${tool.id}`);
        names.add(tool.id);
    }

    const held = new Set([
        ...kept.map(tool => tool.key).filter(Boolean),
        ...taken.filter(code => typeof code === 'string' && code !== '')
    ]);
    const placed = defined.map(tool => {
        const key = tool.key != null && !held.has(tool.key)
            ? tool.key
            : TOOL_KEY_POOL.find(code => !held.has(code)) ?? null;
        if (key != null) held.add(key);
        return key === tool.key ? tool : Object.freeze({ ...tool, key, asked: tool.key });
    });

    const all = Object.freeze(ordered(kept, placed));
    const ids = Object.freeze(all.map(tool => tool.id));
    const hostIds = Object.freeze(placed.map(tool => tool.id));
    const built = Object.freeze([...builtIn.filter(id => ids.includes(id)), ...hostIds]);

    const set = {
        /** Every row, in the order the palette draws them. */
        rows: all,
        ids,
        /** The ids that work, which is the ids the palette draws. */
        built,
        /** The host's own, in the order it gave them. */
        hostIds,
        /** The built-in ids this host left out. */
        left,
        /** `{ [id]: code }` as the tools were declared, after the keys were resolved. */
        keys: Object.freeze(Object.fromEntries(
            all.filter(tool => tool.key != null).map(tool => [tool.id, tool.key])
        )),

        row: (id) => buildTool(id, all),
        name: (id) => toolName(id, all),
        mark: (id) => toolMark(id, all),
        modes: (id) => toolModes(id, all),
        does: (id, verb, kind, subject = null) => toolDoes(id, verb, kind, subject, all),
        mindsLasso: (id) => mindsLasso(id, all),
        isBar: (id) => isPaletteBar(id, all),
        isTool: (id) => isBuildTool(id, all),
        isBuilt: (id) => isBuiltTool(id, built, all),
        isChoosable: (id) => isChoosableTool(id, built, all),
        isHost: (id) => hostIds.includes(id),
        palette: () => paletteTools(built, all),
        keyFor: (id) => toolKey(id, all),
        keyEntries: () => toolKeys(built, all),
        forKey: (code, keys = null) => toolForKey(code, keys, built, all),

        /** A host tool's handlers, its sections and its own drawing, or nothing. */
        handlers: (id) => buildTool(id, all)?.handlers ?? EMPTY,
        sections: (id) => buildTool(id, all)?.sections ?? NO_SECTIONS,
        draws: (id) => buildTool(id, all)?.draws ?? null,

        /** The same set with one more tool, or with one taken away. */
        with: (tool) => toolSet({ tools: [...defined, tool], without, taken, rows, builtIn }),
        withoutTool: (id) => toolSet({
            tools: defined.filter(tool => tool.id !== id),
            without: hostIds.includes(id) ? without : [...without, id],
            taken, rows, builtIn
        })
    };

    return Object.freeze(set);
}

const EMPTY = Object.freeze({});
const NO_SECTIONS = Object.freeze([]);

/**
 * The palette's order: the built-ins as the artwork stacks them, each host
 * tool after the tile it names, and one that names none last - but ahead of
 * the way out and the SAVE / LOAD bar, which stay at the foot of the column
 * whatever is added above them.
 *
 * A tool whose `after` names a tile that is not here - a built-in the host
 * left out, or a tool it never defined - goes where a tool naming none goes,
 * rather than being refused: a game that drops the runway should not also have
 * to rewrite the `after` of the tool it put beside it.
 */
function ordered(kept, placed) {
    const last = kept.filter(tool => tool.id === ACCEPT_TOOL || tool.id === FILES_TOOL);
    const column = kept.filter(tool => !last.includes(tool));
    const out = [...column];

    const byAfter = placed.filter(tool => out.some(each => each.id === tool.after)
        || placed.some(each => each.id === tool.after && each !== tool));
    const trailing = placed.filter(tool => !byAfter.includes(tool));

    // Walked until nothing moves, so a tool that follows another host's tool
    // lands behind it however the two were given.
    let waiting = [...byAfter];
    while (waiting.length > 0) {
        const next = waiting.filter(tool => out.some(each => each.id === tool.after));
        if (next.length === 0) {
            out.push(...waiting);
            break;
        }
        for (const tool of next) out.splice(out.findIndex(each => each.id === tool.after) + 1, 0, tool);
        waiting = waiting.filter(tool => !next.includes(tool));
    }

    return [...out, ...trailing, ...last];
}

/** The package's own tools and nothing else: what a reader handed no set reads. */
export const BUILTIN_TOOLS = toolSet();

/**
 * The one function a game hands `drawWorld` so that the things its own tools
 * placed are drawn its own way: every `draws` the set has, asked in the palette's
 * order until one answers.
 *
 * Null for a set whose tools all draw the usual way, which is every set until a
 * game asks - and null rather than a function that always answers nothing, so a
 * game that passes it on is passing on no hook at all and the drawing takes its
 * own fast path.
 *
 * Each `draws` is handed the placement and gives back the object to show, or
 * nothing for one to be drawn from its recipe like everything else. A game's
 * own code runs inside the drawing here, so one that throws is caught where it
 * is called - see `drawn` in `js/object-mesh.js` - and costs one thing rather
 * than the frame.
 */
export function drawnBy(tools = BUILTIN_TOOLS) {
    const drawing = tools.rows.filter(tool => typeof tool.draws === 'function');
    if (drawing.length === 0) return null;

    return (placement) => {
        for (const tool of drawing) {
            const own = tool.draws(placement);
            if (own != null) return own;
        }
        return null;
    };
}

/** True for a tool a host defined rather than one of the package's own. */
export function isHostTool(id, tools = BUILTIN_TOOLS) {
    return tools.isHost(id);
}

/**
 * What a tool's section does, written out, for a message or a page: the mode
 * types of every section, in order.
 */
export function toolSectionTypes(id, tools = BUILTIN_TOOLS) {
    return tools.sections(id).map(section => modeType(section.mode));
}
