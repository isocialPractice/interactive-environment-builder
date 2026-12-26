/**
 * Starter worlds - the worlds a game ships, the list its folder carries, and
 * the dock that offers them.
 *
 * Eleven of the source's sixteen cases, with four of the package's own after
 * them. The five not here are of two sorts:
 *
 * - Three read the folder this repository ships, and all three are here now
 *   that Phase 15 has brought `worlds/`: that the folder is there, that every
 *   environment file in it reads back through `readEnvironmentDocument`
 *   without a refusal, and that the list and the folder name the same worlds.
 *   They are the ones that matter most - a world a repository ships that its
 *   own reader would refuse is a refusal somebody meets on their first day,
 *   and the files are built in the builder and committed, so nothing else ever
 *   reads them until the card is pressed.
 * - Two step rows on a game's own settings screen, which is the game's side of
 *   the line. What the package owes such a screen is the row prefix and the
 *   entry, which the case about the prefix holds.
 *
 * The four written here are the seams this phase opened: the format names the
 * list is read under, the folder it is served from, the suffix a world's own
 * file must end in, and the one reading `js/build-mode.js` held a copy of
 * until this module arrived.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
    readStarterWorlds, starterWorld, starterWorldPath, starterWorldPicture,
    starterRowId, starterRowWorld, starterWorldEntry, starterWorldsIndex,
    STARTER_WORLDS_FOLDER, STARTER_WORLDS_INDEX, STARTER_WORLDS_FORMAT, STARTER_WORLDS_VERSION,
    STARTER_WORLD_LIMIT, STARTER_NOTE_LIMIT, STARTER_PICTURE_SUFFIXES, STARTER_ROW_PREFIX,
    READABLE_WORLDS_FORMATS
} from '../js/starter-worlds.js';
import { ENVIRONMENT_FILE_SUFFIX, ENVIRONMENT_FORMAT, READABLE_FORMATS } from '../js/support/format.js';
import { readEnvironmentDocument } from '../js/environment-file.js';
import { environmentIds } from '../js/environment/presets.js';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, dropDraft, acceptDraft,
    setStarterWorlds, starterWorlds, chooseStarterWorld, chosenStarterWorld,
    requestLoad, answerConfirm, loadCanvas, committedPlacements, buildModeEnvironment,
    confirmOpen, CONFIRM_YES, BUILD_FROM_TITLE
} from '../js/build-mode.js';
import { FILES_TOOL } from '../js/build-tools.js';
import {
    dockContent, STARTERS_SECTION, DOCK_LOAD_STARTER, FILES_SECTION, DOCK_FILES
} from '../js/build-panel.js';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const folder = join(ROOT, STARTER_WORLDS_FOLDER);

/** The list this repository's own folder carries, read the way a page reads it. */
const SHIPPED = readStarterWorlds(read(STARTER_WORLDS_INDEX));

const SAMPLE = Object.freeze({
    id: 'sample-valley',
    name: 'Sample Valley',
    note: 'A grass strip under wooded hills',
    file: `sample-valley${ENVIRONMENT_FILE_SUFFIX}`,
    picture: 'sample-valley.png'
});

const listOf = (...worlds) => JSON.stringify({
    format: STARTER_WORLDS_FORMAT, version: STARTER_WORLDS_VERSION, worlds
});

// Written out rather than escaped: a backslash in a test's own source is the
// character most likely to be halved by whatever rewrites the file next, and
// a file-name guard that stopped refusing one would then pass in silence.
const BACKSLASH = String.fromCharCode(92);

// --- The folder this repository ships ------------------------------------------------

/**
 * The plainest case here, and the one that matters most: every environment
 * file in the folder is read through `readEnvironmentDocument`, the same door a
 * file somebody chose goes through, and none of them is refused.
 *
 * The folder is read rather than the list, so a world added to the folder and
 * left out of the list is read here too - the case after this one is what holds
 * that the two agree, and this one should not quietly depend on it.
 */
test('every environment file under worlds/ reads back without a refusal', () => {
    const files = readdirSync(folder).filter((name) => name.endsWith(ENVIRONMENT_FILE_SUFFIX));
    assert.ok(files.length > 0, `${STARTER_WORLDS_FOLDER}/ should hold at least one environment file`);

    for (const file of files) {
        const world = readEnvironmentDocument(read(`${STARTER_WORLDS_FOLDER}/${file}`));
        assert.deepEqual(world.problems, [], `${file} is refused: ${world.problems[0] ?? ''}`);
        assert.equal(world.ok, true, `${file} reads`);
        assert.ok(environmentIds().includes(world.world.environment), `${file} is built on a canvas the builder offers`);
        assert.ok(Array.isArray(world.world.placements), `${file} carries its placements`);
        assert.ok(world.name.trim() !== '', `${file} carries the name it was saved under`);
    }
});

/**
 * And it is written under this package's own format name, not under one of the
 * older names the reader also takes. D3 keeps both readable; what ships is the
 * package's own, so the one file in the repository written by the builder is a
 * file the builder would write today.
 */
test('the world this repository ships is written under this package\'s own format name', () => {
    for (const file of readdirSync(folder).filter((name) => name.endsWith(ENVIRONMENT_FILE_SUFFIX))) {
        const document = JSON.parse(read(`${STARTER_WORLDS_FOLDER}/${file}`));
        assert.equal(document.format, ENVIRONMENT_FORMAT, `${file} carries another writer's name`);
        assert.ok(READABLE_FORMATS.includes(document.format));
    }
    assert.ok(SHIPPED.worlds.length > 0, 'and the list names at least one');
    assert.equal(SHIPPED.problems.length, 0);
});

test('the list and the folder name the same worlds, and every picture is there', () => {
    const files = new Set(readdirSync(folder).filter((name) => name.endsWith(ENVIRONMENT_FILE_SUFFIX)));
    const named = new Set(SHIPPED.worlds.map((world) => world.file));
    assert.deepEqual([...named].sort(), [...files].sort(),
        'a world in the folder and not in the list ships unreachable; one in the list and not in the folder is a card that refuses');

    for (const world of SHIPPED.worlds) {
        assert.ok(world.note.length > 0, `${world.id} says what it is`);
        assert.ok(world.picture, `${world.id} ships a picture, which is what its card is drawn as`);
        assert.ok(existsSync(join(ROOT, starterWorldPicture(world))), `${world.id}: ${world.picture} is in the folder`);
        assert.equal(starterWorldPath(world), `${STARTER_WORLDS_FOLDER}/${world.file}`);
    }
});

// --- Reading the list -----------------------------------------------------------------

test('a list nobody could fetch is no worlds and no problem', () => {
    assert.deepEqual(readStarterWorlds(null), { ok: true, worlds: [], problems: [] },
        'a copy with no worlds folder is a copy with two lists one row shorter, not an error');
    assert.deepEqual(readStarterWorlds(listOf()), { ok: true, worlds: [], problems: [] });
});

test('a list is refused whole, with the first problem named', () => {
    const refusals = [
        [42, 'the list is not text'],
        ['not json', 'the list is not JSON'],
        ['[]', 'the list is not a list of worlds: it holds no object'],
        [JSON.stringify({ format: 'something else', version: 1, worlds: [] }),
            `the list is not a list of worlds: its format is not ${READABLE_WORLDS_FORMATS.map(name => `"${name}"`).join(' or ')}`],
        [JSON.stringify({ format: STARTER_WORLDS_FORMAT, version: 0, worlds: [] }),
            'version: not a version this format has had'],
        [JSON.stringify({ format: STARTER_WORLDS_FORMAT, version: STARTER_WORLDS_VERSION + 1, worlds: [] }),
            `version: the list was written by a newer builder (version ${STARTER_WORLDS_VERSION + 1}; this reads ${STARTER_WORLDS_VERSION})`],
        [JSON.stringify({ format: STARTER_WORLDS_FORMAT, version: 1, worlds: {} }), 'worlds: not a list'],
        [listOf('not a world'), 'worlds[0]: not a world'],
        [listOf({ ...SAMPLE, id: 'Sample Valley' }), 'worlds[0].id: not a name in lower case letters, digits and hyphens'],
        [listOf(SAMPLE, SAMPLE), 'worlds[1].id: sample-valley is named twice'],
        [listOf({ ...SAMPLE, name: '  ' }), 'worlds[0].name: not text'],
        [listOf({ ...SAMPLE, note: 'x'.repeat(STARTER_NOTE_LIMIT + 1) }), `worlds[0].note: longer than ${STARTER_NOTE_LIMIT} characters`],
        // Each clause of the file-name guard on its own, because together they
        // read as one rule and a guard cut down to its first clause passes a
        // test that only ever hands it a path with a slash in it.
        [listOf({ ...SAMPLE, file: `../somewhere/else${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `..${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `sample..valley${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `.sample-valley${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `up${BACKSLASH}sample-valley${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `${'name'.repeat(40)}${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: '' }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, picture: `..${BACKSLASH}sample-valley.png` }), 'worlds[0].picture: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: 'sample-valley.json' }),
            `worlds[0].file: not an environment file - it does not end ${ENVIRONMENT_FILE_SUFFIX}`],
        [listOf({ ...SAMPLE, picture: 'sample-valley.svgz' }),
            `worlds[0].picture: not a picture - it ends in none of ${STARTER_PICTURE_SUFFIXES.join(', ')}`],
        [listOf({ ...SAMPLE, colour: 'green' }), 'worlds[0].colour: not a field a world has'],
        [listOf({ name: 'Sample Valley', note: 'n', file: SAMPLE.file }), 'worlds[0].id: missing'],
        [JSON.stringify({
            format: STARTER_WORLDS_FORMAT, version: 1,
            worlds: Array.from({ length: STARTER_WORLD_LIMIT + 1 }, (_, at) => ({ ...SAMPLE, id: `world-${at}` }))
        }), `worlds: more than the ${STARTER_WORLD_LIMIT} worlds a list may name`]
    ];

    for (const [text, problem] of refusals) {
        const list = readStarterWorlds(text);
        assert.equal(list.ok, false, `${JSON.stringify(text).slice(0, 60)} should be refused`);
        assert.deepEqual(list.worlds, [], 'and refused whole - a list half read is a list of worlds nobody shipped');
        assert.equal(list.problems[0], problem);
    }
});

test('a world with no picture is a world, and reads with none', () => {
    const list = readStarterWorlds(listOf({ id: SAMPLE.id, name: SAMPLE.name, note: SAMPLE.note, file: SAMPLE.file }));
    assert.equal(list.ok, true);
    assert.equal(list.worlds[0].picture, null);
    assert.equal(starterWorldPicture(list.worlds[0]), null, 'and its card is drawn as words');
    assert.equal(starterWorldPath(list.worlds[0]), `${STARTER_WORLDS_FOLDER}/${SAMPLE.file}`);
});

test('a world is named under a prefix of its own, so no preset answers to it', () => {
    assert.equal(starterRowId('highlands'), `${STARTER_ROW_PREFIX}highlands`);
    assert.equal(starterRowWorld(starterRowId('highlands')), 'highlands',
        'a shipped world called after a preset is still its own row');
    assert.equal(starterRowWorld('highlands'), null, 'and a preset is not read as one');
    assert.equal(starterRowWorld(STARTER_ROW_PREFIX), null, 'nor the prefix on its own');
    assert.equal(starterRowWorld(null), null);
    assert.deepEqual(starterWorldEntry(SAMPLE),
        { id: `${STARTER_ROW_PREFIX}sample-valley`, label: 'SAMPLE VALLEY', note: SAMPLE.note });
});

// --- The session -----------------------------------------------------------------------

function onCanvas(worlds = [SAMPLE]) {
    const state = createBuildState();
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, 'highlands');
    setStarterWorlds(state, worlds);
    chooseBuildTool(state, FILES_TOOL);
    return state;
}

test('the shipped worlds are handed to the session, and a card chosen is let go of by a second press', () => {
    const state = onCanvas();
    assert.deepEqual(starterWorlds(state), [SAMPLE]);
    assert.equal(chosenStarterWorld(state), null, 'nothing chosen until a card is pressed');

    assert.equal(chooseStarterWorld(state, 'sample-valley'), true);
    assert.equal(chosenStarterWorld(state).id, 'sample-valley');
    assert.equal(chooseStarterWorld(state, 'sample-valley'), true, 'the card pressed again lets go of it');
    assert.equal(chosenStarterWorld(state), null);

    assert.equal(chooseStarterWorld(state, 'nowhere'), false, 'a world the list does not name');
    assert.equal(chooseStarterWorld(createBuildState(), 'sample-valley'), false, 'off a canvas');
    assert.equal(chosenStarterWorld(createBuildState()), null);

    // A list handed in again that no longer holds the chosen world lets go of
    // it, rather than leaving a card chosen that nothing draws.
    chooseStarterWorld(state, 'sample-valley');
    setStarterWorlds(state, []);
    assert.equal(chosenStarterWorld(state), null);
    assert.deepEqual(starterWorlds(state), []);
});

test('the worlds outlive a canvas, and the card chosen on it does not', () => {
    const state = onCanvas();
    chooseStarterWorld(state, 'sample-valley');
    beginCanvas(Object.assign(state, { screen: 'picker' }), 'lakeside');
    assert.deepEqual(starterWorlds(state), [SAMPLE], 'the list is the page\'s, not the canvas\'s');
    assert.equal(chosenStarterWorld(state), null, 'the choice was the canvas\'s');
});

test('a world is opened through the same question a file is, carrying which world it is', () => {
    const state = onCanvas();
    chooseStarterWorld(state, 'sample-valley');

    // Nothing built: straight through, naming the world to fetch.
    assert.deepEqual(requestLoad(state, 'sample-valley'), { load: true, starter: 'sample-valley' });

    // Something built: the same REPLACE THE BUILT WORLD, with the world held
    // until the answer.
    chooseBuildTool(state, 'mountain');
    dropDraft(state, { x: 0, z: 0 }, { size: 16000 });
    acceptDraft(state);
    chooseBuildTool(state, FILES_TOOL);
    assert.equal(committedPlacements(state).length, 1);

    const asked = requestLoad(state, 'sample-valley');
    assert.ok(asked.confirm, 'asked first');
    assert.equal(confirmOpen(state), true);
    assert.deepEqual(answerConfirm(state, CONFIRM_YES), { load: true, starter: 'sample-valley' });

    // And the world a fetch brings back is opened by the call a file's is.
    assert.equal(loadCanvas(state, { environment: 'lakeside', placements: [], world: [] }, 'Sample Valley'), true);
    assert.equal(buildModeEnvironment(state), 'lakeside');
    assert.equal(committedPlacements(state).length, 0);
});

// --- SAVE / LOAD's section ---------------------------------------------------------------

test('STARTER WORLDS is a section of SAVE / LOAD, its cards the worlds and its line the chosen one', () => {
    const state = onCanvas();
    const content = dockContent(state);
    assert.equal(content.kind, DOCK_FILES);
    assert.deepEqual(content.sections.map(section => section.id).slice(0, 2), [FILES_SECTION, STARTERS_SECTION],
        'under the name a save writes the world under');

    const section = content.sections.find(each => each.id === STARTERS_SECTION);
    assert.equal(section.heading, 'STARTER WORLDS');
    assert.equal(section.folds, false);
    assert.deepEqual(section.shapes[0].tools.map(card => [card.id, card.label, card.art]),
        [['sample-valley', 'SAMPLE VALLEY', `${STARTER_WORLDS_FOLDER}/sample-valley.png`]],
        'a card for each world: its name, and its picture as the card\'s own art');
    assert.equal(section.shapes[0].tools[0].name, `${SAMPLE.name} - ${SAMPLE.note}`,
        'and the line that says what it is where a pointer resting on it finds it');
    assert.equal(section.shapes[0].tools[0].live, false);
    assert.match(section.status.text, /choose a world/);

    chooseStarterWorld(state, 'sample-valley');
    const chosen = dockContent(state).sections.find(each => each.id === STARTERS_SECTION);
    assert.equal(chosen.shapes[0].tools[0].live, true, 'the card chosen is lit');
    assert.equal(chosen.status.text, `${SAMPLE.name}: ${SAMPLE.note}`);
});

test('LOAD STARTER is unpressable until a world is chosen, and absent where none is shipped', () => {
    const state = onCanvas();
    // Its section's own answer, under the cards it opens one of, rather than on
    // the panel's pinned bar: it is offered with nothing in hand, so it scrolls
    // with the cards and costs the rows nothing.
    const starters = (which = state) => dockContent(which).sections.find(each => each.id === STARTERS_SECTION);
    const answer = () => starters().actions.find(action => action.id === DOCK_LOAD_STARTER.id);
    assert.equal(answer().disabled, true, 'a card that loaded a world on its first press would replace what is there');
    chooseStarterWorld(state, 'sample-valley');
    assert.equal(answer().disabled, false);

    // The two answers that read a file come first, as the art orders them -
    // under ENVIRONMENT, which is the section above this one.
    const ids = dockContent(state).sections.flatMap(each => (each.actions ?? []).map(action => action.id));
    assert.deepEqual(ids.slice(0, 3), ['load-environment', 'save-environment', DOCK_LOAD_STARTER.id]);
    assert.deepEqual(dockContent(state).actions, [], 'and none of the three is pinned below the rows');

    const empty = onCanvas([]);
    assert.equal(starters(empty).actions.some(action => action.id === DOCK_LOAD_STARTER.id), false,
        'nothing to load, so nothing to press');
    const section = dockContent(empty).sections.find(each => each.id === STARTERS_SECTION);
    assert.deepEqual(section.shapes, [], 'and no cards');
    assert.match(section.status.text, /no worlds shipped with this copy/,
        'the section still says where they would be, rather than going missing');
});

/**
 * A world's card is the one card whose picture is the point of it. At the
 * 90 px every other card is held to, a 16:9 picture of a place is a smudge
 * with the name written over it, so the row of worlds is one card to a line.
 *
 * Held here because the row is named by its data attribute rather than by a
 * class: a rule keyed on `starters` would go quietly dead the day the row is
 * renamed, and the card would be back at 90 px with nothing to say so.
 */
test('a world\'s card is named by the row the stylesheet keys its own line on', () => {
    const state = onCanvas();
    const section = dockContent(state).sections.find(each => each.id === STARTERS_SECTION);
    assert.equal(section.shapes[0].row, 'starters', 'which is what the stylesheet names');

    // The rules themselves - one card to a line at the panel's full width,
    // clear of the 90 px every other card is held to, with the picture 90 px
    // tall and cropped rather than letterboxed - are `css/builder.css`'s and
    // arrive with the layer a host mounts in Phase 14. The case that holds
    // them against this row arrives with them; what is held here is the half
    // this module owns, which is the name the rules are keyed on.
});

test('the one world the list offers is found by its id, and a name it does not know is not', () => {
    assert.equal(starterWorld([SAMPLE], 'sample-valley'), SAMPLE);
    assert.equal(starterWorld([SAMPLE], 'nowhere'), null);
    assert.equal(starterWorld(null, 'sample-valley'), null);
});

// --- What a host supplies ----------------------------------------------------------

/**
 * The format's own name, and the names the reader accepts - D3's answer
 * applied to the folder's list rather than to a world file.
 *
 * A game that has shipped worlds under a name of its own adds it rather than
 * rewriting the list it already serves, which is the whole of why the reader
 * takes the names as an option.
 */
test('the list carries the package\'s own format name, and reads the older one too', () => {
    assert.equal(STARTER_WORLDS_FORMAT, 'interactive-environment.worlds');
    assert.deepEqual(READABLE_WORLDS_FORMATS, [STARTER_WORLDS_FORMAT, 'pilot-matter.worlds']);
    assert.equal(READABLE_WORLDS_FORMATS[0], STARTER_WORLDS_FORMAT, 'the package\'s own comes first');

    for (const format of READABLE_WORLDS_FORMATS) {
        const list = readStarterWorlds(JSON.stringify({ format, version: STARTER_WORLDS_VERSION, worlds: [SAMPLE] }));
        assert.equal(list.ok, true, `${format} reads`);
        assert.equal(list.worlds[0].id, SAMPLE.id);
    }

    const own = readStarterWorlds(JSON.stringify({ format: 'acme-corp.worlds', version: 1, worlds: [SAMPLE] }),
        { formats: ['acme-corp.worlds'] });
    assert.equal(own.ok, true, 'and a game\'s own name reads where the game names it');
    assert.equal(readStarterWorlds(JSON.stringify({ format: 'acme-corp.worlds', version: 1, worlds: [SAMPLE] })).ok,
        false, 'while the package alone does not read it');
});

test('the folder the worlds are served from may be a host\'s', () => {
    assert.equal(STARTER_WORLDS_FOLDER, 'worlds');
    assert.equal(STARTER_WORLDS_INDEX, 'worlds/index.json');
    assert.equal(starterWorldsIndex(), STARTER_WORLDS_INDEX);
    assert.equal(starterWorldsIndex('content/worlds'), 'content/worlds/index.json');

    assert.equal(starterWorldPath(SAMPLE, 'content/worlds'), `content/worlds/${SAMPLE.file}`);
    assert.equal(starterWorldPicture(SAMPLE, 'content/worlds'), 'content/worlds/sample-valley.png');
    assert.equal(starterWorldPath({ file: '' }, 'content/worlds'), null, 'and a world with no file is still no path');
});

/**
 * The suffix a world's own file must end in is the package's own, and a host's
 * where its pages serve files it already saved - the same option
 * `environmentFileName` takes.
 */
test('the suffix a world\'s file must end in may be a host\'s', () => {
    const named = (file) => JSON.stringify({
        format: STARTER_WORLDS_FORMAT, version: STARTER_WORLDS_VERSION, worlds: [{ ...SAMPLE, file }]
    });

    assert.equal(readStarterWorlds(named('sample-valley.pilot-matter.json')).ok, false,
        'another writer\'s suffix is not this reader\'s');
    assert.equal(readStarterWorlds(named('sample-valley.pilot-matter.json'),
        { suffix: '.pilot-matter.json' }).ok, true, 'until the game that wrote it says so');
    assert.equal(readStarterWorlds(named(`sample-valley${ENVIRONMENT_FILE_SUFFIX}`)).ok, true,
        'and the package\'s own reads either way');
});

/**
 * The one reading `js/build-mode.js` held a copy of until this module arrived -
 * see reading 24 on `docs/boundary.md`. What this holds is that the session now
 * asks this module rather than its own copy, which is what closes that reading.
 */
test('the session finds a shipped world through this module and not a copy of its own', async () => {
    const source = await import('node:fs').then(fs => fs.readFileSync(new URL('../js/build-mode.js', import.meta.url), 'utf8'));
    assert.match(source, /import \{ starterWorld \} from '\.\/starter-worlds\.js';/,
        'the stand-in is gone and the import is in its place');
    assert.doesNotMatch(source, /^function starterWorld\(/m, 'with no local left behind it');

    const state = onCanvas();
    chooseStarterWorld(state, SAMPLE.id);
    assert.equal(chosenStarterWorld(state), SAMPLE, 'and the session reads the same world back');
});
