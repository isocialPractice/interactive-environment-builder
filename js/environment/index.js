// The environment runtime's entry: what a host's own API reads a built world
// through, so the builder that writes a world and the runtime that reads it
// stay one package and one format.
//
// What is here arrives phase by phase. Today it is the base - the height and
// colour field a world is drawn on, the elements it is described in terms of,
// the regions an element is drawn through, and the seams and water surfaces
// that let one world be laid beside another - the passes over that base: what
// an erasure takes out of the placements laid before it, what the sculpt tools
// do to the ground, and the assembled worlds a canvas starts from - the
// placements that stand on a built world: what a group of them is, the
// buildings and roads they are assembled from, how a road joins another, where
// a world is entered from, the region a gesture draws, the models a page loads,
// the conditions a world is played in and the three fields the outliner writes
// - the vehicles a game registered, which the builder asks about and never
// knows - and the file: the document a built world is written as, and the
// reading that refuses a file which is not a world and holds the rest to what
// the builder allows.
//
// What is not here, and must not be, is the file dialogue.
// `js/environment-io.js` opens the browser's own pickers, so it is the view
// layer and is carried by the builder's entry instead: a game that only reads
// worlds must not be able to open one through this entry. See
// `docs/boundary.md`.
//
// The modules are re-exported whole, because they are the runtime rather than
// a chosen face of it: a game drawing its own tiles reads the field, the
// colours and the strips off them. `test/entry.test.js` holds that every name
// each of them exports is a name this entry carries, so nothing is lost to a
// collision between two of them and nothing a later phase adds is left
// unreachable.
//
// It imports nothing but `js/support/`, its own folder and the file beside it,
// which is the layer rule for this entry in `docs/boundary.md`. That is what
// keeps a game that only reads worlds from pulling in the builder, a renderer
// or a document.

export { VERSION } from '../support/version.js';
export {
  ENVIRONMENT_FORMAT,
  ENVIRONMENT_FILE_SUFFIX,
  READABLE_FORMATS,
  readsFormat,
} from '../support/format.js';

// The support layer, whole. Four names of the clock and four of the weather were
// all this entry carried of it until Phase 20 rehearsed the switch on a copy of
// the host: the port map says the host keeps `js/terrain-math.js`,
// `js/units.js`, `js/world-tiles.js`, `js/day-night.js` and `js/weather-math.js`
// as files that only pass the package's names on, and no entry gave it sixty of
// the names those five files would have to pass. A game laying its own ground
// reads the noise the height is shaped from and the tiles it is laid in; one
// showing a reading reads the units; one drawing its own sky reads the whole
// cycle rather than the hour.
//
// Starred rather than named for the same reason the modules below are: these are
// the layer and not a chosen face of it, and `test/entry.test.js` holds every
// name of each of them against this entry, so nothing a later phase adds to one
// is left unreachable in silence.
export * from '../support/day-cycle.js';
export * from '../support/precipitation.js';
export * from '../support/terrain-math.js';
export * from '../support/units.js';
export * from '../support/tiles.js';
export * from '../support/mountains.js';

export * from './elements.js';
export * from './footprints.js';
export * from './footprinted.js';
export * from './erase.js';
export * from './sculpt.js';
export * from './presets.js';
export * from '../objects.js';
export * from '../templates.js';
export * from '../prefabs.js';
export * from '../roads.js';
export * from '../shapes.js';
export * from '../outliner.js';
export * from '../start-point.js';
export * from '../vehicles.js';
export * from '../asset-fit.js';
export * from '../world-conditions.js';
export * from '../host-data.js';
export * from '../environment-file.js';
export * from '../starter-worlds.js';

// And the world a host kept in the browser's own storage under a key of its own,
// read back and written again. It is the runtime's and not the editor's: a game
// that only reads worlds still has one to put back on the next visit, and the
// key it is kept under is the game's to pass.
//
// Added in Phase 20, which found it published by no entry at all while the port
// map said the host deletes its copy - so a host that kept a world could read it
// back on the day before the switch and not on the day after. It was the one
// module of this layer the entry left out.
export * from '../loaded-world.js';
