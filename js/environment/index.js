// The environment runtime's entry: what a host's own API reads a built world
// through, so the builder that writes a world and the runtime that reads it
// stay one package and one format.
//
// The elements, the presets, the footprints and the file reader arrive phase by
// phase and are re-exported from here. Until then this entry carries the format
// names the runtime accepts: its own, and the one the simulator's existing
// files were written under, which stays readable.
//
// It imports nothing but `js/support/`, which is the layer rule for this folder
// in `docs/boundary.md`. That is what keeps a game that only reads worlds from
// pulling in the builder, a renderer or a document.

export { VERSION } from '../support/version.js';
export {
  ENVIRONMENT_FORMAT,
  ENVIRONMENT_FILE_SUFFIX,
  READABLE_FORMATS,
  readsFormat,
} from '../support/format.js';
