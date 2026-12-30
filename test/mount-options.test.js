/**
 * Every option the mount takes, and the reading that says which of a game's own
 * are not among them.
 *
 * The first case is the one the list exists for: `MOUNT_OPTIONS` is written
 * out, because a signature cannot be read at run time, so the only thing
 * keeping it true is a test that reads the signature as text. An option added
 * to `createViewSession` and not to the list would otherwise be an option a
 * game is told it may not pass.
 *
 * The mount's own refusal is driven in `test/builder.test.js`, where there is a
 * document to mount into; everything here is the list and the reading, both of
 * which are text and need no page.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
    MOUNT_OPTIONS, MOUNT_OWN_OPTIONS, SESSION_OWN_OPTIONS, isMountOption, unknownMountOptions
} from '../js/mount-options.js';

const read = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

/**
 * The names `createViewSession` destructures, read off its own signature.
 *
 * One parameter a line, four spaces in, which is how the signature is written
 * and what its own comments sit between. A line that is a comment, a blank or
 * the close of the object gives no name, and a parameter with a default gives
 * the name before the `=`.
 */
function sessionParameters() {
    const text = read('js/view/session.js');
    const opens = text.indexOf('export function createViewSession({');
    assert.notEqual(opens, -1, 'createViewSession is declared in js/view/session.js');
    const closes = text.indexOf('\n} = {}) {', opens);
    assert.notEqual(closes, -1, 'its signature closes with `} = {}) {`');

    const names = [];
    for (const line of text.slice(opens, closes).split('\n').slice(1)) {
        const named = /^ {4}([A-Za-z_$][\w$]*)\s*(=|,|$)/.exec(line);
        if (named) names.push(named[1]);
    }
    return names;
}

test('MOUNT_OPTIONS is the session signature, less the markup, plus the mount s own two', () => {
    const session = sessionParameters();

    // The reading itself has to be worth something: a signature it could not
    // read would come back short and every comparison below would pass.
    assert.ok(session.length > 25, `read ${session.length} parameters off createViewSession`);
    for (const name of ['renderer', 'loadedWorldKey', 'restoreConditions', 'without']) {
        assert.ok(session.includes(name), `the reading found ${name}`);
    }

    const expected = [
        ...session.filter(name => !SESSION_OWN_OPTIONS.includes(name)),
        ...MOUNT_OWN_OPTIONS
    ];
    assert.deepEqual([...MOUNT_OPTIONS], expected);
});

test('the mount s own two are the only options createBuilder reads itself', () => {
    const text = read('js/view/builder.js');
    // `\b` is not enough on its own: `js/mount-options.js`, which the comment
    // beside the refusal names, ends in the same six letters and a dot.
    const read_ = new Set();
    for (const match of text.matchAll(/(^|[^\w$-])options\.([A-Za-z_$][\w$]*)/g)) read_.add(match[2]);

    assert.deepEqual([...read_].sort(), [...MOUNT_OWN_OPTIONS].sort());
});

test('the markup is the session s own and not the mount s', () => {
    assert.deepEqual([...SESSION_OWN_OPTIONS], ['elements']);
    assert.equal(isMountOption('elements'), false);
    assert.deepEqual(unknownMountOptions({ elements: {} }), ['elements']);
});

test('every option is named once', () => {
    assert.equal(new Set(MOUNT_OPTIONS).size, MOUNT_OPTIONS.length);
});

test('the list and the reading agree', () => {
    for (const name of MOUNT_OPTIONS) {
        assert.equal(isMountOption(name), true, name);
        assert.deepEqual(unknownMountOptions({ [name]: 1 }), []);
    }
});

test('a misspelt storage name is the kind of thing it catches', () => {
    // One letter, and what it does is read every world a person loaded back
    // from the package's own key rather than from the game's.
    assert.deepEqual(unknownMountOptions({ loadedWorldsKey: 'demo-game.environment' }), ['loadedWorldsKey']);
    assert.deepEqual(unknownMountOptions({ settingKey: 'demo-game.builder-settings' }), ['settingKey']);
    assert.deepEqual(unknownMountOptions({ stylesheets: false }), ['stylesheets']);
});

test('every name a game got right is left out of the answer', () => {
    const options = {
        renderer: {}, scene: {}, camera: {}, world: {},
        settingsKey: 'demo-game.builder-settings',
        paletteKey: 'demo-game.builder-palette-folded',
        loadedWorldKey: 'demo-game.environment',
        store: { database: 'demo-game', version: 2, assets: 'assets', worlds: 'worlds' },
        tools: [], without: [], stylesheet: false,
        mayOpen: () => true, hidden: () => false
    };
    assert.deepEqual(unknownMountOptions(options), []);

    options.loadedWorldKeys = 'demo-game.environment';
    assert.deepEqual(unknownMountOptions(options), ['loadedWorldKeys']);
});

test('the names come back in the order the object carries them', () => {
    assert.deepEqual(unknownMountOptions({ zebra: 1, renderer: {}, apple: 2 }), ['zebra', 'apple']);
});

test('nothing passed is nothing unknown', () => {
    for (const nothing of [undefined, null, 0, '', 'renderer', true]) {
        assert.deepEqual(unknownMountOptions(nothing), []);
    }
    assert.deepEqual(unknownMountOptions({}), []);
});

test('something of a game s own under a symbol is not a misspelt option', () => {
    const own = Symbol('demo-game');
    assert.deepEqual(unknownMountOptions({ renderer: {}, [own]: 'whatever this is' }), []);
});

test('an inherited name is not one of the game s own', () => {
    const base = { madeUp: 1 };
    const options = Object.create(base);
    options.renderer = {};
    assert.deepEqual(unknownMountOptions(options), []);
});

test('the list is frozen, as every table the package publishes is', () => {
    assert.ok(Object.isFrozen(MOUNT_OPTIONS));
    assert.ok(Object.isFrozen(MOUNT_OWN_OPTIONS));
    assert.ok(Object.isFrozen(SESSION_OWN_OPTIONS));
});
