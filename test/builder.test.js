/**
 * The builder, mounted and driven.
 *
 * Every surface of the view layer wired to every other, on a standing-in page,
 * against a standing-in renderer and a standing-in drawn world. What it holds
 * is the half of the host's own `page.test.js` that is about the builder rather
 * than its game: that the surfaces are on the screen for a canvas and for
 * nothing else, that a tile and its key choose the same tool, that a press on
 * the ground reaches the session, that the keyboard is routed to the right
 * screen, that a world saved comes out as a file, and that a dispose leaves the
 * page as it was found.
 *
 * What it is **not** is a browser. A real pointer, a real canvas and a real
 * stylesheet are `tools/view-check.mjs`'s, which drives the same mount in a
 * headless browser against the real renderer.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { createBuilder, BUILDER_NEEDS } from '../js/view/builder.js';
import {
    buildModeShowing, buildModeDrawing, buildModePicking, buildModeTool, buildDraft,
    buildSculptTool, sculptFlyoutOpen,
    BUILD_FROM_TITLE, canUndoBuild, sessionWorld
} from '../js/build-mode.js';
import { SELECT_TOOL, ACCEPT_TOOL, SCULPT_TOOL, BUILT_TOOLS, paletteTools, toolKey, BUILDER_ART } from '../js/build-tools.js';
import { BUILDER_SETTINGS_NAME } from '../js/build-palette.js';
import { cardThumbnail } from '../js/build-picker.js';
import { PICKER_START_ID } from '../js/build-picker.js';
import { DOCK_ACCEPT } from '../js/build-panel.js';
import { onDockAction } from '../js/view/dock.js';
import { builderSettingsShowing, BUILDER_SETTINGS_FROM_SETTINGS, CAMERA_SPEED_OPTION } from '../js/builder-settings.js';
import { editorShowing } from '../js/element-editor.js';
import { DEFAULT_FOV } from '../js/build-camera.js';
import { FLYOUT_MENU_ORIENTATION, flyoutMenuStep } from '../js/sculpt-tools.js';
import { vehicleRegistry } from '../js/vehicles.js';
import { withPage, withPageAsync, element, box } from './fixtures/page.js';
// The mount itself, and everything a game hands it: moved into a fixture of its
// own when `test/explore.test.js` wanted the same stubs - see the note there.
import { mounted, onCanvas, press, key, clear } from './fixtures/mount.js';

// --- The mount ---------------------------------------------------------------

test('the five a game cannot be answered for are asked for by name', () => {
    withPage(() => {
        for (const name of BUILDER_NEEDS) {
            const options = Object.fromEntries(BUILDER_NEEDS.filter((each) => each !== name).map((each) => [each, {}]));
            assert.throws(() => createBuilder(options), new RegExp(`needs a ${name}`),
                `${name} has no default a package could invent`);
        }
        clear();
    });
});

test('an option the mount does not take is refused, and named', () => {
    withPage((shim) => {
        const needs = Object.fromEntries(BUILDER_NEEDS.map((each) => [each, {}]));

        // One letter in a storage name, which read by nothing is every world
        // that game's people loaded read back from somewhere else - see
        // `js/mount-options.js` for why this is a refusal rather than silence.
        assert.throws(
            () => createBuilder({ ...needs, loadedWorldsKey: 'demo-game.environment' }),
            /takes no loadedWorldsKey/,
            'the name it does not take is the name it says'
        );
        assert.throws(
            () => createBuilder({ ...needs, stylesheets: false, madeUp: 1 }),
            /takes no stylesheets, no madeUp/,
            'every one of them, in the order they were written'
        );
        assert.throws(
            () => createBuilder({ ...needs, elements: {} }),
            /takes no elements/,
            'the markup is the mount\'s own to make, so a game passing one is told'
        );

        // And it is refused before anything is made: a mount that threw after
        // the markup went on would leave the blocks on the page.
        assert.equal(shim.body.byId('build-palette'), null);

        const { handle } = mounted(shim, { stylesheet: false });
        assert.ok(handle.elements.palette, 'while the two the mount reads itself are taken');
        clear();
    });
});

test('a mount puts the ten blocks on the page and draws the three surfaces that are drawn once', () => {
    withPage((shim) => {
        const { container, handle } = mounted(shim);

        assert.ok(container.byId('build-palette'), 'the markup is inside the container the game gave');
        assert.equal(shim.body.byId('build-palette'), container.byId('build-palette'));

        const tiles = handle.elements.palette.children;
        assert.equal(tiles[0].className, 'palette-fold', 'the chevrons across the head of the column');
        assert.equal(tiles[1].className, 'palette-gear', 'and the gear beside them');
        assert.deepEqual(
            tiles.slice(2).map((tile) => tile.dataset.tool),
            paletteTools(BUILT_TOOLS).map((tool) => tool.id),
            'then a tile for every tool the list it was handed carries'
        );

        assert.ok(handle.elements.flyout.children.length > 0, 'the group\'s flyout is drawn with it');
        assert.ok(handle.elements.buildHelpRows.children.length > 0, 'and the control reference');
        clear();
    });
});

test('the surfaces are shown for a canvas and for nothing else', () => {
    withPage((shim) => {
        const { handle } = mounted(shim);
        const shown = (name) => handle.elements[name].style.display;

        assert.equal(shown('palette'), 'none', 'nothing of the builder is drawn before it opens');
        assert.equal(shown('picker'), 'none');
        assert.equal(shown('buildOverlay'), 'none');

        handle.open(BUILD_FROM_TITLE);
        assert.equal(buildModePicking(handle.session.builder), true);
        assert.equal(shown('picker'), 'block', 'the picker is the builder\'s first screen');
        assert.equal(shown('palette'), 'none', 'and a canvas\'s own chrome waits for a canvas');
        assert.equal(shown('buildHelp'), 'none');

        handle.openCanvas('highlands');
        assert.equal(shown('picker'), 'none');
        assert.equal(shown('palette'), 'grid');
        assert.equal(shown('buildHelp'), 'block');
        assert.equal(shown('buildOverlay'), 'block');
        assert.equal(shown('dock'), 'flex', 'and the dock, which the panel view draws');

        handle.close();
        assert.equal(shown('palette'), 'none', 'and the way out takes all of it off again');
        assert.equal(shown('buildOverlay'), 'none');
        clear();
    });
});

test('a game taking a picture of its world takes every surface off', () => {
    withPage((shim) => {
        let hidden = false;
        const { handle } = onCanvas(shim, { hidden: () => hidden });
        assert.equal(handle.elements.palette.style.display, 'grid');

        hidden = true;
        handle.session.syncOverlays();
        assert.equal(handle.elements.palette.style.display, 'none',
            'a picture is the world with nothing over it');
        assert.equal(handle.elements.buildOverlay.style.display, 'none');
        clear();
    });
});

// --- The canvas ---------------------------------------------------------------

test('opening a canvas lays it as the one tile it is and holds the camera over it', () => {
    withPage((shim) => {
        const { camera, world, handle } = mounted(shim);
        const had = { fov: camera.fov, far: camera.far };

        handle.open(BUILD_FROM_TITLE);
        handle.openCanvas('highlands');

        assert.equal(world.terrain.canvas, true, 'one tile rather than the endless grid a game plays over');
        assert.equal(world.last.id, 'highlands');
        assert.equal(world.last.world.strip, false, 'and no strip on it: a canvas is what is being built');
        assert.equal(camera.fov, DEFAULT_FOV, 'the builder\'s own field of view');
        assert.ok(camera.far > had.far, 'and far enough to see the whole of a canvas');
        assert.ok(world.sky.density < 1, 'with the air over it thinned, its four edges being what is built');

        handle.close();
        assert.equal(camera.fov, had.fov, 'and the way out puts back what the game had');
        assert.equal(camera.far, had.far);
        assert.equal(world.terrain.canvas, false);
        clear();
    });
});

/**
 * What a canvas opens with, and what leaving one puts down. Both were held in
 * the code this package was lifted out of, as readings of that game's own
 * `showCanvas` and `leaveBuilder`, and the day it switches it deletes both
 * methods and the only reading of either. The same lesson as faults 9, 10 and
 * the screens', found the same way: by reading what that game's suite would
 * lose.
 *
 * Every one of these is a field of the session rather than of a world, which is
 * why they are read as state here and not as a picture: a canvas opened over a
 * panel somebody had folded open, over a stroke holder from the canvas before
 * it, or over the ground reading of another canvas is a canvas that answers a
 * press wrongly and says nothing about it.
 */
test('a canvas opens fresh: its panels folded, its ground read, and its camera seeded from the hold', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const session = handle.session;

        // Something left over from working this canvas: a section of the world's
        // elements opened, the outliner opened, a stroke holder filled in.
        session.worldOpen.add(2);
        session.outlinerOpen = true;
        session.strokeHolder = { tool: 'cover', config: {} };
        const ground = session.canvasGround;
        assert.ok(ground, 'the ground a pick reads is worked out when the canvas opens');
        assert.ok(session.buildCamera, 'and the camera the keys and the pointer move');

        // A second canvas, opened the way the picker's START opens one.
        handle.close();
        handle.open(BUILD_FROM_TITLE);
        assert.equal(handle.openCanvas('river-basin'), true);
        assert.deepEqual([...session.worldOpen], [], 'every canvas opens with the world\'s sections folded');
        assert.equal(session.outlinerOpen, false, 'and with the outliner shut');
        assert.equal(session.strokeHolder, null, 'and a stroke tool\'s holder made again for it');
        assert.ok(session.canvasGround?.bounds,
            'and the ground a pick is read against is worked out again, for this canvas\'s own square');
        assert.ok(session.buildCamera, 'with the camera seeded from the hold again');
        clear();
    });
});

test('leaving a canvas puts down the drag, the keys, the hover and anything half drawn', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim);
        const session = handle.session;

        // A press held on the ground, a move key down, a hover, a gumball laid
        // out by the last frame, a shape part drawn and a stroke part laid.
        renderer.domElement.fire('pointerdown', press());
        shim.win.fire('keydown', key('KeyW'));
        session.hovered = 0;
        session.canvasPointer = { x: 10, y: 10, type: 'mouse' };
        session.gumball = { handles: [] };
        session.gumballHover = 'x';
        session.lassoDrawing = { tool: 'lasso', points: [[0, 0]] };
        session.strokeDrawing = { tool: 'cover', points: [[0, 0]] };
        assert.ok(session.buildKeys.size > 0, 'the key is held for the frame to read');

        assert.equal(handle.close(), true);

        assert.equal(session.canvasDrag, null, 'a drag does not outlive the canvas it was moving');
        assert.equal(session.buildKeys.size, 0, 'nor does a held key');
        assert.equal(session.canvasPointer, null, 'nor a pointer');
        assert.equal(session.hovered, null, 'nor a hover');
        assert.equal(session.gumball, null, 'nor the gumball the last frame laid out');
        assert.equal(session.gumballHover, null);
        assert.equal(session.lassoDrawing, null, 'nor a shape half drawn');
        assert.equal(session.strokeDrawing, null, 'nor a stroke half laid');
        assert.equal(session.buildCamera, null, 'and the camera over it goes with it');
        assert.equal(session.canvasGround, null, 'with the ground reading it was picked against');
        clear();
    });
});

/**
 * `draw` is the one call a game makes to lay the world the editor is holding as
 * the endless grid it plays over, and until the rehearsal of the switch on
 * 01.01.2027 nothing drove it: the two claims under it were held in the code this
 * package was lifted out of, as readings of that game's own method, and the
 * pieces they are made of - `playedEnvironment` and `withSeaLevel` - are read
 * here as pure functions with nothing saying the call uses either.
 *
 * Both are about a world that is not the one a game's own screens hold. Blank
 * Canvas is a world the builder offers and a game's screens need not: a build
 * kept on it is flown over its own flat ground, never over the world the game is
 * holding. And a world's sea level is the one condition that is ground rather
 * than a setting, so it is in the elements the ground is laid from.
 */
test('the world the editor is holding is laid as the grid a game plays over, with its own sea and its strip', () => {
    withPage((shim) => {
        const { world, handle } = mounted(shim, {
            wantsStrip: () => true,
            chosenEnvironment: () => 'highlands'
        });

        // A build kept on the blank canvas while the game holds `highlands`,
        // naming a sea level of its own.
        assert.equal(handle.hold({
            world: {
                environment: 'blank-canvas',
                placements: [],
                world: null,
                conditions: { seaLevel: 40 }
            }
        }), true, 'the build goes on the editor');

        assert.equal(handle.draw(), true, 'and the ground is laid again from it');
        assert.equal(world.last.id, 'blank-canvas',
            'on the world the build was kept on, not the one the game is holding');
        assert.equal(world.last.world.strip, true, 'with the strip the game asked for');
        assert.deepEqual(world.last.world.elements.filter(row => row.type === 'water'),
            [{ type: 'water', config: { level: 40 } }],
            'and the world\'s own sea in the ground, which is the one condition that is ground');
        assert.deepEqual(world.last.named, { seaLevel: 40 },
            'handed over with them, which is where the drawn world reads that level from');
        clear();
    });
});

test('a game whose world names conditions of its own puts those back rather than a density', () => {
    withPage((shim) => {
        let restored = 0;
        const { world, handle } = onCanvas(shim, { restoreConditions: () => { restored++; } });
        assert.equal(restored, 0);
        handle.close();
        assert.equal(restored, 1, 'the game\'s own conditions, not a figure this package chose');
        assert.ok(world.sky.density < 1, 'which is why the density was left where the canvas put it');
        clear();
    });
});

// --- The tools ------------------------------------------------------------------

test('a tile and its own key choose the same tool, through the one answer', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const session = handle.session;
        const tile = (id) => handle.elements.palette.children.find((each) => each.dataset.tool === id);

        const tool = paletteTools(BUILT_TOOLS).find((each) => each.id !== SELECT_TOOL && each.id !== ACCEPT_TOOL);
        tile(tool.id).fire('click', { detail: 1, target: tile(tool.id) });
        assert.equal(buildModeTool(session.builder), tool.id, 'the tile makes its tool the live one');
        assert.equal(tile(tool.id).getAttribute('aria-pressed'), 'true', 'and the column says which is live');
        assert.equal(tile(SELECT_TOOL).getAttribute('aria-pressed'), 'false');

        shim.win.fire('keydown', key(toolKey(SELECT_TOOL)));
        assert.equal(buildModeTool(session.builder), SELECT_TOOL,
            'and a key reaches the tile\'s own answer, so the two can never choose differently');
        clear();
    });
});

test('a tile names the key it is on now, not the key it shipped on', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const tile = handle.elements.palette.children.find((each) => each.dataset.tool === SELECT_TOOL);
        assert.match(tile.getAttribute('aria-label'), /\(/, 'the name, and the key after it');
        assert.match(tile.title, /-/, 'with the hint after that');
        clear();
    });
});

test('the way out is one call, whichever of the three ways in asked for it', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const left = [];
        handle.on('left', (detail) => left.push(detail));

        const accept = handle.elements.palette.children.find((each) => each.dataset.tool === ACCEPT_TOOL);
        accept.fire('click', { detail: 1 });
        assert.equal(handle.elements.confirm.style.display, 'flex',
            'the accept tile asks before it leaves, which is the whole of what it is for');
        assert.equal(buildModeShowing(handle.session.builder), true);

        // Escape asks the same question through the same call, rather than one
        // of its own: the three ways out cannot come to differ.
        handle.elements.confirm.fire('click', { target: handle.elements.confirm });
        assert.equal(handle.elements.confirm.style.display, 'none', 'and a press behind it calls it off');

        shim.win.fire('keydown', key('Escape'));
        assert.equal(handle.elements.confirm.style.display, 'flex', 'Escape asks it again');
        assert.deepEqual(left, [], 'and nothing has left yet');
        clear();
    });
});

// --- The pointer ----------------------------------------------------------------

test('a press with a tool that drops reaches the ground and the ground is drawn again', () => {
    withPage((shim) => {
        const { renderer, world, handle } = onCanvas(shim);
        const session = handle.session;

        const tool = paletteTools(BUILT_TOOLS).find((each) => each.id === 'mountain');
        assert.ok(tool, 'the tool the host drops at a click');
        const tile = handle.elements.palette.children.find((each) => each.dataset.tool === tool.id);
        tile.fire('click', { detail: 1, target: tile });

        const drawn = world.terrain.drawn;
        renderer.domElement.fire('pointerdown', press());
        assert.ok(buildDraft(session.builder), 'the edit is in hand');
        assert.ok(world.terrain.drawn > drawn, 'and the ground is drawn with it on');
        clear();
    });
});

test('a press the camera takes is captured, and the release gives the pointer back', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim);
        // Select's plain left press is an orbit that may yet be a click.
        renderer.domElement.fire('pointerdown', press());
        assert.ok(handle.session.canvasDrag, 'the drag is in hand');

        renderer.domElement.fire('pointermove', press({ type: 'pointermove', clientX: 420, clientY: 260 }));
        assert.equal(handle.session.canvasDrag.travelled, true, 'past what a click may travel, it is an orbit');
        assert.equal(renderer.domElement.captured, 1);

        renderer.domElement.fire('pointerup', press({ type: 'pointerup' }));
        assert.equal(handle.session.canvasDrag, null);
        assert.equal(renderer.domElement.captured, null, 'and the pointer goes back');
        clear();
    });
});

test('the wheel over a canvas zooms the view and never the page', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim);
        const away = handle.session.buildCamera.distance;
        const wheel = { deltaY: -240, deltaMode: 0, clientX: 320, clientY: 200, preventDefault() { this.prevented = true; } };
        renderer.domElement.fire('wheel', wheel);
        assert.equal(wheel.prevented, true, 'the page is kept from scrolling under it');
        assert.notEqual(handle.session.buildCamera.distance, away);
        clear();
    });
});

// --- The keyboard -----------------------------------------------------------------

test('the keyboard reaches the builder\'s three screens in the order each is modal over the next', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const session = handle.session;

        // A tool other than the one a key would choose, so the press below has
        // something to have failed to change.
        session.onPaletteClick('grass');
        assert.equal(buildModeTool(session.builder), 'grass');

        // The builder's own settings over the canvas: they take every key.
        handle.openSettings();
        assert.equal(builderSettingsShowing(session.builderSettings), true);
        shim.win.fire('keydown', key(toolKey(SELECT_TOOL)));
        assert.equal(buildModeTool(session.builder), 'grass',
            'a tool key under a modal screen chooses nothing');
        shim.win.fire('keydown', key('Escape'));
        assert.equal(builderSettingsShowing(session.builderSettings), false, 'and Escape closes them');

        // The element editor, which is the builder's panel a game opens itself.
        handle.close();
        handle.editor.open();
        assert.equal(editorShowing(session.editor), true);
        shim.win.fire('keydown', key('Escape'));
        assert.equal(editorShowing(session.editor), false);
        clear();
    });
});

test('a key the builder took is kept from a game\'s own listeners, and one it did not is not', () => {
    withPage((shim) => {
        const { handle } = mounted(shim);

        const closed = key('KeyQ');
        shim.win.fire('keydown', closed);
        assert.equal(closed.stopped, undefined, 'with the builder shut, every key is the game\'s');

        handle.open(BUILD_FROM_TITLE);
        const open = key('KeyQ');
        shim.win.fire('keydown', open);
        assert.equal(open.stopped, true, 'and on the screen it has the keyboard');
        clear();
    });
});

/**
 * The two ways into the builder's own settings that are the builder's own: the
 * gear on the palette's band, and `O` over a canvas. A game's own row on a
 * screen of its own is the third, and that one is `openSettings`, which the
 * cases further down drive.
 *
 * Held here rather than left to the predicates because what a press on the gear
 * reaches is the wiring and not the predicate: the host this package was taken
 * out of held exactly this, and its own suite loses it at the switch.
 */
test('the gear on the palette\'s band and O over a canvas open the builder\'s own settings', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const session = handle.session;

        const gear = handle.elements.palette.children.find((each) => each.className === 'palette-gear');
        assert.equal(gear.dataset.palette, 'settings');
        assert.equal(gear.getAttribute('aria-label'), BUILDER_SETTINGS_NAME, 'named where a screen reader finds it');
        assert.match(gear.children[0].src, /builder-settings\.svg$/, 'and marked with the gear drawn for it');

        gear.fire('click', { detail: 1, target: gear });
        assert.equal(builderSettingsShowing(session.builderSettings), true, 'the gear opens them');
        shim.win.fire('keydown', key('Escape'));
        assert.equal(builderSettingsShowing(session.builderSettings), false);

        shim.win.fire('keydown', key('KeyO'));
        assert.equal(builderSettingsShowing(session.builderSettings), true, 'and so does O over a canvas');
        clear();
    });
});

/**
 * The reading a game with its own key routing steps aside on.
 *
 * Stopping the press keeps it from every other object in its path, and from
 * nothing else: a game listening on the same window in the capture phase is
 * reached whatever this layer does, which is what the second half reads. So the
 * promise above is only half of what such a game needs, and `keyboard` is the
 * other half - wider than `showing`, because two of the builder's three screens
 * stand with build mode nowhere on the screen.
 */
test('the builder says when it has the keyboard, for all three of its screens', () => {
    withPage((shim) => {
        const { handle } = mounted(shim);
        const session = handle.session;

        assert.equal(handle.keyboard, false, 'with the builder shut, every key is the game\'s');

        // Its own settings, opened from a game's own settings screen: build mode
        // is nowhere, and the screen has the keyboard.
        handle.openSettings(BUILDER_SETTINGS_FROM_SETTINGS);
        assert.equal(builderSettingsShowing(session.builderSettings), true);
        assert.equal(handle.showing, false, 'build mode is not what is on the screen');
        assert.equal(handle.keyboard, true, 'and the press is still the builder\'s');
        handle.closeSettings();

        // The element editor, likewise: a panel a game opens from its own menu.
        handle.editor.open();
        assert.equal(editorShowing(session.editor), true);
        assert.equal(handle.showing, false);
        assert.equal(handle.keyboard, true);
        handle.editor.close();
        assert.equal(handle.keyboard, false);

        // And build mode, where `showing` and `keyboard` agree.
        handle.open(BUILD_FROM_TITLE);
        assert.equal(handle.showing, true);
        assert.equal(handle.keyboard, true);
        clear();
    });
});

test('a game listening on the same window in the capture phase is reached anyway, and steps aside on that reading', () => {
    withPage((shim) => {
        // The game's own listener, installed after the mount as a game's start-up
        // order may well install it, and reached whatever the builder does with
        // the press: `stopPropagation` does not stop a window's own listeners.
        const { handle } = mounted(shim);
        const read = [];
        shim.win.addEventListener('keydown', (e) => {
            if (handle.keyboard) return;
            read.push(e.code);
        }, true);

        shim.win.fire('keydown', key('ArrowDown'));
        assert.deepEqual(read, ['ArrowDown'], 'with the builder shut the press is the game\'s');

        handle.open(BUILD_FROM_TITLE);
        handle.openCanvas('highlands');
        const moved = key('ArrowDown');
        shim.win.fire('keydown', moved);
        assert.equal(moved.stopped, true, 'the builder took it');
        assert.deepEqual(read, ['ArrowDown'], 'and the game read nothing more');

        // Without the reading it would have read every one of them - which is
        // what a game's own menu walking under an open canvas looks like.
        assert.equal(shim.win.listening('keydown'), 2, 'both listeners are on the one window');
        clear();
    });
});

test('a figure being typed into the dock is the field\'s, and Escape gives the focus back', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const field = shim.document.createElement('input');
        Object.setPrototypeOf(field, globalThis.HTMLInputElement.prototype);
        handle.elements.dockFields.append(field);

        const escape = key('Escape', { target: field });
        shim.win.fire('keydown', escape);
        assert.equal(field.focused, false, 'the innermost thing Escape can step out of');
        assert.equal(buildModeShowing(handle.session.builder), true, 'and the builder is not left');
        assert.equal(escape.stopped, true, 'the key never reaches anything else');
        clear();
    });
});

test('a held move key moves the view by the frame rather than by the key repeating', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const session = handle.session;

        shim.win.fire('keydown', key('KeyW'));
        assert.equal(session.buildKeys.has('KeyW'), true, 'held rather than acted on');
        const was = { ...session.buildCamera.target };

        handle.update(0.5);
        assert.notDeepEqual({ ...session.buildCamera.target }, was, 'and the frame is what moves it');

        shim.win.fire('keyup', key('KeyW'));
        assert.equal(session.buildKeys.has('KeyW'), false);

        shim.win.fire('keydown', key('KeyW'));
        shim.win.fire('blur', {});
        assert.equal(session.buildKeys.size, 0,
            'and a window that lost the keys let go of them: a release behind another window never arrives');
        clear();
    });
});

test('the history steps back and forward off the whole combination', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim);
        const session = handle.session;

        const tile = handle.elements.palette.children.find((each) => each.dataset.tool === 'mountain');
        tile.fire('click', { detail: 1 });
        renderer.domElement.fire('pointerdown', press());
        // Settled through the dock's own answer, which is what commits an edit.
        onDockAction(session, DOCK_ACCEPT.id);
        assert.equal(canUndoBuild(session.builder), true, 'something to step back from');

        const placed = session.builder.placements.length;
        shim.win.fire('keydown', key('KeyZ', { ctrlKey: true }));
        assert.equal(session.builder.placements.length, placed - 1, 'Ctrl+Z puts the world back as it was');
        shim.win.fire('keydown', key('KeyY', { ctrlKey: true }));
        assert.equal(session.builder.placements.length, placed, 'and Ctrl+Y brings it forward again');
        clear();
    });
});

// --- The group's flyout, which is a menu ---------------------------------------

/**
 * The reading the host's own suite held and the switch would have taken with it.
 *
 * The simulator made its flyout the menu its tile says it is on 12.30.2026, and
 * every reading of that work was in its `test/page.test.js`, against the bodies
 * of `drawFlyout`, `syncFlyout`, `flyoutMenuKey` and `focusFlyoutTile` - four
 * methods that leave its main file at the switch, taking the only reading of the
 * menu with them. The package held the walk (`flyoutMenuStep`, read in
 * `test/sculpt.test.js`) and nothing about the focus, the roving tab stop or the
 * return to the tile, which is the half a role cannot do.
 *
 * Driven here rather than read as source: what a menu owes is behaviour, and the
 * page the fixture stands in for tracks the focus the way a browser does.
 */
function openFlyout(shim) {
    const { handle } = onCanvas(shim);
    const group = handle.elements.palette.children.find((each) => each.dataset.tool === SCULPT_TOOL);
    // The wedge is a `span` inside the button, so the press the page sees is a
    // press on the tile whose target is the wedge - which is how the one click
    // handler tells opening the flyout from choosing the tool.
    const corner = group.children.find((each) => each.dataset.flyout);
    group.fire('click', { detail: 1, target: corner });
    return { handle, group, corner, tiles: handle.elements.flyout.children };
}

test('the flyout\'s tiles are menu items with one tab stop between them', () => {
    withPage((shim) => {
        const { handle, tiles } = openFlyout(shim);
        assert.equal(handle.elements.flyout.style.display, 'flex', 'the menu stands open beside the tile');
        assert.ok(tiles.length > 1, `the group has ${tiles.length} built tools to offer`);

        for (const tile of tiles) {
            assert.equal(tile.getAttribute('role'), 'menuitemradio',
                'an item of the menu rather than a toggle button, which is what the tile that opens it promises');
            assert.equal(tile.getAttribute('aria-pressed'), null, 'and nothing still says pressed');
        }

        const checked = tiles.filter((tile) => tile.getAttribute('aria-checked') === 'true');
        assert.equal(checked.length, 1, 'exactly one item is the tool in hand');
        assert.equal(checked[0].dataset.sculptTool, buildSculptTool(handle.session.builder));

        // A roving stop: one item in the tab order, and it is the checked one,
        // so Tab leaves the menu rather than walking it a tile at a time.
        assert.deepEqual(tiles.map((tile) => tile.tabIndex), tiles.map((tile) => (tile === checked[0] ? 0 : -1)));
        assert.equal(document.activeElement, checked[0], 'and the focus moves into the menu, onto that item');
        clear();
    });
});

test('the arrows walk the menu and move the stop with the focus, and a held arrow never reaches the camera', () => {
    withPage((shim) => {
        const { handle, tiles } = openFlyout(shim);
        const session = handle.session;
        const chosen = () => buildSculptTool(session.builder);
        const was = chosen();

        const pressed = shim.win.fire('keydown', key('ArrowRight'));
        assert.equal(document.activeElement, tiles[1], 'the focus steps to the item after');
        assert.equal(pressed.prevented, true, 'and the key is answered rather than left to scroll the page');
        assert.equal(session.buildKeys.has('ArrowRight'), false,
            'the canvas behind the menu never held it: an arrow is a move key there');
        assert.equal(chosen(), was, 'walking moves the focus and chooses nothing');
        assert.deepEqual(tiles.map((tile) => tile.tabIndex), tiles.map((each, at) => (at === 1 ? 0 : -1)),
            'and the stop follows the focus, so a reader who tabs away comes back where they left off');

        // The held arrow is the whole reason the menu answers a repeat: it is
        // `KeyD`'s equal on the canvas, so a repeat turned away at the door slid
        // the view behind an open menu for as long as the key was down.
        const held = shim.win.fire('keydown', key('ArrowRight', { repeat: true }));
        assert.equal(document.activeElement, tiles[2], 'a repeat walks the menu on');
        assert.equal(held.prevented, true);
        assert.equal(session.buildKeys.has('ArrowRight'), false, 'and still never reaches the camera');

        shim.win.fire('keydown', key('End'));
        assert.equal(document.activeElement, tiles[tiles.length - 1], 'End is the last item');
        shim.win.fire('keydown', key('ArrowRight'));
        assert.equal(document.activeElement, tiles[0], 'and the walk wraps round the end');
        shim.win.fire('keydown', key('Home'));
        assert.equal(document.activeElement, tiles[0]);

        // A modified key is the browser's, and a key the menu does not walk on
        // goes to the canvas as it always did.
        shim.win.fire('keydown', key('ArrowRight', { ctrlKey: true }));
        assert.equal(document.activeElement, tiles[0], 'Ctrl and an arrow is not the menu\'s');
        clear();
    });
});

test('Enter chooses the item under the focus, once however long it is held', () => {
    withPage((shim) => {
        const { handle, tiles } = openFlyout(shim);
        const session = handle.session;

        shim.win.fire('keydown', key('ArrowRight'));
        const wanted = tiles[1].dataset.sculptTool;
        assert.notEqual(buildSculptTool(session.builder), wanted, 'the focus is on an item that is not in hand');

        const before = buildSculptTool(session.builder);
        const held = shim.win.fire('keydown', key('Enter', { repeat: true }));
        assert.equal(buildSculptTool(session.builder), before, 'a repeat chooses nothing');
        assert.equal(held.prevented, true, 'a held Enter is answered, so it never falls through to the canvas');
        assert.equal(sculptFlyoutOpen(session.builder), true, 'and chooses nothing: the tool is chosen on the press alone');

        shim.win.fire('keydown', key('Enter'));
        assert.equal(buildSculptTool(session.builder), wanted, 'the press chooses the item under the focus');
        assert.equal(sculptFlyoutOpen(session.builder), false, 'and the menu shuts behind the choice');
        clear();
    });
});

test('Escape shuts the menu and gives the focus back to the tile it opened from', () => {
    withPage((shim) => {
        const { handle, group, tiles } = openFlyout(shim);
        const session = handle.session;
        assert.equal(document.activeElement, tiles.find((tile) => tile.getAttribute('aria-checked') === 'true'));

        shim.win.fire('keydown', key('Escape'));
        assert.equal(sculptFlyoutOpen(session.builder), false, 'Escape steps out of the menu first');
        assert.equal(handle.elements.flyout.style.display, 'none');
        assert.equal(document.activeElement, group,
            'and the focus goes back to the tile the menu opened from, which no role does on its own');
        clear();
    });
});

test('a tile clicked with the pointer leaves no focus ring on the tile the menu opened from', () => {
    withPage((shim) => {
        const { handle, group, tiles } = openFlyout(shim);
        const other = tiles.find((tile) => tile.getAttribute('aria-checked') !== 'true');

        // A browser gives a button the focus on the press that clicks it, and
        // the page here does not, so the press is modelled in that order: the
        // focus arrives, the handler gives it up, and only then does the menu
        // shut. It is the order that decides whether the tile the menu opened
        // from is left with a ring a pointer never asked for.
        other.focus();
        other.fire('click', { detail: 1 });
        assert.equal(buildSculptTool(handle.session.builder), other.dataset.sculptTool, 'the tool is chosen');
        assert.equal(sculptFlyoutOpen(handle.session.builder), false);
        assert.equal(group.focused, false,
            'and the pointer gave the focus up before the menu shut, so the return found nothing of its own focused');
        clear();
    });
});

/**
 * The group's flyout is the other menu left standing open over the canvas, and
 * until the host's reading of 01.02.2027 `Escape` was the only way out of it
 * that cost nothing: a tap on bare canvas left it open and so did the dock's
 * head, the fold chevron only hid it and it stood open again when the palette
 * was unfolded, each palette tile still clear of the menu shut it by taking the
 * live tool away from the group, and a phone has no `Escape` key. It takes the
 * popup's rule now, on the canvas and off it.
 *
 * **Only the canvas's press is swallowed.** The listener on the document shuts
 * the menu and leaves whatever is under the press to answer for itself, so a
 * palette tile pressed to dismiss the menu still makes its own tool live. A page
 * that tells a person every way out is free is wrong about that half.
 */
test('the sculpt menu is shut by a press anywhere off it, its own toggle excepted', () => {
    withPage((shim) => {
        const { handle, group, corner, tiles } = openFlyout(shim);
        const session = handle.session;

        // A press inside the menu is the item's, and one on the wedge is the
        // toggle's: shut here and opened again by the click behind it is the one
        // press a person reads as having done nothing.
        shim.document.fire('pointerdown', { target: tiles[0] });
        assert.equal(sculptFlyoutOpen(session.builder), true, 'a press on one of its own items is the item\'s');
        shim.document.fire('pointerdown', { target: corner });
        assert.equal(sculptFlyoutOpen(session.builder), true, 'and the wedge is excepted, being the toggle');

        // Anywhere else off the canvas - the palette, the dock, the control list.
        shim.document.fire('pointerdown', { target: group });
        assert.equal(sculptFlyoutOpen(session.builder), false, 'and a press off it shuts it');
        assert.equal(handle.elements.flyout.style.display, 'none');

        // And on the canvas, where the press is swallowed: the tap that
        // dismissed the menu is not also a stroke on the ground under it.
        group.fire('click', { detail: 1, target: corner });
        assert.equal(sculptFlyoutOpen(session.builder), true, 'opened again from the wedge');
        const pressed = handle.session.renderer.domElement.fire('pointerdown', press());
        assert.equal(sculptFlyoutOpen(session.builder), false, 'the canvas press shuts it');
        assert.equal(pressed.prevented, true, 'and goes no further: nothing is drawn on the ground under the menu');
        clear();
    });
});

/**
 * The wrap can put the wedge that opens the menu underneath the menu it opened:
 * on a narrow glass the fifteen tiles stand five across and three down, and the
 * rectangle that fills covers the corner of the tile they opened from. The
 * open-then-shut gesture was therefore choosing whatever tile covered the wedge,
 * so the menu closed and the live tool had changed with nothing said. The
 * placement is the one that keeps all fifteen tiles on the glass and stands; the
 * press is given back to the wedge instead.
 *
 * Read from the stack under the point rather than from the wedge's own box, so a
 * wedge the palette has folded away or scrolled out of reach answers for no press
 * it is nowhere near. `elementsFromPoint` is the one reading here the page
 * fixture cannot take from the layout, so the case stands the wedge in the stack
 * itself - which is what a browser would have returned at 320 x 560.
 */
test('a press on the wedge the menu covers is the wedge\'s, not the tile\'s drawn over it', () => {
    withPage((shim) => {
        const { handle, group, corner, tiles } = openFlyout(shim);
        const session = handle.session;
        const was = buildSculptTool(session.builder);
        const over = tiles.find((tile) => tile.dataset.sculptTool !== was);

        // The wrap has laid this tile over the wedge, which is what the stack
        // under the point says and nothing in the tile itself does.
        shim.document.atPoint = [over, corner];
        over.fire('click', { detail: 1, clientX: 261, clientY: 277 });
        assert.equal(sculptFlyoutOpen(session.builder), false, 'the wedge toggles the menu shut');
        assert.equal(buildSculptTool(session.builder), was, 'and the tile under the pointer chooses nothing');

        // A tile reached by the keyboard carries no point, so it is the tile's
        // press however the wrap has laid the menu.
        group.fire('click', { detail: 1, target: corner });
        assert.equal(sculptFlyoutOpen(session.builder), true);
        over.fire('click', { detail: 0, clientX: 0, clientY: 0 });
        assert.equal(buildSculptTool(session.builder), over.dataset.sculptTool,
            'a press with no point is the item\'s, wherever the wedge stands');
        clear();
    });
});

/**
 * The other half of the wrap, the sheet's half being read in
 * `test/builder-sheet.test.js`. A wrapped menu looks like no row, and until the
 * host's reading of 12.31.2026 this method took `aria-orientation` off one for
 * that reason - but a removal states nothing only where the role has no default.
 * `role="menu"` defaults to vertical, so the tree reported a *column* for a grid
 * drawn five across and three down, which is the single row's wrong claim turned
 * through ninety degrees. There is no third answer to state either: an explicit
 * `aria-orientation="undefined"` is reported as vertical exactly as the
 * attribute's absence is, and the roles whose default is none would cost the
 * tile's `aria-haspopup="menu"` its matching semantics.
 *
 * So the value stands at every width, because what it describes is the walk and
 * the walk does not change with the wrap.
 */
test('a menu the glass wrapped keeps the orientation the markup states, the walk being the same at every width', () => {
    withPage((shim) => {
        const { handle, tiles } = openFlyout(shim);
        const flyout = handle.elements.flyout;
        assert.equal(flyout.getAttribute('aria-orientation'), FLYOUT_MENU_ORIENTATION,
            'a single row is the row the markup says it is');

        // Wrapped: the sheet has put the last item on a line of its own, and the
        // claim stands, there being no honest value for a wrapped grid to state
        // and the walk being what this one is about.
        tiles[tiles.length - 1].offsetTop = 64;
        handle.session.syncOverlays();
        assert.equal(flyout.getAttribute('aria-orientation'), FLYOUT_MENU_ORIENTATION,
            'the width the sheet wrapped for says nothing about which keys walk the menu');

        // And `horizontal` is true of that walk: `ArrowRight` steps to the next
        // item, which is the tile to its right everywhere but at the end of a
        // line, while `vertical` would promise `ArrowDown` reaches the tile
        // beneath - five items on in a row of five, which is not what the key
        // does. All four step one item in the order the menu was built in. See
        // `flyoutMenuStep`, read in `test/sculpt.test.js`.
        assert.equal(flyoutMenuStep('ArrowDown', 0, 4), flyoutMenuStep('ArrowRight', 0, 4));
        clear();
    });
});

/**
 * The one thing a browser does with this menu that the page fixture does not,
 * and what both cases below turn on. `#build-flyout` is fixed with a `left` and
 * no `right`, so it shrink-to-fits into the window left of that `left`, and the
 * sheet's `max-width` holds it to the window less the 8px the clamp keeps either
 * side. Fifteen 48px tiles, 8px between them and 8px of padding is 852 of
 * content, which is the figure the sheet's own case arrives at.
 */
function shrinkToFit(shim, flyout, content = 852) {
    Object.defineProperty(flyout, 'offsetWidth', {
        configurable: true,
        get() {
            const left = Number.parseInt(this.style.left, 10);
            return Math.min(content, shim.win.innerWidth - (Number.isNaN(left) ? 0 : left),
                shim.win.innerWidth - 8);
        }
    });
}

/**
 * A menu opened at one width and placed again at another was measured against
 * the layout the first width caused: the width is read with the old `left` still
 * on the element, so the sheet's `max-width` never binds. Opened at 1280, the
 * window narrowed to 320 and placed again, the host's menu measured 146 wide and
 * drew eight lines of two where a page first opened at 320 draws 312 wide and
 * three lines of five. It did not settle either - six syncs walked the `left`
 * four pixels a pass, each measuring the width the pass before it caused.
 *
 * Read as what a person sees rather than as the order of two lines: the menu is
 * opened at two widths and the two placements have to agree.
 */
test('a menu opened at one width and placed again at another is measured against the glass, not the last layout', () => {
    withPage((shim) => {
        const { handle, group } = openFlyout(shim);
        const flyout = handle.elements.flyout;
        group.box = box({ left: 0, top: 100, width: 60, height: 60 });
        shrinkToFit(shim, flyout);

        // A page first opened at 320, which is the answer the other reading has
        // to come to: 312 of menu on 320 of glass, placed at the clamp's own 4.
        shim.win.innerWidth = 320;
        handle.session.syncOverlays();
        const fresh = flyout.style.left;
        assert.equal(fresh, '4px', 'a menu measured against the glass fills it but for the clamp\'s margin');

        // And the same window reached the other way: opened wide, narrowed, and
        // placed again with the wide layout's `left` standing on the element.
        shim.win.innerWidth = 1280;
        handle.session.syncOverlays();
        assert.equal(flyout.style.left, '68px', 'beside the tile while the whole row fits');
        shim.win.innerWidth = 320;
        handle.session.syncOverlays();
        assert.equal(flyout.style.left, fresh,
            'the narrowed window is placed where a page first opened at it would be');

        // And it settles: a second sync changes nothing, the measurement no
        // longer being its own input.
        handle.session.syncOverlays();
        assert.equal(flyout.style.left, fresh, 'a second placement moves it no further');
        clear();
    });
});

/**
 * `resize()` is the one call a game makes when the window changes size, and
 * until the menu learned to wrap it redrew the overlay and nothing else. Every
 * surface clamped against the window keeps the clamp of the width before the
 * last one otherwise: a phone turned on its side holds the portrait `top`, and a
 * menu three lines deep stands below a landscape window with nothing the page
 * does by itself putting it right.
 */
test('a resize places the surfaces clamped against the window again, not just the overlay', () => {
    withPage((shim) => {
        const { handle, group } = openFlyout(shim);
        const flyout = handle.elements.flyout;
        group.box = box({ left: 0, top: 100, width: 60, height: 60 });
        shrinkToFit(shim, flyout);
        // Three lines of five, which is what a phone's width wraps fifteen tiles
        // into and the height the clamp then has to answer for.
        flyout.offsetHeight = 180;
        handle.session.syncOverlays();
        assert.equal(flyout.style.top, '100px', 'beside its tile while the window is deep enough for it');

        // The phone turned on its side. Nothing but the resize happens: no
        // press, no tool, no other sync.
        shim.win.innerHeight = 170;
        handle.resize();
        assert.equal(flyout.style.top, '4px',
            'the resize placed it against the window it is in now, which only a sync of the surfaces does');
        clear();
    });
});

// --- The panels -----------------------------------------------------------------

test('the picker is two lists under one cursor, and START opens the card it is on', () => {
    withPage((shim) => {
        const { handle } = mounted(shim);
        handle.open(BUILD_FROM_TITLE);

        const cards = handle.elements.pickerCards.children;
        const actions = handle.elements.pickerActions.children;
        assert.ok(cards.length >= 2, 'a card for every canvas');
        assert.deepEqual(actions.map((row) => row.dataset.entry).slice(0, 1), [PICKER_START_ID]);
        for (const card of cards) {
            assert.match(card.style.backgroundImage, /thumb-/, 'each headed by its own picture');
        }

        const start = actions.find((row) => row.dataset.entry === PICKER_START_ID);
        start.box = box();
        start.fire('click', { clientX: 5, clientY: 5 });
        assert.equal(buildModeDrawing(handle.session.builder), true, 'and START opens a canvas');
        clear();
    });
});

test('the builder\'s own settings are five lists under one cursor, and a row moved reaches the session', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        handle.openSettings();

        const rows = [
            ...handle.elements.settingsAuto.children,
            ...handle.elements.settingsView.children,
            ...handle.elements.settingsSnap.children,
            ...handle.elements.settingsKeys.children,
            ...handle.elements.settingsEnd.children
        ];
        assert.ok(rows.length > 4, 'every group draws its own rows');
        assert.equal(new Set(rows.map((row) => row.dataset.entry)).size, rows.length,
            'and no row is drawn twice');

        const speed = handle.session.buildCameraSpeed;
        handle.session.builderSettingsListState.index = handle.session.builderSettings.entries
            .findIndex((entry) => entry.id === CAMERA_SPEED_OPTION);
        shim.win.fire('keydown', key('ArrowRight'));
        assert.notEqual(handle.session.buildCameraSpeed, speed,
            'a row stepped is handed to what it drives, from the next event on');
        clear();
    });
});

test('a confirm takes the focus and every key behind it', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim);
        const session = handle.session;

        // An edit in hand, then a press that would change tools: the question
        // opens rather than the tool changing.
        const tile = handle.elements.palette.children.find((each) => each.dataset.tool === 'mountain');
        tile.fire('click', { detail: 1, target: tile });
        renderer.domElement.fire('pointerdown', press());
        assert.ok(buildDraft(session.builder));

        session.requestLeaveBuilder();
        assert.equal(handle.elements.confirm.style.display, 'flex', 'the question is over the canvas');
        assert.equal(handle.elements.confirmPanel.focused, true, 'with the focus, so Enter answers it');
        assert.ok(handle.elements.confirmMenu.children.length >= 2, 'drawn on the buttons this question has');

        shim.win.fire('keydown', key('Escape'));
        assert.equal(handle.elements.confirm.style.display, 'none', 'and Escape calls it off');
        assert.equal(buildModeShowing(session.builder), true, 'leaving the canvas where it was');
        clear();
    });
});

// --- Files ------------------------------------------------------------------------

/**
 * A game with a list of worlds of its own, which Phase 20 found had no way to
 * take the models such a world carries.
 *
 * Every way into a world the builder has of its own - the picker, SAVE / LOAD,
 * the world the browser kept - adopts the models with the world. A game that
 * lists worlds on a screen of its own does the same thing, and the two calls
 * that do it were carried here and published by no entry: it would have drawn
 * boxes where the models should be, and kept a world the next session could not
 * read. They are on the handle for the same reason `adopt` and `hold` are.
 */
test('a game with its own list of worlds can take the models one carries', async () => {
    await withPageAsync(async (shim) => {
        const { handle } = mounted(shim);

        assert.equal(typeof handle.adoptAssets, 'function', 'the models a world carried');
        assert.equal(typeof handle.assetsChanged, 'function', 'and everything that draws from them told');

        // A model whose bytes are not the model its hash names is refused with
        // why, and nothing is read or kept - which is the branch of the adoption
        // that reaches no database.
        const refused = await handle.adoptAssets([
            { id: 'a1', name: 'tower.glb', hash: 'nothing like it', bytes: new Uint8Array([1, 2, 3]) }
        ]);
        assert.match(refused, /tower\.glb is not the model its hash names/);
        assert.equal(handle.session.assets.length, 0, 'and the library is as it was');

        assert.equal(await handle.adoptAssets([]), null, 'a world carrying none is nothing to do');
        handle.assetsChanged();
        assert.equal(handle.session.assets.length, 0);
        clear();
    });
});

test('a world saved comes out as the file a game would write, under the name on the panel', async () => {
    await withPageAsync(async (shim) => {
        const { handle } = onCanvas(shim);

        const tile = handle.elements.palette.children.find((each) => each.dataset.tool === 'mountain');
        tile.fire('click', { detail: 1 });
        handle.session.renderer.domElement.fire('pointerdown', press());
        onDockAction(handle.session, DOCK_ACCEPT.id);

        const written = [];
        globalThis.showSaveFilePicker = async ({ suggestedName, types }) => {
            written.push({ suggestedName, types });
            return {
                name: suggestedName,
                createWritable: async () => ({ write(text) { written.at(-1).text = text; }, close() {} })
            };
        };
        try {
            const outcome = await handle.save(sessionWorld(handle.session.builder), 'Sample Valley');
            assert.equal(outcome.refused, false, outcome.text);
            assert.match(written[0].suggestedName, /^sample-valley\.environment\.json$/,
                'the package\'s own suffix, which a game may pass its own');
            assert.match(written[0].text, /"format": "interactive-environment"/);
        } finally {
            delete globalThis.showSaveFilePicker;
        }
        clear();
    });
});

test('a game passing its own format name, suffix and dialogue words gets all three', async () => {
    await withPageAsync(async (shim) => {
        const { handle } = onCanvas(shim, {
            formatName: 'some-game.environment',
            suffix: '.some-game.json',
            description: 'Some game world'
        });

        const written = [];
        globalThis.showSaveFilePicker = async ({ suggestedName, types }) => {
            written.push({ suggestedName, types });
            return {
                name: suggestedName,
                createWritable: async () => ({ write(text) { written.at(-1).text = text; }, close() {} })
            };
        };
        try {
            await handle.save(sessionWorld(handle.session.builder), 'Theirs');
            assert.equal(written[0].suggestedName, 'theirs.some-game.json');
            assert.equal(written[0].types[0].description, 'Some game world');
            assert.match(written[0].text, /"format": "some-game\.environment"/);
        } finally {
            delete globalThis.showSaveFilePicker;
        }
        clear();
    });
});

// --- The game's own seams -----------------------------------------------------------

test('a game that says the builder may not open is not argued with', () => {
    withPage((shim) => {
        let may = false;
        const { handle } = mounted(shim, { mayOpen: () => may });
        assert.equal(handle.open(BUILD_FROM_TITLE), false);
        assert.equal(buildModeShowing(handle.session.builder), false,
            'a game with a run under way has nothing there for the editor to be editing');

        may = true;
        assert.equal(handle.open(BUILD_FROM_TITLE), true);
        clear();
    });
});

test('a game that registers vehicles is asked, and one that registers none still builds a world', () => {
    withPage((shim) => {
        const vehicles = vehicleRegistry([{ id: 'city-car', name: 'CITY CAR' }]);
        const { handle } = onCanvas(shim, { vehicles });
        assert.equal(handle.session.vehicles, vehicles);

        const bare = onCanvas(shim);
        assert.equal(bare.handle.session.vehicles, null);
        assert.equal(buildModeDrawing(bare.handle.session.builder), true,
            'its vehicle tile offers no card, and the world is still built');
        clear();
    });
});

test('a game is told what happened, and a listener that throws is the game\'s own problem', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        const heard = [];
        handle.on('left', () => { throw new Error('the game\'s own'); });
        handle.on('left', (detail) => heard.push(detail));

        assert.doesNotThrow(() => handle.close(), 'the builder goes on');
        assert.equal(heard.length, 1, 'and everyone else is still told');

        handle.off('left', heard.push);
        assert.deepEqual([...handle.events], ['opened', 'closed', 'saving', 'saved', 'left', 'explored']);
        clear();
    });
});

/**
 * The thirty-first fault the switch found, and the one event the builder waits
 * on.
 *
 * A build is kept under the world the game says it is holding -
 * `chosenEnvironment` - and the editor compares that against what the game holds
 * later to decide whether the build is ever laid. A game whose own screen
 * settles which world it holds has to move that screen onto the world being
 * kept, and before this event there was no moment it could: `saved` goes out
 * after the reading has been made and recorded, and nothing later changes it. A
 * game in that shape would have kept every build under the world its screen held
 * a moment earlier and laid none of them, with nothing failing.
 */
test('a game is asked before a built world is kept, and the keep reads it afterwards', () => {
    withPage((shim) => {
        // A game whose own screen says which world it is holding, standing on a
        // world that is not the canvas's.
        let holding = 'archipelago';
        const order = [];
        const { handle } = onCanvas(shim, { chosenEnvironment: () => { order.push('asked'); return holding; } });
        const session = handle.session;
        assert.equal(session.builder.environment, 'highlands', 'the canvas is a world its screen is not on');

        handle.on('saving', ({ environment }) => {
            order.push('saving');
            // What such a game does here, and the whole reason the event exists.
            holding = environment;
        });
        handle.on('saved', () => order.push('saved'));

        // Something built, then SAVE AND EXIT MODE answered with YES.
        const tile = handle.elements.palette.children.find((each) => each.dataset.tool === 'mountain');
        tile.fire('click', { detail: 1, target: tile });
        handle.session.renderer.domElement.fire('pointerdown', press());
        onDockAction(session, DOCK_ACCEPT.id);
        order.length = 0;

        session.requestLeaveBuilder();
        const yes = handle.elements.confirmMenu.children.find((each) => /YES|KEEP/i.test(each.textContent));
        assert.ok(yes, 'the question is drawn with a YES to press');
        yes.fire('click', { detail: 1, target: yes });

        assert.equal(buildModeShowing(session.builder), false, 'the builder has left');
        assert.equal(order[0], 'saving', 'the game is asked first');
        assert.ok(order.indexOf('asked') > 0, 'and the keep reads it after');
        assert.ok(order.indexOf('saving') < order.indexOf('asked'),
            'every listener runs before the reading the keep makes');
        assert.equal(session.editor.chosen, 'highlands',
            'so the build is kept under the world the game moved to, not the one it held a moment earlier');
        clear();
    });
});

// --- Two mounts, and the way off the page -------------------------------------------

test('two mounts on one page share no state', () => {
    withPage((shim) => {
        const first = mounted(shim);
        const second = mounted(shim);

        first.handle.open(BUILD_FROM_TITLE);
        assert.equal(buildModeShowing(first.handle.session.builder), true);
        assert.equal(buildModeShowing(second.handle.session.builder), false,
            'one open leaves the other shut');
        assert.notEqual(first.handle.elements.palette, second.handle.elements.palette);
        assert.notEqual(first.handle.session.builder, second.handle.session.builder);
        clear();
    });
});

test('a dispose leaves the page as it was found', () => {
    withPage((shim) => {
        const before = {
            body: shim.body.children.length,
            head: shim.head.children.length,
            document: shim.document.listening('keydown') + shim.document.listening('pointerdown')
        };

        const { container, renderer, world, handle } = onCanvas(shim);
        assert.ok(container.children.length > 0);
        assert.ok(shim.head.children.length > before.head, 'the sheet went on');

        assert.equal(handle.dispose(), true);
        assert.deepEqual(container.children, [], 'every element the mount made');
        assert.equal(shim.head.children.length, before.head, 'the sheet it put on');
        assert.equal(shim.document.listening('pointerdown'), 0, 'the listeners on the document');
        assert.equal(shim.document.listening('mousemove'), 0, 'the lists\' own');
        assert.equal(renderer.domElement.listening('pointerdown'), 0, 'and the ones on the renderer\'s canvas');
        assert.equal(renderer.domElement.style.cursor, '');
        assert.equal(renderer.domElement.style.touchAction, '');
        assert.equal(world.terrain.canvas, false, 'with the world put back as the game had it');

        assert.equal(handle.dispose(), false, 'and a second dispose is not a second take-off');
        clear();
    });
});

test('what a dispose takes off, a second mount puts back', () => {
    withPage((shim) => {
        const first = onCanvas(shim);
        first.handle.dispose();

        const second = onCanvas(shim);
        assert.equal(second.container.byId('build-palette') != null, true);
        assert.equal(shim.document.listening('mousemove'), 1, 'the lists work the pointer again');
        second.handle.dispose();
        clear();
    });
});

/**
 * The one row the art adds to a host's list: where the marks are served from.
 *
 * Every address the package writes is built from `BUILDER_ART`, so a game that
 * keeps art of its own - or that loads the package from a CDN, where the marks
 * are beside the modules rather than beside its page - passes the folder once
 * and every mark is read from there. A mount that was given none reads the
 * package's own, which is the address the repository's own pages use.
 */
test('a game may point the builder at art of its own, and gets the package\'s with no word', () => {
    withPage((shim) => {
        const { handle } = mounted(shim, { art: 'https://cdn.example.com/builder/art' });
        const marks = handle.elements.palette.children
            .flatMap((tile) => tile.children)
            .filter((child) => child.tag === 'img');

        assert.ok(marks.length > 10, `${marks.length} marks is too few to be the column`);
        for (const mark of marks) {
            assert.ok(mark.src.startsWith('https://cdn.example.com/builder/art/'), mark.src);
            assert.ok(!mark.src.includes(BUILDER_ART), `${mark.src} still names the package's own folder`);
        }

        // And the card pictures, which are written onto the row rather than
        // named in the stylesheet, for the same reason.
        assert.equal(cardThumbnail('highlands', 'https://cdn.example.com/builder/art'),
            'https://cdn.example.com/builder/art/thumb-highlands.png');
        clear();
    });

    withPage((shim) => {
        const { handle } = mounted(shim);
        const mark = handle.elements.palette.children
            .flatMap((tile) => tile.children)
            .find((child) => child.tag === 'img');
        assert.ok(mark.src.startsWith(`${BUILDER_ART}/`), mark.src);
        clear();
    });
});

// --- Navigation (Phase 16) -------------------------------------------------------

test('a game names the navigation its builder opens on, and the view answers that scheme', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim, { navigation: { default: 'blender', schemes: ['blender'] } });
        const session = handle.session;
        assert.equal(session.buildNavigation.id, 'blender');
        assert.deepEqual(session.navigationSchemes.map((scheme) => scheme.id), ['builder', 'blender'],
            'the builder\'s own is always in the list, whatever a game offers');

        // Blender orbits on a middle drag, which the builder's own scheme only
        // pans on with Select, and does nothing with from a tool.
        const turned = { ...session.buildCamera };
        renderer.domElement.fire('pointerdown', press({ button: 1, buttons: 4 }));
        assert.equal(session.canvasDrag.gesture, 'orbit');
        renderer.domElement.fire('pointermove', press({ type: 'pointermove', button: 1, buttons: 4, clientX: 420 }));
        assert.notEqual(session.buildCamera.yaw, turned.yaw, 'the view turned on a middle drag');
        assert.equal(session.buildCamera.target.x, turned.target.x, 'and did not slide');
        renderer.domElement.fire('pointerup', press({ type: 'pointerup', button: 1, buttons: 0 }));

        // And its right drag is not the camera's at all, so a right click
        // still opens the popup and nothing turns under it.
        const facing = session.buildCamera.yaw;
        renderer.domElement.fire('pointerdown', press({ button: 2, buttons: 2 }));
        assert.equal(session.canvasDrag, null, 'the right drag drives nothing under Blender');
        renderer.domElement.fire('pointermove', press({ type: 'pointermove', button: 2, buttons: 2, clientX: 500 }));
        assert.equal(session.buildCamera.yaw, facing);
        clear();
    });
});

test('Select picks on a click under a scheme whose left press is not an orbit', () => {
    withPage((shim) => {
        // Maya orbits on Alt and a left drag, so Select's plain left press is
        // not a camera gesture at all - and it still has to pick, which is the
        // one thing no scheme may cost.
        const { renderer, handle } = onCanvas(shim, { navigation: { default: 'maya' } });
        const session = handle.session;
        assert.equal(session.buildNavigation.id, 'maya');

        renderer.domElement.fire('pointerdown', press());
        assert.ok(session.canvasDrag, 'the press is held as a click');
        assert.equal(session.canvasDrag.gesture, null, 'with no gesture behind it');
        assert.equal(session.canvasDrag.clicks, 'pick');

        // Moved, it turns nothing: a click waiting to happen is not a drag.
        const facing = session.buildCamera.yaw;
        renderer.domElement.fire('pointermove', press({ type: 'pointermove', clientX: 480, clientY: 300 }));
        assert.equal(session.buildCamera.yaw, facing);
        renderer.domElement.fire('pointerup', press({ type: 'pointerup' }));
        assert.equal(session.canvasDrag, null);

        // And Alt with a left drag is the orbit, which is what the scheme says.
        renderer.domElement.fire('pointerdown', press({ altKey: true }));
        assert.equal(session.canvasDrag.gesture, 'orbit');
        renderer.domElement.fire('pointerup', press({ type: 'pointerup', altKey: true }));
        clear();
    });
});

test('a look held makes the keys that fly the camera\'s, and choose no tool', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim, { navigation: { default: 'unity' } });
        const session = handle.session;

        // The right button looks, as it does in the engine the scheme follows.
        renderer.domElement.fire('pointerdown', press({ button: 2, buttons: 2 }));
        assert.equal(session.canvasDrag.gesture, 'look');
        assert.ok(session.canvasLooking, 'and the fly\'s keys are the camera\'s while it is held');

        // `E` is Erase's key and goes up while the look is held.
        const live = buildModeTool(session.builder);
        shim.win.fire('keydown', key('KeyE'));
        assert.equal(buildModeTool(session.builder), live, 'no tool was chosen by it');
        assert.ok(session.buildKeys.has('KeyE'), 'it is held for the frame to read');

        const up = session.buildCamera.target.y;
        handle.update(0.1);
        assert.ok(session.buildCamera.target.y > up, 'and the frame flew the camera up on it');

        // Let go of, the keys go back to the tools.
        renderer.domElement.fire('pointerup', press({ type: 'pointerup', button: 2, buttons: 0 }));
        assert.equal(session.canvasLooking, null);
        assert.equal(session.buildKeys.size, 0, 'and anything still held is let go of with it');
        shim.win.fire('keydown', key('KeyE'));
        assert.equal(buildModeTool(session.builder), 'erase', 'E chooses Erase again');
        clear();
    });
});

test('the control list says the presses the scheme in force answers to', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim, { navigation: { default: 'blender' } });
        const rows = handle.elements.buildHelpRows.children.map((row) => row.textContent);
        assert.ok(rows.some((row) => row.includes('Middle Drag') && row.includes('Orbit')),
            'the list drawn is Blender\'s, not the builder\'s own');
        assert.ok(!rows.some((row) => row === 'Drag (Select) or Right Drag - Orbit'));
        assert.ok(rows.some((row) => row.includes('Num Decimal')), 'down to the key it frames the selection on');
        clear();
    });
});

test('the wheel reads the scheme: which way it comes nearer, and what it closes on', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim, { navigation: { default: 'solidworks' } });
        const session = handle.session;
        const wheel = (deltaY) => ({
            deltaY, deltaMode: 0, clientX: 320, clientY: 200,
            shiftKey: false, ctrlKey: false, altKey: false, metaKey: false,
            preventDefault() { this.prevented = true; }
        });

        // The one program whose wheel goes the other way round: pulled back
        // brings the view nearer.
        const away = session.buildCamera.distance;
        renderer.domElement.fire('wheel', wheel(240));
        assert.ok(session.buildCamera.distance < away, 'pulled back, it came nearer');
        clear();
    });
});

// --- A game's own tools, through the mount ---------------------------------------------

/**
 * Phase 17: a game hands its own definitions to the mount, and everything that
 * is drawn from the tool list is drawn from the list the mount is holding.
 *
 * What is held here is the wiring rather than the tools themselves - those are
 * `test/custom-tools.test.js` and `test/host-tools.test.js`. The five surfaces
 * a tool shows up on are the palette, the control reference, the `TOOL KEYS`
 * rows, the keys and the dock, and a tool that reached four of them would be a
 * tile the fifth cannot describe.
 */
const HOST_TOOL = {
    id: 'demo:thing',
    label: 'INSERT THING',
    hint: 'Place a thing',
    key: 'Digit4',
    after: 'city',
    handlers: {
        press(context) {
            context.step('thing', () => context.add({
                type: 'object', prefab: 'demo:thing',
                recipe: { parts: [{ shape: 'box', size: [1, 2, 1], at: [0, 1, 0], color: 0xb4b4b4 }] },
                config: { at: [0, 0], heading: 0, scale: 1 }
            }));
            return true;
        },
        panel: () => ({ status: 'Press the ground.' })
    }
};

test('a tool a game hands the mount reaches the palette, the keys, the list and the settings', () => {
    withPage((shim) => {
        const { handle } = mounted(shim, { tools: [HOST_TOOL] });

        const tiles = handle.elements.palette.children.slice(2).map((tile) => tile.dataset.tool);
        assert.ok(tiles.includes('demo:thing'), 'the palette draws its tile');
        assert.equal(tiles[tiles.indexOf('city') + 1], 'demo:thing', 'after the tile it named');
        assert.equal(tiles.at(-1), 'files', 'and the bar is still across the foot');

        const tile = handle.elements.palette.children.find((each) => each.dataset.tool === 'demo:thing');
        assert.equal(tile.textContent, 'INSERT THING', 'a tool with no art of its own carries its words');
        assert.equal(tile.title, 'Insert thing (4) - Place a thing',
            'and is named for a resting pointer the way every tile is, with its key beside it');

        const rows = handle.elements.buildHelpRows.children.map((row) => row.textContent);
        assert.ok(rows.some((row) => row.includes('Choose Insert thing')), 'the control reference has its row');

        const keyRows = handle.session.builderSettings.entries.filter((entry) => entry.id === 'toolKey:demo:thing');
        assert.equal(keyRows.length, 1, 'and the settings have a row to move its key on');
        clear();
    });
});

test('a game\'s own tool is chosen by its key and by its tile, through the one answer', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim, { tools: [HOST_TOOL] });

        const tile = (id) => handle.elements.palette.children.find((each) => each.dataset.tool === id);

        shim.win.fire('keydown', key('Digit4'));
        assert.equal(buildModeTool(handle.session.builder), 'demo:thing', 'its own key makes it live');
        assert.equal(tile('demo:thing').getAttribute('aria-pressed'), 'true', 'and the column says which is live');

        tile(SELECT_TOOL).fire('click', { detail: 1, target: tile(SELECT_TOOL) });
        assert.equal(buildModeTool(handle.session.builder), SELECT_TOOL, 'and another tile takes it back');
        assert.equal(tile('demo:thing').getAttribute('aria-pressed'), 'false');
        clear();
    });
});

test('a press on the ground with a game\'s own tool live reaches its handler', () => {
    withPage((shim) => {
        const { renderer, handle } = onCanvas(shim, { tools: [HOST_TOOL] });
        const session = handle.session;

        shim.win.fire('keydown', key('Digit4'));
        assert.equal(buildModeTool(session.builder), 'demo:thing');

        const down = press();
        renderer.domElement.fire('pointerdown', down);
        assert.equal(session.builder.placements.length, 1, 'the handler placed its thing');
        assert.ok(down.prevented, 'and the press was taken');

        renderer.domElement.fire('pointerup', press({ type: 'pointerup', buttons: 0 }));
        assert.equal(session.hostDrag, null, 'the drag it opened is closed on the release');
        clear();
    });
});

test('a tool added after the mount is drawn, and one taken away leaves nothing behind', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim, {});
        const tiles = () => handle.elements.palette.children.slice(2).map((tile) => tile.dataset.tool);
        assert.equal(tiles().includes('demo:thing'), false);

        assert.equal(handle.tools.add(HOST_TOOL), true);
        assert.ok(tiles().includes('demo:thing'), 'the palette is drawn again with it');
        assert.ok(handle.elements.buildHelpRows.children.map((row) => row.textContent)
            .some((row) => row.includes('Choose Insert thing')), 'and so is the control reference');
        assert.equal(handle.session.builderSettings.entries.some((entry) => entry.id === 'toolKey:demo:thing'), true);

        assert.equal(handle.tools.remove('demo:thing'), true);
        assert.equal(tiles().includes('demo:thing'), false, 'and everything loses it together');
        assert.equal(handle.elements.buildHelpRows.children.map((row) => row.textContent)
            .some((row) => row.includes('Choose Insert thing')), false);
        assert.equal(handle.session.builderSettings.entries.some((entry) => entry.id === 'toolKey:demo:thing'), false);
        clear();
    });
});

test('a built-in a game left out is on no surface at all', () => {
    withPage((shim) => {
        const { handle } = mounted(shim, { without: ['runway'] });
        const tiles = handle.elements.palette.children.slice(2).map((tile) => tile.dataset.tool);
        assert.equal(tiles.includes('runway'), false, 'no tile');
        assert.equal(handle.elements.buildHelpRows.children.map((row) => row.textContent)
            .some((row) => row.includes('Choose Runway')), false, 'no row on the list');
        assert.equal(handle.session.builderSettings.entries.some((entry) => entry.id === 'toolKey:runway'), false,
            'and no row to move its key on');
        clear();
    });
});
