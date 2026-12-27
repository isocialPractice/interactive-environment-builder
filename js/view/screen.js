/**
 * The screen - which of the builder's surfaces are on it, and what each of them
 * reads for the session as it stands.
 *
 * It is called after anything that could have changed what is shown, which is
 * most of what the other surfaces do, and it is the one place a surface is put
 * on the screen or taken off it. In the host this package was lifted out of it
 * is one method that drew the game's own chrome in the same pass; here it draws
 * the builder's ten blocks and nothing else, because a game's own screens are
 * the game's.
 *
 * Nothing here decides anything. Every answer is read off the session, the
 * builder's own settings or the panels' states; what it does is write them onto
 * the elements.
 */

import {
    buildModeShowing, buildModePicking, buildModeDrawing, buildModeTool, buildConfirm,
    acceptToolName, buildSculptTool, sculptFlyoutOpen, CONFIRM_HEADINGS
} from '../build-mode.js';
import { ACCEPT_TOOL, SCULPT_TOOL, artAddress } from '../build-tools.js';
import { sculptToolName, sculptTileMark } from '../sculpt-tools.js';
import { paletteFolded, paletteFoldName } from '../build-palette.js';
import { builderSettingsShowing } from '../builder-settings.js';
import { editorShowing } from '../element-editor.js';
import { exploring } from '../explore.js';
import { canvasCursor } from './canvas.js';
import { exploreCursor, syncExploreButton } from './explore.js';
import { syncPopup } from './pointer.js';
import { syncFlyout, toolTileName } from './palette.js';
import { syncDock } from './dock.js';

/**
 * The custom property the control list reads to stop short of the palette,
 * written on the document's own element so a sheet loaded from anywhere finds
 * it. A game that mounts the builder inside one element still has one document.
 */
export const PALETTE_BOTTOM_PROPERTY = '--build-palette-bottom';

/**
 * Draws every one of the builder's surfaces for the session as it stands.
 *
 * The order of the four readings at the top is the whole of what is modal over
 * what: a session has the screen, its picker is the one modal screen it has,
 * and the builder's own settings are drawn over whichever of the two opened
 * them - the canvas included, which goes on being drawn behind them.
 */
export function syncOverlays(view) {
    // A game taking a picture of its world wants the world with nothing over
    // it, so every surface comes off while one is pending.
    const hidden   = view.hidden() === true;
    const builder  = !hidden && buildModeShowing(view.builder);
    const picker   = builder && buildModePicking(view.builder);
    // A canvas's own chrome - the palette and the control list - is all it
    // carries, and it is what says how to work the canvas and how to leave.
    const canvas   = builder && buildModeDrawing(view.builder);
    // **Explore has the canvas, or build mode has.** Everything below that is a
    // build surface - the palette, the dock, the control list, the overlay, the
    // popup, the flyout and the question - reads `building` and not `canvas`, so
    // entering explore takes every one of them off the screen in this one pass
    // and leaving puts every one of them back exactly as it was. The canvas
    // itself is still open behind both, which is why `canvas` is what the
    // browser is told about a finger and what the button is shown for.
    const roaming  = canvas && exploring(view.explore);
    const building = canvas && !roaming;
    // The element editor is the builder's panel a game opens from its own menu,
    // so it is never drawn behind a session.
    const editor   = !hidden && !builder && editorShowing(view.editor);
    const prefs    = !hidden && builderSettingsShowing(view.builderSettings);

    view.elements.editor.style.display = editor ? 'block' : 'none';
    view.elements.picker.style.display = picker ? 'block' : 'none';
    view.elements.builderSettings.style.display = prefs ? 'flex' : 'none';
    view.elements.palette.style.display = building ? 'grid' : 'none';
    // A finger dragged across a canvas is a gesture, not a page being scrolled,
    // so the browser is told before a finger arrives rather than after it has
    // already taken the drag. Both states drag the view, so both say so.
    view.renderer.domElement.style.touchAction = canvas ? 'none' : '';
    view.elements.buildHelp.style.display = building ? 'block' : 'none';
    view.elements.buildHelpList.style.display = view.buildHelpState.expanded ? 'block' : 'none';
    view.elements.buildHelpHint.style.display = view.buildHelpState.expanded ? 'none' : 'block';
    // The one surface on the screen in both states, which is what makes
    // building and looking swappable at any moment.
    view.elements.explore.style.display = canvas ? 'block' : 'none';
    syncExploreButton(view);
    syncDock(view, building);

    syncPalette(view);
    syncFlyout(view, building);

    markPaletteBottom(view, building);

    // A tool that drops at a click marks the ground as somewhere to click, and
    // Select marks a placement it would pick. In explore there is no tool and
    // nothing to pick, so the pointer is the hand that drags the view.
    view.renderer.domElement.style.cursor = roaming ? exploreCursor(view)
        : building ? canvasCursor(view)
        : '';
    view.elements.buildOverlay.style.display = building ? 'block' : 'none';

    // The popup, at the point the right click opened it, kept on the screen.
    syncPopup(view, building);

    // The confirm, over the canvas while one is asking.
    const asking = building ? buildConfirm(view.builder) : null;
    view.elements.confirm.style.display = asking ? 'flex' : 'none';
    view.elements.confirm.dataset.ask = asking ?? '';
    view.elements.confirmHeading.textContent = asking ? CONFIRM_HEADINGS[asking] : '';

    view.lists.confirm.render(view.confirmState);
    for (const list of view.lists.builderSettings) list.render(view.builderSettingsListState);
    view.lists.editor.render(view.editorState);
    view.lists.pickerCards.render(view.pickerState);
    view.lists.pickerActions.render(view.pickerState);
}

/**
 * Where the palette ends, written for the control list under it to stop short
 * of - so the list scrolls rather than covering a tool, the way out at the foot
 * of the column among them, however tall the palette grows as tools join it.
 *
 * A column nothing has laid out yet writes nothing, and the list reads the
 * `0px` the property falls back to until the next draw.
 *
 * **It is its own function because a draw is not the only thing that moves the
 * column.** The first photograph taken of the builder found the list over the
 * last two tiles: the property is written when a surface changes, and the
 * palette goes on growing after that - a tile's mark arrives from the network
 * and the row it is in gets taller, and nothing calls a draw for an image that
 * loaded. So the mount watches the column's size as well, through this same
 * call - see `watchPaletteBottom`.
 */
export function markPaletteBottom(view, showing = null) {
    const open = showing ?? (buildModeShowing(view.builder) && buildModeDrawing(view.builder)
        && view.hidden() !== true && !exploring(view.explore));
    if (!open) return;
    const column = view.elements.palette.getBoundingClientRect();
    if (!column) return;
    document.documentElement.style.setProperty(PALETTE_BOTTOM_PROPERTY, `${Math.ceil(column.bottom)}px`);
}

/**
 * The column watched, so the property follows it rather than following the
 * last thing that happened to redraw a surface.
 *
 * `ResizeObserver` is the one reading that answers the question being asked -
 * "has this box changed size" - and a runtime without one simply goes on
 * writing the property on every draw, which is what it did before. Hands back
 * how to stop watching, which the mount's dispose calls.
 */
export function watchPaletteBottom(view) {
    const Observer = view.win?.ResizeObserver ?? globalThis.ResizeObserver;
    if (typeof Observer !== 'function') return () => {};

    const watching = new Observer(() => markPaletteBottom(view));
    watching.observe(view.elements.palette);
    return () => watching.disconnect();
}

/**
 * The palette's tiles for the session as it stands: the live tool lit and said
 * to be pressed, so the column reads as which tool the canvas is being worked
 * with.
 *
 * The accept tool is a way out rather than a mode, so it is a plain button and
 * never a toggle - named for the question it will ask if it is pressed now,
 * which is the question Escape asks too.
 */
export function syncPalette(view) {
    const live = buildModeTool(view.builder);
    const folded = paletteFolded(view.paletteState);
    view.elements.palette.classList.toggle('folded', folded);

    for (const tile of view.elements.palette.children) {
        if (tile.dataset.palette === 'fold') {
            const name = paletteFoldName(view.paletteState);
            tile.title = name;
            tile.setAttribute('aria-label', name);
            tile.setAttribute('aria-expanded', String(!folded));
            continue;
        }
        // The gear is on the same band and is not a tile: it opens a screen
        // rather than choosing a tool, so it is never said to be pressed. The
        // source wrote `aria-pressed="false"` onto it, which reads out as a
        // toggle that is off; it is skipped here instead.
        if (tile.dataset.palette === 'settings') continue;
        if (tile.dataset.tool === ACCEPT_TOOL) {
            const name = acceptToolName(view.builder);
            tile.title = `${name} (Esc)`;
            tile.setAttribute('aria-label', name);
            continue;
        }
        tile.setAttribute('aria-pressed', String(tile.dataset.tool === live));
        // A group's tile shows the tool chosen under it rather than a mark of
        // its own, so the palette says what a press on it would draw with -
        // which is what makes the group read as one tool. Named for the group
        // and the tool under it, with the key and the hint every other tile
        // carries. The name is built from `toolTileName`, the same line
        // `drawPalette` names a tile with, so a key moved on the builder's
        // settings is read here too: written out separately, this was the one
        // tile on the palette that never said the key it is on. What the corner
        // wedge does is said on the wedge.
        if (tile.dataset.group === SCULPT_TOOL) {
            const chosen = buildSculptTool(view.builder);
            const mark = tile.querySelector('img');
            const art = artAddress(sculptTileMark(chosen), view.art);
            if (mark && art && mark.getAttribute('src') !== art) mark.setAttribute('src', art);
            const named = `${toolTileName(view, SCULPT_TOOL)}: ${sculptToolName(chosen)}`;
            tile.setAttribute('aria-label', named);
            tile.title = `${named} - ${view.tools.row(SCULPT_TOOL)?.hint ?? ''}`;
            // Whether the group is open, said where the popup was declared in
            // `drawPalette`. The same two terms the flyout is drawn on, so what
            // is announced is what is on the screen rather than what the session
            // is holding: a flyout left open and the tools then folded away is
            // shut as far as both are concerned.
            tile.setAttribute('aria-expanded', String(sculptFlyoutOpen(view.builder) && !folded));
        }
    }
}
