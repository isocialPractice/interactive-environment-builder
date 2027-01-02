/**
 * The view session - everything the builder's surfaces hold between frames,
 * and the few things only a game can answer.
 *
 * In the host this package was lifted out of all of this is fields on one
 * class, and every surface reads it as `this`. Split into modules, each
 * surface takes the record as its first argument instead - which is the same
 * reading, written down.
 *
 * **It also carries the calls the surfaces make of each other**, as plain
 * properties the mount fills in. The dock draws the ground again, the ground
 * draws the overlays, the overlays read the dock: written as imports that
 * would be a ring, and `tools/check-boundary.mjs` refuses one. Written as
 * calls the mount hands over, each surface knows only what it is handed, which
 * is how the one class did it.
 *
 * Nothing here reaches a document, a pointer or a renderer. What it holds are
 * the states `js/build-*.js` make and the elements `js/view/markup.js` made.
 */

import { createBuildState } from '../build-mode.js';
import { createPickerState, pickerEntries } from '../build-picker.js';
import { CONFIRM_ENTRIES } from '../build-mode.js';
import { createListState } from '../build-list.js';
import { createHelpState } from '../build-help.js';
import { createPaletteState } from '../build-palette.js';
import {
    createBuilderSettingsState, builderOptionsFor, builderNavigation, setDefaultNavigationProgram,
    BUILDER_SETTINGS_STORAGE_KEY
} from '../builder-settings.js';
import { navigationSchemes } from '../navigation.js';
import { createExploreState } from '../explore.js';
import { createEditorState } from '../element-editor.js';
import { DEFAULT_ENVIRONMENT_ID } from '../environment/presets.js';
import { DEFAULT_ALTITUDE_UNIT } from '../support/units.js';
import { CANVAS_FOG, DEFAULT_TILE_REACH } from '../build-camera.js';
import { BUILDER_ART } from '../build-tools.js';
import { toolSet } from '../custom-tools.js';
import { workingVectors } from './projection.js';
import { defaultStorage } from './store.js';

/**
 * How often, in milliseconds, the ground under a handle's drag is drawn again.
 * A canvas takes the better part of a frame to draw, so a drag writes the
 * edit on every move and the ground catches up at this pace, and once more
 * when the handle is let go.
 */
export const GROUND_REDRAW_MS = 120;

/** How soon after a click a second on the same spot is the same double click, in milliseconds. */
export const DOUBLE_CLICK_MS = 500;

/** Keys a canvas keeps from the browser, whose own use of them would take the page from the builder. */
export const CANVAS_SWALLOWED_KEYS = Object.freeze(['AltLeft', 'AltRight']);

/** The palette's lasso tile, whose presses on the canvas draw the selection. */
export const LASSO_PALETTE_TOOL = 'lasso';

/**
 * How far, in screen pixels, a free lasso travels between the points it
 * gathers: close enough to follow a hand, far enough apart that a slow drag is
 * not a thousand points.
 */
export const LASSO_SAMPLE_PIXELS = 6;

/**
 * The events a game may listen for on a mounted builder.
 *
 * `explored` is the only one that is not about a session starting or ending: it
 * says which of the builder's two states has the canvas now - see
 * `js/explore.js`. A game that never offers explore never hears it.
 *
 * **`saving` is the one that is asked rather than told**, and the only one the
 * builder waits on. It goes out before a built world is kept, and the reading
 * the keep then makes - `chosenEnvironment`, which says which world the game is
 * holding - is made after every listener has run. A game whose own screen
 * decides which world it holds puts that screen on the world being kept there,
 * because the keep records the answer as the world the build belongs to and
 * nothing later changes it. Everything else a game does about a save belongs on
 * `saved`, which goes out after.
 */
export const BUILDER_EVENTS = Object.freeze(['opened', 'closed', 'saving', 'saved', 'left', 'explored']);

/**
 * Makes the record every surface reads.
 *
 * The options are `docs/host.md`'s rows, with a default for every one that can
 * have a sensible one - which is all of them but the renderer, the scene, the
 * camera and the drawn world, because no package can make those up.
 */
export function createViewSession({
    // --- What the game already has ---------------------------------------
    renderer,
    scene,
    camera,
    world,
    elements,
    win = globalThis,

    // --- Where what a person chose is kept --------------------------------
    storage = defaultStorage(),
    settingsKey,
    paletteKey,
    loadedWorldKey,
    store = {},

    // --- The game's own answers -------------------------------------------
    vehicles = null,
    models = null,
    heightUnit = () => DEFAULT_ALTITUDE_UNIT,
    optionMarks = null,
    art = BUILDER_ART,
    hidden = () => false,
    /**
     * Whether a canvas's control list opens expanded, or collapsed to its hint
     * line. Expanded is right for a keyboard, which is what the list names:
     * a canvas is a screen with nothing else on it to say what it answers to.
     * A game that knows this machine has no keyboard passes false, and the list
     * starts out of the way of the ground a finger is working - it names keys
     * that machine has none of, and opens on the one line that says how to open
     * the rest. Read once, at the mount: a phone does not grow a keyboard
     * halfway through.
     */
    controlsOpen = true,
    chosenEnvironment = null,
    wantsStrip = () => false,
    mayOpen = () => true,
    /**
     * Whether the world the browser keeps for the builder is the one in force.
     *
     * A game playing a world of its own - one a file brought, chosen on a screen
     * of its own - answers false, and two things follow. The build the browser
     * kept is not put back over that world when `restore` reads it, which it
     * would otherwise do a moment after the game laid its own; and nothing is
     * kept while that world is being played, the file's world having a home of
     * its own and a second copy being the same world twice with its models twice
     * over.
     *
     * A game that says nothing gets the builder exactly as it is: the world it
     * kept is the world it puts back, which is what a game with one world at a
     * time wants. Asked at each reading rather than read once, the answer being
     * a choice a person makes while the game is running.
     */
    keepsWorld = () => true,
    restoreConditions = null,
    formats = undefined,
    formatName = undefined,
    suffix = undefined,
    description = undefined,
    starterFolder = undefined,
    reach = DEFAULT_TILE_REACH,
    far = 0,
    fog = 1,
    canvasFog = CANVAS_FOG,

    // --- The navigation the game offers -----------------------------------
    /**
     * What a game may say about which press moves the view: the scheme it
     * starts on, the schemes it offers, a scheme of its own, and the keys it
     * reserves. A game that says nothing gets `builder` and the whole list -
     * see `docs/navigation.md` and the rows in `docs/host.md`.
     */
    navigation = null,

    // --- The tools the game adds, and the ones it leaves out ----------------
    /**
     * The game's own tool definitions, as `defineTool` makes one or as plain
     * objects this checks for it, and the built-in ids it has no use for - a
     * driving game has no runway. A game that says nothing about either gets
     * the package's own fifteen, which is the builder exactly as it was before
     * a tool could be added. See `js/custom-tools.js` and
     * `docs/custom-tools.md`.
     */
    tools = [],
    without = []
} = {}) {
    // The mount's tool list, built before the session that carries it. The
    // keys the host reserves are spoken for here, so a tool is never given one
    // of them; the navigation's own are resolved against the tools rather than
    // the other way round, as they have been since Phase 16 - a scheme never
    // takes a key a tool is on.
    const toolList = toolSet({ tools, without, taken: navigation?.reserve ?? [] });

    const view = {
        // --- The game's own ------------------------------------------------
        renderer, scene, camera, world, elements, win,
        storage, store,
        vehicles, models,
        heightUnit, optionMarks, art, hidden, wantsStrip, mayOpen, keepsWorld, restoreConditions,
        formats, formatName, suffix, description, starterFolder,
        reach, far, fog, canvasFog, navigation,

        /**
         * The world the game is holding, which a build kept is kept under.
         * A game that names none is answered with the canvas's own, which is
         * what a host with one world at a time wants.
         */
        chosenEnvironment,

        // --- The builder's own states ----------------------------------------
        /**
         * Every tool this mount has: the built-ins the game left in and the
         * ones it defined, in the palette's order and each on a key nothing
         * else holds. Read by the palette, the panel, the keys, the control
         * list and the `TOOL KEYS` rows alike, so none of them can describe a
         * tile another has not got.
         */
        tools: toolList,
        /** The session: what is open, the tool in hand, the edit, the selection. */
        builder: createBuildState({ tools: toolList }),
        /** The canvas its picker has settled on. */
        picker: createPickerState(),
        /** The picker drawn as one cursor across its cards and the two rows under them. */
        pickerState: null,
        /** The confirm a canvas asks, as a cursor over its three buttons. */
        confirmState: createListState(CONFIRM_ENTRIES),
        /** The canvas's control list, open when a canvas first opens unless the game said otherwise. */
        buildHelpState: createHelpState(controlsOpen),
        /** The elements of the world the editor is holding, and their ranges. */
        editor: null,
        /** The editor's rows, as a cursor over them. */
        editorState: null,
        /** The builder's own preferences. */
        builderSettings: null,
        /** Their rows, as one cursor across the five groups. */
        builderSettingsListState: null,
        /** Whether the tools are folded away, kept for the next canvas. */
        paletteState: createPaletteState(storage, paletteKey),

        // --- The camera over a canvas ----------------------------------------
        /** The orbit a pointer and the keys move, and null off a canvas. */
        buildCamera: null,
        /** How fast a gesture moves it, off the builder's own settings. */
        buildCameraSpeed: 1,
        /**
         * The navigation in force, resolved: which press drives which camera
         * control, which keys each is on, and the styles. Written by
         * `applyBuilderSettings` and read by the pointer, the keys, the frame
         * and the control list alike, so the list cannot describe a press the
         * view does not answer to.
         */
        buildNavigation: null,
        /** The look or fly press being held, and null while none is. */
        canvasLooking: null,
        /**
         * Explore: whether it has the canvas, the camera it was last looking
         * through, the build camera taken aside, and where it started. The
         * build camera above is whichever of the two states' camera the frame
         * is standing, so every gesture is read against one field - see
         * `js/explore.js`.
         */
        explore: createExploreState(),
        /** The drag of the view being made while exploring, if one is. */
        exploreDrag: null,
        /** Whether Alt was held with the last move key, which slows the move down. */
        exploreSlow: false,
        /** The move keys held down, which the frame reads rather than the key event. */
        buildKeys: new Set(),
        /** What a pick reads the canvas's ground against, worked out once per canvas. */
        canvasGround: null,
        /** The field of view and the far plane the game had, put back on the way out. */
        heldFov: null,
        heldFar: null,

        // --- The pointer over a canvas ---------------------------------------
        /** Where the pointer last was, and null for one that has left or never come. */
        canvasPointer: null,
        /** The drag of the view being made, if one is. */
        canvasDrag: null,
        /** The committed placement under the pointer, which Select outlines lightly. */
        hovered: null,
        /** The outlines traced so far, kept by what they are the outline of. */
        outlines: new Map(),
        /** Whether anything is on the overlay, so a canvas closing clears it once. */
        overlayDrawn: false,
        /** The 2D context the outlines are drawn into. */
        overlayContext: null,
        /** The two vectors every ray and every projection is worked in. */
        vectors: null,

        // --- The gumball -------------------------------------------------------
        /** The gumball as the last frame laid it out, which a press is hit-tested against. */
        gumball: null,
        /** The handle under the pointer. */
        gumballHover: null,
        /** The drag of a handle being made. */
        gumballDrag: null,
        /** Whether the ground is behind what a drag has written, and when it was last drawn. */
        groundStale: false,
        groundDrawnAt: 0,

        // --- The gestures -------------------------------------------------------
        /** The marquee being drawn - a shifted left press with Select. */
        marquee: null,
        /** The start point's knob as the last frame drew it, and the press turning it. */
        startKnob: null,
        startTurning: null,
        /** The shape the lasso is drawing and has not finished. */
        lassoDrawing: null,
        /** Where and when a click-per-vertex shape was last closed. */
        lassoClosed: null,
        /** The stroke being laid and not let go of. */
        strokeDrawing: null,
        /** A combined selection's edge as last traced, and an extrusion's surface's. */
        selectionTrace: null,
        surfaceTrace: null,

        // --- The dock ------------------------------------------------------------
        /** What the dock last drew, which a press on it is read against. */
        dockShown: null,
        /** The holder an edit in hand is stepped through, and a stroke tool's own. */
        draftHolder: null,
        strokeHolder: null,
        /** Which of the world's own elements are open on Select's panel. */
        worldOpen: new Set(),
        /** Whether the outliner's section is open. One flag: it is one section. */
        outlinerOpen: false,

        // --- The palette ------------------------------------------------------
        /** A press being held on a group's tile, so the click after it chooses nothing. */
        paletteHeld: null,
        /**
         * Whether the group's flyout was drawn the last time the overlays were
         * synced. The menu moves the focus into itself when it opens and back to
         * the tile when it shuts, so what it needs is the change rather than the
         * state - which `sculptFlyoutOpen` already has.
         */
        flyoutOpen: false,

        // --- Files, models and worlds ---------------------------------------------
        /** The models loaded so far, which every insert menu offers cards from. */
        assets: [],
        /** The model being taken through the step after loading, and its preview. */
        assetRead: null,
        assetPreview: null,
        /** The worlds the game ships, as its folder's own list has them. */
        starters: [],
        /** The one world a file brought that the browser keeps. */
        loadedWorld: null,

        // --- The renderers --------------------------------------------------------
        /** The dock's own renderer, and the lists every panel's rows are drawn with. */
        dockView: null,
        lists: {},

        // --- What the surfaces ask of each other ------------------------------------
        // Filled in by the mount. Written as calls rather than as imports so the
        // layer has no ring in it - see the note at the top of this file.
        /** Tells everyone listening for one of `BUILDER_EVENTS` what happened. */
        emit: () => {},
        syncOverlays: () => {},
        syncDock: () => {},
        redrawCanvas: () => {},
        redrawEditor: () => {},
        redrawPicker: () => {},
        drawPalette: () => {},
        drawBuildHelp: () => {},
        confirmOpened: () => {},
        draftKept: () => {},
        currentDraftHolder: () => null,
        requestLeaveBuilder: () => {},
        onPaletteClick: () => {},
        openBuilderSettingsPanel: () => false,
        closeBuilderSettingsPanel: () => {},
        /**
         * The builder's settings handed to what they drive, which is also
         * where the navigation in force is resolved. A game that writes one of
         * these rows from a menu of its own calls this, as the screen does.
         */
        applyBuilderSettings: () => {},
        /**
         * Explore, which is the builder's second state: entered, left, and one
         * frame of it moved. Handed over rather than imported, because
         * `js/view/explore.js` reads the pointer and the keys from the modules
         * that listen for them and those modules would otherwise have to read it
         * back - see the note at the top of this file.
         */
        enterExplore: () => false,
        leaveExplore: () => false,
        toggleExplore: () => false,
        forgetExplore: () => {},
        trackExploreCamera: () => {},
        onExplorePress: () => {},
        onExploreDrag: () => {},
        onExploreRelease: () => {},
        onExploreWheel: () => {},
        onExploreKey: () => {},
        onExploreKeyUp: () => {},
        /** Every gesture in hand let go of where it is, which entering explore does. */
        letGestureGo: () => {},
        applyEditor: () => {},
        assetStepChanged: () => {},
        loadAssetFromBuilder: () => {},
        removeAssetFromBuilder: () => {},
        addAssetFromBuilder: () => {},
        cancelAssetFromBuilder: () => {},
        saveEnvironmentFromBuilder: () => {},
        loadEnvironmentFromBuilder: () => {},
        loadStarterFromBuilder: () => {},
        loadIntoCanvas: () => {},
        removeAsset: () => {},
        syncKeptWorld: () => {},
        leaveBuilder: () => {},
        releaseCanvasView: () => {},
        saveBuiltWorld: () => {},
        onConfirmKey: () => {},

        // --- Who is listening -------------------------------------------------------
        /** Who is told about each of `BUILDER_EVENTS`, and `emit` above is how. */
        listeners: new Map(BUILDER_EVENTS.map((name) => [name, new Set()])),
        /** Everything the mount put on the page, to be taken off again. */
        letGo: []
    };

    view.pickerState = createListState(pickerEntries(view.picker));
    const schemes = navigationSchemes({ offer: navigation?.schemes ?? null, add: navigation?.add ?? [] });
    view.navigationSchemes = schemes;
    view.builderSettings = createBuilderSettingsState(storage, builderOptionsFor({ schemes, tools: toolList }), {
        key: settingsKey,
        schemes,
        reservedKeys: navigation?.reserve ?? []
    });
    // A game that names a scheme to start on names it rather than storing it,
    // so a person who has never opened the settings gets the game's answer and
    // one who has chosen for themselves keeps their own choice.
    if (navigation?.default != null && storage?.getItem?.(settingsKey ?? BUILDER_SETTINGS_STORAGE_KEY) == null) {
        setDefaultNavigationProgram(view.builderSettings, navigation.default);
    }
    view.buildNavigation = builderNavigation(view.builderSettings);
    view.builderSettingsListState = createListState(view.builderSettings.entries);
    view.editor = createEditorState(chosenEnvironment?.() ?? DEFAULT_ENVIRONMENT_ID, wantsStrip());
    view.editorState = createListState(view.editor.entries);
    view.loadedWorldKey = loadedWorldKey;
    if (camera) view.vectors = workingVectors(camera);

    return view;
}

/** The ground a canvas is drawn on, which every pick and every outline reads. */
export function terrainOf(view) {
    return view.world?.terrain ?? null;
}

/** How wide the canvas is, in world units - the one figure every footprint is measured against. */
export function canvasSize(view) {
    return terrainOf(view)?.size ?? 0;
}

/** The ground's height at a point, as every outline and every placement reads it. */
export function groundAt(view) {
    const terrain = terrainOf(view);
    return (x, z) => terrain?.getTerrainHeightAt(x, z) ?? 0;
}

/** The world the game is holding, which a build kept is kept under. */
export function heldEnvironment(view, fallback = null) {
    return view.chosenEnvironment?.() ?? fallback;
}

/** Tells everyone listening for an event what happened. */
export function tell(view, name, detail = null) {
    for (const listener of view.listeners.get(name) ?? []) {
        try {
            listener(detail);
        } catch {
            // A game's own listener throwing is the game's: the builder goes on.
        }
    }
}
