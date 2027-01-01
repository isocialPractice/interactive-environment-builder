/**
 * Every option the mount takes, as a list, and the reading that says which of
 * a game's own are not on it.
 *
 * `BUILDER_NEEDS` has always named the five a game cannot be answered for, and
 * `createBuilder` refuses a mount that leaves one out. This is the same
 * question asked the other way round: not "is one missing" but "is one of
 * these not an option at all".
 *
 * It exists because of what an option the mount does not take costs. Every
 * option is a parameter with a default, so a name the mount does not know is
 * read by nothing and defaulted over in silence. `loadedWorldsKey` for
 * `loadedWorldKey` is one letter, and what it does is leave the builder reading
 * the world a person loaded under the package's own key rather than under the
 * game's - which is every world that person ever loaded, gone, with no error
 * anywhere and nothing on the screen to say why. The three storage names and
 * the four store names are all of that kind: each is a name a game already
 * wrote under, and each is silent when it is misspelt.
 *
 * So `createBuilder` refuses one, the way it refuses a missing need. A line
 * that does nothing is never what a game meant by writing it, and the first
 * time the page opens is a better moment to hear about it than the day somebody
 * notices their worlds are not there.
 *
 * A game reads the list itself where it would rather know before the page is
 * opened at all - a test over the one module its options are declared in,
 * which is what `docs/migrating-a-host.md` has a host write:
 *
 *     import { unknownMountOptions } from '<the package>/editor';
 *     assert.deepEqual(unknownMountOptions(builderMountOptions(game)), []);
 *
 * It is on the `./editor` entry as well as the mount's own for that reason:
 * `./mount` and the package's entry both reach the renderer a game supplies,
 * and a game checking a list of names in a plain runtime should not have to
 * install one.
 *
 * Not `BUILDER_OPTIONS`: `js/builder-settings.js` has carried that name since
 * Phase 12 for the builder's own preference rows, and a star export drops a
 * name two modules declare - which is what `test/entry.test.js` caught the
 * moment this module was first written under it. The mount is what these are
 * options on, and `docs/host.md` calls it that throughout.
 *
 * Pure module with no DOM or Three.js dependency.
 */

/**
 * The names `createBuilder` reads itself, which `createViewSession` never sees:
 * where the markup goes, and what to do about the stylesheet.
 */
export const MOUNT_OWN_OPTIONS = Object.freeze(['container', 'stylesheet']);

/**
 * The one name `createViewSession` takes that the mount does not: the markup,
 * which `createBuilder` makes and passes on itself. A game passing elements of
 * its own to the mount would have them dropped, so it is refused like any other
 * name the mount does not take; a game driving the session directly passes it.
 */
export const SESSION_OWN_OPTIONS = Object.freeze(['elements']);

/**
 * Every option `mountBuilder` and `createBuilder` take - `docs/host.md`'s rows,
 * in the order the session declares them, with the mount's own two at the end.
 *
 * Written out rather than read off the signature, because a signature is not
 * readable at run time and a package may not read its own source. What holds
 * the two together is `test/mount-options.test.js`, which parses
 * `js/view/session.js` for the names it destructures and fails on any
 * difference - so an option added to the session and not to this list is a
 * failed test rather than an option a game is told it may not pass.
 */
export const MOUNT_OPTIONS = Object.freeze([
    // What the game already has
    'renderer', 'scene', 'camera', 'world', 'win',
    // Where what a person chose is kept
    'storage', 'settingsKey', 'paletteKey', 'loadedWorldKey', 'store',
    // The game's own answers
    'vehicles', 'models', 'heightUnit', 'optionMarks', 'art',
    'hidden', 'controlsOpen', 'chosenEnvironment', 'wantsStrip', 'mayOpen', 'keepsWorld',
    'restoreConditions',
    // The format
    'formats', 'formatName', 'suffix', 'description', 'starterFolder',
    // The world as it is drawn
    'reach', 'far', 'fog', 'canvasFog',
    // The navigation, and the tools
    'navigation', 'tools', 'without',
    // And the mount's own
    ...MOUNT_OWN_OPTIONS
]);

/** True for a name the mount takes. */
export function isMountOption(name) {
    return MOUNT_OPTIONS.includes(name);
}

/**
 * Every name in a game's options that the mount does not take, in the order
 * the object carries them.
 *
 * Own enumerable keys only, and symbols are left alone: a game filing something
 * of its own under a symbol is not writing an option and is not misspelling
 * one. Anything that is not an object reads as no names at all, which is what a
 * mount with nothing passed is.
 *
 * @param {object} options what a game would hand `mountBuilder`.
 * @returns {string[]} the names it does not take, which is empty for a game
 *   that has spelt every one of them.
 */
export function unknownMountOptions(options) {
    if (options == null || typeof options !== 'object') return [];
    return Object.keys(options).filter(name => !isMountOption(name));
}
