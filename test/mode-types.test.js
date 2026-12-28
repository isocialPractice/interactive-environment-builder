/**
 * What a tool's section does, as a verb, a kind and a subject.
 *
 * The vocabulary a tool is described in rather than named in, so two tools that
 * do the same thing to the same kind of thing read the same whatever each is
 * called, and so a tool a game adds is describable in the same words as the
 * builder's own. `js/mode-types.js` is the whole of it and nothing in it knows
 * what a tool is.
 *
 * The subjects written with a name and a colon - `flight:plane`,
 * `flight:start-point` - are a game naming its own. The game this builder was
 * lifted out of is a flight simulator and those two are its vehicle tile's, and
 * they are read here because the shape is what a game's own subject looks like,
 * not because the package knows what a flight is.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    MODE_VERBS, MODE_KINDS, mode, modeType, parseModeType, isModeType, modeIs
} from '../js/mode-types.js';

test('a mode type is a verb, a kind and a subject, written as the builder\'s plan writes it', () => {
    assert.deepEqual(MODE_VERBS, ['insert', 'load', 'save', 'sculpt']);
    assert.deepEqual(MODE_KINDS, ['asset', 'config', 'data', 'terrain']);
    assert.equal(modeType(mode('sculpt', 'terrain', 'raise')), 'Sculpt terrain<raise>');
    assert.deepEqual(parseModeType('Sculpt terrain<raise>'), { verb: 'sculpt', kind: 'terrain', subject: 'raise' });
    assert.equal(modeType(mode('insert', 'asset', 'runway')), 'Insert asset<runway>');
    assert.equal(modeType(mode('insert', 'config', 'flight:start-point')), 'Insert config<flight:start-point>');
    assert.equal(modeType(mode('load', 'data', 'file')), 'Load data<file>');
    assert.equal(modeType(mode('save', 'data', 'file')), 'Save data<file>');
});

test('a mode type written is read back as the type it was written from', () => {
    for (const written of [
        'Insert asset<runway>', 'Insert asset<flight:plane>', 'Insert config<flight:start-point>',
        'Insert asset<city>', 'Load data<file>', 'Save data<file>', 'Load data<asset>'
    ]) {
        const type = parseModeType(written);
        assert.ok(isModeType(type), written);
        assert.equal(modeType(type), written, 'and written again the same');
    }
    assert.deepEqual(parseModeType('  Insert asset<runway>  '), { verb: 'insert', kind: 'asset', subject: 'runway' },
        'the space around it is no part of it');
});

test('anything that is not a mode type reads as none, and writes as nothing', () => {
    for (const text of [
        '', null, undefined, 'insert asset<runway>', 'INSERT asset<runway>', 'Insert Asset<runway>',
        'Insert asset<Runway>', 'Insert asset<>', 'Insert asset runway', 'Insert  asset<runway>',
        'Remove asset<runway>', 'Insert model<runway>', 'Insert asset<run way>', 'Insert asset<flight:>',
        'Insert asset<flight:plane:jet>', 'Insert asset<runway>>', 'Model Type: Save data<file>'
    ]) {
        assert.equal(parseModeType(text), null, String(text));
    }
    for (const type of [null, {}, { verb: 'insert', kind: 'asset' }, { verb: 'drop', kind: 'asset', subject: 'x' },
        { verb: 'insert', kind: 'asset', subject: '9lives' }]) {
        assert.equal(modeType(type), '', JSON.stringify(type));
        assert.equal(isModeType(type), false);
    }
});

test('a declaration that is no mode type is refused when it is made, and one that is is frozen', () => {
    assert.throws(() => mode('insert', 'asset', 'Runway'), /Not a mode type/);
    assert.throws(() => mode('place', 'asset', 'runway'), /Not a mode type/);
    assert.throws(() => mode('insert', 'thing', 'runway'), /Not a mode type/);
    assert.ok(Object.isFrozen(mode('insert', 'asset', 'runway')));
});

test('a mode type is asked about by its verb and kind, and its subject where one is asked', () => {
    const strip = mode('insert', 'asset', 'runway');
    assert.equal(modeIs(strip, 'insert', 'asset'), true);
    assert.equal(modeIs(strip, 'insert', 'asset', 'runway'), true);
    assert.equal(modeIs(strip, 'insert', 'asset', 'city'), false);
    assert.equal(modeIs(strip, 'insert', 'config'), false);
    assert.equal(modeIs(strip, 'load', 'asset'), false);
    assert.equal(modeIs(null, 'insert', 'asset'), false);
});
