/**
 * The drawn world, around three that already exist.
 *
 * `drawWorld` in `js/world-view.js` makes the ground, the sky and the weather
 * and hands back a handle over them. This is that handle, and it is here rather
 * than there for the reason `js/view/mount.js` gives about its own split: the
 * three name the renderer and this names nothing, so a game that already draws
 * a world of its own can get the handle over the three it already made, and the
 * suite can drive every one of its calls with nothing installed.
 *
 * See `drawnWorld` below for why a game needs this at all: the builder asks for
 * the handle and not for the three.
 */

import { CYCLE_LENGTH } from './support/day-cycle.js';
import { DEFAULT_PRECIPITATION } from './support/precipitation.js';
import {
    DEFAULT_FOG, playedDay, playedFog, playedWeather, withSeaLevel
} from './world-conditions.js';

/**
 * The same handle, around three a host already has.
 *
 * `drawWorld` makes the ground, the sky and the weather and hands back a handle
 * over them. A game that already draws a world of its own has all three
 * standing in its scene and built the way it wants them - and the doc at the
 * head of this file has said since Phase 13 that such a game uses whichever of
 * them it wants and never calls `drawWorld`. This is how it then gets the
 * handle: the same object, over the three it already made, with nothing built
 * and nothing drawn.
 *
 * It exists because the builder asks for the handle and not for the three.
 * `mountBuilder` needs a `world` - `BUILDER_NEEDS` names it - and what it does
 * with one is `setWorld`, `setCanvas`, `terrain` and `sky`, four things a host's
 * own `Terrain` and `Sky` can answer between them. Without this, a game that
 * drew its own world could satisfy the mount only by building a second ground,
 * a second sky and a second weather beside the ones it already had, or by
 * writing those four members out by hand against no named shape. Phase 20 found
 * that mounting the builder on the game this package was lifted out of - which
 * draws all three itself and drives each on its own frame - was the one thing
 * the switch could not do.
 *
 * What it does *not* do is touch the three. The conditions are not applied, the
 * fog is not set and the day is not moved: a host's world is already standing
 * as that host set it, and a handle made around it would otherwise reset the
 * hour the moment it was made. Call `setConditions` when the world's own
 * conditions should come into force. `drawWorld` calls it, because there the
 * three were made a line earlier and have nothing to lose.
 *
 * @param {object} options
 * @param {object} options.terrain the ground, a `Terrain`.
 * @param {object} options.sky the sky, a `Sky`.
 * @param {object} [options.weather] the weather, a `Weather`. A game with no
 *   weather layer leaves it out: the builder never asks for one, and the two
 *   calls that drive it do nothing where there is none.
 * @param {number} [options.fog] the host's own fog setting, read where a world
 *   names none.
 * @param {string} [options.precipitation] the host's own weather setting,
 *   likewise. (`drawWorld` calls this one `weather`, there being no layer in
 *   its arguments to confuse it with.)
 * @param {boolean} [options.owns] whether `dispose` takes the three out of the
 *   scene. False by default: three a host made are that host's to give back.
 * @returns {object} the handle described above
 */
export function drawnWorld({
    terrain,
    sky,
    weather = null,
    fog = DEFAULT_FOG,
    precipitation = DEFAULT_PRECIPITATION,
    owns = false
} = {}) {
    if (terrain == null) throw new TypeError('a drawn world needs a terrain: see docs/host.md');
    if (sky == null) throw new TypeError('a drawn world needs a sky: see docs/host.md');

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
        weather,

        /** True while the world is the one tile a build canvas is. */
        get canvas() { return terrain.canvas; },

        /**
         * Draws a different world, or a different description of the same one.
         * Returns true when the ground actually changed.
         */
        setWorld(environmentId = terrain.environment?.id, next = {}, named = null) {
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
        setConditions(named = null, { fog: fogSetting = fog, weather: weatherSetting = precipitation } = {}) {
            weather?.setPrecipitation(playedWeather(named, weatherSetting));
            applyDay(named);
            sky.setFogDensity(playedFog(named, fogSetting));
            return named;
        },

        /**
         * The day a world names put into force, and nothing else about it.
         *
         * `setConditions` is a world's whole conditions and is what a game calls
         * where a world is chosen. This is the day on its own, for a game that
         * has to put the hour back while something else owns the fog: a build
         * canvas is looked at through a haze of its own, so a game that applies
         * a setting with a canvas open puts the weather and the day back and
         * leaves the fog where the canvas set it.
         *
         * The once-only decision above is held in here, which is why a game
         * cannot do this by calling `sky.setDay` itself: a world naming no hour
         * has to leave the day exactly where it is, and only this knows whether
         * the world before it was holding the day still.
         */
        applyDay,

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
            weather?.update(dt, camera, sky.getPhase());
            return light;
        },

        /**
         * Takes the whole world back out of the scene and gives back what it
         * held - where the handle made it. Three a host handed over are that
         * host's, and this does nothing to them.
         */
        dispose() {
            if (!owns) return false;
            terrain.release();
            weather?.dispose();
            sky.dispose();
            return true;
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

    return handle;
}

/**
 * A world description with its sea at the level its conditions name.
 *
 * Only a world described by placements has a sea to set: one drawn from its
 * preset is the case the generator answers from the environment itself, and
 * handing it an empty list of placements would draw bare ground instead. So a
 * description with no placements in it is passed straight back.
 *
 * Exported because `drawWorld` lays its first world itself, before the handle
 * exists, and lays it to the same reading.
 */
export function seaLevelled(world = {}, conditions = null) {
    if (world?.elements == null) return world ?? {};
    return { ...world, elements: withSeaLevel(world.elements, conditions) };
}
