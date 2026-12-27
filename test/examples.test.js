/**
 * The demo page's own three tiles, driven.
 *
 * `examples/tools/` is there to be read and copied, which makes it part of the
 * documentation as much as part of the page: an example that does not work is
 * worse than no example, because somebody will copy it. So both of the page's
 * own tools are worked here the way a person works them - a card armed and a
 * click, a line dragged and let go - and the world they build is saved and read
 * back.
 *
 * The third tile is the ready-made vehicle one, which `test/custom-tools.test.js`
 * holds; what is held here about it is that the page asks for it with its own
 * words rather than the simulator's.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, committedPlacements, acceptDraft,
    buildDraft, undoBuild, sessionWorld, liveTool, fileStatus, BUILD_FROM_TITLE
} from '../js/build-mode.js';
import { toolContext, runHostHandler, chooseHostCard, insertHostCard, askHostHandler } from '../js/host-tools.js';
import { toolSet } from '../js/custom-tools.js';
import { modeType } from '../js/mode-types.js';
import { hostDataOf, hostPlacements } from '../js/host-data.js';
import { environmentDocument, environmentText, readEnvironmentDocument } from '../js/environment-file.js';
import { DEMO, DEMO_TOOLS, flagTool, fenceTool, demoVehicleTool } from '../examples/tools/index.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const TOOLS = toolSet({ tools: DEMO_TOOLS });

function onCanvas() {
    const state = createBuildState({ tools: TOOLS });
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, 'highlands');
    return state;
}

const contextFor = (state, pointer = null) => toolContext(state, liveTool(state), { size: 4096, pointer });

/** A pointer over a point of the ground, as the view layer builds one. */
const over = (x, z) => ({
    at: { x, y: 0, z }, snapped: { x, y: 0, z }, over: null, screen: { x: 0, y: 0 },
    modifiers: { shift: false, ctrl: false, alt: false }
});

// --- The three tiles ---------------------------------------------------------------

test('the page\'s own three tiles land on the palette, each on a key nothing else holds', () => {
    assert.deepEqual(DEMO_TOOLS.map(tool => tool.id), ['plane', 'demo:flag', 'demo:fence']);
    assert.deepEqual(TOOLS.hostIds, ['plane', 'demo:flag', 'demo:fence'], 'and every one of them is the page\'s');

    for (const id of TOOLS.hostIds) {
        assert.equal(TOOLS.isChoosable(id), true, `${id} is a tool a canvas can be worked with`);
        assert.ok(TOOLS.keyFor(id), `${id} is on a key`);
    }
    const keys = TOOLS.hostIds.map(id => TOOLS.keyFor(id));
    assert.equal(new Set(keys).size, keys.length, 'and no two of them on one key');
    const built = TOOLS.keyEntries().filter(entry => !TOOLS.isHost(entry.id)).map(entry => entry.key);
    assert.deepEqual(keys.filter(key => built.includes(key)), [], 'and none of them on a key the builder holds');

    // The vehicle tile asked for with the page's own words, not the
    // simulator's: this page has a rover.
    assert.equal(demoVehicleTool.label, 'INSERT ROVER');
    assert.deepEqual(demoVehicleTool.modes.map(modeType),
        ['Insert asset<demo:rover>', 'Insert config<demo:start-point>']);
});

// --- INSERT FLAG: a tool made of data --------------------------------------------------

test('the flag tool is a list of cards and no code at all', () => {
    assert.deepEqual(Object.keys(flagTool.handlers), [], 'no handler, so nothing in it can throw at a press');
    assert.deepEqual(flagTool.modes.map(modeType), ['Insert asset<demo:flag>', 'Insert config<demo:meeting-point>']);
    assert.deepEqual(flagTool.sections.map(section => section.cards.length), [3, 0]);
    assert.deepEqual(flagTool.sections[0].cards.map(card => card.id),
        ['demo-flag-tall', 'demo-flag-short', 'demo-flag-marker']);
    assert.deepEqual(Object.keys(flagTool.sections[0].ranges), ['height', 'facing']);
});

test('a flag is armed, placed at a click, accepted, saved and read back', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:flag');

    assert.equal(chooseHostCard(state, 'demo-flag-tall'), true);
    assert.equal(insertHostCard(state, { x: 60, z: -20 }, 0, { size: 4096 }), true);

    const draft = buildDraft(state);
    assert.equal(draft.type, 'object');
    assert.equal(draft.prefab, 'demo-flag-tall');
    assert.deepEqual(hostDataOf(draft, DEMO), { kind: 'tall' }, 'with the card\'s own note, by D10');
    assert.ok(acceptDraft(state));

    const read = readEnvironmentDocument(environmentText(environmentDocument(sessionWorld(state), {})));
    assert.deepEqual(read.problems, []);
    assert.deepEqual(hostPlacements(read.world, DEMO).map(found => found.data), [{ kind: 'tall' }]);
});

// --- FENCE: a tool written by hand --------------------------------------------------------

test('a fence is dragged, and the posts stand along the line at the spacing its panel sets', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:fence');

    // Chosen: the line that says what it is waiting for.
    assert.equal(runHostHandler(state, 'enter', contextFor(state)), true);
    assert.match(fileStatus(state).text, /Drag a line/);

    // Pressed at one point, dragged to another, let go of.
    assert.equal(runHostHandler(state, 'press', contextFor(state, over(0, 0))), true);
    assert.equal(runHostHandler(state, 'drag', contextFor(state, over(60, 0))), true);

    // While it is held, the line and the posts are on the overlay and nothing
    // is on the canvas.
    const shapes = [];
    const overlay = {
        outline: () => {}, ghost: () => {}, clear: () => {},
        line: (from, to) => shapes.push({ kind: 'line', from, to }),
        footprint: (footprint) => shapes.push({ kind: 'footprint', footprint }),
        label: (at, text) => shapes.push({ kind: 'label', at, text })
    };
    assert.equal(runHostHandler(state, 'draw', toolContext(state, 'demo:fence', { size: 4096, overlay })), true);
    assert.equal(shapes.filter(shape => shape.kind === 'line').length, 1, 'the line being dragged');
    assert.equal(shapes.at(-1).kind, 'label');
    assert.match(shapes.at(-1).text, /\d+ posts/, 'with the count beside it');
    assert.deepEqual(committedPlacements(state), [], 'and nothing is on the canvas yet');

    assert.equal(runHostHandler(state, 'release', contextFor(state, over(60, 0))), true);
    const posts = committedPlacements(state);
    assert.equal(posts.length, 11, '60 metres at the default 6 metres apart is eleven posts');
    assert.deepEqual(posts[0].config.at, [0, 0]);
    assert.deepEqual(posts.at(-1).config.at, [60, 0], 'and the last stands where the drag ended');
    for (const post of posts) assert.deepEqual(hostDataOf(post, DEMO), { part: 'fence-post' });

    // One step for one gesture, which is the whole of rule 3.
    assert.equal(undoBuild(state), true);
    assert.deepEqual(committedPlacements(state), [], 'one undo takes the fence, not the last post of it');
});

test('a fence at another spacing is another fence, and the panel is what sets it', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:fence');

    const asked = askHostHandler(state, 'panel', contextFor(state));
    assert.deepEqual(Object.keys(asked.answer.ranges), ['spacing']);
    assert.equal(asked.answer.ranges.spacing.default, 6);

    contextFor(state).panel.set({ spacing: 20 });
    runHostHandler(state, 'press', contextFor(state, over(0, 0)));
    runHostHandler(state, 'drag', contextFor(state, over(60, 0)));
    runHostHandler(state, 'release', contextFor(state, over(60, 0)));
    assert.equal(committedPlacements(state).length, 4, '60 metres at 20 apart is four posts');
});

test('a fence cancelled places nothing, and a press over the sky starts nothing', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:fence');

    // The pointer over the sky: `at` is null, which is a real answer.
    assert.equal(runHostHandler(state, 'press', contextFor(state)), false, 'a press over the sky starts no line');

    runHostHandler(state, 'press', contextFor(state, over(0, 0)));
    runHostHandler(state, 'drag', contextFor(state, over(40, 0)));
    assert.equal(runHostHandler(state, 'cancel', contextFor(state)), true);
    assert.deepEqual(committedPlacements(state), []);
    assert.equal(runHostHandler(state, 'release', contextFor(state, over(40, 0))), false,
        'and a release after a cancel places nothing either');
});

test('a fence is clipped to a live selection, because the tool says it minds one', () => {
    const state = onCanvas();
    assert.equal(fenceTool.mindsLasso, true);
    chooseBuildTool(state, 'demo:fence');

    // A region round the first half of the line only.
    const context = toolContext(state, 'demo:fence', { size: 4096, pointer: over(0, 0) });
    context.selection.setRegion({ kind: 'disc', x: 0, z: 0, radius: 25 });

    runHostHandler(state, 'press', contextFor(state, over(0, 0)));
    runHostHandler(state, 'drag', contextFor(state, over(60, 0)));
    runHostHandler(state, 'release', contextFor(state, over(60, 0)));

    const posts = committedPlacements(state);
    assert.ok(posts.length > 0 && posts.length < 11, `${posts.length} posts: the fence was not clipped`);
    for (const post of posts) {
        assert.ok(Math.hypot(post.config.at[0], post.config.at[1]) <= 25.001,
            `a post stands at ${post.config.at} which is outside the selection`);
    }
});

test('a fence with nowhere to stand says so and places nothing', () => {
    const state = onCanvas();
    chooseBuildTool(state, 'demo:fence');
    toolContext(state, 'demo:fence', { size: 4096 }).selection.setRegion({ kind: 'disc', x: 2000, z: 2000, radius: 10 });

    runHostHandler(state, 'press', contextFor(state, over(0, 0)));
    runHostHandler(state, 'drag', contextFor(state, over(60, 0)));
    assert.equal(runHostHandler(state, 'release', contextFor(state, over(60, 0))), true);
    assert.deepEqual(committedPlacements(state), []);
    assert.match(fileStatus(state).text, /nowhere to stand/);
    assert.equal(liveTool(state), 'demo:fence', 'and the tool is still live: nothing went wrong');
});

// --- And the files themselves ----------------------------------------------------------

test('the examples import the package\'s entry and never a path into it', () => {
    for (const file of ['examples/tools/flag.js', 'examples/tools/fence.js', 'examples/tools/index.js']) {
        const source = read(file);
        const imports = [...source.matchAll(/from '([^']+)'/g)].map(found => found[1]);
        for (const specifier of imports) {
            assert.ok(specifier.startsWith('.'), `${file} names ${specifier}, which is not a file beside it`);
            const reached = specifier.replace(/^(\.\.\/)+/, '');
            assert.ok(reached === 'js/index.js' || reached === 'js/entry-parts.js' || specifier.startsWith('./'),
                `${file} imports ${specifier}, which reaches into the package`);
        }
    }
});

test('everything the examples name is a placeholder, filed under the one name', () => {
    // They are placeholders by design: a flag, a fence, a rover, a meeting
    // point. A game's real words have no business in a file written to be read.
    assert.equal(DEMO, 'demo');
    for (const tool of DEMO_TOOLS) {
        for (const type of tool.modes) {
            assert.ok(type.subject.startsWith(`${DEMO}:`),
                `${tool.id} names ${type.subject}, which is under no game's name`);
        }
    }
    // And every card is under that name too, so nothing the page writes into a
    // world file could be mistaken for another game's.
    assert.ok(flagTool.sections[0].cards.every(card => card.id.startsWith(`${DEMO}-`)));
    assert.equal(read('examples/tools/fence.js').includes('`${DEMO}:fence-post`'), true,
        'and the thing the fence places is named under it as well');
});
