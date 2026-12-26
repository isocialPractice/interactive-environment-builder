/**
 * Save and load - what a save writes, what a load asks before it takes the
 * canvas away, and what it opens in its place.
 *
 * Seven of the source\'s twenty-two cases. The other fifteen are not this
 * module\'s: they read the world the browser keeps, the rows the game\'s own
 * settings screen draws for a loaded world, and the dock SAVE / LOAD is drawn
 * as. None was dropped quietly, and each waits on a module a later phase
 * brings:
 *
 * - **Six on the world the browser keeps** - kept as the file\'s own text and
 *   read back through the reader, a kept world that no longer reads being no
 *   world, a storage that is full keeping none, a file that is no world saying
 *   why, the loaded world listed under its name, and whether it is chosen held
 *   beside the environment - wait for `js/loaded-world.js`, in Phase 12.
 * - **Eight on the game\'s own settings screen** - the two file rows, where the
 *   loaded world is listed among the presets, the choice kept from session to
 *   session, and what a file row answers - are the game\'s screen, which
 *   `docs/boundary.md` leaves with the game. What the package offers it is the
 *   row **The settings a world outranks** in `docs/host.md`.
 * - **One on the dock** - SAVE / LOAD\'s own panel, its name field and its four
 *   sections - waits for `js/build-panel.js`, in Phase 12.
 *
 * What is here is the session\'s half, whole: the question a load asks, what
 * counts as a build it would take away, what a save writes, and the name it is
 * written under.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { environmentDocument, environmentText, readEnvironmentDocument, fileRow } from '../js/environment-file.js';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, dropDraft, acceptDraft, buildModeTool, buildModeDrawing,
    requestLeave, answerConfirm, buildConfirm, confirmOpen, committedPlacements, worldRows,
    REPLACE_WORLD, CONFIRM_ENTRIES, CONFIRM_YES, CONFIRM_NO, CONFIRM_STAY, CONFIRM_HEADINGS,
    confirmEntries, requestLoad, loadCanvas, replacesBuild, sessionWorld, saveName, setSaveName, fileStatus, setFileStatus,
    BUILD_FROM_TITLE
} from '../js/build-mode.js';
import { createEditorState, canvasWorld } from '../js/element-editor.js';
import { FILES_TOOL } from '../js/build-tools.js';

/** The text of a world built on `base` with one mountain on it, as a file would hold it. */
function worldText(base = 'highlands', name = 'Sample Valley') {
    const editor = createEditorState(base);
    const world = {
        environment: base,
        placements: [{ type: 'mountain', config: { count: 1, at: [1200, -800] }, seed: 7 }],
        world: canvasWorld(editor, base)
    };
    return environmentText(environmentDocument(world, { name, savedAt: '2026-11-05T12:00:00.000Z' }));
}

/**
 * A world read back out of that text, as a load hands it over. The source
 * reads it through `loadedWorldFrom`, which is the browser\'s own kept world and
 * arrives in Phase 12; the reader underneath it is the package\'s and is what
 * is read here, so the case holds the same world by the same arithmetic.
 */
function worldRead(base, name) {
    const read = readEnvironmentDocument(worldText(base, name));
    assert.equal(read.ok, true, read.problems.join('; '));
    return read;
}

// --- The builder: what is saved, what a load asks, and what it opens ---------------------

function canvas(environment = 'highlands') {
    const state = createBuildState();
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, environment, [], canvasWorld(createEditorState(environment), environment));
    return state;
}

function withMountain(state = canvas()) {
    chooseBuildTool(state, 'mountain');
    dropDraft(state, { x: 300, y: 40, z: -200 });
    acceptDraft(state);
    return state;
}

test('replacing the built world is asked with YES and CANCEL, there being nothing to keep beside it', () => {
    assert.equal(CONFIRM_HEADINGS[REPLACE_WORLD], 'REPLACE THE BUILT WORLD');
    assert.deepEqual(confirmEntries(REPLACE_WORLD).map(entry => entry.id), [CONFIRM_YES, CONFIRM_STAY]);
    assert.deepEqual(confirmEntries(REPLACE_WORLD).map(entry => entry.label), ['YES', 'CANCEL']);
    assert.equal(confirmEntries('save-and-exit'), CONFIRM_ENTRIES, 'the other two keep their three');
});

test('a load over nothing built goes straight to the file, and over a build asks first', () => {
    const fresh = canvas();
    assert.equal(replacesBuild(fresh), false);
    assert.deepEqual(requestLoad(fresh), { load: true, starter: null },
        'a load of a file names no shipped world');
    assert.deepEqual(requestLoad(fresh, 'sample-valley'), { load: true, starter: 'sample-valley' },
        'and a load of one names it, so the caller knows which world to fetch');
    assert.equal(confirmOpen(fresh), false);

    const built = withMountain();
    assert.equal(replacesBuild(built), true);
    assert.deepEqual(requestLoad(built), { confirm: REPLACE_WORLD });
    assert.equal(buildConfirm(built), REPLACE_WORLD);
    assert.equal(requestLoad(built), null, 'nor asked twice');
    assert.deepEqual(answerConfirm(built, CONFIRM_YES), { load: true, starter: null }, 'YES goes on to the file');

    // Which world the question is about travels with it, so `YES` opens the
    // world that was asked about rather than whatever card is live by the
    // time it is answered.
    const shipped = withMountain();
    assert.deepEqual(requestLoad(shipped, 'sample-valley'), { confirm: REPLACE_WORLD });
    assert.deepEqual(answerConfirm(shipped, CONFIRM_YES), { load: true, starter: 'sample-valley' });

    for (const answer of [CONFIRM_STAY, CONFIRM_NO]) {
        const again = withMountain();
        requestLoad(again);
        assert.deepEqual(answerConfirm(again, answer), { stay: true }, `${answer} changes nothing`);
        assert.equal(committedPlacements(again).length, 1);
        assert.equal(buildModeDrawing(again), true);
    }
});

test('the world\'s rows changed is a build a load would take away too', () => {
    const state = canvas();
    state.world[0].config = { ...state.world[0].config, height: [300, 900] };
    assert.equal(replacesBuild(state), true);
});

test('no load is asked for off a canvas, under a question, or with an edit in hand', () => {
    assert.equal(requestLoad(createBuildState()), null);
    const asking = withMountain();
    requestLeave(asking);
    assert.equal(requestLoad(asking), null);
    const editing = canvas();
    chooseBuildTool(editing, 'mountain');
    dropDraft(editing, { x: 0, y: 40, z: 0 });
    assert.equal(requestLoad(editing), null);
    assert.equal(loadCanvas(editing, { environment: 'highlands' }), false);
});

test('a world loaded into a canvas is opened in its place, built as the file was, with SAVE / LOAD still live', () => {
    const state = withMountain(canvas('highlands'));
    chooseBuildTool(state, FILES_TOOL);
    setFileStatus(state, 'saved something');
    const loaded = worldRead('dune-sea', 'Acme Dunes');

    assert.equal(loadCanvas(state, loaded.world, loaded.name), true);
    assert.equal(state.environment, 'dune-sea');
    assert.deepEqual(committedPlacements(state), loaded.world.placements);
    assert.deepEqual(worldRows(state), loaded.world.world);
    assert.equal(buildModeTool(state), FILES_TOOL, 'the panel the load was asked from stays in front of whoever asked');
    assert.equal(saveName(state), 'Acme Dunes', 'and saved again, under the name it came with');
    assert.equal(fileStatus(state), null, 'what the last answer came to is the caller\'s to say');
    assert.equal(replacesBuild(state), true, 'what it brought is a build a second load would replace');
    assert.equal(loadCanvas(state, { environment: '' }), false);
});

test('what a save writes is the canvas\'s world, and a file of it reads back the same world', () => {
    const state = withMountain();
    const world = sessionWorld(state);
    assert.deepEqual(Object.keys(world), ['environment', 'placements', 'world']);
    assert.equal(world.environment, 'highlands');
    assert.deepEqual(world.placements, committedPlacements(state));
    assert.deepEqual(world.world, worldRows(state));

    const read = readEnvironmentDocument(environmentText(environmentDocument(world, { name: 'Sample Valley' })));
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.deepEqual(read.world.placements, world.placements);
    assert.equal(read.world.environment, world.environment);

    /**
     * And the rows come back as the half a file carries, which is the one place
     * this case reads differently from the source\'s.
     *
     * A row has two halves here: `fileRow` in `js/environment-file.js` builds
     * what a file holds, and `elementRow` in `js/element-editor.js` puts the
     * panel\'s three words on it - the label, the note and whether the row is
     * folded open. The source builds the whole row in the editor and imports it
     * into the document, so a round trip there comes back carrying the panel\'s
     * words too; the layer table forbids that, so Phase 6 split the row and the
     * document builds its own half. A saved world loses nothing by it: the
     * three are drawn from the element registry whenever the panel asks, which
     * is why the editor can put them back on a row it reads.
     */
    assert.deepEqual(read.world.world, world.world.map(row => fileRow(row.type, row.at, row.config, { base: row.base, shades: row.shades, id: row.id })));
    assert.ok(world.world.every(row => 'label' in row && 'note' in row && 'open' in row),
        'the session was handed the editor\'s rows, which carry the panel\'s words');
    assert.ok(read.world.world.every(row => !('label' in row) && !('note' in row) && !('open' in row)),
        'and a file holds the half the document builds');

    assert.equal(sessionWorld(createBuildState()), null);
});

test('the name a save writes under is the one that was typed, and what it came to is held until the next', () => {
    const state = canvas();
    assert.equal(saveName(state), '');
    assert.equal(setSaveName(state, 'Sample Valley'), true);
    assert.equal(saveName(state), 'Sample Valley');
    assert.equal(setSaveName(state, 7), true);
    assert.equal(saveName(state), '', 'a name that is not text is none');
    assert.equal(setFileStatus(state, 'could not load nope.json: the file is not JSON', { refused: true }), true);
    assert.deepEqual(fileStatus(state), { text: 'could not load nope.json: the file is not JSON', refused: true });
    setFileStatus(state, '');
    assert.equal(fileStatus(state), null);
    assert.equal(setSaveName(createBuildState(), 'x'), false);
});
