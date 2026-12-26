/**
 * A key of its own for each tool - the pool the palette may put a tool on, the
 * key each tool shipped with, and the tool a press chooses.
 *
 * The host's file is mostly about a second thing: the key that holds Select
 * over whatever is live, which is `js/build-mode.js`'s and arrives in Phase 11,
 * and the rows both ways to a tool have on the builder's settings, which are
 * `js/builder-settings.js`'s and arrive in Phase 12. Eighteen of its
 * twenty-four cases are those, and they are not here.
 *
 * The four that are about the keys themselves are, with two halves of them
 * waiting and marked where they stood:
 *
 * - **What a press does with the key.** `chooseBuildTool` is build mode's, so
 *   what is held here is that a key names the tool it is declared on, not that
 *   pressing it makes that tool live. Phase 11.
 * - **What a canvas already reads.** The host derives that set from
 *   `BUILD_HELP_ROWS`, the control reference, which is `js/build-help.js` and
 *   arrives in Phase 12. Until then the pool is held against every key the
 *   modules of this package do declare, which today is the tools' own and the
 *   two brackets that resize a sculpt brush.
 *
 * And one thing the host never had to ask, because it was the game: **the keys
 * a game has taken are not in this package at all.** The host's version reads
 * `reservedKeys()` out of the simulator and holds the pool clear of it. A
 * package cannot: which keys are taken is the game's own answer, and
 * `docs/host.md` is where it is asked for. From Phase 17 a tool is given the key
 * it asked for only when nothing holds it, the game's list included; until then
 * the pool is what the package offers and the game keeps clear of it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    BUILD_TOOLS, BUILT_TOOLS, TOOL_KEY_POOL, SELECT_TOOL, ACCEPT_TOOL,
    toolKey, toolKeys, toolForKey, isChoosableTool
} from '../js/build-tools.js';
import { BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER, BRUSH_STRENGTH_COMBOS } from '../js/sculpt-tools.js';

// --- A key of its own for each tool ---------------------------------------------------

test('every built tool but the way out carries a key, and each key names that tool', () => {
    const keyed = toolKeys();
    assert.equal(keyed.length, BUILT_TOOLS.length - 1, 'every built tool but the accept tool');
    assert.equal(toolKey(ACCEPT_TOOL), null, 'which asks to leave, as Escape does');
    assert.equal(toolForKey(null), null);
    assert.equal(toolForKey('KeyF'), null, 'a key no tool is on - F frames the selection');

    for (const { id, key } of keyed) {
        assert.ok(TOOL_KEY_POOL.includes(key), `${id} is on ${key}, which should be a key the palette may use`);
        assert.equal(toolForKey(key), id, `${key} chooses ${id}`);
    }
    // That pressing it is the tool going live is build mode's, and arrives with
    // `chooseBuildTool` in Phase 11.
});

/**
 * The host asks this of the keys a canvas reads and the keys the game reads.
 * Neither set is reachable yet - the first arrives with the control reference in
 * Phase 12, the second is the game's own and never arrives - so what is held
 * here is the part that is this module's: no key twice, the pool wider than the
 * tools, and clear of the two keys the one other module that claims any
 * declares.
 */
test('no two tools are on one key, and the pool is clear of every other key this package claims', () => {
    const keyed = toolKeys();
    const keys = keyed.map(entry => entry.key);
    assert.equal(new Set(keys).size, keys.length, 'each tool its own key');
    assert.equal(new Set(TOOL_KEY_POOL).size, TOOL_KEY_POOL.length, 'and no key written into the pool twice');
    assert.ok(TOOL_KEY_POOL.length > keys.length,
        `${TOOL_KEY_POOL.length} keys for ${keys.length} tools leaves nowhere for a key to be moved to`);

    // The brackets resize a sculpt brush, and `js/sculpt-tools.js` says in as
    // many words that it took them because the pool is letters and digits, so
    // neither bracket can become a tool's. Held rather than read.
    const brackets = [BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER, ...BRUSH_STRENGTH_COMBOS.map(combo => combo.code)];
    for (const code of new Set(brackets)) {
        assert.ok(!TOOL_KEY_POOL.includes(code), `${code} resizes the brush and is in the pool`);
        assert.ok(!keys.includes(code), `${code} resizes the brush and a tool ships on it`);
    }

    // And nothing in the pool is a key no page can send, which is what a typo in
    // it would be: a code is `Key` and a letter, or `Digit` and a digit.
    for (const code of TOOL_KEY_POOL) {
        assert.match(code, /^(Key[A-Z]|Digit[0-9])$/, `${code} is not a key code`);
    }
});

/**
 * The pool is counted twice in prose - once where it is declared and once where
 * the row that steps over it is - and both counts had drifted by the time
 * anybody read them: `25 keys for 14 tools` against a pool of 22, and `four of
 * the table's keys` against six that are really named. Nothing failed, because a
 * comment cannot fail, which is why the drift sat there across the versions that
 * changed the pool.
 *
 * So the two counts are held against the pool itself. A key moved, a tool added
 * or a letter freed changes a number here, and the test says which sentence to
 * bring up to date rather than leaving it to be noticed.
 *
 * The second of the two is in `js/builder-settings.js`, which arrives in
 * Phase 12. That half of this case comes with it.
 */
const sourceOf = (name) => readFileSync(
    fileURLToPath(new URL(`../js/${name}`, import.meta.url)), 'utf8');

/** A doc comment as one line, so a count can be matched across its wrapping. */
const flattened = (source) => source.replace(/\n\s*\*/g, ' ').replace(/\s+/g, ' ');

const FIGURES = Object.freeze({
    four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15
});

/** A count written as a word or as digits, as the comment happens to write it. */
const figure = (word) => FIGURES[word?.toLowerCase()] ?? Number(word);

test('the prose that counts the key pool counts what the pool actually holds', () => {
    const letters = TOOL_KEY_POOL.filter(key => key.startsWith('Key'));
    const digits  = TOOL_KEY_POOL.filter(key => key.startsWith('Digit'));
    const keyed   = toolKeys();

    // A key is derived when its letter is one of the letters in the tool's own
    // name, and named when the shortage left it none - which is what the
    // sentence below is counting.
    const named = keyed.filter(({ id, key }) => {
        if (!key.startsWith('Key')) return true;
        const name = BUILD_TOOLS.find(tool => tool.id === id).label.replace(/[^A-Za-z]/g, '').toUpperCase();
        return !name.includes(key.slice(3).toUpperCase());
    });
    const onDigits = keyed.filter(({ key }) => key.startsWith('Digit'));

    const tools = flattened(sourceOf('build-tools.js'));

    const missing = tools.match(/(\w+) letters are missing from it/);
    assert.ok(missing, 'js/build-tools.js should say how many letters the pool is missing');
    assert.equal(figure(missing[1]), 26 - letters.length,
        `the pool holds ${letters.length} letters, so ${26 - letters.length} of the alphabet are missing, not ${missing[1]}`);

    const shortage = tools.match(/(\w+) letters for (\w+) tools, so (\w+) of the table's keys/);
    assert.ok(shortage, 'js/build-tools.js should say how the letters it has divide among the tools');
    assert.equal(figure(shortage[1]), letters.length, `${letters.length} letters are in the pool, not ${shortage[1]}`);
    assert.equal(figure(shortage[2]), keyed.length, `${keyed.length} tools carry a key, not ${shortage[2]}`);
    assert.equal(figure(shortage[3]), named.length,
        `${named.length} keys are named rather than derived - ${named.map(entry => entry.key).join(', ')} - not ${shortage[3]}`);

    const spare = tools.match(/The other (\w+) digits are in the pool/);
    assert.ok(spare, 'js/build-tools.js should say how many digits are left for a key to move onto');
    assert.equal(figure(spare[1]), digits.length - onDigits.length,
        `${digits.length} digits in the pool less the ${onDigits.length} a tool ships on leaves ${digits.length - onDigits.length}, not ${spare[1]}`);

    // The same pool counted again where the row that steps over it lives, in
    // `js/builder-settings.js`, which arrives in Phase 12 with that half.
});

test('the palette\'s keys are the ones the tools declare, and the accept tool declares none', () => {
    for (const tool of BUILD_TOOLS) {
        if (tool.id === ACCEPT_TOOL) {
            assert.equal(tool.key, undefined, 'the way out carries no key');
            continue;
        }
        assert.equal(typeof tool.key, 'string', `${tool.id} declares its own key`);
        assert.equal(toolKey(tool.id), tool.key);
    }

    // A tool that is not built is not reached by its key, however declared.
    const half = BUILT_TOOLS.filter(id => id !== 'water');
    assert.equal(toolForKey(toolKey('water'), null, half), null, 'a tool the palette does not draw');
    assert.equal(isChoosableTool('water', half), false);

    // And a key pointed at the way out, or at a name that is no tool, chooses
    // neither, however it got pointed there.
    assert.equal(toolForKey('KeyZ', { [ACCEPT_TOOL]: 'KeyZ' }), null);
    assert.equal(toolForKey('KeyZ', { hammer: 'KeyZ' }), null);
    assert.equal(toolForKey(toolKey(SELECT_TOOL), { [SELECT_TOOL]: toolKey(SELECT_TOOL) }), SELECT_TOOL,
        'where a key a person moved is read off the map it was moved on');
});
