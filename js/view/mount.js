/**
 * `mountBuilder` - the one call a game makes to get the builder.
 *
 * It is `createBuilder` with the package's own model reader filled in, and
 * nothing else. The split is the one thing in this layer that names the
 * renderer: `js/asset-loader.js` reads a model through the loaders that come
 * with the renderer a game supplies, so a module that imports it cannot be
 * loaded where nothing is installed. Keeping that import to these few lines is
 * what lets every other module of the layer - the markup, the dock's renderer,
 * the keys, the pointer, the screen, and the whole of `js/view/builder.js` -
 * be driven in a plain runtime, with a browser left to prove the drawing.
 *
 * A game with a model pipeline of its own passes `models` and reaches
 * `createBuilder` directly; this import is then never read.
 *
 * See `docs/host.md` for every option, and `js/view/builder.js` for what the
 * handle carries.
 */

import * as loaders from '../asset-loader.js';
import { createBuilder } from './builder.js';

/** The package's own model reader, which is what a game gets unless it passes one. */
export const BUILDER_MODELS = Object.freeze({
    AssetRefused: loaders.AssetRefused,
    readModel: loaders.readModel,
    placedModel: loaders.placedModel,
    registerAsset: loaders.registerAsset,
    keepModel: loaders.keepModel,
    forgetModel: loaders.forgetModel,
    hasAssetModel: loaders.hasAssetModel,
    assetModel: loaders.assetModel
});

/**
 * Mounts the builder on a page.
 *
 * @param {object} options every row of `docs/host.md`. The four with no default
 *   are `renderer`, `scene`, `camera` and `world` - the drawn world `drawWorld`
 *   hands back - because no package can make those up.
 * @returns {object} the handle `js/view/builder.js` describes.
 */
export function mountBuilder(options = {}) {
    return createBuilder({ models: BUILDER_MODELS, ...options });
}

export { createBuilder, BUILDER_NEEDS } from './builder.js';

/*
 * And what `BUILDER_NEEDS` asks the other way round: every option the mount
 * takes, and which of a game's own are not among them. `createBuilder` refuses
 * one, because an option the mount does not take is read by nothing and
 * defaulted over in silence - see `js/mount-options.js`. They are on the
 * `./editor` entry as well, which names no renderer, for a game that would
 * rather check the spelling in a test than on a page.
 */
export * from '../mount-options.js';

/*
 * And the two of the layer a host draws its *own* screen with.
 *
 * `js/view/panel-view.js` is the row builder every panel that edits declared
 * ranges is drawn from, and `js/view/store.js` is the browser's own storage for
 * a kept world and a kept model library. Both were the host's before this
 * package took them, and both are still read by a host outside the builder: its
 * settings, its pause menu and its modes are its own panels, drawn with the
 * same rows, and what it kept under its own keys is read back with the same
 * store.
 *
 * Phase 20 found them reachable from no entry while the port map said the host
 * deletes its copies - which between them say a host's own panels stop being
 * drawable the day it switches. They are here, on the view layer's own entry,
 * because that is what this file is: a host that wants the mount and nothing
 * else imports `mountBuilder` and reads none of them.
 */
export * from './panel-view.js';
export * from './store.js';

// And the list a row is walked and pointed at through, which is the third of the
// view layer a host keeps using outside the builder: its own screens are lists
// of rows, and the port map says it passes `ListView`, `followPointers`,
// `listPointerPoint` and `forgetPointer` on from here rather than keeping a copy
// of the walk. Found by the same reading as the two above.
export * from './list-view.js';
