/**
 * The day a world is played on - how long one takes, where it opens, and the
 * clock it reads as.
 *
 * A world's conditions may name the hour it is played at and whether its day
 * turns at all, and both are said in this frame: a phase runs 0 to 1 over a
 * whole day, from midnight through dawn at a quarter, noon at a half and dusk
 * at three quarters. `js/world-conditions.js` turns an hour into a phase and a
 * phase into a clock reading through the four names here.
 *
 * It is in the support layer because the runtime reads it and the drawing will:
 * what colour the sky is at a phase, and where the sun is coming from, is the
 * same cycle read for a renderer rather than for a world's description. Those
 * come with the sky, in the phase that brings the drawing; what is here is the
 * clock alone. See `docs/boundary.md`.
 *
 * The host this package was lifted out of keeps a wider module of this name,
 * which runs the cycle while a game is played - it is handed the time a frame
 * took and moves the day on by it. That is a game's loop rather than a world's
 * description, and it stayed where it was.
 */

/**
 * How long a full day takes, in seconds. Long enough that one session is not
 * played through three sunsets, short enough that somebody who starts in the
 * dark does not stay there.
 */
export const CYCLE_LENGTH = 900;

/** The phase a world opens at: mid-morning, with the day ahead of it. */
export const CYCLE_START = 0.36;

/** A phase brought back into the day it belongs to, however far outside it was. */
export function wrapPhase(phase) {
    const value = Number(phase);
    if (!Number.isFinite(value)) return 0;
    return value - Math.floor(value);
}

/** The time of day as a clock reading, for anything that shows it. */
export function clockAt(phase) {
    const minutes = Math.round(wrapPhase(phase) * 24 * 60) % (24 * 60);
    const hour = Math.floor(minutes / 60);
    return `${String(hour).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
