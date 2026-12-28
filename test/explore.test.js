/**
 * Explore: the builder's second state, driven.
 *
 * The module itself - `js/explore.js` - is arithmetic and a table, so most of
 * it is read on its own. The rest is read through a mounted builder on the
 * standing-in page, because the thing being held is what happens to *the other
 * surfaces* when the state changes: every one of them off the screen and every
 * one of them back as it was, with the world the same to the byte on both sides.
 *
 * What is not here is a browser. Whether the button is where the sheet puts it,
 * and whether a real drag really turns a real camera, is
 * `tools/view-check.mjs`'s.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
    BUILD_STATE, EXPLORE_STATE, BUILDER_STATES, EXPLORE_KEY, EXPLORE_KEY_POOL,
    EXPLORE_CONTROLS, EXPLORE_WALK_KEYS, EXPLORE_LIFT_KEYS, EXPLORE_KEYS,
    EXPLORE_FAST, EXPLORE_SLOW, EXPLORE_PITCH_LOW, EXPLORE_PITCH_HIGH,
    EXPLORE_MARGIN, EXPLORE_MARK, BUILD_MARK,
    createExploreState, exploring, builderState, enterExplore, leaveExplore, forgetExplore,
    exploreLimits, exploreStart, exploreIntent, moveExploreCamera, holdExploreCamera,
    goToExplore, frameExploreAll, homeExplore, exploreButton, exploreMarkAddress,
    exploreHelpLines, isExploreKey, isExploreMoveKey, isExploreFrameKey, isExploreHomeKey,
    stepExploreKey
} from '../js/explore.js';
import {
    createBuildCamera, buildCameraPosition, pitchRange, heightRange,
    MIN_PITCH, MAX_PITCH, CANVAS_PITCH, CAMERA_CLEARANCE, TARGET_LOW, TARGET_HIGH
} from '../js/build-camera.js';
import { buildHelpLines, reservedCommandKeys } from '../js/build-help.js';
import {
    createBuilderSettingsState, adjustBuilderSetting, builderExploreKey,
    EXPLORE_KEY_OPTION, builderSettingsEntry
} from '../js/builder-settings.js';
import { TOOL_KEY_POOL, SELECT_TOOL } from '../js/build-tools.js';
import {
    buildModeDrawing, buildModeTool, buildDraft, sessionWorld, canUndoBuild, BUILD_FROM_TITLE
} from '../js/build-mode.js';
import { environmentDocument, environmentText } from '../js/environment-file.js';
import { withPage } from './fixtures/page.js';
import { mounted, onCanvas, press, key, clear } from './fixtures/mount.js';

/** One of the package's own files as text, for the cases that read a rule off it. */
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const WORLD = 8192;

/** A build camera over a world of the suite's own size. */
const camera = () => createBuildCamera(WORLD);

/** The keys a frame reads, as the session holds them. */
const held = (...codes) => new Set(codes);

// --- The two states ----------------------------------------------------------

test('a state starts in build mode, and says which of the two it is in', () => {
    const state = createExploreState();
    assert.equal(exploring(state), false);
    assert.equal(builderState(state), BUILD_STATE);
    assert.deepEqual([...BUILDER_STATES], [BUILD_STATE, EXPLORE_STATE]);

    enterExplore(state, camera(), { size: WORLD });
    assert.equal(exploring(state), true);
    assert.equal(builderState(state), EXPLORE_STATE);
});

test('the build camera is taken aside on the way in and handed back exactly as it was', () => {
    const state = createExploreState();
    const build = { ...camera(), yaw: 37, pitch: 42, distance: 1234 };

    const opened = enterExplore(state, build, { size: WORLD });
    assert.notEqual(opened, build, 'explore looks through one of its own');

    // Whatever explore did to its own camera, the build camera is the same
    // object, unchanged.
    const moved = moveExploreCamera(opened, { forward: 1, scale: 1 }, 0.05);
    const back = leaveExplore(state, moved);
    assert.equal(back, build);
    assert.deepEqual(back, { ...camera(), yaw: 37, pitch: 42, distance: 1234 });
    assert.equal(exploring(state), false);
});

test('coming back to explore resumes where the person last looked, and a new world does not', () => {
    const state = createExploreState();
    const first = enterExplore(state, camera(), { size: WORLD });
    const looked = moveExploreCamera(first, { forward: 1, right: 1, scale: 1 }, 0.1);
    leaveExplore(state, looked);

    const again = enterExplore(state, camera(), { size: WORLD });
    assert.deepEqual(again.target, looked.target, 'the same world resumes the same view');
    leaveExplore(state, again);

    const other = enterExplore(state, createBuildCamera(4096), { size: 4096 });
    assert.notDeepEqual(other.target, looked.target, 'another world starts again');
});

test('leaving a state that was never entered answers null rather than a camera', () => {
    const state = createExploreState();
    assert.equal(leaveExplore(state), null);
    forgetExplore(state);
    assert.deepEqual(state, { on: false, camera: null, held: null, home: null, world: null });
});

// --- Where it starts ----------------------------------------------------------

test('explore opens at the world\'s start point, looking the way that point faces', () => {
    const ground = () => 100;
    const opened = exploreStart({ ...camera(), ...exploreLimits(WORLD) }, {
        start: { at: [600, -400], heading: 90 },
        ground,
        size: WORLD
    });

    const { position } = buildCameraPosition(opened);
    assert.ok(Math.hypot(position.x - 600, position.z - -400) < 1,
        `the view stands at the start point and it stood at ${position.x}, ${position.z}`);
    assert.ok(position.y >= 100, 'and above the ground under it');
    // A bearing of 90 is east, which in a right-handed world with +Y up is -X,
    // so what the view looks at is west of where it stands.
    assert.ok(opened.target.x < position.x, 'looking the way the point faces');
});

test('and at a view of the whole world where there is no start point', () => {
    const framed = exploreStart({ ...camera(), ...exploreLimits(WORLD) }, { size: WORLD });
    assert.deepEqual({ x: framed.target.x, z: framed.target.z }, { x: 0, z: 0 });
    assert.equal(framed.pitch, CANVAS_PITCH, 'square to the canvas');
    assert.equal(framed.yaw, 0);

    // And for a start point whose place is not a place.
    const broken = exploreStart({ ...camera(), ...exploreLimits(WORLD) }, {
        start: { at: [Number.NaN, 0], heading: 0 }, size: WORLD
    });
    assert.deepEqual(broken.target, framed.target, 'a start point that is not one frames the world');
});

test('Home goes back to where explore started, whatever has happened since', () => {
    const state = createExploreState();
    const opened = enterExplore(state, camera(), { size: WORLD });
    const wandered = moveExploreCamera(opened, { forward: 1, up: 1, scale: EXPLORE_FAST }, 0.1);
    assert.notDeepEqual(wandered.target, opened.target, 'it did wander');
    assert.deepEqual(homeExplore(state, wandered).target, opened.target);
});

// --- The limits ------------------------------------------------------------------

test('explore may look level and up, which a canvas holds the view back from', () => {
    const limits = exploreLimits(WORLD);
    assert.equal(pitchRange(limits).low, EXPLORE_PITCH_LOW);
    assert.equal(pitchRange(limits).high, EXPLORE_PITCH_HIGH);
    assert.ok(EXPLORE_PITCH_LOW < 0, 'past level, which is what looking up is');
    assert.ok(EXPLORE_PITCH_LOW < MIN_PITCH && EXPLORE_PITCH_HIGH <= MAX_PITCH,
        'wider below and no wider above: a canvas already looks nearly straight down');

    // And a camera carrying no range of its own reads exactly the constants
    // that were written into each clamp before there was a range, which is what
    // keeps every session the builder ever had moving as it always did.
    const build = camera();
    assert.deepEqual(pitchRange(build), { low: MIN_PITCH, high: MAX_PITCH });
    assert.deepEqual(heightRange(build), { low: TARGET_LOW, high: TARGET_HIGH });
});

test('and may leave the ground and stand outside the world, by a margin the world\'s own size gives', () => {
    const limits = exploreLimits(WORLD);
    assert.ok(limits.heightHigh > TARGET_HIGH, 'higher than a canvas takes the view');
    assert.equal(limits.reach, WORLD / 2 * (1 + EXPLORE_MARGIN));
    assert.ok(limits.reach > camera().reach, 'and further out than a canvas holds it');
    // A world of no width has no margin to give, and nothing in it goes
    // negative or infinite.
    for (const value of Object.values(exploreLimits(0))) assert.ok(Number.isFinite(value));
});

test('nobody gets lost: the camera is held above the ground where it stands', () => {
    const state = createExploreState();
    const opened = enterExplore(state, camera(), { size: WORLD });
    // A view taken under a hill, which is what a fly down a slope comes to.
    const under = { ...opened, target: { x: 0, y: -500, z: 0 }, distance: 10 };
    const ground = () => 200;

    const stood = holdExploreCamera(under, ground);
    const { position } = buildCameraPosition(stood);
    assert.ok(position.y >= 200 + CAMERA_CLEARANCE - 0.001,
        `the camera stands clear of the ground and it stood at ${position.y}`);
    // The angles are untouched: a limit on where the camera is, not on what it
    // is looking along.
    assert.equal(stood.pitch, under.pitch);
    assert.equal(stood.yaw, under.yaw);
    // Nothing collides, falls or is pushed: a camera already clear is the same
    // camera, not a copy of one.
    assert.equal(holdExploreCamera(stood, () => -10000), stood);
    assert.equal(holdExploreCamera(stood, null), stood, 'and with no ground to read, nothing happens');
});

// --- The controls -----------------------------------------------------------------

test('every row of the table moves the camera the way it says', () => {
    const state = createExploreState();
    const opened = enterExplore(state, camera(), { size: WORLD });
    // Standing square to the world, so forward is -z and right is +x.
    const flat = { ...opened, yaw: 0, pitch: 0 };

    const forward = moveExploreCamera(flat, exploreIntent(held('KeyW')), 0.1);
    assert.ok(forward.target.z < flat.target.z, 'W goes the way the camera faces');
    const back = moveExploreCamera(flat, exploreIntent(held('KeyS')), 0.1);
    assert.ok(back.target.z > flat.target.z, 'and S the other way');
    const right = moveExploreCamera(flat, exploreIntent(held('KeyD')), 0.1);
    assert.ok(right.target.x > flat.target.x, 'D goes right across the screen');
    const left = moveExploreCamera(flat, exploreIntent(held('KeyA')), 0.1);
    assert.ok(left.target.x < flat.target.x, 'and A left');

    const up = moveExploreCamera(flat, exploreIntent(held('PageUp')), 0.1);
    assert.ok(up.target.y > flat.target.y, 'Page Up goes up');
    const down = moveExploreCamera(flat, exploreIntent(held('PageDown')), 0.1);
    assert.ok(down.target.y < flat.target.y, 'and Page Down down');

    // The arrows are the same four keys read again, as the builder's own move
    // set reads them.
    for (const [letter, arrow] of [['KeyW', 'ArrowUp'], ['KeyA', 'ArrowLeft'], ['KeyS', 'ArrowDown'], ['KeyD', 'ArrowRight']]) {
        assert.deepEqual(
            moveExploreCamera(flat, exploreIntent(held(arrow)), 0.1),
            moveExploreCamera(flat, exploreIntent(held(letter)), 0.1),
            `${arrow} is ${letter}`
        );
    }

    // Opposite keys held together cancel, and nothing held moves nothing.
    assert.equal(moveExploreCamera(flat, exploreIntent(held('KeyW', 'KeyS')), 0.1), flat);
    assert.equal(moveExploreCamera(flat, exploreIntent(held()), 0.1), flat);
    assert.equal(moveExploreCamera(flat, exploreIntent(held('KeyW')), 0), flat, 'and no time passing moves nothing');
});

test('Shift moves faster, Alt slower, and the two together cancel', () => {
    const state = createExploreState();
    const flat = { ...enterExplore(state, camera(), { size: WORLD }), yaw: 0, pitch: 0 };
    const travelled = (over) => {
        const moved = moveExploreCamera(flat, exploreIntent(held('KeyW'), over), 0.02);
        return Math.abs(moved.target.z - flat.target.z);
    };

    const plain = travelled({});
    assert.ok(travelled({ shift: true }) > plain, 'Shift goes further in the same time');
    assert.ok(travelled({ alt: true }) < plain, 'and Alt less far');
    assert.ok(Math.abs(travelled({ shift: true, alt: true }) - plain) < 1e-9, 'both held is neither');
    assert.deepEqual(
        [exploreIntent(held(), { shift: true }).scale, exploreIntent(held(), { alt: true }).scale],
        [EXPLORE_FAST, EXPLORE_SLOW]
    );
});

test('a double click goes to what was clicked, and to bare ground where it clicked none', () => {
    const state = createExploreState();
    const opened = enterExplore(state, camera(), { size: WORLD });

    const framed = goToExplore(opened, { bounds: { minX: 100, maxX: 300, minZ: -50, maxZ: 150 } });
    assert.deepEqual({ x: framed.target.x, z: framed.target.z }, { x: 200, z: 50 }, 'turned about the middle of it');
    assert.ok(framed.distance < opened.distance, 'and stood near enough to see it');

    const aimed = goToExplore(opened, { point: { x: -700, y: 120, z: 400 } });
    assert.ok(Math.abs(aimed.target.x - -700) < 1 && Math.abs(aimed.target.z - 400) < 1,
        'a click on bare ground takes the view there');

    assert.equal(goToExplore(opened, {}), opened, 'and a click on nothing at all moves nothing');
});

test('the whole world is framed, which is what F over nothing does', () => {
    const state = createExploreState();
    const opened = enterExplore(state, camera(), { size: WORLD });
    const close = { ...opened, distance: opened.nearest, target: { x: 900, y: 0, z: 900 } };
    const framed = frameExploreAll(close);
    assert.deepEqual({ x: framed.target.x, z: framed.target.z }, { x: 0, z: 0 });
    assert.ok(framed.distance > close.distance);
});

// --- The key --------------------------------------------------------------------

test('the key is one of the three letters a canvas reads for nothing', () => {
    assert.equal(EXPLORE_KEY, 'KeyV');
    for (const code of ['KeyV', 'KeyY', 'KeyZ']) {
        assert.equal(TOOL_KEY_POOL.includes(code), false, `${code} is no tool's key, and none it may be moved onto`);
        assert.equal(EXPLORE_KEY_POOL.includes(code), true);
    }
    // And the pool the row steps through is those three and every key a tool's
    // row steps through, so the row always has somewhere to go.
    assert.deepEqual([...EXPLORE_KEY_POOL], ['KeyV', 'KeyY', 'KeyZ', ...TOOL_KEY_POOL]);
    assert.equal(isExploreKey('KeyV'), true);
    assert.equal(isExploreKey('KeyQ'), false);
    assert.equal(isExploreKey('KeyQ', 'KeyQ'), true, 'and wherever it was moved to');
    assert.equal(isExploreKey(null), false);
});

test('the row steps past a key a tool holds, and leaves it where it was with nothing free', () => {
    assert.equal(stepExploreKey('KeyV', 1), 'KeyY');
    assert.equal(stepExploreKey('KeyY', -1), 'KeyV');
    assert.equal(stepExploreKey('KeyY', 1, { reserved: ['KeyZ'] }), 'KeyB', 'a taken key is passed over');
    assert.equal(stepExploreKey('KeyV', 1, { reserved: EXPLORE_KEY_POOL.filter(code => code !== 'KeyV') }), 'KeyV',
        'and with nothing free the row stays where it is rather than looping');
    assert.equal(stepExploreKey(null, 1), 'KeyY', 'a row holding nothing reads as the key it shipped on');
});

test('the key has a row on the builder\'s settings, under VIEW, and the list says where it stands', () => {
    const state = createBuilderSettingsState();
    assert.equal(builderExploreKey(state), EXPLORE_KEY);
    assert.equal(builderSettingsEntry(state, EXPLORE_KEY_OPTION).label, 'EXPLORE KEY');

    adjustBuilderSetting(state, EXPLORE_KEY_OPTION, 1);
    assert.equal(builderExploreKey(state), 'KeyY');
    // And the control list says the key it is on now rather than the one it
    // shipped on - the same arrangement a tool's row is under.
    const line = buildHelpLines({ explore: builderExploreKey(state) }).find(row => row.id === 'explore');
    assert.equal(line.input, 'Y');
    assert.equal(line.action, 'Explore, With the Tools Away');

    // A stored value this version has never heard of reads as the key it
    // shipped on rather than as nothing at all.
    assert.equal(builderExploreKey({ values: { [EXPLORE_KEY_OPTION]: 'KeyNonsense' } }), EXPLORE_KEY);
});

test('a scheme never takes the key explore is on', () => {
    assert.equal(reservedCommandKeys().includes(EXPLORE_KEY), true);
    assert.equal(reservedCommandKeys({ explore: 'KeyY' }).includes('KeyY'), true);
});

test('every key explore reads is one build mode reads for the same thing, or for nothing at all', () => {
    // The rule: a key never does one thing in build mode and another in
    // explore, and a key build mode gives a tool does nothing in explore. `F`
    // frames in both and `Home` is the starting view in both; `W/A/S/D` and the
    // arrows move the view in both; the two page keys are nobody's in build
    // mode; and the switch is on a letter no tool holds.
    const tools = new Set(TOOL_KEY_POOL);
    const moves = new Set([...Object.values(EXPLORE_WALK_KEYS).flat(), ...Object.values(EXPLORE_LIFT_KEYS).flat()]);
    for (const code of moves) {
        assert.equal(tools.has(code), false, `${code} is a tool's key and explore must not read it`);
    }
    assert.equal(isExploreMoveKey('KeyW'), true);
    assert.equal(isExploreMoveKey('PageUp'), true);
    assert.equal(isExploreMoveKey('KeyQ'), false, 'Select\'s key does nothing in explore');
    assert.equal(isExploreMoveKey('KeyE'), false, 'nor Erase\'s');
    assert.equal(isExploreMoveKey('KeyR'), false, 'nor Runway\'s');
    assert.equal(isExploreMoveKey(null), false);
    assert.equal(isExploreFrameKey('KeyF'), true, 'F frames in build mode too');
    assert.equal(isExploreHomeKey('Home'), true, 'and Home is the starting view in both');
    assert.deepEqual([...EXPLORE_KEYS], [...new Set(EXPLORE_KEYS)].sort(), 'each key once, sorted');
});

// --- The button -------------------------------------------------------------------

test('the button says which state it would take you to, in all four of its readings at once', () => {
    const state = createExploreState();
    const building = exploreButton(state);
    assert.deepEqual(
        { state: building.state, label: building.label, mark: building.mark, pressed: building.pressed },
        { state: BUILD_STATE, label: 'EXPLORE', mark: EXPLORE_MARK, pressed: false }
    );
    assert.ok(building.title.length > 0, 'and a title that says what it does');

    enterExplore(state, camera(), { size: WORLD });
    const roaming = exploreButton(state);
    assert.deepEqual(
        { state: roaming.state, label: roaming.label, mark: roaming.mark, pressed: roaming.pressed },
        { state: EXPLORE_STATE, label: 'BUILD', mark: BUILD_MARK, pressed: true }
    );
    assert.notEqual(roaming.title, building.title);
    assert.equal(exploreButton(state, 'KeyY').key, 'KeyY', 'and it carries whichever key the switch is on');
});

test('the two pictures are inline SVG, so the package\'s file list does not change', () => {
    for (const mark of [EXPLORE_MARK, BUILD_MARK]) {
        assert.match(mark, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
        assert.match(mark, /stroke="currentColor"/, 'drawn in whatever colour the button is');
        const address = exploreMarkAddress(mark);
        assert.match(address, /^data:image\/svg\+xml,/, 'nothing is fetched and nothing is served');
        for (const character of ['<', '>', '"', '#']) {
            assert.equal(address.includes(character), false, `${character} is escaped, not left to be read as structure`);
        }
    }
    assert.equal(exploreMarkAddress(null), 'data:image/svg+xml,');
});

// --- The controls, written down ------------------------------------------------------

test('every control explore has is a line, and docs/explore.md carries every one of them', () => {
    const page = read('docs/explore.md');
    const lines = exploreHelpLines();
    assert.equal(lines.length, EXPLORE_CONTROLS.length);

    for (const line of lines) {
        assert.ok(line.input && line.action, `${line.id} has both halves`);
        assert.equal(line.text, `${line.input} - ${line.action}`);
        assert.ok(page.includes(`| \`${line.input}\` | ${line.action} |`),
            `docs/explore.md does not carry: | \`${line.input}\` | ${line.action} |`);
    }

    // And the one row a person may move says the key it is on now.
    const moved = exploreHelpLines('KeyY').find(line => line.id === 'build');
    assert.equal(moved.input, 'Y');
});

// --- Through a mounted builder ----------------------------------------------------------

test('entering explore takes every build surface off the screen, and leaving puts each back', () => {
    withPage((shim) => {
        const { handle, container } = onCanvas(shim);
        const shown = () => ({
            palette: container.byId('build-palette').style.display,
            dock: container.byId('build-dock').style.display,
            help: container.byId('build-help').style.display,
            overlay: container.byId('build-overlay').style.display,
            explore: container.byId('build-explore').style.display
        });

        const building = shown();
        assert.notEqual(building.palette, 'none', 'the tools are out while building');
        assert.equal(building.explore, 'block', 'and so is the button');

        assert.equal(handle.explore.enter(), true);
        const roaming = shown();
        for (const surface of ['palette', 'dock', 'help', 'overlay']) {
            assert.equal(roaming[surface], 'none', `${surface} is away while exploring`);
        }
        assert.equal(roaming.explore, 'block', 'the button is on the screen in both states');
        assert.equal(container.byId('build-explore-switch').getAttribute('aria-pressed'), 'true');

        assert.equal(handle.explore.leave(), true);
        assert.deepEqual(shown(), building, 'and every one of them back exactly as it was');
        clear();
    });
});

test('explore changes nothing: the world comes out byte for byte as it went in', () => {
    withPage((shim) => {
        const { handle, renderer } = onCanvas(shim);
        const view = handle.session;

        // A world with something built on it, and something picked.
        handle.session.builder.placements = [
            { type: 'object', config: { x: 100, z: 100, kind: 'tower' } },
            { type: 'object', config: { x: -200, z: 40, kind: 'tower' } }
        ];
        view.builder.selected = [0];
        // Written at a fixed moment, because the one thing that differs between
        // two writes of one world is the clock, and the clock is not explore's.
        const saved = () => environmentText(environmentDocument(sessionWorld(view.builder), {
            name: 'before', savedAt: '2026-12-27T00:00:00.000Z'
        }));
        const before = saved();
        const tool = buildModeTool(view.builder);
        const draft = buildDraft(view.builder);
        const undoable = canUndoBuild(view.builder);

        handle.explore.enter();

        // Every control explore has, worked.
        for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'PageUp', 'PageDown', 'KeyF', 'Home']) {
            shim.win.fire('keydown', key(code));
            handle.update(0.05);
            shim.win.fire('keyup', key(code));
        }
        // And every one build mode answers to, which explore must not.
        for (const code of ['KeyQ', 'KeyE', 'KeyR', 'KeyB', 'Delete', 'KeyZ', 'KeyH', 'KeyO']) {
            shim.win.fire('keydown', key(code, { ctrlKey: code === 'KeyZ' }));
        }
        renderer.domElement.fire('pointerdown', press());
        renderer.domElement.fire('pointermove', press({ type: 'pointermove', clientX: 420, clientY: 260 }));
        renderer.domElement.fire('pointerup', press({ type: 'pointerup', clientX: 420, clientY: 260 }));
        renderer.domElement.fire('pointerdown', press({ detail: 2 }));
        renderer.domElement.fire('pointerup', press({ type: 'pointerup', detail: 2 }));
        renderer.domElement.fire('wheel', { deltaY: -120, deltaMode: 0, clientX: 300, clientY: 200, preventDefault() {} });

        handle.explore.leave();

        assert.equal(saved(), before, 'the saved file is the same to the byte');
        assert.equal(buildModeTool(view.builder), tool, 'the same tool');
        assert.deepEqual(view.builder.selected, [0], 'the same selection');
        assert.deepEqual(buildDraft(view.builder), draft, 'the same draft');
        assert.equal(canUndoBuild(view.builder), undoable, 'and nothing on the history');
        clear();
    });
});

test('the key and the button switch from either state, and the game is told which', () => {
    withPage((shim) => {
        const { handle, container } = onCanvas(shim);
        const said = [];
        handle.on('explored', (detail) => said.push(detail.state));

        // The key, from build mode.
        shim.win.fire('keydown', key(EXPLORE_KEY));
        assert.equal(handle.explore.on, true);
        assert.equal(handle.state, EXPLORE_STATE);
        // And from explore.
        shim.win.fire('keydown', key(EXPLORE_KEY));
        assert.equal(handle.explore.on, false);

        // The button, from both.
        const button = container.byId('build-explore-switch');
        button.fire('click', { detail: 1 });
        assert.equal(handle.explore.on, true);
        button.fire('click', { detail: 1 });
        assert.equal(handle.explore.on, false);

        assert.deepEqual(said, [EXPLORE_STATE, BUILD_STATE, EXPLORE_STATE, BUILD_STATE]);

        // Escape steps out of explore, as it steps out of everything else the
        // builder opens over the canvas, and leaves the builder open.
        handle.explore.enter();
        shim.win.fire('keydown', key('Escape'));
        assert.equal(handle.explore.on, false);
        assert.equal(buildModeDrawing(handle.session.builder), true, 'and the canvas is still open');

        // `Ctrl+V` is the canvas's paste and stays that way, so a modified
        // press of the switch's key is not the switch.
        shim.win.fire('keydown', key(EXPLORE_KEY, { ctrlKey: true }));
        assert.equal(handle.explore.on, false);
        clear();
    });
});

test('the key moved on the builder\'s settings is the key the button and the switch answer to', () => {
    withPage((shim) => {
        const { handle, container } = onCanvas(shim);
        adjustBuilderSetting(handle.session.builderSettings, EXPLORE_KEY_OPTION, 1);
        handle.session.applyBuilderSettings();
        handle.session.syncOverlays();

        shim.win.fire('keydown', key('KeyV'));
        assert.equal(handle.explore.on, false, 'the key it shipped on is nobody\'s now');
        shim.win.fire('keydown', key('KeyY'));
        assert.equal(handle.explore.on, true);
        assert.match(container.byId('build-explore-switch').title, /\(Y\)/, 'and the button says so');
        clear();
    });
});

test('a game that never calls explore sees no change at all', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        // The state machine is exactly what it was: a canvas open, Select live,
        // and the builder's own two screens the only ones there are.
        assert.equal(handle.explore.on, false);
        assert.equal(handle.state, BUILD_STATE);
        assert.equal(buildModeTool(handle.session.builder), SELECT_TOOL);
        // And the tool keys, the camera keys and the pointer all do what they
        // always did, which `test/builder.test.js` is what holds in full.
        shim.win.fire('keydown', key('KeyB'));
        assert.equal(buildModeTool(handle.session.builder), 'lasso');
        assert.equal(handle.explore.on, false);
        clear();
    });
});

test('a canvas opened is a world explore has never looked at', () => {
    withPage((shim) => {
        const { handle } = onCanvas(shim);
        handle.explore.enter();
        const looked = handle.session.explore.camera;
        assert.ok(looked, 'explore has a camera');

        // Opened the way a person opens one: out of the builder, back in onto
        // the picker, and a canvas started from there.
        handle.close();
        handle.open(BUILD_FROM_TITLE);
        handle.openCanvas('highlands');
        assert.equal(handle.explore.on, false, 'a new canvas is not explored');
        assert.equal(handle.session.explore.camera, null, 'and remembers no view of the world before it');
        clear();
    });
});

test('a drag in hand is let go of on the way into explore, rather than left half made', () => {
    withPage((shim) => {
        const { handle, renderer } = onCanvas(shim);
        const view = handle.session;

        // A press that starts a drag of the view, and then explore over it.
        renderer.domElement.fire('pointerdown', press({ button: 2, buttons: 2 }));
        renderer.domElement.fire('pointermove', press({ type: 'pointermove', button: 2, buttons: 2, clientX: 500 }));
        assert.ok(view.canvasDrag, 'a drag is in hand');

        handle.explore.enter();
        assert.equal(view.canvasDrag, null, 'and it was let go of where it was');
        assert.equal(view.marquee, null);
        assert.equal(view.startTurning, null);
        assert.equal(view.buildKeys.size, 0, 'with the keys it was holding let go too');
        clear();
    });
});

test('explore is offered and never imposed: the builder puts up the button and nothing else', () => {
    // The whole of what the package does by itself is draw one button on the
    // canvas's own chrome. Nothing in the builder opens explore on a game's
    // behalf, which is what lets a game with its own way of leaving build mode
    // go on using it.
    const sources = [
        'js/view/canvas.js', 'js/view/pointer.js', 'js/view/screen.js',
        'js/view/panels.js', 'js/view/dock.js', 'js/view/files.js', 'js/build-mode.js'
    ];
    for (const path of sources) {
        assert.equal(/\benterExplore(Mode)?\(/.test(read(path)), false,
            `${path} opens explore for a game rather than leaving it to one`);
    }
    // The two that do, and both are a person pressing something: the key, and
    // the button's own click.
    assert.match(read('js/view/keys.js'), /view\.enterExplore\(\)/, 'the key a person presses');
    assert.match(read('js/view/explore.js'), /toggleExploreMode\(view\)/, 'and the button a person presses');
});