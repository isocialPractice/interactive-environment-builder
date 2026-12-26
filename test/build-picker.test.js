/**
 * The builder's picker - the canvases a session can start from.
 *
 * Every case of the source's own version of this file is here, unchanged, and
 * two of the package's own after them: the card picture read off the art folder
 * a host may point elsewhere, and the picker's one list, which is what
 * `js/build-list.js` walks.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    pickerCards, pickerEnvironmentIds, isPickerEnvironmentId,
    createPickerState, pickerChoice, pickerEntries, choosePickerEntry, isPickerAction,
    PICKER_TITLE, PICKER_HEADING,
    PICKER_START_ID, PICKER_START_LABEL, PICKER_BACK_ID, PICKER_BACK_LABEL,
    CARD_ENTRY, ACTION_ENTRY, PICKER_CHOSE, PICKER_STARTED, PICKER_LEFT, cardThumbnail
} from '../js/build-picker.js';
import { createListState, selectedId, moveSelection, applyListKey } from '../js/build-list.js';
import { BUILDER_ART } from '../js/build-tools.js';
import {
    ENVIRONMENTS, MODE_ENVIRONMENTS, BUILDER_ENVIRONMENTS, BLANK_CANVAS_ID,
    DEFAULT_ENVIRONMENT_ID, getEnvironment, isEnvironmentId
} from '../js/environment/presets.js';
import { BUILDER_LABEL } from '../js/build-mode.js';

test('the picker offers six canvases: the five worlds and the blank one', () => {
    const cards = pickerCards();

    assert.equal(cards.length, 6);
    assert.deepEqual(cards.map(card => card.id), [...ENVIRONMENTS.map(world => world.id), BLANK_CANVAS_ID]);
    assert.equal(cards[5].id, BLANK_CANVAS_ID, 'and the blank one is the sixth');
});

/**
 * The five are read off the registry rather than written out, so a preset added
 * to `js/environment/presets.js` is a card here without an edit - which is the
 * one thing this file exists to keep true.
 */
test('the five preset canvases are the registry rather than a list of their own', () => {
    for (const world of ENVIRONMENTS) {
        const card = pickerCards().find(entry => entry.id === world.id);
        assert.ok(card, `${world.id} should be a card`);
        assert.equal(card.label, world.label, 'under the label the registry gives it');
        assert.equal(card.note, world.description, 'and the line it describes itself with');
    }
});

test('a game mode world is not a canvas, because a mode brings its own ground', () => {
    for (const world of MODE_ENVIRONMENTS) {
        assert.equal(isPickerEnvironmentId(world.id), false, `${world.id} should not be offered`);
    }
});

test('every canvas the picker offers is a world something can be generated from', () => {
    for (const id of pickerEnvironmentIds()) {
        assert.equal(getEnvironment(id).id, id, `${id} should resolve to itself`);
    }

    assert.deepEqual(pickerEnvironmentIds(), BUILDER_ENVIRONMENTS.map(world => world.id));
});

// The registry's own default is the canvas the picker opens on, because it is
// the world a canvas opens on everywhere else.
test('Highlands is the canvas chosen before anything is chosen', () => {
    const state = createPickerState();

    assert.equal(pickerChoice(state), DEFAULT_ENVIRONMENT_ID);
    assert.equal(DEFAULT_ENVIRONMENT_ID, 'highlands');
});

test('a stored choice the picker does not offer reads as the default', () => {
    for (const id of ['open-country', 'nonsense', '', null, undefined]) {
        assert.equal(pickerChoice(createPickerState(id)), DEFAULT_ENVIRONMENT_ID,
            `${JSON.stringify(id)} names no canvas`);
    }

    assert.equal(pickerChoice(createPickerState(BLANK_CANVAS_ID)), BLANK_CANVAS_ID,
        'and one it does offer is kept');
});

test('the picker is the six cards and the two rows under them', () => {
    const entries = pickerEntries(createPickerState());

    assert.equal(entries.length, 8);
    assert.deepEqual(entries.slice(6).map(entry => entry.id), [PICKER_START_ID, PICKER_BACK_ID]);
    assert.equal(entries[6].label, PICKER_START_LABEL);
    assert.equal(entries[7].label, PICKER_BACK_LABEL);

    for (const entry of entries.slice(0, 6)) assert.equal(entry.kind, CARD_ENTRY);
    for (const entry of entries.slice(6)) assert.equal(entry.kind, ACTION_ENTRY);

    assert.ok(isPickerAction(PICKER_START_ID) && isPickerAction(PICKER_BACK_ID));
    assert.equal(isPickerAction(DEFAULT_ENVIRONMENT_ID), false);
});

// What is chosen and what the cursor is over are two different things, and the
// mark is what says which canvas START would open.
test('the chosen card is the one marked, and only that one', () => {
    const state = createPickerState(BLANK_CANVAS_ID);
    const marked = pickerEntries(state).filter(entry => entry.current === true);

    assert.equal(marked.length, 1);
    assert.equal(marked[0].id, BLANK_CANVAS_ID);
});

test('choosing a card moves the choice without leaving the picker', () => {
    const state = createPickerState();
    const chosen = choosePickerEntry(state, 'dune-sea');

    assert.deepEqual(chosen, { action: PICKER_CHOSE, environment: 'dune-sea' });
    assert.equal(pickerChoice(state), 'dune-sea');
});

test('START opens whatever the choice is now', () => {
    const state = createPickerState();
    choosePickerEntry(state, 'lakeside');

    assert.deepEqual(choosePickerEntry(state, PICKER_START_ID),
        { action: PICKER_STARTED, environment: 'lakeside' });
});

// The picker is the builder's first screen rather than a gate in front of it,
// so BACK leaves the builder rather than stepping back to something behind it.
test('BACK leaves, and says so rather than naming a canvas', () => {
    assert.deepEqual(choosePickerEntry(createPickerState(), PICKER_BACK_ID), { action: PICKER_LEFT });
});

test('a row the picker does not offer does nothing at all', () => {
    const state = createPickerState();

    assert.equal(choosePickerEntry(state, 'open-country'), null, 'a mode world is not a card');
    assert.equal(choosePickerEntry(state, 'nonsense'), null);
    assert.equal(pickerChoice(state), DEFAULT_ENVIRONMENT_ID, 'and the choice is where it was');
});

// Somebody who chooses one name should land on a screen carrying the same one.
test('the picker is headed with the name of the entry that opens it', () => {
    assert.equal(PICKER_TITLE, BUILDER_LABEL);
    assert.ok(PICKER_HEADING.length > 0, 'and says what the cards under it are');
});

/**
 * Blank Canvas sits beside `ENVIRONMENTS` rather than in it.
 *
 * Everything in that list is a world a game offers as somewhere to play, and
 * flat green country is a poor thing to play over - it is a thing to build on.
 * So the builder lists the five plus the one, and `ENVIRONMENTS` goes on
 * holding the five.
 */
test('Blank Canvas is a canvas to build on rather than a world to play', () => {
    assert.equal(isPickerEnvironmentId(BLANK_CANVAS_ID), true, 'the builder offers it');
    assert.equal(isEnvironmentId(BLANK_CANVAS_ID), false, 'and a game asked for a world does not');
    assert.ok(!ENVIRONMENTS.some(world => world.id === BLANK_CANVAS_ID),
        'so it is not in the list a game reads');
});

// --- The package's own -------------------------------------------------------------

/**
 * The card's picture is served out of the folder the builder's marks are served
 * from, which a game may point elsewhere - the one thing on this screen a host
 * has a say in. See `docs/host.md`.
 */
test('a card\'s picture is read out of the art folder, and the folder may be a host\'s', () => {
    assert.equal(cardThumbnail(DEFAULT_ENVIRONMENT_ID), `${BUILDER_ART}/thumb-${DEFAULT_ENVIRONMENT_ID}.png`);
    assert.equal(cardThumbnail(BLANK_CANVAS_ID, 'art/world-builder'),
        `art/world-builder/thumb-${BLANK_CANVAS_ID}.png`, 'a host\'s own folder, with the name unchanged');

    for (const id of ['open-country', 'nonsense', '', null]) {
        assert.equal(cardThumbnail(id), null, `${JSON.stringify(id)} is no canvas, so it has no picture`);
    }
});

/**
 * The picker is one list rather than two, so one cursor walks the cards and the
 * two rows under them - which is what `js/build-list.js` walks and what the
 * layer a host mounts draws.
 */
test('the picker is one list, which the list walks as one', () => {
    const state = createPickerState();
    const list = createListState(pickerEntries(state));

    assert.equal(selectedId(list), DEFAULT_ENVIRONMENT_ID, 'the cursor opens on the first card');
    moveSelection(list, -1);
    assert.equal(selectedId(list), PICKER_BACK_ID, 'and wraps from the first card to the last row');

    assert.equal(applyListKey(list, 'ArrowDown', true), null, 'walking chooses nothing');
    assert.equal(selectedId(list), DEFAULT_ENVIRONMENT_ID);
    assert.equal(applyListKey(list, 'Enter', true), DEFAULT_ENVIRONMENT_ID, 'and Enter chooses the row it is on');
});
