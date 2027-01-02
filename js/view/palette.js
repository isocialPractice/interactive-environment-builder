/**
 * The palette - the column of tiles down the left of a canvas, the chevrons
 * that fold it away, the gear beside them, and the flyout a group's tile opens.
 *
 * **Every tile is drawn from the tool list it is handed**, never from the
 * constant: Phase 17 lets a game add tools of its own, and a surface that named
 * the tools itself would have to be written again.
 */

import {
    buildModeDrawing, buildModeTool, chooseBuildTool, confirmOpen, editPending,
    draftPending, buildSculptTool, chooseSculptTool, sculptFlyoutOpen,
    toggleSculptFlyout, closeSculptFlyout
} from '../build-mode.js';
import {
    paletteTools, BUILT_TOOLS, isPaletteBar, toolMark, ACCEPT_TOOL, SCULPT_TOOL,
    BUILDER_ART, artAddress
} from '../build-tools.js';
import {
    sculptFlyoutTools, flyoutMenuStep, TOOL_FLYOUT_MARK, TOOL_FLYOUT_NAME, FLYOUT_HOLD_MS
} from '../sculpt-tools.js';
// The three keys that choose the item under the focus. The package's own list
// names them for its lists; a menu chooses on the same three, and a second
// constant saying so would be the same three keys written twice.
import { LIST_SELECT_KEYS } from '../build-list.js';
import {
    paletteFolded, togglePalette, PALETTE_FOLD_MARK,
    BUILDER_SETTINGS_MARK, BUILDER_SETTINGS_NAME
} from '../build-palette.js';
import { builderToolKeys, BUILDER_SETTINGS_FROM_BUILDER } from '../builder-settings.js';
import { keyLabel } from '../support/keys.js';
import { callHostTool, clearHostShapes, leaveHostTool } from './host-tools.js';
import { cancelLasso, cancelStroke } from './drags.js';

/**
 * One of the builder's marks as an image inside a button. Its own document, so
 * the ids and class names every drawing export carries stay inside it and
 * collide with nothing; and silent, since the button around it is named.
 *
 * `art` is where the marks are served from. Every address the package writes is
 * built from `BUILDER_ART`, so a host that keeps art of its own passes the
 * folder once at the mount and each mark is read from there instead - which is
 * the whole of what pointing the builder at other art takes. The addresses are
 * resolved against the page rather than against the stylesheet, for the reason
 * `drawCardPictures` gives: a sheet resolves `url()` against itself, so a
 * folder named in both would have two bases.
 */
export function markImage(src, art = BUILDER_ART) {
    const image = document.createElement('img');
    image.src = artAddress(src, art);
    image.alt = '';
    image.draggable = false;
    return image;
}

/**
 * Where each tool's key stands now, or nothing at all while the switch for them
 * is off: a tile that named a key nothing reads would be worse than a tile that
 * names none.
 */
export function paletteToolKeys(view) {
    const tools = builderToolKeys(view.builderSettings, view.tools);
    return tools.on ? tools.keys : {};
}

/**
 * What a tile is named: the tool's own name, and the key it is chosen on after
 * it where there is one - read from the settings rather than from the
 * declaration, so a key moved there is a tile that says the key it is on now.
 *
 * It is its own function because the group's tile is named twice: once here
 * when the column is drawn, and again by the screen every time the chosen tool
 * changes. Written out twice it was written out differently, and the group was
 * the one tile on the palette that never said its key.
 *
 * `keyed` is the map `drawPalette` already reads for the whole column; a caller
 * with none of its own reads one here.
 */
export function toolTileName(view, id, keyed = null) {
    const key = (keyed ?? paletteToolKeys(view))[id];
    const named = view.tools.name(id);
    return key == null ? named : `${named} (${keyLabel(key)})`;
}

/**
 * Draws the palette's tiles: the tools it is handed, in their own order, each a
 * button named for its tool. Drawn when the list changes rather than every
 * frame; which one is live is marked on them by the screen.
 */
export function drawPalette(view, built = view.tools?.built ?? BUILT_TOOLS) {
    const palette = view.elements.palette;
    palette.replaceChildren();

    const keyed = paletteToolKeys(view);

    // The chevrons across the head of the column, which fold the tools away and
    // bring them back: the one button on the palette that is not a tool, so it
    // carries no tool's id and is never lit as live.
    const fold = document.createElement('button');
    fold.type = 'button';
    fold.className = 'palette-fold';
    fold.dataset.palette = 'fold';
    fold.append(markImage(PALETTE_FOLD_MARK, view.art));
    fold.addEventListener('click', (event) => {
        onPaletteFold(view);
        if (event.detail > 0) fold.blur();
    });
    palette.append(fold);

    // The gear on the same band, which opens the builder's own settings. It is
    // not a tile: the tiles are tools, a tool has a draft, and the settings
    // have none.
    const gear = document.createElement('button');
    gear.type = 'button';
    gear.className = 'palette-gear';
    gear.dataset.palette = 'settings';
    gear.title = `${BUILDER_SETTINGS_NAME} (O)`;
    gear.setAttribute('aria-label', BUILDER_SETTINGS_NAME);
    gear.append(markImage(BUILDER_SETTINGS_MARK, view.art));
    gear.addEventListener('click', (event) => {
        if (event.detail > 0) gear.blur();
        if (view.openBuilderSettingsPanel(BUILDER_SETTINGS_FROM_BUILDER)) view.syncOverlays();
    });
    palette.append(gear);

    for (const tool of paletteTools(built, view.tools?.rows)) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.dataset.tool = tool.id;
        // The tool's own mark, and its name where a pointer resting on it and a
        // screen reader find it - or, for the bar across the foot, its words,
        // which are its name.
        if (isPaletteBar(tool.id, view.tools?.rows)) {
            tile.className = 'palette-bar';
            tile.textContent = tool.label;
        } else {
            // A host's tool that named no mark has none, and its tile carries
            // its words, as the bar does: a game is not made to draw art
            // before its tool can be pressed.
            const mark = toolMark(tool.id, view.tools?.rows);
            if (mark == null) {
                tile.classList.add('palette-worded');
                tile.textContent = tool.label;
            } else {
                tile.append(markImage(mark, view.art));
            }
        }
        // A tile that is a group of tools rather than a tool carries the wedge
        // in its corner that opens them, and answers a long press on the tile
        // itself the same way - the corner is the half a pointer finds, the hold
        // is the half a finger finds.
        if (tool.id === SCULPT_TOOL) {
            tile.dataset.group = tool.id;
            // The affordance, on the one surface assistive technology reads:
            // the wedge is a `span` with no role, so its `title` is never
            // announced, and the tile's own description is the tool's hint. A
            // tile that says it has a popup is read as `menu pop-up button`,
            // with `aria-expanded` kept beside the `aria-pressed` by the screen
            // saying whether the flyout is drawn - so the group can be heard to
            // be a group, and heard to be open, without a tab stop on the wedge.
            tile.setAttribute('aria-haspopup', 'menu');
            const corner = document.createElement('span');
            corner.className = 'tool-flyout';
            corner.dataset.flyout = tool.id;
            // What the wedge does, said on the wedge. It is the only part of
            // the tile that does something other than choose the tool, and the
            // tile's own name is the tool's - so a pointer resting on the
            // corner reads the corner rather than reading the tile again.
            corner.title = TOOL_FLYOUT_NAME;
            corner.append(markImage(TOOL_FLYOUT_MARK, view.art));
            tile.append(corner);
            tile.addEventListener('pointerdown', (event) => holdPaletteGroup(view, event, tool.id));
            for (const name of ['pointerup', 'pointercancel', 'pointerleave']) {
                tile.addEventListener(name, () => letPaletteGroupGo(view));
            }
        }
        // The key the tool is chosen on, beside the name, the way the gear
        // carries its `(O)`. A tool with no key, and the switch turned off,
        // leave the name as it was.
        const named = toolTileName(view, tool.id, keyed);
        tile.setAttribute('aria-label', named);
        tile.title = `${named} - ${tool.hint}`;
        tile.addEventListener('click', (event) => {
            // A press the hold already answered chooses nothing and opens
            // nothing, wherever in the tile it landed - the wedge is a `span`
            // inside the button, so a press held on the wedge is a press held
            // on the tile and the flyout it opened must not be toggled shut by
            // the click behind it. Asked before the branch rather than inside
            // one, and asked once, since reading the record clears it.
            // Otherwise a press that landed on the wedge opens the flyout and
            // one anywhere else chooses the tile.
            if (!tileHeldOpen(view, tool.id)) {
                if (event.target.closest('[data-flyout]')) onPaletteFlyout(view, tool.id);
                else onPaletteClick(view, tool.id);
            }
            // A tile clicked with the pointer gives the focus back, or the next
            // Enter would press it again; one reached by the keyboard keeps it,
            // which is how the keyboard works a row of buttons.
            if (event.detail > 0) tile.blur();
        });
        palette.append(tile);
    }
}

/**
 * A press held on a group's tile: the flyout opens once the hold reaches
 * `FLYOUT_HOLD_MS`, which is the second way in for a finger that never finds
 * the corner wedge.
 *
 * The hold is remembered so the click that follows it chooses nothing - a
 * pointer press on a tile is a hold and then a click, and without this the hold
 * would open the flyout and the click would make the tile live.
 */
export function holdPaletteGroup(view, event, id) {
    letPaletteGroupGo(view);
    if (event.button != null && event.button !== 0) return;
    view.paletteHeld = {
        id,
        opened: false,
        timer: setTimeout(() => {
            if (view.paletteHeld?.id !== id) return;
            view.paletteHeld.opened = true;
            if (toggleSculptFlyout(view.builder, true)) view.syncOverlays();
        }, FLYOUT_HOLD_MS)
    };
}

/** The hold let go of, however it ended. The flyout it opened stays open. */
export function letPaletteGroupGo(view) {
    if (view.paletteHeld?.timer != null) clearTimeout(view.paletteHeld.timer);
    if (view.paletteHeld != null) view.paletteHeld = { ...view.paletteHeld, timer: null };
}

/**
 * True when the press on **this** tile was a hold that opened its flyout, so
 * the click that follows it chooses nothing. Reading it clears the record,
 * however it ended.
 *
 * Both halves matter. Asking about the tile rather than about any hold is what
 * stops a hold on one tile from answering for the next tile pressed; clearing
 * it is what stops the record outliving the press. Without either, a hold that
 * opened the flyout once left every tile on the palette unable to be chosen for
 * the rest of the session - which is what a browser check found, and nothing in
 * a plain runtime could have: the hold is a timer and a pointer, and both of
 * those are the page's.
 */
export function tileHeldOpen(view, id) {
    const held = view.paletteHeld?.opened === true && view.paletteHeld.id === id;
    view.paletteHeld = null;
    return held;
}

/** The corner wedge pressed: the group's flyout opened beside the tile, or shut. */
export function onPaletteFlyout(view, id) {
    if (id !== SCULPT_TOOL) return;
    if (toggleSculptFlyout(view.builder)) view.syncOverlays();
}

/**
 * One of the flyout's tiles pressed: the tool it names is the one the next
 * stroke is drawn with, the flyout shuts behind it, and the palette's tile
 * takes that tool's mark - which is what makes the tile read as the tool chosen
 * rather than as the group.
 *
 * Choosing a tool from here also makes the group live, as pressing the tile
 * does, so somebody who reaches for a brush gets the brush rather than a choice
 * they then have to confirm by pressing the tile.
 */
export function onFlyoutClick(view, id) {
    if (!chooseSculptTool(view.builder, id)) return;
    view.strokeHolder = null;
    if (buildModeTool(view.builder) !== SCULPT_TOOL) onPaletteClick(view, SCULPT_TOOL);
    else view.syncOverlays();
}

/**
 * Draws the flyout's tiles: the group's built tools, each an item of the menu
 * the tile that opens it says opens. Drawn with the palette, for the same
 * reason.
 *
 * **A `menuitemradio` rather than a toggle button.** The tile carries
 * `aria-haspopup="menu"`, so a reader told a menu opens from the tile would
 * otherwise find a group of `aria-pressed` toggles on the other side of the
 * press. A menu's items say which one is chosen with `aria-checked`, which
 * `syncFlyout` keeps, and take a **roving tab stop** - one item in the tab
 * order at a time, so `Tab` leaves the menu rather than walking it a tile at a
 * time, and the arrows walk it instead.
 */
export function drawFlyout(view) {
    const flyout = view.elements.flyout;
    flyout.replaceChildren();
    for (const tool of sculptFlyoutTools(null)) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.dataset.sculptTool = tool.id;
        tile.title = tool.name;
        tile.setAttribute('role', 'menuitemradio');
        tile.setAttribute('aria-label', tool.name);
        // Out of the tab order until `syncFlyout` gives the stop to the item
        // that is checked, so a flyout drawn before any canvas is opened adds no
        // stops to the page behind it.
        tile.tabIndex = -1;
        tile.append(markImage(tool.art, view.art));
        tile.addEventListener('click', (event) => {
            // A tile clicked with the pointer gives the focus up **before** the
            // flyout shuts, so the menu's own focus return finds nothing of its
            // own focused and leaves the ring off the palette's tile; one
            // reached by the keyboard keeps it, and the return takes the focus
            // back to the tile the menu opened from.
            if (event.detail > 0) tile.blur();
            // A press that landed on the wedge underneath this tile is the
            // wedge's and not this tile's - see `flyoutPressOnWedge`.
            if (flyoutPressOnWedge(event)) onPaletteFlyout(view, SCULPT_TOOL);
            else onFlyoutClick(view, tool.id);
        });
        flyout.append(tile);
    }
}

/**
 * Whether a press on one of the flyout's tiles landed on the wedge underneath
 * it, which the wrap can put there.
 *
 * On a narrow glass the menu wraps to five tiles across and three down, and the
 * rectangle it then fills covers the corner wedge that toggles it - so a finger
 * that taps the wedge to open the menu and taps the same place again to shut it
 * was choosing whatever tile covers the wedge: the menu closed, as a tile press
 * closes it, and the live sculpt tool had changed with nothing said. The
 * placement is the one that keeps all fifteen tiles on the glass, and the wedge
 * cannot be lifted over the menu either - `#build-palette` is itself positioned
 * with a `z-index`, so nothing inside it can rise above a sibling of the
 * column's.
 *
 * So the press is given back to the wedge here instead: the menu shuts, the tool
 * is untouched, and the open-then-shut gesture means what it looks like. Read
 * from the stack under the point rather than from the wedge's own box - a wedge
 * the palette has folded away or scrolled out of reach is not in the stack, so
 * it cannot answer for a press it is nowhere near.
 *
 * A tile reached by the keyboard carries no point (`detail` 0, and a `clientX`
 * of 0), so only a pointer's press is read this way.
 */
function flyoutPressOnWedge(e) {
    if (!(e.detail > 0)) return false;
    return document.elementsFromPoint(e.clientX, e.clientY)
        .some((el) => el.closest?.('[data-flyout]') != null);
}

/**
 * A key pressed with the focus inside the flyout's menu: the arrows and
 * `Home`/`End` walk it, and `Enter` or `Space` chooses the item under the
 * focus. True when the menu answered the key, so the caller stops.
 *
 * Walking moves the focus and chooses nothing, which is what a menu of radio
 * items does - so the tool lit green is still the one in hand while the focus
 * ring moves over the others, which is the whole difference between
 * `aria-checked` and focus. `Escape` is not here: it shuts the flyout through
 * the branch every other Escape in the builder goes through - see
 * `js/view/keys.js` - and `syncFlyout` is what takes the focus back to the tile.
 *
 * **Read from the builder's own key branch rather than from a listener on the
 * flyout element.** Every key this menu answers is a key the builder reads in a
 * *capture* listener on the window, which stops the event on its way down - so
 * a `keydown` bound to the flyout would never see an arrow at all, and `Enter`
 * would never reach the button under the focus to click it either.
 *
 * **A held key is answered too, and that is not a detail.** `ArrowRight` is
 * `KeyD`'s equal on the canvas - `BUILD_MOVE_KEYS` names all four arrows - and
 * `Home` is the key that puts the hold back, both read further down the same
 * branch. So a repeat turned away here does not stop: it falls through to the
 * camera, and the view slides behind an open menu for as long as the arrow is
 * down, the travel being the hold's own length. A repeat walks the menu on, as
 * a held arrow in a menu should; only the choosing is held to the press, being
 * the one-shot of the three.
 *
 * Which item each key reaches is `flyoutMenuStep`'s, in `js/sculpt-tools.js`,
 * where it is read in Node; what is here is the focus, the roving tab stop that
 * follows it, and the choosing.
 */
export function flyoutMenuKey(view, e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false;
    if (!sculptFlyoutOpen(view.builder) || paletteFolded(view.paletteState)) return false;

    const flyout = view.elements.flyout;
    const tiles = [...flyout.children];
    const at = tiles.indexOf(document.activeElement);
    // Only while the focus is in the menu. A flyout standing open with the focus
    // somewhere else is a menu nobody is working, and its keys belong to
    // whatever has the focus instead.
    if (at < 0) return false;

    if (LIST_SELECT_KEYS.includes(e.code)) {
        e.preventDefault();
        // Answered whether or not it repeats, so a key held over the menu never
        // reaches the canvas behind it; the tool is chosen on the press alone,
        // as every other one-shot key in the builder is.
        if (!e.repeat) onFlyoutClick(view, tiles[at].dataset.sculptTool);
        return true;
    }

    const to = flyoutMenuStep(e.code, at, tiles.length);
    if (to == null) return false;
    e.preventDefault();
    focusFlyoutTile(view, tiles[to]);
    return true;
}

/**
 * One of the menu's items given the focus and the tab stop with it, the stop
 * taken off every other item.
 *
 * The stop follows the focus rather than staying on the checked item, because
 * somebody who walked to the end of the menu and tabbed away and back expects
 * to come back where they left off - which is what a roving stop is for.
 * `syncFlyout` puts it back on the checked item whenever the menu is drawn
 * again, which is the state it opens in.
 */
export function focusFlyoutTile(view, tile) {
    for (const each of view.elements.flyout.children) each.tabIndex = each === tile ? 0 : -1;
    tile?.focus();
}

/**
 * The flyout where it belongs: beside the palette's group tile while it is
 * open, with the chosen tool lit, and away otherwise. Opening it moves the
 * focus into the menu and shutting it gives the focus back to the tile, which
 * is why it reads the change and not only the state.
 *
 * Its left is written from the tile's own box rather than from the palette's,
 * so it opens at the tile however far the column has scrolled - and it is held
 * on the screen the way the popup is, since the tile can stand near the foot of
 * a short window.
 *
 * **A row wider than the glass is the sheet's to wrap, and the wrap is this
 * method's to answer for.** `#build-flyout` carries a `max-width` of the window
 * less the margin clamped below, so fifteen tiles stand five across and three
 * down on a phone where they stood in one 852px row with ten of them off the
 * screen. What that leaves here is measuring the wrapped menu against the glass
 * rather than against the layout the last width caused, and reading the height
 * back after it, which the clamp already does.
 *
 * **The orientation the markup states is not the wrap's to move.** A wrapped
 * menu looks like no row, and taking `aria-orientation` off it states nothing
 * only where the role has no default: `role="menu"` defaults to vertical, so a
 * tree would report a column for a grid drawn five across and three down, which
 * is the single row's wrong claim turned through ninety degrees. What the value
 * describes is the walk, and the walk does not change with the wrap - all four
 * arrows step one item in `sculptFlyoutTools` order at every width, per
 * `flyoutMenuStep` - so `FLYOUT_MENU_ORIENTATION` stands as the markup wrote it
 * and nothing here writes it again.
 */
export function syncFlyout(view, canvas = null) {
    const flyout = view.elements.flyout;
    const open = (canvas ?? buildModeDrawing(view.builder)) && sculptFlyoutOpen(view.builder)
        && !paletteFolded(view.paletteState);
    const was = view.flyoutOpen === true;
    view.flyoutOpen = open === true;
    flyout.style.display = open ? 'flex' : 'none';
    if (!open) {
        // Shut: the focus goes back to the tile the menu opened from, which is
        // what `Escape` out of a menu means and the half of it a role cannot do.
        // Only when the focus is still inside the menu - a pointer press gives
        // it up before it gets here, and a menu shut by something else entirely
        // is not the thing to move the focus for.
        if (was && flyout.contains(document.activeElement)) {
            view.elements.palette.querySelector(`[data-group="${SCULPT_TOOL}"]`)?.focus();
        }
        return;
    }

    const chosen = buildSculptTool(view.builder);
    for (const each of flyout.children) {
        const live = each.dataset.sculptTool === chosen;
        each.setAttribute('aria-checked', String(live));
        // The roving stop opens on the item that is checked, so a menu reached
        // by the keyboard starts on the tool in hand.
        each.tabIndex = live ? 0 : -1;
    }
    // Opened: the focus moves into the menu, onto the tool in hand, so the
    // arrows have something to walk from and a reader is told where they are.
    // Moved after the display, since nothing hidden can take it.
    if (!was) focusFlyoutTile(view, flyout.querySelector('[aria-checked="true"]') ?? flyout.firstElementChild);

    const tile = view.elements.palette.querySelector(`[data-group="${SCULPT_TOOL}"]`);
    const box = tile?.getBoundingClientRect();
    if (box == null) return;
    // The `left` standing on the element from the last layout goes before the
    // width is read, and that order is the whole of it. The menu is fixed with a
    // `left` and no `right`, so it shrink-to-fits to `innerWidth - left`:
    // measured with a wider layout's `left` still on it, a menu opened at 320
    // after a 1280 reads 146 wide and wraps into eight lines of two where a page
    // first opened at 320 reads 312 and three lines of five, and the sheet's
    // `max-width` never binds. Nor does it settle, each pass measuring the width
    // the pass before it caused. Cleared, the measurement is the sheet's own
    // answer for this window, and the line below writes the `left` back.
    flyout.style.left = '';
    // Read after the wrap, since both change with the number of lines the glass
    // leaves the row.
    const width = flyout.offsetWidth, height = flyout.offsetHeight;
    flyout.style.left = `${Math.max(Math.min(box.right + 8, view.win.innerWidth - width - 4), 4)}px`;
    flyout.style.top  = `${Math.max(Math.min(box.top, view.win.innerHeight - height - 4), 4)}px`;
}

/** The chevrons pressed: the tools folded away, or brought back, and the choice kept. */
export function onPaletteFold(view) {
    togglePalette(view.paletteState);
    view.syncOverlays();
}

/**
 * A tile pressed. The accept tool asks to leave, through the same call Escape
 * makes; any other tile makes its tool the live one.
 */
export function onPaletteClick(view, id) {
    if (!buildModeDrawing(view.builder)) return;

    const pending = editPending(view.builder);
    // The tool being left, told it is being left, before anything is chosen -
    // so a game's own tool can put down what it was holding while it is still
    // the live tool and its context still answers about it.
    const leaving = buildModeTool(view.builder);
    // Any tile pressed shuts the group's flyout: the choice it offered has been
    // made another way, and a flyout left standing beside a tile that is no
    // longer live is a menu nobody asked for.
    closeSculptFlyout(view.builder);
    if (id === ACCEPT_TOOL) view.requestLeaveBuilder();
    else if (!chooseBuildTool(view.builder, id) && confirmOpen(view.builder)) view.confirmOpened();
    else if (pending && !draftPending(view.builder)) view.draftKept();
    if (buildModeTool(view.builder) !== view.lassoDrawing?.mode) cancelLasso(view);
    if (buildModeTool(view.builder) !== view.strokeDrawing?.tool) cancelStroke(view);

    // A game's own tool told it stopped being live, and the one chosen told it
    // became live. Both only where the tool actually changed, and `leave` is
    // called while the tool it names is still what the context answers about,
    // which is why it is read above and called here rather than inside
    // `chooseBuildTool` - that module never knows a handler exists.
    const live = buildModeTool(view.builder);
    if (live !== leaving) {
        if (leaving != null) leaveHostTool(view, leaving);
        view.hostDrag = null;
        clearHostShapes(view);
        callHostTool(view, 'enter');
    }

    view.syncOverlays();
}
