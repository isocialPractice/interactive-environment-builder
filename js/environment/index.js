// The environment runtime's entry: what a host's own API reads a built world
// through, so the builder that writes a world and the runtime that reads it
// stay one package and one format.
//
// What is here arrives phase by phase. Today it is the base: the height and
// colour field a world is drawn on, the elements it is described in terms of,
// the regions an element is drawn through, and the seams and water surfaces
// that let one world be laid beside another. The erasures, the sculpt, the
// presets and the file reader follow, and are re-exported from here as they
// land.
//
// The three modules are re-exported whole, because they are the runtime rather
// than a chosen face of it: a game drawing its own tiles reads the field, the
// colours and the strips off them. `test/entry.test.js` holds that every name
// each of them exports is a name this entry carries, so nothing is lost to a
// collision between two of them and nothing a later phase adds is left
// unreachable.
//
// It imports nothing but `js/support/` and its own folder, which is the layer
// rule for this entry in `docs/boundary.md`. That is what keeps a game that
// only reads worlds from pulling in the builder, a renderer or a document.

export { VERSION } from '../support/version.js';
export {
  ENVIRONMENT_FORMAT,
  ENVIRONMENT_FILE_SUFFIX,
  READABLE_FORMATS,
  readsFormat,
} from '../support/format.js';

export * from './elements.js';
export * from './footprints.js';
export * from './footprinted.js';
