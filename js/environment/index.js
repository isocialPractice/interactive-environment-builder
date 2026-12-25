// The environment runtime's entry: what a host's own API reads a built world
// through, so the builder that writes a world and the runtime that reads it
// stay one package and one format.
//
// The elements, the presets, the footprints and the file reader arrive phase by
// phase and are re-exported from here. Until then this entry carries the format
// names the runtime accepts: its own, and the one Pilot Matter's existing files
// were written under, which stays readable.

import { ENVIRONMENT_FORMAT, ENVIRONMENT_FILE_SUFFIX, VERSION } from '../index.js';

export { ENVIRONMENT_FORMAT, ENVIRONMENT_FILE_SUFFIX, VERSION };

/**
 * The format names a world file may carry and still be read. The package's own
 * name comes first; the rest are names earlier writers used.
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
