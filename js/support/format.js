// The format's name and suffix, and the names a world file may carry and still
// be read.
//
// They sit in the support layer because both entries want them and neither may
// import the other: the builder's entry is what a host mounts, and the
// runtime's entry is what a host's own API reads a built world through, so a
// game that only reads worlds never pulls the builder in. See
// `docs/boundary.md` for the layers and `tools/check-boundary.mjs` for the
// check that holds them.

/** The format name the builder writes, until a host sets one of its own. */
export const ENVIRONMENT_FORMAT = 'interactive-environment';

/** The suffix the builder writes, until a host sets one of its own. */
export const ENVIRONMENT_FILE_SUFFIX = '.environment.json';

/**
 * The format names a world file may carry and still be read. The package's own
 * name comes first; the rest are names earlier writers used.
 *
 * Reading both is D3's answer: the package cannot ship a simulator's name as
 * its format, and must not refuse the worlds already written under it.
 */
export const READABLE_FORMATS = Object.freeze([
  ENVIRONMENT_FORMAT,
  'pilot-matter.environment',
]);

/**
 * True when a world file's format name is one this runtime reads.
 *
 * @param {unknown} format The `format` field of a world file.
 * @returns {boolean}
 */
export function readsFormat(format) {
  return typeof format === 'string' && READABLE_FORMATS.includes(format);
}
