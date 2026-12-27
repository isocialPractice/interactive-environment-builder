/**
 * What a game's own tool is handed, and what it may do with it.
 *
 * Three rules, each the reason this module exists at all: a change outside a
 * step is refused, a handler that throws is caught, and a step is one step
 * however much it changed. Below them, the two shapes a tool comes in - made of
 * data, or written by hand - each driven from a press to a saved file and back.
 *
 * Every tool here is a placeholder and none of them is a plane, a vehicle or a
 * flight: a thing, a spot, a post. That is deliberate. The feature was asked
 * for by way of the simulator's own vehicle tile, and the one thing that must
 * not be true of it is that it only works for that shape.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, liveTool, buildModeTool,
    committedPlacements, acceptDraft, buildDraft, draftPending, undoBuild, redoBuild, buildHistoryDepth,
    sessionWorld, addSessionTool, removeSessionTool, sessionTools, eraseSelected, selectPlacement,
    setSelection, fileStatus, toolStartValues, BUILD_FROM_TITLE
} from '../js/build-mode.js';
import {
    toolContext, hostStep, hostStepOpen, runHostHandler, askHostHandler, TOOL_STOPPED, TOOL_STOPPED_EVENT,
    chooseHostCard, hostCardChosen, insertHostCard, setHostConfig
} from '../js/host-tools.js';
import { toolSet, ToolRefused, defineTool } from '../js/custom-tools.js';
import { SELECT_TOOL } from '../js/build-tools.js';
import { mode } from '../js/mode-types.js';
import { scalar } from '../js/environment/elements.js';
import { environmentDocument, readEnvironmentDocument, environmentText } from '../js/environment-file.js';
import { dockContent, DOCK_HOST, hostActionId, hostAction } from '../js/build-panel.js';
import { HOST_FIELD, hostDataOf, hostPlacements } from '../js/host-data.js';

// --- Two placeholder tools, one of each shape ----------------------------------------

/**
 * A thing standing on the ground, as a card's recipe makes one: `{ parts }`,
 * each part a shape with a size, a place and a colour - which is the recipe the
 * file already carries for every object standing on a built world. A colour is
 * a number here, as the file writes one.
 */
const THING = { parts: [{ shape: 'box', size: [1, 2, 1], at: [0, 1, 0], color: 0xb4b4b4 }] };

/** Made of data: two cards and a value the world holds. */
const dataTool = defineTool({
    id: 'demo:thing',
    label: 'INSERT THING',
    key: 'Digit4',
    sections: [
        {
            id: 'thing',
            mode: mode('insert', 'asset', 'demo:thing'),
            heading: 'SELECT A THING',
            cards: [
                { id: 'tall', label: 'TALL', recipe: THING, host: { kind: 'tall' } },
                { id: 'short', label: 'SHORT', recipe: THING }
            ],
            ranges: { height: scalar(1, 9, 3) }
        },
        { id: 'spot', mode: mode('insert', 'config', 'demo:spot'), heading: 'THE SPOT' }
    ]
});

/** Written by hand: a press that puts two things down in one step. */
const handTool = defineTool({
    id: 'demo:pair',
    label: 'PAIR',
    key: 'Digit5',
    handlers: {
        press(context) {
            context.step('pair', () => {
                context.add({ type: 'object', prefab: 'demo:a', recipe: THING, config: { at: [10, 10], heading: 0, scale: 1 } });
                context.add({ type: 'object', prefab: 'demo:b', recipe: THING, config: { at: [20, 20], heading: 0, scale: 1 } });
                context.set({ pairs: 1 });
            });
            return true;
        },
        panel: () => ({ ranges: { gap: scalar(1, 9, 4) }, status: 'Press the ground.' })
    }
});

const TOOLS = toolSet({ tools: [dataTool, handTool] });

/** A canvas with these two tools on its palette, opened the way the builder opens one. */
function onCanvas(tools = TOOLS) {
    const state = createBuildState({ tools });
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, 'highlands');
    return state;
}

/** A context for the live tool, with the three the view layer fills in left out. */
const contextFor = (state, extra = {}) => toolContext(state, liveTool(state), { size: 4096, ...extra });

// --- Rule 1: a change outside a step is refused ----------------------------------------

test('a change made outside a step is refused, and every one of the four is', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');
    const context = contextFor(state);

    assert.equal(hostStepOpen(state), false);
    for (const [what, change] of [
        ['add', () => context.add({ type: 'object', prefab: 'x', recipe: THING, config: { at: [0, 0] } })],
        ['change', () => context.change(0, { config: { heading: 90 } })],
        ['remove', () => context.remove(0)],
        ['set', () => context.set({ anything: true })]
    ]) {
        assert.throws(change, (error) => {
            assert.ok(error instanceof ToolRefused, `${what} threw a ${error?.name}`);
            assert.equal(error.field, 'step');
            assert.match(error.message, /outside a step/);
            return true;
        }, `${what} was allowed outside a step`);
    }
    assert.deepEqual(committedPlacements(state), [], 'and nothing was changed');
});

test('a step inside a step is refused, so a tool cannot nest what undo cannot', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');
    const context = contextFor(state);
    assert.throws(() => context.step('one', () => context.step('two', () => {})), /a step is already open/);
    assert.equal(hostStepOpen(state), false, 'and the outer one is closed either way');
});

test('a step off a canvas, or under a question, is refused', () => {
    const bare = createBuildState({ tools: TOOLS });
    assert.throws(() => hostStep(bare, 'x', () => {}), /no canvas to change/);
    const state = onCanvas();
    assert.throws(() => hostStep(state, 'x', 'not a function'), /not a function/);
});

// --- Rule 3: a step is one step --------------------------------------------------------

test('whatever a handler does inside one step, undo puts all of it back at once', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');
    const before = buildHistoryDepth(state).past;

    assert.equal(runHostHandler(state, 'press', contextFor(state)), true);
    assert.equal(committedPlacements(state).length, 2, 'two placements, from one press');
    assert.deepEqual(hostDataOf(sessionWorld(state), 'demo'), { pairs: 1 }, 'and the world\'s own data with them');
    assert.equal(buildHistoryDepth(state).past, before + 1, 'and one step on the history');

    assert.equal(undoBuild(state), true);
    assert.deepEqual(committedPlacements(state), [], 'one step back takes the pair');
    assert.equal(hostDataOf(sessionWorld(state), 'demo'), null, 'and the data the step wrote');

    assert.equal(redoBuild(state), true);
    assert.equal(committedPlacements(state).length, 2, 'and one forward brings all of it');
    assert.deepEqual(hostDataOf(sessionWorld(state), 'demo'), { pairs: 1 });
});

test('a step that throws part way through is undone whole', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');
    const context = contextFor(state);

    assert.throws(() => context.step('half', () => {
        context.add({ type: 'object', prefab: 'demo:a', recipe: THING, config: { at: [0, 0], heading: 0, scale: 1 } });
        throw new Error('the tool\'s own mistake');
    }), /the tool's own mistake/);
    assert.deepEqual(committedPlacements(state), [], 'nothing of the half-done step is left');
    assert.equal(hostStepOpen(state), false);
});

// --- Rule 2: a handler that throws is caught ---------------------------------------------

test('a handler that throws costs its own gesture and nothing else', () => {
    const broken = defineTool({
        id: 'demo:broken',
        label: 'BROKEN',
        handlers: {
            press(context) {
                context.step('broken', () => {
                    context.add({ type: 'object', prefab: 'demo:x', recipe: THING, config: { at: [0, 0], heading: 0, scale: 1 } });
                    throw new TypeError('undefined is not a function');
                });
            }
        }
    });
    const state = onCanvas(toolSet({ tools: [dataTool, handTool, broken] }));

    // Something built before the tool was ever pressed, so the case can say
    // what was and was not lost.
    chooseBuildTool(state, 'demo:pair');
    runHostHandler(state, 'press', contextFor(state));
    const built = committedPlacements(state);
    assert.equal(built.length, 2);

    chooseBuildTool(state, 'demo:broken');
    const told = [];
    assert.equal(runHostHandler(state, 'press', contextFor(state), { emit: (name, detail) => told.push([name, detail]) }),
        false, 'the press was not taken');

    assert.deepEqual(committedPlacements(state), built, 'the world is exactly as the press found it');
    assert.equal(liveTool(state), SELECT_TOOL, 'Select is live again');
    assert.equal(draftPending(state), false, 'and nothing is in hand');
    assert.equal(fileStatus(state).text, TOOL_STOPPED, 'the line says the tool stopped');

    assert.equal(told.length, 1, 'and the game is told, once');
    const [name, detail] = told[0];
    assert.equal(name, TOOL_STOPPED_EVENT);
    assert.equal(detail.tool, 'demo:broken');
    assert.equal(detail.handler, 'press');
    assert.ok(detail.error instanceof TypeError, 'with the error itself, for the game\'s own logging');
});

test('the tool that threw is still on the palette, and is pressed again', () => {
    let throws = true;
    const sometimes = defineTool({
        id: 'demo:sometimes',
        label: 'SOMETIMES',
        handlers: {
            press(context) {
                if (throws) throw new Error('not this time');
                context.step('once', () => context.add({
                    type: 'object', prefab: 'demo:x', recipe: THING, config: { at: [1, 1], heading: 0, scale: 1 }
                }));
                return true;
            }
        }
    });
    const state = onCanvas(toolSet({ tools: [sometimes] }));

    chooseBuildTool(state, 'demo:sometimes');
    runHostHandler(state, 'press', contextFor(state));
    assert.equal(liveTool(state), SELECT_TOOL);
    assert.equal(sessionTools(state).isTool('demo:sometimes'), true, 'the tool is where it was');

    throws = false;
    assert.equal(chooseBuildTool(state, 'demo:sometimes'), true, 'and can be chosen again');
    assert.equal(runHostHandler(state, 'press', contextFor(state)), true);
    assert.equal(committedPlacements(state).length, 1);
});

// --- What the context reads ------------------------------------------------------------

test('the context reads the session as it stands, not as it stood when it was made', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');
    const context = contextFor(state);

    assert.deepEqual(context.world.placements, []);
    assert.equal(context.world.environment, 'highlands');
    assert.equal(context.world.size, 4096);
    assert.equal(context.id, 'demo:pair');
    assert.equal(context.host, 'demo', 'the name its data is filed under is the half before the colon');
    assert.ok(Object.isFrozen(context), 'and a tool cannot rewrite what it was handed');

    context.step('one', () => context.add({
        type: 'object', prefab: 'demo:a', recipe: THING, config: { at: [5, 5], heading: 0, scale: 1 }
    }));
    assert.equal(context.world.placements.length, 1, 'the same context now reads the placement it added');
});

test('the context reads the selection, and a tool clips itself to it', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');
    const context = contextFor(state);

    assert.equal(context.selection.region, null);
    assert.equal(context.selection.holds(0, 0), true, 'with no selection, everywhere is inside it');

    setSelection(state, { kind: 'disc', x: 0, z: 0, radius: 100 });
    assert.equal(context.selection.holds(0, 0), true);
    assert.equal(context.selection.holds(400, 400), false, 'and outside the region it is outside');
});

test('a tool\'s panel values are kept where every tool\'s are', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');
    const context = contextFor(state);

    assert.deepEqual(context.panel.values, {});
    context.panel.set({ gap: 6 });
    assert.deepEqual(context.panel.values, { gap: 6 });
    assert.deepEqual(toolStartValues(state, 'demo:pair'), { gap: 6 }, 'in the session\'s own tool values');
    assert.throws(() => context.panel.set('six'), /not a set of values/);
});

test('a panel handler\'s answer is what it returned, and a press handler\'s is not', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');
    const asked = askHostHandler(state, 'panel', contextFor(state));
    assert.equal(asked.took, true);
    assert.deepEqual(Object.keys(asked.answer), ['ranges', 'status']);

    const pressed = askHostHandler(state, 'press', contextFor(state));
    assert.equal(pressed.took, true);
    assert.equal(pressed.answer, null, 'a press that returned true answers with nothing');
});

// --- A tool made of data, placed and saved ------------------------------------------------

test('a card armed, placed at a click, and the thing it placed is a placement like any other', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:thing');

    assert.equal(hostCardChosen(state, 'demo:thing', 'thing'), null, 'nothing is armed until a card is pressed');
    assert.equal(insertHostCard(state, { x: 0, z: 0 }), false, 'and a click with nothing armed places nothing');

    assert.equal(chooseHostCard(state, 'tall'), true);
    assert.equal(hostCardChosen(state, 'demo:thing', 'thing'), 'tall');
    assert.equal(chooseHostCard(state, 'nothing'), false, 'and a card it has not got is not armed');

    assert.equal(insertHostCard(state, { x: 120, z: -40 }, 90, { size: 4096 }), true);
    const draft = buildDraft(state);
    assert.equal(draft.type, 'object', 'a card places an object, which the file already knows');
    assert.deepEqual(draft.config.at, [120, -40]);
    assert.equal(draft.config.heading, 90);
    assert.deepEqual(hostDataOf(draft, 'demo'), { kind: 'tall' }, 'with the card\'s own data on it, by D10');

    // A second click moves what is in hand rather than placing another.
    assert.equal(insertHostCard(state, { x: 200, z: 0 }, 90, { size: 4096 }), true);
    assert.deepEqual(buildDraft(state).config.at, [200, 0]);
    assert.equal(committedPlacements(state).length, 0, 'and nothing is committed until it is accepted');

    assert.ok(acceptDraft(state), 'and accepting it commits it');
    assert.equal(committedPlacements(state).length, 1);
});

test('a card pressed with the thing it placed in hand swaps it where it stands', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:thing');
    chooseHostCard(state, 'tall');
    insertHostCard(state, { x: 60, z: 60 }, 30, { size: 4096 });

    assert.equal(chooseHostCard(state, 'short'), true);
    const draft = buildDraft(state);
    assert.equal(draft.prefab, 'short', 'the new card, where the old one stood');
    assert.deepEqual(draft.config.at, [60, 60]);
    assert.equal(draft.config.heading, 30);
    assert.equal(hostDataOf(draft, 'demo'), null, 'and a card with no data of its own carries none');
});

test('a card may say for itself what it places, and places that', () => {
    const own = defineTool({
        id: 'demo:own',
        label: 'OWN',
        sections: [{
            id: 'own',
            mode: mode('insert', 'asset', 'demo:own'),
            cards: [{ id: 'pair', label: 'PAIR' }],
            places: ({ card, at, heading }) => ({
                type: 'object', prefab: `demo:${card.id}`, recipe: THING,
                config: { at: [...at], heading, scale: 2 }
            })
        }]
    });
    const state = onCanvas(toolSet({ tools: [own] }));
    chooseBuildTool(state, 'demo:own');
    chooseHostCard(state, 'pair');
    assert.equal(insertHostCard(state, { x: 1, z: 2 }, 10, { size: 4096 }), true);
    assert.equal(buildDraft(state).config.scale, 2, 'the card\'s own answer, and not the default one');

    // A `places` that answers with nothing places nothing, rather than throwing.
    const none = toolSet({ tools: [defineTool({ ...own, id: 'demo:none', sections: [{ ...own.sections[0], places: () => null }] })] });
    const empty = onCanvas(none);
    chooseBuildTool(empty, 'demo:none');
    chooseHostCard(empty, 'pair');
    assert.equal(insertHostCard(empty, { x: 1, z: 2 }, 0, { size: 4096 }), false);
});

test('a tool whose only work is a value the world holds writes it, and a second write moves it', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:thing');

    assert.equal(setHostConfig(state, 'spot', { at: [10, 20] }), true);
    assert.deepEqual(hostDataOf(sessionWorld(state), 'demo'), { spot: { at: [10, 20] } });

    assert.equal(setHostConfig(state, 'spot', { at: [30, 40] }), true);
    assert.deepEqual(hostDataOf(sessionWorld(state), 'demo'), { spot: { at: [30, 40] } },
        'one of it, so the second write moves it');

    assert.equal(setHostConfig(state, 'spot', null), true);
    assert.equal(hostDataOf(sessionWorld(state), 'demo'), null, 'and it can be cleared');
    assert.equal(undoBuild(state), true);
    assert.deepEqual(hostDataOf(sessionWorld(state), 'demo'), { spot: { at: [30, 40] } }, 'each write its own step');
});

test('what a data tool placed is picked up, erased, undone, saved and read back', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:thing');
    chooseHostCard(state, 'tall');
    insertHostCard(state, { x: 100, z: 100 }, 0, { size: 4096 });
    assert.ok(acceptDraft(state));
    setHostConfig(state, 'spot', { at: [1, 2] });

    // Saved, and read back as the world it was.
    const document = environmentDocument(sessionWorld(state), { name: 'Sample Valley' });
    assert.equal(document.version, 2, 'a world carrying a game\'s own data is written as the newer version');
    const read = readEnvironmentDocument(environmentText(document));
    assert.deepEqual(read.problems, []);
    assert.equal(read.ok, true);
    assert.deepEqual(hostDataOf(read.world, 'demo'), { spot: { at: [1, 2] } });
    assert.deepEqual(hostPlacements(read.world, 'demo').map(found => found.data), [{ kind: 'tall' }]);

    // Picked up with Select, and erased, as any placement is.
    chooseBuildTool(state, SELECT_TOOL);
    assert.ok(selectPlacement(state, 0));
    assert.equal(eraseSelected(state), 1);
    assert.deepEqual(committedPlacements(state), []);
    assert.equal(undoBuild(state), true);
    assert.equal(committedPlacements(state).length, 1, 'and comes back with one step');
});

// --- A tool added after the mount, and one taken away -----------------------------------

test('a tool added after the mount joins the list, and one taken away while chosen leaves Select live', () => {
    const state = onCanvas(toolSet({}));
    assert.equal(sessionTools(state).isTool('demo:thing'), false);

    assert.equal(addSessionTool(state, dataTool), true);
    assert.equal(sessionTools(state).isTool('demo:thing'), true);
    assert.equal(chooseBuildTool(state, 'demo:thing'), true);
    assert.equal(buildModeTool(state), 'demo:thing');

    assert.equal(removeSessionTool(state, 'demo:thing'), true);
    assert.equal(sessionTools(state).isTool('demo:thing'), false);
    assert.equal(liveTool(state), SELECT_TOOL, 'a canvas is never left live on a tool that is not there');
    assert.equal(removeSessionTool(state, 'demo:thing'), false, 'and taking it away twice is not a change');
});

test('a world holding what a left-out tool made still draws it and still saves it', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:thing');
    chooseHostCard(state, 'tall');
    insertHostCard(state, { x: 0, z: 0 }, 0, { size: 4096 });
    acceptDraft(state);
    const built = sessionWorld(state);

    // The same world opened by a mount that defines no tool at all.
    const plain = createBuildState({ tools: toolSet({}) });
    openBuildMode(plain, BUILD_FROM_TITLE);
    beginCanvas(plain, built.environment, built.placements, built.world ?? []);
    assert.equal(committedPlacements(plain).length, 1, 'the thing is on the canvas');
    assert.deepEqual(hostDataOf(committedPlacements(plain)[0], 'demo'), { kind: 'tall' },
        'with its data, which this mount knows nothing about');

    const document = environmentDocument(sessionWorld(plain), {});
    assert.deepEqual(hostPlacements(readEnvironmentDocument(environmentText(document)).world, 'demo')
        .map(found => found.data), [{ kind: 'tall' }], 'and is written back untouched');
});

// --- And a tool that is none of the shapes above -------------------------------------------

test('a tool whose only handler is a panel, one with three sections, and one that only sets a value', () => {
    const readout = defineTool({
        id: 'demo:readout',
        label: 'READOUT',
        handlers: { panel: (context) => ({ status: `${context.world.placements.length} things` }) }
    });
    const three = defineTool({
        id: 'demo:three',
        label: 'THREE',
        sections: [
            { id: 'a', mode: mode('insert', 'asset', 'demo:a'), cards: [{ id: 'one' }] },
            { id: 'b', mode: mode('insert', 'config', 'demo:b') },
            { id: 'c', mode: mode('save', 'data', 'file') }
        ]
    });
    const valued = defineTool({
        id: 'demo:valued',
        label: 'VALUED',
        handlers: {
            press(context) {
                context.step('value', () => context.set({ pressed: true }));
                return true;
            }
        }
    });
    const state = onCanvas(toolSet({ tools: [readout, three, valued] }));

    chooseBuildTool(state, 'demo:readout');
    assert.deepEqual(askHostHandler(state, 'panel', contextFor(state)).answer, { status: '0 things' });
    assert.equal(sessionTools(state).sections('demo:readout').length, 0, 'and it declares no section at all');

    assert.deepEqual(sessionTools(state).sections('demo:three').map(section => section.mode.kind),
        ['asset', 'config', 'data']);

    chooseBuildTool(state, 'demo:valued');
    assert.equal(runHostHandler(state, 'press', contextFor(state)), true);
    assert.deepEqual(hostDataOf(sessionWorld(state), 'demo'), { pressed: true });
    assert.deepEqual(committedPlacements(state), [], 'and it placed nothing, because it places nothing');
});

test('a tool with no name to file data under cannot set any', () => {
    // An id with no colon has no host half, and `set` says so rather than
    // filing a game's data under a name that is really a tool's.
    const plain = defineTool({
        id: 'thing',
        label: 'THING',
        handlers: { press: (context) => { context.step('x', () => context.set({ a: 1 })); return true; } }
    });
    const state = onCanvas(toolSet({ tools: [plain] }));
    chooseBuildTool(state, 'thing');
    const context = contextFor(state);
    assert.equal(context.host, 'thing', 'a plain id is its own name');
    assert.equal(runHostHandler(state, 'press', contextFor(state)), true, 'so a plain id can still file data');
    assert.deepEqual(hostDataOf(sessionWorld(state), 'thing'), { a: 1 });
    assert.equal(HOST_FIELD, 'host');
});

// --- The panel a host's tool is drawn in --------------------------------------------

test('a host tool\'s panel is its sections, its cards and its rows, drawn by the builder', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:thing');

    const shown = dockContent(state, {});
    assert.equal(shown.kind, DOCK_HOST);
    assert.equal(shown.heading, 'INSERT THING', 'headed by the tool\'s own');
    assert.deepEqual(shown.sections.map(section => section.heading), ['SELECT A THING', 'THE SPOT']);
    assert.deepEqual(shown.sections[0].shapes[0].tools.map(card => card.id), ['tall', 'short']);
    assert.deepEqual(shown.sections[0].rows.map(row => row.name), ['height'],
        'and the rows it declared, drawn from the panel primitives like any other');
    assert.deepEqual(shown.actions, [], 'with nothing in hand, nothing is pinned to settle');

    // A row that has never been touched reads the range's own default rather
    // than nothing: a row drawn over a value that is not there is the one way a
    // host's panel could take the dock down with it.
    assert.equal(shown.sections[0].rows[0].value, 3);
    assert.ok(shown.sections[0].rows[0].valueLabel, 'and it reads out as something');

    // A card armed and placed pins the accept and the cancel, as every tool's
    // draft does.
    chooseHostCard(state, 'tall');
    insertHostCard(state, { x: 0, z: 0 }, 0, { size: 4096 });
    assert.deepEqual(dockContent(state, {}).actions.map(action => action.id), ['accept', 'cancel']);
});

test('a panel handler\'s rows are drawn, and its line said, where the view hands them in', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:pair');

    const asked = askHostHandler(state, 'panel', contextFor(state)).answer;
    const shown = dockContent(state, { hostPanel: asked });
    assert.equal(shown.kind, DOCK_HOST);
    assert.deepEqual(shown.rows.map(row => row.name), ['gap']);
    assert.equal(shown.rows[0].value, 4, 'read off the range the handler declared');
    assert.deepEqual(shown.status, { text: 'Press the ground.' });

    // And a tool with no panel handler and no sections is the heading alone,
    // which is what every tool with no panel of its own gets.
    assert.deepEqual(dockContent(state, {}).rows, []);
});

test('a section\'s own answer is drawn under its rows and reaches the tool that declared it', () => {
    // A `data` section is how a tool a game wrote starts a file, and a file is
    // nothing on the canvas: there is no press on the ground to start it with,
    // so the work is started from one of the section's own answers.
    const pressed = [];
    const filing = defineTool({
        id: 'demo:files',
        label: 'FILES',
        sections: [{
            id: 'save',
            mode: mode('save', 'data', 'file'),
            heading: 'SAVE THE ROUTE',
            actions: [{ id: 'write', label: 'WRITE' }, { id: 'clear', label: 'CLEAR', disabled: true }]
        }],
        handlers: {
            action(context) {
                pressed.push(context.answered);
                return true;
            }
        }
    });
    const state = onCanvas(toolSet({ tools: [filing] }));
    chooseBuildTool(state, 'demo:files');

    const section = dockContent(state, {}).sections[0];
    assert.equal(section.heading, 'SAVE THE ROUTE');
    assert.deepEqual(section.actions.map(action => [action.label, action.disabled]), [['WRITE', false], ['CLEAR', true]]);
    assert.equal(section.actions[0].id, hostActionId('save', 'write'), 'under an id the dock reads back');

    // And the id read back is the section and the answer, which is what the
    // tool is handed.
    assert.deepEqual(hostAction(section.actions[0].id), { section: 'save', action: 'write' });
    assert.equal(hostAction('accept'), null, 'the builder\'s own answers are not a host\'s');

    const context = toolContext(state, 'demo:files', { size: 4096, answered: hostAction(section.actions[0].id) });
    assert.equal(runHostHandler(state, 'action', context), true);
    assert.deepEqual(pressed, [{ section: 'save', action: 'write' }]);

    // Every other call leaves it null, so a handler cannot read last press's.
    assert.equal(contextFor(state).answered, null);
});
