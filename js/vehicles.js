/**
 * Vehicles - what the people who play a game built on this package travel in,
 * registered by the game and never known to the builder.
 *
 * The simulator this builder was lifted out of had five aeroplanes in a module
 * of its own, and five of the builder's modules imported it: the tile that
 * offers them, what a loaded model travels like, where a world is entered
 * from, whether a model can be used as one, and the field a world file carries.
 * A package that shipped that module would be a package that decides what a car
 * is, and every new kind of game would be a release of it. So the list is the
 * game's, handed in at the mount, and this is the shape it is handed in:
 *
 *     const vehicles = vehicleRegistry([
 *         { id: 'city-car', name: 'CITY CAR', note: 'a small runabout',
 *           footprint: { width: 2, length: 4 }, clearance: 2 },
 *         { id: 'delivery-van', name: 'DELIVERY VAN', note: 'slower, and it carries things',
 *           footprint: { width: 2.4, length: 6 }, clearance: 3 }
 *     ]);
 *
 * `docs/host.md` is the contract, with the whole of what a kind may declare.
 *
 * **Two questions wear one name in the source, and they are two here.** A game
 * asked `isPlaneId` both to check that a field held an id at all and to say
 * whether it had an aeroplane by that name, because for one game with five
 * aeroplanes those are the same question. For a package they are not:
 *
 * | Reading | Whose question | Answers |
 * | --- | --- | --- |
 * | `isVehicleId(id)` | the package's | Whether a value is a thing a vehicle can be called: the field's own shape, which every reader holds. |
 * | `vehicleKnown(vehicles, id)` | the game's | Whether *this* game has a kind by that name. |
 *
 * Telling them apart is what lets one world file open in every game the package
 * serves. A reader that refused an id it did not know would refuse a driving
 * game's world to a flight simulator - the whole world, its ground and its
 * buildings, over one field - so the readers hold the shape and carry the id,
 * and a game that wants the simulator's strictness asks `vehicleKnown` of what
 * it read and refuses for itself. See `docs/host.md`.
 *
 * **A registry that is empty is empty.** It knows no id, offers no card and has
 * no first kind, and a game with one still builds worlds: it is the vehicle
 * tools that go quiet, and the field a world carries is carried either way.
 *
 * Pure module with no DOM or Three.js dependency, and it imports nothing: it is
 * read by the file, by the models a page loads, by the start point and by the
 * element editor, and importing any of them would be a cycle.
 */

/** The id that names no kind: what a model travels like in a game that registered none. */
export const NO_VEHICLE_ID = '';

/** The longest an id and a name may be. */
export const VEHICLE_ID_LIMIT = 40;
export const VEHICLE_NAME_LIMIT = 40;

/**
 * The room a kind needs where it is not said: a square metre of ground and a
 * couple of metres over it, which is a person on foot. A first person game
 * registers a kind and says nothing more about it, and the builder has a
 * footprint to reserve and a clearance to hold a roof against.
 */
export const DEFAULT_FOOTPRINT = Object.freeze({ width: 1, length: 1 });
export const DEFAULT_CLEARANCE = 2;

/**
 * True for a value that is a thing a vehicle can be called.
 *
 * **The field's own shape, and nothing about any game.** An id is a run of
 * visible characters with no space in it and no colon: no space because it is
 * read back out of a file and written into a panel, and no colon because a
 * colon is how this format names a thing it carries rather than a thing a game
 * registered - `asset:a-0123456789abcdef` is a model the file holds, and
 * `js/asset-fit.js` reads it. A game that registered `asset:car` would have
 * written a world nothing could tell apart from a world naming a model.
 *
 * The empty string is not an id. It is `NO_VEHICLE_ID`, which says that no kind
 * is named at all, and the two readings that take it say so where they stand.
 */
export function isVehicleId(id) {
    return typeof id === 'string'
        && id.length > 0
        && id.length <= VEHICLE_ID_LIMIT
        && !/[\s:\u0000-\u001f\u007f]/.test(id);
}

/** A footprint: how much ground a kind stands on, in world units. */
function footprintOf(value) {
    const width  = Number.isFinite(value?.width)  && value.width  > 0 ? value.width  : DEFAULT_FOOTPRINT.width;
    const length = Number.isFinite(value?.length) && value.length > 0 ? value.length : DEFAULT_FOOTPRINT.length;
    return Object.freeze({ width, length });
}

/**
 * The heights above the ground a start point may be set at for a kind, in feet
 * - `{ low, high, default }` - or null for a kind that says nothing, which
 * leaves the band the start point declares.
 *
 * Feet because feet is what the file carries: a band in anything else would be
 * a band that disagreed with the figure a world is saved with. The panel writes
 * it out in whichever scale the game reads heights in, as it already does.
 *
 * This is the one row of a kind the package itself reads, and it is here
 * because a game whose people walk or drive starts them on the ground, where
 * the builder's own floor - a hundred feet up, which is right for an aeroplane
 * - is a hundred feet of air under a car.
 */
function startOf(value) {
    if (value == null) return null;
    const low  = Number.isFinite(value.low)  ? value.low  : 0;
    const high = Number.isFinite(value.high) ? value.high : low;
    if (high < low) return null;
    const asked = Number.isFinite(value.default) ? value.default : low;
    return Object.freeze({ low, high, default: Math.min(Math.max(asked, low), high) });
}

/** True for a value that is a kind a game can register. */
export function isVehicleKind(value) {
    return value != null
        && typeof value === 'object'
        && !Array.isArray(value)
        && isVehicleId(value.id)
        && typeof value.name === 'string'
        && value.name.trim() !== ''
        && value.name.length <= VEHICLE_NAME_LIMIT;
}

/**
 * One kind, declared: frozen, with everything it left out filled in, so the
 * builder reads one shape whatever a game troubled to say.
 *
 * Throws for a value that is no kind, as `js/mode-types.js` throws for a
 * declaration that is no mode type and for the same reason: a game registering
 * something that is not a vehicle has made a mistake in its own code, and the
 * mistake is the mount's rather than the first press of a tile's.
 *
 * | Row | What it is | Where it is read |
 * | --- | --- | --- |
 * | `id` | What a world file carries. Required. | The file, the panel's cards |
 * | `name` | What the card is labelled. Required. | The panel's cards |
 * | `note` | The line under the label, saying what the kind is like. `''` for none. | The panel's cards |
 * | `art` | The mark the card draws, by the name the art is held under, or null for a card with none. | The panel's cards |
 * | `footprint` | How much ground it stands on, `{ width, length }` in world units. | What the builder reserves for it |
 * | `clearance` | How much room it needs over the ground, in world units: what says whether a roof is something it can rest on. | The same |
 * | `start` | The heights a start point may be set at for it, `{ low, high, default }` in feet, or null for the builder's own band. | `js/start-point.js` |
 * | `fields` | Rows the panel shows for this kind, declared the way an element declares its ranges. The package carries them and reads none of them. | The game's own panel section |
 */
export function vehicleKind(value) {
    if (!isVehicleKind(value)) {
        throw new Error(`Not a vehicle kind: ${JSON.stringify(value ?? null)}`);
    }
    return Object.freeze({
        id: value.id,
        name: value.name.trim(),
        note: typeof value.note === 'string' ? value.note.trim() : '',
        art: typeof value.art === 'string' && value.art !== '' ? value.art : null,
        footprint: footprintOf(value.footprint),
        clearance: Number.isFinite(value.clearance) && value.clearance >= 0 ? value.clearance : DEFAULT_CLEARANCE,
        start: startOf(value.start),
        fields: Object.freeze({ ...(value.fields ?? {}) })
    });
}

/**
 * The kinds a game registered, in the order its cards are drawn - which is the
 * order it gave them, the first being the one a world is travelled in until one
 * is chosen.
 *
 * Frozen, and every kind in it frozen, so nothing that reads the registry can
 * rewrite what a game declared. Two kinds with one id is a mistake the mount
 * reports rather than a card that silently wins.
 */
export function vehicleRegistry(kinds = []) {
    const list = [...(kinds ?? [])].map(vehicleKind);
    const seen = new Set();
    for (const kind of list) {
        if (seen.has(kind.id)) throw new Error(`Two vehicle kinds called ${JSON.stringify(kind.id)}`);
        seen.add(kind.id);
    }
    return Object.freeze(list);
}

/** What a game that registered nothing has, which every reading below answers from. */
export const NO_VEHICLES = vehicleRegistry([]);

/** Every id a game registered, in the order its cards are drawn. */
export function vehicleIds(vehicles = NO_VEHICLES) {
    return vehicles.map(kind => kind.id);
}

/** The kind an id names, or null for one this game has not got. */
export function vehicleById(vehicles = NO_VEHICLES, id = null) {
    return vehicles.find(kind => kind.id === id) ?? null;
}

/**
 * True for an id this game has a kind by.
 *
 * **The game's question, not the format's.** A world carrying an id this
 * answers no to is a world built in another game, and it still opens: see the
 * table at the top of this file.
 */
export function vehicleKnown(vehicles = NO_VEHICLES, id = null) {
    return vehicleById(vehicles, id) != null;
}

/**
 * The kind a world is travelled in until one is chosen, which is the first a
 * game registered - and `NO_VEHICLE_ID` for a game that registered none, there
 * being no kind to name.
 */
export function defaultVehicleId(vehicles = NO_VEHICLES) {
    return vehicles[0]?.id ?? NO_VEHICLE_ID;
}

/**
 * The cards the panel draws for a game's own kinds: the id, the label, the line
 * read out under it, the mark and whether this one is the world's.
 *
 * The shape is the palette's own card, so the section that offers vehicles
 * draws them with the tiles every other section is drawn with. The tile that
 * holds the section is the game's own tool, which Phase 17 opens; this is what
 * that tool puts in it.
 */
export function vehicleCards(vehicles = NO_VEHICLES, chosen = null) {
    return vehicles.map(kind => ({
        id: kind.id,
        label: kind.name,
        name: kind.note === '' ? kind.name : `${kind.name} - ${kind.note}`,
        art: kind.art,
        live: kind.id === chosen
    }));
}

/** The rows a game's panel shows for one of its kinds, and `{}` for a kind that declares none. */
export function vehicleFields(vehicles = NO_VEHICLES, id = null) {
    return vehicleById(vehicles, id)?.fields ?? Object.freeze({});
}

/** How much ground a kind stands on, and the builder's own where the game has no kind by that name. */
export function vehicleFootprint(vehicles = NO_VEHICLES, id = null) {
    return vehicleById(vehicles, id)?.footprint ?? DEFAULT_FOOTPRINT;
}

/** How much room a kind needs over the ground, and the builder's own where there is no such kind. */
export function vehicleClearance(vehicles = NO_VEHICLES, id = null) {
    return vehicleById(vehicles, id)?.clearance ?? DEFAULT_CLEARANCE;
}

/**
 * The heights a start point may be set at for a kind, in feet, or null for a
 * kind that declares none and for an id this game has not got - which leaves
 * the band `js/start-point.js` declares, the one every world already saved was
 * written inside.
 */
export function vehicleStart(vehicles = NO_VEHICLES, id = null) {
    return vehicleById(vehicles, id)?.start ?? null;
}
