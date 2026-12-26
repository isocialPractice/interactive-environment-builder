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
