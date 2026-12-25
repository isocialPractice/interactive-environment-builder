// The builder's entry: what a host imports in place of a copy of the builder.
//
// The tools, the element editor, the panel and the layer a host mounts arrive
// phase by phase and are re-exported from here, so a host imports one thing to
// open the builder. Until then this entry carries only the package's version
// and the name the format is written under, which is what a host checks to see
// that it resolved the package at all.

/** The package's version, kept equal to package.json by a test. */
export const VERSION = '1.0.0-alpha.0.0.0';

/** The format name the builder writes, until a host sets one of its own. */
export const ENVIRONMENT_FORMAT = 'interactive-environment';

/** The suffix the builder writes, until a host sets one of its own. */
export const ENVIRONMENT_FILE_SUFFIX = '.environment.json';
