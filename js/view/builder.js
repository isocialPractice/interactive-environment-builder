/**
 * The builder, built - the whole of what `mountBuilder` does, with the model
 * reader handed in.
 *
 * It makes the markup, puts the stylesheet on the page, builds the session,
 * wires every surface of this layer to every other, listens for the pointer and
 * the keyboard, and hands back a handle: open it, close it, drive one frame of
 * it, listen for what it did, and dispose of it. A game writes no handler, no
 * element and no style of its own.
 *
 * **It names no renderer**, which is why `models` is a required option here and
 * a defaulted one on `mountBuilder`: the package's own reader is
 * `js/asset-loader.js`, which names the renderer a game supplies, so a module
 * that imported it could not be loaded in a plain runtime with nothing
 * installed. `js/view/mount.js` is the twenty lines that supply it; everything
 * else is here, and is driven in full by `test/builder.test.js`.
 *
 * Everything the package asks of a game is a row of `docs/host.md`, and every
 * row that can have a default has one: the smallest game that can open the
 * builder passes the renderer, the scene, the camera, a drawn world and the
 * model reader `mountBuilder` fills in for it.
 */

import { PanelView } from './panel-view.js';
import { ListView, followPointers, forgetPointer } from './list-view.js';
import { setListEntries } from '../build-list.js';
import { buildMarkup, insertStylesheet } from './markup.js';
import { CARD_ENTRY } from '../build-picker.js';
import {
    AUTO_ACCEPT_GROUP, VIEW_GROUP, SNAPPING_GROUP, NAVIGATION_GROUP, TOOL_KEYS_GROUP, BUILDER_END_GROUP,
    BUILDER_SETTINGS_FROM_BUILDER, builderExploreKey,
    builderOptionsFor, builderSettingsEntries, syncBuilderSettingsEntries, defaultBuilderSettings
} from '../builder-settings.js';
import { addSessionTool, removeSessionTool } from '../build-mode.js';
import { drawnBy } from '../custom-tools.js';
import { BUILD_FROM_TITLE, buildModeShowing, buildModeDrawing, buildModePicking } from '../build-mode.js';
import { createViewSession, tell, groundAt, heldEnvironment, BUILDER_EVENTS } from './session.js';
import { workingVectors } from './projection.js';
import {
    trackCanvasCamera, redrawCanvas, releaseCanvasView, startCanvas, canvasCursor
} from './canvas.js';
import { drawBuildOverlay } from './overlay.js';
import { listenForPointer, endCanvasDrag, endMarquee, endStartTurn, endHostDrag } from './pointer.js';
import { builderHasKeys, listenForKeys } from './keys.js';
import { endGumballDrag, cancelLasso, cancelStroke } from './drags.js';
import {
    syncDock, currentDraftHolder, draftKept, onDockStep, onDockType, onDockNudge, onDockAction,
    onDockFold, onDockShape, onDockColor, onDockDropper, onDockText, onDockBar,
    onOutlinerPick, onOutlinerName, onOutlinerBox
} from './dock.js';
import { drawPalette, drawFlyout, onPaletteClick } from './palette.js';
import {
    redrawPicker, onPickerPointer, openBuilder, leaveBuilder, requestLeaveBuilder,
    confirmOpened, onConfirmKey, onConfirmPointer, answerBuildConfirm, saveBuiltWorld,
    openBuilderSettingsPanel, closeBuilderSettingsPanel, applyBuilderSettings,
    onBuilderSettingsPointer, builderKeys,
    redrawEditor, openEditorPanel, syncEditor, onEditorKey, onEditorPointer, applyEditor,
    drawHeldWorld, drawBuildHelp, onBuildHelpClick
} from './panels.js';
import { syncOverlays, watchPaletteBottom } from './screen.js';
import {
    enterExploreMode, leaveExploreMode, toggleExploreMode, forgetExploreMode,
    trackExploreCamera, drawExploreButton, syncExploreButton, builderStateNow,
    onExplorePress, onExploreDrag, onExploreRelease, onExploreWheel,
    onExploreKey, onExploreKeyUp, endExploreDrag
} from './explore.js';
import { exploring, EXPLORE_CONTROLS, exploreHelpLines } from '../explore.js';
import {
    restoreAssets, syncKeptWorld, assetStepChanged, loadAssetFromBuilder, addAssetFromBuilder,
    cancelAssetFromBuilder, removeAssetFromBuilder, removeAsset, saveEnvironmentFromBuilder,
    loadEnvironmentFromBuilder, loadStarterFromBuilder, loadIntoCanvas, readStarterWorlds,
    loadStarter, adoptLoadedWorld, adoptAssets, assetsChanged, chooseEnvironmentFile,
    writeEnvironment, saveOutcome
} from './files.js';
import { readLoadedWorld } from '../loaded-world.js';
import { closeEditor, playedStartPoint } from '../element-editor.js';
import { startAltitudeFeet } from '../start-point.js';
import { CONFIRM_STAY } from '../build-mode.js';
import { unknownMountOptions } from '../mount-options.js';

/** The five a game cannot be answered for, each named in `docs/host.md`. */
export const BUILDER_NEEDS = Object.freeze(['renderer', 'scene', 'camera', 'world', 'models']);

/**
 * Builds the builder on a page.
 *
 * @param {object} options every row of `docs/host.md`. The five with no default
 *   are `BUILDER_NEEDS`: the renderer, the scene, the camera, the drawn world
 *   `drawWorld` hands back, and the model reader - which `mountBuilder` fills
 *   in with the package's own.
 * @returns {object} the handle described at the foot of this file.
 */
export function createBuilder(options = {}) {
    for (const name of BUILDER_NEEDS) {
        if (options[name] == null) throw new TypeError(`the builder needs a ${name}: see docs/host.md`);
    }

    // And the same question the other way round. Every option is a parameter
    // with a default, so a name the mount does not take is read by nothing and
    // defaulted over without a word - which for any of the storage names is
    // every world and every model a person kept, read back from somewhere else.
    // `js/mount-options.js` is why this is a refusal rather than a warning.
    const unknown = unknownMountOptions(options);
    if (unknown.length > 0) {
        throw new TypeError(
            `the builder takes no ${unknown.join(', no ')}: see docs/host.md, or MOUNT_OPTIONS for every option it does take`
        );
    }

    const elements = buildMarkup(options.container ?? null);
    const view = createViewSession({ ...options, elements });

    view.vectors = workingVectors(view.camera);
    view.overlayContext = elements.buildOverlay.getContext('2d');
    view.loadedWorld = readLoadedWorld(view.storage, { key: view.loadedWorldKey, formats: view.formats });

    wireCalls(view);
    makeRenderers(view);

    if (options.stylesheet !== false) {
        view.letGo.push(insertStylesheet(options.stylesheet === true || options.stylesheet == null
            ? undefined
            : options.stylesheet));
    }

    // The palette, the flyout and the control list are drawn once rather than
    // every frame: which tools there are does not change while the page is
    // open, and which one is live is marked on them by the screen.
    drawPalette(view);
    drawFlyout(view);
    drawBuildHelp(view);
    drawExploreButton(view);
    applyBuilderSettings(view);

    view.letGo.push(listenForPointer(view));
    view.letGo.push(listenForKeys(view));
    view.letGo.push(listenForPanels(view));
    view.letGo.push(watchPaletteBottom(view));

    syncOverlays(view);

    return makeHandle(view, elements);
}

/**
 * What each surface asks of the others, handed over here.
 *
 * Written as calls rather than as imports so this layer has no ring in it,
 * which `tools/check-boundary.mjs` is what holds. See the note at the top of
 * `js/view/session.js`.
 */
function wireCalls(view) {
    view.emit = (name, detail = null) => tell(view, name, detail);
    view.syncOverlays = () => syncOverlays(view);
    view.syncDock = (canvas) => syncDock(view, canvas);
    view.redrawCanvas = () => redrawCanvas(view);
    view.redrawEditor = () => redrawEditor(view);
    view.redrawPicker = () => redrawPicker(view);
    view.drawPalette = (built) => drawPalette(view, built);
    view.drawBuildHelp = () => drawBuildHelp(view);
    view.confirmOpened = () => confirmOpened(view);
    view.onConfirmKey = (e) => onConfirmKey(view, e);
    view.draftKept = () => draftKept(view);
    view.currentDraftHolder = () => currentDraftHolder(view);
    view.requestLeaveBuilder = () => requestLeaveBuilder(view);
    view.leaveBuilder = (kept) => leaveBuilder(view, kept);
    view.releaseCanvasView = () => releaseCanvasView(view);
    view.onPaletteClick = (id) => onPaletteClick(view, id);
    view.openBuilderSettingsPanel = (from) => openBuilderSettingsPanel(view, from);
    view.closeBuilderSettingsPanel = () => closeBuilderSettingsPanel(view);
    // Handed over because the navigation a person chooses is resolved here and
    // the screen is not the only thing that writes it: a game that sets a row
    // from a menu of its own, and `tools/view-check.mjs` choosing a scheme to
    // work the view under, both go through this one call.
    view.applyBuilderSettings = () => applyBuilderSettings(view);
    // Explore, the builder's second state. Handed over for the reason the rest
    // of this list is: the pointer and the keys listen, `js/view/explore.js`
    // answers, and neither imports the other.
    view.enterExplore = () => enterExploreMode(view);
    view.leaveExplore = () => leaveExploreMode(view);
    view.toggleExplore = () => toggleExploreMode(view);
    view.forgetExplore = () => forgetExploreMode(view);
    view.trackExploreCamera = (elapsed) => trackExploreCamera(view, elapsed);
    view.onExplorePress = (e) => onExplorePress(view, e);
    view.onExploreDrag = (e) => onExploreDrag(view, e);
    view.onExploreRelease = (e) => onExploreRelease(view, e);
    view.onExploreWheel = (e) => onExploreWheel(view, e);
    view.onExploreKey = (e) => onExploreKey(view, e);
    view.onExploreKeyUp = (e) => onExploreKeyUp(view, e);
    view.letGestureGo = () => letGestureGo(view);
    view.applyEditor = (redraw) => applyEditor(view, redraw);
    view.saveBuiltWorld = (environment, placements, world, play) =>
        saveBuiltWorld(view, environment, placements, world, play);
    view.syncKeptWorld = () => syncKeptWorld(view);
    view.assetStepChanged = (config) => assetStepChanged(view, config);
    view.loadAssetFromBuilder = () => loadAssetFromBuilder(view);
    view.addAssetFromBuilder = () => addAssetFromBuilder(view);
    view.cancelAssetFromBuilder = () => cancelAssetFromBuilder(view);
    view.removeAssetFromBuilder = () => removeAssetFromBuilder(view);
    view.removeAsset = (id) => removeAsset(view, id);
    view.saveEnvironmentFromBuilder = () => saveEnvironmentFromBuilder(view);
    view.loadEnvironmentFromBuilder = () => loadEnvironmentFromBuilder(view);
    view.loadStarterFromBuilder = () => loadStarterFromBuilder(view);
    view.loadIntoCanvas = (starter) => loadIntoCanvas(view, starter);
}

/**
 * Every gesture in hand let go of where it is: the view's drag, a handle's, a
 * lasso's, a stroke's, a marquee and the start point's knob.
 *
 * Written once here rather than at each caller because Escape already drops all
 * six in `js/view/keys.js` and explore has to drop the same six on the way in -
 * a drag half made is a drag whose surface is about to come off the screen. The
 * calls are the handlers' own, so nothing is dropped twice differently.
 */
function letGestureGo(view) {
    endCanvasDrag(view);
    endGumballDrag(view);
    cancelLasso(view);
    cancelStroke(view);
    endMarquee(view);
    endStartTurn(view);
    endHostDrag(view);
    endExploreDrag(view);
}

/**
 * The renderers: the dock's own, and the lists every panel's rows are drawn
 * with.
 *
 * The picker is two lists under one cursor - the canvases as cards in two
 * columns, and `START` and `BACK` beneath them - and the builder's settings are
 * five, one to each heading. Both are walked as the one list the cursor already
 * treats them as, which is what `followPointers` is for.
 */
function makeRenderers(view) {
    view.dockView = new PanelView(view.elements.dock, {
        onStep:    (entry, step, coarse) => onDockStep(view, entry, step, coarse),
        onType:    (entry, figure, field) => onDockType(view, entry, figure, field),
        onNudge:   (id, sign) => onDockNudge(view, id, sign),
        onAction:  (id) => onDockAction(view, id),
        onFold:    (id) => onDockFold(view, id),
        onShape:   (id) => onDockShape(view, id),
        onColor:   (entry, rgb) => onDockColor(view, entry, rgb),
        onDropper: (entry) => onDockDropper(view, entry),
        onText:    (id, text) => onDockText(view, id, text),
        onBar:     (id) => onDockBar(view, id),
        onOutlinerPick: (index, press) => onOutlinerPick(view, index, press),
        onOutlinerName: (index, text) => onOutlinerName(view, index, text),
        onOutlinerBox:  (index, field) => onOutlinerBox(view, index, field),
        marks: view.optionMarks,
        art: view.art
    });

    view.lists.editor = new ListView(view.elements.editorMenu, view.editorState);
    view.lists.editor.followPointer((index, choose, step) => onEditorPointer(view, index, choose, step));

    view.lists.pickerCards = new ListView(
        view.elements.pickerCards, view.pickerState, entry => entry.kind === CARD_ENTRY
    );
    view.lists.pickerActions = new ListView(
        view.elements.pickerActions, view.pickerState, entry => entry.kind !== CARD_ENTRY
    );
    followPointers(
        [view.lists.pickerCards, view.lists.pickerActions],
        (index, choose) => onPickerPointer(view, index, choose)
    );

    const inGroup = (group) => (entry) => entry.group === group;
    view.lists.builderSettings = [
        new ListView(view.elements.settingsAuto, view.builderSettingsListState, inGroup(AUTO_ACCEPT_GROUP)),
        new ListView(view.elements.settingsView, view.builderSettingsListState, inGroup(VIEW_GROUP)),
        new ListView(view.elements.settingsSnap, view.builderSettingsListState, inGroup(SNAPPING_GROUP)),
        new ListView(view.elements.settingsNav, view.builderSettingsListState, inGroup(NAVIGATION_GROUP)),
        new ListView(view.elements.settingsKeys, view.builderSettingsListState, inGroup(TOOL_KEYS_GROUP)),
        new ListView(view.elements.settingsEnd, view.builderSettingsListState, inGroup(BUILDER_END_GROUP))
    ];
    followPointers(view.lists.builderSettings,
        (index, choose, step) => onBuilderSettingsPointer(view, index, choose, step));

    view.lists.confirm = new ListView(view.elements.confirmMenu, view.confirmState);
    view.lists.confirm.followPointer((index, choose) => onConfirmPointer(view, index, choose));
}

/**
 * The listeners the panels want that are not the pointer's or the keyboard's:
 * the control list collapsing, and a press on the layer behind a confirm
 * calling the question off, the way Escape does.
 */
function listenForPanels(view) {
    const off = [];
    const on = (target, name, handler) => {
        target.addEventListener(name, handler);
        off.push(() => target.removeEventListener(name, handler));
    };

    on(view.elements.buildHelp, 'click', () => onBuildHelpClick(view));
    on(view.elements.confirm, 'click', (e) => {
        if (e.target === view.elements.confirm) answerBuildConfirm(view, CONFIRM_STAY);
    });

    return () => { for (const stop of off) stop(); };
}

/**
 * The handle a game is given.
 *
 * Two mounts on one page share no state: every field of the session is made
 * here, every element is made inside the container this mount was given, and
 * `dispose` takes off exactly what this mount put on.
 */
/**
 * Everything drawn from the tool list, drawn again: the palette, the group's
 * flyout, the control list, the `TOOL KEYS` rows and the dock.
 *
 * It is one function because a tool added or taken away changes all five, and
 * five surfaces redrawn one at a time is five chances to forget one - which
 * would be a palette with a tile the keys do not answer to, or a control list
 * describing a tile that is not there.
 */
function redrawTools(view) {
    view.builderSettings.options = builderOptionsFor({
        schemes: view.navigationSchemes,
        tools: view.tools
    });
    view.builderSettings.values = { ...defaultBuilderSettings(view.builderSettings.options), ...view.builderSettings.values };
    view.builderSettings.entries = builderSettingsEntries(view.builderSettings.options);
    syncBuilderSettingsEntries(view.builderSettings);
    setListEntries(view.builderSettingsListState, view.builderSettings.entries);

    drawPalette(view);
    drawFlyout(view);
    drawBuildHelp(view);
    syncExploreButton(view);
    applyBuilderSettings(view);
    syncOverlays(view);
}

function makeHandle(view, elements) {
    let disposed = false;

    const handle = {
        /** Opens the builder, on its picker or on the world it last kept. */
        open(from = BUILD_FROM_TITLE) {
            const opened = openBuilder(view, from);
            if (opened) {
                syncOverlays(view);
                view.emit('opened', { from, canvas: buildModeDrawing(view.builder) });
            }
            return opened;
        },

        /** Closes it, keeping nothing that was not already kept. */
        close() {
            if (!buildModeShowing(view.builder)) return false;
            leaveBuilder(view);
            syncOverlays(view);
            return true;
        },

        /** Whether build mode is on the screen - its canvas, or its picker. */
        get showing() { return buildModeShowing(view.builder); },
        /** Whether it is on a canvas, rather than on the picker. */
        get canvas() { return buildModeDrawing(view.builder); },
        /** Whether it is on the picker. */
        get picking() { return buildModePicking(view.builder); },

        /**
         * Whether the builder is reading the keyboard, which is any of its three
         * screens being up: build mode, its own settings, or the element editor.
         *
         * Wider than `showing` on purpose, and the two are different questions.
         * The builder's settings open over a game's own settings screen and the
         * element editor opens on its own, so either can have the keyboard with
         * build mode nowhere on the screen.
         *
         * **This is the reading a game with its own key routing needs.** The
         * builder reads the keyboard in the capture phase and stops the press,
         * which keeps it from every other object in its path - but not from a
         * game listening on this same window in the capture phase, because
         * stopping propagation does not stop a window's other capture
         * listeners. A game with such a listener asks this and returns while
         * the answer is yes, and then the one key it still wants over a canvas
         * - a shutter, say - is the one it reads there.
         */
        get keyboard() { return builderHasKeys(view); },

        /**
         * One frame: the keys held down move the view, the camera is stood
         * where the orbit says, the hover is read again, and the outlines are
         * drawn over the scene.
         *
         * `elapsed` is how long the last frame took, in seconds. Called after
         * the game has rendered its own frame, so the outlines are drawn over
         * the picture they belong to. Off a canvas it clears the overlay once
         * and does nothing else.
         */
        update(elapsed = 0) {
            if (buildModeDrawing(view.builder)) trackCanvasCamera(view, elapsed);
            drawBuildOverlay(view);
        },

        /**
         * Which state the builder is in, as one word: `build` or `explore`.
         *
         * On the handle as well as on `explore` above, because a game asking
         * "which state is this" is asking about the builder and not about
         * explore - and because it is the one reading a game that offers explore
         * from a menu of its own needs every frame.
         */
        get state() { return builderStateNow(view); },

        /**
         * The window changed size: the overlay is redrawn at the new one, and
         * every surface placed against the window is placed again.
         *
         * The overlay alone was not enough once the tool menu learned to wrap.
         * It is `position: fixed` with a `left` and a `top` clamped inside the
         * window, and the sheet lays it across as many lines as the glass
         * leaves, so a phone turned on its side keeps the portrait clamp: the
         * menu stays where a 320 wide window put it and its lower lines stand
         * below a 320 tall one, with nothing to scroll them into reach. The
         * clamp would have fitted it had anything run. So a resize syncs the
         * surfaces, which is what re-reads the wrap and re-clamps the menu.
         */
        resize() {
            drawBuildOverlay(view);
            syncOverlays(view);
        },

        /**
         * Listens for one of `BUILDER_EVENTS`: `opened`, `closed`, `saving`,
         * `saved`, `left` and `explored`.
         *
         * `saving` is the one the builder waits on - it goes out before a built
         * world is kept, and what the keep reads of the game is read after every
         * listener has run. See `BUILDER_EVENTS`.
         */
        on(name, listener) {
            view.listeners.get(name)?.add(listener);
            return handle;
        },

        /** Stops listening. */
        off(name, listener) {
            view.listeners.get(name)?.delete(listener);
            return handle;
        },

        /** The events a game may listen for. */
        events: BUILDER_EVENTS,

        /**
         * The tools this builder has, and the two ways a game changes them
         * after the mount: one earned part way through a game, or one it has
         * for one kind of level only.
         *
         * `tools.list` is the set itself - every row, which of them work, where
         * each one's key stands - and is read rather than written: a tool joins
         * through `add` and leaves through `remove`, so the palette, the panel,
         * the keys and the control list are all drawn again from one place.
         *
         * **Taking away the tool in hand chooses Select first**, so a canvas is
         * never left live on a tool that is not there. What a tool already
         * placed stays in the world: a world holding what a left-out tool made
         * still draws it and still saves it.
         */
        tools: {
            get list() { return view.tools; },
            get ids() { return view.tools.ids; },
            /**
             * The one function to hand `drawWorld` so the things these tools
             * placed are drawn the game's own way, or null where none of them
             * draws its own - see `drawnBy` and `docs/custom-tools.md`.
             *
             * It is read off the handle rather than worked out by the mount
             * because the drawing is the game's: a game draws its world before
             * it mounts a builder over it, and the same world again after the
             * builder is closed.
             */
            get drawn() { return drawnBy(view.tools); },
            /** One definition added, checked by `defineTool` on the way in. */
            add(definition) {
                addSessionTool(view.builder, definition);
                view.tools = view.builder.tools;
                redrawTools(view);
                return true;
            },
            /** One taken away, a built-in by its id as readily as a host's own. */
            remove(id) {
                if (!removeSessionTool(view.builder, id)) return false;
                view.tools = view.builder.tools;
                redrawTools(view);
                return true;
            }
        },

        /**
         * Explore: the world as built, the tools away, and a camera the person
         * moves freely - the builder's second state.
         *
         * **Offered, never imposed.** Nothing in the builder calls any of this
         * for a game: a game with its own way of leaving build mode - a cockpit,
         * a driver's seat, a walking player - goes on using it and never touches
         * these calls, and the state machine behaves exactly as it did before
         * there was a second state. The one surface the builder puts up by
         * itself is the button, which is on the canvas's own chrome beside the
         * palette and the control list.
         *
         * Nothing in explore changes the world: see `docs/explore.md`.
         */
        explore: {
            /** Puts the tools away and leaves the world to be looked at. */
            enter() { return enterExploreMode(view); },
            /** Brings them back, exactly as they were. */
            leave() { return leaveExploreMode(view); },
            /** One or the other, from either state, which is what the key and the button do. */
            toggle() { return toggleExploreMode(view); },
            /** Whether explore has the canvas. */
            get on() { return exploring(view.explore); },
            /** Which of the two states is current: `build` or `explore`. */
            get state() { return builderStateNow(view); },
            /** Every control explore answers to, for a game drawing one help list. */
            get controls() { return EXPLORE_CONTROLS; },
            /** The same, as the lines a list is written on, with the key where it stands now. */
            lines() { return exploreHelpLines(builderExploreKey(view.builderSettings)); }
        },

        /** Opens the builder's own settings from a game's own settings screen. */
        openSettings(from = BUILDER_SETTINGS_FROM_BUILDER) {
            const opened = openBuilderSettingsPanel(view, from);
            if (opened) syncOverlays(view);
            return opened;
        },

        /** Closes them again, back to whichever screen opened them. */
        closeSettings() {
            const from = closeBuilderSettingsPanel(view);
            syncOverlays(view);
            return from;
        },

        /**
         * The element editor: the panel that lists a world's elements and moves
         * their declared ranges, which a game opens from its own menu.
         */
        editor: {
            open() {
                openEditorPanel(view);
                syncOverlays(view);
            },
            close() {
                closeEditor(view.editor);
                syncOverlays(view);
            },
            /** Puts it on the world the game is now holding. */
            sync() { return syncEditor(view); },
            /** A key, and the pointer, for a game that draws it on its own screen. */
            key(e) { return onEditorKey(view, e); },
            pointer(index, choose, step) { return onEditorPointer(view, index, choose, step); }
        },

        /**
         * The models the browser kept and the world the builder last kept, read
         * back once the page is up. A game calls it when it is ready for them;
         * nothing here calls it, because a game may want its own screen up
         * first.
         */
        restore() { return restoreAssets(view); },

        /**
         * And the other way: what the browser keeps for the next session put in
         * step with the world the editor is holding, or let go of where the
         * editor is holding none - or where the game answers `keepsWorld` false,
         * a world of its own being the one in force.
         *
         * Every way of the builder's own calls it itself. This is for a game
         * that changes which world it is holding on a screen of its own: the
         * editor is the builder's, so the game cannot put the keep in step
         * without asking, and a keep left behind is the world before last coming
         * back on the next reload.
         */
        keep() { return syncKeptWorld(view); },

        /** The worlds the game ships, fetched from its folder's own list. */
        starters() { return readStarterWorlds(view); },

        /** One of those worlds fetched and read, for a game's own list of them. */
        starter(row) { return loadStarter(view, row); },

        /** A world chosen from the browser's own open dialogue, read. */
        chooseFile() { return chooseEnvironmentFile(view); },

        /** A world written to a file, and what the save came to. */
        async save(world, name) { return saveOutcome(await writeEnvironment(view, world, name)); },

        /** A world a file brought made the one the browser holds. */
        adopt(loaded) { return adoptLoadedWorld(view, loaded); },

        /**
         * The models a world carried taken into the library: each checked
         * against the hash its id is drawn from, read into its model, and kept,
         * with an identical one already held left as it is. Resolves to null,
         * or to why one was refused with nothing kept.
         *
         * A game with a list of worlds of its own is what these two are for. A
         * world chosen from such a list brings its models with it, and the cards
         * every insert menu offers are drawn from the library - so a game that
         * adopted the world and not its models would draw boxes where the models
         * should be and would keep a world the next session could not read.
         * Every way in of the builder's own calls both itself.
         */
        adoptAssets(assets = []) { return adoptAssets(view, assets); },

        /**
         * And everything that draws from the library told it has changed: the
         * insert menus, the objects already standing in the world, and the
         * surfaces over it.
         */
        assetsChanged() { return assetsChanged(view); },

        /**
         * A world a file brought put on the editor as the build it is, so the
         * game is played over it and its rows are the ones the element editor
         * lists. The world the browser holds is `adopt`; this is the editor's
         * half of it, and a game calls both.
         */
        hold(loaded) {
            const world = loaded?.world;
            if (!world) return false;
            saveBuiltWorld(view, world.environment, world.placements, world.world, world);
            return true;
        },

        /**
         * How high above the sea a world's start point opens, in feet - the one
         * reading of a start point that cannot be worked out without the ground
         * under it, which is why it is here and not in `js/start-point.js`.
         */
        startAltitudeFeet() {
            return startAltitudeFeet(playedStartPoint(view.editor, heldEnvironment(view, view.editor.environmentId)),
                groundAt(view));
        },

        /** The world the editor is holding, laid again as the grid a game plays over. */
        draw() { return drawHeldWorld(view); },

        /** The keys a canvas reaches a tool on, for a game drawing one help list. */
        keys() { return builderKeys(view); },

        /** A canvas opened directly, for a game with its own way in. */
        openCanvas(environmentId) {
            const opened = startCanvas(view, environmentId);
            if (opened) syncOverlays(view);
            return opened;
        },

        /** What the mount made, for a game that wants to style or test one by id. */
        elements,

        /** What it holds, for a game that reads the session through the entry's own names. */
        session: view,

        /**
         * Takes the builder off the page: every listener, every element and the
         * stylesheet - and the camera the game had put back, if the builder was
         * on a canvas when it was asked.
         */
        dispose() {
            if (disposed) return false;
            disposed = true;
            if (buildModeDrawing(view.builder)) {
                // Explore left first, so the camera the game is handed back is
                // the one it had and not the one somebody was looking through.
                forgetExploreMode(view);
                view.world.setCanvas(false);
                releaseCanvasView(view);
            }
            for (const stop of view.letGo) stop();
            view.letGo.length = 0;
            forgetPointer();
            view.renderer.domElement.style.cursor = '';
            view.renderer.domElement.style.touchAction = '';
            elements.remove();
            for (const set of view.listeners.values()) set.clear();
            return true;
        }
    };

    return handle;
}

/** What a canvas's cursor now is, for a game that draws one of its own. */
export { canvasCursor };
