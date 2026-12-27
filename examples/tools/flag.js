/**
 * INSERT FLAG - a tool made of data, and no code at all.
 *
 * This is the shorter of the demo page's two own tools and the one to copy
 * first: it is a list of cards and two declared ranges, and the package does
 * every bit of the work. There is no handler here, so there is nothing in it
 * that can go wrong at a press.
 *
 * It has two sections, each in the words of the package's own vocabulary:
 *
 * - **`Insert asset<demo:flag>`** - three cards. Press one and the next click
 *   on the ground puts that flag down, previewed under the pointer first; press
 *   another with one in hand and it swaps for the new one where it stands. What
 *   it puts down is an ordinary placement from then on, so it is picked up and
 *   turned with Select and the gumball, listed in the outliner, taken by Erase,
 *   copied, pasted, undone, redone and saved like anything else on the canvas.
 * - **`Insert config<demo:meeting-point>`** - one point the world holds, at most
 *   one of it, so a second click moves it rather than adding another. It is
 *   kept in the world file under this page's own name, by D10, and a builder
 *   that has never heard of this page keeps it and writes it back untouched.
 *
 * Every name here is the demo page's own placeholder, not a real game's: a
 * flag, a height, a meeting point. Nothing in it knows what a plane, a car or a
 * race is, which is the whole point of the exercise.
 *
 * It imports from the package's own entries and never by a path into `js/` -
 * `node tools/check-boundary.mjs` reads this folder and fails on one that does.
 */

import { defineTool, mode, scalar, choice } from '../../js/entry-parts.js';

/** What this page files its own data under: the half of a tool's id before the colon. */
export const DEMO = 'demo';

/**
 * The three flags, as recipes of parts.
 *
 * A card's `recipe` is `{ parts }` - the parts the thing is built from, each a
 * shape with a size, a place and a colour - which is what the file already
 * carries for every object standing on a built world. So a flag is an object
 * placement and needs no new kind of placement, and no change to the format, to
 * be saved. A colour is a number, as the file writes one. See
 * `docs/custom-tools.md`.
 */
const FLAGS = [
    {
        id: 'demo-flag-tall',
        label: 'TALL',
        name: 'Tall flag - a high pole with a small banner',
        recipe: { parts: [
            { shape: 'box', size: [0.2, 8, 0.2], at: [0, 4, 0], color: 0xd8d8d8 },
            { shape: 'box', size: [2.4, 1.4, 0.1], at: [1.3, 7.2, 0], color: 0xc8402f }
        ] },
        host: { kind: 'tall' }
    },
    {
        id: 'demo-flag-short',
        label: 'SHORT',
        name: 'Short flag - a low pole with a wide banner',
        recipe: { parts: [
            { shape: 'box', size: [0.2, 3.4, 0.2], at: [0, 1.7, 0], color: 0xd8d8d8 },
            { shape: 'box', size: [2.8, 1.6, 0.1], at: [1.5, 2.6, 0], color: 0x2f6ec8 }
        ] },
        host: { kind: 'short' }
    },
    {
        id: 'demo-flag-marker',
        label: 'MARKER',
        name: 'Marker - a post with no banner at all',
        recipe: { parts: [
            { shape: 'cylinder', size: [0.4, 1.6, 0.4], at: [0, 0.8, 0], color: 0xe8c83c }
        ] },
        host: { kind: 'marker' }
    }
];

/** The definition the demo page hands `mountBuilder`. */
export const flagTool = defineTool({
    id: `${DEMO}:flag`,
    label: 'INSERT FLAG',
    hint: 'Place a flag, and set where everybody meets',
    heading: 'INSERT FLAG',
    key: 'Digit4',
    // After Insert City, which is where the palette's own inserting tools end.
    after: 'city',
    mindsLasso: false,
    sections: [
        {
            id: 'flag',
            mode: mode('insert', 'asset', `${DEMO}:flag`),
            heading: 'SELECT A FLAG',
            cards: FLAGS,
            // The rows under the cards, declared the way an element declares
            // its own: the renderer draws them, steps them and reads them back,
            // and this page writes no field of its own.
            ranges: {
                height: scalar(1, 12, 8),
                facing: choice(['north', 'east', 'south', 'west'], 'north')
            },
            status: { text: 'Choose a flag, then click the ground to place it.' }
        },
        {
            id: 'meeting-point',
            mode: mode('insert', 'config', `${DEMO}:meeting-point`),
            heading: 'MEETING POINT',
            ranges: { radius: scalar(2, 60, 12) },
            status: { text: 'Click the ground to set where everybody meets. A second click moves it.' }
        }
    ]
});
