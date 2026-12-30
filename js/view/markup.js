/**
 * The builder's markup - the eleven blocks of a page that are the builder's,
 * made here rather than written into a host's own HTML.
 *
 * In the host this package was lifted out of ten of them are blocks of
 * `index.html`, and a second host would have written them again. The eleventh,
 * the build and explore button, is the package's own: the host leaves build
 * mode into a cockpit of its own, and a package that has none needed a way of
 * looking at what had been built - see `js/explore.js`. A game now
 * gives the builder one element to put them in - or nothing, and they go on the
 * document's body - and writes none of them.
 *
 * **The ids and the ARIA labels are the host's own, unchanged.** A page that
 * styled or tested one of them by id still finds it, and `css/builder.css` is
 * written against the same ids. `#canvas-container` and the loading screen are
 * not here: the package draws into a renderer a game already has.
 *
 * Nothing here listens for anything. The elements are made, handed back as one
 * record, and the surfaces that draw into them and the handlers that listen on
 * them are the other modules of this layer.
 *
 * It imports one thing, and it is a word rather than a behaviour: the axis the
 * flyout's menu is walked on. The page saying one axis while the keys walk
 * another is the one way these blocks can disagree with the code that works
 * them, so the two read the same constant - in the host this came from, the
 * page wrote the word itself and nothing held the two together.
 */

import { FLYOUT_MENU_ORIENTATION } from '../sculpt-tools.js';

/** The eleven blocks, by the id each is found under, in the order they are made. */
export const BUILDER_BLOCK_IDS = Object.freeze([
    'element-editor',
    'build-picker',
    'build-overlay',
    'build-palette',
    'build-dock',
    'build-help',
    'build-explore',
    'build-popup',
    'build-flyout',
    'builder-settings',
    'build-confirm'
]);

/**
 * Every id the markup carries, the ten blocks and what is inside them, so a
 * host can see at a glance which names the builder takes on its page - and so
 * a test can hold that none of them went missing.
 */
export const BUILDER_ELEMENT_IDS = Object.freeze([
    'element-editor', 'element-editor-menu',
    'build-picker', 'build-picker-cards', 'build-picker-actions',
    'build-overlay',
    'build-palette',
    'build-dock', 'build-dock-bar', 'build-dock-fields', 'build-dock-actions',
    'build-help', 'build-help-list', 'build-help-rows', 'build-help-hint',
    'build-explore', 'build-explore-switch',
    'build-popup',
    'build-flyout',
    'builder-settings', 'builder-settings-card', 'builder-settings-title',
    'builder-settings-auto', 'builder-settings-view', 'builder-settings-snap',
    'builder-settings-nav', 'builder-settings-keys', 'builder-settings-end',
    'build-confirm', 'build-confirm-panel', 'build-confirm-heading', 'build-confirm-menu'
]);

/**
 * The words the three panels carry under their rows, saying how each is
 * worked. They are the host's own lines, with the one that named a key the
 * builder no longer owns left as it was: these are what the panels say today.
 */
export const EDITOR_FOOTER = 'W/S OR ↑/↓ TO SELECT · A/D OR ←/→ TO ADJUST · TYPE A NUMBER TO SET IT · ENTER OR CLICK TO OPEN · ESC TO CLOSE';
export const PICKER_FOOTER = 'W/S, ↑/↓ OR MOUSE TO SELECT · ENTER OR CLICK TO CHOOSE · ESC TO LEAVE';
export const SETTINGS_FOOTER = 'W/S OR ↑/↓ TO SELECT · A/D OR ←/→ TO ADJUST · ENTER OR CLICK TO CHOOSE · ESC OR O TO CLOSE';

/** The word the popup's one button carries. */
export const DESELECT_LABEL = 'DESELECT';

/** An element with its id, its attributes and its children, in one line. */
function make(tag, id, attributes = {}, children = []) {
    const element = document.createElement(tag);
    if (id) element.id = id;
    for (const [name, value] of Object.entries(attributes)) {
        if (value == null) continue;
        if (name === 'text') element.textContent = value;
        else if (name === 'className') element.className = value;
        else element.setAttribute(name, value);
    }
    for (const child of children) element.append(child);
    return element;
}

/** A heading, by its level, carrying words. */
function heading(level, words, id = null) {
    return make(`h${level}`, id, { text: words });
}

/** The line under a panel's rows saying how the panel is worked. */
function footer(words) {
    return make('small', null, { text: words });
}

/**
 * One file dialogue the page opens, never drawn: a row or an answer opens it.
 *
 * Two are made - one for a world and one for a model - because the two are
 * opened with different filters and a single input would have to be rewritten
 * between presses.
 */
function fileInput() {
    const input = document.createElement('input');
    input.type = 'file';
    input.hidden = true;
    input.setAttribute('aria-hidden', 'true');
    return input;
}

/**
 * Makes the builder's markup inside `container`, and hands back every element
 * the surfaces draw into.
 *
 * `container` is the one element a game gives the builder. Passed nothing, the
 * blocks go on the document's body, which is where the host's own page has
 * them - so a game that wants them somewhere else says so and a game that does
 * not says nothing.
 *
 * Every element is made here and appended in the order `BUILDER_BLOCK_IDS`
 * lists, which is the order `index.html` had them in: the overlay under the
 * palette, the palette under the dock, and the two modal panels last.
 *
 * @returns {object} the elements, and `remove()` which takes every one of them
 *   back off the page.
 */
export function buildMarkup(container = null) {
    const into = container ?? document.body;

    const editorMenu = make('ul', 'element-editor-menu');
    const editor = make('div', 'element-editor', {}, [
        heading(2, 'ELEMENT EDITOR'),
        heading(3, 'PLACED ELEMENTS'),
        editorMenu,
        footer(EDITOR_FOOTER)
    ]);

    const pickerCards = make('ul', 'build-picker-cards');
    const pickerActions = make('ul', 'build-picker-actions');
    const picker = make('div', 'build-picker', {}, [
        heading(2, 'INTERACTIVE ENVIRONMENT BUILDER'),
        heading(3, 'CHOOSE A CANVAS'),
        pickerCards,
        pickerActions,
        footer(PICKER_FOOTER)
    ]);

    const buildOverlay = make('canvas', 'build-overlay', { 'aria-hidden': 'true' });

    const palette = make('nav', 'build-palette', { 'aria-label': 'Builder tools' });

    const dockHeading = make('h3', null, { 'data-dock': 'heading' });
    const dockBar = make('div', 'build-dock-bar', {
        'data-dock': 'bar', role: 'group', 'aria-label': 'Edit bar'
    });
    const dockFields = make('div', 'build-dock-fields', { 'data-dock': 'fields' });
    const dockActions = make('div', 'build-dock-actions', { 'data-dock': 'actions' });
    const dock = make('aside', 'build-dock', { 'aria-label': 'Tool controls' }, [
        dockHeading, dockBar, dockFields, dockActions
    ]);

    const buildHelpRows = make('div', 'build-help-rows');
    const buildHelpList = make('div', 'build-help-list', {}, [
        heading(3, 'CONTROL REFERENCE'),
        buildHelpRows
    ]);
    const buildHelpHint = make('div', 'build-help-hint', { text: 'H - CONTROL REFERENCE' });
    const buildHelp = make('div', 'build-help', {}, [buildHelpList, buildHelpHint]);

    // The build and explore button. It is on the screen in both states - the
    // whole point of it is to be pressed from either - so it is a block of its
    // own rather than a tile on the palette, which is taken off the screen the
    // moment explore has it. What it says and which picture it carries are
    // `js/view/explore.js`'s; what is made here is the box it stands in.
    // The mark is a box the picture is masked into rather than an `<img>`, so
    // the button's own colour is what it is drawn in: the two pictures are
    // strokes in `currentColor` - see `EXPLORE_MARK` in `js/explore.js` - and an
    // image cannot inherit a colour, where a mask over `currentColor` is the
    // colour by construction. One picture, two states, no second copy of it in
    // another ink.
    const exploreMark = make('span', null, { className: 'explore-mark', 'aria-hidden': 'true' });
    const exploreWord = make('span', null, {});
    const exploreSwitch = make('button', 'build-explore-switch', {
        type: 'button', 'data-explore': 'switch', 'aria-pressed': 'false'
    }, [exploreMark, exploreWord]);
    const explore = make('div', 'build-explore', { 'data-state': 'build' }, [exploreSwitch]);

    const popup = make('div', 'build-popup', { role: 'menu', 'aria-label': 'Selection' }, [
        make('button', null, {
            type: 'button', role: 'menuitem', 'data-popup': 'deselect', text: DESELECT_LABEL
        })
    ]);

    const flyout = make('div', 'build-flyout', {
        role: 'menu', 'aria-orientation': FLYOUT_MENU_ORIENTATION, 'aria-label': 'Sculpt tools'
    });

    const settingsAuto = make('ul', 'builder-settings-auto');
    const settingsView = make('ul', 'builder-settings-view');
    const settingsSnap = make('ul', 'builder-settings-snap');
    const settingsNav  = make('ul', 'builder-settings-nav');
    const settingsKeys = make('ul', 'builder-settings-keys');
    const settingsEnd = make('ul', 'builder-settings-end');
    const settingsCard = make('div', 'builder-settings-card', {
        role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'builder-settings-title'
    }, [
        heading(2, 'BUILDER SETTINGS', 'builder-settings-title'),
        heading(3, 'AUTO ACCEPT'), settingsAuto,
        heading(3, 'VIEW'), settingsView,
        heading(3, 'SNAPPING'), settingsSnap,
        heading(3, 'NAVIGATION'), settingsNav,
        heading(3, 'TOOL KEYS'), settingsKeys,
        settingsEnd,
        footer(SETTINGS_FOOTER)
    ]);
    const builderSettings = make('div', 'builder-settings', {}, [settingsCard]);

    const confirmHeading = make('h3', 'build-confirm-heading');
    const confirmMenu = make('ul', 'build-confirm-menu');
    const confirmPanel = make('div', 'build-confirm-panel', {
        role: 'alertdialog', 'aria-modal': 'true',
        'aria-labelledby': 'build-confirm-heading', tabindex: '-1'
    }, [confirmHeading, confirmMenu]);
    const confirm = make('div', 'build-confirm', {}, [confirmPanel]);

    const environmentFileInput = fileInput();
    const assetFileInput = fileInput();

    const blocks = [
        editor, picker, buildOverlay, palette, dock, buildHelp, explore,
        popup, flyout, builderSettings, confirm,
        environmentFileInput, assetFileInput
    ];
    for (const block of blocks) into.append(block);

    return {
        container: into,
        editor, editorMenu,
        picker, pickerCards, pickerActions,
        buildOverlay,
        palette,
        dock, dockHeading, dockBar, dockFields, dockActions,
        buildHelp, buildHelpList, buildHelpRows, buildHelpHint,
        explore, exploreSwitch, exploreMark, exploreWord,
        popup,
        flyout,
        builderSettings, settingsCard,
        settingsAuto, settingsView, settingsSnap, settingsNav, settingsKeys, settingsEnd,
        confirm, confirmPanel, confirmHeading, confirmMenu,
        environmentFileInput, assetFileInput,
        /** Takes every element this made back off the page. */
        remove() {
            for (const block of blocks) block.remove();
        }
    };
}

/**
 * The address `css/builder.css` is at, worked out from this module's own,
 * so the sheet is found wherever the package was resolved from - a CDN, an
 * install, or a folder of its own.
 */
export const BUILDER_STYLESHEET = new URL('../../css/builder.css', import.meta.url).href;

/**
 * Puts the builder's stylesheet on the page, once, and hands back how to take
 * it off again.
 *
 * A game that links the sheet itself passes `false` for `insert` at the mount
 * and nothing is added. A second mount on one page finds the first mount's
 * link and adds none of its own, so two builders share one sheet - and the
 * sheet is only taken off when the last of them lets go.
 */
export function insertStylesheet(href = BUILDER_STYLESHEET) {
    const found = document.querySelector(`link[data-builder-stylesheet="${CSS.escape(href)}"]`);
    if (found) {
        const held = Number(found.dataset.builderHolds ?? '1') + 1;
        found.dataset.builderHolds = String(held);
        return () => letStylesheetGo(found);
    }

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.builderStylesheet = href;
    link.dataset.builderHolds = '1';
    document.head.append(link);
    return () => letStylesheetGo(link);
}

/** One hold on the sheet let go, and the link taken off with the last of them. */
function letStylesheetGo(link) {
    const held = Number(link.dataset.builderHolds ?? '1') - 1;
    if (held > 0) {
        link.dataset.builderHolds = String(held);
        return;
    }
    link.remove();
}
