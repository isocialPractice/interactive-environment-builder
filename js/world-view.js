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
 * Nothing here runs on its own. `update(dt)` is how long the last frame took,
 * and a host that hands over nothing hands over a still world. See
 * `docs/host.md`.
 */

import { Terrain } from './terrain.js';
import { Sky } from './sky.js';
import { Weather } from './weather.js';
import { DEFAULT_ENVIRONMENT_ID } from './environment/presets.js';
import { CYCLE_LENGTH } from './support/day-cycle.js';
import { DEFAULT_PRECIPITATION } from './support/precipitation.js';
import {
    DEFAULT_FOG, playedDay, playedFog, playedWeather, withSeaLevel
} from './world-conditions.js';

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

    // The day the world last asked for, as the pair it asked for. Held because
    // `setConditions` is called whenever any setting is applied, and a call
    // that put the sun back to the world's hour each time would make an
    // unrelated row reset the time of day. Null while the world names none.
    let day = null;

    const handle = {
        /** The ground and the tile grid it is laid on. */
        terrain,
        /** The colour of the hour, the fog, the sun and the fill. */
        sky,
        /** The deck, the rain, the strikes and the body the light comes from. */
        weather: weatherLayer,

        /** True while the world is the one tile a build canvas is. */
        get canvas() { return terrain.canvas; },

        /**
         * Draws a different world, or a different description of the same one.
         * Returns true when the ground actually changed.
         */
        setWorld(environmentId = environment, next = {}, named = conditions) {
            return terrain.setEnvironment(environmentId, seaLevelled(next, named));
        },

        /**
         * Puts the world as one tile or as the endless grid. Returns true when
         * the mode actually changed; the caller draws the world again
         * afterwards, which is what lays the tiles the new mode wants.
         */
        setCanvas(on = false) {
            return terrain.setCanvas(on);
        },

        /**
         * Puts the fog, the weather and the day a world names into force: the
         * world's own where it names one, and the host's setting otherwise.
         *
         * **A world naming neither hour nor day leaves the day exactly as it
         * is.** This is called whenever any setting is applied, and a call that
         * put the sun back each time would make an unrelated row reset the time
         * of day. The running day is only put back when the world before it was
         * holding the day still - otherwise a world drawn at a held dusk would
         * hold the next world at it too.
         *
         * A world that does name one is applied once and not again, by the pair
         * it asks for, so the hour is set when the world is chosen and the day
         * runs on from there.
         *
         * `fog` is the host's own setting, which a host looking at a canvas
         * through a haze of its own passes in place of: the fog a world names
         * is its own, and what a builder looks at its world through is the
         * builder's.
         */
        setConditions(named = null, { fog: fogSetting = fog, weather: weatherSetting = weather } = {}) {
            weatherLayer.setPrecipitation(playedWeather(named, weatherSetting));
            applyDay(named);
            sky.setFogDensity(playedFog(named, fogSetting));
            return named;
        },

        /**
         * Draws the ground around a point and releases the ground far behind
         * it, `budget` tiles of it per call. Returns true when the point moved
         * onto a different tile.
         */
        focusOn(x, z, budget = 1) {
            return terrain.focusOn(x, z, budget);
        },

        /**
         * One frame: the day moves on, the water moves with it and glints by
         * however much day there is, and the weather is drawn where the camera
         * now is.
         *
         * `dt` is how long the last frame took. Handed 0 - a paused world, or
         * one held behind a title screen - the day waits, the water holds still
         * and the weather is still placed, because the camera may have been
         * moved by something that is not time.
         *
         * Returns the light now in force.
         */
        update(dt = 0, camera = null) {
            const light = sky.update(dt);
            terrain.updateWater(dt, sky.getDaylight());
            weatherLayer.update(dt, camera, sky.getPhase());
            return light;
        },

        /** Takes the whole world back out of the scene and gives back what it held. */
        dispose() {
            terrain.release();
            weatherLayer.dispose();
            sky.dispose();
        }
    };

    /** The day a world asks for, applied once rather than on every call. */
    function applyDay(named) {
        const wanted = playedDay(named);
        const key = JSON.stringify(wanted);
        const names = named != null
            && (Object.hasOwn(named, 'hour') || Object.hasOwn(named, 'dayTurns'));

        if (!names) {
            if (day == null) return;
            sky.setDay({ length: CYCLE_LENGTH, phase: sky.getPhase() });
            day = null;
            return;
        }
        if (day === key) return;
        sky.setDay(wanted);
        day = key;
    }

    handle.setConditions(conditions);

    return handle;
}

/**
 * A world description with its sea at the level its conditions name.
 *
 * Only a world described by placements has a sea to set: one drawn from its
 * preset is the case the generator answers from the environment itself, and
 * handing it an empty list of placements would draw bare ground instead. So a
 * description with no placements in it is passed straight back.
 */
function seaLevelled(world = {}, conditions = null) {
    if (world?.elements == null) return world ?? {};
    return { ...world, elements: withSeaLevel(world.elements, conditions) };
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
