/**
 * What a marquee reaches, what a copy of a placement is, and the three presses
 * the selection answers to.
 *
 * Thirty-four of the source's 40 cases are the session's half of selecting more
 * than one - what two fields of the state say is selected, the gumball laid on
 * a selection, the rows a selection shares, and duplicate, paste and erase as
 * acts on a canvas - and are `js/build-mode.js`'s (Phase 11), `js/gumball.js`'s
 * own selection half read through it, and `js/build-panel.js`'s (Phase 12).
 * Those come with them.
 *
 * The six here are the three modules this phase brought: the rectangle a drag
 * draws and the squares of screen it overlaps (`js/build-select.js`), what a
 * copy of a placement is and what it is named (`js/build-clipboard.js`), and
 * the keys that erase, copy and paste a selection.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    screenRect, rectsOverlap, placementScreenRect, marqueeIndices,
    ERASE_SELECTION_KEYS, isEraseSelectionKey, isCopyKey, isPasteKey
} from '../js/build-select.js';
import { namePart, copiedName, copiedPlacement, copiedPlacements, takenNames } from '../js/build-clipboard.js';
import { DEFAULT_SIZE } from '../js/environment/elements.js';

const PEAK = { type: 'mountain', config: { count: 1, height: [300, 300] }, footprint: { kind: 'disc', x: 100, z: -200, radius: 600 }, seed: 11 };
const MEADOW = { type: 'grass', config: { band: [0, 400] }, footprint: { kind: 'rect', x: -900, z: 400, width: 800, depth: 500 }, seed: 12 };
const SAND = { type: 'sand', config: { band: [0, 400] }, footprint: { kind: 'rect', x: 700, z: 700, width: 400, depth: 400 }, seed: 13 };

// --- What a marquee reaches ----------------------------------------------------

test('a rectangle is read the same whichever way the drag went', () => {
    assert.deepEqual(screenRect({ x: 40, y: 90 }, { x: 10, y: 20 }), { left: 10, right: 40, top: 20, bottom: 90 });
    assert.deepEqual(screenRect({ x: 10, y: 20 }, { x: 40, y: 90 }), { left: 10, right: 40, top: 20, bottom: 90 });

    const box = { left: 0, right: 10, top: 0, bottom: 10 };
    assert.equal(rectsOverlap(box, { left: 5, right: 20, top: 5, bottom: 20 }), true);
    assert.equal(rectsOverlap(box, { left: 10, right: 20, top: 10, bottom: 20 }), true, 'edges included');
    assert.equal(rectsOverlap(box, { left: 11, right: 20, top: 0, bottom: 10 }), false);
    assert.equal(rectsOverlap(box, null), false);
});

/** A projection that reads the canvas as the screen, a pixel to ten units, with the origin in the middle. */
const flat = (x, z) => ({ x: 500 + x / 10, y: 400 + z / 10 });

test('a marquee takes every placement whose square of screen it overlaps, and nothing hidden or locked', () => {
    const placements = [PEAK, MEADOW, SAND];
    const over = placement => placementScreenRect(placement, DEFAULT_SIZE, flat);

    const meadow = over(MEADOW);
    assert.ok(meadow.left < meadow.right && meadow.top < meadow.bottom, 'a placement falls in a square of screen');

    // A rectangle inside the meadow and clear of the peak's own square takes
    // the meadow alone. Clear of it on purpose: a peak 1200 units across
    // covers a great deal of screen, and a marquee that touches it takes it.
    assert.deepEqual(marqueeIndices(placements, { left: 352, right: 420, top: 382, bottom: 420 }, flat, { size: DEFAULT_SIZE }), [1]);
    assert.deepEqual(marqueeIndices(placements, meadow, flat, { size: DEFAULT_SIZE }), [0, 1],
        'and one drawn round the whole meadow takes the peak with it, whose square it overlaps');

    // One drawn round the whole canvas takes all three, in the order committed.
    const everything = { left: 0, right: 1000, top: 0, bottom: 800 };
    assert.deepEqual(marqueeIndices(placements, everything, flat, { size: DEFAULT_SIZE }), [0, 1, 2]);

    // A small rectangle wholly inside the peak still takes it: a marquee that
    // had to contain a mountain could never select one.
    const peak = over(PEAK);
    const inside = {
        left: (peak.left + peak.right) / 2 - 1, right: (peak.left + peak.right) / 2 + 1,
        top: (peak.top + peak.bottom) / 2 - 1, bottom: (peak.top + peak.bottom) / 2 + 1
    };
    assert.deepEqual(marqueeIndices(placements, inside, flat, { size: DEFAULT_SIZE }), [0]);

    const held = [PEAK, { ...MEADOW, hidden: true }, { ...SAND, locked: true }];
    assert.deepEqual(marqueeIndices(held, everything, flat, { size: DEFAULT_SIZE }), [0],
        'a marquee makes the same refusal a click does');
});

test('a placement the camera cannot see falls in no square of screen, and a world element in none at all', () => {
    assert.equal(placementScreenRect(MEADOW, DEFAULT_SIZE, () => null), null, 'every corner behind the camera');
    assert.equal(placementScreenRect({ type: 'water', config: { level: 4 } }, DEFAULT_SIZE, flat), null,
        'a whole-world element covers nothing in particular');
    assert.deepEqual(marqueeIndices(null, { left: 0, right: 1, top: 0, bottom: 1 }, flat), []);
});

// --- A copy of a placement -----------------------------------------------------

test('a name is read as a stem and the number already on it, and a figure at the end is left alone', () => {
    assert.deepEqual(namePart('North Peak'), { stem: 'North Peak', number: 1 });
    assert.deepEqual(namePart('North Peak 2'), { stem: 'North Peak', number: 2 });
    assert.deepEqual(namePart('Strip 27'), { stem: 'Strip', number: 27 },
        'a number behind a space is read as one, whatever it means');
    assert.deepEqual(namePart(''), { stem: '', number: 1 });
    assert.deepEqual(namePart(null), { stem: '', number: 1 });

    assert.equal(copiedName('North Peak', []), 'North Peak 2');
    assert.equal(copiedName('North Peak', ['North Peak']), 'North Peak 2');
    assert.equal(copiedName('North Peak', ['North Peak', 'North Peak 2']), 'North Peak 3',
        'one past the highest number any name on the stem carries');
    assert.equal(copiedName('North Peak 2', ['North Peak', 'North Peak 2']), 'North Peak 3',
        'a copy of a copy carries the series on rather than restarting it');
    assert.equal(copiedName('North Peak', ['North Peak', 'North Peak 7']), 'North Peak 8',
        'read off the names rather than counted, so a renamed copy is not taken back');
    assert.equal(copiedName('', ['North Peak']), '', 'and a placement never named is left unnamed');
});

test('a copy is a new placement with a stream of its own and its name numbered', () => {
    const named = { ...PEAK, name: 'North Peak' };
    const copy = copiedPlacement(named, { seed: 999, taken: ['North Peak'] });
    assert.equal(copy.seed, 999, 'a stream of its own, so a copied mountain is a second mountain');
    assert.equal(copy.name, 'North Peak 2');
    assert.deepEqual(copy.footprint, named.footprint, 'and everything else exactly as it was');
    assert.notEqual(copy.footprint, named.footprint, 'as a copy, sharing nothing');

    const unnamed = copiedPlacement(PEAK, { seed: 1, taken: [] });
    assert.ok(!('name' in unnamed), 'a placement with no name of its own keeps none');

    const two = copiedPlacements([named, named], { seeds: at => 100 + at, taken: ['North Peak'] });
    assert.deepEqual(two.map(placement => placement.name), ['North Peak 2', 'North Peak 3'],
        'each is named past the ones the copies before it have just taken');
    assert.deepEqual(two.map(placement => placement.seed), [100, 101]);

    assert.deepEqual(takenNames([named, PEAK]), ['North Peak'], 'the unnamed are not names');
});

// --- The selection's own keys --------------------------------------------------

test('the selection\'s keys are the ones the canvas answers to, and no others', () => {
    assert.deepEqual(ERASE_SELECTION_KEYS, ['Delete']);
    assert.equal(isEraseSelectionKey('Delete'), true);
    assert.equal(isEraseSelectionKey('Backspace'), false);

    assert.equal(isCopyKey({ code: 'KeyC', ctrlKey: true }), true);
    assert.equal(isCopyKey({ code: 'KeyC', metaKey: true }), true, 'Cmd stands in for Ctrl');
    assert.equal(isCopyKey({ code: 'KeyC' }), false, 'the key alone is a tool shortcut waiting to be bound');
    assert.equal(isCopyKey({ code: 'KeyC', ctrlKey: true, shiftKey: true }), false, 'which opens a browser\'s inspector');
    assert.equal(isCopyKey({ code: 'KeyC', ctrlKey: true, altKey: true }), false);
    assert.equal(isPasteKey({ code: 'KeyV', ctrlKey: true }), true);
    assert.equal(isPasteKey({ code: 'KeyC', ctrlKey: true }), false);
});
