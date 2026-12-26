// The builder's entry: what a host imports in place of a copy of the builder.
//
// The tools, the element editor, the panel and the layer a host mounts arrive
// phase by phase and are re-exported from here, so a host imports one thing to
// open the builder. Until then this entry carries only the package's version
// and the name the format is written under, which is what a host checks to see
// that it resolved the package at all.
//
// It is the one module outside the layers `docs/boundary.md` sets out: a host
// imports it, and it reaches whatever it has to to answer them. The version and
// the format's own names live in `js/support/`, so the runtime entry can carry
// them without importing this one.

export { VERSION } from './support/version.js';
export {
  ENVIRONMENT_FORMAT,
  ENVIRONMENT_FILE_SUFFIX,
} from './support/format.js';
