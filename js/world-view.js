/**
 * The one call that draws a world.
 *
 * A host hands over a scene and a world, and gets back the three things that
 * draw one - the ground, the sky and the weather - already standing in that
 * scene, wired to each other, and a handle with everything needed to keep the
 * picture up to date and to give it all back.
 *
 * The three are built separately on purpose and are still each a host's to
 * reach: `js/terrain.js` is the ground and the tile grid it is laid on,
 * `js/sky.js` the colour of the hour and the sun walking it, and
 * `js/weather.js` the deck, the rain and the strikes over the top. A host with
 * a scene already full of its own - which is what a game that draws a world of
 * its own has - uses whichever of them it wants and never calls this. What
 * this saves is the wiring, which is the part every host would otherwise write
 * the same way: the weather reads its hour off the sky and hands a strike back
 * to it, the water glints by however much day the sky says there is, and a
 * world's own conditions reach all three.
 *
 * **And such a host still needs the handle**, because the builder is mounted
 * over a drawn world and not over the three - `BUILDER_NEEDS` names a `world`.
 * That is `drawnWorld` in `js/drawn-world.js`: the same handle, around three
 * that already exist, building nothing and giving nothing back. The sentence
 * above was true from Phase 13 and had no answer until Phase 20 rehearsed the
 * switch on a host that drew its own three and found the stage that mounts the
 * builder could not begin.
 *
 * Nothing here runs on its own. `update(dt)` is how long the last frame took,
 * and a host that hands over nothing hands over a still world. See
 * `docs/host.md`.
 */

import { Terrain } from './terrain.js';
import { Sky } from './sky.js';
import { Weather } from './weather.js';
import { DEFAULT_ENVIRONMENT_ID } from './environment/presets.js';
import { DEFAULT_PRECIPITATION } from './support/precipitation.js';
import { DEFAULT_FOG, playedDay } from './world-conditions.js';
import { drawnWorld, seaLevelled } from './drawn-world.js';

/**
 * Draws a world into a scene.
 *
 * `environment` is the preset's id and `world` the description drawn instead of
 * it, as `Terrain` takes one: its seed, whether it has a strip, the base ranges
 * moved and the placements. `conditions` is the world's own five - the hour,
 * whether its day turns, the weather, the fog and the sea - which outrank the
 * host's own settings for as long as that world is drawn; `fog` and `weather`
 * are those settings, read where the world names neither.
 *
 * `canvas` draws the world as the one tile a build canvas is rather than as the
 * endless grid it is played over.
 *
 * @returns {object} the handle described below
 */
export function drawWorld(scene, {
    environment = DEFAULT_ENVIRONMENT_ID,
    world = {},
    conditions = null,
    canvas = false,
    fog = DEFAULT_FOG,
    weather = DEFAULT_PRECIPITATION,
    /**
     * How a game draws a thing one of its own tools placed: handed the
     * placement, it gives back the object to show, and nothing for one to be
     * drawn the way everything else is. A game that says nothing has every
     * thing drawn from its recipe, which is every game until one asks - see
     * `docs/custom-tools.md`.
     */
    drawn = null
} = {}) {
    const sky = new Sky(scene, { cycle: playedDay(conditions) });
    // Built beside the sky rather than inside it: the weather reads the hour
    // off the cycle and hands a strike back to it, which is two things talking
    // rather than one thing doing both.
    const weatherLayer = new Weather(scene, sky);
    const terrain = new Terrain(scene, environment, seaLevelled(world, conditions), { drawn });

    if (canvas === true) {
        terrain.setCanvas(true);
        terrain.setEnvironment(environment, seaLevelled(world, conditions));
    }

    const handle = drawnWorld({
        terrain,
        sky,
        weather: weatherLayer,
        fog,
        precipitation: weather,
        // Made here, so giving the world back means taking all three out of the
        // scene. A host that handed its own three over keeps them.
        owns: true
    });

    handle.setConditions(conditions);

    return handle;
}


/*
 * And the three the wiring is made of, with the four modules under them, each
 * still a host's own to reach.
 *
 * The doc at the head of this file has said since Phase 13 that a host may use
 * whichever of them it wants and never call `drawWorld`. Until Phase 20
 * rehearsed the switch on a copy of the host this package was lifted out of,
 * that was only true of a host reading a path into the package's insides: no
 * entry gave the names, so the one thing the drawing promised a host could do
 * was the one thing it could not. A game that lays ground tiles under whatever
 * it moves, draws a sky of its own and reads its own models needs `Terrain`,
 * `Sky` and the loader by name, and so does its published API.
 *
 * Re-exported whole, each of them, for the reason `js/entry-parts.js` gives:
 * they are the drawing rather than a chosen face of it. `test/drawing.test.js`
 * holds every name here against the module it came from, so a star that drops
 * one says so.
 */
export * from './terrain.js';
export * from './sky.js';
export * from './weather.js';
export * from './object-mesh.js';
export * from './terrain-normals.js';
export * from './ground-material.js';
export * from './world-record.js';
export * from './asset-loader.js';
export * from './water.js';

/*
 * And the handle itself, which names none of them. A game that drew its own
 * world reaches `drawnWorld` from here, beside `drawWorld`, because the two are
 * the one thing: a game should not have to know which of the package's files
 * the handle happens to be written in to get one. It is in a file of its own so
 * that nothing installed is needed to read it - see `js/drawn-world.js`.
 */
export * from './drawn-world.js';
