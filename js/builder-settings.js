/**
 * Builder settings - the builder's own preferences: declared rows in groups
 * under headings, storage handed in, drawn into grouped lists in a card,
 * closed on `Escape` or `Backspace`, and ending on `BACK`. Pure module with no
 * DOM or Three.js dependency, so a plain object stands in for the browser's
 * storage under test.
 *
 * A builder setting is how the editor behaves and never what it builds. The
 * editor reads it - when a draft is kept without asking, how fast the view
 * moves - and nothing under `js/environment/` does: no placement carries one,
 * and the same placements build the same ground whoever's preferences were on
 * while they were built. It is stored under a key of its own, so a change of
 * shape in one of a game's own screens never costs these their values.
 *
 * The screen is reached from inside the builder - the gear on the palette's
 * header, or `O` - and from a row a game puts on its own settings, and `BACK`
 * returns to whichever opened it.
 *
 * ## What a host supplies
 *
 * Three things, each with the package's own answer behind it:
 *
 * | Row | Why it is a host's at all |
 * | --- | --- |
 * | The storage | Nothing here reaches for one. A game passes the browser's, its own, or none - and none simply means the rows read as their defaults and are not remembered. |
 * | The key it is stored under | A game that has already stored these under a name of its own passes it, so what its people set is still read after the switch. The same answer D3 gives the format's name, and `js/build-palette.js` the fold. |
 * | The title the card is headed | A game names the builder whatever its own menus name it. |
 *
 * What is not a host's is every row: the moments, the speeds, the grid, the
 * angle, the hold and the keys are the builder's own behaviour, and a game
 * that could redeclare them would be a game whose builder behaves differently
 * from the one its documentation describes. The rows a game *does* own are its
 * own screen's, and the one it needs from here is the row that opens this one.
 */

import {
    OPTION_ENTRY, TOGGLE_ENTRY, BACK_ENTRY, ACTION_ENTRY, TOGGLE_FIELD,
    optionEntryText, optionValueLabel, cycleOptionValue, isOptionValue
} from './support/panel-fields.js';
import { keyLabel } from './support/keys.js';
import { SELECT_HOLD_MODIFIERS, DEFAULT_SELECT_HOLD, selectHoldModifier } from './build-mode.js';
import { TOOL_KEY_POOL } from './build-tools.js';
import { EXPLORE_KEY, EXPLORE_KEY_POOL, stepExploreKey } from './explore.js';
import { BUILTIN_TOOLS } from './custom-tools.js';
import {
    NAVIGATION_CONTROLS, NAVIGATION_CONTROL_IDS, NAVIGATION_STYLES, NAVIGATION_STYLE_IDS,
    NAVIGATION_PRESSES, NAVIGATION_KEY_POOL, NAVIGATION_KEY_SETS, NAVIGATION_SCHEMES,
    BUILDER_SCHEME, NO_PRESS, NO_KEYS, DEFAULT_NAVIGATION_STYLES,
    navigationControl, navigationScheme, controlKey, controlKeys,
    navigationEntries, resolveNavigation, ownNavigationScheme,
    stepNavigationPress, stepNavigationKey, stepNavigationKeySet
} from './navigation.js';

/**
 * The name the preferences are kept under, which is this package's own. Every
 * call that touches the storage takes one instead, so a game that stored them
 * under a name of its own passes that - see the table above.
 */
export const BUILDER_SETTINGS_STORAGE_KEY = 'interactive-environment-builder.builder-settings';

/** What the card is headed, until a host heads it with a name of its own. */
export const BUILDER_SETTINGS_TITLE = 'BUILDER SETTINGS';

export const AUTO_ACCEPT_HEADING = 'AUTO ACCEPT';
export const VIEW_HEADING        = 'VIEW';
export const SNAPPING_HEADING    = 'SNAPPING';
export const NAVIGATION_HEADING  = 'NAVIGATION';
export const TOOL_KEYS_HEADING   = 'TOOL KEYS';

/**
 * The key this screen opens on, which is the key a game's own settings tend to
 * open on: inside the builder it opens the builder's.
 *
 * A game whose settings open on another key passes its own, so one key opens
 * settings everywhere. It is one of the keys `docs/host.md` lists as taken
 * while a canvas is open.
 */
export const BUILDER_SETTINGS_OPEN_KEYS = Object.freeze(['KeyO']);

// The headings the rows are drawn under. The cursor walks the screen as one
// list whichever group a row is in, so a group is a heading rather than a mode.
export const AUTO_ACCEPT_GROUP = 'autoAccept';
export const VIEW_GROUP        = 'view';
export const SNAPPING_GROUP    = 'snapping';
export const NAVIGATION_GROUP  = 'navigation';
export const TOOL_KEYS_GROUP   = 'toolKeys';
export const BUILDER_END_GROUP = 'end';

// A row that does something rather than holding a value, which the picker draws
// too: declared once, in the support layer, and published from here under the
// name it always had.
export { ACTION_ENTRY };

// The options by name, so what a setting drives is looked up by an id both
// sides agree on rather than by a string typed twice.
export const AUTO_ACCEPT_ALL_OPTION  = 'autoAcceptAll';
export const AUTO_ACCEPT_DRAW_OPTION = 'autoAcceptDraw';
export const AUTO_ACCEPT_EXIT_OPTION = 'autoAcceptExit';
export const AUTO_ACCEPT_TOOL_OPTION = 'autoAcceptTool';
export const CAMERA_SPEED_OPTION     = 'cameraSpeed';
export const EXPLORE_KEY_OPTION      = 'exploreKey';
export const GRID_SIZE_OPTION        = 'gridSize';
export const SNAP_ANGLE_OPTION       = 'snapAngle';
export const HOLD_SELECT_OPTION      = 'holdSelect';
export const SELECT_HOLD_KEY_OPTION  = 'selectHoldKey';
export const TOOL_KEYS_OPTION        = 'toolKeys';
export const NAVIGATION_BY_OPTION      = 'navigationBy';
export const NAVIGATION_PROGRAM_OPTION = 'navigationProgram';

/**
 * The two ways navigation is chosen, which is what `NAVIGATION BY` reads:
 * a program, whose presses the whole table then follows, or the controls one
 * row at a time.
 */
export const NAVIGATION_BY_PROGRAM = 'program';
export const NAVIGATION_BY_CONTROL = 'control';

/**
 * A camera control's own row, as `navPress:<control>`, `navKey:<control>` or
 * `navKeys:<control>` by what the control takes. The control is in the option's
 * name for the same reason a tool's is in `toolKey:<tool>`: every reader keys
 * off the option's id alone, and these are the only rows not written out by
 * hand.
 */
export const NAV_PRESS_OPTION_PREFIX = 'navPress:';
export const NAV_KEY_OPTION_PREFIX   = 'navKey:';
export const NAV_KEYS_OPTION_PREFIX  = 'navKeys:';
export const NAV_STYLE_OPTION_PREFIX = 'navStyle:';

/** The option id a control's press, key, key set or a style is stored under. */
export function navPressOption(control) { return `${NAV_PRESS_OPTION_PREFIX}${control}`; }
export function navKeyOption(control)   { return `${NAV_KEY_OPTION_PREFIX}${control}`; }
export function navKeysOption(control)  { return `${NAV_KEYS_OPTION_PREFIX}${control}`; }
export function navStyleOption(style)   { return `${NAV_STYLE_OPTION_PREFIX}${style}`; }

/** The option id a control takes, by what kind of input the control is moved on. */
export function navControlOption(control) {
    const moves = navigationControl(control)?.moves;
    if (moves === 'key')  return navKeyOption(control);
    if (moves === 'keys') return navKeysOption(control);
    return navPressOption(control);
}

/**
 * The control an option id names, or null for an option that is not a camera
 * control's. The prefix says what the row holds, so one reading answers all
 * three.
 */
export function navOptionControl(id) {
    if (typeof id !== 'string') return null;
    for (const prefix of [NAV_PRESS_OPTION_PREFIX, NAV_KEY_OPTION_PREFIX, NAV_KEYS_OPTION_PREFIX]) {
        if (id.startsWith(prefix)) return id.slice(prefix.length);
    }

    return null;
}

/** The style an option id names, or null for an option that is not a style's. */
export function navOptionStyle(id) {
    return typeof id === 'string' && id.startsWith(NAV_STYLE_OPTION_PREFIX)
        ? id.slice(NAV_STYLE_OPTION_PREFIX.length)
        : null;
}

/** True for any row of the navigation group, which is what a step of one has to seed first. */
export function isNavigationOption(id) {
    return id === NAVIGATION_BY_OPTION || id === NAVIGATION_PROGRAM_OPTION
        || navOptionControl(id) != null || navOptionStyle(id) != null;
}

/**
 * A tool's own key row, as `toolKey:<tool id>`. The id is in the option's name
 * rather than in a field beside it because every reader - the stored values,
 * the rows, `isOptionValue` - keys off the option's id alone, and a row per
 * tool is the only part of this screen whose rows are not written out by hand.
 */
export const TOOL_KEY_OPTION_PREFIX = 'toolKey:';

/** The option id a tool's key is stored and stepped under. */
export function toolKeyOption(id) {
    return `${TOOL_KEY_OPTION_PREFIX}${id}`;
}

/** The tool an option id names, or null for an option that is not a tool's key. */
export function toolKeyOptionTool(id) {
    return typeof id === 'string' && id.startsWith(TOOL_KEY_OPTION_PREFIX)
        ? id.slice(TOOL_KEY_OPTION_PREFIX.length)
        : null;
}

/**
 * The moments a pending draft can be kept without anybody being asked, each
 * the option that turns it on: the next press that draws, the way out, and
 * another tool. `ALL` is over the three of them.
 */
export const AUTO_ACCEPT_OPTIONS = Object.freeze({
    draw: AUTO_ACCEPT_DRAW_OPTION,
    exit: AUTO_ACCEPT_EXIT_OPTION,
    tool: AUTO_ACCEPT_TOOL_OPTION
});

export const RESET_BUILDER_SETTINGS_ID    = 'reset';
export const RESET_BUILDER_SETTINGS_LABEL = 'RESET TO DEFAULTS';
export const BUILDER_SETTINGS_BACK_ID     = 'back';
export const BUILDER_SETTINGS_BACK_LABEL  = 'BACK';

export const BUILDER_SETTINGS_CLOSE_KEYS = Object.freeze(['Escape', 'Backspace']);

/**
 * Where the screen was opened from, which is where `BACK` returns: the builder
 * - over its canvas, or its picker - or the game's own settings.
 */
export const BUILDER_SETTINGS_FROM_BUILDER  = 'builder';
export const BUILDER_SETTINGS_FROM_SETTINGS = 'settings';

/** What a box reads as, which is the same pair every box the builder draws offers. */
const BOX_VALUES = Object.freeze([
    Object.freeze({ value: true,  label: 'ON'  }),
    Object.freeze({ value: false, label: 'OFF' })
]);

/**
 * How fast the build camera's three gestures go together - an orbit, a pan and
 * the wheel's zoom - as a share of the speed they were made at.
 *
 * A trackpad and a wheel mouse want different speeds, which is the whole of
 * why the row is here. It is the canvas's own figure and not a game's: a
 * canvas is orbited from a distance nothing a game follows is orbited from, so
 * a game's own sensitivity would be the wrong number for it.
 */
export const CAMERA_SPEEDS = Object.freeze([
    Object.freeze({ value: 0.5, label: 'SLOW'   }),
    Object.freeze({ value: 1,   label: 'NORMAL' }),
    Object.freeze({ value: 2,   label: 'FAST'   })
]);

/**
 * How far apart the grid a snapped move lands on sits, in metres - which are
 * the canvas's own units.
 *
 * The switch is on the dock's bar rather than here, because it is turned on
 * and off while building and the size is set once: a setting reached for every
 * other placement is a setting in the wrong place. These are the sizes that
 * switch is for, and 10 metres is where it starts - fine enough to line a row
 * of buildings up, coarse enough that lining them up is one drag rather than
 * four.
 */
export const GRID_SIZES = Object.freeze([
    Object.freeze({ value: 5,   label: '5 M'   }),
    Object.freeze({ value: 10,  label: '10 M'  }),
    Object.freeze({ value: 25,  label: '25 M'  }),
    Object.freeze({ value: 50,  label: '50 M'  }),
    Object.freeze({ value: 100, label: '100 M' })
]);

/**
 * How far round a snapped turn lands, in degrees. 15 to start, which divides
 * every quarter turn and is a step fine enough to line a strip up against a
 * valley without being so fine that four presses are one visible degree.
 */
export const SNAP_ANGLES = Object.freeze([
    Object.freeze({ value: 5,  label: '5°'  }),
    Object.freeze({ value: 15, label: '15°' }),
    Object.freeze({ value: 30, label: '30°' }),
    Object.freeze({ value: 45, label: '45°' }),
    Object.freeze({ value: 90, label: '90°' })
]);

/**
 * The modifiers Select can be held on, as the row reads them. The three are
 * the builder's own - see `SELECT_HOLD_MODIFIERS` - so the row offers exactly
 * the keys the hold can be read on rather than a list that could drift from
 * them.
 */
export const SELECT_HOLD_VALUES = Object.freeze(
    SELECT_HOLD_MODIFIERS.map(entry => Object.freeze({ value: entry.value, label: entry.label }))
);

/**
 * The keys a tool's row steps over: every key the palette may use, as a reader
 * sees them. `TOOL_KEY_POOL` is the whole of it - 22 keys for 15 tools - so a
 * row always has somewhere to go, and `stepToolKey` is what keeps two tools
 * off one key while it goes there.
 */
export const TOOL_KEY_VALUES = Object.freeze(
    TOOL_KEY_POOL.map(code => Object.freeze({ value: code, label: keyLabel(code) }))
);

/**
 * The keys the `EXPLORE KEY` row steps over: the three letters a canvas reads
 * for nothing, then the pool a tool's key steps through - so somebody who wants
 * explore on a digit has it. `stepExploreKey` is what keeps the row off a key a
 * tool holds while it goes there, which is the rule a tool's own row steps
 * under.
 */
export const EXPLORE_KEY_VALUES = Object.freeze(
    EXPLORE_KEY_POOL.map(code => Object.freeze({ value: code, label: keyLabel(code) }))
);

/** The two values `NAVIGATION BY` reads, which is what the group under it follows. */
export const NAVIGATION_BY_VALUES = Object.freeze([
    Object.freeze({ value: NAVIGATION_BY_PROGRAM, label: '3D PROGRAM' }),
    Object.freeze({ value: NAVIGATION_BY_CONTROL, label: 'CAMERA CONTROL' })
]);

/**
 * The programs on offer, as the `PROGRAM` row reads them. The package's own
 * list is every scheme it ships; a host that narrows the list passes its own
 * options, built with `builderOptionsFor`.
 */
export function navigationProgramValues(schemes = NAVIGATION_SCHEMES) {
    return Object.freeze(schemes.map(scheme => Object.freeze({ value: scheme.id, label: scheme.name })));
}

/** Every press a control's row steps over, as a reader sees them. */
export const NAV_PRESS_VALUES = Object.freeze(
    NAVIGATION_PRESSES.map(press => Object.freeze({ value: press.id, label: press.label }))
);

/** Every key a single-key control's row steps over, `NONE` first. */
export const NAV_KEY_VALUES = Object.freeze([
    Object.freeze({ value: null, label: 'NONE' }),
    ...NAVIGATION_KEY_POOL.map(code => Object.freeze({ value: code, label: keyLabel(code) }))
]);

/** Every key set a direction control's row steps over. */
export const NAV_KEYS_VALUES = Object.freeze(
    NAVIGATION_KEY_SETS.map(set => Object.freeze({ value: set.id, label: set.label }))
);

/**
 * One row per camera control, in the control list's own order, built from
 * `NAVIGATION_CONTROLS` rather than written out: a control the list gains is a
 * row here with its own presses in it.
 *
 * Each row's default is what the builder's own scheme puts the control on, so a
 * screen read with nothing stored describes the table a canvas has always
 * answered to, and a control that scheme does not offer reads `NONE`.
 */
const NAVIGATION_CONTROL_OPTIONS = Object.freeze(NAVIGATION_CONTROLS.map(control => {
    const builder = navigationScheme(BUILDER_SCHEME);
    const entries = navigationEntries(builder, control.id);

    if (control.moves === 'key') {
        return Object.freeze({
            id: navKeyOption(control.id), control: control.id, label: control.label,
            note: control.what.toLowerCase(), group: NAVIGATION_GROUP,
            default: controlKey(builder, control.id), values: NAV_KEY_VALUES
        });
    }

    if (control.moves === 'keys') {
        const keys = controlKeys(builder, control.id);
        const named = NAVIGATION_KEY_SETS.find(set =>
            JSON.stringify(set.keys) === JSON.stringify(keys));
        return Object.freeze({
            id: navKeysOption(control.id), control: control.id, label: control.label,
            note: control.what.toLowerCase(), group: NAVIGATION_GROUP,
            default: named?.id ?? NO_KEYS, values: NAV_KEYS_VALUES
        });
    }

    return Object.freeze({
        id: navPressOption(control.id), control: control.id, label: control.label,
        note: control.what.toLowerCase(), group: NAVIGATION_GROUP,
        default: entries.find(entry => entry.press != null)?.press ?? NO_PRESS,
        values: NAV_PRESS_VALUES
    });
}));

/** One row per style, in the style list's order, each starting on the builder's own value. */
const NAVIGATION_STYLE_OPTIONS = Object.freeze(NAVIGATION_STYLES.map(style => Object.freeze({
    id: navStyleOption(style.id), style: style.id, label: style.label,
    note: style.note, group: NAVIGATION_GROUP,
    default: DEFAULT_NAVIGATION_STYLES[style.id],
    values: style.values
})));

/**
 * One row per tool that carries a key, in the palette's order, built from the
 * tools rather than written out: a tool added to the palette brings its key
 * with it, so it brings its row with it too. From Phase 17 that includes a
 * tool a game adds.
 */
function toolKeyOptions(tools = BUILTIN_TOOLS) {
    return tools.keyEntries().map(entry => Object.freeze({
        id: toolKeyOption(entry.id),
        tool: entry.id,
        label: tools.row(entry.id)?.label ?? entry.id.toUpperCase(),
        note: `the key that makes ${tools.name(entry.id)} live on a canvas`,
        group: TOOL_KEYS_GROUP,
        default: entry.key,
        values: TOOL_KEY_VALUES
    }));
}

/** The rows for the package's own tools, which is what the screen has by default. */
const TOOL_KEY_OPTIONS = Object.freeze(toolKeyOptions());

/**
 * The screen's options in the order they are drawn: `ALL` over the three
 * moments it covers, then the view, then snapping, then the keys a tool is
 * reached by - the hold that reaches Select, and a row for each tool's own
 * key.
 */
export const BUILDER_OPTIONS = Object.freeze([
    {
        id: AUTO_ACCEPT_ALL_OPTION,
        kind: TOGGLE_FIELD,
        label: 'ALL',
        note: 'every draft kept without being asked, at each moment below',
        group: AUTO_ACCEPT_GROUP,
        default: false,
        values: BOX_VALUES
    },
    {
        id: AUTO_ACCEPT_DRAW_OPTION,
        kind: TOGGLE_FIELD,
        label: 'WHEN DRAWING AGAIN',
        note: 'the next press that draws keeps what was drawn, and starts anew',
        group: AUTO_ACCEPT_GROUP,
        default: false,
        values: BOX_VALUES
    },
    {
        id: AUTO_ACCEPT_EXIT_OPTION,
        kind: TOGGLE_FIELD,
        label: 'WHEN LEAVING',
        note: 'the way out keeps the draft, and asks only whether to save',
        group: AUTO_ACCEPT_GROUP,
        default: false,
        values: BOX_VALUES
    },
    {
        id: AUTO_ACCEPT_TOOL_OPTION,
        kind: TOGGLE_FIELD,
        label: 'WHEN CHANGING TOOL',
        note: 'another tool keeps the draft rather than asking about it',
        group: AUTO_ACCEPT_GROUP,
        default: false,
        values: BOX_VALUES
    },
    {
        id: CAMERA_SPEED_OPTION,
        label: 'CAMERA SPEED',
        note: 'how fast the view orbits, pans and zooms over a canvas',
        group: VIEW_GROUP,
        default: 1,
        values: CAMERA_SPEEDS
    },
    {
        id: EXPLORE_KEY_OPTION,
        label: 'EXPLORE KEY',
        note: 'the key that puts the tools away to look round, and brings them back',
        group: VIEW_GROUP,
        default: EXPLORE_KEY,
        values: EXPLORE_KEY_VALUES
    },
    {
        id: GRID_SIZE_OPTION,
        label: 'GRID SIZE',
        note: 'how far apart a snapped move lands, with GRID on the dock',
        group: SNAPPING_GROUP,
        default: 10,
        values: GRID_SIZES
    },
    {
        id: SNAP_ANGLE_OPTION,
        label: 'ANGLE SIZE',
        note: 'how far round a snapped turn lands, with ANGLE on the dock',
        group: SNAPPING_GROUP,
        default: 15,
        values: SNAP_ANGLES
    },
    {
        id: NAVIGATION_BY_OPTION,
        label: 'NAVIGATION BY',
        note: 'a 3D program\'s own presses, or one camera control at a time',
        group: NAVIGATION_GROUP,
        default: NAVIGATION_BY_PROGRAM,
        values: NAVIGATION_BY_VALUES
    },
    {
        id: NAVIGATION_PROGRAM_OPTION,
        label: 'PROGRAM',
        note: 'the program whose presses the view follows',
        group: NAVIGATION_GROUP,
        default: BUILDER_SCHEME,
        values: navigationProgramValues()
    },
    ...NAVIGATION_CONTROL_OPTIONS,
    ...NAVIGATION_STYLE_OPTIONS,
    {
        id: HOLD_SELECT_OPTION,
        kind: TOGGLE_FIELD,
        label: 'HOLD FOR SELECT',
        note: 'a key held on a canvas reaches Select, and the release puts the tool back',
        group: TOOL_KEYS_GROUP,
        default: true,
        values: BOX_VALUES
    },
    {
        id: SELECT_HOLD_KEY_OPTION,
        label: 'HOLD KEY',
        note: 'the key it is held on - ALT and SHIFT are read with a press as well',
        group: TOOL_KEYS_GROUP,
        default: DEFAULT_SELECT_HOLD,
        values: SELECT_HOLD_VALUES
    },
    {
        id: TOOL_KEYS_OPTION,
        kind: TOGGLE_FIELD,
        label: 'A KEY FOR EACH TOOL',
        note: 'each tool below is chosen by its key, with no edit in hand',
        group: TOOL_KEYS_GROUP,
        default: true,
        values: BOX_VALUES
    },
    ...TOOL_KEY_OPTIONS
]);

/**
 * The screen's options for a host that narrows which programs it offers:
 * `BUILDER_OPTIONS` with the `PROGRAM` row's values read off the list it
 * offers, and nothing else touched.
 *
 * A host that offers none is answered with the whole list, which is what
 * `BUILDER_OPTIONS` already carries. The narrowing is a row of `docs/host.md`
 * rather than a thing a person sets, which is why it is an argument here and
 * not a row on the screen.
 */
export function builderOptionsFor({ schemes = NAVIGATION_SCHEMES, tools = BUILTIN_TOOLS } = {}) {
    // A `TOOL KEYS` row for each tool that carries a key, the host's own among
    // them, and none for a built-in the host left out: the rows are the mount's
    // tools, as the palette is, so a tool a game added is a row a person can
    // move its key on and a tool it dropped is not a row at all.
    return Object.freeze([
        ...BUILDER_OPTIONS
            .filter(option => toolKeyOptionTool(option.id) == null)
            .map(option => option.id === NAVIGATION_PROGRAM_OPTION
                ? Object.freeze({ ...option, values: navigationProgramValues(schemes) })
                : option),
        ...toolKeyOptions(tools)
    ]);
}

export function isBuilderSettingsCloseKey(code) {
    return BUILDER_SETTINGS_CLOSE_KEYS.includes(code);
}

/**
 * True for the key this screen opens on. A game whose settings open on another
 * key passes its own list, so the two open on one key.
 */
export function isBuilderSettingsOpenKey(code, keys = BUILDER_SETTINGS_OPEN_KEYS) {
    return keys.includes(code);
}

/** The option answering to an id, or null when the screen has no such option. */
export function builderOption(id, options = BUILDER_OPTIONS) {
    return options.find(option => option.id === id) ?? null;
}

export function defaultBuilderSettings(options = BUILDER_OPTIONS) {
    const values = {};
    for (const option of options) values[option.id] = option.default;
    return values;
}

/**
 * Reads the stored preferences. Anything other than a value this module
 * wrote - no key at all, a shape from another version, or a storage that
 * throws - reads as the default, and every value is checked on its own, so
 * one this version has never heard of does not cost the others their memory.
 */
export function readBuilderSettings(storage, options = BUILDER_OPTIONS, key = BUILDER_SETTINGS_STORAGE_KEY) {
    const values = defaultBuilderSettings(options);

    try {
        const stored = JSON.parse(storage?.getItem(key) ?? 'null');
        if (!stored || typeof stored !== 'object') return values;

        for (const option of options) {
            if (isOptionValue(option.id, stored[option.id], options)) values[option.id] = stored[option.id];
        }

        // A key stored for a tool this mount does not have is carried through
        // rather than dropped: a game that defines a tool for one kind of level
        // only, or a person who opens a second builder with a shorter palette,
        // should find their key where they left it when the tool is back. It is
        // carried and not read: nothing reads a value no option declares, and
        // `writeBuilderSettings` writes what it was handed, so leaving it in
        // `values` is the whole of what keeps it in the storage.
        for (const [id, value] of Object.entries(stored)) {
            if (id in values) continue;
            if (toolKeyOptionTool(id) == null || !TOOL_KEY_POOL.includes(value)) continue;
            values[id] = value;
        }
    } catch {
        return defaultBuilderSettings(options);
    }

    return values;
}

/**
 * Stores the preferences for the next session. A storage that refuses the
 * write costs them their memory and nothing else. Returns true when stored.
 */
export function writeBuilderSettings(storage, values, key = BUILDER_SETTINGS_STORAGE_KEY) {
    try {
        storage?.setItem(key, JSON.stringify(values));
        return storage != null;
    } catch {
        return false;
    }
}

/** The row an option is drawn as: a box for a toggle, and a stepped reading for anything else. */
function optionEntry(option, options) {
    if (option.kind === TOGGLE_FIELD) {
        return {
            kind: TOGGLE_ENTRY,
            group: option.group,
            option: option.id,
            id: option.id,
            label: option.label,
            note: option.note,
            value: option.default,
            locked: false,
            current: false
        };
    }

    return {
        kind: OPTION_ENTRY,
        group: option.group,
        id: option.id,
        label: option.label,
        note: option.note,
        value: option.default,
        valueLabel: optionValueLabel(option.id, option.default, options),
        current: false
    };
}

/** The screen's rows: every option, then the way back to the defaults, then the way out. */
export function builderSettingsEntries(options = BUILDER_OPTIONS) {
    return [
        ...options.map(option => optionEntry(option, options)),
        {
            kind: ACTION_ENTRY,
            group: BUILDER_END_GROUP,
            id: RESET_BUILDER_SETTINGS_ID,
            label: RESET_BUILDER_SETTINGS_LABEL,
            note: 'puts every row above back where it started',
            current: false
        },
        {
            kind: BACK_ENTRY,
            group: BUILDER_END_GROUP,
            id: BUILDER_SETTINGS_BACK_ID,
            label: BUILDER_SETTINGS_BACK_LABEL,
            note: '',
            current: false
        }
    ];
}

/**
 * A screen for a session: the storage it reads and writes through, the name it
 * is stored under and the title its card carries, each the host's where the
 * host said so.
 */
export function createBuilderSettingsState(storage = null, options = BUILDER_OPTIONS, {
    key = BUILDER_SETTINGS_STORAGE_KEY,
    title = BUILDER_SETTINGS_TITLE,
    schemes = NAVIGATION_SCHEMES,
    reservedKeys = []
} = {}) {
    const state = {
        open: false,
        // Where it was opened from, and so where `BACK` returns, while open.
        from: null,
        storage,
        key,
        title,
        options,
        // The navigation schemes on offer, and the keys a navigation row may
        // not step onto: a tool's, a command's, and the host's own. Both are
        // the host's to narrow, and both are read only by the navigation rows.
        schemes,
        reservedKeys,
        values: readBuilderSettings(storage, options, key),
        entries: builderSettingsEntries(options)
    };

    syncBuilderSettingsEntries(state);
    return state;
}

/** What the card is headed: the host's name for the builder, or the package's own. */
export function builderSettingsTitle(state) {
    return state?.title ?? BUILDER_SETTINGS_TITLE;
}

/**
 * True for a moment's row while `ALL` is on: it reads on, because it is, and
 * does not step, because `ALL` is what holds it there. Turning `ALL` off gives
 * back whatever the row was left on.
 */
export function isMomentLocked(state, id) {
    return Object.values(AUTO_ACCEPT_OPTIONS).includes(id) && state?.values?.[AUTO_ACCEPT_ALL_OPTION] === true;
}

/** Redraws the rows from the values behind them. */
export function syncBuilderSettingsEntries(state) {
    const options = state.options ?? BUILDER_OPTIONS;
    // While a program is chosen, the control and style rows read what *that*
    // program puts each control on rather than what is stored under them. They
    // are a readout of the scheme in force, and a readout that said something
    // else would be a list describing a press the view does not answer to,
    // which is the one thing the whole table exists to make impossible. What is
    // stored stays where it is, so `CAMERA CONTROL` finds the person's own
    // scheme again.
    const program = state.values?.[NAVIGATION_BY_OPTION] === NAVIGATION_BY_CONTROL
        ? null
        : navigationScheme(state.values?.[NAVIGATION_PROGRAM_OPTION], state.schemes ?? NAVIGATION_SCHEMES);

    for (const entry of state.entries ?? []) {
        if (entry.kind === OPTION_ENTRY) {
            entry.value = program != null && isNavigationRow(entry.id)
                ? navigationRowValue(program, entry.id)
                : state.values[entry.id];
            entry.valueLabel = optionValueLabel(entry.id, entry.value, options);
        }

        if (entry.kind === TOGGLE_ENTRY) {
            entry.locked = isMomentLocked(state, entry.option);
            entry.value = entry.locked || state.values[entry.option] === true;
        }

        entry.text = optionEntryText(entry);
    }

    return state.entries;
}

/** True for a row that is one camera control's or one style's, which a program drives. */
function isNavigationRow(id) {
    return navOptionControl(id) != null || navOptionStyle(id) != null;
}

/** What one of those rows reads under a scheme: the press, the key, the set or the style. */
function navigationRowValue(scheme, id) {
    const style = navOptionStyle(id);
    if (style != null) return scheme.styles?.[style] ?? DEFAULT_NAVIGATION_STYLES[style];

    const control = navOptionControl(id);
    const moves = navigationControl(control)?.moves;
    const entries = navigationEntries(scheme, control);

    if (moves === 'key') return controlKey(scheme, control);
    if (moves === 'keys') {
        const entry = entries.find(row => row.keys != null);
        return typeof entry?.keys === 'string' ? entry.keys : NO_KEYS;
    }

    return entries.find(row => row.press != null)?.press ?? NO_PRESS;
}

export function builderSettingsShowing(state) {
    return state?.open === true;
}

/**
 * Opens the screen, remembering where from - `BUILDER_SETTINGS_FROM_BUILDER`
 * or `BUILDER_SETTINGS_FROM_SETTINGS` - so `BACK` can return there. Returns
 * true when it opened; one already open is not opened again over itself.
 */
export function openBuilderSettings(state, from = BUILDER_SETTINGS_FROM_BUILDER) {
    if (builderSettingsShowing(state)) return false;
    state.open = true;
    state.from = from === BUILDER_SETTINGS_FROM_SETTINGS ? BUILDER_SETTINGS_FROM_SETTINGS : BUILDER_SETTINGS_FROM_BUILDER;
    syncBuilderSettingsEntries(state);
    return true;
}

/**
 * Closes the screen. Returns where it was opened from, which is where the
 * caller goes back to, or null when it was not open.
 */
export function closeBuilderSettings(state) {
    if (!builderSettingsShowing(state)) return null;
    state.open = false;
    return state.from;
}

/** The entry a row id belongs to, or null when the screen has no such row. */
export function builderSettingsEntry(state, id) {
    return state?.entries?.find(entry => entry.id === id) ?? null;
}

/** Writes one value and remembers it. Returns the option's id, or null when it was already that. */
function applyBuilderSetting(state, id, value) {
    if (state.values[id] === value) return null;
    state.values[id] = value;
    syncBuilderSettingsEntries(state);
    writeBuilderSettings(state.storage, state.values, state.key ?? BUILDER_SETTINGS_STORAGE_KEY);
    return id;
}

/** Turns a box over, unless `ALL` is holding it. */
function flipToggle(state, entry) {
    if (entry.locked) return null;
    return applyBuilderSetting(state, entry.option, !(state.values[entry.option] === true));
}

/**
 * Steps a tool's key on to the next key no other tool holds.
 *
 * Every tool's row offers the whole pool, so the plain step would walk one tool
 * onto a key another already has - and two tools on one key is a key that
 * chooses whichever the palette lists first, with nothing on either row to say
 * so. Walking past the taken ones instead means the rows can never disagree,
 * and no row has to be told which keys its neighbours hold.
 *
 * It walks at most as far as the pool is long, so a pool with nothing free in
 * it leaves the key where it was rather than looping.
 */
function stepToolKey(state, id, step) {
    const options = state.options ?? BUILDER_OPTIONS;
    const taken = new Set(options
        .filter(option => toolKeyOptionTool(option.id) != null && option.id !== id)
        .map(option => state.values[option.id]));

    let value = state.values[id];
    for (let walked = 0; walked < TOOL_KEY_POOL.length; walked++) {
        value = cycleOptionValue(id, value, step, options);
        if (!taken.has(value)) return applyBuilderSetting(state, id, value);
    }

    return null;
}

/**
 * Steps the explore key on to the next key nothing else on a canvas holds: a
 * tool's key as the rows stand now, and the keys the host reserves.
 *
 * It is the tools that are stepped past and not the other way round. Explore is
 * one key and the tools are fifteen, so the one row moves out of their way; a
 * tool's row never has to know explore is there, which is why `stepToolKey`
 * above is unchanged.
 */
function stepExploreKeyRow(state, step) {
    const options = state.options ?? BUILDER_OPTIONS;
    const taken = options
        .filter(option => toolKeyOptionTool(option.id) != null)
        .map(option => state.values[option.id]);

    return applyBuilderSetting(state, EXPLORE_KEY_OPTION, stepExploreKey(
        state.values[EXPLORE_KEY_OPTION], step, { reserved: [...taken, ...(state.reservedKeys ?? [])] }
    ));
}

/**
 * Steps one camera control's row, or one style's, passing over a press or a key
 * another control of the scheme already holds.
 *
 * **Changing one of these rows leaves the program's scheme and starts a scheme
 * of the person's own from it**, which is what the two lines below do: every
 * control row and every style row is first seeded from whatever the program on
 * screen puts it on, and `NAVIGATION BY` is turned to `CAMERA CONTROL`. Seeding
 * is what makes the person's own scheme start from the program they were
 * looking at rather than from the builder's own, and what the rows read before
 * the step is exactly what the view was answering to, so the step is a change of
 * one row and not of twelve.
 *
 * The rows are left where they are when the person goes back to a program, so
 * going back to `CAMERA CONTROL` finds the scheme they built still there.
 */
function stepNavigationRow(state, id, step) {
    const options = state.options ?? BUILDER_OPTIONS;
    if (state.values[NAVIGATION_BY_OPTION] !== NAVIGATION_BY_CONTROL) {
        seedNavigationRows(state);
        state.values[NAVIGATION_BY_OPTION] = NAVIGATION_BY_CONTROL;
    }

    const control = navOptionControl(id);
    if (control == null) {
        return applyBuilderSetting(state, id, cycleOptionValue(id, state.values[id], step, options));
    }

    const scheme = storedNavigationScheme(state);
    const moves = navigationControl(control)?.moves;
    const value = moves === 'key'
        ? stepNavigationKey(scheme, control, state.values[id], step, { reserved: state.reservedKeys ?? [] })
        : moves === 'keys'
            ? stepNavigationKeySet(control, state.values[id], step)
            : stepNavigationPress(scheme, control, state.values[id], step);

    return applyBuilderSetting(state, id, value);
}

/**
 * Writes every navigation row from the program on screen, so a scheme of the
 * person's own starts as a copy of the program they were on. A control the
 * program does not offer is seeded with nothing, which is what `NONE` reads as.
 */
function seedNavigationRows(state) {
    const scheme = navigationScheme(state.values[NAVIGATION_PROGRAM_OPTION], state.schemes ?? NAVIGATION_SCHEMES);

    for (const control of NAVIGATION_CONTROL_IDS) {
        const moves = navigationControl(control)?.moves;
        const entries = navigationEntries(scheme, control);

        if (moves === 'key') {
            state.values[navKeyOption(control)] = controlKey(scheme, control);
            continue;
        }

        if (moves === 'keys') {
            const entry = entries.find(row => row.keys != null);
            state.values[navKeysOption(control)] = typeof entry?.keys === 'string' ? entry.keys : NO_KEYS;
            continue;
        }

        state.values[navPressOption(control)] = entries.find(row => row.press != null)?.press ?? NO_PRESS;
    }

    for (const style of NAVIGATION_STYLE_IDS) {
        state.values[navStyleOption(style)] = scheme.styles?.[style] ?? DEFAULT_NAVIGATION_STYLES[style];
    }
}

/**
 * Steps a row on by one place either way: a box turns over, and a reading moves
 * along its settings. The rows that hold no value mean nothing to the arrows.
 * Returns the option's id when it moved, and null when nothing changed.
 */
export function adjustBuilderSetting(state, id, step) {
    if (!step) return null;

    const entry = builderSettingsEntry(state, id);
    if (entry?.kind === TOGGLE_ENTRY) return flipToggle(state, entry);

    const options = state.options ?? BUILDER_OPTIONS;
    if (!builderOption(id, options)) return null;
    if (id === EXPLORE_KEY_OPTION) return stepExploreKeyRow(state, step);
    if (toolKeyOptionTool(id) != null) return stepToolKey(state, id, step);
    if (navOptionControl(id) != null || navOptionStyle(id) != null) return stepNavigationRow(state, id, step);
    return applyBuilderSetting(state, id, cycleOptionValue(id, state.values[id], step, options));
}

/**
 * Puts every row back where it started, and writes that, so somebody who has
 * lost track of what they changed has one way back. It touches no world.
 * Returns true when anything changed.
 */
export function resetBuilderSettings(state) {
    const defaults = defaultBuilderSettings(state.options ?? BUILDER_OPTIONS);
    const changed = Object.keys(defaults).some(id => state.values[id] !== defaults[id]);
    state.values = defaults;
    syncBuilderSettingsEntries(state);
    writeBuilderSettings(state.storage, state.values, state.key ?? BUILDER_SETTINGS_STORAGE_KEY);
    return changed;
}

/**
 * Applies the row chosen.
 *
 * Returns `BUILDER_SETTINGS_BACK_ID` when the screen was closed - where it was
 * opened from is the caller's to read first, with `builderSettingsFrom` -
 * `RESET_BUILDER_SETTINGS_ID` when every row was put back, the option's id
 * when one was stepped, and null when the choice changed nothing.
 */
export function chooseBuilderSetting(state, id, step = 1) {
    if (id === BUILDER_SETTINGS_BACK_ID) {
        closeBuilderSettings(state);
        return BUILDER_SETTINGS_BACK_ID;
    }

    if (id === RESET_BUILDER_SETTINGS_ID) {
        resetBuilderSettings(state);
        return RESET_BUILDER_SETTINGS_ID;
    }

    // An option has no single thing to choose, so choosing one steps it on -
    // the same thing the arrows do to it.
    return adjustBuilderSetting(state, id, step);
}

/** Where the open screen was opened from, or null while it is shut. */
export function builderSettingsFrom(state) {
    return builderSettingsShowing(state) ? state.from : null;
}

/**
 * The moments auto accept covers, as the builder's state takes them: `all`
 * and each moment as it was left. `ALL` is read over the others where the
 * moment is asked about, not folded into them here, so turning it off gives
 * back what each was.
 */
export function builderAutoAccept(state) {
    const values = state?.values ?? {};
    return {
        all: values[AUTO_ACCEPT_ALL_OPTION] === true,
        draw: values[AUTO_ACCEPT_DRAW_OPTION] === true,
        exit: values[AUTO_ACCEPT_EXIT_OPTION] === true,
        tool: values[AUTO_ACCEPT_TOOL_OPTION] === true
    };
}

/**
 * How fast the build camera's gestures go, as a share of their own speed: one
 * of `CAMERA_SPEEDS`, which is all a read or a step ever leaves it on.
 */
export function builderCameraSpeed(state) {
    return state?.values?.[CAMERA_SPEED_OPTION] ?? 1;
}

/**
 * Puts the scheme a host says the builder should open on into the rows, without
 * storing it.
 *
 * A host's answer is where a person starts and not what they chose, so it is
 * written only where nothing has been stored - the caller checks that - and it
 * is not written back to the storage, so a person who never opens the settings
 * is never given a stored preference they did not set. The moment they do set
 * one, theirs is what is read.
 *
 * Returns true when the scheme was one the host offers and was written.
 */
export function setDefaultNavigationProgram(state, id) {
    const schemes = state?.schemes ?? NAVIGATION_SCHEMES;
    if (state?.values == null || !schemes.some(scheme => scheme.id === id)) return false;

    state.values[NAVIGATION_PROGRAM_OPTION] = id;
    state.values[NAVIGATION_BY_OPTION] = NAVIGATION_BY_PROGRAM;
    syncBuilderSettingsEntries(state);
    return true;
}

/** Which way navigation is being chosen: a program, or the controls one at a time. */
export function builderNavigationBy(state) {
    return state?.values?.[NAVIGATION_BY_OPTION] === NAVIGATION_BY_CONTROL
        ? NAVIGATION_BY_CONTROL
        : NAVIGATION_BY_PROGRAM;
}

/** Which program is chosen, whether or not the rows are following it. */
export function builderNavigationProgram(state) {
    return navigationScheme(state?.values?.[NAVIGATION_PROGRAM_OPTION], state?.schemes ?? NAVIGATION_SCHEMES).id;
}

/**
 * The scheme the control rows describe: the program's own, with every row the
 * person has moved written over it.
 *
 * A row on `NONE` takes the control off the scheme altogether, which is what a
 * control nothing answers to is. A key row on nothing does the same, and a
 * direction row on `NONE` likewise: there is no state in which a control is
 * both on a scheme and on nothing.
 */
function storedNavigationScheme(state) {
    const from = navigationScheme(state.values?.[NAVIGATION_PROGRAM_OPTION], state.schemes ?? NAVIGATION_SCHEMES);
    const controls = {};
    const styles = {};

    for (const control of NAVIGATION_CONTROL_IDS) {
        const moves = navigationControl(control)?.moves;
        const value = state.values?.[navControlOption(control)];

        if (moves === 'key') {
            controls[control] = value == null ? null : { key: value };
        } else if (moves === 'keys') {
            controls[control] = value == null || value === NO_KEYS ? null : { keys: value };
        } else {
            // A fly's keys are read while another control's press is held, so a
            // press row for it would be a second meaning for one press; what a
            // scheme of the person's own keeps is which control that is.
            controls[control] = value == null || value === NO_PRESS ? null : { press: value };
        }
    }

    for (const style of NAVIGATION_STYLE_IDS) {
        const value = state.values?.[navStyleOption(style)];
        if (value != null) styles[style] = value;
    }

    // What a fly is held with is the program's and is not a row: a fly has no
    // press of its own, so there is nothing on the screen to move it to.
    const held = navigationEntries(from, 'fly').find(entry => entry.while != null)?.while;
    if (held != null && controls.fly?.keys != null) controls.fly = { ...controls.fly, while: held };

    return ownNavigationScheme(from, { controls, styles });
}

/**
 * The navigation the view answers to: the chosen program's scheme, or the
 * person's own built from it, with every key it may not have taken out.
 *
 * `reserved` is what the scheme's keys are resolved against - a tool's key, a
 * command's, and a key the host says is its own - and the state carries the
 * host's own list, so a caller that passes none still gets that much. The
 * resolution is `js/navigation.js`'s; this is where the settings and the view
 * meet it.
 */
export function builderNavigation(state, { reserved = null } = {}) {
    const schemes = state?.schemes ?? NAVIGATION_SCHEMES;
    const chosen = builderNavigationBy(state) === NAVIGATION_BY_CONTROL
        ? storedNavigationScheme(state ?? { values: {} })
        : navigationScheme(state?.values?.[NAVIGATION_PROGRAM_OPTION], schemes);

    return resolveNavigation(chosen, { reserved: reserved ?? state?.reservedKeys ?? [] });
}

/**
 * The hold that reaches Select: `{ on, key }` - whether a key reaches it at
 * all, and the modifier it is held on, as `SELECT_HOLD_MODIFIERS` names one.
 *
 * Read where the key is read rather than inside the session, which holds the
 * hold itself and no preference - the same division the two snaps are under.
 */
export function builderSelectHold(state) {
    const values = state?.values ?? {};
    return {
        on: values[HOLD_SELECT_OPTION] !== false,
        key: selectHoldModifier(values[SELECT_HOLD_KEY_OPTION]) != null
            ? values[SELECT_HOLD_KEY_OPTION]
            : DEFAULT_SELECT_HOLD
    };
}

/**
 * The keys the tools are chosen on: `{ on, keys }` - whether a key chooses a
 * tool at all, and where each tool's key stands now, as `{ [tool id]: code }`
 * for `toolForKey`.
 *
 * Every tool that carries a key is in `keys`, at the palette's own key for any
 * that has not been moved, so a caller never has to fall back to the
 * declaration itself.
 */
export function builderToolKeys(state, tools = BUILTIN_TOOLS) {
    const values = state?.values ?? {};
    const keys = {};
    for (const entry of tools.keyEntries()) {
        const stored = values[toolKeyOption(entry.id)];
        keys[entry.id] = TOOL_KEY_POOL.includes(stored) ? stored : entry.key;
    }

    return { on: values[TOOL_KEYS_OPTION] !== false, keys };
}

/**
 * The key explore is switched on, as the row has it: the package's own where
 * nothing is stored and whatever was chosen where something is.
 *
 * Read by the keys, by the button and by the control list alike, so none of the
 * three can name a key the others do not answer to.
 */
export function builderExploreKey(state) {
    const stored = state?.values?.[EXPLORE_KEY_OPTION];
    return EXPLORE_KEY_POOL.includes(stored) ? stored : EXPLORE_KEY;
}

/**
 * How far a snapped move and a snapped turn land apart: `{ grid, angle }`, in
 * the canvas's units and in degrees. Read by `buildSnapSteps`, which is handed
 * these and the session's two switches and answers what a drag snaps to.
 */
export function builderSnapSizes(state) {
    const values = state?.values ?? {};
    return {
        grid: values[GRID_SIZE_OPTION] ?? GRID_SIZES[1].value,
        angle: values[SNAP_ANGLE_OPTION] ?? SNAP_ANGLES[1].value
    };
}
