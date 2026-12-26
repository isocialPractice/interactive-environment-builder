/**
 * Navigation - which press moves the view over a canvas, and what each way of
 * moving it is called.
 *
 * Every 3D program moves a camera, and almost no two of them move it on the
 * same press. Somebody who orbits with a middle drag all day in one program
 * reaches for a middle drag here, and finding the view still means nothing
 * reads as the editor being broken rather than as the editor being a different
 * editor. So the presses are a table a person chooses, two ways:
 *
 * - **By 3D program.** One scheme for each program below, following that
 *   program's own documented presses. The scheme is named for the program
 *   because it follows its presses, and for no other reason: see the note on
 *   names in `docs/navigation.md`.
 * - **By camera control.** One row for each control, stepped through the
 *   presses on offer, the way a tool's key steps through `TOOL_KEY_POOL`.
 *   Changing a row leaves the program's scheme and starts a scheme of the
 *   person's own from it.
 *
 * **The default scheme is `builder`, and it is the table the editor shipped
 * with.** With nothing stored, every press does what it has always done, which
 * is why the scheme is first in the list and why the gesture cases written
 * before this module existed are run against it unchanged.
 *
 * One table is read by the handlers and by the control list alike, as the
 * gesture table was before it, so the list can never describe a press the view
 * does not answer to.
 *
 * Pure module with no DOM or Three.js dependency: it holds no arithmetic, only
 * what a press means. The arithmetic is `js/build-camera.js`, which reads this.
 */

import { SELECT_TOOL } from './build-tools.js';

// --- The camera controls ------------------------------------------------------

export const NAV_ORBIT            = 'orbit';
export const NAV_PAN              = 'pan';
export const NAV_ZOOM             = 'zoom';
export const NAV_DOLLY            = 'dolly';
export const NAV_LOOK             = 'look';
export const NAV_FLY              = 'fly';
export const NAV_WALK             = 'walk';
export const NAV_ROLL             = 'roll';
export const NAV_MOVE             = 'move';
export const NAV_FRAME_SELECTION  = 'frameSelection';
export const NAV_FRAME_ALL        = 'frameAll';
export const NAV_RESET_VIEW       = 'resetView';

/**
 * The common names for the ways a camera is moved in a 3D program or a game
 * engine, each with the other names it goes by and one sentence saying what it
 * does.
 *
 * The order is the order the control list reads and, more than a presentation
 * detail, **the order a scheme's keys are resolved in**: a control earlier in
 * this list claims a key before a later one sees it, so where two controls of
 * one scheme want a key the list says which gets it. `docs/navigation.md`
 * carries the same table in prose.
 *
 * `moves` says what kind of input the control takes, which is what the
 * settings draw its row from and what `stepNavigationPress` steps:
 * `press` for a button or the wheel, `key` for a single key, and `keys` for a
 * set of direction keys.
 */
export const NAVIGATION_CONTROLS = Object.freeze([
    Object.freeze({
        id: NAV_ORBIT, label: 'ORBIT', name: 'Orbit', moves: 'press',
        also: Object.freeze(['Tumble', 'rotate view', 'arc rotate']),
        what: 'Turns the camera round a point it keeps looking at'
    }),
    Object.freeze({
        id: NAV_PAN, label: 'PAN', name: 'Pan', moves: 'press',
        also: Object.freeze(['Track', 'truck and pedestal', 'slide']),
        what: 'Slides the camera sideways or up and down without turning it'
    }),
    Object.freeze({
        id: NAV_ZOOM, label: 'ZOOM', name: 'Zoom', moves: 'press',
        also: Object.freeze([]),
        what: 'Brings the view nearer or takes it further off'
    }),
    Object.freeze({
        id: NAV_DOLLY, label: 'DOLLY', name: 'Dolly', moves: 'press',
        also: Object.freeze(['Push in and pull out']),
        what: 'Moves the camera itself toward or away from what it looks at'
    }),
    Object.freeze({
        id: NAV_LOOK, label: 'LOOK', name: 'Look', moves: 'press',
        also: Object.freeze(['Free look', 'mouse look', 'look around']),
        what: 'Turns the camera where it stands'
    }),
    Object.freeze({
        id: NAV_FLY, label: 'FLY', name: 'Fly', moves: 'keys',
        also: Object.freeze(['Flythrough', 'free camera']),
        what: 'Moves the camera any way it faces, while looking'
    }),
    Object.freeze({
        id: NAV_WALK, label: 'WALK', name: 'Walk', moves: 'keys',
        also: Object.freeze(['First person']),
        what: 'Moves along the ground at eye height, while looking'
    }),
    Object.freeze({
        id: NAV_ROLL, label: 'ROLL', name: 'Roll', moves: 'press',
        also: Object.freeze(['Tilt', 'bank']),
        what: 'Turns the view round the line of sight'
    }),
    Object.freeze({
        id: NAV_MOVE, label: 'MOVE', name: 'Move Across the Ground', moves: 'keys',
        also: Object.freeze(['Keyboard pan', 'walk the view']),
        what: 'Walks the point the view turns about across the ground, level'
    }),
    Object.freeze({
        id: NAV_FRAME_SELECTION, label: 'FRAME SELECTION', name: 'Frame the Selection', moves: 'key',
        also: Object.freeze(['Focus', 'zoom selected', 'view selected']),
        what: 'Brings what is selected into view'
    }),
    Object.freeze({
        id: NAV_FRAME_ALL, label: 'FRAME ALL', name: 'Frame All', moves: 'key',
        also: Object.freeze(['Zoom extents', 'zoom to fit', 'view all']),
        what: 'Brings the whole world into view, leaving the angles as they are'
    }),
    Object.freeze({
        id: NAV_RESET_VIEW, label: 'RESET VIEW', name: 'Reset the View', moves: 'key',
        also: Object.freeze(['Home']),
        what: 'Puts the starting view back, square to the canvas and framing the whole of it'
    })
]);

/** The control answering to an id, or null for a name that is not one. */
export function navigationControl(id) {
    return NAVIGATION_CONTROLS.find(control => control.id === id) ?? null;
}

/** Every control's id, in the list's order. */
export const NAVIGATION_CONTROL_IDS = Object.freeze(NAVIGATION_CONTROLS.map(control => control.id));

// --- The styles ---------------------------------------------------------------

/**
 * The styles, which change how a control behaves and not which press does it.
 *
 * Each is one named choice with its values, so a scheme carries a value for
 * every style and the settings draw a row for each. The first value of each is
 * what the builder shipped with, which is what makes `builder` today's table
 * exactly.
 */
export const ORBIT_STYLE       = 'orbitStyle';
export const ORBIT_ABOUT       = 'orbitAbout';
export const ZOOM_CLOSES_ON    = 'zoomClosesOn';
export const WHEEL_ZOOMS_IN    = 'wheelZoomsIn';

export const NAVIGATION_STYLES = Object.freeze([
    Object.freeze({
        id: ORBIT_STYLE, label: 'ORBIT STYLE',
        note: 'turntable keeps the horizon level; trackball lets it tilt',
        values: Object.freeze([
            Object.freeze({ value: 'turntable', label: 'TURNTABLE' }),
            Object.freeze({ value: 'trackball', label: 'TRACKBALL' })
        ])
    }),
    Object.freeze({
        id: ORBIT_ABOUT, label: 'ORBIT ABOUT',
        note: 'the point the view turns round',
        values: Object.freeze([
            Object.freeze({ value: 'target',    label: 'THE TARGET'   }),
            Object.freeze({ value: 'selection', label: 'THE SELECTION' }),
            Object.freeze({ value: 'pointer',   label: 'THE POINTER'  })
        ])
    }),
    Object.freeze({
        id: ZOOM_CLOSES_ON, label: 'ZOOM CLOSES ON',
        note: 'what a zoom closes on',
        values: Object.freeze([
            Object.freeze({ value: 'pointer', label: 'THE POINTER' }),
            Object.freeze({ value: 'centre',  label: 'THE MIDDLE'  })
        ])
    }),
    Object.freeze({
        id: WHEEL_ZOOMS_IN, label: 'WHEEL ZOOMS IN',
        note: 'which way the wheel brings the view nearer',
        values: Object.freeze([
            Object.freeze({ value: 'forward', label: 'PUSHED AWAY' }),
            Object.freeze({ value: 'back',    label: 'PULLED BACK' })
        ])
    })
]);

export const NAVIGATION_STYLE_IDS = Object.freeze(NAVIGATION_STYLES.map(style => style.id));

/** The style answering to an id, or null for a name that is not one. */
export function navigationStyleRow(id) {
    return NAVIGATION_STYLES.find(style => style.id === id) ?? null;
}

/** What every style reads where a scheme names none: the builder's own. */
export const DEFAULT_NAVIGATION_STYLES = Object.freeze(
    Object.fromEntries(NAVIGATION_STYLES.map(style => [style.id, style.values[0].value]))
);

// --- The presses ---------------------------------------------------------------

/**
 * The presses on offer, which is what a control's row steps through and the
 * whole vocabulary a scheme may name.
 *
 * A press names the modifiers it requires. A modifier it does not name is one
 * it does not care about, which is what makes `builder` the table it has always
 * been: its right drag orbits whether or not Ctrl is held, Ctrl being the hold
 * that reaches Select. A scheme that puts two controls on one button has to
 * name enough modifiers to tell them apart, and `navigationGesture` reads the
 * presses most-specific first so that it does.
 *
 * `with` is another button held down at the same time, which is how FreeCAD's
 * middle-and-left rotate is said. `clicks` is 2 for a double click.
 */
export const NAVIGATION_PRESSES = Object.freeze([
    Object.freeze({ id: 'none',             label: 'NONE' }),
    Object.freeze({ id: 'left',             label: 'DRAG',              button: 0, shift: false, ctrl: false, alt: false }),
    Object.freeze({ id: 'shift-left',       label: 'SHIFT DRAG',        button: 0, shift: true,  ctrl: false, alt: false }),
    Object.freeze({ id: 'ctrl-left',        label: 'CTRL DRAG',         button: 0, shift: false, ctrl: true,  alt: false }),
    Object.freeze({ id: 'alt-left',         label: 'ALT DRAG',          button: 0, shift: false, ctrl: false, alt: true  }),
    Object.freeze({ id: 'middle',           label: 'MIDDLE DRAG',       button: 1, shift: false, ctrl: false, alt: false }),
    Object.freeze({ id: 'shift-middle',     label: 'SHIFT MIDDLE DRAG', button: 1, shift: true,  ctrl: false, alt: false }),
    Object.freeze({ id: 'ctrl-middle',      label: 'CTRL MIDDLE DRAG',  button: 1, shift: false, ctrl: true,  alt: false }),
    Object.freeze({ id: 'alt-middle',       label: 'ALT MIDDLE DRAG',   button: 1, shift: false, ctrl: false, alt: true  }),
    Object.freeze({ id: 'ctrl-alt-middle',  label: 'CTRL ALT MIDDLE DRAG', button: 1, shift: false, ctrl: true, alt: true }),
    Object.freeze({ id: 'middle-left',      label: 'LEFT DRAG, THE MIDDLE HELD', button: 0, with: 1 }),
    Object.freeze({ id: 'right',            label: 'RIGHT DRAG',        button: 2, shift: false, ctrl: false, alt: false }),
    Object.freeze({ id: 'shift-right',      label: 'SHIFT RIGHT DRAG',  button: 2, shift: true,  ctrl: false, alt: false }),
    Object.freeze({ id: 'ctrl-right',       label: 'CTRL RIGHT DRAG',   button: 2, shift: false, ctrl: true,  alt: false }),
    Object.freeze({ id: 'alt-right',        label: 'ALT RIGHT DRAG',    button: 2, shift: false, ctrl: false, alt: true  }),
    Object.freeze({ id: 'double-middle',    label: 'DOUBLE MIDDLE CLICK', button: 1, clicks: 2 }),
    Object.freeze({ id: 'wheel',            label: 'WHEEL',             wheel: true, shift: false, ctrl: false, alt: false }),
    Object.freeze({ id: 'shift-wheel',      label: 'SHIFT WHEEL',       wheel: true, shift: true,  ctrl: false, alt: false }),
    Object.freeze({ id: 'ctrl-wheel',       label: 'CTRL WHEEL',        wheel: true, shift: false, ctrl: true,  alt: false })
]);

/** The press answering to an id, or null for a name that is not one. */
export function navigationPress(id) {
    return NAVIGATION_PRESSES.find(press => press.id === id) ?? null;
}

/** The press with nothing on it, which every control's row may be stepped onto. */
export const NO_PRESS = 'none';

/**
 * The keys a single-key control's row steps through: the keys the canvas does
 * not already read for something else, plus the three the builder and the
 * programs below put these controls on.
 *
 * A key the canvas reads for anything else is passed over at resolution by the
 * `reserved` list rather than left out here, because what the canvas reads
 * moves: a tool's key is the person's to move, and a game reserves keys of its
 * own.
 */
export const NAVIGATION_KEY_POOL = Object.freeze([
    'Home', 'End', 'PageUp', 'PageDown', 'Insert',
    'NumpadDecimal', 'Numpad0', 'Numpad5', 'Backquote', 'KeyF'
]);

/**
 * The key sets a direction control's row steps through. Each is one value of
 * the row, named for what a reader sees, so the row steps over whole sets
 * rather than over one key at a time: six directions on one row would be six
 * rows.
 */
export const NAVIGATION_KEY_SETS = Object.freeze([
    Object.freeze({
        id: 'wasd-arrows', label: 'W/A/S/D AND THE ARROWS',
        keys: Object.freeze({
            forward: Object.freeze(['KeyW', 'ArrowUp']),
            left:    Object.freeze(['KeyA', 'ArrowLeft']),
            back:    Object.freeze(['KeyS', 'ArrowDown']),
            right:   Object.freeze(['KeyD', 'ArrowRight'])
        })
    }),
    Object.freeze({
        id: 'wasd', label: 'W/A/S/D',
        keys: Object.freeze({
            forward: Object.freeze(['KeyW']),
            left:    Object.freeze(['KeyA']),
            back:    Object.freeze(['KeyS']),
            right:   Object.freeze(['KeyD'])
        })
    }),
    Object.freeze({
        id: 'arrows', label: 'THE ARROWS',
        keys: Object.freeze({
            forward: Object.freeze(['ArrowUp']),
            left:    Object.freeze(['ArrowLeft']),
            back:    Object.freeze(['ArrowDown']),
            right:   Object.freeze(['ArrowRight'])
        })
    }),
    Object.freeze({
        id: 'wasd-qe', label: 'W/A/S/D WITH E UP AND Q DOWN',
        keys: Object.freeze({
            forward: Object.freeze(['KeyW']),
            left:    Object.freeze(['KeyA']),
            back:    Object.freeze(['KeyS']),
            right:   Object.freeze(['KeyD']),
            up:      Object.freeze(['KeyE']),
            down:    Object.freeze(['KeyQ'])
        })
    }),
    Object.freeze({
        // The three engines the schemes follow all put `E` up and `Q` down, so
        // this is the set for somebody who wants them the other way round and
        // is on no scheme's row.
        id: 'wasd-eq', label: 'W/A/S/D WITH Q UP AND E DOWN',
        keys: Object.freeze({
            forward: Object.freeze(['KeyW']),
            left:    Object.freeze(['KeyA']),
            back:    Object.freeze(['KeyS']),
            right:   Object.freeze(['KeyD']),
            up:      Object.freeze(['KeyQ']),
            down:    Object.freeze(['KeyE'])
        })
    }),
    Object.freeze({ id: 'no-keys', label: 'NONE', keys: Object.freeze({}) })
]);

/** The key set answering to an id, or null for a name that is not one. */
export function navigationKeySet(id) {
    return NAVIGATION_KEY_SETS.find(set => set.id === id) ?? null;
}

/** The set with nothing on it, which every direction row may be stepped onto. */
export const NO_KEYS = 'no-keys';

// --- The schemes -----------------------------------------------------------------

export const BUILDER_SCHEME = 'builder';

/**
 * A control's entry in a scheme: the press it is on, the key it is on, or the
 * key set it is on, written as the ids above. A control a scheme leaves out is
 * a control that scheme does not offer, which reads the same as `NONE`.
 */
const on = (press, extra = {}) => Object.freeze({ press, ...extra });

/**
 * The schemes, `builder` first.
 *
 * Each program's rows were checked against that program's own current
 * documentation on 12-26-26, and `source` names the page read.
 * `unchecked` names the rows the page did not settle, which `docs/navigation.md`
 * marks as unchecked rather than dropping: a row nobody could check is still
 * what that program does as far as anybody here knows, and saying so is better
 * than quietly leaving the control off.
 *
 * `costs` is what a scheme takes away while it is chosen: a press the canvas
 * reads for something else in some tool, which the camera takes, as the plan
 * for this phase settled and as the hold for Select already does for Alt and
 * Shift. The row says what it costs, and `test/navigation.test.js` holds every
 * such press to having a `costs` line.
 */
export const NAVIGATION_SCHEMES = Object.freeze([
    Object.freeze({
        id: BUILDER_SCHEME,
        name: 'BUILDER',
        note: 'the builder\'s own, which is what a canvas answers to with nothing chosen',
        source: null,
        unchecked: Object.freeze([]),
        costs: Object.freeze([]),
        controls: Object.freeze({
            // Select is the navigation state, so its left drag orbits and its
            // middle drag pans. The right button turns the view from any tool,
            // because every tool but Select keeps the left drag for its own
            // drawing; and with Shift it pans from any tool, which is how a
            // drawing tool reaches the pan, and in Select too, which a laptop's
            // trackpad needs, having no middle button.
            [NAV_ORBIT]: Object.freeze([
                on('left', { tools: Object.freeze([SELECT_TOOL]), ctrl: null, alt: null }),
                on('right', { ctrl: null, alt: null })
            ]),
            [NAV_PAN]: Object.freeze([
                on('middle', { tools: Object.freeze([SELECT_TOOL]), ctrl: null, alt: null }),
                on('shift-right', { ctrl: null, alt: null })
            ]),
            [NAV_ZOOM]: Object.freeze([on('wheel')]),
            [NAV_MOVE]: Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]: Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'blender',
        name: 'BLENDER',
        note: 'a middle drag orbits, Shift pans and Ctrl zooms',
        source: 'docs.blender.org/manual/en/latest/editors/3dview/navigate/navigation.html',
        unchecked: Object.freeze([]),
        costs: Object.freeze([]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('middle')]),
            [NAV_PAN]:   Object.freeze([on('shift-middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel'), on('ctrl-middle')]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'NumpadDecimal' }]),
            [NAV_FRAME_ALL]:       Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'rhino',
        name: 'RHINO',
        note: 'a right drag rotates, Shift pans and Ctrl zooms',
        source: 'docs.mcneel.com/rhino/6/usersguide/en-us/html/ch-04_navigatingviewports.htm',
        unchecked: Object.freeze([]),
        costs: Object.freeze([]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('right')]),
            [NAV_PAN]:   Object.freeze([on('shift-right')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel'), on('ctrl-right')]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'solidworks',
        name: 'SOLIDWORKS',
        note: 'a middle drag rotates, Ctrl pans, Shift zooms and Alt rolls',
        source: 'help.solidworks.com/2026/english/solidworks/sldworks/r_Middle_Mouse_Button.htm',
        // The wheel's direction: the page says the wheel zooms and that the
        // direction can be reversed in the view options, and does not say which
        // way it starts. The scheme ships the program's long-standing
        // direction, with the row marked unchecked.
        unchecked: Object.freeze([WHEEL_ZOOMS_IN]),
        costs: Object.freeze([]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('middle')]),
            [NAV_PAN]:   Object.freeze([on('ctrl-middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel'), on('shift-middle')]),
            [NAV_ROLL]:  Object.freeze([on('alt-middle')]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            // The program's zoom to fit is `F`, which is the builder's own key
            // for framing the selection: the program's key wins, and the
            // selection loses its key under this scheme, which the control list
            // says.
            [NAV_FRAME_ALL]:  Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]: Object.freeze([{ key: 'Home' }])
        }),
        styles: Object.freeze({ ...DEFAULT_NAVIGATION_STYLES, [WHEEL_ZOOMS_IN]: 'back' })
    }),
    Object.freeze({
        id: 'sketchup',
        name: 'SKETCHUP',
        note: 'a middle drag orbits and Shift pans, the wheel zooming toward the pointer',
        source: 'help.sketchup.com/en/sketchup/using-your-mouse',
        unchecked: Object.freeze([]),
        costs: Object.freeze([]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('middle')]),
            [NAV_PAN]:   Object.freeze([on('shift-middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel')]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'maya',
        name: 'MAYA',
        note: 'Alt with the three buttons: tumble, track and dolly',
        source: 'help.autodesk.com/cloudhelp/2022/ENU/Maya-Basics/files/GUID-941480C1-9BDA-4DB3-8EA8-113A0D6FAF1F.htm',
        // The program frames all on `A`, which is a move key here, so that
        // control keeps the builder's own key under this scheme.
        unchecked: Object.freeze([]),
        costs: Object.freeze([
            Object.freeze({ press: 'alt-left', what: 'Alt and a left drag, which cuts a shape from the lasso, Extrude and Erase' })
        ]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('alt-left')]),
            [NAV_PAN]:   Object.freeze([on('alt-middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel'), on('alt-right')]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: '3ds-max',
        name: '3DS MAX',
        note: 'a middle drag pans and Alt orbits',
        source: 'help.autodesk.com/cloudhelp/2025/ENU/3DSMax-Customizing/files/GUID-75E03BAB-0D94-43E0-B281-3AE3299BD2B9.htm',
        unchecked: Object.freeze([]),
        costs: Object.freeze([]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('alt-middle')]),
            [NAV_PAN]:   Object.freeze([on('middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel'), on('ctrl-alt-middle')]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'fusion',
        name: 'FUSION',
        note: 'a middle drag pans and Shift orbits',
        source: 'help.autodesk.com/view/fusion360/ENU/?guid=GUID-878489CD-3A23-4303-8450-C2F4F8E410B1',
        // The fit is widely a double middle click and the page does not say so.
        unchecked: Object.freeze([NAV_FRAME_ALL]),
        costs: Object.freeze([]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('shift-middle')]),
            [NAV_PAN]:   Object.freeze([on('middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel')]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_ALL]:       Object.freeze([on('double-middle')]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'freecad',
        name: 'FREECAD',
        note: 'its CAD navigation: a middle drag pans, and the left button pressed over it rotates',
        source: 'wiki.freecad.org/Mouse_navigation',
        unchecked: Object.freeze([]),
        costs: Object.freeze([]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('middle-left')]),
            [NAV_PAN]:   Object.freeze([on('middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel')]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'unity',
        name: 'UNITY',
        note: 'Alt orbits, the right button looks, and W/A/S/D flies while it is held',
        source: 'docs.unity3d.com/Manual/SceneViewNavigation.html',
        unchecked: Object.freeze([]),
        costs: Object.freeze([
            Object.freeze({ press: 'alt-left', what: 'Alt and a left drag, which cuts a shape from the lasso, Extrude and Erase' }),
            Object.freeze({ press: 'right',    what: 'the right drag, which turned the view in every tool; a right click still opens the popup' })
        ]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('alt-left')]),
            [NAV_PAN]:   Object.freeze([on('middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel'), on('alt-right')]),
            [NAV_LOOK]:  Object.freeze([on('right')]),
            [NAV_FLY]:   Object.freeze([{ keys: 'wasd-qe', while: NAV_LOOK }]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'unreal',
        name: 'UNREAL ENGINE',
        note: 'Alt orbits, tracks and dollies, and the right button looks and flies',
        source: 'dev.epicgames.com/documentation/en-us/unreal-engine/viewport-controls',
        unchecked: Object.freeze([]),
        costs: Object.freeze([
            Object.freeze({ press: 'alt-left', what: 'Alt and a left drag, which cuts a shape from the lasso, Extrude and Erase' }),
            Object.freeze({ press: 'right',    what: 'the right drag, which turned the view in every tool; a right click still opens the popup' })
        ]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('alt-left')]),
            [NAV_PAN]:   Object.freeze([on('alt-middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel'), on('alt-right')]),
            [NAV_LOOK]:  Object.freeze([on('right')]),
            [NAV_FLY]:   Object.freeze([{ keys: 'wasd-qe', while: NAV_LOOK }]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    }),
    Object.freeze({
        id: 'godot',
        name: 'GODOT',
        note: 'modelled on Blender, with the right button looking and flying',
        source: 'docs.godotengine.org/en/stable/tutorials/3d/introduction_to_3d.html',
        // The page gives the orbit, the wheel, the freelook and its keys. The
        // pan and the drag zoom it leaves to the editor settings, whose own
        // description says the button is configurable; the scheme ships the
        // Blender pair the editor is modelled on, marked unchecked.
        unchecked: Object.freeze([NAV_PAN]),
        costs: Object.freeze([
            Object.freeze({ press: 'right', what: 'the right drag, which turned the view in every tool; a right click still opens the popup' })
        ]),
        controls: Object.freeze({
            [NAV_ORBIT]: Object.freeze([on('middle')]),
            [NAV_PAN]:   Object.freeze([on('shift-middle')]),
            [NAV_ZOOM]:  Object.freeze([on('wheel'), on('ctrl-middle')]),
            [NAV_LOOK]:  Object.freeze([on('right')]),
            // `E` up and `Q` down, which the page says outright and which is
            // what the two engines above do as well.
            [NAV_FLY]:   Object.freeze([{ keys: 'wasd-qe', while: NAV_LOOK }]),
            [NAV_MOVE]:  Object.freeze([{ keys: 'wasd-arrows' }]),
            [NAV_FRAME_SELECTION]: Object.freeze([{ key: 'KeyF' }]),
            [NAV_RESET_VIEW]:      Object.freeze([{ key: 'Home' }])
        }),
        styles: DEFAULT_NAVIGATION_STYLES
    })
]);

/** Every scheme's id, in the list's order. */
export const NAVIGATION_SCHEME_IDS = Object.freeze(NAVIGATION_SCHEMES.map(scheme => scheme.id));

/**
 * The schemes on offer, which a host may narrow and add to.
 *
 * `offer` is the ids it offers, in the order it wants them, and a host that
 * names none is answered with every scheme the package ships. `add` is a
 * scheme of its own, written in the shape above. `builder` is always in the
 * list, first: it is what a stored value that means nothing reads as, so a
 * list without it would have nothing to fall back to.
 */
export function navigationSchemes({ offer = null, add = [] } = {}) {
    const own = [...NAVIGATION_SCHEMES, ...[add].flat().filter(scheme => scheme?.id != null)];
    const wanted = offer == null ? own.map(scheme => scheme.id) : [...offer];
    const ids = [BUILDER_SCHEME, ...wanted.filter(id => id !== BUILDER_SCHEME)];

    const out = [];
    for (const id of ids) {
        const scheme = own.find(entry => entry.id === id);
        if (scheme && !out.includes(scheme)) out.push(scheme);
    }

    return out;
}

/** The scheme answering to an id, or the builder's own for one no list carries. */
export function navigationScheme(id, schemes = NAVIGATION_SCHEMES) {
    return schemes.find(scheme => scheme.id === id) ?? schemes.find(scheme => scheme.id === BUILDER_SCHEME) ?? NAVIGATION_SCHEMES[0];
}

// --- Reading a scheme ----------------------------------------------------------

/** A control's entries in a scheme, which is an empty list for one it leaves out. */
export function navigationEntries(scheme, control) {
    return scheme?.controls?.[control] ?? [];
}

/** Whether a scheme offers a control at all. */
export function offersControl(scheme, control) {
    return navigationEntries(scheme, control).length > 0;
}

/** A style's value in a scheme, or the builder's own where the scheme names none. */
export function navigationStyle(scheme, id) {
    const value = scheme?.styles?.[id];
    return navigationStyleRow(id)?.values.some(entry => entry.value === value)
        ? value
        : DEFAULT_NAVIGATION_STYLES[id];
}

/** Every key a scheme's controls hold, once each, sorted. */
export function navigationKeys(scheme) {
    const codes = new Set();
    for (const control of NAVIGATION_CONTROL_IDS) {
        for (const entry of navigationEntries(scheme, control)) {
            if (entry.key != null) codes.add(entry.key);
            for (const direction of Object.values(entryKeys(entry))) for (const code of direction) codes.add(code);
        }
    }

    return Object.freeze([...codes].sort());
}

/** The keys an entry holds, by direction: a key set's own, or a set written out. */
function entryKeys(entry) {
    if (entry?.keys == null) return {};
    return typeof entry.keys === 'string' ? (navigationKeySet(entry.keys)?.keys ?? {}) : entry.keys;
}

/**
 * The keys a control is on in a scheme, by direction, for the controls that
 * take a set of them: `{ forward, left, back, right }` and, for a fly,
 * `up` and `down` as well. A control the scheme leaves out is `{}`.
 */
export function controlKeys(scheme, control) {
    const entry = navigationEntries(scheme, control).find(row => row.keys != null);
    return entry ? entryKeys(entry) : {};
}

/** The single key a control is on in a scheme, or null for one it leaves out. */
export function controlKey(scheme, control) {
    return navigationEntries(scheme, control).find(row => row.key != null)?.key ?? null;
}

/**
 * The presses a control is on in a scheme, each the whole press with its tools
 * and with whatever the entry says about the modifiers.
 *
 * An entry may name a modifier the pool's press names differently, and `null`
 * there takes the requirement off altogether: that is how the builder's own
 * left and middle drags carry no Ctrl and no Alt, which is what they have
 * always carried. Ctrl is the hold that reaches Select, so a Ctrl and left drag
 * in a drawing tool is Select's left drag, and Select's left drag orbits.
 */
export function controlPresses(scheme, control) {
    const out = [];
    for (const entry of navigationEntries(scheme, control)) {
        const press = entry.press != null ? navigationPress(entry.press) : null;
        if (!press || press.id === NO_PRESS) continue;

        const read = { ...press, tools: entry.tools ?? null };
        for (const name of ['shift', 'ctrl', 'alt', 'with', 'clicks']) {
            if (!Object.hasOwn(entry, name)) continue;
            if (entry[name] == null) delete read[name];
            else read[name] = entry[name];
        }

        out.push(Object.freeze(read));
    }

    return out;
}

/** The control a fly's keys are read while the press of, or null where it flies on its own. */
export function flyWhile(scheme) {
    return navigationEntries(scheme, NAV_FLY).find(entry => entry.while != null)?.while ?? null;
}

// --- Which control a press drives ------------------------------------------------

/**
 * How specific a press is, which is what orders the matching: the more of the
 * press a row names, the sooner it is read.
 *
 * What a press is made *with* - another button held, a second click - counts
 * for more than a modifier, because a press that names one of those is a press
 * of a different shape rather than the same press under a different key. Fusion
 * pans on a middle drag and fits on a double middle click: the double click is
 * also a middle press with no modifiers, and a weight that counted the pan's
 * three unmodified keys as the more specific reading would have the second
 * click pan.
 */
function named(press) {
    return (press.with != null ? 10 : 0) + (press.clicks != null ? 10 : 0)
        + (press.shift != null ? 1 : 0) + (press.ctrl != null ? 1 : 0) + (press.alt != null ? 1 : 0);
}

/** Whether a press answers an event: every modifier it names agreeing, and the tool in its list. */
function pressAnswers(press, event, tool) {
    if (press.wheel === true) {
        if (event.wheel !== true) return false;
    } else if (press.button !== event.button) {
        return false;
    }

    if (press.shift != null && press.shift !== Boolean(event.shiftKey)) return false;
    if (press.ctrl  != null && press.ctrl  !== Boolean(event.ctrlKey || event.metaKey)) return false;
    if (press.alt   != null && press.alt   !== Boolean(event.altKey)) return false;
    if (press.with  != null && !(event.held ?? []).includes(press.with)) return false;
    if (press.clicks != null && press.clicks !== (event.clicks ?? 1)) return false;
    if (press.tools != null && !press.tools.includes(tool)) return false;

    return true;
}

/**
 * Which camera control a press drives under a scheme, from its button, its
 * modifiers and the live tool, or null for a press the camera does not take.
 *
 * The presses are read most-specific first, so Blender's Ctrl and a middle
 * drag is read as its zoom rather than as its orbit, which names no Ctrl at
 * all. Within one specificity the control list's own order decides, which is
 * the order a scheme is written in.
 *
 * `event` is a pointer event, or `{ wheel: true }` with the modifiers for the
 * wheel. `held` is the other buttons down at the press, for the one scheme
 * that reads two at once.
 */
export function navigationGesture(event = {}, tool = SELECT_TOOL, scheme = NAVIGATION_SCHEMES[0]) {
    let best = null;
    let depth = -1;

    for (const control of NAVIGATION_CONTROL_IDS) {
        for (const press of controlPresses(scheme, control)) {
            if (!pressAnswers(press, event, tool)) continue;
            const at = named(press);
            if (at > depth) { depth = at; best = control; }
        }
    }

    return best;
}

/**
 * Whether a press the camera takes may yet be a click, and so moves nothing
 * until it has travelled past what a click may: Select's plain left press,
 * which picks what it is let go of over, and a plain right press, which opens
 * the popup on the selection. Neither is a click with Shift held, so those
 * move from the first pixel.
 *
 * The scheme does not change this. A right click opens the popup under every
 * scheme, whether or not that scheme turns the view on a right drag, and
 * Select's plain left press picks under every scheme, whether or not that
 * scheme orbits on it. A scheme that could take either away would be a scheme
 * in which the editor's own two clicks stopped working, which is the one thing
 * navigation may not cost.
 *
 * Returns which click it would be, `'pick'` or `'menu'`, or null.
 */
export function navigationMayClick({ button, shiftKey = false, altKey = false, ctrlKey = false, metaKey = false } = {}, tool = SELECT_TOOL) {
    if (shiftKey || altKey || ctrlKey || metaKey) return null;
    if (button === 0 && tool === SELECT_TOOL) return 'pick';
    if (button === 2) return 'menu';
    return null;
}

// --- Resolving a scheme against what else reads the keys ----------------------------

/**
 * A scheme with every key it cannot have taken out: a key a tool is on, a key
 * the canvas reads for a command, and a key the host reserves.
 *
 * A scheme never takes one of those. Where a program's key is taken, the
 * control falls back to the builder's own key for it, and where that is taken
 * too the control has no key and the control list says so. The controls are
 * walked in `NAVIGATION_CONTROLS` order, so where two controls of one scheme
 * want a key the earlier one gets it: that is why Blender's Frame All keeps
 * `Home` and its Reset View, which is the builder's own and not Blender's,
 * gives it up.
 *
 * The presses are not resolved. A press the canvas reads for something else is
 * the camera's while the scheme is chosen, which `costs` says, because a
 * modifier and a button is not a thing a person can be left unable to reach the
 * view with.
 */
export function resolveNavigation(scheme, { reserved = [] } = {}) {
    const off = new Set(reserved);
    const taken = new Set();
    const builder = NAVIGATION_SCHEMES[0];
    const controls = {};
    const dropped = [];

    const free = (code) => code != null && !off.has(code) && !taken.has(code);

    for (const control of NAVIGATION_CONTROL_IDS) {
        const entries = navigationEntries(scheme, control);
        if (entries.length === 0) continue;

        // **A fly's keys are not resolved, and are not taken.** They are read
        // only while the fly's press is held, and while it is held the builder
        // reads nothing else at all: not a tool's key, not a command's, not the
        // move's, not the host's. So a key being read elsewhere is no reason to
        // take it off a fly, and a fly holding one is no reason to take it off
        // whatever reads it the rest of the time. That is why `Q` and `E` fly in
        // the three engines' schemes while still choosing Select and Erase, and
        // why `W/A/S/D` fly and walk the view in one scheme without clashing.
        // It is the one exception to both rules, and `docs/navigation.md` writes
        // it out.
        if (control === NAV_FLY) {
            controls[control] = Object.freeze(entries.map(entry => Object.freeze(
                entry.keys != null ? { ...entry, keys: Object.freeze(entryKeys(entry)) } : { ...entry }
            )));
            continue;
        }

        const kept = [];
        for (const entry of entries) {
            if (entry.press != null) { kept.push(entry); continue; }

            if (entry.key != null) {
                const own = controlKey(builder, control);
                const key = free(entry.key) ? entry.key : (free(own) ? own : null);
                if (key == null) { dropped.push({ control, key: entry.key }); continue; }
                if (key !== entry.key) dropped.push({ control, key: entry.key, instead: key });
                taken.add(key);
                kept.push({ ...entry, key });
                continue;
            }

            // A direction set: each direction keeps the codes that are free,
            // and a direction left with none takes the whole set down with it,
            // because three quarters of a move is worse than none.
            const keys = {};
            let whole = true;
            for (const [direction, codes] of Object.entries(entryKeys(entry))) {
                const open = codes.filter(free);
                if (open.length === 0) whole = false;
                keys[direction] = Object.freeze(open);
            }

            if (!whole) { dropped.push({ control, keys: entry.keys }); continue; }
            for (const codes of Object.values(keys)) for (const code of codes) taken.add(code);
            kept.push({ ...entry, keys: Object.freeze(keys) });
        }

        if (kept.length) controls[control] = Object.freeze(kept);
    }

    return Object.freeze({
        ...scheme,
        controls: Object.freeze(controls),
        styles: Object.freeze({ ...DEFAULT_NAVIGATION_STYLES, ...(scheme.styles ?? {}) }),
        dropped: Object.freeze(dropped.map(row => Object.freeze(row)))
    });
}

// --- Reading the keys --------------------------------------------------------------

/**
 * Which way the keys held move the view under a control: `forward` and `right`
 * each -1, 0 or 1, with opposite keys held together cancelling, and `up` the
 * same for a control that has a direction off the ground.
 */
export function navigationIntent(scheme, control, held) {
    const keys = controlKeys(scheme, control);
    const down = (codes = []) => codes.some(code => held?.has?.(code));
    return {
        forward: (down(keys.forward) ? 1 : 0) - (down(keys.back) ? 1 : 0),
        right:   (down(keys.right) ? 1 : 0) - (down(keys.left) ? 1 : 0),
        up:      (down(keys.up) ? 1 : 0) - (down(keys.down) ? 1 : 0)
    };
}

/** True for a key that moves the view under a control of a scheme. */
export function isNavigationKey(scheme, control, code) {
    if (code == null) return false;
    if (controlKey(scheme, control) === code) return true;
    return Object.values(controlKeys(scheme, control)).some(codes => codes.includes(code));
}

/**
 * True for a key that moves the view under any of a scheme's direction
 * controls, which is what the frame reads rather than the key event: a key held
 * down moves the view for as long as it is down.
 */
export function isNavigationHeldKey(scheme, code) {
    return [NAV_MOVE, NAV_FLY, NAV_WALK].some(control => isNavigationKey(scheme, control, code));
}

// --- Stepping a row ------------------------------------------------------------------

/**
 * The next press for a control, stepping through `NAVIGATION_PRESSES` and
 * passing over one another control of the scheme already holds, the way a
 * tool's key row steps past the keys its neighbours hold.
 *
 * `NONE` is never passed over: any number of controls may be on nothing.
 * It walks at most as far as the list is long, so a scheme with nothing free
 * left in it leaves the press where it was rather than looping for ever.
 */
export function stepNavigationPress(scheme, control, from, step = 1) {
    const held = new Set();
    for (const other of NAVIGATION_CONTROL_IDS) {
        if (other === control) continue;
        for (const entry of navigationEntries(scheme, other)) if (entry.press != null) held.add(entry.press);
    }

    const ids = NAVIGATION_PRESSES.map(press => press.id);
    let at = Math.max(ids.indexOf(from), 0);
    for (let walked = 0; walked < ids.length; walked++) {
        at = (at + Math.sign(step) + ids.length) % ids.length;
        const id = ids[at];
        if (id === NO_PRESS || !held.has(id)) return id;
    }

    return from;
}

/**
 * The next key for a control, stepping through `NAVIGATION_KEY_POOL` and
 * passing over a key anything else reads: another control of the scheme, a
 * tool, a command, or one the host reserves. Null is the key being taken off.
 */
export function stepNavigationKey(scheme, control, from, step = 1, { reserved = [] } = {}) {
    const off = new Set(reserved);
    for (const other of NAVIGATION_CONTROL_IDS) {
        if (other === control) continue;
        const key = controlKey(scheme, other);
        if (key != null) off.add(key);
        for (const codes of Object.values(controlKeys(scheme, other))) for (const code of codes) off.add(code);
    }

    const pool = [null, ...NAVIGATION_KEY_POOL];
    let at = Math.max(pool.indexOf(from ?? null), 0);
    for (let walked = 0; walked < pool.length; walked++) {
        at = (at + Math.sign(step) + pool.length) % pool.length;
        const key = pool[at];
        if (key === null || !off.has(key)) return key;
    }

    return from ?? null;
}

/**
 * The next key set for a direction control, stepping through
 * `NAVIGATION_KEY_SETS`. The sets overlap by design, so one is not passed over
 * for holding a key another holds; what keeps two direction controls off one
 * key is that a fly's keys are only read while its press is held, which is the
 * one exception `docs/navigation.md` writes out.
 */
export function stepNavigationKeySet(control, from, step = 1) {
    const ids = NAVIGATION_KEY_SETS.map(set => set.id);
    const at = Math.max(ids.indexOf(from), 0);
    return ids[(at + Math.sign(step) + ids.length) % ids.length];
}

/**
 * A scheme of the person's own, made from one the person was on with one row
 * changed. The id and the name say it is theirs and no longer the program's,
 * and the program it came from is kept, so the settings can say what it started
 * as.
 */
export const OWN_SCHEME = 'own';

export function ownNavigationScheme(from, changes = {}) {
    const controls = { ...from.controls };

    for (const [control, entry] of Object.entries(changes.controls ?? {})) {
        if (entry == null) delete controls[control];
        else controls[control] = Object.freeze([Object.freeze(entry)].flat());
    }

    return Object.freeze({
        ...from,
        id: OWN_SCHEME,
        name: 'YOUR OWN',
        note: `started from ${from.name}`,
        from: from.id === OWN_SCHEME ? (from.from ?? BUILDER_SCHEME) : from.id,
        controls: Object.freeze(controls),
        styles: Object.freeze({ ...DEFAULT_NAVIGATION_STYLES, ...(from.styles ?? {}), ...(changes.styles ?? {}) })
    });
}
