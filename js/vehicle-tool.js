/**
 * The vehicle tool, made out of the parts a host has.
 *
 * Until Phase 17 this tile was a row on the package's own list, with a game's
 * words on it - the simulator this package was lifted out of calls it INSERT
 * PLANE - because the list was closed and there was nowhere else for it to be.
 * It was the one row on that list that belonged to a game, and the plan said so
 * where it was declared.
 *
 * Now it is a definition like any host's, and `js/custom-tools.js` is how it
 * joins a palette. **Nothing here reaches into the package by a path a host
 * could not use**: it is `defineTool` and two sections in the words of
 * `js/mode-types.js`, exactly as a game would write them. That is the point of
 * it. If the tile could not be made this way, the public parts would be short,
 * and the answer would be to add to them rather than to keep a private way
 * round - see `docs/custom-tools.md`.
 *
 * A game that wants the tile adds it:
 *
 *     const { mountBuilder, vehicleTool } = packageEntry;
 *     mountBuilder({ ...needs, tools: [vehicleTool({ label: 'INSERT CAR' })] });
 *
 * where `packageEntry` is this package's own entry, imported by its name - the
 * whole call is written out in `docs/custom-tools.md`. It is written that way
 * here rather than as the import a game writes because the boundary check reads
 * every specifier under `js/` and the package may not name itself.
 *
 * A game that does not has no vehicle tile, and still builds a world: the
 * world's vehicle and its start point are both optional fields, and a world
 * already carrying either still draws it and still saves it.
 *
 * **The two sections are roles, not subjects.** What makes the first section
 * the vehicle's is `role: SECTION_VEHICLE`, not the word in its angle brackets:
 * the subject is the host's own - `flight:plane` in the simulator, `demo:car`
 * in a driving game - and the builder answers the role. The subject is what the
 * section is *called*, in the host's vocabulary; the role is what it *is*.
 *
 * Pure module with no DOM or Three.js dependency.
 */

import { defineTool } from './custom-tools.js';
import { SECTION_VEHICLE, SECTION_START_POINT, BUILDER_ART } from './build-tools.js';
import { mode } from './mode-types.js';

/**
 * The id the tile carries unless a host names another, and the subjects its
 * two sections are declared under.
 *
 * `plane` is a plain id where the rest of this file asks for `<host>:<name>`,
 * and that is deliberate: the key a person moved for this tile is stored under
 * its id and the simulator's own mark is named for it, so the tool has to be
 * definable under the plain name a host already wrote down. An id may be plain
 * where what a host already stored needs it to be.
 */
export const VEHICLE_TOOL_ID = 'plane';

/** The words the tile carries unless a host writes its own. */
export const VEHICLE_TOOL_LABEL = 'INSERT VEHICLE';

/**
 * The tile's art, which this project ships with the rest of the palette's.
 *
 * It is the one piece of art a host's tool has by default, and the reason is
 * that this tool's row shipped with art on it: the drawing is in
 * `assets/builder/`, named for the tile's id, and `test/build-art.test.js`
 * holds every address the code names against what actually ships. A tile with
 * no art would have left a drawing in the folder that nothing names, and a game
 * adding the tile drawing its own mark before it can press it. A game that
 * wants its own passes `mark`.
 */
export const VEHICLE_TOOL_MARK = `${BUILDER_ART}/${VEHICLE_TOOL_ID}.svg`;

/**
 * The ready-made definition: two sections, the vehicle's and the start point's,
 * with the host's own id, words, key, mark and subjects on them.
 *
 * Every field has an answer a game can take as it stands, so the smallest call
 * that gets the tile is `vehicleTool()`. What a game is most likely to write
 * for itself is the label and the two subjects: the label is on the tile, and
 * the subjects are what its sections are called where a person reads what the
 * tool does.
 *
 * @param {object} [options]
 * @param {string} [options.id] the tile's id, which its stored key is kept under.
 * @param {string} [options.label] the words on the tile.
 * @param {string} [options.hint] the line a resting pointer reads.
 * @param {string} [options.heading] what its panel is headed.
 * @param {string} [options.key] the key it asks for, from `TOOL_KEY_POOL`.
 * @param {string} [options.mark] the address of the tile's art, which defaults
 *   to the drawing this project ships - see `VEHICLE_TOOL_MARK`. Pass null for
 *   a tile that shows its label, as any host's tool with no art does.
 * @param {string} [options.after] the tile it follows on the palette.
 * @param {string} [options.vehicle] the subject its first section is declared
 *   under - what this game calls the thing its players travel in.
 * @param {string} [options.startPoint] and the subject of its second.
 * @param {string} [options.vehicleHeading] what the first section is headed.
 * @param {string} [options.startHeading] and the second.
 * @returns {object} a definition, frozen, for `mountBuilder`'s `tools`.
 */
export function vehicleTool({
    id = VEHICLE_TOOL_ID,
    label = VEHICLE_TOOL_LABEL,
    hint = 'Choose what a world is travelled in, and where a run on it starts',
    heading = label,
    key = 'Digit1',
    mark = VEHICLE_TOOL_MARK,
    after = 'city',
    vehicle = 'vehicle',
    startPoint = 'start-point',
    vehicleHeading = 'SELECT VEHICLE',
    startHeading = 'SELECT STARTING POINT'
} = {}) {
    return defineTool({
        id,
        label,
        hint,
        heading,
        key,
        ...(mark == null ? {} : { mark }),
        after,
        mindsLasso: false,
        sections: [
            {
                id: 'vehicle',
                mode: mode('insert', 'asset', vehicle),
                role: SECTION_VEHICLE,
                heading: vehicleHeading
            },
            {
                id: 'start',
                mode: mode('insert', 'config', startPoint),
                role: SECTION_START_POINT,
                heading: startHeading
            }
        ]
    });
}
