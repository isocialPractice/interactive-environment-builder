// The builder's entry: what a host imports in place of a copy of the builder.
//
// The tools, the element editor, the panel and the layer a host mounts arrive
// phase by phase and are re-exported from here, so a host imports one thing to
// open the builder. Today it carries the package's version, the name the
// format is written under - which is what a host checks to see that it
// resolved the package at all - and the file dialogues a browser opens.
//
// The dialogues are here and not on the runtime entry on purpose. Reading and
// writing the document is the runtime's, and `js/environment-io.js` is the
// view layer: it reaches the browser's own save and open pickers, which a game
// that only reads worlds must not be able to open through the runtime. See
// `docs/boundary.md` for the layers.
//
// It is the one module outside the layers `docs/boundary.md` sets out: a host
// imports it, and it reaches whatever it has to to answer them. The version and
// the format's own names live in `js/support/`, so the runtime entry can carry
// them without importing this one.

export { VERSION } from './support/version.js';
export {
  ENVIRONMENT_FORMAT,
  ENVIRONMENT_FILE_SUFFIX,
  READABLE_FORMATS,
  readsFormat,
} from './support/format.js';
export {
  ENVIRONMENT_FILE_DESCRIPTION,
  ENVIRONMENT_FILE_TYPES,
  ENVIRONMENT_FILE_ACCEPT,
  environmentFileTypes,
  saveEnvironmentText,
  pickEnvironmentFile,
  pickAssetFile,
} from './environment-io.js';
