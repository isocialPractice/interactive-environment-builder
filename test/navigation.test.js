/**
 * Navigation: the camera controls, the schemes, which control a press drives,
 * and the two rules a scheme may not break.
 *
 * Written new in Phase 16. The source this package was lifted out of has one
 * fixed table of four presses, so there was nothing here to port: what it
 * carries across is the table itself, as the `builder` scheme, and the first
 * case below is that table held to the gesture cases Phase 10 brought,
 * unchanged.
 *
 * The two rules, which are the cases the rest of this file exists for:
 *
 * 1. **One press, one meaning.** No scheme may put two camera controls on one
 *    press, and no scheme may take a press the canvas reads for something else
 *    without saying what that costs.
 * 2. **Keys follow a program only where the key is free.** A scheme never takes
 *    a key a tool or a command is on, nor one the host reserves.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    NAVIGATION_CONTROLS, NAVIGATION_CONTROL_IDS, NAVIGATION_STYLES, NAVIGATION_STYLE_IDS,
    NAVIGATION_PRESSES, NAVIGATION_SCHEMES, NAVIGATION_SCHEME_IDS, NAVIGATION_KEY_POOL,
    NAVIGATION_KEY_SETS, DEFAULT_NAVIGATION_STYLES, BUILDER_SCHEME, OWN_SCHEME, NO_PRESS, NO_KEYS,
    NAV_ORBIT, NAV_PAN, NAV_ZOOM, NAV_LOOK, NAV_FLY, NAV_ROLL, NAV_MOVE,
    NAV_FRAME_SELECTION, NAV_FRAME_ALL, NAV_RESET_VIEW,
    ORBIT_STYLE, ORBIT_ABOUT, ZOOM_CLOSES_ON, WHEEL_ZOOMS_IN,
    navigationControl, navigationScheme, navigationSchemes, navigationStyleRow, navigationPress,
    navigationEntries, offersControl, navigationStyle, navigationKeys, controlKey, controlKeys,
    controlPresses, flyWhile, navigationGesture, navigationMayClick, resolveNavigation,
    navigationIntent, isNavigationKey, isNavigationHeldKey,
    stepNavigationPress, stepNavigationKey, stepNavigationKeySet, ownNavigationScheme
} from '../js/navigation.js';
import { CAMERA_ORBIT, CAMERA_PAN, CAMERA_GESTURES, cameraGesture, pressMayClick } from '../js/build-camera.js';
import { reservedCommandKeys } from '../js/build-help.js';
import { SELECT_TOOL, BUILD_TOOLS, TOOL_KEY_POOL, toolKeys } from '../js/build-tools.js';

/** Every tool a press may be made with, which is what the one-meaning case walks. */
/**
 * Every tool a press may be read against, with two a game defined among them -
 * which is what Phase 17 added to this case.
 *
 * A game's own tool is never a scheme's: the camera's table is read first and a
 * host's handlers are handed what is left over. So the rule below has to hold
 * with a host's tools live exactly as it holds with the builder's own, and the
 * way to be sure of that is to walk them here rather than to reason about it.
 */
const HOST_TOOLS = Object.freeze(['demo:flag', 'demo:fence']);
const TOOLS = [...BUILD_TOOLS.map(tool => tool.id), ...HOST_TOOLS];

/** A press, as an event the readers take. */
const event = (press, extra = {}) => ({
    button: press.button,
    wheel: press.wheel === true,
    shiftKey: press.shift === true,
    ctrlKey: press.ctrl === true,
    altKey: press.alt === true,
    held: press.with != null ? [press.with] : [],
    clicks: press.clicks ?? 1,
    ...extra
});

// --- The default is today's table ------------------------------------------------------

/**
 * Phase 10's gesture cases, run against the default scheme word for word. They
 * were written before this module existed, against a frozen table of four
 * entries, and they pass unchanged: that is what "the default scheme is the
 * builder's own, and it is today's table exactly" has to mean to be worth
 * saying.
 */
test('the default scheme is the table a canvas always answered to, press for press', () => {
    assert.equal(NAVIGATION_SCHEMES[0].id, BUILDER_SCHEME, 'and it is the first scheme, so a bad value falls back to it');

    assert.equal(cameraGesture({ button: 0 }, SELECT_TOOL), CAMERA_ORBIT);
    assert.equal(cameraGesture({ button: 1 }, SELECT_TOOL), CAMERA_PAN);
    for (const tool of TOOLS) {
        assert.equal(cameraGesture({ button: 2, shiftKey: true }, tool), CAMERA_PAN, `in ${tool}`);
        assert.equal(cameraGesture({ button: 2 }, tool), CAMERA_ORBIT, `in ${tool}`);
    }
    assert.equal(cameraGesture({ button: 0, shiftKey: true }, SELECT_TOOL), null, 'shift at a left press is the selection\'s');
    assert.equal(cameraGesture({ button: 0 }, 'grass'), null, 'and a drawing tool\'s left drag is its own');
    assert.equal(cameraGesture({ button: 1 }, 'grass'), null);
    assert.equal(cameraGesture({ button: 3 }, SELECT_TOOL), null);

    // And the modifier the table never named is still not read: Ctrl is the
    // hold that reaches Select, so a Ctrl and left drag in Select orbits, which
    // is the one thing a press written out with every modifier would have lost.
    assert.equal(cameraGesture({ button: 0, ctrlKey: true }, SELECT_TOOL), CAMERA_ORBIT,
        'the hold that reaches Select still orbits on a left drag');
    assert.equal(cameraGesture({ button: 1, altKey: true }, SELECT_TOOL), CAMERA_PAN);
    assert.equal(cameraGesture({ button: 2, ctrlKey: true }, 'grass'), CAMERA_ORBIT);

    // The old table, read off the scheme rather than written out twice.
    assert.deepEqual(CAMERA_GESTURES.map(entry => [entry.gesture, entry.button, entry.shift, entry.tools]), [
        [CAMERA_ORBIT, 0, false, [SELECT_TOOL]],
        [CAMERA_ORBIT, 2, false, null],
        [CAMERA_PAN, 1, false, [SELECT_TOOL]],
        [CAMERA_PAN, 2, true, null]
    ]);
});

// --- The lists --------------------------------------------------------------------------

test('every control carries the names it goes by and what it does, and every style its values', () => {
    assert.deepEqual(NAVIGATION_CONTROL_IDS, [
        NAV_ORBIT, NAV_PAN, NAV_ZOOM, 'dolly', NAV_LOOK, NAV_FLY, 'walk', NAV_ROLL, NAV_MOVE,
        NAV_FRAME_SELECTION, NAV_FRAME_ALL, NAV_RESET_VIEW
    ], 'in the order the control list reads and a scheme\'s keys are resolved in');

    for (const control of NAVIGATION_CONTROLS) {
        assert.equal(navigationControl(control.id), control);
        assert.ok(control.label === control.label.toUpperCase(), `${control.id} is labelled as the rows are`);
        assert.ok(control.what.length > 10, `${control.id} says what it does`);
        assert.ok(['press', 'key', 'keys'].includes(control.moves), `${control.id} says what moves it`);
        assert.ok(Array.isArray(control.also));
    }
    assert.equal(navigationControl('tumble'), null, 'and a name a control goes by is not a control');

    assert.deepEqual(NAVIGATION_STYLE_IDS, [ORBIT_STYLE, ORBIT_ABOUT, ZOOM_CLOSES_ON, WHEEL_ZOOMS_IN]);
    for (const style of NAVIGATION_STYLES) {
        assert.equal(navigationStyleRow(style.id), style);
        assert.ok(style.values.length >= 2, `${style.id} is a choice`);
        assert.equal(DEFAULT_NAVIGATION_STYLES[style.id], style.values[0].value,
            'and what it starts on is its first value, which is what the builder shipped with');
    }
    assert.deepEqual(DEFAULT_NAVIGATION_STYLES, {
        [ORBIT_STYLE]: 'turntable', [ORBIT_ABOUT]: 'target',
        [ZOOM_CLOSES_ON]: 'pointer', [WHEEL_ZOOMS_IN]: 'forward'
    }, 'a turntable about the target, the wheel closing on the pointer and pushing away to come nearer');
});

test('every scheme is read by its id, and a name no list carries falls back to the builder\'s own', () => {
    for (const id of NAVIGATION_SCHEME_IDS) assert.equal(navigationScheme(id).id, id);
    assert.equal(navigationScheme('acme-modeller').id, BUILDER_SCHEME, 'a scheme nobody ships');
    assert.equal(navigationScheme(null).id, BUILDER_SCHEME, 'a value stored before any of this existed');
    assert.equal(navigationScheme(undefined).id, BUILDER_SCHEME);

    // Every program names the page its rows were checked against, and says
    // which of them the page did not settle.
    for (const scheme of NAVIGATION_SCHEMES) {
        assert.ok(scheme.name === scheme.name.toUpperCase(), `${scheme.id} is named as a row reads`);
        assert.ok(scheme.note.length > 10, `${scheme.id} says what it is`);
        assert.ok(Array.isArray(scheme.unchecked));
        assert.ok(Array.isArray(scheme.costs));
        if (scheme.id === BUILDER_SCHEME) {
            assert.equal(scheme.source, null, 'the builder\'s own follows no program');
            continue;
        }
        assert.match(scheme.source, /^[a-z0-9.-]+\.[a-z]{2,}\//, `${scheme.id} names the page it was checked against`);
        for (const row of scheme.unchecked) {
            assert.ok(navigationControl(row) != null || navigationStyleRow(row) != null,
                `${scheme.id} marks ${row} unchecked, which is neither a control nor a style`);
        }
    }
});

test('the schemes on offer are the host\'s to narrow and to add to, and always carry the builder\'s own', () => {
    assert.deepEqual(navigationSchemes().map(scheme => scheme.id), NAVIGATION_SCHEME_IDS);

    const two = navigationSchemes({ offer: ['blender', 'maya'] });
    assert.deepEqual(two.map(scheme => scheme.id), [BUILDER_SCHEME, 'blender', 'maya'],
        'the builder\'s own first, because a stored value that means nothing reads as it');

    const own = Object.freeze({ id: 'acme', name: 'ACME', note: 'a game\'s own', controls: {}, styles: {} });
    assert.deepEqual(navigationSchemes({ offer: ['acme'], add: own }).map(scheme => scheme.id),
        [BUILDER_SCHEME, 'acme'], 'a scheme of a game\'s own, offered by name');
    assert.deepEqual(navigationSchemes({ add: [own] }).map(scheme => scheme.id).at(-1), 'acme',
        'and with no narrowing it goes on the end of the whole list');
    assert.deepEqual(navigationSchemes({ offer: ['acme'] }).map(scheme => scheme.id), [BUILDER_SCHEME],
        'a scheme offered and never added is not a scheme');
    assert.deepEqual(navigationSchemes({ offer: [], add: [null, {}] }).map(scheme => scheme.id), [BUILDER_SCHEME]);
    assert.deepEqual(navigationSchemes({ offer: [BUILDER_SCHEME, BUILDER_SCHEME] }).map(scheme => scheme.id),
        [BUILDER_SCHEME], 'and no scheme is in the list twice');
});

// --- Which control a press drives -----------------------------------------------------

test('each program\'s scheme answers its own table', () => {
    const table = {
        blender:      { orbit: { button: 1 }, pan: { button: 1, shiftKey: true }, zoom: { button: 1, ctrlKey: true } },
        rhino:        { orbit: { button: 2 }, pan: { button: 2, shiftKey: true }, zoom: { button: 2, ctrlKey: true } },
        solidworks:   { orbit: { button: 1 }, pan: { button: 1, ctrlKey: true }, zoom: { button: 1, shiftKey: true }, roll: { button: 1, altKey: true } },
        sketchup:     { orbit: { button: 1 }, pan: { button: 1, shiftKey: true } },
        maya:         { orbit: { button: 0, altKey: true }, pan: { button: 1, altKey: true }, zoom: { button: 2, altKey: true } },
        '3ds-max':    { orbit: { button: 1, altKey: true }, pan: { button: 1 }, zoom: { button: 1, ctrlKey: true, altKey: true } },
        fusion:       { orbit: { button: 1, shiftKey: true }, pan: { button: 1 }, frameAll: { button: 1, clicks: 2 } },
        freecad:      { orbit: { button: 0, held: [1] }, pan: { button: 1 } },
        unity:        { orbit: { button: 0, altKey: true }, pan: { button: 1 }, zoom: { button: 2, altKey: true }, look: { button: 2 } },
        unreal:       { orbit: { button: 0, altKey: true }, pan: { button: 1, altKey: true }, zoom: { button: 2, altKey: true }, look: { button: 2 } },
        godot:        { orbit: { button: 1 }, pan: { button: 1, shiftKey: true }, zoom: { button: 1, ctrlKey: true }, look: { button: 2 } }
    };

    for (const [id, presses] of Object.entries(table)) {
        const scheme = navigationScheme(id);
        for (const [control, press] of Object.entries(presses)) {
            assert.equal(navigationGesture(press, 'grass', scheme), control,
                `${id}: the press for ${control} drives something else`);
        }
        // Every one of them zooms on the wheel, which every program does and
        // which a canvas has to have somewhere.
        assert.equal(navigationGesture({ wheel: true }, 'grass', scheme), NAV_ZOOM, `${id} zooms on the wheel`);
    }
});

/**
 * The first of the two rules: **one press, one meaning.**
 *
 * Every scheme, every tool, every button and every set of modifiers, with the
 * two-button and double-click presses thrown in: a press may answer only one
 * camera control, and where more than one row could answer it, one of them is
 * more specific than every other.
 *
 * It is written as "one most specific row" rather than "one row at all"
 * because a press of a different shape is a press that contains a plainer one.
 * Fusion pans on a middle drag and fits the view on a double middle click: the
 * second click of that double click is also a middle press, so both rows answer
 * it and the double click is the reading - which is also what the program does,
 * the view having panned by a pixel or two on the first click. What a scheme
 * may not have is a *tie*: two rows that answer one press and name the same
 * much of it, which is a press the control list cannot say the meaning of
 * whichever row it is written on.
 */
test('no press drives two camera controls, in any scheme or any tool', () => {
    for (const id of NAVIGATION_SCHEME_IDS) {
        const scheme = navigationScheme(id);
        for (const tool of TOOLS) {
            for (const button of [0, 1, 2]) {
                for (const shiftKey of [false, true]) {
                    for (const ctrlKey of [false, true]) {
                        for (const altKey of [false, true]) {
                            for (const held of [[], [0], [1], [2]]) {
                                for (const clicks of [1, 2]) {
                                    const press = { button, shiftKey, ctrlKey, altKey, held, clicks };
                                    assertOneMeaning(scheme, id, tool, press);
                                }
                            }
                        }
                    }
                }
            }

            // And the wheel, under every modifier.
            for (const shiftKey of [false, true]) {
                for (const ctrlKey of [false, true]) {
                    for (const altKey of [false, true]) {
                        assertOneMeaning(scheme, id, tool, { wheel: true, shiftKey, ctrlKey, altKey });
                    }
                }
            }
        }
    }
});

/**
 * One press, one meaning, for one press: of every row that answers it, one
 * names more of it than any other, and that one is what the handler reads.
 */
function assertOneMeaning(scheme, id, tool, press) {
    const answered = [];
    for (const control of NAVIGATION_CONTROL_IDS) {
        for (const entry of controlPresses(scheme, control)) {
            if (matches(entry, press, tool)) answered.push({ control, depth: specificity(entry) });
        }
    }

    if (answered.length === 0) {
        assert.equal(navigationGesture(press, tool, scheme), null,
            `${id}, ${tool}: nothing answers ${JSON.stringify(press)} and something drives it`);
        return;
    }

    const deepest = Math.max(...answered.map(row => row.depth));
    const top = [...new Set(answered.filter(row => row.depth === deepest).map(row => row.control))];
    assert.equal(top.length, 1,
        `${id}, ${tool}: ${JSON.stringify(press)} drives ${top.join(' and ')}, and neither names more of it`);
    assert.equal(navigationGesture(press, tool, scheme), top[0],
        `${id}, ${tool}: ${JSON.stringify(press)} reads as something other than the row that names most of it`);
}

/** How much of a press a row names, which is what decides between two that answer it. */
function specificity(press) {
    return (press.with != null ? 10 : 0) + (press.clicks != null ? 10 : 0)
        + (press.shift != null ? 1 : 0) + (press.ctrl != null ? 1 : 0) + (press.alt != null ? 1 : 0);
}

/** Whether a scheme's press answers an event, read the way the module reads it. */
function matches(press, e, tool) {
    if (press.wheel === true) {
        if (e.wheel !== true) return false;
    } else if (press.button !== e.button) {
        return false;
    }
    if (press.shift != null && press.shift !== Boolean(e.shiftKey)) return false;
    if (press.ctrl != null && press.ctrl !== Boolean(e.ctrlKey)) return false;
    if (press.alt != null && press.alt !== Boolean(e.altKey)) return false;
    if (press.with != null && !(e.held ?? []).includes(press.with)) return false;
    if (press.clicks != null && press.clicks !== (e.clicks ?? 1)) return false;
    if (press.tools != null && !press.tools.includes(tool)) return false;
    return true;
}

/**
 * The other half of the first rule: a scheme that takes a press the canvas
 * already reads says what that costs.
 *
 * It does take it. Alt and a left drag orbits in three of the engines below and
 * cuts a shape from three of the tools here, and a person on that scheme has to
 * be able to reach the view: the camera wins, and the row says so, which is the
 * arrangement the hold for Select is already under for Alt and Shift. What this
 * case holds is that it is written down and not just true.
 */
test('every press a scheme takes from the canvas is a press its row says it costs', () => {
    // The press the canvas reads for something that is not the camera at all:
    // Alt and a left drag, which cuts a shape from the lasso's selection, from
    // Extrude's region and from what Erase has taken away. The right drag is
    // not on this list, because the builder's own scheme turns the view on it
    // too: a scheme that looks on it instead takes nothing from the canvas, it
    // reads the press differently.
    const cuts = 'alt-left';

    for (const id of NAVIGATION_SCHEME_IDS) {
        const scheme = navigationScheme(id);
        const takes = (press) => NAVIGATION_CONTROL_IDS.some(control =>
            navigationEntries(scheme, control).some(entry => entry.press === press));

        if (takes(cuts)) {
            const said = scheme.costs.find(cost => cost.press === cuts);
            assert.ok(said != null, `${id} takes ${cuts} and says nothing about it`);
            assert.match(said.what, /lasso|Extrude|Erase/, `${id}'s line about ${cuts} does not say what it costs`);
        }

        // And every line a scheme carries is about a press it really takes, so
        // a press moved off a scheme takes its line with it rather than leaving
        // a warning about something that no longer happens.
        for (const cost of scheme.costs) {
            assert.ok(takes(cost.press), `${id} says ${cost.press} costs something and is not on it`);
            assert.ok(cost.what.length > 10, `${id}'s line about ${cost.press} says nothing`);
        }
    }

    // And the two clicks the editor cannot lose: a right click opens the popup
    // and Select's plain left click picks, whichever scheme is chosen. Neither
    // reads a scheme at all, which is why no case here can be the one that
    // catches a scheme taking them.
    for (const id of NAVIGATION_SCHEME_IDS) {
        for (const tool of TOOLS) {
            assert.equal(pressMayClick({ button: 2 }, tool), 'menu', `a right click in ${tool} under ${id}`);
            assert.equal(navigationMayClick({ button: 2 }, tool), 'menu');
        }
        assert.equal(pressMayClick({ button: 0 }, SELECT_TOOL), 'pick', `Select's click under ${id}`);
    }
    assert.equal(navigationMayClick({ button: 0, shiftKey: true }, SELECT_TOOL), null, 'but not with a modifier');
    assert.equal(navigationMayClick({ button: 0, altKey: true }, SELECT_TOOL), null);
    assert.equal(navigationMayClick({ button: 0, ctrlKey: true }, SELECT_TOOL), null);
    assert.equal(navigationMayClick({ button: 2, altKey: true }, 'grass'), null);
    assert.equal(navigationMayClick({ button: 0 }, 'grass'), null, 'and another tool\'s left press is its own');
    assert.equal(navigationMayClick({ button: 1 }, SELECT_TOOL), null);
    assert.equal(navigationMayClick({}, SELECT_TOOL), null);
});

// --- Keys -------------------------------------------------------------------------------

/**
 * The second rule: **a scheme never takes a key the canvas reads for something
 * else.**
 *
 * Every scheme is resolved against the keys the commands and the tools hold,
 * which is what the view resolves it against, and not one of those keys comes
 * out the other side on a camera control.
 */
test('no scheme takes a key a tool, a command or the host holds', () => {
    const reserved = reservedCommandKeys({});
    // The fly is left out, and only the fly: its keys are read while its press
    // is held and at no other moment, so a key the canvas reads the rest of the
    // time is a key a fly may still have. The case at the foot of this file is
    // where that exception is held to being just those two keys.
    const keysOf = (scheme) => NAVIGATION_CONTROL_IDS
        .filter(control => control !== NAV_FLY)
        .flatMap(control => [controlKey(scheme, control), ...Object.values(controlKeys(scheme, control)).flat()])
        .filter(code => code != null);

    for (const id of NAVIGATION_SCHEME_IDS) {
        const resolved = resolveNavigation(navigationScheme(id), { reserved });
        for (const code of keysOf(resolved)) {
            assert.ok(!reserved.includes(code), `${id} keeps ${code}, which the canvas reads for something else`);
        }
    }

    // A host's own keys are reserved the same way, and a scheme whose key is one
    // of them falls back to the builder's own key for that control.
    const hostKeys = resolveNavigation(navigationScheme('blender'), {
        reserved: [...reserved, 'NumpadDecimal']
    });
    assert.equal(controlKey(hostKeys, NAV_FRAME_SELECTION), 'KeyF',
        'Blender frames the selection on the numpad\'s point, and a host that reserves it leaves the builder\'s own F');
    assert.deepEqual(hostKeys.dropped, [{ control: NAV_FRAME_SELECTION, key: 'NumpadDecimal', instead: 'KeyF' }]);
    assert.equal(controlKey(hostKeys, NAV_FRAME_ALL), 'Home', 'and the rest of the scheme is untouched');

    // And a host that reserves both is a host whose builder frames nothing by
    // key, which is the row the control list then does not carry.
    const neither = resolveNavigation(navigationScheme('blender'), {
        reserved: [...reserved, 'NumpadDecimal', 'KeyF']
    });
    assert.equal(controlKey(neither, NAV_FRAME_SELECTION), null);
});

test('two controls of one scheme never land on one key, the earlier of them keeping it', () => {
    const reserved = reservedCommandKeys({});

    // SolidWorks fits the view on `F`, which is the builder's own key for
    // framing the selection. The program's key wins, and the selection has
    // nothing left to fall back to: the control list says it has no key.
    const solid = resolveNavigation(navigationScheme('solidworks'), { reserved });
    assert.equal(controlKey(solid, NAV_FRAME_ALL), 'KeyF');
    assert.equal(controlKey(solid, NAV_FRAME_SELECTION), null, 'and the selection loses its key under that scheme');

    // Written out as a scheme that wants one key twice, so the rule is held
    // rather than only observed where a program happens to show it.
    const both = resolveNavigation(Object.freeze({
        id: 'acme', name: 'ACME', note: 'two controls, one key', unchecked: [], costs: [],
        controls: Object.freeze({
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'Home' }]),
            [NAV_FRAME_ALL]:       Object.freeze([{ key: 'Home' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: {}
    }), { reserved });
    assert.equal(controlKey(both, NAV_FRAME_SELECTION), 'Home', 'the first control in the list\'s order gets it');
    assert.equal(controlKey(both, NAV_FRAME_ALL), null);
    assert.equal(controlKey(both, NAV_RESET_VIEW), null);
    assert.deepEqual(both.dropped.map(row => row.control), [NAV_FRAME_ALL, NAV_RESET_VIEW]);
});

test('a key a program holds and the canvas does not falls back to the builder\'s own key for that control', () => {
    // A scheme that frames the selection on `End`, with `End` reserved: the
    // control falls back to `F`, which is what the builder's own puts it on.
    const scheme = resolveNavigation(Object.freeze({
        id: 'acme', name: 'ACME', note: 'frames on a key a host took', unchecked: [], costs: [],
        controls: Object.freeze({ [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'End' }]) }),
        styles: {}
    }), { reserved: [...reservedCommandKeys({}), 'End'] });

    assert.equal(controlKey(scheme, NAV_FRAME_SELECTION), 'KeyF');
    assert.deepEqual(scheme.dropped, [{ control: NAV_FRAME_SELECTION, key: 'End', instead: 'KeyF' }],
        'and the fall back is recorded, so the control list can say what the real key is');
});

test('a direction set keeps the keys that are free and goes whole when one direction has none', () => {
    const builder = resolveNavigation(navigationScheme(BUILDER_SCHEME), { reserved: reservedCommandKeys({}) });
    assert.deepEqual(controlKeys(builder, NAV_MOVE), {
        forward: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'],
        back: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight']
    }, 'nothing reads those eight, so the move keeps all of them');

    // A host that reserves the letters keeps the arrows.
    const arrows = resolveNavigation(navigationScheme(BUILDER_SCHEME), {
        reserved: [...reservedCommandKeys({}), 'KeyW', 'KeyA', 'KeyS', 'KeyD']
    });
    assert.deepEqual(controlKeys(arrows, NAV_MOVE), {
        forward: ['ArrowUp'], left: ['ArrowLeft'], back: ['ArrowDown'], right: ['ArrowRight']
    });

    // And one that reserves a whole direction loses the move: three quarters of
    // a move across the ground is worse than none, because a person who can go
    // three ways and not the fourth has a view that will not come back.
    const none = resolveNavigation(navigationScheme(BUILDER_SCHEME), {
        reserved: [...reservedCommandKeys({}), 'KeyW', 'ArrowUp']
    });
    assert.deepEqual(controlKeys(none, NAV_MOVE), {});
    assert.deepEqual(none.dropped, [{ control: NAV_MOVE, keys: 'wasd-arrows' }]);
});

test('the keys a control is on are read back, and a key nothing is on is not', () => {
    const builder = navigationScheme(BUILDER_SCHEME);
    assert.equal(isNavigationKey(builder, NAV_MOVE, 'KeyW'), true);
    assert.equal(isNavigationKey(builder, NAV_MOVE, 'ArrowLeft'), true);
    assert.equal(isNavigationKey(builder, NAV_MOVE, 'KeyQ'), false);
    assert.equal(isNavigationKey(builder, NAV_MOVE, null), false);
    assert.equal(isNavigationKey(builder, NAV_RESET_VIEW, 'Home'), true);
    assert.equal(isNavigationKey(builder, NAV_FRAME_SELECTION, 'KeyF'), true);
    assert.equal(isNavigationKey(builder, NAV_FRAME_ALL, 'Home'), false, 'the builder\'s own has no frame all');
    assert.equal(isNavigationHeldKey(builder, 'KeyW'), true, 'a move key is read by the frame rather than the event');
    assert.equal(isNavigationHeldKey(builder, 'Home'), false, 'and a key that acts at once is not');

    const unity = navigationScheme('unity');
    assert.equal(isNavigationKey(unity, NAV_FLY, 'KeyE'), true);
    assert.equal(isNavigationKey(unity, NAV_FLY, 'KeyQ'), true);
    assert.equal(isNavigationHeldKey(unity, 'KeyQ'), true, 'a fly\'s keys are held too');
    assert.equal(flyWhile(unity), NAV_LOOK, 'and they are only read while the look is held');
    assert.equal(flyWhile(navigationScheme(BUILDER_SCHEME)), null, 'a scheme with no fly holds nothing');
});

test('which way the keys held move the view, with opposite keys cancelling', () => {
    const builder = navigationScheme(BUILDER_SCHEME);
    assert.deepEqual(navigationIntent(builder, NAV_MOVE, new Set(['KeyW'])), { forward: 1, right: 0, up: 0 });
    assert.deepEqual(navigationIntent(builder, NAV_MOVE, new Set(['ArrowUp', 'ArrowRight'])), { forward: 1, right: 1, up: 0 });
    assert.deepEqual(navigationIntent(builder, NAV_MOVE, new Set(['KeyW', 'ArrowDown'])), { forward: 0, right: 0, up: 0 });
    assert.deepEqual(navigationIntent(builder, NAV_MOVE, new Set()), { forward: 0, right: 0, up: 0 });
    assert.deepEqual(navigationIntent(builder, NAV_MOVE, undefined), { forward: 0, right: 0, up: 0 });

    const unity = navigationScheme('unity');
    assert.deepEqual(navigationIntent(unity, NAV_FLY, new Set(['KeyE'])), { forward: 0, right: 0, up: 1 },
        '`E` goes up, as it does in all three engines');
    assert.deepEqual(navigationIntent(unity, NAV_FLY, new Set(['KeyQ'])), { forward: 0, right: 0, up: -1 });
    assert.deepEqual(navigationIntent(unity, NAV_FLY, new Set(['KeyQ', 'KeyE'])), { forward: 0, right: 0, up: 0 });
    assert.deepEqual(navigationIntent(unity, NAV_FLY, new Set(['KeyW', 'KeyD', 'KeyE'])), { forward: 1, right: 1, up: 1 });
    for (const id of ['unity', 'unreal', 'godot']) {
        assert.deepEqual(navigationIntent(navigationScheme(id), NAV_FLY, new Set(['KeyE'])).up, 1,
            `${id} flies up on E`);
    }
});

// --- Stepping a row --------------------------------------------------------------------

test('a control\'s row steps through the presses, passing over one another row holds', () => {
    const scheme = navigationScheme('blender');
    // Blender's orbit is a middle drag, its pan a shifted one and its zoom the
    // wheel with a Ctrl middle drag beside it, so a row stepped onto any of
    // those four walks past them.
    const held = ['middle', 'shift-middle', 'wheel', 'ctrl-middle'];
    let press = NO_PRESS;
    const walked = [];
    for (let at = 0; at < NAVIGATION_PRESSES.length; at++) {
        press = stepNavigationPress(scheme, NAV_LOOK, press, 1);
        walked.push(press);
    }
    for (const taken of held) assert.ok(!walked.includes(taken), `${taken} is another row's and was stepped onto`);
    assert.ok(walked.includes('left'), 'and the presses nothing holds are all reachable');
    assert.ok(walked.includes(NO_PRESS), 'NONE among them, which any number of rows may be on');

    // Its own press is not passed over: a row steps round to where it started.
    assert.equal(stepNavigationPress(scheme, NAV_ORBIT, 'none', 1), 'left');
    assert.equal(stepNavigationPress(scheme, NAV_ORBIT, 'left', -1), NO_PRESS, 'and either way round');

    // A scheme with every press taken leaves the row where it was.
    const full = Object.freeze({
        id: 'acme', name: 'ACME', note: 'everything taken', unchecked: [], costs: [],
        controls: Object.freeze(Object.fromEntries([
            [NAV_ORBIT, NAVIGATION_PRESSES.filter(p => p.id !== NO_PRESS).map(p => ({ press: p.id }))]
        ])),
        styles: {}
    });
    assert.equal(stepNavigationPress(full, NAV_PAN, 'left', 1), NO_PRESS,
        'with only NONE left, that is where it goes');
});

test('a key row steps through the pool, passing over every key anything else reads', () => {
    const scheme = navigationScheme(BUILDER_SCHEME);
    const reserved = reservedCommandKeys({});

    let key = null;
    const walked = [];
    for (let at = 0; at <= NAVIGATION_KEY_POOL.length; at++) {
        key = stepNavigationKey(scheme, NAV_FRAME_ALL, key, 1, { reserved });
        walked.push(key);
    }
    assert.ok(!walked.includes('KeyF'), 'the selection\'s own key is another row\'s');
    assert.ok(!walked.includes('Home'), 'and so is the reset\'s');
    assert.ok(walked.includes('End') && walked.includes('NumpadDecimal'));
    assert.ok(walked.includes(null), 'and the row may be stepped onto nothing');

    // A pool with nothing free in it leaves the key where it was.
    const nothing = stepNavigationKey(scheme, NAV_FRAME_ALL, 'End', 1, { reserved: [...reserved, ...NAVIGATION_KEY_POOL] });
    assert.equal(nothing, null, 'with every key taken, nothing is where it goes');
});

test('a direction row steps over whole key sets', () => {
    let set = NAVIGATION_KEY_SETS[0].id;
    const walked = [set];
    for (let at = 1; at < NAVIGATION_KEY_SETS.length; at++) {
        set = stepNavigationKeySet(NAV_MOVE, set, 1);
        walked.push(set);
    }
    assert.deepEqual(walked, NAVIGATION_KEY_SETS.map(entry => entry.id), 'every set in turn');
    assert.equal(stepNavigationKeySet(NAV_MOVE, set, 1), NAVIGATION_KEY_SETS[0].id, 'and round again');
    assert.equal(stepNavigationKeySet(NAV_MOVE, NAVIGATION_KEY_SETS[0].id, -1), NO_KEYS, 'the other way to the last');
    assert.ok(NAVIGATION_KEY_SETS.some(entry => entry.id === NO_KEYS), 'NONE among them');
});

test('a scheme of the person\'s own starts from the program it was made over', () => {
    const own = ownNavigationScheme(navigationScheme('maya'), {
        controls: { [NAV_ORBIT]: { press: 'middle' } },
        styles: { [ORBIT_STYLE]: 'trackball' }
    });

    assert.equal(own.id, OWN_SCHEME);
    assert.equal(own.from, 'maya', 'and it says which program it started from');
    assert.equal(navigationGesture({ button: 1 }, 'grass', own), NAV_ORBIT, 'the row that was moved');
    assert.equal(navigationGesture({ button: 1, altKey: true }, 'grass', own), NAV_PAN, 'and the rest of the program\'s');
    assert.equal(navigationStyle(own, ORBIT_STYLE), 'trackball');
    assert.equal(navigationStyle(own, ZOOM_CLOSES_ON), 'pointer', 'a style not moved is the program\'s');

    // A scheme made over one of the person's own keeps the program behind it,
    // so a row moved twice does not lose where it came from.
    const again = ownNavigationScheme(own, { controls: { [NAV_PAN]: null } });
    assert.equal(again.from, 'maya');
    assert.equal(offersControl(again, NAV_PAN), false, 'and a control set to nothing is a control it does not offer');
});

test('a style reads the scheme\'s value, and anything else the builder\'s own', () => {
    const builder = navigationScheme(BUILDER_SCHEME);
    for (const style of NAVIGATION_STYLE_IDS) {
        assert.equal(navigationStyle(builder, style), DEFAULT_NAVIGATION_STYLES[style]);
    }
    assert.equal(navigationStyle(navigationScheme('solidworks'), WHEEL_ZOOMS_IN), 'back',
        'the one program whose wheel goes the other way');
    assert.equal(navigationStyle({ styles: { [ORBIT_STYLE]: 'nonsense' } }, ORBIT_STYLE), 'turntable',
        'a value no row offers reads as the builder\'s own');
    assert.equal(navigationStyle(null, ORBIT_ABOUT), 'target');
    assert.equal(navigationStyle({}, ZOOM_CLOSES_ON), 'pointer');
});

test('a press id is read back, and a control a scheme leaves out answers as empty', () => {
    for (const press of NAVIGATION_PRESSES) assert.equal(navigationPress(press.id), press);
    assert.equal(navigationPress('quadruple-click'), null);

    const builder = navigationScheme(BUILDER_SCHEME);
    assert.equal(offersControl(builder, NAV_ORBIT), true);
    assert.equal(offersControl(builder, NAV_LOOK), false);
    assert.deepEqual(navigationEntries(builder, NAV_LOOK), []);
    assert.deepEqual(controlPresses(builder, NAV_LOOK), []);
    assert.equal(controlKey(builder, NAV_FRAME_ALL), null);
    assert.deepEqual(controlKeys(builder, NAV_FLY), {});
    assert.deepEqual(navigationEntries(null, NAV_ORBIT), [], 'and a scheme of nothing answers as empty too');
});

test('every scheme puts an orbit, a pan and a zoom somewhere', () => {
    // A canvas cannot be built from a view that will not turn, slide or close
    // in, whatever program a scheme follows.
    for (const id of NAVIGATION_SCHEME_IDS) {
        const scheme = navigationScheme(id);
        for (const control of [NAV_ORBIT, NAV_PAN, NAV_ZOOM]) {
            assert.ok(offersControl(scheme, control), `${id} has nowhere to ${control} from`);
        }
    }
});

test('every key a scheme names is one the pool offers or a set\'s own', () => {
    const sets = new Set(NAVIGATION_KEY_SETS.flatMap(set => Object.values(set.keys).flat()));
    for (const id of NAVIGATION_SCHEME_IDS) {
        for (const code of navigationKeys(navigationScheme(id))) {
            assert.ok(NAVIGATION_KEY_POOL.includes(code) || sets.has(code),
                `${id} names ${code}, which no row could be stepped onto`);
        }
    }
    // And every key a tool may be moved onto is one no scheme reads outside a
    // held press, so a key moved on the settings can never collide with a
    // camera control.
    //
    // **The fly is the exception**, and the only one: `Q` and `E` choose Select
    // and Erase, and in the three engines whose schemes fly they go down and up
    // while the look is held. That is what those engines do, and the handler
    // reads them as the camera's under that press and as the tools' at every
    // other moment, which is the whole of what the exception is.
    const held = (scheme) => NAVIGATION_CONTROL_IDS
        .filter(control => control !== NAV_FLY)
        .flatMap(control => [controlKey(scheme, control), ...Object.values(controlKeys(scheme, control)).flat()])
        .filter(code => code != null);
    const schemeKeys = new Set(NAVIGATION_SCHEME_IDS.flatMap(id => held(navigationScheme(id))));

    for (const code of TOOL_KEY_POOL) {
        assert.ok(!schemeKeys.has(code), `${code} is in the tool pool and on a camera control`);
    }
    for (const entry of toolKeys()) {
        assert.ok(!schemeKeys.has(entry.key), `${entry.id} is on ${entry.key}, which a camera control holds`);
    }

    // The exception itself, written down: the keys a fly reads that a tool also
    // reads are exactly `Q` and `E`, and every one of them is read only while
    // another control's press is held.
    for (const id of NAVIGATION_SCHEME_IDS) {
        const scheme = navigationScheme(id);
        const flying = Object.values(controlKeys(scheme, NAV_FLY)).flat();
        const clash = flying.filter(code => toolKeys().some(entry => entry.key === code));
        if (clash.length === 0) continue;
        assert.deepEqual(clash.sort(), ['KeyE', 'KeyQ'], `${id} flies on a tool's key that is not Q or E`);
        assert.equal(flyWhile(scheme), NAV_LOOK, `${id} flies on a tool's key with no press holding it`);
    }
});
