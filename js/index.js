// The builder's entry: what a host imports in place of a copy of the builder.
//
// One import opens the builder. Everything the editor is made of is in
// `js/entry-parts.js` and comes through here unchanged; the two names below are
// what that file cannot carry, because each of them reaches the renderer the
// host supplies:
//
// - `drawWorld` turns a world into a scene - the ground, the sky and the
//   weather, wired to each other and to the world's own conditions. A host
//   hands what it gives back to the mount, which is why the two travel
//   together.
// - `mountBuilder` puts the builder on the page: its markup, its handlers and
//   its stylesheet, over that drawn world. `createBuilder` is the same call
//   without the package's own model reader, for a host with a model pipeline
//   of its own, and `BUILDER_NEEDS` is the four things neither can make up.
//
// Both are reachable on their own subpaths as well - `/drawing` and `/mount` -
// for a host that wants one without the other: a game that draws worlds and
// never opens a builder pulls in neither the editor nor the mount, which is the
// argument D1 made for the runtime entry on `/environment`.
//
// **Why the split.** `three` is an optional peer and the package ships no copy
// of it, so these three lines cannot be loaded where nothing is installed. The
// rest of the entry can, and does: `npm test` runs on a bare checkout and
// `test/entry.test.js` imports `js/entry-parts.js` and holds every name in it
// against the module it came from. The renderer's half is checked the way the
// rest of the drawing is - as text here, in `test/drawing.test.js`, and for
// real in a browser by `tools/view-check.mjs`, which loads this file. It is the
// same two-line split Phase 14 made between `js/view/mount.js` and
// `js/view/builder.js`, one layer up.
//
// This and `js/entry-parts.js` are the two modules outside the layers
// `docs/boundary.md` sets out: a host imports this one, and it reaches whatever
// it has to to answer it.

export * from './entry-parts.js';

// Named rather than starred, both of them. A star export drops a name two
// modules declare and drops it in silence, which is the failure
// `test/entry.test.js` was written for; a named re-export of a name already
// taken is a syntax error, so these four fail at the import rather than at the
// first call that finds one missing.
export { drawWorld } from './world-view.js';
export { mountBuilder, createBuilder, BUILDER_NEEDS, BUILDER_MODELS } from './view/mount.js';
