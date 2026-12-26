/**
 * The precipitation vocabulary - the three conditions a world can be played in,
 * and how much of each effect they ask for.
 *
 * A world's conditions may name one of them, and the file reader holds the name
 * it reads to this list, so a world saying `stormy` is a world every reader
 * agrees about. The counts beside each name are what a renderer draws: how many
 * clouds, how opaque they are, how many raindrops, and whether it strikes.
 *
 * It is in the support layer because the runtime reads the names and the drawing
 * reads the counts, and neither may import the other. What is here is the
 * vocabulary and the table it is read from; the layout a renderer lays its rain
 * and its cloud deck out in, and the arithmetic that moves them, come with the
 * drawing. See `docs/boundary.md`.
 *
 * The host this package was lifted out of keeps a wider module of this name,
 * with its own lightning flash and the wind its clouds drift on. Those are a
 * renderer's and a game's, and whichever of them the drawing needs arrives with
 * it rather than here.
 */

/**
 * The three conditions a world can be played in, as the count of each effect
 * they ask for.
 *
 * `clear` rather than `sunny`, because a world has a night in it: a clear sky at
 * 02:00 is not a sunny one, and the word would be naming the sun at the hours
 * the sun is not up.
 */
export const PRECIPITATION = Object.freeze({
    clear:  Object.freeze({ clouds:  0, cloudOpacity: 0,    rainDrops:    0, lightning: false }),
    cloudy: Object.freeze({ clouds: 60, cloudOpacity: 0.34, rainDrops:    0, lightning: false }),
    stormy: Object.freeze({ clouds: 95, cloudOpacity: 0.45, rainDrops: 5200, lightning: true  })
});

/** The condition a world is played in unless something asks for another. */
export const DEFAULT_PRECIPITATION = 'clear';

/** Every condition by name, in the order a row should step through them. */
export const PRECIPITATION_IDS = Object.freeze(Object.keys(PRECIPITATION));

export function isPrecipitationId(id) {
    return Object.hasOwn(PRECIPITATION, id);
}
